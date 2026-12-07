import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { Shape as Morph, type ShapeName } from '@/features/shapes';
import { useGoBack } from '@/hooks/useGoBack';
import { SCHEMES } from '@/features/schemes/seed';
import { daysLeft, type Scheme } from '@/features/schemes/types';

/**
 * Government schemes a farmer can apply to.
 *
 * Nothing here is personalised. The list is the same for everyone, and says
 * so, because a screen that implies it has checked your eligibility and has
 * not is worse than one that admits it is a directory.
 */

const ICON: Record<Scheme['category'], ShapeName> = {
  insurance: 'cookie12',
  credit: 'clover',
  subsidy: 'sunny',
  income: 'flower',
};

const GLYPH: Record<Scheme['category'], React.ComponentProps<typeof MaterialIcons>['name']> = {
  insurance: 'shield',
  credit: 'credit-card',
  subsidy: 'science',
  income: 'payments',
};

export default function SchemesScreen() {
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/dashboard');
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Schemes</Text>
          <Text style={styles.subtitle}>{SCHEMES.length} you can apply to</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[Layout.content, styles.list, { paddingBottom: insets.bottom + Spacing.xxl }]}>
        <Text style={styles.note}>
          The same list for every farmer. Check the scheme&rsquo;s own page for what
          applies where you are.
        </Text>

        {SCHEMES.map((scheme) => {
          const days = daysLeft(scheme);
          return (
            <Pressable
              key={scheme.id}
              style={styles.card}
              onPress={() => router.push({ pathname: '/schemes/[id]', params: { id: scheme.id } } as never)}
              accessibilityRole="button"
              accessibilityLabel={scheme.fullName}
            >
              <Morph name={ICON[scheme.category]} size={52} color={Colors.secondaryContainer}>
                <MaterialIcons name={GLYPH[scheme.category]} size={22} color={Colors.onSecondaryContainer} />
              </Morph>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{scheme.name}</Text>
                <Text style={styles.cardSummary} numberOfLines={2}>{scheme.summary}</Text>
                {days !== null ? (
                  <Text style={styles.closes}>{days} days left to apply</Text>
                ) : null}
              </View>
              <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  headerText: { flex: 1 },
  title: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  subtitle: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  list: { paddingHorizontal: Spacing.xl, gap: Spacing.md },
  note: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.lg,
    padding: Spacing.lg, borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest, ...Elevation.level1,
  },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  cardSummary: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  closes: { ...TypeEmphasized.labelMedium, color: Colors.tertiary, marginTop: 2 },
});
