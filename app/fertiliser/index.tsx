import { Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState, useCallback, useMemo } from 'react';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useRouter } from 'expo-router';
import { useGoBack } from '@/hooks/useGoBack';
import { useFertiliserPlan } from '@/hooks/useFertiliserPlan';
import { buildSchedule, currentDose } from '@/features/fertiliser/schedule';
import { useDoneDoses } from '@/features/fertiliser/useDoneDoses';
import { DoseCard } from '@/features/fertiliser/DoseCard';
import { DueCard } from '@/features/fertiliser/DueCard';
import { useFarmStore } from '@/store/useFarmStore';
import { EmptyState, Loader, ScreenError } from '@/components/ui';

/**
 * What to buy for the crop in the ground.
 *
 * The arithmetic is shown rather than summarised. A farmer handed "four bags
 * of urea" has to take it on trust; one shown that the scheme asks for 120 kg
 * of nitrogen, that the district tests low so the scheme adds a quarter, and
 * that urea is 46% nitrogen, can check it against what the shop tells them.
 */
/**
 * Published maximum retail prices, per bag.
 *
 * Shown because overcharging on subsidised fertiliser is common and a farmer
 * holding the printed figure can say so at the counter. A product with no
 * published price shows its weight rather than a guess at a price.
 */
const MRP: Record<string, { bagKg: number; rupees: number }> = {
  urea: { bagKg: 45, rupees: 266.5 },
  dap: { bagKg: 50, rupees: 1350 },
};

function priceNoteFor(dose: { products: { name: string; bags: number; kg: number }[] }): string | null {
  const lead = dose.products[0];
  if (!lead) return null;
  const price = MRP[lead.name.toLowerCase().split(/[^a-z]/)[0]];
  if (!price) return `${lead.kg} kg`;
  const total = price.rupees * lead.bags;
  return `${price.bagKg} kg bags · ₹${total.toFixed(2)} at MRP`;
}

export default function FertiliserScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const goBack = useGoBack();
  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const { data, unprofiled, isLoading, isError, refetch } = useFertiliserPlan(activeFieldId);
  const { done, toggle } = useDoneDoses();
  const [refreshing, setRefreshing] = useState(false);

  /**
   * The season laid out, rather than one total.
   *
   * A farmer does not buy and spread the whole plan in one go, and doing so
   * is the mistake the total invites: nitrogen applied at sowing is largely
   * gone by the time the crop can use it.
   */
  const schedule = useMemo(
    () =>
      data
        ? buildSchedule({
            plan: data.plan,
            sownOn: data.sownOn,
            fieldId: data.fieldId,
            cropName: data.crop.name,
            doneIds: done,
          })
        : [],
    [data, done],
  );
  const next = useMemo(() => currentDose(schedule), [schedule]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refetch();
    setTimeout(() => setRefreshing(false), 600);
  }, [refetch]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>Fertiliser plan</Text>
          {data ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {data.fieldName} · {data.crop.name} ·{' '}
              {data.areaAcres.toFixed(data.areaAcres < 10 ? 2 : 1)} acres
            </Text>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centre}><Loader size={32} /></View>
      ) : isError ? (
        <ScreenError error={new Error("Could not load the plan")} retry={refetch} />
      ) : !activeFieldId ? (
        <EmptyState
          icon="crop-square"
          title="Map a field first"
          description="The quantity depends on how big the field is and what the soil under it holds."
        />
      ) : unprofiled ? (
        <EmptyState
          icon="science"
          title="No published figures for this crop"
          description="The scheme has not set nutrient rates for what is growing here, so there is nothing to work from. We will not guess at a quantity you would buy."
        />
      ) : !data ? (
        <EmptyState
          icon="eco"
          title="Nothing growing on this field"
          description="Add the crop you have sown and the fertiliser it needs is worked out from its area and its soil."
        />
      ) : (
        <ScrollView
          contentContainerStyle={[Layout.content, styles.scroll, { paddingBottom: insets.bottom + Spacing.xxl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
        >
          {next ? (
            <DueCard
              dose={next}
              priceNote={priceNoteFor(next)}
              perPit={null}
              weather={null}
              onDone={() => toggle(next.id)}
              onDealer={() => router.push('/fertiliser/dealer' as never)}
            />
          ) : null}

          <View style={styles.seasonHead}>
            <Text style={styles.season}>This season</Text>
            <Text style={styles.seasonCount}>
              {schedule.length} dose{schedule.length === 1 ? '' : 's'}
            </Text>
          </View>
          <View style={styles.doses}>
            {schedule.map((dose, i) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                last={i === schedule.length - 1}
                onToggle={() => toggle(dose.id)}
              />
            ))}
          </View>

          <Text style={styles.section}>The whole season</Text>
          {data.plan.products.map((p) => (
            <View key={p.name} style={styles.product}>
              <View style={styles.productTop}>
                <Text style={styles.productName}>{p.name}</Text>
                <Text style={styles.productBags}>
                  {p.bags} bag{p.bags === 1 ? '' : 's'}
                </Text>
              </View>
              <Text style={styles.productQty}>{p.kg} kg · {p.supplies}</Text>
            </View>
          ))}

          <Text style={styles.section}>The nutrients it comes to</Text>
          <View style={styles.nutrients}>
            <Nutrient label="Nitrogen" sub="N" kg={data.plan.needed.n} />
            <Nutrient label="Phosphorus" sub="P₂O₅" kg={data.plan.needed.p} />
            <Nutrient label="Potassium" sub="K₂O" kg={data.plan.needed.k} />
          </View>

          <Text style={styles.section}>How that was worked out</Text>
          {data.plan.workings.map((w) => (
            <Text key={w} style={styles.working}>· {w}</Text>
          ))}

          <Text style={styles.footnote}>
            Rates are the Soil Health Card scheme&apos;s, adjusted for what your district
            tests at. A bag is taken as 50 kg. Split the dose across the season as the
            crop&apos;s own tasks say, rather than applying it all at sowing.
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

function Nutrient({ label, sub, kg }: { label: string; sub: string; kg: number }) {
  return (
    <View style={styles.nutrient}>
      <Text style={styles.nutrientKg}>{kg}<Text style={styles.nutrientUnit}> kg</Text></Text>
      <Text style={styles.nutrientLabel}>{label}</Text>
      <Text style={styles.nutrientSub}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  subtitle: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 1 },

  scroll: { paddingHorizontal: Spacing.xl, gap: Spacing.sm },

  // What is owed now
  due: {
    backgroundColor: Colors.primaryFixed, borderRadius: Shape.extraLarge,
    padding: Spacing.lg, gap: Spacing.sm, marginTop: Spacing.sm,
  },
  dueEyebrow: { ...TypeEmphasized.labelSmall, color: Colors.onPrimaryFixedVariant, letterSpacing: 1 },
  dueRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md },
  dueBags: { ...TypeEmphasized.displaySmall, color: Colors.onPrimaryFixed },
  dueText: { flex: 1, minWidth: 0 },
  dueName: { ...TypeEmphasized.titleMedium, color: Colors.onPrimaryFixed },
  dueKg: { ...Type.bodySmall, color: Colors.onPrimaryFixedVariant },
  dealerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 48, borderRadius: Shape.full, backgroundColor: Colors.primary,
  },
  dealerText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },

  doses: { gap: 0 },
  seasonHead: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
    marginTop: Spacing.lg, gap: Spacing.md,
  },
  season: { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  seasonCount: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  section: {
    ...TypeEmphasized.titleSmall, color: Colors.onSurfaceVariant,
    marginTop: Spacing.lg, marginBottom: Spacing.xs,
  },

  product: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.large, padding: Spacing.lg, gap: 4,
    ...Elevation.level1,
  },
  productTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  productName: { ...TypeEmphasized.titleMedium, color: Colors.onSurface, flexShrink: 1 },
  productBags: { ...TypeEmphasized.titleMedium, color: Colors.primary, flexShrink: 0 },
  productQty: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  nutrients: { flexDirection: 'row', gap: Spacing.sm },
  nutrient: {
    flex: 1, alignItems: 'center', gap: 2,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.large, paddingVertical: Spacing.lg,
  },
  nutrientKg: { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  nutrientUnit: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  nutrientLabel: { ...Type.labelLarge, color: Colors.onSurface },
  nutrientSub: { ...Type.labelSmall, color: Colors.onSurfaceVariant },

  working: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, lineHeight: 22 },
  footnote: {
    ...Type.bodySmall, color: Colors.onSurfaceVariant,
    marginTop: Spacing.lg, lineHeight: 20,
  },
});
