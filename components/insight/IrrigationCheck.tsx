import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';
import { Home } from './homeType';

/**
 * The two ways of knowing whether a field needs water, side by side.
 *
 * One is arithmetic — rain in, minus what the crop used, by FAO-56. The
 * other is a satellite measuring the soil directly. They are independent,
 * which is the point: when they agree the farmer can act on it, and when
 * they do not that disagreement is itself the finding and is worth more
 * than either number alone.
 */

export function IrrigationCheck({
  deficitMm,
  measuredPercent,
  measuredBand,
  disagreement,
  onOpenPlan,
}: {
  /** Positive when the balance says short. Null before POWER publishes. */
  deficitMm: number | null;
  /** 0–100 of saturation, or null when no pass carried a reading. */
  measuredPercent: number | null;
  measuredBand: string | null;
  /** Set when the two readings point different ways. */
  disagreement: 'wetter-than-balance' | 'drier-than-balance' | null;
  onOpenPlan?: () => void;
}) {
  const short = deficitMm !== null && deficitMm > 0;
  const agree = disagreement === null;

  const verdict = (() => {
    if (deficitMm === null || measuredPercent === null) {
      return { text: 'Only one reading so far', detail: 'Both appear once NASA POWER publishes.' };
    }
    if (disagreement === 'wetter-than-balance') {
      return {
        text: 'They disagree: the soil is wetter',
        detail: 'Dig a hand’s depth and judge for yourself before watering.',
      };
    }
    if (disagreement === 'drier-than-balance') {
      return {
        text: 'They disagree: the soil is drier',
        detail: 'Check before you skip a watering the balance says you can.',
      };
    }
    return short
      ? { text: `They agree: water about ${Math.round(deficitMm)} mm`, detail: 'See the irrigation plan' }
      : { text: 'They agree: no watering needed', detail: 'Rain has covered what the crop used.' };
  })();

  return (
    <View style={styles.card}>
      <View style={styles.columns}>
        <View style={styles.column}>
          <Text style={Home.eyebrow}>CALCULATED</Text>
          <Text style={styles.value}>
            {deficitMm === null ? '—' : short ? `${Math.round(deficitMm)} mm short` : 'Satisfied'}
          </Text>
          <Text style={styles.detail}>Rain in, minus water the crop used</Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.column}>
          <Text style={Home.eyebrow}>MEASURED</Text>
          <Text style={styles.value}>{measuredBand ?? '—'}</Text>
          <Text style={styles.detail}>
            {measuredPercent === null
              ? 'No satellite reading yet'
              : `NASA satellite reading, ${measuredPercent}%`}
          </Text>
        </View>
      </View>

      <Pressable
        style={[styles.verdict, !agree && styles.verdictDiffers]}
        onPress={onOpenPlan}
        disabled={!onOpenPlan}
        accessibilityRole={onOpenPlan ? 'button' : undefined}
        accessibilityLabel={`${verdict.text}. ${verdict.detail}`}
      >
        <View style={[styles.mark, !agree && styles.markDiffers]}>
          <MaterialIcons
            name={agree ? 'check' : 'priority-high'}
            size={18}
            color={agree ? Colors.onPrimary : '#5c4200'}
          />
        </View>
        <View style={styles.verdictText}>
          <Text style={styles.verdictTitle}>{verdict.text}</Text>
          <Text style={styles.verdictDetail}>{verdict.detail}</Text>
        </View>
        {onOpenPlan ? (
          <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  columns: { flexDirection: 'row', alignItems: 'stretch', gap: Spacing.lg },
  column: { flex: 1, gap: 2 },
  divider: { width: 1, backgroundColor: Colors.outlineVariant },
  value: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: Colors.onSurface },
  detail: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Shape.large,
    backgroundColor: Colors.secondaryContainer,
  },
  /** Amber when the two readings point different ways. */
  verdictDiffers: { backgroundColor: '#ffdf9e' },
  mark: {
    width: 34,
    height: 34,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  markDiffers: { backgroundColor: '#ffdf9e' },
  verdictText: { flex: 1, minWidth: 0 },
  verdictTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: Colors.onSurface },
  verdictDetail: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
});
