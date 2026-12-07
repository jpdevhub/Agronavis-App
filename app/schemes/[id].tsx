import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useGoBack } from '@/hooks/useGoBack';
import { SCHEMES } from '@/features/schemes/seed';
import { daysLeft } from '@/features/schemes/types';
import { ScreenError } from '@/components/ui';

/**
 * One scheme, in enough detail to decide whether to apply.
 *
 * The apply button opens the scheme's own site rather than collecting
 * anything here. Applications need documents verified in person, and a form
 * in this app would imply an application had been made when none had.
 */
export default function SchemeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack('/schemes');
  const insets = useSafeAreaInsets();

  const scheme = SCHEMES.find((s) => s.id === id);
  if (!scheme) {
    return <ScreenError error={new Error('That scheme is not in the list.')} retry={() => goBack()} />;
  }

  const days = daysLeft(scheme);

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[Layout.content, styles.body, { paddingBottom: insets.bottom + 120 }]}>
        <Text style={styles.name}>{scheme.name}</Text>
        <Text style={styles.fullName}>{scheme.fullName}</Text>
        <Text style={styles.summary}>{scheme.summary}</Text>

        {days !== null ? (
          <View style={styles.deadline}>
            <MaterialIcons name="schedule" size={18} color={Colors.onTertiaryContainer} />
            <Text style={styles.deadlineText}>{days} days left to apply this season</Text>
          </View>
        ) : (
          <View style={[styles.deadline, styles.openAll]}>
            <MaterialIcons name="event-available" size={18} color={Colors.onSecondaryContainer} />
            <Text style={[styles.deadlineText, styles.openAllText]}>Open all year</Text>
          </View>
        )}

        {scheme.farmerShare ? (
          <Section title="What you pay">
            <Text style={styles.para}>{scheme.farmerShare}</Text>
          </Section>
        ) : (
          <Section title="What you pay">
            <Text style={styles.para}>Nothing. The scheme carries the cost.</Text>
          </Section>
        )}

        <Section title="Who it is for">
          {scheme.eligibility.map((line) => (
            <Bullet key={line} text={line} />
          ))}
        </Section>

        <Section title="What to take">
          {scheme.documents.map((doc) => (
            <Bullet key={doc} text={doc} />
          ))}
        </Section>

        <Text style={styles.disclaimer}>
          Terms change season to season. The scheme&rsquo;s own page is the only
          version that counts.
        </Text>
      </ScrollView>

      <View style={[styles.cta, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <Pressable
          style={styles.ctaBtn}
          onPress={() => Linking.openURL(scheme.officialUrl)}
          accessibilityRole="link"
          accessibilityLabel={`Open the official page for ${scheme.fullName}`}
        >
          <Text style={styles.ctaText}>Open the official page</Text>
          <MaterialIcons name="open-in-new" size={20} color={Colors.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <MaterialIcons name="check" size={18} color={Colors.primary} />
      <Text style={styles.para}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  header: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  iconBtn: {
    width: 38, height: 38, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  body: { paddingHorizontal: Spacing.xl, gap: Spacing.md },
  name: { ...TypeEmphasized.headlineMedium, color: Colors.onSurface },
  fullName: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, marginTop: -Spacing.sm },
  summary: { ...Type.bodyLarge, color: Colors.onSurface },
  deadline: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.md, borderRadius: Shape.large,
    backgroundColor: Colors.tertiaryContainer,
  },
  deadlineText: { ...TypeEmphasized.labelLarge, color: Colors.onTertiaryContainer },
  openAll: { backgroundColor: Colors.secondaryContainer },
  openAllText: { color: Colors.onSecondaryContainer },
  section: { gap: Spacing.sm, marginTop: Spacing.sm },
  sectionTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  bullet: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  para: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, flex: 1 },
  disclaimer: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: Spacing.lg },
  cta: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg,
    backgroundColor: Colors.surfaceContainerLow,
    borderTopLeftRadius: Shape.extraLarge, borderTopRightRadius: Shape.extraLarge,
    ...Elevation.level3,
  },
  ctaBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    minHeight: 56, borderRadius: Shape.full, backgroundColor: Colors.primary,
  },
  ctaText: { ...TypeEmphasized.titleMedium, color: Colors.onPrimary },
});
