import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, RefreshControl, Image,
} from 'react-native';
import { useCallback, useMemo, useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { FarmTask } from '@agronavis/shared-types';
import { Colors, Elevation, Radii, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { FireWatchCard } from '@/components/insight/FireWatchCard';
import { FieldCard } from '@/components/farm/FieldCard';
import { ConditionsCard } from '@/components/insight/ConditionsCard';
import { useNdvi, useSatellitePasses } from '@/hooks/useSatellite';
import { monitoringState, rootZoneState, vigourState } from '@/features/insight/cardState';
import { FieldChips } from '@/components/farm/FieldChips';
import { TaskRow } from '@/components/insight/TaskRow';
import { NextSeasonCard } from '@/components/insight/NextSeasonCard';
import { VigourCard } from '@/components/insight/VigourCard';
import { MAP_ATTRIBUTION, staticSatelliteUrl } from '@/features/insight/staticMap';
import { RootZoneCard } from '@/components/insight/RootZoneCard';
import { SectionHead } from '@/components/ui';
import { AppBar } from '@/components/navigation/AppBar';
import { SchemeCard } from '@/components/insight/SchemeCard';
import { SCHEMES } from '@/features/schemes/seed';

import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useFarmer } from '@/hooks/useFarmer';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useActiveCrops } from '@/hooks/useActiveCrops';
import { useTimelineTasks } from '@/hooks/useTimelineTasks';
import { useWeather } from '@/hooks/useWeather';
import { useFertiliserPlan } from '@/hooks/useFertiliserPlan';
import { buildSchedule, currentDose } from '@/features/fertiliser/schedule';
import { useSoilHealth } from '@/hooks/useSoilHealth';
import { useNotifications } from '@/hooks/useNotifications';
import { useFarmStore } from '@/store/useFarmStore';

/** "Fri, 20 Nov" — the shape a date takes everywhere on this screen. */
const DUE = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

function Skeleton({ width, height, borderRadius = 8 }: { width: number | string; height: number; borderRadius?: number }) {
  return (
    <View style={[styles.skeleton, { width: width as number, height, borderRadius }]} />
  );
}


/** The glyph for a kind of work, falling back to a plain calendar. */
const TASK_ICON: Record<string, React.ComponentProps<typeof MaterialIcons>['name']> = {
  irrigation: 'water-drop',
  sowing: 'eco',
  harvesting: 'agriculture',
  fertilizer: 'science',
  fertiliser: 'science',
  pest: 'pest-control',
  spray: 'sanitizer',
};

/** "Today", or the weekday and date a job falls on. */
function dueLabel(task: FarmTask): string {
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return 'Scheduled';
  if (isDueToday(task)) return 'Today';
  return due.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

function isDueToday(task: FarmTask): boolean {
  const today = new Date().toISOString().split('T')[0];
  return task.dueDate === today && task.status !== 'overdue';
}


function EmptyFarmState({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIcon}>
        <MaterialIcons name="agriculture" size={48} color={Colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>No Fields Yet</Text>
      <Text style={styles.emptyDesc}>
        Add your first farm plot to see tasks, soil health, and weather — all in one place.
      </Text>
      <TouchableOpacity onPress={onPress} style={styles.emptyBtn} activeOpacity={0.88}>
        <MaterialIcons name="add-location-alt" size={20} color="#fff" />
        <Text style={styles.emptyBtnText}>Add Your First Farm</Text>
      </TouchableOpacity>
    </View>
  );
}

function initialsOf(name: string | undefined): string {
  if (!name) return 'A';
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

export default function DashboardScreen() {
  const router = useRouter();
  const tabBarHeight = useTabBarHeight();
  const activeFieldId = useFarmStore((s) => s.activeFieldId);

  const activeFarmId  = useFarmStore((s) => s.activeFarmId);

  // What Sentinel-2 last saw of this field, for the monitoring card below.
  const satellite = useSatellitePasses();
  const ndvi = useNdvi();
  const vigour = vigourState({
    hasField: Boolean(activeFieldId),
    isLoading: ndvi.isLoading,
    available: ndvi.available,
    latest: ndvi.latest,
    change: ndvi.change,
  });
  const monitoring = monitoringState({
    hasField: Boolean(activeFieldId),
    isLoading: satellite.isLoading,
    available: satellite.available,
    mapped: satellite.mapped,
    lastClear: satellite.lastClear,
    latestPass: satellite.passes[0] ?? null,
    nextExpected: satellite.nextExpected,
  });
  const setActiveField = useFarmStore((s) => s.setActiveField);

  const { data: farmer, refetch: refetchFarmer } = useFarmer();

  /**
   * The tiles show one word each — the rating that won. The report behind them
   * carries the distribution, the micronutrients and how many samples it rests
   * on.
   *
   * Keyed on the selected field's farm, not the farmer's profile: a farmer with
   * land in two states would otherwise read the same report for both, and it
   * would disagree with the weather, which follows the farm.
   */
  const openSoilReport = useCallback(() => {
    if (activeFieldId) {
      router.push({ pathname: '/soil-report', params: { fieldId: activeFieldId } } as never);
      return;
    }
    if (activeFarmId) {
      router.push({ pathname: '/soil-report', params: { farmId: activeFarmId } } as never);
      return;
    }
    if (!farmer?.state) return;
    router.push({
      pathname: '/soil-report',
      params: {
        state: farmer.state,
        ...(farmer.district ? { district: farmer.district } : {}),
      },
    } as never);
  }, [router, activeFieldId, activeFarmId, farmer?.state, farmer?.district]);
  const { data: fields, isLoading: fieldsLoading, refetch: refetchFields } = useFarmFields();
  const { data: tasks, isLoading: tasksLoading, completeTask, refetch: refetchTasks } = useTimelineTasks();
  const { levels, isLoading: soilLoading, isRegional, hasNoCoverage } = useSoilHealth();
  const { current: weather, data: weatherBundle, waterDeficitMm, isLoading: weatherLoading, refetch: refetchWeather } = useWeather(activeFarmId, activeFieldId);
  const { data: fertiliser } = useFertiliserPlan(activeFieldId);
  /**
   * The next dose in a line. The card shows what to do next, not an
   * inventory — "9 bags of urea, today" is the sentence; the full list
   * belongs on the plan itself.
   */
  const fertiliserNext = useMemo(() => {
    if (!fertiliser) return null;
    const schedule = buildSchedule({
      plan: fertiliser.plan,
      sownOn: fertiliser.sownOn,
      fieldId: fertiliser.fieldId,
      cropName: fertiliser.crop.name,
    });
    const next = currentDose(schedule);
    const lead = next?.products[0];
    if (!next || !lead) return null;
    const when =
      next.status === 'today' ? 'today' : next.status === 'due' ? 'overdue' : DUE.format(next.date);
    return `${lead.bags} bags of ${lead.name.toLowerCase()}, ${when}`;
  }, [fertiliser]);
  const { unread, refetch: refetchAlerts } = useNotifications();


  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchFarmer(),
      refetchFields(),
      refetchTasks(),
      refetchWeather(),
      refetchAlerts(),
    ]);
    setRefreshing(false);
  }, [refetchFarmer, refetchFields, refetchTasks, refetchWeather, refetchAlerts]);

  /**
   * Pick a field if none is chosen, or if the chosen one has been deleted.
   *
   * The farm screen has always done this; the dashboard never did, so anyone
   * who opened the app and stayed on the dashboard had no field selected — and
   * every farm-scoped query sat disabled behind it, which is why the weather,
   * soil and fire cards rendered nothing on a farm that had fields.
   */
  useEffect(() => {
    if (!fields || fields.length === 0) return;
    const stillThere = fields.some((f) => f.id === activeFieldId);
    if (stillThere) return;
    const first = fields[0]!;
    setActiveField(first.id, first.farmId);
  }, [fields, activeFieldId, setActiveField]);

  /**
   * The same reading the root-zone card used to show on its own.
   *
   * NASA POWER publishes soil wetness two to three days behind and not for
   * every day, so the most recent day carrying one is the reading — not
   * today, and not zero.
   */
  const latestSolar = [...(weatherBundle?.solar ?? [])]
    .reverse()
    .find((d) => typeof d.soilWetnessRoot === 'number');

  const rootZone = rootZoneState({
    hasField: Boolean(activeFieldId),
    isLoading: weatherLoading,
    latest: latestSolar,
    waterDeficitMm,
  });

  /** Water in against water out, said as advice rather than a number. */
  const irrigation = (() => {
    if (waterDeficitMm === null) return { headline: null, detail: null, note: null };
    if (waterDeficitMm <= 0) {
      return {
        headline: 'No need to water today',
        detail: 'Rain has covered what the crop used.',
        note: null,
      };
    }
    return {
      headline: `Water about ${Math.round(waterDeficitMm)} mm`,
      detail: 'What the crop has used since the last rain.',
      note: `${Math.round(waterDeficitMm)} mm short`,
    };
  })();

  const { byField: cropByField } = useActiveCrops();

  /**
   * One scheme, as a way into the directory — not as a deadline.
   *
   * This used to rank by nearest closing date and put that countdown in
   * front of every farmer. The dates are one all-India figure per scheme in
   * a local seed whose own comment says to treat it as needing a source
   * before it is shown as advice, while real cut-offs move by state, season
   * and crop. So the home screen offered a deadline that was wrong for most
   * of the people reading it, in the most prominent place the app has, and
   * correcting one needed an app release.
   *
   * Ranking by date is what made it a deadline. Without that it is a
   * signpost to a directory that describes itself honestly, and the card no
   * longer counts down. A real per-state date, served by the API with a
   * source and a checked-on date, is what would earn the countdown back.
   */
  const nextScheme = useMemo(() => SCHEMES[0] ?? null, []);

  /** The same ground the grid was read from, as a satellite still. */
  const basemap = useMemo(() => staticSatelliteUrl(ndvi.bounds, 380, 150), [ndvi.bounds]);

  const greeting = farmer?.fullName ? `Hello, ${farmer.fullName.split(' ')[0]}` : 'Hello';
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const activeField = fields?.find((f) => f.id === activeFieldId);


  const hasFields = fields && fields.length > 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <AppBar
        avatarUrl={farmer?.avatarUrl}
        initials={initialsOf(farmer?.fullName)}
        unread={unread}
        onSearch={() => router.push('/search' as never)}
        onSpeak={() => router.push({ pathname: '/search', params: { listen: '1' } } as never)}
        onAlerts={() => router.push('/alerts' as never)}
        onProfile={() => router.push('/profile' as never)}
      />

      <ScrollView
        // Clear of the tab bar AND the Sahayak pill that floats above it,
        // otherwise the last card — Add a crop, on a farm with none — sits
        // behind one or the other and cannot be tapped.
        contentContainerStyle={[
          Layout.content,
          styles.scroll,
          { paddingBottom: tabBarHeight + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >

        {/*
          Who and when, before the readings.
          Dropped when the design had no room for it; a farmer opening the
          app before dawn should still see the date they are planning
          against, and their own name is what makes it theirs.
        */}
        <View style={styles.greetBlock}>
          <Text style={styles.greetDate}>{today.toUpperCase()}</Text>
          {farmer ? (
            <Text style={styles.greetName}>{greeting}</Text>
          ) : (
            <Skeleton width={200} height={30} borderRadius={8} />
          )}
        </View>

        {/*
          The chips come before the readings, not after them.
          Everything below is about one plot — the weather, the soil, the
          tasks — so which plot has to be settled first. Placed under the
          field card it read as a property of that card rather than the
          control for the whole screen.
        */}
        {hasFields && fields && fields.length > 1 ? (
          <FieldChips
            fields={fields}
            activeFieldId={activeFieldId}
            cropByField={cropByField}
            onSelect={setActiveField}
            onAdd={() => router.push('/(tabs)/farm' as never)}
          />
        ) : null}

        {weatherLoading ? (
          <Skeleton width="100%" height={240} borderRadius={Radii.xxxl} />
        ) : (
          <ConditionsCard
            fieldName={activeField?.name ?? 'Your field'}
            temperature={weather?.temp ?? null}
            feelsLike={weather?.feelsLike ?? null}
            description={weather?.description ?? null}
            humidity={weather?.humidity ?? null}
            windKph={weather?.windSpeed ?? null}
            rainChance={null}
            irrigationHeadline={irrigation.headline}
            irrigationDetail={irrigation.detail}
            soilMoisture={rootZone.pct === null ? null : rootZone.pct / 100}
            moistureNote={irrigation.note}
            onPress={() => router.push('/weather-report' as never)}
          />
        )}

        {nextScheme ? (
          <SchemeCard
            scheme={nextScheme}
            onPress={() => router.push({ pathname: '/schemes/[id]', params: { id: nextScheme.id } } as never)}
          />
        ) : null}

        {fieldsLoading ? (
          <View style={{ gap: 12 }}>
            <Skeleton width="100%" height={140} borderRadius={Radii.xxl} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Skeleton width="32%" height={60} borderRadius={Radii.lg} />
              <Skeleton width="32%" height={60} borderRadius={Radii.lg} />
              <Skeleton width="32%" height={60} borderRadius={Radii.lg} />
            </View>
          </View>
        ) : !hasFields ? (
          <EmptyFarmState onPress={() => router.push('/(tabs)/farm' as any)} />
        ) : (
          <>
            <SectionHead
              title="Your field"
              actionLabel="All fields"
              onAction={() => router.push('/(tabs)/farm' as never)}
            />
            {soilLoading || !activeField ? (
              <Skeleton width="100%" height={240} borderRadius={Radii.xxxl} />
            ) : (
              <FieldCard
                name={activeField.name}
                areaAcres={activeField.areaAcres}
                crop={cropByField[activeField.id]}
            fertiliser={fertiliserNext}
            onFertiliser={() => router.push('/fertiliser' as never)}
                levels={levels}
                sourceLabel={
                  hasNoCoverage ? 'No survey here' : isRegional ? 'District estimate' : 'Your soil test'
                }
                canAddTest={isRegional || hasNoCoverage}
                // Straight to what the satellite saw once there is a reading;
                // the farm list is the right place only before there is one.
                onOpen={() => router.push((vigour.kind === 'ready' ? '/crop-health' : '/(tabs)/farm') as never)}
                onAddTest={() => router.push('/soil/add')}
                onOpenReport={openSoilReport}
                onAddCrop={() => router.push('/crops' as never)}
                onBestCrop={() => router.push({ pathname: '/crops', params: { sort: 'profit' } } as never)}
              />
            )}

            {/*
              Only once there is something growing. A field with no crop is
              already being asked what will go in it by the card above, and
              a second "add a crop" button under a heading about tasks said
              the same thing twice in two different voices.
            */}
            {activeField && cropByField[activeField.id] ? (
              <>
                <SectionHead
                  title="Upcoming tasks"
                  actionLabel={tasks && tasks.length > 3 ? 'All tasks' : undefined}
                  onAction={tasks && tasks.length > 3 ? () => router.push('/(tabs)/farm' as never) : undefined}
                  aside={tasks && tasks.length > 0 ? `${tasks.length} this week` : undefined}
                />

                {tasksLoading ? (
                  <Skeleton width="100%" height={200} borderRadius={Radii.xxl} />
                ) : tasks && tasks.length > 0 ? (
                  <View style={styles.taskGroup}>
                    {tasks.slice(0, 5).map((task, i, shown) => (
                      <TaskRow
                        key={task.id}
                        title={task.title}
                        meta={`${activeField.name} · ${dueLabel(task)}`}
                        tag={isDueToday(task) ? 'Due today' : undefined}
                        icon={TASK_ICON[task.taskType ?? ''] ?? 'event'}
                        first={i === 0}
                        last={i === shown.length - 1}
                        done={task.status === 'completed'}
                        onToggle={() => completeTask.mutate(task.id)}
                      />
                    ))}
                  </View>
                ) : (
                  <NextSeasonCard
                    cropName={cropByField[activeField.id] ?? null}
                    onPlan={() => router.push('/crops' as never)}
                  />
                )}
              </>
            ) : null}

          </>
        )}

        <SectionHead title="From the satellites" aside="this field" />

        {/*
          Measured water first, then what the camera saw, then the fires.
          All three are about this field and all three change daily, so they
          sit under one heading rather than arriving as unrelated cards.
        */}
        <RootZoneCard
          percent={rootZone.pct}
          band={rootZone.band}
          note={
            rootZone.disagreement === 'wetter-than-balance'
              ? `The water balance says ${Math.round(waterDeficitMm ?? 0)} mm short, but the soil measures ${(rootZone.band ?? 'wetter').toLowerCase()}. Dig a hand's depth before you water.`
              : rootZone.disagreement === 'drier-than-balance'
                ? 'The balance says there is enough, but the soil measures dry. Check before you skip a watering.'
                : waterDeficitMm !== null && waterDeficitMm > 0
                  ? rootZone.band === 'Wet'
                    // Under the 20 mm the state machine calls a conflict, but
                    // still contradictory to read: wet soil beside an
                    // instruction to water. Say which one to act on.
                    ? `The balance says ${Math.round(waterDeficitMm)} mm short, but the soil is still wet. It can wait a day.`
                    : `The water balance says ${Math.round(waterDeficitMm)} mm short and the soil reading agrees. Water about ${Math.round(waterDeficitMm)} mm.`
                  : rootZone.pct === null
                    ? null
                    : 'The balance and the soil reading agree. No watering needed today.'
          }
          noteTone={rootZone.disagreement ? 'differs' : 'agrees'}
          measuredOn={
            rootZone.measuredOn
              ? new Date(rootZone.measuredOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
              : null
          }
          onPress={() => router.push('/root-zone' as never)}
        />

        <VigourCard
          ndvi={vigour.ndvi}
          band={vigour.band}
          changePercent={vigour.changePercent}
          falling={vigour.falling}
          passLabel={monitoring.caption}
          fresh={monitoring.fresh}
          // `monitoring` already distinguishes a field nobody has passed
          // over from one whose passes were all cloud.
          waitingNote={vigour.kind === 'ready' ? null : monitoring.caption}
          // Straight to what the satellite saw once there is a reading; the
          // farm list is the right place only before there is one.
          onPress={() =>
            router.push((vigour.kind === 'ready' ? '/crop-health' : '/(tabs)/farm') as never)
          }
        >
          {/*
            The field under the mask, not the mask on its own.
            Both are drawn from the same sample bounds, so the still and the
            readings line up. A live map here would cost a GL context and a
            tile cache on the heaviest screen in the app to say the same
            thing a single still already says.
          */}
          {basemap ? (
            <Image source={{ uri: basemap }} style={styles.aerialFill} resizeMode="cover" />
          ) : null}
          {ndvi.heatmap ? (
            <Image
              source={{ uri: ndvi.heatmap }}
              style={[styles.aerialFill, styles.aerialOverlay]}
              resizeMode="cover"
            />
          ) : null}
          {!basemap && !ndvi.heatmap ? (
            <View style={styles.aerialEmpty}>
              <MaterialIcons name="satellite-alt" size={40} color="rgba(255,255,255,0.22)" />
            </View>
          ) : null}
          {basemap ? <Text style={styles.attribution}>{MAP_ATTRIBUTION}</Text> : null}
        </VigourCard>

        <FireWatchCard />

      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  greetBlock: { gap: 2, marginBottom: Spacing.xs },
  greetDate: { ...TypeEmphasized.labelMedium, color: Colors.onSurfaceVariant, letterSpacing: 1 },
  greetName: { ...TypeEmphasized.headlineMedium, color: Colors.onSurface },
  aerialFill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  /** Over the still, and translucent enough that the field reads through. */
  aerialOverlay: { opacity: 0.85 },
  attribution: {
    position: 'absolute',
    right: 8,
    bottom: 6,
    fontSize: 9,
    color: 'rgba(255,255,255,0.72)',
  },
  aerialEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  root:          { flex: 1, backgroundColor: Colors.surface },
  taskGroup: { gap: 3 },
  scroll:        { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.lg },
  skeleton:      { backgroundColor: Colors.surfaceContainerHigh },
  // Sits on the bell's top-right corner. Minimum 18px so a two-character
  // count still reads at arm's length in sunlight.

  // Field info card
  fieldInfoCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge,
    padding: Spacing.lg,
    ...Elevation.level1,
  },
  fieldInfoLeft:  { gap: 2 },
  fieldInfoName:  { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  fieldInfoArea:  { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  fieldInfoBtn: {
    width: 36, height: 36, borderRadius: Shape.full,
    backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center',
  },
  regionalBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primaryFixed, borderRadius: Radii.lg,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  regionalText: { ...Type.bodySmall, color: Colors.onSurface, flex: 1 },

  // Fertiliser entry point
  fertCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.extraLarge, padding: Spacing.lg,
  },
  fertIcon: {
    width: 38, height: 38, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primaryContainer,
  },
  fertText: { flex: 1, minWidth: 0 },
  fertTitle: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  fertSub: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 1 },
  // Empty state
  emptyWrap: {
    alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl,
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge, padding: Spacing.xl,
  },
  emptyIcon: {
    width: 96, height: 96, borderRadius: Shape.extraExtraLarge,
    backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle:    { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  emptyDesc: {
    ...Type.bodyMedium, color: Colors.onSurfaceVariant, textAlign: 'center',
    lineHeight: 20, maxWidth: 280,
  },
  emptyBtn: {
    width: '100%', borderRadius: Shape.full, marginTop: Spacing.xs, height: 56,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary,
  },
  emptyBtnText:  { ...TypeEmphasized.titleMedium, color: Colors.onPrimary },
});
