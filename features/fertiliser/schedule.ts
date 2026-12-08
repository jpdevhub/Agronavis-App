import type { FertiliserPlan } from '@agronavis/shared-types';

/**
 * When to apply what, across a season.
 *
 * The plan says how much a field needs in total. A farmer does not buy and
 * spread it in one go, and spreading it in one go is the mistake the plan
 * invites — nitrogen applied at sowing is largely gone by the time the crop
 * is big enough to use it.
 *
 * So the scheme splits it. Phosphorus and potassium go in at sowing, where
 * they stay put and feed the roots; nitrogen is split across the season so
 * each dose arrives when the crop is ready for it.
 *
 * The dates are arithmetic on the sowing date, not predictions: a farmer who
 * sowed on the 19th gets the 18th of next month, and can see why.
 */

/** Share of the nitrogen at each dose. Sums to 1. */
const NITROGEN_SPLIT = [0.4, 0.3, 0.3] as const;

/** Days after sowing. The last is pegged to flowering for most crops. */
const DAY = [0, 30, 55] as const;

const LABEL = ['Base dose', 'First top-up', 'Second top-up'] as const;

const NOTE = [
  'All the phosphorus and potash go in at the start.',
  'Around each pit, a hand’s width from the stem.',
  'At flowering, when the crop is drawing hardest.',
] as const;

export type DoseStatus = 'done' | 'today' | 'due' | 'upcoming';

export interface DoseProduct {
  name: string;
  bags: number;
  kg: number;
}

export interface Dose {
  /** Stable across re-renders and storage: the field, the crop and the day. */
  id: string;
  label: string;
  /** Days after sowing. */
  day: number;
  date: Date;
  note: string;
  products: DoseProduct[];
  status: DoseStatus;
}

/**
 * Which products carry nitrogen and nothing else, and so get split.
 *
 * Matched on the symbols the server writes — "55 kg N", "27 kg P₂O₅ and 12 kg
 * N", "30 kg K₂O" — not on the words. Matching "nitrogen" found none of them,
 * which left every dose after sowing empty and the season one dose long.
 *
 * A product carrying phosphorus or potash goes in at sowing whatever else is
 * in it: DAP's nitrogen rides along with its phosphorus rather than being
 * split away from it.
 */
export function isNitrogenOnly(supplies: string): boolean {
  const hasNitrogen = /\bN\b/.test(supplies);
  const hasPhosphorus = /P₂O₅|\bP\b/.test(supplies);
  const hasPotassium = /K₂O|\bK\b/.test(supplies);
  return hasNitrogen && !hasPhosphorus && !hasPotassium;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight, so a dose due today does not depend on the hour it is read. */
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function buildSchedule({
  plan,
  sownOn,
  fieldId,
  cropName,
  doneIds = [],
  today = new Date(),
}: {
  plan: FertiliserPlan;
  /** When the crop went in. Without it there is no schedule to build. */
  sownOn: Date | null;
  fieldId: string;
  cropName: string;
  /** Doses the farmer has already marked off. */
  doneIds?: string[];
  today?: Date;
}): Dose[] {
  if (!sownOn || Number.isNaN(sownOn.getTime())) return [];

  const done = new Set(doneIds);
  const base = startOfDay(sownOn);
  const now = startOfDay(today);

  return DAY.map((day, i) => {
    const date = new Date(base + day * DAY_MS);
    const id = `${fieldId}:${cropName}:${day}`;

    const products: DoseProduct[] = plan.products
      .map((product) => {
        // Nitrogen is split; everything else goes in at sowing.
        const share = isNitrogenOnly(product.supplies) ? NITROGEN_SPLIT[i] : i === 0 ? 1 : 0;
        return {
          name: product.name,
          bags: Math.round(product.bags * share * 10) / 10,
          kg: Math.round(product.kg * share),
        };
      })
      .filter((p) => p.kg > 0);

    const at = startOfDay(date);
    const status: DoseStatus = done.has(id)
      ? 'done'
      : at === now
        ? 'today'
        : at < now
          ? 'due'
          : 'upcoming';

    return { id, label: LABEL[i], day, date, note: NOTE[i], products, status };
  }).filter((dose) => dose.products.length > 0);
}

/** The dose a farmer is being asked about now, if any. */
export function currentDose(schedule: Dose[]): Dose | null {
  return (
    schedule.find((d) => d.status === 'today') ??
    schedule.find((d) => d.status === 'due') ??
    schedule.find((d) => d.status === 'upcoming') ??
    null
  );
}

/** Everything still to buy, for the dealer slip. */
export function totalBags(doses: Dose[]): DoseProduct[] {
  const byName = new Map<string, DoseProduct>();
  for (const dose of doses) {
    for (const product of dose.products) {
      const seen = byName.get(product.name);
      if (seen) {
        seen.bags = Math.round((seen.bags + product.bags) * 10) / 10;
        seen.kg += product.kg;
      } else {
        byName.set(product.name, { ...product });
      }
    }
  }
  return [...byName.values()];
}
