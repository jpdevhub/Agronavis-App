import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { daysLeft, type Scheme } from '@/features/schemes/types';

/**
 * The scheme worth acting on next.
 *
 * One card, not a list: a farmer scrolling past four schemes reads none of
 * them. The countdown is what earns it the space — a window closing is the
 * only kind of scheme that is urgent.
 *
 * The colours are the design's own amber pair rather than the tertiary
 * role: this is the one card on the home screen that is neither the field
 * nor the weather, and it is meant to read as a different kind of thing.
 */

const AMBER = {
  /** Card ground. */
  surface: '#ffdf9e',
  /** Badge and arrow. */
  deep: '#7a5900',
  /** Text on the badge and the arrow. */
  onDeep: '#ffdf9e',
  /** Supporting text on the card. */
  muted: '#5c4200',
  /** Title on the card. */
  ink: '#2a1f00',
} as const;

export function SchemeCard({
  scheme,
  onPress,
  showDeadline = false,
}: {
  scheme: Scheme;
  onPress: () => void;
  /**
   * Whether to count down to the closing date.
   *
   * Off on the home screen. The dates in the seed are one all-India figure
   * per scheme, while real enrolment cut-offs move by state, season and
   * crop — so a countdown in front of every farmer is a number that is wrong
   * for most of them, in the most prominent place the app has. The scheme
   * directory, which says plainly that it is a directory, is where a date
   * belongs until the API serves one per state.
   */
  showDeadline?: boolean;
}) {
  const days = showDeadline ? daysLeft(scheme) : null;

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        days === null
          ? `${scheme.fullName}. ${scheme.summary}`
          : `${scheme.fullName}, ${deadlineWords(days)}`
      }
    >
      <Morph name="sunny" size={58} color={AMBER.deep}>
        {days !== null ? (
          <>
            <Text style={styles.days}>{days}</Text>
            <Text style={styles.daysUnit}>days</Text>
          </>
        ) : (
          <MaterialIcons name="description" size={24} color={AMBER.onDeep} />
        )}
      </Morph>

      <View style={styles.text}>
        <Text style={styles.eyebrow}>SCHEMES FOR YOU</Text>
        <Text style={styles.title} numberOfLines={2}>
          {days !== null ? `${scheme.name} closes ${closeLabel(scheme.closesOn)}` : scheme.name}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {scheme.fullName}
          {scheme.farmerShare ? ` · you pay from ${shortShare(scheme.farmerShare)}` : ''}
        </Text>
      </View>

      <View style={styles.go}>
        <MaterialIcons name="chevron-right" size={22} color={AMBER.onDeep} />
      </View>
    </Pressable>
  );
}

/**
 * The countdown in words.
 *
 * "0 days left to apply" is what the old arithmetic printed on the closing
 * day itself — read as "too late" by a farmer who still had until midnight.
 */
function deadlineWords(days: number): string {
  if (days === 0) return 'last day to apply';
  if (days === 1) return '1 day left to apply';
  return `${days} days left to apply`;
}

function closeLabel(iso: string | null): string {
  if (!iso) return 'soon';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'soon';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** "1.5% of the sum insured for rabi, 2% for kharif" → "1.5%". */
function shortShare(share: string): string {
  return share.match(/^[\d.]+%/)?.[0] ?? share.split(',')[0];
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    // Three round corners and one tight one. The asymmetry marks this as an
    // aside rather than another card in the field's own stack.
    borderTopLeftRadius: Shape.extraLarge,
    borderTopRightRadius: Shape.extraLarge,
    borderBottomRightRadius: Shape.extraLarge,
    borderBottomLeftRadius: 10,
    backgroundColor: AMBER.surface,
  },
  days: { ...TypeEmphasized.titleMedium, color: AMBER.onDeep, fontSize: 21, lineHeight: 22 },
  daysUnit: { ...TypeEmphasized.labelSmall, color: AMBER.onDeep, fontSize: 10, lineHeight: 12 },
  text: { flex: 1, minWidth: 0 },
  eyebrow: { ...TypeEmphasized.labelMedium, color: AMBER.muted, letterSpacing: 1 },
  title: { ...TypeEmphasized.titleMedium, color: AMBER.ink, fontSize: 17, lineHeight: 23 },
  detail: { ...Type.bodySmall, color: AMBER.muted, fontSize: 13, lineHeight: 18 },
  go: {
    width: 40,
    height: 40,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AMBER.deep,
  },
});
