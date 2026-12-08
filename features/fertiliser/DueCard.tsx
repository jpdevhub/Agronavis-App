import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Shape as ShapeGlyph } from '@/features/shapes';
import { Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import type { Dose } from './schedule';

/**
 * The dose a farmer owes today, told as one instruction.
 *
 * Dark, where the rest of the screen is light, because this is the only part
 * of it that asks for something. The bags, what that comes to per pit, and
 * whether today's weather suits it are the three things that decide whether
 * the sack gets opened this morning.
 */

/** Dark enough to carry white text and read as a different kind of thing. */
const INK = '#08321F';
const ON_INK = '#E9F7EE';
const ACCENT = '#A9E07F';
const ACTION = '#B9F27C';

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

export function DueCard({
  dose,
  /** What a single bag costs at the published price, when it is known. */
  priceNote,
  /** What the dose comes to for one pit or plant, in a farmer's measure. */
  perPit,
  /** Today's weather, in the terms that decide whether to spread. */
  weather,
  onDone,
  onDealer,
}: {
  dose: Dose;
  priceNote: string | null;
  perPit: string | null;
  weather: { headline: string; detail: string } | null;
  onDone: () => void;
  onDealer: () => void;
}) {
  const lead = dose.products[0];
  const rest = dose.products.slice(1);

  const when =
    dose.status === 'today'
      ? 'DUE TODAY'
      : dose.status === 'due'
        ? 'OVERDUE'
        : `DUE ${DATE.format(dose.date).toUpperCase()}`;

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow} numberOfLines={1}>
        {when} · {dose.day === 0 ? 'AT SOWING' : `DAY ${dose.day}`} · {dose.label.toUpperCase()}
      </Text>

      {lead ? (
        <View style={styles.lead}>
          {/* The count in a shape rather than a plain number: it is the one
              figure the farmer carries to the shop. */}
          <ShapeGlyph name="cookie9" size={92} color={ACCENT}>
            <Text style={styles.bags}>{lead.bags}</Text>
            <Text style={styles.bagsLabel}>bags</Text>
          </ShapeGlyph>
          <View style={styles.leadText}>
            <Text style={styles.leadName} numberOfLines={1}>{lead.name}</Text>
            <Text style={styles.leadNote} numberOfLines={2}>
              {priceNote ?? `${lead.kg} kg`}
            </Text>
            {rest.length > 0 ? (
              <Text style={styles.leadRest} numberOfLines={2}>
                with {rest.map((p) => `${p.bags} ${p.name}`).join(' · ')}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.tiles}>
        {perPit ? (
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>PER PIT</Text>
            <Text style={styles.tileValue}>{perPit}</Text>
          </View>
        ) : null}
        {weather ? (
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>WEATHER</Text>
            <Text style={styles.tileValue}>{weather.headline}</Text>
            <Text style={styles.tileDetail} numberOfLines={1}>{weather.detail}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.doneBtn} onPress={onDone} accessibilityRole="button">
          <MaterialIcons name="check" size={20} color={INK} />
          <Text style={styles.doneText}>
            {dose.status === 'done' ? 'Done' : 'Mark as done'}
          </Text>
        </Pressable>
        <Pressable style={styles.dealerBtn} onPress={onDealer} accessibilityRole="button">
          <MaterialIcons name="storefront" size={20} color={ON_INK} />
          <Text style={styles.dealerText}>Dealer list</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: INK, overflow: 'hidden',
    // One square corner, as the design has it: the card is pinned to the
    // screen rather than floating free of it.
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    borderBottomRightRadius: 32, borderBottomLeftRadius: 12,
    padding: 18, gap: Spacing.sm,
  },
  eyebrow: { ...TypeEmphasized.labelSmall, color: ACCENT, letterSpacing: 1.2 },

  lead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: 2 },
  bags: { ...TypeEmphasized.headlineMedium, color: INK },
  bagsLabel: { ...Type.labelSmall, color: INK },
  leadText: { flex: 1, minWidth: 0 },
  leadName: { ...TypeEmphasized.displaySmall, color: ON_INK },
  leadNote: { ...Type.bodyMedium, color: ACCENT },
  leadRest: { ...Type.bodySmall, color: ON_INK, opacity: 0.8, marginTop: 2 },

  tiles: { flexDirection: 'row', gap: Spacing.sm, marginTop: 6 },
  tile: {
    flex: 1, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: Shape.large, backgroundColor: 'rgba(233,247,238,0.1)',
  },
  tileLabel: { ...TypeEmphasized.labelSmall, color: ACCENT },
  tileValue: { ...TypeEmphasized.titleSmall, color: ON_INK },
  tileDetail: { ...Type.bodySmall, color: ON_INK, opacity: 0.75 },

  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: 6 },
  doneBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: Shape.full, backgroundColor: ACTION,
  },
  doneText: { ...TypeEmphasized.labelLarge, color: INK },
  dealerBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: Shape.full,
    borderWidth: 1, borderColor: 'rgba(233,247,238,0.5)',
  },
  dealerText: { ...TypeEmphasized.labelLarge, color: ON_INK },
});
