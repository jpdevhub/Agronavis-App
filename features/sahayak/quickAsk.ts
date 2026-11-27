import type { NutrientLevel } from '@agronavis/shared-types';

/**
 * What Sahayak offers to answer, given what the screen is showing.
 *
 * A fixed list of prompts gets ignored after the second visit. These are
 * built from the field's own state, so the question offered is one the
 * farmer is plausibly already asking: vigour only when it has moved, urea
 * only when nitrogen is low, rain only when there is a field to rain on.
 *
 * Pure, so the wording is testable without rendering anything.
 */

export interface QuickAskInput {
  fieldName: string | null;
  cropName: string | null;
  areaAcres: number | null;
  /** Percent change in vigour since the last pass, or null when unknown. */
  vigourChangePct: number | null;
  nitrogen: NutrientLevel | 'N/A';
  /** Millimetres the crop is short. 0 or less means no watering needed. */
  waterDeficitMm: number | null;
}

export interface QuickAsk {
  /** One sentence on what Sahayak already knows. Null when it knows nothing. */
  contextLine: string | null;
  suggestions: string[];
}

export function quickAsk(input: QuickAskInput): QuickAsk {
  const { fieldName, cropName, areaAcres, vigourChangePct, nitrogen, waterDeficitMm } = input;
  const where = fieldName ?? 'your field';

  let contextLine: string | null = null;
  if (vigourChangePct !== null && Math.abs(vigourChangePct) >= 5) {
    const direction = vigourChangePct < 0 ? 'fell' : 'rose';
    contextLine =
      `Crop vigour on your ${where} field ${direction} ${Math.abs(Math.round(vigourChangePct))}% ` +
      'since the last satellite pass. Ask me why, or anything else.';
  } else if (waterDeficitMm !== null && waterDeficitMm > 0) {
    contextLine = `Your ${where} field is about ${Math.round(waterDeficitMm)} mm short of water. Ask me why, or anything else.`;
  } else if (cropName) {
    contextLine = `I know your ${where} field and its ${cropName}. Ask me anything about either.`;
  }

  const suggestions: string[] = [];

  if (vigourChangePct !== null && vigourChangePct <= -5) {
    suggestions.push('Why is crop vigour falling?');
  }
  if (nitrogen === 'Low' && cropName) {
    suggestions.push(
      areaAcres
        ? `How much urea for ${areaAcres.toFixed(0)} acres of ${cropName}?`
        : `How much urea does ${cropName} need?`,
    );
  }
  if (fieldName) {
    suggestions.push(`Will it rain in ${fieldName} this week?`);
  }
  if (cropName && suggestions.length < 3) {
    suggestions.push(`When should I harvest my ${cropName}?`);
  }
  if (suggestions.length === 0) {
    suggestions.push('What should I plant this season?', 'What is my crop selling for?');
  }

  return { contextLine, suggestions: suggestions.slice(0, 3) };
}
