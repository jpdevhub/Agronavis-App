import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { staticSatelliteUrl } from '@/features/insight/staticMap';
import type { FieldHealth } from './FieldRow';

/**
 * One field as a card in the run across the overview.
 *
 * A fixed width on purpose: the next card shows a sliver of itself past the
 * right edge, which is the only honest way to say there are more. A row that
 * ends flush with the screen looks like the end of the list.
 */

export const TILE_WIDTH = 236;
const MAP_HEIGHT = 98;

const TONE: Record<Exclude<FieldHealth, 'unknown'>, { bg: string; fg: string }> = {
  healthy: { bg: Colors.primaryFixed, fg: Colors.onPrimaryFixedVariant },
  watch: { bg: Colors.tertiaryContainer, fg: Colors.onTertiaryContainer },
  alert: { bg: Colors.errorContainer, fg: Colors.onErrorContainer },
};

export const FieldTile = memo(function FieldTile({
  name,
  areaAcres,
  crop,
  sownLabel,
  health,
  healthLabel,
  bounds,
  selected,
  onPress,
}: {
  name: string;
  areaAcres: number;
  crop?: string | null;
  sownLabel?: string | null;
  health: FieldHealth;
  healthLabel?: string | null;
  bounds?: [number, number][] | null;
  /** The plot the rest of the screen is currently about. */
  selected?: boolean;
  onPress?: () => void;
}) {
  const map = staticSatelliteUrl(bounds ?? null, TILE_WIDTH, MAP_HEIGHT);
  const tone = health === 'unknown' ? null : TONE[health];
  const acres = `${areaAcres.toFixed(areaAcres < 10 ? 2 : 1)} acres`;
  const detail = crop ? [crop, sownLabel, acres].filter(Boolean).join(' · ') : `Nothing sown · ${acres}`;

  return (
    <Pressable
      style={[styles.card, selected && styles.cardOn]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: Boolean(selected) }}
      accessibilityLabel={`${name}, ${detail}`}
    >
      <View style={styles.map}>
        {map ? (
          <Image source={{ uri: map }} style={styles.mapImage} />
        ) : (
          <View style={styles.mapFallback}>
            <MaterialIcons name="crop-square" size={26} color={Colors.outline} />
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {tone && healthLabel ? (
            <View style={[styles.chip, { backgroundColor: tone.bg }]}>
              <Text style={[styles.chipText, { color: tone.fg }]} numberOfLines={1}>{healthLabel}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.detail} numberOfLines={2}>{detail}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    width: TILE_WIDTH, height: 176,
    borderRadius: Shape.extraLarge, overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerLowest,
    // The ring is always there, transparent until chosen, so picking a card
    // does not shift the row by two pixels.
    borderWidth: 2, borderColor: 'transparent',
  },
  cardOn: { borderColor: Colors.primary },
  map: { height: MAP_HEIGHT, backgroundColor: Colors.primaryFixed },
  mapImage: { width: '100%', height: '100%' },
  mapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 14, paddingTop: 10, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  name: { ...TypeEmphasized.titleMedium, color: Colors.onSurface, flexShrink: 1 },
  chip: { borderRadius: Shape.small, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 0 },
  chipText: { ...TypeEmphasized.labelSmall },
  detail: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
});
