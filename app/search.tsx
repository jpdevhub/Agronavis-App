import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useGoBack } from '@/hooks/useGoBack';
import { useSahayakVoice } from '@/features/sahayak/useSahayakVoice';
import { useFarmer } from '@/hooks/useFarmer';
import { DESTINATIONS, GROUP_LABEL, type Destination, type DestinationGroup } from '@/features/search/destinations';
import { matchDestinations } from '@/features/search/match';

/**
 * One way into everything.
 *
 * The app has more screens than four tabs can carry, and the ones a farmer
 * needs least often are the ones hardest to find by navigating. Typing a word
 * is the shortest path to any of them, so every destination is indexed here —
 * including by words the screens themselves never use.
 *
 * Sahayak sits at the bottom rather than the top: it answers questions, this
 * screen opens pages, and offering the assistant first would send someone
 * looking for the mandi price into a conversation instead.
 */

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'field', label: 'Field' },
  { key: 'money', label: 'Money' },
  { key: 'advice', label: 'Advice' },
  { key: 'account', label: 'Account' },
] as const;

type Filter = (typeof FILTERS)[number]['key'];

export default function SearchScreen() {
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/dashboard');
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  /**
   * The microphone types, it does not ask.
   *
   * Speech here fills the search box, so a farmer who cannot comfortably
   * type still reaches any screen by name. Sahayak has its own button in the
   * navigation row — sending the microphone there instead would mean there
   * was no way to search by voice at all.
   */
  const { data: farmer } = useFarmer();
  const voice = useSahayakVoice(farmer?.language ?? 'en');

  // Arriving from the bar's microphone starts listening straight away, so
  // one tap gets from the home screen to speaking.
  const { listen: autoListen } = useLocalSearchParams<{ listen?: string }>();
  const startedListening = useRef(false);
  useEffect(() => {
    if (startedListening.current || autoListen !== '1') return;
    startedListening.current = true;
    voice.listen();
  }, [autoListen, voice]);

  useEffect(() => {
    if (voice.heard) setQuery(voice.heard);
  }, [voice.heard]);

  const results = useMemo(() => {
    const pool = filter === 'all' ? DESTINATIONS : DESTINATIONS.filter((d) => d.group === filter);
    return matchDestinations(query, pool);
  }, [query, filter]);

  /** Grouped, so a long list still reads as a map of the app. */
  const grouped = useMemo(() => {
    const out = new Map<DestinationGroup, Destination[]>();
    for (const d of results) {
      const list = out.get(d.group);
      if (list) list.push(d);
      else out.set(d.group, [d]);
    }
    return [...out.entries()];
  }, [results]);

  const trimmed = query.trim();

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.back} hitSlop={8} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.field}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Agronavis"
            placeholderTextColor={Colors.onSurfaceVariant}
            style={styles.input}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search Agronavis"
          />
          {trimmed.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear">
              <MaterialIcons name="close" size={20} color={Colors.onSurfaceVariant} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => (voice.listening ? voice.stopListening() : voice.listen())}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={voice.listening ? 'Stop listening' : 'Search by voice'}
            >
              <MaterialIcons
                name={voice.listening ? 'stop-circle' : 'mic'}
                size={22}
                color={voice.listening ? Colors.error : Colors.onSurfaceVariant}
              />
            </Pressable>
          )}
        </View>
      </View>

      {/*
        A horizontal ScrollView in a column has no height of its own, so the
        results below it took the whole screen and squeezed this row down to
        the tops of the chips. It has to be told not to grow or shrink.
      */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filters}
        keyboardShouldPersistTaps="handled"
      >
        {FILTERS.map((f) => {
          const on = f.key === filter;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              {on ? <MaterialIcons name="check" size={16} color={Colors.onSecondaryContainer} /> : null}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={[Layout.content, styles.list, { paddingBottom: insets.bottom + Spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {grouped.map(([group, items]) => (
          <View key={group} style={styles.group}>
            <Text style={styles.groupLabel}>{GROUP_LABEL[group]}</Text>
            {items.map((d) => (
              <Pressable
                key={`${d.group}-${d.title}`}
                style={styles.row}
                onPress={() => router.push(d.href as never)}
                accessibilityRole="button"
                accessibilityLabel={`${d.title}. ${d.summary}`}
              >
                <View style={styles.rowIcon}>
                  <MaterialIcons name={d.icon} size={22} color={Colors.primary} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{d.title}</Text>
                  <Text style={styles.rowSummary} numberOfLines={1}>{d.summary}</Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
              </Pressable>
            ))}
          </View>
        ))}

        {results.length === 0 ? (
          <Text style={styles.none}>
            No page matches “{trimmed}”. Sahayak may still be able to answer it.
          </Text>
        ) : null}

        <Pressable
          style={styles.ask}
          onPress={() =>
            router.push(
              trimmed
                ? ({ pathname: '/sahayak', params: { q: trimmed } } as never)
                : ('/sahayak' as never),
            )
          }
          accessibilityRole="button"
          accessibilityLabel={trimmed ? `Ask Sahayak about ${trimmed}` : 'Ask Sahayak'}
        >
          <View style={styles.askText}>
            <Text style={styles.askTitle}>
              {trimmed ? `Ask Sahayak about “${trimmed}”` : 'Ask Sahayak'}
            </Text>
            <Text style={styles.askBody}>
              For advice, not pages: when to sow, what it costs, why leaves curl.
            </Text>
          </View>
          <MaterialIcons name="arrow-forward" size={22} color={Colors.onForest} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm,
  },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    minHeight: 52, paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full, borderWidth: 2, borderColor: Colors.primary,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  input: { ...Type.bodyLarge, flex: 1, color: Colors.onSurface, paddingVertical: Spacing.sm },
  filterRow: { flexGrow: 0, flexShrink: 0 },
  filters: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    minHeight: 36, paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full, borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  chipOn: { backgroundColor: Colors.secondaryContainer, borderColor: 'transparent' },
  chipText: { ...Type.labelLarge, color: Colors.onSurfaceVariant },
  chipTextOn: { ...TypeEmphasized.labelLarge, color: Colors.onSecondaryContainer },
  list: { paddingHorizontal: Spacing.lg, gap: Spacing.lg, paddingTop: Spacing.xs },
  group: { gap: Spacing.xs },
  groupLabel: {
    ...TypeEmphasized.labelMedium, color: Colors.onSurfaceVariant,
    letterSpacing: 1, marginLeft: Spacing.sm, marginBottom: Spacing.xs,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    padding: Spacing.md, borderRadius: Shape.large,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  rowIcon: {
    width: 40, height: 40, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.secondaryContainer,
  },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  rowSummary: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  none: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, paddingHorizontal: Spacing.sm },
  ask: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    padding: Spacing.lg, borderRadius: Shape.extraLarge,
    backgroundColor: Colors.forest, ...Elevation.level1,
  },
  askText: { flex: 1, gap: 2 },
  askTitle: { ...TypeEmphasized.titleMedium, color: Colors.onForest },
  askBody: { ...Type.bodySmall, color: 'rgba(255,255,255,0.78)' },
});
