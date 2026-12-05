import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, FillLayer, LineLayer, MapView, ShapeSource } from '@rnmapbox/maps';
import { MaterialIcons } from '@expo/vector-icons';
import type { FarmField } from '@agronavis/shared-types';
import '@/features/maps/init';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import type { FieldHealth } from '@/components/farm/FieldRow';

/**
 * Every boundary on one map, and what each plot is doing.
 *
 * The overview's hero shows one field; this is the holding. A farmer with
 * plots in three villages cannot hold their arrangement in their head, and a
 * list of names does not help — the map is the only view where "the one by
 * the river" means something.
 */

const SATELLITE = 'mapbox://styles/mapbox/satellite-streets-v12';
const STREETS = 'mapbox://styles/mapbox/streets-v12';

export type MapLayer = 'satellite' | 'health' | 'water';

const LAYERS: { key: MapLayer; label: string }[] = [
  { key: 'satellite', label: 'Satellite' },
  { key: 'health', label: 'Crop health' },
  { key: 'water', label: 'Soil water' },
];

/** The fill a plot takes under each layer. */
const FILL: Record<FieldHealth, string> = {
  healthy: 'rgba(0,180,100,0.35)',
  watch: 'rgba(255,185,56,0.35)',
  alert: 'rgba(239,68,68,0.35)',
  unknown: 'rgba(255,255,255,0.18)',
};

export interface MapField {
  field: FarmField;
  crop: string | null;
  health: FieldHealth;
  healthLabel: string | null;
  /** One line under the readings — what is next for this plot. */
  next: string | null;
  waterLabel: string | null;
}

export function MapPage({
  fields,
  selectedId,
  onSelect,
  onOpen,
}: {
  fields: MapField[];
  selectedId: string | null;
  onSelect: (fieldId: string) => void;
  onOpen: (field: FarmField) => void;
}) {
  const [layer, setLayer] = useState<MapLayer>('satellite');

  const selected = useMemo(
    () => fields.find((f) => f.field.id === selectedId) ?? fields[0] ?? null,
    [fields, selectedId],
  );

  /** Every boundary as one feature collection, so the map draws them once. */
  const shape = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: fields
        .filter((f) => f.field.polygon)
        .map((f) => ({
          type: 'Feature' as const,
          id: f.field.id,
          properties: {
            id: f.field.id,
            fill: layer === 'satellite' ? FILL.unknown : FILL[f.health],
            selected: f.field.id === selected?.field.id,
          },
          geometry: f.field.polygon as never,
        })),
    }),
    [fields, layer, selected],
  );

  const centre = useMemo(() => {
    const target = selected?.field;
    if (target?.centerLongitude != null && target?.centerLatitude != null) {
      return [target.centerLongitude, target.centerLatitude] as [number, number];
    }
    return null;
  }, [selected]);

  return (
    <View style={styles.root}>
      <View style={styles.layers}>
        {LAYERS.map(({ key, label }) => {
          const on = key === layer;
          return (
            <Pressable
              key={key}
              onPress={() => setLayer(key)}
              style={[styles.layerChip, on ? styles.layerOn : styles.layerOff]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.layerText, on && styles.layerTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.mapWrap}>
        <MapView
          style={StyleSheet.absoluteFill}
          styleURL={layer === 'satellite' ? SATELLITE : STREETS}
          // Attribution has to stay visible under Mapbox's terms; the sheet
          // covers the bottom, so both sit at the top of the map.
          logoEnabled
          logoPosition={{ top: 8, left: 8 }}
          attributionEnabled
          attributionPosition={{ top: 8, right: 8 }}
        >
          {centre ? (
            <Camera centerCoordinate={centre} zoomLevel={14} animationDuration={700} />
          ) : null}

          {shape.features.length > 0 ? (
            <ShapeSource
              id="fields"
              shape={shape}
              onPress={(e) => {
                const id = e.features?.[0]?.properties?.id;
                if (typeof id === 'string') onSelect(id);
              }}
            >
              <FillLayer id="fields-fill" style={{ fillColor: ['get', 'fill'] }} />
              <LineLayer
                id="fields-line"
                style={{
                  lineColor: Colors.primary,
                  // The chosen plot is drawn thicker rather than recoloured:
                  // colour already means health here.
                  lineWidth: ['case', ['get', 'selected'], 4, 2],
                }}
              />
            </ShapeSource>
          ) : null}
        </MapView>
      </View>

      {selected ? (
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetName} numberOfLines={1}>{selected.field.name}</Text>
            {selected.healthLabel ? (
              <View style={styles.sheetChip}>
                <Text style={styles.sheetChipText}>{selected.healthLabel}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.sheetSub} numberOfLines={1}>
            {[selected.crop, `${selected.field.areaAcres.toFixed(2)} acres`]
              .filter(Boolean)
              .join(' · ')}
          </Text>

          <View style={styles.readings}>
            <Reading label="Crop health" value={selected.healthLabel ?? '—'} />
            <Reading label="Soil water" value={selected.waterLabel ?? '—'} />
            <Reading label="Next" value={selected.next ?? '—'} />
          </View>

          <Pressable
            style={styles.openBtn}
            onPress={() => onOpen(selected.field)}
            accessibilityRole="button"
          >
            <Text style={styles.openText}>Open field</Text>
            <MaterialIcons name="arrow-forward" size={18} color={Colors.onPrimary} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reading}>
      <Text style={styles.readingLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.readingValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: Spacing.sm },

  layers: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.xl },
  layerChip: { height: 36, borderRadius: Shape.medium, paddingHorizontal: 14, justifyContent: 'center' },
  layerOn: { backgroundColor: Colors.secondaryContainer },
  layerOff: { borderWidth: 1, borderColor: Colors.outlineVariant },
  layerText: { ...Type.labelLarge, color: Colors.onSurfaceVariant },
  layerTextOn: { ...TypeEmphasized.labelLarge, color: Colors.onSecondaryContainer },

  mapWrap: {
    flex: 1, marginHorizontal: Spacing.xl,
    borderRadius: Shape.extraLarge, overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh,
  },

  sheet: {
    marginHorizontal: Spacing.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.extraLarge, padding: Spacing.lg, gap: Spacing.sm,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  sheetName: { ...TypeEmphasized.titleLarge, color: Colors.onSurface, flexShrink: 1 },
  sheetChip: {
    backgroundColor: Colors.primaryFixed, borderRadius: Shape.small,
    paddingHorizontal: 8, paddingVertical: 2, flexShrink: 0,
  },
  sheetChipText: { ...TypeEmphasized.labelSmall, color: Colors.onPrimaryFixedVariant },
  sheetSub: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  readings: { flexDirection: 'row', gap: Spacing.sm },
  reading: {
    flex: 1, borderRadius: Shape.large, paddingVertical: 10, paddingHorizontal: 12,
    backgroundColor: Colors.surfaceContainerLow,
  },
  readingLabel: { ...Type.labelSmall, color: Colors.onSurfaceVariant },
  readingValue: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },

  openBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 48, borderRadius: Shape.full, backgroundColor: Colors.primary,
  },
  openText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },
});
