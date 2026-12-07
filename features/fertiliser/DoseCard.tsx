import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import type { Dose } from './schedule';

/**
 * One dose in the season, with its bags and whether it has been spread.
 *
 * The state is on the card rather than in a separate list, because the
 * question a farmer brings to this screen is "what do I do now" and the
 * answer is one of these three, not a summary of all of them.
 */

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/**
 * A colour per nutrient, so the three bags are told apart at a glance.
 *
 * Nitrogen green, phosphorus amber, potash red: the same order a farmer sees
 * them written on the scheme's own card.
 */
const CHIP: { test: RegExp; bg: string; fg: string }[] = [
  { test: /urea/i, bg: '#8CF3C0', fg: '#00513A' },
  { test: /dap|phosph/i, bg: '#FFDF9E', fg: '#5C4200' },
  { test: /potash|mop|k₂o/i, bg: '#FFDAD6', fg: '#410002' },
];

function chipTone(name: string) {
  return CHIP.find((c) => c.test.test(name)) ?? { bg: '#E9DCC9', fg: '#2A1F00' };
}

export function DoseCard({
  dose,
  last,
  onToggle,
}: {
  dose: Dose;
  /** No rail below the final dose — the season ends there. */
  last?: boolean;
  onToggle: () => void;
}) {
  const done = dose.status === 'done';
  const now = dose.status === 'today' || dose.status === 'due';

  return (
    <View style={styles.row}>
      {/* The rail, so three doses read as one season rather than three
          unrelated cards. */}
      <View style={styles.rail}>
        <View style={[styles.dot, done && styles.dotDone, now && styles.dotNow]}>
          {done ? <MaterialIcons name="check" size={14} color={Colors.onPrimary} /> : null}
        </View>
        {!last ? <View style={styles.line} /> : null}
      </View>

      <View style={[styles.card, now && styles.cardNow, done && styles.cardDone]}>
      <View style={styles.head}>
        <Text style={styles.eyebrow} numberOfLines={1}>
          {dose.day === 0 ? 'AT SOWING' : `DAY ${dose.day}`} · {DATE.format(dose.date).toUpperCase()}
        </Text>
        <Pressable
          onPress={onToggle}
          style={[styles.state, done ? styles.stateDone : now ? styles.stateNow : styles.stateLater]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`${dose.label}, ${done ? 'done' : 'not done'}`}
          hitSlop={8}
        >
          {done ? <MaterialIcons name="check" size={14} color={Colors.onPrimary} /> : null}
          <Text style={[styles.stateText, done && styles.stateTextDone]}>
            {done ? 'Done' : dose.status === 'today' ? 'Today' : dose.status === 'due' ? 'Due' : 'Later'}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.label}>{dose.label}</Text>

      <View style={styles.products}>
        {dose.products.map((product) => {
          const tone = chipTone(product.name);
          return (
            <View key={product.name} style={[styles.product, { backgroundColor: tone.bg }]}>
              <Text style={[styles.bags, { color: tone.fg }]}>{product.bags}</Text>
              <Text style={[styles.productName, { color: tone.fg }]} numberOfLines={1}>
                {product.name}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.note}>{dose.note}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md },
  rail: { width: 28, alignItems: 'center' },
  dot: {
    width: 28, height: 28, borderRadius: 14,
    borderWidth: 2, borderColor: Colors.outlineVariant,
    alignItems: 'center', justifyContent: 'center', marginTop: Spacing.lg,
  },
  dotNow: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  dotDone: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  line: { flex: 1, width: 2, backgroundColor: Colors.outlineVariant, marginTop: 4 },

  card: {
    flex: 1,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.extraLarge, padding: Spacing.lg, gap: Spacing.sm,
    borderWidth: 2, borderColor: 'transparent',
  },
  cardNow: { borderColor: Colors.primary },
  cardDone: { opacity: 0.72 },

  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  eyebrow: { ...TypeEmphasized.labelSmall, color: Colors.onSurfaceVariant, letterSpacing: 1, flexShrink: 1 },

  state: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: Shape.full, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0,
  },
  stateDone: { backgroundColor: Colors.primary },
  stateNow: { backgroundColor: Colors.primaryFixed },
  stateLater: { backgroundColor: Colors.surfaceContainerHigh },
  stateText: { ...TypeEmphasized.labelSmall, color: Colors.onSurface },
  stateTextDone: { color: Colors.onPrimary },

  label: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },

  products: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  product: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: Shape.small, paddingHorizontal: 10, height: 30,
  },
  bags: { ...TypeEmphasized.labelLarge },
  productName: { ...Type.bodySmall },

  note: { ...Type.bodySmall, color: Colors.onSurfaceVariant, lineHeight: 20 },
});
