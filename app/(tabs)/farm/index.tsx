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
import { Avatar, ButtonGroup, EmptyState, Loader, SectionHead } from '@/components/ui';
import { FieldRow, type FieldHealth } from '@/components/farm/FieldRow';
import { SummaryRow } from '@/components/farm/SummaryRow';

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

  const heroMap = staticSatelliteUrl(ndvi.bounds, 640, 360);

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

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>My Farms</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {list.length} field{list.length === 1 ? '' : 's'} · {totalAcres.toFixed(1)} acres
          </Text>
        </View>
        <Pressable onPress={() => router.push('/profile' as never)} accessibilityLabel="Profile">
          <Avatar uri={farmer?.avatarUrl} name={farmer?.fullName} size={40} />
        </Pressable>
      </View>

      <View style={styles.segments}>
        <ButtonGroup
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'map', label: 'Map' },
            { value: 'fields', label: 'Fields' },
          ]}
          value="overview"
          onChange={(v) => {
            if (v === 'map') router.push('/(tabs)/farm/map' as never);
            if (v === 'fields') router.push('/(tabs)/farm/fields' as never);
          }}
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
            onAction={() => router.push('/(tabs)/farm/fields' as never)}
          />

          <View style={styles.list}>
            {list.map((field) => {
              const { health, label } = healthOf(field.id);
              return (
                <FieldRow
                  key={field.id}
                  name={field.name}
                  areaAcres={field.areaAcres}
                  crop={cropByField[field.id] ?? null}
                  health={health}
                  healthLabel={label}
                  bounds={field.id === hero?.id ? ndvi.bounds : null}
                  onPress={() => {
                    setActiveField(field.id, field.farmId);
                    router.push('/crop-health' as never);
                  }}
                />
              );
            })}
          </View>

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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  subtitle: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 1 },

  segments: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md },

  scroll: { paddingHorizontal: Spacing.xl, gap: Spacing.md },
  list: { gap: Spacing.sm },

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
