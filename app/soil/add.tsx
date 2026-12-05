import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useGoBack } from '@/hooks/useGoBack';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useFarmStore } from '@/store/useFarmStore';

/**
 * How a farmer gets their own soil numbers into the app.
 *
 * Until they do, every nutrient figure on screen is a district average from
 * the Soil Health Card scheme — right for a district, wrong for a field. This
 * screen exists to replace that estimate with the farmer's own test, so it
 * leads with the way that works today and says plainly what each path costs.
 */

/** Taking the sample wrong makes the lab result meaningless, so it is here. */
const SAMPLING = [
  'Pick 8 to 10 spots across the field, in a zigzag. Skip bunds, trees and manure heaps.',
  'At each spot, dig a V-shaped hole about 15 cm deep and slice a thin layer from its side.',
  'Mix it all in a clean bucket and keep about half a kilo.',
  'Dry it in the shade, bag it, and write your name and field on the bag.',
];

export default function SoilAddScreen() {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack('/soil-report');
  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const { data: fields } = useFarmFields();

  const field = fields?.find((f) => f.id === activeFieldId) ?? fields?.[0];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>Add your soil test</Text>
          {field && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {field.name} · {field.areaAcres.toFixed(2)} acres
            </Text>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[Layout.content, styles.body, { paddingBottom: insets.bottom + Spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lede}>
          Your fertiliser plan and Home card switch from the district estimate to your own
          field&rsquo;s numbers.
        </Text>

        <Pressable
          style={({ pressed }) => [styles.card, styles.cardPrimary, pressed && styles.pressed]}
          onPress={() => router.push('/soil/confirm')}
          accessibilityRole="button"
        >
          <View style={styles.badge}>
            <Text style={styles.badgeText}>WORKS NOW · RECOMMENDED</Text>
          </View>
          <Text style={styles.cardTitle}>Type it from your card or lab report</Text>
          <Text style={styles.cardBody}>
            Enter pH, organic carbon, N, P and K. You can fill in only what your report lists.
          </Text>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>Enter numbers</Text>
            <MaterialIcons name="arrow-forward" size={18} color={Colors.onPrimary} />
          </View>
        </Pressable>

        <View style={[styles.card, styles.cardSoon]}>
          <View style={styles.soonRow}>
            <MaterialIcons name="photo-camera" size={20} color={Colors.onSurfaceVariant} />
            <Text style={styles.soonLabel}>COMING SOON</Text>
          </View>
          <Text style={styles.cardTitle}>Scan your Soil Health Card</Text>
          <Text style={styles.cardBody}>
            Photograph the card and we read the numbers off it, with a check before anything is
            saved. Not ready yet — type them in for now.
          </Text>
        </View>

        <View style={[styles.card, styles.cardSoon]}>
          <View style={styles.soonRow}>
            <MaterialIcons name="science" size={20} color={Colors.onSurfaceVariant} />
            <Text style={styles.soonLabel}>COMING SOON</Text>
          </View>
          <Text style={styles.cardTitle}>No test yet? Find a lab</Text>
          <Text style={styles.cardBody}>
            Government soil labs and Krishi Vigyan Kendras test soil for farmers, often free.
            A searchable list of the ones near you is on the way.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>HOW TO TAKE A SAMPLE</Text>
        <View style={styles.steps}>
          {SAMPLING.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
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
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  title: { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  subtitle: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  body: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.md },
  lede: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, marginBottom: Spacing.xs },

  card: { borderRadius: Shape.large, padding: Spacing.lg, gap: Spacing.xs },
  cardPrimary: { backgroundColor: Colors.secondaryContainer },
  cardSoon: { borderWidth: 1, borderColor: Colors.outlineVariant },
  pressed: { opacity: 0.85 },

  badge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primary,
    borderRadius: Shape.small,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    marginBottom: Spacing.xs,
  },
  badgeText: { ...TypeEmphasized.labelSmall, color: Colors.onPrimary, letterSpacing: 0.6 },

  soonRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xs },
  soonLabel: { ...TypeEmphasized.labelSmall, color: Colors.onSurfaceVariant, letterSpacing: 1 },

  cardTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  cardBody: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },

  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    height: 40,
    paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full,
    backgroundColor: Colors.primary,
  },
  ctaText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },

  sectionTitle: {
    ...TypeEmphasized.labelSmall,
    color: Colors.onSurfaceVariant,
    letterSpacing: 1,
    marginTop: Spacing.lg,
  },
  steps: { gap: Spacing.md },
  step: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center', justifyContent: 'center',
  },
  stepNumText: { ...TypeEmphasized.labelMedium, color: Colors.onPrimaryFixed },
  stepText: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, flex: 1 },
});
