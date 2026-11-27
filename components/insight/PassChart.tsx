import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NdviReading } from '@agronavis/shared-types';
import { Colors, Shape, Spacing } from '@/constants/theme';

/**
 * Every clear pass this season, as bars.
 *
 * A column of rows reads as a log; the shape of a season reads as a curve —
 * a crop climbing to canopy and then being cut. A fall part-way up is
 * visible here in a way no single reading is, which is the whole reason the
 * history is kept.
 *
 * The newest bar is outlined when it fell, so the eye lands on the pass
 * that prompted the warning above.
 */

/** Bare ground through to a closed canopy, matching the map's legend. */
const BANDS: [number, string][] = [
  [0.2, '#a5714e'],
  [0.4, '#d6b776'],
  [0.6, '#e0d76c'],
  [0.8, '#7abd5a'],
  [1, '#1f7836'],
];

function colourFor(ndvi: number): string {
  return (BANDS.find(([limit]) => ndvi <= limit) ?? BANDS[BANDS.length - 1]!)[1];
}

export function PassChart({
  history,
  falling,
}: {
  /** Oldest first, as a season reads. */
  history: NdviReading[];
  falling: boolean;
}) {
  // A fixed ceiling, so bars are comparable between fields and between
  // visits. Scaling to the tallest would make every season look the same.
  const CEILING = 0.9;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {history.map((pass, i) => {
        const last = i === history.length - 1;
        const height = Math.max(6, Math.min(1, pass.ndvi / CEILING) * 140);
        const when = new Date(pass.date);
        const label = Number.isNaN(when.getTime())
          ? pass.date
          : when.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

        return (
          <View
            key={pass.date}
            style={styles.column}
            accessibilityRole="text"
            accessibilityLabel={`${label}, vigour ${pass.ndvi.toFixed(2)}`}
          >
            <Text style={[styles.value, last && falling && styles.valueFell]}>
              {pass.ndvi.toFixed(2)}
            </Text>
            <View
              style={[
                styles.bar,
                { height, backgroundColor: colourFor(pass.ndvi) },
                last && falling && styles.barFell,
              ]}
            />
            <Text style={styles.date}>{label}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: { alignItems: 'flex-end', gap: Spacing.md, paddingVertical: Spacing.sm },
  column: { alignItems: 'center', gap: 6, width: 52 },
  value: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: Colors.onSurface },
  valueFell: { color: Colors.error },
  bar: { width: 34, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  /** Outlined rather than recoloured: the band still has to read true. */
  barFell: { borderWidth: 2, borderColor: Colors.error },
  date: { fontSize: 11, lineHeight: 14, color: Colors.onSurfaceVariant },
});
