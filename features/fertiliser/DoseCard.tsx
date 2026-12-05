import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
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

export function DoseCard({ dose, onToggle }: { dose: Dose; onToggle: () => void }) {
  const done = dose.status === 'done';
  const now = dose.status === 'today' || dose.status === 'due';

  return (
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
        {dose.products.map((product) => (
          <View key={product.name} style={styles.product}>
            <Text style={styles.bags}>{product.bags}</Text>
            <Text style={styles.productName} numberOfLines={1}>{product.name}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.note}>{dose.note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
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
    flexDirection: 'row', alignItems: 'baseline', gap: 6,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.medium, paddingHorizontal: 12, paddingVertical: 8,
  },
  bags: { ...TypeEmphasized.titleMedium, color: Colors.primary },
  productName: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  note: { ...Type.bodySmall, color: Colors.onSurfaceVariant, lineHeight: 20 },
});
