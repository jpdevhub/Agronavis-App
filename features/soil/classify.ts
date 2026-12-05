import type { NutrientLevel } from '@agronavis/shared-types';

/**
 * The Soil Health Card ratings, in kg per hectare.
 *
 * These mirror `THRESHOLDS` in the API's soil service on purpose. The farmer
 * sees a rating beside each number while typing it, and the server recomputes
 * the same rating when it stores the reading — if the two drifted apart, a
 * value would read "Low" on the way in and "Medium" on the way out.
 */
export const THRESHOLDS: Record<'nitrogen' | 'phosphorus' | 'potassium', [number, number]> = {
  nitrogen: [280, 560],
  phosphorus: [10, 25],
  potassium: [110, 280],
};

export function classify(
  nutrient: keyof typeof THRESHOLDS,
  value: number | null,
): NutrientLevel {
  if (value === null || Number.isNaN(value)) return 'N/A';
  const [low, high] = THRESHOLDS[nutrient];
  if (value >= high) return 'High';
  if (value >= low) return 'Medium';
  return 'Low';
}

/** Below 6.5 is acidic, above 7.5 alkaline — most crops want the middle. */
export function describePh(ph: number | null): string | null {
  if (ph === null || Number.isNaN(ph)) return null;
  if (ph < 5.5) return 'Strongly acidic';
  if (ph < 6.5) return 'Slightly acidic';
  if (ph <= 7.5) return 'Neutral';
  if (ph <= 8.5) return 'Slightly alkaline';
  return 'Strongly alkaline';
}

/** Organic carbon, as a percentage. */
export function describeCarbon(oc: number | null): string | null {
  if (oc === null || Number.isNaN(oc)) return null;
  if (oc < 0.5) return 'Low';
  if (oc <= 0.75) return 'Medium';
  return 'High';
}

/**
 * A typed number, or null for a field left blank.
 *
 * Blank has to stay distinct from zero: a card that does not list potassium is
 * not a card reporting no potassium, and sending 0 would have the plan
 * prescribe a full corrective dose against a measurement nobody took.
 */
export function parseMeasure(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}
