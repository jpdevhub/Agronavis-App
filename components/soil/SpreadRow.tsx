import { StyleSheet, Text, View } from 'react-native';
import type { NutrientSpread } from '@agronavis/shared-types';
import { Colors, Shape, Spacing } from '@/constants/theme';

/**
 * One nutrient's whole distribution, not just its winning band.
 *
 * The dashboard collapses this to a word, which hides how close the call
 * was: a district at 31% medium and 57% low is genuinely low, one at 46% and
 * 26% is not the same thing at all. The bar shows the split and the figures
 * underneath let a farmer check it.
 */

export const BANDS = {
  high: { fill: '#006c49', label: 'High' },
  medium: { fill: '#a6ccb5', label: 'Medium' },
  low: { fill: '#e8a33d', label: 'Low' },
} as const;

type Band = keyof typeof BANDS;

/**
 * The spread as percentages.
 *
 * The Soil Health Card publishes **sample counts**, not shares — a district
 * reads 199 / 19405 / 15187 out of 34,791 tested. Printing those with a per
 * cent sign gave "Medium 19405%", and comparing them against a ten-point
 * threshold is meaningless at any sample size. Everything below works from
 * shares, computed once here.
 */
export function asShares(spread: NutrientSpread): NutrientSpread {
  const total = spread.high + spread.medium + spread.low;
  if (total <= 0) return { high: 0, medium: 0, low: 0 };
  return {
    high: (spread.high / total) * 100,
    medium: (spread.medium / total) * 100,
    low: (spread.low / total) * 100,
  };
}

/** The band holding most samples, which is what the estimate reports. */
export function dominantBand(spread: NutrientSpread): Band {
  const entries: [Band, number][] = [
    ['high', spread.high],
    ['medium', spread.medium],
    ['low', spread.low],
  ];
  return entries.sort((a, b) => b[1] - a[1])[0]![0];
}

/**
 * True when the top two bands are close enough that one word oversells it.
 *
 * Ten percentage points apart, not ten samples — against counts this was
 * always true for a small district and never true for a large one.
 */
export function isCloseCall(spread: NutrientSpread): boolean {
  const shares = asShares(spread);
  const sorted = [shares.high, shares.medium, shares.low].sort((a, b) => b - a);
  return sorted[0]! - sorted[1]! < 10;
}

export function SpreadRow({ name, spread }: { name: string; spread: NutrientSpread }) {
  const shares = asShares(spread);
  const band = dominantBand(spread);

  return (
    <View
      style={styles.row}
      accessibilityRole="text"
      accessibilityLabel={
        `${name}, mostly ${BANDS[band].label.toLowerCase()}. ` +
        `High ${Math.round(shares.high)} per cent, medium ${Math.round(shares.medium)}, low ${Math.round(shares.low)}.`
      }
    >
      <View style={styles.head}>
        <Text style={styles.name}>{name}</Text>
        <Text style={[styles.band, { color: BANDS[band].fill }]}>{BANDS[band].label}</Text>
      </View>

      <View style={styles.track}>
        {(['high', 'medium', 'low'] as Band[]).map((key) => {
          const width = shares[key];
          if (width <= 0) return null;
          return (
            <View key={key} style={[styles.segment, { width: `${width}%`, backgroundColor: BANDS[key].fill }]} />
          );
        })}
      </View>

      <Text style={styles.figures}>
        High {Math.round(shares.high)}% · Medium {Math.round(shares.medium)}% · Low{' '}
        {Math.round(shares.low)}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: Colors.onSurface },
  band: { fontSize: 14, lineHeight: 20, fontWeight: '800' },
  track: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  segment: { height: 10 },
  figures: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant },
});

/** The key above the rows, so the colours mean something on first sight. */
export function BandLegend() {
  return (
    <View style={legend.row}>
      {(Object.keys(BANDS) as Band[]).map((key) => (
        <View key={key} style={legend.item}>
          <View style={[legend.dot, { backgroundColor: BANDS[key].fill }]} />
          <Text style={legend.label}>{BANDS[key].label}</Text>
        </View>
      ))}
    </View>
  );
}

const legend = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: Shape.full },
  label: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant },
});
