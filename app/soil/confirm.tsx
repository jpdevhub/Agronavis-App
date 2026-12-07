import { useMemo, useState } from 'react';
import {
  Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StatusBar, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useGoBack } from '@/hooks/useGoBack';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useFarmStore } from '@/store/useFarmStore';
import { soilApi } from '@/services/endpoints';
import {
  MAIN_NUTRIENTS, MICRONUTRIENTS, MORE_MICRONUTRIENTS, SOIL_MEASURES,
  isOutOfRange, parseMeasure, toReading, type Measure,
} from '@/features/soil/measures';

/**
 * The numbers, before they are saved.
 *
 * Nothing here is sent until the farmer presses save. Every box may be left
 * blank — a card listing only N, P and K is still worth more than the district
 * estimate it replaces — and a rating appears beside each number as it is
 * typed, computed the same way the server will compute it.
 */

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function SoilConfirmScreen() {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack('/soil/add');
  const queryClient = useQueryClient();
  const { photo } = useLocalSearchParams<{ photo?: string }>();
  const { data: fields } = useFarmFields();
  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const setActiveField = useFarmStore((s) => s.setActiveField);

  const [values, setValues] = useState<Record<string, string>>({});
  const [showMore, setShowMore] = useState(false);
  const [target, setTarget] = useState<string | null>(activeFieldId);

  const field = fields?.find((f) => f.id === (target ?? activeFieldId)) ?? fields?.[0];

  /** Anything typed that the server would reject, named so it can be fixed. */
  const suspect = useMemo(() => {
    const all = [...MAIN_NUTRIENTS, ...SOIL_MEASURES, ...MICRONUTRIENTS, ...MORE_MICRONUTRIENTS];
    return all.filter((m) => isOutOfRange(m, parseMeasure(values[m.key] ?? '')));
  }, [values]);

  const filled = useMemo(
    () => Object.values(values).some((v) => parseMeasure(v) !== null),
    [values],
  );

  const save = useMutation({
    mutationFn: () => {
      if (!field) throw new Error('No field to save to');
      return soilApi.recordReading(field.id, {
        ...toReading(values),
        enteredBy: photo ? 'scanned' : 'typed',
      });
    },
    onSuccess: () => {
      if (field) setActiveField(field.id, field.farmId);
      // The plan and the Home card both read the estimate this replaces.
      queryClient.invalidateQueries({ queryKey: ['soil'] });
      queryClient.invalidateQueries({ queryKey: ['recommend'] });
      router.replace('/soil-report');
    },
  });

  const set = (key: string) => (text: string) =>
    setValues((v) => ({ ...v, [key]: text }));

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>Check your soil test</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {photo ? 'Read from your Soil Health Card' : 'Type it from your lab report'}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 56}
      >
        <ScrollView
          contentContainerStyle={[Layout.content, styles.body, { paddingBottom: insets.bottom + 120 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {photo && (
            <View style={styles.source}>
              <Image source={{ uri: photo }} style={styles.thumb} resizeMode="cover" />
              <View style={styles.rowText}>
                <Text style={styles.sourceTitle}>Card photographed</Text>
                <Text style={styles.sourceNote} numberOfLines={1}>
                  {DATE.format(new Date())}
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.retake, pressed && styles.pressed]}
                onPress={() => router.replace('/soil/add')}
              >
                <Text style={styles.retakeText}>Retake</Text>
              </Pressable>
            </View>
          )}

          {suspect.length > 0 && (
            <View style={styles.warn}>
              <MaterialIcons name="warning-amber" size={20} color={Colors.onTertiaryContainer} />
              <Text style={styles.warnText}>
                {suspect.length === 1
                  ? `That ${suspect[0].label.toLowerCase()} reading looks too high to be right. Check it against your card.`
                  : 'Some readings look too high to be right. Check them against your card.'}
              </Text>
            </View>
          )}

          <Section title="MAIN NUTRIENTS">
            {MAIN_NUTRIENTS.map((m) => (
              <MeasureRow key={m.key} measure={m} value={values[m.key] ?? ''} onChange={set(m.key)} />
            ))}
          </Section>

          <Section title="SOIL">
            {SOIL_MEASURES.map((m) => (
              <MeasureRow key={m.key} measure={m} value={values[m.key] ?? ''} onChange={set(m.key)} />
            ))}
          </Section>

          <Section title="MICRONUTRIENTS">
            {MICRONUTRIENTS.map((m) => (
              <MeasureRow key={m.key} measure={m} value={values[m.key] ?? ''} onChange={set(m.key)} />
            ))}
            {showMore &&
              MORE_MICRONUTRIENTS.map((m) => (
                <MeasureRow key={m.key} measure={m} value={values[m.key] ?? ''} onChange={set(m.key)} />
              ))}
          </Section>

          {!showMore && (
            <Pressable style={styles.more} onPress={() => setShowMore(true)}>
              <Text style={styles.moreText}>Show sulphur, iron, manganese, copper</Text>
              <MaterialIcons name="chevron-right" size={18} color={Colors.primary} />
            </Pressable>
          )}

          {fields && fields.length > 1 && (
            <>
              <Text style={styles.sectionTitle}>SAVE TO WHICH FIELD?</Text>
              <View style={styles.fieldRow}>
                {fields.map((f) => {
                  const on = f.id === field?.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setTarget(f.id)}
                      style={[styles.fieldChip, on ? styles.fieldChipOn : styles.fieldChipOff]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                    >
                      {on && <MaterialIcons name="check" size={16} color={Colors.onSecondaryContainer} />}
                      <Text style={[styles.fieldChipText, on && styles.fieldChipTextOn]} numberOfLines={1}>
                        {f.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.note}>
            <MaterialIcons name="eco" size={18} color={Colors.primary} />
            <Text style={styles.noteText}>
              Once saved, your fertiliser plan and the Home field card use these numbers instead
              of the district estimate.
            </Text>
          </View>

          {save.isError && (
            <Text style={styles.error}>
              That did not save. Check your connection and try again.
            </Text>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <Pressable
            style={({ pressed }) => [
              styles.save,
              (!filled || !field || save.isPending) && styles.saveOff,
              pressed && styles.pressed,
            ]}
            onPress={() => save.mutate()}
            disabled={!filled || !field || save.isPending}
            accessibilityRole="button"
          >
            <MaterialIcons name="check" size={20} color={Colors.onPrimary} />
            <Text style={styles.saveText} numberOfLines={1}>
              {save.isPending ? 'Saving…' : field ? `Save to ${field.name}` : 'Save'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </>
  );
}

/** One measure: what it is, what it means, and the box holding the number. */
function MeasureRow({
  measure, value, onChange,
}: {
  measure: Measure;
  value: string;
  onChange: (text: string) => void;
}) {
  const parsed = parseMeasure(value);
  const rating = measure.rate(parsed);
  const bad = isOutOfRange(measure, parsed);

  return (
    <View style={[styles.measure, bad && styles.measureBad]}>
      <View style={styles.rowText}>
        <Text style={styles.measureLabel}>{measure.label}</Text>
        <Text style={styles.measureUnit}>{measure.unit}</Text>
        {bad && <Text style={styles.measureWarn}>Check this against your card</Text>}
      </View>

      {rating && (
        <View style={[styles.pill, TONE[rating] ?? TONE.default]}>
          <Text style={[styles.pillText, { color: (TONE[rating] ?? TONE.default).color }]}>{rating}</Text>
        </View>
      )}

      <TextInput
        style={[styles.input, bad && styles.inputBad]}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder="—"
        placeholderTextColor={Colors.outline}
        accessibilityLabel={`${measure.label} in ${measure.unit}`}
        maxLength={7}
      />
    </View>
  );
}

/** A word's tone: low is a problem, sufficient is not, neutral is neither. */
const TONE: Record<string, { backgroundColor: string; color: string }> = {
  Low: { backgroundColor: Colors.tertiaryContainer, color: Colors.onTertiaryContainer },
  Medium: { backgroundColor: Colors.surfaceContainerHigh, color: Colors.onSurfaceVariant },
  High: { backgroundColor: Colors.primaryFixed, color: Colors.onPrimaryFixed },
  Sufficient: { backgroundColor: Colors.primaryFixed, color: Colors.onPrimaryFixed },
  Normal: { backgroundColor: Colors.surfaceContainerHigh, color: Colors.onSurfaceVariant },
  Neutral: { backgroundColor: Colors.secondaryContainer, color: Colors.onSecondaryContainer },
  'Slightly acidic': { backgroundColor: Colors.secondaryContainer, color: Colors.onSecondaryContainer },
  'Slightly alkaline': { backgroundColor: Colors.secondaryContainer, color: Colors.onSecondaryContainer },
  'Strongly acidic': { backgroundColor: Colors.errorContainer, color: Colors.onErrorContainer },
  'Strongly alkaline': { backgroundColor: Colors.errorContainer, color: Colors.onErrorContainer },
  'Slightly saline': { backgroundColor: Colors.tertiaryContainer, color: Colors.onTertiaryContainer },
  Saline: { backgroundColor: Colors.errorContainer, color: Colors.onErrorContainer },
  'Strongly saline': { backgroundColor: Colors.errorContainer, color: Colors.onErrorContainer },
  default: { backgroundColor: Colors.surfaceContainerHigh, color: Colors.onSurfaceVariant },
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  fill: { flex: 1 },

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

  body: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.sm },
  pressed: { opacity: 0.85 },

  // Where it came from
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.large,
    padding: Spacing.md,
  },
  thumb: { width: 56, height: 44, borderRadius: Shape.small, backgroundColor: Colors.surfaceContainerHigh },
  sourceTitle: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  sourceNote: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  retake: {
    height: 34, paddingHorizontal: Spacing.md, borderRadius: Shape.full,
    justifyContent: 'center', backgroundColor: Colors.surfaceContainerHigh,
  },
  retakeText: { ...TypeEmphasized.labelLarge, color: Colors.onSurfaceVariant },

  warn: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: Colors.tertiaryContainer,
    borderRadius: Shape.large,
    padding: Spacing.md,
  },
  warnText: { ...Type.bodyMedium, color: Colors.onTertiaryContainer, flex: 1 },

  sectionTitle: {
    ...TypeEmphasized.labelSmall,
    color: Colors.onSurfaceVariant,
    letterSpacing: 1,
    marginTop: Spacing.md,
  },
  card: { backgroundColor: Colors.surfaceContainerLow, borderRadius: Shape.large, overflow: 'hidden' },

  measure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surface,
  },
  measureBad: { backgroundColor: Colors.tertiaryContainer },
  rowText: { flex: 1, gap: 1 },
  measureLabel: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  measureUnit: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  measureWarn: { ...TypeEmphasized.labelSmall, color: Colors.onTertiaryContainer, marginTop: 2 },

  pill: { borderRadius: Shape.small, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  pillText: { ...TypeEmphasized.labelSmall },

  input: {
    width: 76,
    height: 44,
    borderRadius: Shape.medium,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surface,
    textAlign: 'center',
    ...TypeEmphasized.titleMedium,
    color: Colors.onSurface,
  },
  inputBad: { borderColor: Colors.onTertiaryContainer, borderWidth: 2 },

  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.sm,
  },
  moreText: { ...TypeEmphasized.labelLarge, color: Colors.primary },

  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  fieldChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: Spacing.md,
    borderRadius: Shape.medium,
    maxWidth: '100%',
  },
  fieldChipOn: { backgroundColor: Colors.secondaryContainer },
  fieldChipOff: { borderWidth: 1, borderColor: Colors.outlineVariant },
  fieldChipText: { ...Type.labelLarge, color: Colors.onSurfaceVariant, flexShrink: 1 },
  fieldChipTextOn: { ...TypeEmphasized.labelLarge, color: Colors.onSecondaryContainer },

  note: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.large,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  noteText: { ...Type.bodySmall, color: Colors.onSurfaceVariant, flex: 1 },
  error: { ...Type.bodyMedium, color: Colors.error, marginTop: Spacing.sm },

  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
  },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: Shape.full,
    backgroundColor: Colors.primary,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  saveOff: { opacity: 0.38 },
  saveText: { ...TypeEmphasized.titleMedium, color: Colors.onPrimary },
});
