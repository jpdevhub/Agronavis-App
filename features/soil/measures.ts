import type { NutrientLevel } from '@agronavis/shared-types';
import type { SoilReading } from '@/services/endpoints';

/**
 * The ratings the API applies, mirrored.
 *
 * The farmer sees a rating beside each number while typing it, and the server
 * recomputes the same rating when it stores the reading. If the two drifted
 * apart, a value would read "Low" on the way in and "Medium" on the way out,
 * and the farmer would be right to trust neither.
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

/** Which key on the payload a row writes to. */
export type MeasureKey = keyof SoilReading & string;

export interface Measure {
  key: Exclude<MeasureKey, 'testedDate'>;
  label: string;
  unit: string;
  /** The word beside the number, from the value itself. */
  rate: (v: number | null) => string | null;
  /** How far off a typo has to be before the server would reject it. */
  max: number;
}

/** Below 6.5 is acidic, above 7.5 alkaline. Most crops want the middle. */
export function describePh(ph: number | null): string | null {
  if (ph === null || Number.isNaN(ph)) return null;
  if (ph < 5.5) return 'Strongly acidic';
  if (ph < 6.5) return 'Slightly acidic';
  if (ph <= 7.5) return 'Neutral';
  if (ph <= 8.5) return 'Slightly alkaline';
  return 'Strongly alkaline';
}

/** Organic carbon, as a percentage of the soil. */
export function describeCarbon(oc: number | null): string | null {
  if (oc === null || Number.isNaN(oc)) return null;
  if (oc < 0.5) return 'Low';
  if (oc <= 0.75) return 'Medium';
  return 'High';
}

/** Salinity. Past about 1 dS/m most crops start to feel it. */
export function describeSalt(ec: number | null): string | null {
  if (ec === null || Number.isNaN(ec)) return null;
  if (ec <= 1) return 'Normal';
  if (ec <= 2) return 'Slightly saline';
  if (ec <= 4) return 'Saline';
  return 'Strongly saline';
}

/**
 * Micronutrient sufficiency, in ppm.
 *
 * The critical limits used by the Soil Health Card scheme. Zinc and boron sit
 * first because deficiency in both is widespread in Indian soils and is the
 * usual reason a well-fertilised field still underperforms.
 */
const CRITICAL: Record<string, number> = {
  zinc: 0.6,
  boron: 0.5,
  sulphur: 10,
  iron: 4.5,
  manganese: 2,
  copper: 0.2,
};

export function describeMicro(key: string, v: number | null): string | null {
  if (v === null || Number.isNaN(v)) return null;
  const limit = CRITICAL[key];
  if (limit === undefined) return null;
  return v < limit ? 'Low' : 'Sufficient';
}

export const MAIN_NUTRIENTS: Measure[] = [
  { key: 'nitrogen', label: 'Nitrogen (N)', unit: 'kg per hectare', rate: (v) => nullable(classify('nitrogen', v)), max: 5000 },
  { key: 'phosphorus', label: 'Phosphorus (P)', unit: 'kg per hectare', rate: (v) => nullable(classify('phosphorus', v)), max: 5000 },
  { key: 'potassium', label: 'Potassium (K)', unit: 'kg per hectare', rate: (v) => nullable(classify('potassium', v)), max: 5000 },
];

export const SOIL_MEASURES: Measure[] = [
  { key: 'phLevel', label: 'pH', unit: 'acid or alkaline', rate: describePh, max: 14 },
  { key: 'organicCarbon', label: 'Organic carbon', unit: '%', rate: describeCarbon, max: 100 },
  { key: 'electricalConductivity', label: 'Salt (EC)', unit: 'dS/m', rate: describeSalt, max: 50 },
];

/** Shown by default: the two deficiencies worth acting on most often. */
export const MICRONUTRIENTS: Measure[] = [
  { key: 'zinc', label: 'Zinc (Zn)', unit: 'ppm', rate: (v) => describeMicro('zinc', v), max: 1000 },
  { key: 'boron', label: 'Boron (B)', unit: 'ppm', rate: (v) => describeMicro('boron', v), max: 1000 },
];

/** Behind "show more": real, but rarely the reason a field is struggling. */
export const MORE_MICRONUTRIENTS: Measure[] = [
  { key: 'sulphur', label: 'Sulphur (S)', unit: 'ppm', rate: (v) => describeMicro('sulphur', v), max: 1000 },
  { key: 'iron', label: 'Iron (Fe)', unit: 'ppm', rate: (v) => describeMicro('iron', v), max: 1000 },
  { key: 'manganese', label: 'Manganese (Mn)', unit: 'ppm', rate: (v) => describeMicro('manganese', v), max: 1000 },
  { key: 'copper', label: 'Copper (Cu)', unit: 'ppm', rate: (v) => describeMicro('copper', v), max: 1000 },
];

function nullable(level: NutrientLevel): string | null {
  return level === 'N/A' ? null : level;
}

/**
 * A typed number, or null for a box left blank.
 *
 * Blank has to stay distinct from zero: a card that does not list potassium is
 * not a card reporting no potassium, and sending 0 would have the fertiliser
 * plan prescribe a full corrective dose against a measurement nobody took.
 */
export function parseMeasure(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Only the boxes that were filled in.
 *
 * The server takes every measure as optional, so a card listing nothing but
 * N, P and K still saves as a real test rather than being rejected for the
 * fields it never had.
 */
export function toReading(values: Record<string, string>): SoilReading {
  const reading: Record<string, number> = {};
  for (const [key, text] of Object.entries(values)) {
    const n = parseMeasure(text);
    if (n !== null) reading[key] = n;
  }
  return reading as SoilReading;
}

/** A value a farmer should look at again before saving it. */
export function isOutOfRange(measure: Measure, value: number | null): boolean {
  return value !== null && value > measure.max;
}
