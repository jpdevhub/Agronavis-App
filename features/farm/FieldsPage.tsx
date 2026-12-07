import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { FarmField } from '@agronavis/shared-types';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Button } from '@/components/ui';
import { FieldRow, type FieldHealth } from '@/components/farm/FieldRow';

/**
 * Every plot, counted and ordered.
 *
 * The default order is what needs attention, not what was added first. A
 * farmer opening this screen has a reason, and the plot with blight on it
 * should not be third.
 */

export type SortKey = 'attention' | 'biggest' | 'name';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'attention', label: 'Needs attention first' },
  { key: 'biggest', label: 'Biggest first' },
  { key: 'name', label: 'A to Z' },
];

export interface FieldEntry {
  field: FarmField;
  crop: string | null;
  health: FieldHealth;
  healthLabel: string | null;
  /** One line of what to do about it, or what it is waiting for. */
  advice: string | null;
  bounds: [number, number][] | null;
}

/** Alert before watch before healthy before unknown. */
const URGENCY: Record<FieldHealth, number> = { alert: 0, watch: 1, healthy: 2, unknown: 3 };

export function FieldsPage({
  entries,
  cropCount,
  totalAcres,
  selectedId,
  onSelect,
  onMapNew,
}: {
  entries: FieldEntry[];
  cropCount: number;
  totalAcres: number;
  selectedId: string | null;
  /** Picking a plot changes what the rest of the screen is about. It does
   *  not leave the screen — that is what the map sheet's button is for. */
  onSelect: (field: FarmField) => void;
  onMapNew: () => void;
}) {
  const [sort, setSort] = useState<SortKey>('attention');

  const ordered = useMemo(() => {
    const list = [...entries];
    if (sort === 'biggest') return list.sort((a, b) => b.field.areaAcres - a.field.areaAcres);
    if (sort === 'name') return list.sort((a, b) => a.field.name.localeCompare(b.field.name));
    return list.sort(
      (a, b) => URGENCY[a.health] - URGENCY[b.health] || b.field.areaAcres - a.field.areaAcres,
    );
  }, [entries, sort]);

  return (
    <>
      <View style={styles.tiles}>
        <Tile value={String(entries.length)} label={entries.length === 1 ? 'field' : 'fields'} />
        <Tile value={totalAcres.toFixed(1)} label="acres" />
        <Tile value={String(cropCount)} label={cropCount === 1 ? 'crop growing' : 'crops growing'} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sortScroll}
        contentContainerStyle={styles.sortRow}
      >
        {SORTS.map(({ key, label }) => {
          const on = key === sort;
          return (
            <Pressable
              key={key}
              onPress={() => setSort(key)}
              style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              {on ? <MaterialIcons name="check" size={18} color={Colors.onSecondaryContainer} /> : null}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.list}>
        {ordered.map((entry) => (
          <View
            key={entry.field.id}
            style={[styles.card, entry.field.id === selectedId && styles.cardOn]}
          >
            <FieldRow
              name={entry.field.name}
              areaAcres={entry.field.areaAcres}
              crop={entry.crop}
              health={entry.health}
              healthLabel={entry.healthLabel}
              bounds={entry.bounds}
              flat
              onPress={() => onSelect(entry.field)}
            />
            {entry.advice ? <Text style={styles.advice}>{entry.advice}</Text> : null}
          </View>
        ))}
      </View>

      <Button label="Map a new field" icon="add-location-alt" onPress={onMapNew} />
    </>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: Spacing.sm },
  tile: {
    flex: 1, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: Shape.large, backgroundColor: Colors.surfaceContainerLowest,
  },
  tileValue: { ...TypeEmphasized.headlineSmall, color: Colors.primary },
  tileLabel: { ...Type.labelSmall, color: Colors.onSurfaceVariant },

  // Held to its own height: a horizontal scroll view in a column takes the
  // height it is offered rather than the height of its content.
  sortScroll: { flexGrow: 0 },
  sortRow: { gap: Spacing.sm, paddingVertical: 2 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 40, borderRadius: Shape.medium, paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: Colors.secondaryContainer },
  chipOff: { borderWidth: 1, borderColor: Colors.outlineVariant },
  chipText: { ...Type.labelLarge, color: Colors.onSurfaceVariant },
  chipTextOn: { ...TypeEmphasized.labelLarge, color: Colors.onSecondaryContainer },

  list: { gap: Spacing.sm },
  card: {
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge,
    borderWidth: 2, borderColor: 'transparent',
  },
  cardOn: { borderColor: Colors.primary },
  advice: {
    ...Type.bodySmall, color: Colors.onSurfaceVariant,
    paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md, marginTop: -Spacing.xs,
  },
});
