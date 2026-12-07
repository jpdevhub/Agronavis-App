import { useState } from 'react';
import { Linking, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';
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
 * screen replaces that estimate with the farmer's own test.
 */

/** Taking the sample wrong makes the lab result meaningless, so it is here. */
const SAMPLING = [
  'Pick 8 to 10 spots across the field, in a zigzag. Skip bunds, trees and manure heaps.',
  'At each spot, dig a V-shaped hole about 15 cm deep and slice a thin layer from its side.',
  'Mix it all in a clean bucket and keep about half a kilo.',
  'Dry it in the shade, bag it, and write your name and field on the bag.',
];

/**
 * The government's own directory of soil testing labs, by state and district.
 *
 * Mapbox has effectively no coverage of these — they are government labs and
 * Krishi Vigyan Kendras, not businesses that register themselves — so a map
 * search for "soil testing laboratory" comes back empty and looks broken.
 * The directory is the real dataset, and this hands the farmer straight to it
 * until we import it and can list labs by distance ourselves.
 */
const LAB_DIRECTORY = 'https://soilhealth.dac.gov.in/soil-testing-laboratory';

export default function SoilAddScreen() {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack('/soil-report');
  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const { data: fields } = useFarmFields();
  const [opening, setOpening] = useState(false);

  const field = fields?.find((f) => f.id === activeFieldId) ?? fields?.[0];

  /**
   * The card, photographed.
   *
   * It is not read automatically — the numbers are typed on the next screen
   * with the photo beside them. Holding a card in one hand while typing with
   * the other is the part this removes.
   */
  async function openCamera() {
    if (opening) return;
    setOpening(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        router.push('/soil/confirm');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.6,
      });
      if (result.canceled) return;
      router.push({ pathname: '/soil/confirm', params: { photo: result.assets[0].uri } });
    } finally {
      setOpening(false);
    }
  }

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
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
          onPress={openCamera}
          accessibilityRole="button"
          accessibilityLabel="Photograph your Soil Health Card"
        >
          <View style={styles.heroArt}>
            <View style={[styles.bracket, styles.bracketTL]} />
            <View style={[styles.bracket, styles.bracketTR]} />
            <View style={[styles.bracket, styles.bracketBL]} />
            <View style={[styles.bracket, styles.bracketBR]} />
            <View style={styles.cardArt}>
              <View style={[styles.cardLine, { width: '78%' }]} />
              <View style={[styles.cardLine, { width: '54%' }]} />
              <View style={styles.cardChips}>
                <View style={[styles.cardChip, { backgroundColor: Colors.tertiaryContainer }]} />
                <View style={[styles.cardChip, { backgroundColor: Colors.primaryFixed }]} />
                <View style={[styles.cardChip, { backgroundColor: '#ffd3d3' }]} />
              </View>
            </View>
          </View>

          <Text style={styles.heroBadge}>FASTEST · RECOMMENDED</Text>
          <Text style={styles.heroTitle}>Scan your Soil Health Card</Text>
          <Text style={styles.heroBody}>
            Take a photo of the card. It sits beside the numbers on the next screen while you
            check them in, and nothing is saved until you say so.
          </Text>
          <View style={styles.heroCta}>
            <MaterialIcons name="photo-camera" size={18} color={Colors.onPrimaryFixed} />
            <Text style={styles.heroCtaText}>Open camera</Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => router.push('/soil/confirm')}
          accessibilityRole="button"
        >
          <View style={styles.rowIcon}>
            <MaterialIcons name="edit" size={20} color={Colors.onSecondaryFixed} />
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Type it from a lab report</Text>
            <Text style={styles.rowBody}>Enter pH, organic carbon, N, P, K and the rest yourself.</Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>

        <View style={styles.labCard}>
          <View style={styles.labHead}>
            <View style={styles.labIcon}>
              <MaterialIcons name="science" size={20} color={Colors.onTertiaryContainer} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>No test yet? Get one done</Text>
              <Text style={styles.rowBody}>
                Government soil labs and Krishi Vigyan Kendras test soil for farmers.
              </Text>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [styles.labCta, pressed && styles.pressed]}
            onPress={() => Linking.openURL(LAB_DIRECTORY)}
            accessibilityRole="link"
          >
            <MaterialIcons name="map" size={18} color={Colors.onTertiaryContainer} />
            <Text style={styles.labCtaText}>Find labs near me</Text>
          </Pressable>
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

const BRACKET = 22;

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
  lede: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  pressed: { opacity: 0.85 },

  // The dark card, where the camera lives
  hero: {
    borderRadius: Shape.large,
    backgroundColor: Colors.onPrimaryFixed,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  heroArt: {
    height: 116,
    borderRadius: Shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  bracket: { position: 'absolute', width: BRACKET, height: BRACKET, borderColor: Colors.primaryFixed },
  bracketTL: { top: 0, left: 24, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 6 },
  bracketTR: { top: 0, right: 24, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 6 },
  bracketBL: { bottom: 0, left: 24, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 6 },
  bracketBR: { bottom: 0, right: 24, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 6 },
  cardArt: {
    width: '58%',
    backgroundColor: Colors.surface,
    borderRadius: Shape.small,
    padding: Spacing.md,
    gap: 6,
  },
  cardLine: { height: 6, borderRadius: 3, backgroundColor: Colors.outlineVariant },
  cardChips: { flexDirection: 'row', gap: 5, marginTop: 4 },
  cardChip: { flex: 1, height: 12, borderRadius: 3 },

  heroBadge: { ...TypeEmphasized.labelSmall, color: Colors.primaryFixed, letterSpacing: 0.8 },
  heroTitle: { ...TypeEmphasized.titleLarge, color: Colors.surface },
  heroBody: { ...Type.bodyMedium, color: Colors.secondaryFixedDim },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    height: 48,
    borderRadius: Shape.full,
    backgroundColor: Colors.primaryFixed,
  },
  heroCtaText: { ...TypeEmphasized.titleSmall, color: Colors.onPrimaryFixed },

  // Type it in
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Shape.large,
    backgroundColor: Colors.surfaceContainerLow,
    padding: Spacing.lg,
  },
  rowIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.secondaryFixed,
    alignItems: 'center', justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  rowBody: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  // Find a lab
  labCard: {
    borderRadius: Shape.large,
    backgroundColor: Colors.tertiaryContainer,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  labHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  labIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  labCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 44,
    borderRadius: Shape.full,
    borderWidth: 1,
    borderColor: Colors.onTertiaryContainer,
  },
  labCtaText: { ...TypeEmphasized.labelLarge, color: Colors.onTertiaryContainer },

  sectionTitle: {
    ...TypeEmphasized.labelSmall,
    color: Colors.onSurfaceVariant,
    letterSpacing: 1,
    marginTop: Spacing.md,
  },
  steps: { gap: Spacing.md },
  step: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  stepNumText: { ...TypeEmphasized.labelMedium, color: Colors.onPrimary },
  stepText: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, flex: 1 },
});
