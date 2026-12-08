import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Shape as ShapeGlyph, type ShapeName } from '@/features/shapes';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';

/**
 * A one-line reading with somewhere to go: fire watch, root zone.
 *
 * The shape carries the meaning before the words do — a sun for the fire
 * watch, a clover for water — which is what Expressive asks of a silhouette.
 */
export const SummaryRow = memo(function SummaryRow({
  shape,
  tint,
  title,
  value,
  onPress,
}: {
  shape: ShapeName;
  tint: string;
  title: string;
  value: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}`}
    >
      <ShapeGlyph name={shape} size={40} color={tint} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <Text style={styles.value} numberOfLines={1}>{value}</Text>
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
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  value: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
});
