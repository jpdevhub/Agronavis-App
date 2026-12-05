import { StyleSheet, Text, View } from 'react-native';
import type { MicronutrientSpread } from '@agronavis/shared-types';
import { Colors, Spacing } from '@/constants/theme';

/**
 * One micronutrient, as the share of samples short of it.
 *
 * These never reached the farmer before: the district estimate collapsed to
 * three macronutrients and dropped the rest, though boron runs 40–50%
 * deficient across much of India and costs a crop quietly.
 *
 * Coloured by severity rather than by nutrient, so the row that matters is
 * the one that stands out.
 */

/** Above this share, a shortage is common enough to plan around. */
const SERIOUS = 35;
const WORTH_NOTING = 15;

export function MicroRow({ name, symbol, spread }: {
  name: string;
  symbol: string;
  spread: MicronutrientSpread;
}) {
  const total = spread.sufficient + spread.deficient;
  const pct = total > 0 ? Math.round((spread.deficient / total) * 100) : 0;
  const tone =
    pct >= SERIOUS ? Colors.error : pct >= WORTH_NOTING ? Colors.onSurfaceVariant : Colors.outline;

  return (
    <View
      style={styles.row}
      accessibilityRole="text"
      accessibilityLabel={`${name}, ${pct} per cent of samples deficient`}
    >
      <Text style={styles.name} numberOfLines={1}>
        {name} ({symbol})
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, pct)}%`, backgroundColor: tone }]} />
      </View>
      <Text style={[styles.pct, { color: tone }]}>{pct}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 36 },
  name: { width: 108, fontSize: 14, lineHeight: 19, fontWeight: '700', color: Colors.onSurface },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  fill: { height: 8, borderRadius: 4 },
  pct: { width: 44, textAlign: 'right', fontSize: 14, lineHeight: 19, fontWeight: '800' },
});
