import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { FarmField } from '@agronavis/shared-types';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';

/**
 * Which plot the screen is talking about.
 *
 * Everything below reads from one field — the weather, the soil, the tasks —
 * so the choice belongs above all of it and has to be visible without
 * scrolling. A tick marks the chosen one, because colour alone is not enough
 * in bright sun.
 */
export function FieldChips({
  fields,
  activeFieldId,
  cropByField,
  onSelect,
  onAdd,
}: {
  fields: FarmField[];
  activeFieldId: string | null;
  /** Crop name per field id, where one is planted. */
  cropByField?: Record<string, string | undefined>;
  onSelect: (fieldId: string, farmId: string) => void;
  onAdd: () => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {fields.map((field) => {
        const selected = field.id === activeFieldId;
        const crop = cropByField?.[field.id];
        return (
          <Pressable
            key={field.id}
            onPress={() => onSelect(field.id, field.farmId)}
            style={[styles.chip, selected && styles.chipOn]}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={crop ? `${field.name}, ${crop}` : field.name}
          >
            {selected ? (
              <MaterialIcons name="check" size={18} color={Colors.onSecondaryContainer} />
            ) : null}
            <Text
              style={[styles.label, selected && styles.labelOn]}
              numberOfLines={1}
            >
              {crop ? `${field.name} · ${crop}` : field.name}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        onPress={onAdd}
        style={[styles.chip, styles.chipAdd]}
        accessibilityRole="button"
        accessibilityLabel="Add a field"
      >
        <MaterialIcons name="add" size={18} color={Colors.onSurfaceVariant} />
        <Text style={styles.label}>Add field</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  /** A horizontal scroll in a column has no height of its own. */
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 40,
    paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surface,
  },
  chipOn: { backgroundColor: Colors.secondaryContainer, borderColor: 'transparent' },
  chipAdd: { borderStyle: 'dashed' },
  label: { ...Type.labelLarge, color: Colors.onSurfaceVariant, maxWidth: 180 },
  labelOn: { ...TypeEmphasized.labelLarge, color: Colors.onSecondaryContainer },
});
