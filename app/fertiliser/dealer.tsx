import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StatusBar, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useGoBack } from '@/hooks/useGoBack';
import { useFarmer } from '@/hooks/useFarmer';
import { useFarmStore } from '@/store/useFarmStore';
import { useFertiliserPlan } from '@/hooks/useFertiliserPlan';
import { buildSchedule, currentDose, totalBags } from '@/features/fertiliser/schedule';
import { useDoneDoses } from '@/features/fertiliser/useDoneDoses';
import { ButtonGroup, EmptyState, Loader } from '@/components/ui';

/**
 * The slip to hold up at the shop.
 *
 * Everything on it is there to be read by someone else: the dealer needs the
 * product, the bag size and the count, and the farmer needs the price beside
 * it so the number on the slip and the number at the counter can be compared
 * in front of the person quoting it.
 */

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/**
 * Published maximum retail prices, per bag.
 *
 * Subsidised fertiliser has a printed MRP, which is the whole reason this
 * screen shows a total: overcharging is common and a farmer with the figure
 * in hand can say so. Unknown products show quantity without a price rather
 * than a guess at one.
 *
 * These are set by government notification and do change. A farmer arguing
 * at a counter from a figure that moved last season is worse off than one
 * holding no figure at all, so the date below is shown beside the total and
 * has to be updated whenever these are.
 */
const MRP_AS_OF = '2026-11-01';
const MRP: Record<string, { bagKg: number; rupees: number; note: string }> = {
  urea: { bagKg: 45, rupees: 266.5, note: 'Neem-coated · 45 kg bag' },
  dap: { bagKg: 50, rupees: 1350, note: '50 kg bag' },
};

const MRP_MONTH = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
  .format(new Date(`${MRP_AS_OF}T00:00:00`));

function priceOf(name: string) {
  const key = name.toLowerCase().split(/[^a-z]/)[0];
  return MRP[key] ?? null;
}

export default function DealerListScreen() {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack('/fertiliser');
  const activeFieldId = useFarmStore((s) => s.activeFieldId);
  const { data: farmer } = useFarmer();
  const { data, isLoading } = useFertiliserPlan(activeFieldId);
  const { done } = useDoneDoses();
  const [scope, setScope] = useState<'today' | 'season'>('today');

  const schedule = useMemo(
    () =>
      data
        ? buildSchedule({
            plan: data.plan,
            sownOn: data.sownOn,
            fieldId: data.fieldId,
            cropName: data.crop.name,
            doneIds: done,
          })
        : [],
    [data, done],
  );

  const dose = useMemo(() => currentDose(schedule), [schedule]);

  /** What the slip is for: this dose, or everything still to come. */
  const items = useMemo(() => {
    if (scope === 'today') return dose ? totalBags([dose]) : [];
    return totalBags(schedule.filter((d) => d.status !== 'done'));
  }, [scope, dose, schedule]);

  const total = useMemo(
    () =>
      items.reduce((sum, item) => {
        const price = priceOf(item.name);
        return price ? sum + price.rupees * item.bags : sum;
      }, 0),
    [items],
  );

  const priced = items.some((item) => priceOf(item.name));

  async function share() {
    const lines = items.map((i) => `${i.name} × ${i.bags} bag${i.bags === 1 ? '' : 's'} (${i.kg} kg)`);
    await Share.share({
      message:
        `${farmer?.fullName ?? 'Agronavis'} · ${data?.fieldName ?? ''}\n` +
        `${data?.crop.name ?? ''}${dose ? ` · ${dose.label}` : ''}\n\n` +
        `${lines.join('\n')}` +
        (priced ? `\n\nTotal at MRP: ₹${total.toFixed(2)}` : ''),
    });
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <Pressable onPress={() => goBack()} style={styles.iconBtn} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>Dealer list</Text>
          <Text style={styles.subtitle} numberOfLines={1}>Show this at the fertiliser shop</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centre}><Loader size={32} /></View>
      ) : !data || items.length === 0 ? (
        <EmptyState
          icon="storefront"
          title="Nothing to buy yet"
          description="Once a crop is growing and a dose is due, the list to show your dealer appears here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={[
            Layout.content,
            styles.scroll,
            { paddingBottom: insets.bottom + Spacing.xxl },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <ButtonGroup
            options={[
              { value: 'today', label: 'Today’s dose' },
              { value: 'season', label: 'Rest of season' },
            ]}
            value={scope}
            onChange={setScope}
          />

          <View style={styles.slip}>
            <Text style={styles.who} numberOfLines={1}>
              {[farmer?.fullName, data.fieldName].filter(Boolean).join(' · ')}
            </Text>
            <Text style={styles.what} numberOfLines={1}>
              {[data.crop.name, scope === 'today' ? dose?.label : 'rest of season',
                scope === 'today' && dose ? DATE.format(dose.date) : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>

            <View style={styles.items}>
              {items.map((item) => {
                const price = priceOf(item.name);
                return (
                  <View key={item.name} style={styles.item}>
                    <View style={styles.itemText}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.itemNote} numberOfLines={1}>
                        {price ? `${price.note} · ₹${price.rupees.toFixed(2)}` : `${item.kg} kg`}
                      </Text>
                    </View>
                    <Text style={styles.itemCount}>×{item.bags}</Text>
                  </View>
                );
              })}
            </View>

            {priced ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total at MRP</Text>
                <Text style={styles.totalValue}>₹{total.toFixed(2)}</Text>
              </View>
            ) : null}
          </View>

          {priced ? (
            <Text style={styles.warn}>
              Every bag shows its MRP as notified in {MRP_MONTH}. Check it against
              the price printed on the bag, and do not pay more than that.
            </Text>
          ) : null}
          <Text style={styles.warn}>
            Carry your Aadhaar card. The dealer records the sale on a machine.
          </Text>

          <Pressable style={styles.shareBtn} onPress={share} accessibilityRole="button">
            <MaterialIcons name="share" size={18} color={Colors.onPrimary} />
            <Text style={styles.shareText}>Share this list</Text>
          </Pressable>
          <Text style={styles.offline}>Already saved on your phone — it opens without signal.</Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { ...TypeEmphasized.titleLarge, color: Colors.onSurface },
  subtitle: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 1 },

  scroll: { paddingHorizontal: Spacing.xl, gap: Spacing.md },

  slip: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Shape.extraLarge, padding: Spacing.lg, gap: 4,
  },
  who: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  what: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  items: { marginTop: Spacing.md, gap: Spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  itemText: { flex: 1, minWidth: 0 },
  itemName: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  itemNote: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  itemCount: { ...TypeEmphasized.headlineSmall, color: Colors.primary },

  totalRow: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
    marginTop: Spacing.md, paddingTop: Spacing.md,
    borderTopWidth: 1, borderTopColor: Colors.outlineVariant,
  },
  totalLabel: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  totalValue: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },

  warn: { ...Type.bodySmall, color: Colors.onSurfaceVariant, lineHeight: 20 },

  shareBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 52, borderRadius: Shape.full, backgroundColor: Colors.primary,
  },
  shareText: { ...TypeEmphasized.labelLarge, color: Colors.onPrimary },
  offline: { ...Type.labelSmall, color: Colors.onSurfaceVariant, textAlign: 'center' },
});
