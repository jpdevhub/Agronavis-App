import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Radii, Shape, Spacing } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { Home } from '@/components/insight/homeType';
import { Skeleton, SectionHead } from '@/components/ui';
import { WaterBalanceCard } from '@/components/weather/WaterBalanceCard';
import { ForecastStrip } from '@/components/weather/ForecastStrip';
import { MeasurementDay } from '@/components/weather/MeasurementDay';
import { useGoBack } from '@/hooks/useGoBack';
import { useWeather } from '@/hooks/useWeather';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useFarmStore } from '@/store/useFarmStore';
import { showAlert } from '@/utils/alert';

/**
 * Everything the weather sources say about this field.
 *
 * Three of them, and they disagree about *when*: OpenWeatherMap is live,
 * its forecast is ahead, and NASA POWER runs two to three days behind. The
 * screen is ordered by how soon each matters and every block names its
 * source, because a farmer comparing a figure here against the radio should
 * be able to tell which one they are looking at.
 */

/** How many POWER days the balance is taken over. */
const BALANCE_DAYS = 3;

export default function WeatherReportScreen() {
  const goBack = useGoBack('/(tabs)/dashboard');
  const insets = useSafeAreaInsets();

  const farmId = useFarmStore((s) => s.activeFarmId);
  const fieldId = useFarmStore((s) => s.activeFieldId);
  const { data: fields } = useFarmFields();
  const { data, current, forecast, waterDeficitMm, isLoading, isError, isStale, refetch } = useWeather(
    farmId,
    fieldId,
  );

  const field = fields?.find((f) => f.id === fieldId) ?? null;

  /** Newest first: the most recent measurement is the one worth reading. */
  const solar = useMemo(
    () => [...(data?.solar ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [data],
  );

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Weather record</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {[field?.name, 'NASA POWER', 'FAO-56'].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Pressable
          onPress={() =>
            showAlert(
              'Where these come from',
              'Conditions and the forecast are OpenWeatherMap, read live. The daily ' +
                'measurements are NASA POWER, which publishes two to three days behind. ' +
                'ET₀ is not measured by anyone — it is computed from those measurements ' +
                'by FAO-56 Penman-Monteith.',
            )
          }
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Where these readings come from"
        >
          <MaterialIcons name="info-outline" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[Layout.content, styles.scroll, { paddingBottom: insets.bottom + Spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {isLoading ? (
          <Skeleton width="100%" height={240} radius={Radii.xxxl} />
        ) : (
          <WaterBalanceCard
            deficitMm={waterDeficitMm}
            days={BALANCE_DAYS}
            areaAcres={field?.areaAcres ?? null}
          />
        )}

        <SectionHead
          title="Right now"
          aside={
            isError
              ? 'Could not reach OpenWeatherMap'
              : isStale
                ? 'OpenWeatherMap · last held'
                : 'OpenWeatherMap · live'
          }
        />
        {isLoading ? (
          <Skeleton width="100%" height={86} radius={Radii.xxl} />
        ) : current ? (
          <View style={styles.nowCard}>
            <Now value={`${Math.round(current.temp)}°`} label={`Feels ${Math.round(current.feelsLike)}°`} />
            <Now value={current.description} label="Sky" wrap />
            <Now value={`${Math.round(current.humidity)}%`} label="Humidity" />
            <Now value={`${Math.round(current.windSpeed)} km/h`} label="Wind" />
          </View>
        ) : (
          <Text style={styles.empty}>No live reading for this field.</Text>
        )}

        <SectionHead title="Next few days" aside="Forecast" />
        {isLoading ? (
          <Skeleton width="100%" height={150} radius={Radii.xxl} />
        ) : forecast.length > 0 ? (
          <ForecastStrip days={forecast} />
        ) : (
          <Text style={styles.empty}>No forecast for this field.</Text>
        )}

        <SectionHead title="Daily measurements" aside="2–3 days behind" />
        {isLoading ? (
          <Skeleton width="100%" height={200} radius={Radii.xxl} />
        ) : solar.length > 0 ? (
          solar.map((day) => <MeasurementDay key={day.date} day={day} />)
        ) : (
          <Text style={styles.empty}>
            NASA POWER has published nothing for this field yet. It runs two to three days
            behind and does not publish every day.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

function Now({ value, label, wrap }: { value: string; label: string; wrap?: boolean }) {
  return (
    <View style={styles.now}>
      <Text style={styles.nowValue} numberOfLines={wrap ? 2 : 1} adjustsFontSizeToFit={!wrap}>
        {value}
      </Text>
      <Text style={styles.nowLabel}>{label}</Text>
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
  nowCard: {
    flexDirection: 'row',
    paddingVertical: Spacing.lg,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  now: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  nowValue: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: Colors.onSurface,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  nowLabel: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant },
  empty: { ...Home.rowMeta },
});
