import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, Image, RefreshControl,
} from 'react-native';
import { useCallback, useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import type { FarmTask } from '@agronavis/shared-types';
import { Colors, Elevation, Radii, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { FireWatchCard } from '@/components/insight/FireWatchCard';
import { useNdvi, useSatellitePasses } from '@/hooks/useSatellite';
import { monitoringState, vigourState } from '@/features/insight/cardState';
import { FieldCarousel } from '@/components/farm/FieldCarousel';
import { RootZoneCard } from '@/components/insight/RootZoneCard';
import { SAHAYAK_FAB_SPACE } from '@/features/sahayak';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useFarmer } from '@/hooks/useFarmer';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useTimelineTasks } from '@/hooks/useTimelineTasks';
import { useWeather } from '@/hooks/useWeather';
import { useFertiliserPlan } from '@/hooks/useFertiliserPlan';
import { useSoilHealth } from '@/hooks/useSoilHealth';
import { useNotifications } from '@/hooks/useNotifications';
import { useFarmStore } from '@/store/useFarmStore';

function Skeleton({ width, height, borderRadius = 8 }: { width: number | string; height: number; borderRadius?: number }) {
  return (
    <View style={[styles.skeleton, { width: width as number, height, borderRadius }]} />
  );
}

const NPK_COLORS: Record<string, { bg: string; text: string }> = {
  High:   { bg: Colors.secondaryContainer, text: Colors.onSecondaryContainer },
  Medium: { bg: Colors.tertiaryFixed,      text: Colors.onTertiaryContainer  },
  Low:    { bg: Colors.errorContainer,     text: Colors.onErrorContainer     },
  'N/A':  { bg: Colors.surfaceContainerHigh, text: Colors.onSurfaceVariant  },
};

function StatChip({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const colors = NPK_COLORS[value] ?? NPK_COLORS['N/A'];
  const body = (
    <>
      <Text style={[styles.statChipValue, { color: colors.text }]}>{value}</Text>
      {/* PHOSPHORUS is three characters longer than the others and wrapped to
          a second line, which made its chip taller than the two beside it.
          Shrink to fit rather than hyphenate a nutrient name. */}
      <Text
        style={styles.statChipLabel}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </>
  );

  // One word hides the distribution behind it; the report shows the spread.
  if (!onPress) {
    return <View style={[styles.statChip, { backgroundColor: colors.bg }]}>{body}</View>;
  }

  return (
    <TouchableOpacity
      style={[styles.statChip, { backgroundColor: colors.bg }]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}. Open the soil health report.`}
    >
      {body}
    </TouchableOpacity>
  );
}

const TASK_TYPE_META: Record<string, { icon: React.ComponentProps<typeof MaterialIcons>['name']; color: string }> = {
  fertilizer_application: { icon: 'science',    color: Colors.tertiaryFixed },
  pest_scan:              { icon: 'bug-report',  color: Colors.errorContainer },
  irrigation:             { icon: 'water-drop',  color: Colors.primaryFixed },
  sowing:                 { icon: 'agriculture', color: Colors.secondaryContainer },
  harvesting:             { icon: 'grass',       color: Colors.secondaryContainer },
  soil_prep:              { icon: 'terrain',     color: Colors.surfaceContainerHigh },
  market_prep:            { icon: 'store',       color: Colors.primaryFixed },
};

function isDueToday(task: FarmTask): boolean {
  const today = new Date().toISOString().split('T')[0];
  return task.dueDate === today && task.status !== 'overdue';
}

function TaskCard({ task, onComplete }: { task: FarmTask; onComplete: () => void }) {
  const meta = TASK_TYPE_META[task.taskType ?? ''] ?? { icon: 'event-note' as const, color: Colors.surfaceContainerHigh };
  const overdue = task.status === 'overdue';
  const today   = isDueToday(task);

  return (
    <View style={styles.taskCard}>
      <View style={[styles.taskIconWrap, { backgroundColor: meta.color }]}>
        <MaterialIcons name={meta.icon} size={22} color={Colors.primary} />
      </View>
      <View style={styles.taskCardLeft}>
        {(overdue || today) && (
          <View style={[styles.taskTag, { backgroundColor: overdue ? Colors.errorContainer : Colors.tertiaryFixed }]}>
            <Text style={styles.taskTagText}>{overdue ? 'OVERDUE' : 'DUE TODAY'}</Text>
          </View>
        )}
        <Text style={styles.taskTitle}>{task.title}</Text>
        {task.description ? (
          <Text style={styles.taskDesc} numberOfLines={2}>{task.description}</Text>
        ) : null}
        <Text style={styles.taskDue}>
          Due {new Date(task.dueDate + 'T00:00:00').toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short',
          })}
        </Text>
      </View>
      <TouchableOpacity style={styles.taskDoneBtn} onPress={onComplete} activeOpacity={0.8}>
        <MaterialIcons name="check" size={18} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

function weatherIcon(icon: string): React.ComponentProps<typeof MaterialIcons>['name'] {
  if (icon.startsWith('01')) return 'wb-sunny';
  if (icon.startsWith('02') || icon.startsWith('03')) return 'cloud';
  if (icon.startsWith('04')) return 'cloud';
  if (icon.startsWith('09') || icon.startsWith('10')) return 'grain';
  if (icon.startsWith('11')) return 'flash-on';
  if (icon.startsWith('13')) return 'ac-unit';
  return 'wb-cloudy';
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
  const insets = useSafeAreaInsets();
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

  const { data: farmer, isLoading: farmerLoading, refetch: refetchFarmer } = useFarmer();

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
  const { current: weather, isLoading: weatherLoading, refetch: refetchWeather } = useWeather(activeFarmId, activeFieldId);
  const { data: fertiliser } = useFertiliserPlan(activeFieldId);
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

  const activeField = fields?.find((f) => f.id === activeFieldId);
  const hasFields = fields && fields.length > 0;
  const greeting  = farmer?.fullName ? `Hello, ${farmer.fullName.split(' ')[0]}` : 'Hello';

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md }]}>
        <TouchableOpacity onPress={() => router.push('/profile' as any)} activeOpacity={0.85}>
          {farmerLoading ? (
            <Skeleton width={40} height={40} borderRadius={20} />
          ) : farmer?.avatarUrl ? (
            <Image source={{ uri: farmer.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>{initialsOf(farmer?.fullName)}</Text>
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.logo}>Agronavis</Text>
        <TouchableOpacity
          style={styles.notifBtn}
          activeOpacity={0.8}
          onPress={() => router.push('/alerts' as never)}
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `Alerts, ${unread} unread` : 'Alerts'}
        >
          <MaterialIcons
            name={unread > 0 ? 'notifications-active' : 'notifications-none'}
            size={24}
            color={Colors.primary}
          />
          {unread > 0 ? (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      <ScrollView
        // Clear of the tab bar AND the Sahayak pill that floats above it,
        // otherwise the last card — Add a crop, on a farm with none — sits
        // behind one or the other and cannot be tapped.
        contentContainerStyle={[
          Layout.content,
          styles.scroll,
          { paddingBottom: tabBarHeight + SAHAYAK_FAB_SPACE + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >

        <View style={styles.greetRow}>
          <View style={styles.greetLeft}>
            {farmerLoading
              ? <Skeleton width={200} height={28} borderRadius={8} />
              : <Text style={styles.greetName}>{greeting}</Text>
            }
            <Text style={styles.greetDate}>{today}</Text>
          </View>

          <TouchableOpacity
            style={styles.weatherCard}
            onPress={() => router.push('/weather-report' as any)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Open the full weather record"
          >
            {weatherLoading ? (
              <View style={{ gap: 4 }}>
                <Skeleton width={60} height={28} />
                <Skeleton width={50} height={14} />
              </View>
            ) : weather ? (
              <>
                <View>
                  <Text style={styles.weatherTitle}>WEATHER</Text>
                  <Text style={styles.weatherTemp}>{Math.round(weather.temp)}°C</Text>
                  <Text style={styles.weatherCond} numberOfLines={1}>
                    {weather.description}
                  </Text>
                </View>
                <MaterialIcons
                  name={weatherIcon(weather.icon)}
                  size={40}
                  color={Colors.primary}
                />
              </>
            ) : (
              <>
                <View>
                  <Text style={styles.weatherTitle}>WEATHER</Text>
                  <Text style={styles.weatherTemp}>--°C</Text>
                  <Text style={styles.weatherCond}>Add a field to see weather</Text>
                </View>
                <MaterialIcons name="wb-cloudy" size={40} color={Colors.outline} />
              </>
            )}
          </TouchableOpacity>
        </View>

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
            {fields.length > 1 && (
              <FieldCarousel
                fields={fields}
                activeFieldId={activeFieldId}
                onSelect={setActiveField}
                state={farmer?.state}
              />
            )}

            <View style={{ gap: 6 }}>
              <View style={styles.statRow}>
                {soilLoading ? (
                  <>
                    <Skeleton width="31%" height={60} borderRadius={Radii.lg} />
                    <Skeleton width="31%" height={60} borderRadius={Radii.lg} />
                    <Skeleton width="31%" height={60} borderRadius={Radii.lg} />
                  </>
                ) : (
                  <>
                    <StatChip label="Nitrogen"   value={levels.nitrogen}   onPress={openSoilReport} />
                    <StatChip label="Phosphorus" value={levels.phosphorus} onPress={openSoilReport} />
                    <StatChip label="Potassium"  value={levels.potassium}  onPress={openSoilReport} />
                  </>
                )}
              </View>
              {!soilLoading && (isRegional || hasNoCoverage) && (
                <View style={styles.regionalBadge}>
                  <MaterialIcons name="info-outline" size={13} color={Colors.primary} />
                  <Text style={styles.regionalText}>
                    {hasNoCoverage
                      ? 'No Soil Health Card data for your state yet — record a soil test to see nutrients.'
                      : 'District baseline — add a soil test for precise data'}
                  </Text>
                </View>
              )}
            </View>

            {activeField && (
              <View style={styles.fieldInfoCard}>
                <View style={styles.fieldInfoLeft}>
                  <Text style={styles.fieldInfoName}>{activeField.name}</Text>
                  <Text style={styles.fieldInfoArea}>{activeField.areaAcres.toFixed(2)} acres</Text>
                </View>
                <TouchableOpacity
                  style={styles.fieldInfoBtn}
                  // Straight to what the satellite saw once there is a reading; the
          // farm list is the right place only before there is one.
          onPress={() =>
            router.push((vigour.kind === 'ready' ? '/crop-health' : '/(tabs)/farm') as never)
          }
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="arrow-forward" size={18} color={Colors.primary} />
                </TouchableOpacity>
              </View>
            )}

            {/* What to buy, for the crop already in the ground. The plan was
                only ever reachable while choosing a crop, and "how much urea"
                is a question that arrives weeks after that decision. */}
            {fertiliser ? (
              <TouchableOpacity
                style={styles.fertCard}
                onPress={() => router.push('/fertiliser' as any)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`What to buy for ${fertiliser.crop.name}`}
              >
                <View style={styles.fertIcon}>
                  <MaterialIcons name="science" size={20} color={Colors.onPrimaryContainer} />
                </View>
                <View style={styles.fertText}>
                  <Text style={styles.fertTitle} numberOfLines={1}>
                    Fertiliser for {fertiliser.crop.name}
                  </Text>
                  <Text style={styles.fertSub} numberOfLines={1}>
                    {fertiliser.plan.products.length > 0
                      ? fertiliser.plan.products
                          .map((p) => `${p.bags} bag${p.bags === 1 ? '' : 's'} ${p.name}`)
                          .join(' · ')
                      : 'Worked out for this field'}
                  </Text>
                </View>
                <MaterialIcons name="arrow-forward" size={18} color={Colors.primary} />
              </TouchableOpacity>
            ) : null}

            <Text style={styles.sectionTitle}>UPCOMING TASKS</Text>

            {tasksLoading ? (
              <View style={{ gap: 12 }}>
                <Skeleton width="100%" height={100} borderRadius={Radii.xxl} />
                <Skeleton width="100%" height={100} borderRadius={Radii.xxl} />
              </View>
            ) : tasks && tasks.length > 0 ? (
              <View style={{ gap: 12 }}>
                {tasks.slice(0, 5).map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onComplete={() => completeTask.mutate(task.id)}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.noTasksBox}>
                <MaterialIcons name="eco" size={36} color={Colors.primary} />
                <Text style={styles.noTasksText}>No crop on this field yet</Text>
                <Text style={styles.noTasksSub}>
                  Add what you are growing and the season&apos;s sowing, fertiliser, pest and
                  harvest dates are laid out for you.
                </Text>
                <TouchableOpacity
                  style={styles.addCropBtn}
                  onPress={() => router.push('/crops' as any)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                >
                  <MaterialIcons name="add" size={20} color={Colors.onPrimary} />
                  <Text style={styles.addCropText}>Add a crop</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* What the satellites say, above the aerial card: both are about
            this field, and these two are the ones that change daily. */}
        <RootZoneCard />
        <FireWatchCard />

        <TouchableOpacity
          style={styles.aerialCard}
          // Straight to what the satellite saw once there is a reading; the
          // farm list is the right place only before there is one.
          onPress={() =>
            router.push((vigour.kind === 'ready' ? '/crop-health' : '/(tabs)/farm') as never)
          }
          activeOpacity={0.9}
        >
          <View style={styles.aerialLiveBadge}>
            {/* The dot only goes green when a satellite has genuinely had a
                clear look recently. The map itself is an undated mosaic. */}
            <View style={[styles.liveDot, !monitoring.fresh && styles.liveDotIdle]} />
            <Text style={styles.liveBadgeText}>SATELLITE VIEW</Text>
          </View>
          <View style={styles.aerialBottom}>
            <Text style={styles.aerialTitle}>Farm Monitoring</Text>
            {/* Vigour when it has been measured; otherwise the pass record,
                which at least says when a satellite last looked. */}
            {vigour.kind === 'ready' ? (
              <>
                <Text style={styles.aerialSub}>
                  Crop vigour {vigour.ndvi!.toFixed(2)} · {vigour.band}
                  {vigour.changePercent !== null
                    ? ` · ${vigour.changePercent > 0 ? 'up' : 'down'} ${Math.abs(vigour.changePercent)}%`
                    : ''}
                </Text>
                {vigour.falling ? (
                  <Text style={styles.aerialWarn}>
                    Falling since the last pass — worth walking the field
                  </Text>
                ) : null}
              </>
            ) : (
              <Text style={styles.aerialSub}>{monitoring.caption}</Text>
            )}
          </View>
          <MaterialIcons name="map" size={72} color="rgba(255,255,255,0.16)" style={styles.aerialGlyph} />
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root:          { flex: 1, backgroundColor: Colors.surface },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md,
    backgroundColor: 'rgba(248,249,255,0.92)',
    ...Elevation.level3,
  },
  avatar:        { width: 40, height: 40, borderRadius: Shape.full, borderWidth: 2, borderColor: Colors.primaryFixed },
  avatarFallback:{ backgroundColor: Colors.primaryFixed, alignItems: 'center', justifyContent: 'center' },
  avatarInitials:{ ...TypeEmphasized.labelLarge, color: Colors.onPrimaryContainer },
  logo:          { ...TypeEmphasized.headlineSmall, color: Colors.primary },
  notifBtn:      { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  // Sits on the bell's top-right corner. Minimum 18px so a two-character
  // count still reads at arm's length in sunlight.
  notifBadge: {
    position: 'absolute', top: 4, right: 2,
    minWidth: 18, height: 18, borderRadius: Shape.full,
    paddingHorizontal: 4,
    backgroundColor: Colors.error,
    alignItems: 'center', justifyContent: 'center',
  },
  notifBadgeText: { ...TypeEmphasized.labelSmall, color: Colors.onPrimary },
  scroll:        { paddingHorizontal: Spacing.xl, paddingTop: Spacing.xl, gap: Spacing.lg },
  skeleton:      { backgroundColor: Colors.surfaceContainerHigh },

  // Greeting
  greetRow:      { flexDirection: 'row', gap: Spacing.md, alignItems: 'stretch' },
  greetLeft:     { flex: 1, gap: Spacing.xs, justifyContent: 'center' },
  greetName:     { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  greetDate:     { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  weatherCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge,
    borderWidth: 1, borderColor: Colors.outlineVariant,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    width: 168,
  },
  weatherTitle:  { ...Type.labelSmall, letterSpacing: 1.2, color: Colors.onSurfaceVariant },
  weatherTemp:   { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  weatherCond:   { ...Type.labelMedium, color: Colors.onSurfaceVariant, maxWidth: 80 },

  // Field selector

  // NPK stats
  statRow:       { flexDirection: 'row', gap: 8 },
  statChip:      { flex: 1, borderRadius: Shape.largeIncreased, paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, alignItems: 'center', gap: 2 },
  statChipValue: { ...TypeEmphasized.titleSmall },
  statChipLabel: {
    ...Type.labelSmall, color: Colors.onSurfaceVariant, textTransform: 'uppercase',
    // Tighter than the default: the longest of the three has to fit on one
    // line at the same size as the others for the row to read as a set.
    letterSpacing: 0.2, textAlign: 'center',
  },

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

  // Tasks
  sectionTitle:  { ...TypeEmphasized.titleSmall, color: Colors.onSurface, marginTop: Spacing.xs },
  taskCard: {
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge,
    padding: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    ...Elevation.level2,
  },
  taskIconWrap: {
    width: 48, height: 48, borderRadius: Shape.large,
    alignItems: 'center', justifyContent: 'center',
  },
  taskCardLeft:  { flex: 1, gap: 4 },
  taskTag:       { alignSelf: 'flex-start', borderRadius: Shape.extraSmall, paddingHorizontal: 8, paddingVertical: 3 },
  taskTagText:   { ...TypeEmphasized.labelSmall, color: Colors.onErrorContainer },
  taskTitle:     { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  taskDesc:      { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  taskDue:       { ...Type.bodySmall, color: Colors.outline, fontStyle: 'italic' },
  taskDoneBtn: {
    width: 44, height: 44, borderRadius: Shape.full,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },

  // No tasks
  fertCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.xxl, padding: Spacing.lg, marginBottom: Spacing.md,
  },
  fertIcon: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primaryContainer,
  },
  fertText: { flex: 1, minWidth: 0 },
  fertTitle: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  fertSub: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 1 },
  addCropBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 48, paddingHorizontal: 22, marginTop: 6,
    borderRadius: Radii.full, backgroundColor: Colors.primary,
  },
  addCropText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },
  noTasksBox: {
    alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl,
    backgroundColor: Colors.surfaceContainerLowest, borderRadius: Shape.extraLarge,
  },
  noTasksText:  { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  noTasksSub:   { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  // Farm monitoring
  aerialCard: {
    height: 160, borderRadius: Shape.extraLarge, overflow: 'hidden',
    backgroundColor: Colors.primary, justifyContent: 'flex-end', padding: 16,
    ...Elevation.level4,
  },
  aerialGlyph:      { position: 'absolute', right: 12, bottom: 8 },
  aerialLiveBadge: {
    position: 'absolute', top: 16, left: 16,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: Radii.full,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  liveDotIdle:   { backgroundColor: 'rgba(255,255,255,0.45)' },
  liveDot:          { width: 7, height: 7, borderRadius: Shape.full, backgroundColor: Colors.secondaryFixed },
  liveBadgeText:    { ...TypeEmphasized.labelSmall, letterSpacing: 1.5, color: Colors.onPrimary },
  aerialBottom:     { },
  aerialTitle:      { ...TypeEmphasized.titleLarge, color: Colors.onPrimary },
  aerialSub:        { ...Type.bodySmall, color: 'rgba(255,255,255,0.78)', marginTop: 2 },
  aerialWarn:       { ...TypeEmphasized.labelMedium, color: Colors.errorContainer, marginTop: 4 },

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
