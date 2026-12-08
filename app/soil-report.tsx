import { useMemo } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { MicronutrientSpread, NutrientSpread, SoilReport } from '@agronavis/shared-types';
import { Colors, Elevation, Radii, Shape, Spacing } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { Home } from '@/components/insight/homeType';
import { Skeleton, SectionHead } from '@/components/ui';
import { BandLegend, SpreadRow, isCloseCall } from '@/components/soil/SpreadRow';
import { MicroRow } from '@/components/soil/MicroRow';
import { soilApi } from '@/services/endpoints';
import { useGoBack } from '@/hooks/useGoBack';
import { showAlert } from '@/utils/alert';

/**
 * The Soil Health Card figures behind the dashboard's one-word estimate.
 *
 * The estimate collapses each nutrient to its dominant band, which hides two
 * things worth knowing: how close the call was, and the micronutrients —
 * boron runs 40–50% deficient across much of India and never reached the
 * farmer at all. Both are here, unreduced.
 *
 * These are district figures, not a test of this field. The screen says so
 * in the chips rather than letting a precise-looking percentage imply
 * otherwise.
 */

const MICRONUTRIENTS: { key: keyof SoilReport['micro']; name: string; symbol: string }[] = [
  { key: 'boron', name: 'Boron', symbol: 'B' },
  { key: 'zinc', name: 'Zinc', symbol: 'Zn' },
  { key: 'sulphur', name: 'Sulphur', symbol: 'S' },
  { key: 'iron', name: 'Iron', symbol: 'Fe' },
  { key: 'manganese', name: 'Manganese', symbol: 'Mn' },
  { key: 'copper', name: 'Copper', symbol: 'Cu' },
];

const MACRONUTRIENTS: { key: keyof SoilReport['macro']; name: string }[] = [
  { key: 'nitrogen', name: 'Nitrogen' },
  { key: 'phosphorus', name: 'Phosphorus' },
  { key: 'potassium', name: 'Potassium' },
  { key: 'organicCarbon', name: 'Organic carbon' },
];

export default function SoilReportScreen() {
  const goBack = useGoBack('/(tabs)/dashboard');
  const insets = useSafeAreaInsets();
  const { fieldId, farmId, state, district } = useLocalSearchParams<{
    fieldId?: string;
    farmId?: string;
    state?: string;
    district?: string;
  }>();

  const query = useQuery<SoilReport | null>({
    queryKey: ['soil', 'report', fieldId, farmId, state, district],
    queryFn: () => soilApi.report({ fieldId, farmId, state, district }),
    enabled: Boolean(fieldId ?? farmId ?? state),
    staleTime: 1000 * 60 * 60 * 24,
  });

  const report = query.data ?? null;

  const place = useMemo(() => {
    if (!report) return [district, state].filter(Boolean).join(', ') || 'this farm';
    return report.district ? `${report.district}, ${report.state}` : report.state;
  }, [report, district, state]);

  /** Nutrients whose top two bands are within ten points of each other. */
  const closeCalls = useMemo(
    () =>
      report
        ? MACRONUTRIENTS.filter(({ key }) => isCloseCall(report.macro[key])).map((m) => m.name)
        : [],
    [report],
  );

  /** Short in a third of samples or more — the ones worth planning around. */
  const shortages = useMemo(() => {
    if (!report) return [];
    return MICRONUTRIENTS.map((m) => {
      const spread: MicronutrientSpread = report.micro[m.key];
      const total = spread.sufficient + spread.deficient;
      return { ...m, spread, pct: total > 0 ? (spread.deficient / total) * 100 : 0 };
    }).sort((a, b) => b.pct - a.pct);
  }, [report]);

  const serious = shortages.filter((s) => s.pct >= 35);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Soil health</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{place}</Text>
        </View>
        <Pressable
          onPress={() =>
            showAlert(
              'What these figures are',
              'Soil Health Card samples from your district, not a test of your own ' +
                'field. They describe what the soil around you tends to hold. A lab ' +
                'test on your plot overrides them.',
            )
          }
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="What these figures are"
        >
          <MaterialIcons name="info-outline" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[Layout.content, styles.scroll, { paddingBottom: insets.bottom + Spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {report ? (
          <View style={styles.chips}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>
                {report.scope === 'district' ? 'District figures' : 'State average'}
                {report.cycle ? ` · cycle ${report.cycle}` : ''}
              </Text>
            </View>
            <View style={styles.chip}>
              <Text style={styles.chipText}>
                {report.samples.toLocaleString('en-IN')} samples
              </Text>
            </View>
          </View>
        ) : null}

        {query.isLoading ? (
          <Skeleton width="100%" height={320} radius={Radii.xxl} />
        ) : !report ? (
          <Text style={styles.empty}>
            The Soil Health Card scheme has published nothing for this district yet. A lab
            test on your own field would fill the gap.
          </Text>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Macronutrients</Text>
                <BandLegend />
              </View>

              {MACRONUTRIENTS.map(({ key, name }) => (
                <SpreadRow key={key} name={name} spread={report.macro[key] as NutrientSpread} />
              ))}

              {closeCalls.length > 0 ? (
                <Text style={styles.closeCall}>
                  Close call: {closeCalls.join(' and ')} {closeCalls.length === 1 ? 'is' : 'are'}{' '}
                  within ten points of the next band, so the one-word reading is less certain
                  than it looks.
                </Text>
              ) : null}
            </View>

            <SectionHead title="Short in many fields" aside="% of samples deficient" />

            {serious.length > 0 ? (
              <View style={styles.alert}>
                <Text style={styles.alertText}>
                  {serious.map((s) => s.name).join(' and ')}{' '}
                  {serious.length === 1 ? 'is' : 'are'} short in{' '}
                  {serious.length === 1
                    ? `about ${Math.round(serious[0]!.pct)}% of`
                    : 'a large share of'}{' '}
                  the fields here.
                </Text>
              </View>
            ) : null}

            <View style={styles.card}>
              {shortages.map((m) => (
                <MicroRow key={m.key} name={m.name} symbol={m.symbol} spread={m.spread} />
              ))}
            </View>

            <Text style={styles.footnote}>
              Micronutrients are not in the dashboard estimate, which carries the three
              macronutrients only.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  headerText: { flex: 1 },
  title: { ...Home.section, fontSize: 24, lineHeight: 30 },
  subtitle: { ...Home.rowMeta },
  scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  chipText: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
  card: {
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  cardTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: Colors.onSurface },
  closeCall: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#7a5900' },
  alert: {
    padding: Spacing.lg,
    borderRadius: Shape.large,
    backgroundColor: Colors.errorContainer,
  },
  alertText: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: Colors.onErrorContainer },
  footnote: { ...Home.provenance },
  empty: { ...Home.rowMeta },
});
