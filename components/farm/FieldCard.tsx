import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { NutrientLevel } from '@agronavis/shared-types';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { NutrientBar } from '@/components/insight/NutrientBar';

/**
 * The selected plot, and what its soil holds.
 *
 * One card rather than two sections: the nutrients belong to this field, and
 * showing them apart from its name left the farmer to work out which plot
 * they described — which is the exact mistake the task list used to make.
 */
export function FieldCard({
  name,
  areaAcres,
  crop,
  levels,
  onAddCrop,
  onBestCrop,
  sourceLabel,
  fertiliser,
  onFertiliser,
  canAddTest,
  onOpen,
  onAddTest,
  onOpenReport,
}: {
  name: string;
  areaAcres: number;
  /** Undefined when nothing is planted — the card then asks what will be. */
  crop?: string;
  levels: { nitrogen: NutrientLevel | 'N/A'; phosphorus: NutrientLevel | 'N/A'; potassium: NutrientLevel | 'N/A' };
  /** Where the reading came from, said plainly. */
  sourceLabel: string;
  /** What the next dose is, in a line — "9 bags of urea, today". */
  fertiliser?: string | null;
  onFertiliser?: () => void;
  canAddTest: boolean;
  onOpen: () => void;
  onAddTest: () => void;
  /** The district estimate or lab test in full. */
  onOpenReport: () => void;
  onAddCrop: () => void;
  onBestCrop: () => void;
}) {
  return (
    <View style={styles.card}>
      <Pressable
        style={styles.head}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${areaAcres.toFixed(2)} acres${crop ? `, ${crop}` : ''}`}
      >
        <View style={styles.headText}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.sub}>
            {areaAcres.toFixed(2)} acres · {crop ?? 'nothing planted'}
          </Text>
        </View>
        <View style={styles.go}>
          <MaterialIcons name="arrow-forward" size={20} color={Colors.onSecondaryContainer} />
        </View>
      </Pressable>

      {/*
        A field with nothing in it has no plan to show, so the card asks the
        question instead of listing soil numbers the farmer cannot act on
        until something is planted.
      */}
      {!crop ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>What will you grow here?</Text>
          <Text style={styles.emptyBody}>
            Add your crop and we lay out sowing, feeding, spraying and harvest
            dates for this field.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={onAddCrop} accessibilityRole="button">
            <MaterialIcons name="add" size={20} color={Colors.onPrimary} />
            <Text style={styles.primaryText}>Add a crop</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onBestCrop} accessibilityRole="button">
            <MaterialIcons name="currency-rupee" size={18} color={Colors.onSecondaryContainer} />
            <Text style={styles.secondaryText}>Which crop pays best here?</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.soilHead}>
        <Text style={styles.soilTitle}>Soil nutrients</Text>
        <View style={styles.source}>
          <Text style={styles.sourceText}>{sourceLabel}</Text>
        </View>
      </View>

      <View style={styles.bars}>
        <NutrientBar nutrient="nitrogen" level={levels.nitrogen} />
        <NutrientBar nutrient="phosphorus" level={levels.phosphorus} />
        <NutrientBar nutrient="potassium" level={levels.potassium} />
      </View>

      {/* The plan belongs under the nutrients that produced it: a farmer
          reading "nitrogen low" is already asking what to do about it, and
          the answer should not be further down the screen. Filled, because
          it is the one row here that is an instruction. */}
      {fertiliser && onFertiliser ? (
        <Pressable
          style={styles.plan}
          onPress={onFertiliser}
          accessibilityRole="button"
          accessibilityLabel={`Fertiliser plan. Next: ${fertiliser}`}
        >
          <MaterialIcons name="eco" size={20} color={Colors.onPrimary} />
          <View style={styles.planText}>
            <Text style={styles.planTitle}>Fertiliser plan</Text>
            <Text style={styles.planNext} numberOfLines={1}>Next: {fertiliser}</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color={Colors.onPrimary} />
        </Pressable>
      ) : null}

      {canAddTest ? (
        <Pressable
          style={styles.addTest}
          onPress={onAddTest}
          accessibilityRole="button"
          accessibilityLabel="Add your soil test for exact numbers"
        >
          <MaterialIcons name="science" size={20} color={Colors.primary} />
          <Text style={styles.addTestText}>Add your soil test for exact numbers</Text>
          <MaterialIcons name="chevron-right" size={20} color={Colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plan: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.primary, borderRadius: Shape.large,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },
  planText: { flex: 1, minWidth: 0 },
  planTitle: { ...TypeEmphasized.titleSmall, color: Colors.onPrimary },
  planNext: { ...Type.bodySmall, color: Colors.onPrimary, opacity: 0.9 },

  card: {
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Shape.extraLargeIncreased,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headText: { flex: 1, gap: 1 },
  name: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  sub: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  go: {
    width: 44, height: 44, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.secondaryContainer,
  },
  soilHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  soilTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  source: {
    paddingHorizontal: Spacing.md, paddingVertical: 4,
    borderRadius: Shape.full, backgroundColor: Colors.surfaceContainerHigh,
  },
  sourceText: { ...Type.labelMedium, color: Colors.onSurfaceVariant },
  bars: { flexDirection: 'row', gap: Spacing.sm },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg },
  emptyTitle: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface, textAlign: 'center' },
  emptyBody: {
    ...Type.bodyMedium, color: Colors.onSurfaceVariant,
    textAlign: 'center', marginBottom: Spacing.sm,
  },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    alignSelf: 'stretch', minHeight: 56,
    borderRadius: Shape.full, backgroundColor: Colors.primary,
  },
  primaryText: { ...TypeEmphasized.titleMedium, color: Colors.onPrimary },
  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    alignSelf: 'stretch', minHeight: 52,
    borderRadius: Shape.full, backgroundColor: Colors.secondaryContainer,
  },
  secondaryText: { ...TypeEmphasized.titleSmall, color: Colors.onSecondaryContainer },
  addTest: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.md, minHeight: 48,
    borderRadius: Shape.large, backgroundColor: Colors.surfaceContainerLow,
  },
  addTestText: { ...Type.bodyMedium, color: Colors.onSurface, flex: 1 },
});
