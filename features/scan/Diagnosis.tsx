import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { DiseaseCandidate, DiseaseReference } from '@agronavis/shared-types';
import { Shape as ShapeGlyph } from '@/features/shapes';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { ConfidenceBar } from './ConfidenceBar';
import { Steps } from './Steps';

/**
 * What the model made of the leaf, and what to do about it.
 *
 * The reading leads, the doubt follows it, and the runners-up are shown
 * rather than hidden. A farmer deciding whether to spend money on fungicide
 * is owed the model's second guess — if late blight is five per cent behind
 * early blight, that changes what they buy.
 */

const SEVERITY: Record<string, { bg: string; fg: string }> = {
  low: { bg: Colors.primaryFixed, fg: Colors.onPrimaryFixedVariant },
  moderate: { bg: Colors.tertiaryContainer, fg: Colors.onTertiaryContainer },
  high: { bg: Colors.errorContainer, fg: Colors.onErrorContainer },
};

export function Diagnosis({
  imageUri,
  best,
  others,
  reference,
  fieldName,
  saving,
  saved,
  onSave,
  onSaveElsewhere,
}: {
  imageUri: string;
  best: DiseaseCandidate;
  /** The runners-up, strongest first. */
  others: DiseaseCandidate[];
  /** The library entry, when one matches — it carries the treatment. */
  reference: DiseaseReference | null;
  fieldName: string | null;
  saving: boolean;
  saved: boolean;
  onSave: () => void;
  onSaveElsewhere: () => void;
}) {
  const percent = Math.round(best.confidence * 100);
  const severity = reference?.severity?.toLowerCase() ?? null;
  const tone = severity ? (SEVERITY[severity] ?? SEVERITY.moderate) : null;

  return (
    <>
      <View style={styles.photoWrap}>
        <Image source={{ uri: imageUri }} style={styles.photo} />
        {/* The score rides the photograph rather than sitting under it: the
            picture and how sure we are of it are one statement. */}
        <View style={styles.badge}>
          <ShapeGlyph name="sunny" size={82} color={Colors.primary}>
            <Text style={styles.badgePercent}>{percent}%</Text>
            <Text style={styles.badgeLabel}>match</Text>
          </ShapeGlyph>
        </View>
      </View>

      <View style={styles.headline}>
        <Text style={styles.name}>{best.condition}</Text>
        {reference?.description ? (
          <Text style={styles.latin} numberOfLines={1}>{reference.description}</Text>
        ) : null}
        <Text style={styles.where} numberOfLines={1}>
          {[best.crop, fieldName].filter(Boolean).join(' · ')}
        </Text>
        {tone && severity ? (
          <View style={[styles.severity, { backgroundColor: tone.bg }]}>
            <MaterialIcons name="warning-amber" size={18} color={tone.fg} />
            <Text style={[styles.severityText, { color: tone.fg }]}>
              {severity[0].toUpperCase() + severity.slice(1)}
            </Text>
          </View>
        ) : null}
      </View>

      {/* One button for the obvious place, a second for anywhere else. Split
          rather than a picker, because most scans belong to the field the
          farmer is standing in. */}
      <View style={styles.saveRow}>
        <Pressable
          style={[styles.saveBtn, saved && styles.saveDone]}
          onPress={onSave}
          disabled={saving || saved}
          accessibilityRole="button"
        >
          <MaterialIcons
            name={saved ? 'check' : 'bookmark-border'}
            size={20}
            color={Colors.onPrimary}
          />
          <Text style={styles.saveText} numberOfLines={1}>
            {saved ? 'Saved' : saving ? 'Saving…' : `Save to ${fieldName ?? 'this field'}`}
          </Text>
        </Pressable>
        <Pressable
          style={styles.saveAlt}
          onPress={onSaveElsewhere}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Save to another field"
        >
          <MaterialIcons name="more-horiz" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>How sure is this?</Text>
        <View style={styles.sureRow}>
          <ConfidenceBar value={best.confidence} />
        </View>
        <Text style={styles.surePercent}>{percent}%</Text>

        {others.length > 0 ? (
          <>
            <Text style={styles.eyebrow}>NEXT MOST LIKELY</Text>
            <View style={styles.others}>
              {others.map((candidate) => (
                <View key={candidate.classKey} style={styles.otherRow}>
                  <Text style={styles.otherName} numberOfLines={1}>{candidate.condition}</Text>
                  <Text style={styles.otherPercent}>
                    {Math.round(candidate.confidence * 100)}%
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </View>

      {reference?.treatment?.length ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>What to do</Text>
          <View style={styles.steps}>
            <Steps items={reference.treatment} />
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  photoWrap: { borderRadius: Shape.extraLarge, overflow: 'visible' },
  photo: {
    width: '100%', height: 240,
    borderRadius: Shape.extraLarge, backgroundColor: Colors.surfaceContainerHigh,
  },
  badge: { position: 'absolute', right: -6, bottom: -4 },
  badgePercent: { ...TypeEmphasized.titleMedium, color: Colors.onPrimary, fontSize: 21 },
  badgeLabel: { ...Type.labelSmall, color: Colors.onPrimary, fontSize: 11 },

  headline: { alignItems: 'center', gap: 4, marginTop: Spacing.lg },
  name: { ...TypeEmphasized.displaySmall, color: Colors.onSurface, textAlign: 'center' },
  latin: { ...Type.bodyMedium, color: Colors.onSurfaceVariant, fontStyle: 'italic' },
  where: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  severity: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 32, paddingHorizontal: 12, borderRadius: Shape.medium, marginTop: 4,
  },
  severityText: { ...TypeEmphasized.labelLarge },

  saveRow: { flexDirection: 'row', gap: 2, marginTop: Spacing.lg },
  saveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, backgroundColor: Colors.primary,
    borderTopLeftRadius: Shape.full, borderBottomLeftRadius: Shape.full,
    borderTopRightRadius: Shape.extraSmall, borderBottomRightRadius: Shape.extraSmall,
  },
  saveDone: { backgroundColor: Colors.onPrimaryFixedVariant },
  saveText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary, flexShrink: 1 },
  saveAlt: {
    width: 52, height: 52, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
    borderTopRightRadius: Shape.full, borderBottomRightRadius: Shape.full,
    borderTopLeftRadius: Shape.extraSmall, borderBottomLeftRadius: Shape.extraSmall,
  },

  card: {
    marginTop: Spacing.md, padding: 18, borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  cardTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  sureRow: { marginTop: Spacing.md },
  surePercent: { ...TypeEmphasized.titleSmall, color: Colors.primary, marginTop: 6 },
  eyebrow: {
    ...TypeEmphasized.labelSmall, color: Colors.onSurfaceVariant,
    letterSpacing: 1, marginTop: Spacing.lg,
  },
  others: { marginTop: Spacing.sm, gap: 10 },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  otherName: { ...Type.bodyMedium, color: Colors.onSurface, flex: 1 },
  otherPercent: { ...TypeEmphasized.labelLarge, color: Colors.onSurfaceVariant, width: 40, textAlign: 'right' },
  steps: { marginTop: Spacing.md },
});
