import { StyleSheet, View } from 'react-native';
import { Colors, Shape } from '@/constants/theme';

/**
 * How sure the model is, drawn as a run with a marker on it.
 *
 * A bar rather than a number alone, because a number alone invites a farmer
 * to read 92% as certainty. Seeing where it sits on a line makes the
 * remaining eight per cent visible.
 */
export function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
      <View style={[styles.marker, { left: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 4, borderRadius: Shape.full,
    backgroundColor: Colors.surfaceContainerHigh, justifyContent: 'center',
  },
  fill: { height: 4, borderRadius: Shape.full, backgroundColor: Colors.primaryFixed },
  marker: {
    position: 'absolute', width: 10, height: 10, borderRadius: 5,
    backgroundColor: Colors.primary, marginLeft: -5,
  },
});
