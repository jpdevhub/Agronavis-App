import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { staticSatelliteUrl } from '@/features/insight/staticMap';

/**
 * One field in the list: what it looks like from above, what is growing, and
 * whether anything is wrong with it.
 *
 * The thumbnail is the field's own satellite tile rather than an icon. A
 * farmer with four plots knows them by shape long before they read the name —
 * a row of identical green squares would make them read every label.
 */

export type FieldHealth = 'healthy' | 'watch' | 'alert' | 'unknown';

const TONE: Record<Exclude<FieldHealth, 'unknown'>, { bg: string; fg: string }> = {
  healthy: { bg: Colors.primaryFixed, fg: Colors.onPrimaryFixed },
  watch: { bg: Colors.tertiaryContainer, fg: Colors.onTertiaryContainer },
  alert: { bg: Colors.errorContainer, fg: Colors.onErrorContainer },
};

const THUMB = 56;

export const FieldRow = memo(function FieldRow({
  name,
  areaAcres,
  crop,
  sownLabel,
  health,
  healthLabel,
  bounds,
  flat,
  onPress,
}: {
  name: string;
  areaAcres: number;
  /** Absent when nothing is planted. */
  crop?: string | null;
  /** "sown 8 Nov", already formatted — the row does not parse dates. */
  sownLabel?: string | null;
  health: FieldHealth;
  /** "Healthy", "Blight" — the word the chip shows. */
  healthLabel?: string | null;
  /** The field's corners, for its satellite thumbnail. */
  bounds?: [number, number][] | null;
  /**
   * Drop the row's own background and corners.
   *
   * Used when something outside already draws the card. Two rounded
   * rectangles of different radii stacked on each other show the smaller
   * one's corners cutting across the larger one's edge, which is what the
   * selection ring looked like it was breaking on.
   */
  flat?: boolean;
  onPress?: () => void;
}) {
  const thumb = staticSatelliteUrl(bounds ?? null, THUMB, THUMB);
  const tone = health === 'unknown' ? null : TONE[health];

  const detail = [crop, sownLabel, `${areaAcres.toFixed(areaAcres < 10 ? 2 : 1)} acres`]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      style={[styles.row, flat && styles.rowFlat]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${detail}`}
    >
      <View style={styles.thumb}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.thumbImage} />
        ) : (
          // No boundary yet, or no map token. A plain tile rather than a
          // broken image: the row still has to read.
          <MaterialIcons name="crop-square" size={22} color={Colors.outline} />
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {tone && healthLabel ? (
            <View style={[styles.chip, { backgroundColor: tone.bg }]}>
              <Text style={[styles.chipText, { color: tone.fg }]} numberOfLines={1}>
                {healthLabel}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.detail} numberOfLines={1}>
          {crop ? detail : `Nothing sown · ${areaAcres.toFixed(areaAcres < 10 ? 2 : 1)} acres`}
        </Text>
      </View>

      <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.large, padding: Spacing.md,
  },
  thumb: {
    width: THUMB, height: THUMB, borderRadius: Shape.medium,
    overflow: 'hidden', backgroundColor: Colors.surfaceContainerHigh,
    alignItems: 'center', justifyContent: 'center',
  },
  rowFlat: { backgroundColor: 'transparent', borderRadius: 0 },
  thumbImage: { width: '100%', height: '100%' },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { ...TypeEmphasized.titleSmall, color: Colors.onSurface, flexShrink: 1 },
  chip: {
    borderRadius: Shape.full, paddingHorizontal: Spacing.sm, paddingVertical: 2,
    flexShrink: 0,
  },
  chipText: { ...TypeEmphasized.labelSmall },
  detail: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
});
