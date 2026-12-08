import type { DashboardPrice, MandiPrice, MandiSource } from '@agronavis/shared-types';

/**
 * Picking the crop the screen opens on.
 *
 * A farmer checking mandi rates is nearly always checking one crop: the one
 * they are about to sell. That crop goes at the top at full size, and the rest
 * of the state's rates follow underneath — so the answer is already on screen
 * before any scrolling.
 */

export interface Quote {
  commodity: string;
  /** Median across reporting mandis. */
  price: number;
  unit: string;
  low: number;
  high: number;
  mandis: number;
  /** Which mandis reported, so the figure can be traced to actual places. */
  markets: string[];
  /** Set only where the dashboard feed has a day-on-day move for this crop. */
  changePct: number | null;
  direction: 'up' | 'down' | 'stable' | null;
  /** The field this crop is growing on, for the crop the farmer owns. */
  grownOn: string | null;
}

/**
 * Crop names arrive from two feeds with different casing and padding, and a
 * deployed API is always allowed to be older than the app — a row missing the
 * field entirely must not take the screen down with it.
 */
function key(name: string | undefined | null): string {
  return (name ?? '').trim().toLowerCase();
}

/**
 * One row's figures, with the day's move attached where the other feed has it.
 *
 * The two come from different endpoints: mandi rows carry the spread and the
 * count of reporting mandis, the dashboard feed carries the move since
 * yesterday. Neither has both, and a row with no match keeps its figures and
 * simply says nothing about the direction.
 */
export function toQuote(
  row: MandiPrice,
  moves: Map<string, DashboardPrice>,
  grownOn: string | null = null,
): Quote {
  const move = moves.get(key(row.commodity));
  return {
    // Normalised here rather than guarded at every place they are drawn: one
    // row missing a name from an older API should cost a blank label, not the
    // whole screen.
    commodity: row.commodity ?? '',
    price: row.modalPrice,
    unit: row.unit || 'quintal',
    low: row.minPrice,
    high: row.maxPrice,
    mandis: row.marketsReporting,
    markets: Array.isArray(row.markets) ? row.markets.filter(Boolean) : [],
    changePct: move ? move.changePct : null,
    direction: move ? move.trend : null,
    grownOn,
  };
}

export function movesByCommodity(prices: DashboardPrice[]): Map<string, DashboardPrice> {
  const map = new Map<string, DashboardPrice>();
  for (const p of prices) {
    const k = key(p.commodity);
    if (!map.has(k)) map.set(k, p);
  }
  return map;
}

/**
 * The quote to lead with, and the rest.
 *
 * The lead is the first crop the farmer is actually growing that has a rate
 * today. Where none of their crops is quoted — out of season, or a crop no
 * mandi near them trades — the highest-reported row leads instead, because a
 * figure backed by forty mandis is the one most likely to be worth something.
 */
export function splitQuotes(
  rows: MandiPrice[],
  prices: DashboardPrice[],
  growing: { crop: string; field: string }[],
): { lead: Quote | null; others: Quote[] } {
  if (rows.length === 0) return { lead: null, others: [] };

  const moves = movesByCommodity(prices);
  const grown = new Map(growing.map((g) => [key(g.crop), g.field]));

  const ownIndex = rows.findIndex((r) => grown.has(key(r.commodity)));
  const leadIndex =
    ownIndex >= 0
      ? ownIndex
      : rows.reduce((best, r, i) => (r.marketsReporting > rows[best].marketsReporting ? i : best), 0);

  const leadRow = rows[leadIndex];
  const lead = toQuote(leadRow, moves, grown.get(key(leadRow.commodity)) ?? null);

  const others = rows
    .filter((_, i) => i !== leadIndex)
    .map((r) => toQuote(r, moves, grown.get(key(r.commodity)) ?? null));

  return { lead, others };
}

/** The money a day's move is worth, which is what a seller is deciding on. */
export function changeInRupees(quote: Quote): number | null {
  if (quote.changePct === null || quote.direction === 'stable') return null;
  const previous = quote.price / (1 + quote.changePct / 100);
  const delta = Math.round(quote.price - previous);
  return delta === 0 ? null : delta;
}

/** Where the figures came from, named so a farmer can go and check them. */
export function sourceNote(source: MandiSource | undefined, mandis: number): string {
  const reported =
    mandis > 0 ? `${mandis} mandi${mandis === 1 ? '' : 's'} reported today` : 'No mandi reported today';
  switch (source) {
    case 'agmarknet_district':
    case 'agmarknet_state':
      return `${reported} · Agmarknet`;
    case 'cache':
      return `${reported} · last synced`;
    default:
      return reported;
  }
}

/**
 * Where a figure actually comes from.
 *
 * The API tries the district first and falls back to the whole state, but it
 * echoes the district that was *asked for* either way — only `source` says
 * which attempt answered. Labelling a state-wide median with the farmer's own
 * district would put a place on a number that was never measured there, which
 * is the one thing a price screen must not do.
 */
export function placeLabel(
  source: MandiSource | undefined,
  state: string,
  district: string,
): string {
  const where = district.trim();
  switch (source) {
    case 'agmarknet_district':
      return where ? `${where}, ${state}` : state;
    case 'agmarknet_state':
      return `${state} · all districts`;
    case 'cache':
      return where ? `${where}, ${state} · last synced` : `${state} · last synced`;
    default:
      return state;
  }
}

/**
 * The mandis behind a pooled figure, for the line under it.
 *
 * Named rather than counted because a farmer deciding where to cart a crop
 * needs the names, and because it is the only district-level detail that
 * survives pooling — the rows themselves come back with their district blanked.
 */
export function mandiNames(markets: string[], max = 3): string | null {
  const names = markets.filter(Boolean);
  if (names.length === 0) return null;
  if (names.length <= max) return names.join(' · ');
  return `${names.slice(0, max).join(' · ')} +${names.length - max} more`;
}
