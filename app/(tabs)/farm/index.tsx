import { useCallback, useMemo, useState } from 'react';
import {
  Image, Pressable, RefreshControl, ScrollView,
  StatusBar, StyleSheet, Text, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useFarmer } from '@/hooks/useFarmer';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useActiveCrops } from '@/hooks/useActiveCrops';
import { useFarmFires } from '@/hooks/useFires';
import { useNdvi } from '@/hooks/useSatellite';
import { useFarmStore } from '@/store/useFarmStore';
import { fireWatchState, vigourState } from '@/features/insight/cardState';
import { staticSatelliteUrl } from '@/features/insight/staticMap';
import { boundsOfPolygon } from '@/features/maps/bounds';
import { Avatar, ButtonGroup, EmptyState, Loader, SectionHead } from '@/components/ui';
import { FieldTile } from '@/components/farm/FieldTile';
import type { FieldHealth } from '@/components/farm/FieldRow';
import { SummaryRow } from '@/components/farm/SummaryRow';
import { Pager } from '@/features/farm/Pager';
import { FieldsPage, type FieldEntry } from '@/features/farm/FieldsPage';
import { MapPage, type MapField } from '@/features/farm/MapPage';

/** The three views, in the order the control shows them. */
const PAGES = ['overview', 'map', 'fields'] as const;

/**
 * The holding at a glance: what it looks like from above, which plots need
 * attention, and the two readings that change daily.
 *
 * Fields, not farms. The old screen grouped plots under the farm record they
 * belong to, which is how the database thinks and not how a farmer does —
 * most have one farm and several fields, so every plot sat under one heading
 * that said nothing.
 */
export default function MyFarmsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);

  const { data: farmer } = useFarmer();
  const { data: fields, isLoading, refetch } = useFarmFields();
  const { byField: cropByField } = useActiveCrops();
  const { activeFieldId, setActiveField } = useFarmStore();

  const ndvi = useNdvi();
  const fires = useFarmFires();

  const list = useMemo(() => fields ?? [], [fields]);
  const totalAcres = useMemo(
    () => list.reduce((sum, f) => sum + (f.areaAcres ?? 0), 0),
    [list],
  );

  /** The field the hero card is about: the chosen one, else the first. */
  const hero = useMemo(
    () => list.find((f) => f.id === activeFieldId) ?? list[0] ?? null,
    [list, activeFieldId],
  );

  const vigour = vigourState({
    hasField: Boolean(hero),
    isLoading: ndvi.isLoading,
    available: ndvi.available,
    latest: ndvi.latest,
    change: ndvi.change,
  });

  const fire = fireWatchState({
    hasField: Boolean(hero),
    isLoading: fires.isLoading,
    mapped: fires.report?.mapped,
    live: fires.live,
    fires: fires.fires,
    upwindCount: fires.upwindCount,
    activeCount: fires.activeCount,
  });

  const heroMap = staticSatelliteUrl(
    ndvi.bounds ?? boundsOfPolygon(hero?.polygon),
    640,
    360,
  );

  /**
   * One description of each plot, shared by the three views.
   *
   * Built once here rather than in each page, so the map, the cards and the
   * list cannot disagree about whether a field is healthy.
   */
  const entries: FieldEntry[] = useMemo(
    () =>
      list.map((field) => {
        const { health, label } = healthOf(field.id);
        return {
          field,
          crop: cropByField[field.id] ?? null,
          health,
          healthLabel: label,
          advice:
            health === 'alert'
              ? 'The last pass read thin cover here. Worth a look on the ground.'
              : cropByField[field.id]
                ? null
                : 'Nothing planted. Add a crop and see what pays best here.',
          // From the field's own boundary, which arrived with the list.
          // The NDVI report covers one field at a time, so reading bounds
          // from it left every other plot with a grey square.
          bounds: boundsOfPolygon(field.polygon),
        };
      }),
    // `healthOf` reads the vigour state, which is already a dependency of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, cropByField, hero?.id, ndvi.bounds, vigour.kind, vigour.band],
  );

  const mapFields: MapField[] = useMemo(
    () =>
      entries.map((e) => ({
        field: e.field,
        crop: e.crop,
        health: e.health,
        healthLabel: e.healthLabel,
        next: e.advice,
        waterLabel: null,
      })),
    [entries],
  );

  const cropCount = useMemo(
    () => entries.filter((e) => e.crop).length,
    [entries],
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refetch();
    setTimeout(() => setRefreshing(false), 700);
  }, [refetch]);

  /** What the chip on a field says, and in which colour. */
  function healthOf(fieldId: string): { health: FieldHealth; label: string | null } {
    if (fieldId !== hero?.id || vigour.kind !== 'ready' || !vigour.band) {
      return { health: 'unknown', label: null };
    }
    if (vigour.band === 'Bare' || vigour.band === 'Not crop') {
      return { health: 'alert', label: vigour.band };
    }
    if (vigour.band === 'Sparse') return { health: 'watch', label: vigour.band };
    return { health: 'healthy', label: vigour.band };
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* Actions sit on their own row above the title, which is why the
          title can be as large as the design asks for. */}
      <View style={[styles.actions, { paddingTop: insets.top + Spacing.xs }]}>
        <Pressable
          onPress={() => router.push('/search' as never)}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <MaterialIcons name="search" size={24} color={Colors.onSurfaceVariant} />
        </Pressable>
        <Pressable onPress={() => router.push('/profile' as never)} accessibilityLabel="Profile">
          <Avatar uri={farmer?.avatarUrl} name={farmer?.fullName} size={40} />
        </Pressable>
      </View>

      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={1}>My Farms</Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {list.length} field{list.length === 1 ? '' : 's'} · {totalAcres.toFixed(1)} acres
        </Text>
      </View>

      <View style={styles.segments}>
        <ButtonGroup
          options={[
            { value: 'overview', label: 'Overview', icon: 'check' },
            { value: 'map', label: 'Map', icon: 'map' },
            { value: 'fields', label: 'Fields', icon: 'layers' },
          ]}
          value={PAGES[page]}
          onChange={(v) => setPage(PAGES.indexOf(v))}
        />
      </View>

      {isLoading ? (
        <View style={styles.centre}><Loader size={48} /></View>
      ) : list.length === 0 ? (
        <EmptyState
          icon="agriculture"
          title="No fields yet"
          description="Draw your first boundary on the satellite map and everything else follows from it."
          actionLabel="Map a field"
          onAction={() => router.push('/(tabs)/farm/map' as never)}
        />
      ) : (
        <Pager index={page} onIndexChange={setPage}>
          <ScrollView
            contentContainerStyle={[
              Layout.content,
              styles.scroll,
              { paddingBottom: tabBarHeight + Spacing.xl },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
            }
          >
            {/* The holding from above. The badge says what the satellite made of
                it, because that is the question the picture raises. */}
            <Pressable
              style={styles.hero}
              onPress={() => router.push('/crop-health' as never)}
              accessibilityRole="button"
              accessibilityLabel="Crop health"
            >
              {heroMap ? (
                <Image source={{ uri: heroMap }} style={styles.heroImage} />
              ) : (
                <View style={[styles.heroImage, styles.heroFallback]}>
                  <MaterialIcons name="satellite-alt" size={40} color={Colors.outlineVariant} />
                </View>
              )}
              <View style={styles.heroScrim} />
              {vigour.kind === 'ready' && vigour.band ? (
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>Crop health · {vigour.band}</Text>
                </View>
              ) : null}
              <View style={styles.heroFoot}>
                <Text style={styles.heroName} numberOfLines={1}>{hero?.name ?? 'Your field'}</Text>
                <View style={styles.heroLink}>
                  <Text style={styles.heroLinkText}>Open map</Text>
                  <MaterialIcons name="arrow-forward" size={16} color={Colors.onPrimary} />
                </View>
              </View>
            </Pressable>

            <SectionHead
              title="Your fields"
              actionLabel="See all"
              onAction={() => setPage(2)}
            />

            {/* A run of cards rather than a column. The next one shows a sliver
                of itself past the edge, which is how the row says there is
                more — a list that ends flush with the screen does not. */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tileScroll}
              contentContainerStyle={styles.tileRow}
            >
              {list.map((field) => {
                const { health, label } = healthOf(field.id);
                return (
                  <FieldTile
                    key={field.id}
                    name={field.name}
                    areaAcres={field.areaAcres}
                    crop={cropByField[field.id] ?? null}
                    health={health}
                    healthLabel={label}
                    bounds={boundsOfPolygon(field.polygon)}
                    onPress={() => {
                      setActiveField(field.id, field.farmId);
                      router.push('/crop-health' as never);
                    }}
                  />
                );
              })}
            </ScrollView>

            <SectionHead title="Today" aside="this field" />

            <View style={styles.list}>
              <SummaryRow
                shape="sunny"
                tint={fire.tone === 'upwind' ? Colors.error : Colors.tertiaryContainer}
                title="Fire watch"
                value={
                  fire.kind !== 'ready'
                    ? 'Checking the sky'
                    : fire.fireCount === 0
                      ? 'No fires within 150 km'
                      : fire.upwindCount > 0
                        ? `${fire.upwindCount} upwind of you`
                        : `${fire.fireCount} nearby, none upwind`
                }
                onPress={() => router.push('/fires' as never)}
              />
              <SummaryRow
                shape="clover"
                tint={Colors.primaryFixed}
                title="Root zone"
                value="Soil water and what it means"
                onPress={() => router.push('/root-zone' as never)}
              />
            </View>
          </ScrollView>

          <MapPage
            fields={mapFields}
            selectedId={activeFieldId}
            onSelect={(id) => {
              const f = list.find((x) => x.id === id);
              if (f) setActiveField(f.id, f.farmId);
            }}
            onOpen={(f) => {
              setActiveField(f.id, f.farmId);
              router.push('/crop-health' as never);
            }}
          />

          <ScrollView
            contentContainerStyle={[
              Layout.content,
              styles.scroll,
              { paddingBottom: tabBarHeight + Spacing.xl },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <FieldsPage
              entries={entries}
              cropCount={cropCount}
              totalAcres={totalAcres}
              onOpen={(f) => {
                setActiveField(f.id, f.farmId);
                router.push('/crop-health' as never);
              }}
              onMapNew={() => router.push('/(tabs)/farm/map' as never)}
            />
          </ScrollView>
        </Pager>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  actions: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end',
    gap: 4, height: 56, paddingHorizontal: Spacing.lg,
  },
  iconBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { paddingHorizontal: Spacing.xl },
  // The board's own size: this is the screen's name, and it is allowed to be.
  title: { ...TypeEmphasized.displaySmall, color: Colors.onSurface },
  subtitle: { ...Type.bodyLarge, color: Colors.onSurfaceVariant },

  segments: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.md },

  scroll: { paddingHorizontal: Spacing.xl, gap: Spacing.md },
  list: { gap: Spacing.sm },
  // Held to its own height, and bleeding past the right edge so the next
  // card is visibly cut rather than neatly absent.
  tileScroll: { flexGrow: 0, marginRight: -Spacing.xl },
  tileRow: { gap: Spacing.sm, paddingRight: Spacing.xl },

  hero: {
    height: 180, borderRadius: Shape.extraLarge, overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh, justifyContent: 'flex-end',
  },
  heroImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  heroFallback: { alignItems: 'center', justifyContent: 'center' },
  // The picture is busy; the label needs a floor to sit on.
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  heroBadge: {
    position: 'absolute', top: Spacing.md, left: Spacing.md,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: Shape.full, paddingHorizontal: Spacing.md, paddingVertical: 4,
  },
  heroBadgeText: { ...TypeEmphasized.labelMedium, color: Colors.onSurface },
  heroFoot: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: Spacing.md, padding: Spacing.lg,
  },
  heroName: { ...TypeEmphasized.titleLarge, color: Colors.onPrimary, flexShrink: 1 },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  heroLinkText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },
});
