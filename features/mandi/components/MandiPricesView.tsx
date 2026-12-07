import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useFarmer } from '@/hooks/useFarmer';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useActiveCrops } from '@/hooks/useActiveCrops';
import { useMarketPrices } from '@/hooks/useMarketPrices';
import { EmptyState, Loader } from '@/components/ui';
import { useMandiSearch } from '../useMandiSearch';
import {
  changeInRupees, mandiNames, placeLabel, sourceNote, splitQuotes, type Quote,
} from '../hero';
import { MandiFilterModal } from './MandiFilterModal';

/**
 * What a crop is fetching, and whether it is worth selling today.
 *
 * The crop the farmer is actually growing leads at full size — that is the
 * question they opened the screen with — and the rest of the state's rates sit
 * under it for the comparison that decides where to cart it.
 */

const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
const TIME = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

const DIRECTION = {
  up: { icon: 'arrow-upward', bg: Colors.primaryFixed, fg: Colors.onPrimaryFixed, word: 'up' },
  down: { icon: 'arrow-downward', bg: Colors.errorContainer, fg: Colors.onErrorContainer, word: 'down' },
  stable: { icon: 'remove', bg: Colors.surfaceContainerHigh, fg: Colors.onSurfaceVariant, word: 'no change' },
} as const;

export function MandiPricesView() {
  const tabBarHeight = useTabBarHeight();
  const [filterOpen, setFilterOpen] = useState(false);
  const {
    rows, filter, setFilter, source,
    isLoading, isRefetching, error, refetch, needsLocation,
  } = useMandiSearch();

  const { data: farmer } = useFarmer();
  const { data: fields } = useFarmFields();
  const { data: prices = [] } = useMarketPrices(farmer?.state);
  const { byField } = useActiveCrops();

  /** The crops on the ground, each with the plot it is growing on. */
  const growing = useMemo(
    () =>
      Object.entries(byField).map(([fieldId, crop]) => ({
        crop,
        field: fields?.find((f) => f.id === fieldId)?.name ?? 'your field',
      })),
    [byField, fields],
  );

  const { lead, others } = useMemo(
    () => splitQuotes(rows, prices, growing),
    [rows, prices, growing],
  );


  if (needsLocation) {
    return (
      <EmptyState
        icon="place"
        title="Where do you sell?"
        description="Add your state to your profile and the rates from your mandis appear here."
      />
    );
  }

  if (isLoading) {
    return <View style={styles.centre}><Loader size={32} /></View>;
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={[Layout.content, styles.body, { paddingBottom: tabBarHeight + Spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.primary} />
        }
      >
        <Pressable style={styles.place} onPress={() => setFilterOpen(true)}>
          <View style={styles.placeText}>
            <Text style={styles.placeName} numberOfLines={1}>
                {placeLabel(source, filter.state, filter.district)}
            </Text>
            <Text style={styles.placeTime}>Today, {TIME.format(new Date())}</Text>
          </View>
          <MaterialIcons name="tune" size={20} color={Colors.onSurfaceVariant} />
        </Pressable>

        {error || !lead ? (
          <EmptyState
            icon="storefront"
            title="No rates today"
            description={`No mandi in ${filter.district || filter.state} has reported yet. Rates usually land by midday.`}
          />
        ) : (
          <>
            <LeadCard quote={lead} source={sourceNote(source, lead.mandis)} />

            {others.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Other crops near you</Text>
                <View style={styles.list}>
                  {others.map((q) => (
                    <QuoteRow key={`${q.commodity}-${q.price}`} quote={q} />
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      <MandiFilterModal
        visible={filterOpen}
        initial={filter}
        onApply={(next) => { setFilter(next); setFilterOpen(false); }}
        onClose={() => setFilterOpen(false)}
      />
    </>
  );
}

/** The crop the farmer came to check, at the size that answers it in one look. */
function LeadCard({ quote, source }: { quote: Quote; source: string }) {
  const delta = changeInRupees(quote);
  const names = mandiNames(quote.markets);
  const tone = quote.direction ? DIRECTION[quote.direction] : null;
  const hasRange = quote.low > 0 && quote.high > 0 && quote.low !== quote.high;

  return (
    <View style={styles.lead}>
      <Text style={styles.leadCrop}>{quote.commodity}</Text>
      <Text style={styles.leadWhose}>
        {quote.grownOn ? `Your crop · ${quote.grownOn}` : 'Most reported near you'}
      </Text>

      <View style={styles.leadPriceRow}>
        <Text style={styles.leadPrice}>{rupees(quote.price)}</Text>
        <Text style={styles.leadUnit}>per {quote.unit.toLowerCase()}</Text>
      </View>

      {delta !== null && tone && (
        <View style={[styles.delta, { backgroundColor: tone.bg }]}>
          <MaterialIcons name={tone.icon} size={16} color={tone.fg} />
          <Text style={[styles.deltaText, { color: tone.fg }]}>
            {delta > 0 ? 'Up' : 'Down'} {rupees(Math.abs(delta))} since yesterday
          </Text>
        </View>
      )}

      {hasRange && (
        <View style={styles.range}>
          <View style={styles.rangeHalf}>
            <Text style={styles.rangeLabel}>Lowest</Text>
            <Text style={styles.rangeValue}>{rupees(quote.low)}</Text>
          </View>
          <View style={styles.rangeDivider} />
          <View style={styles.rangeHalf}>
            <Text style={styles.rangeLabel}>Highest</Text>
            <Text style={styles.rangeValue}>{rupees(quote.high)}</Text>
          </View>
        </View>
      )}

      <Text style={styles.leadSource} numberOfLines={2}>{source}</Text>
      {names && (
        <Text style={styles.leadMarkets} numberOfLines={2}>{names}</Text>
      )}
    </View>
  );
}

function QuoteRow({ quote }: { quote: Quote }) {
  const tone = quote.direction ? DIRECTION[quote.direction] : null;
  const hasRange = quote.low > 0 && quote.high > 0 && quote.low !== quote.high;
  // Pooling blanks each row's own district, so the mandi names are the only
  // thing left that says where the figure was measured.
  const names = mandiNames(quote.markets, 2);

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{quote.commodity.charAt(0).toUpperCase()}</Text>
      </View>

      <View style={styles.rowText}>
        <Text style={styles.rowCrop} numberOfLines={1}>{quote.commodity}</Text>
        <Text style={styles.rowNote} numberOfLines={1}>
          {quote.mandis > 0 ? `${quote.mandis} mandi${quote.mandis === 1 ? '' : 's'}` : 'Reported'}
          {hasRange ? ` · ${rupees(quote.low)}–${rupees(quote.high)}` : ''}
        </Text>
        {names && (
          <Text style={styles.rowMarkets} numberOfLines={1}>{names}</Text>
        )}
      </View>

      <View style={styles.rowRight}>
        <Text style={styles.rowPrice}>{rupees(quote.price)}</Text>
        {tone && quote.changePct !== null && (
          <View style={styles.rowDelta}>
            <MaterialIcons name={tone.icon} size={13} color={tone.fg} />
            <Text style={[styles.rowDeltaText, { color: tone.fg }]}>
              {quote.direction === 'stable' ? tone.word : `${Math.abs(quote.changePct).toFixed(1)}%`}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, gap: Spacing.md },

  place: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  placeText: { flex: 1 },
  placeName: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  placeTime: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  // The crop they came for
  lead: {
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.extraLarge,
    padding: Spacing.lg,
  },
  leadCrop: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  leadWhose: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 2 },
  leadPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, marginTop: Spacing.md },
  leadPrice: { ...TypeEmphasized.displaySmall, color: Colors.onSurface },
  leadUnit: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },

  delta: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    alignSelf: 'flex-start', marginTop: Spacing.md,
    height: 32, paddingHorizontal: Spacing.md, borderRadius: Shape.full,
  },
  deltaText: { ...TypeEmphasized.labelLarge },

  range: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: Spacing.lg, paddingTop: Spacing.md,
    borderTopWidth: 1, borderTopColor: Colors.outlineVariant,
  },
  rangeHalf: { flex: 1, gap: 2 },
  rangeDivider: { width: 1, height: 28, backgroundColor: Colors.outlineVariant },
  rangeLabel: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  rangeValue: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },

  leadSource: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: Spacing.md },
  leadMarkets: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: 2 },

  sectionTitle: { ...TypeEmphasized.titleMedium, color: Colors.onSurface, marginTop: Spacing.md },
  list: { gap: Spacing.xs },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.large,
    padding: Spacing.md,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.secondaryFixed,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { ...TypeEmphasized.titleMedium, color: Colors.onSecondaryFixed },
  rowText: { flex: 1, gap: 1 },
  rowCrop: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  rowNote: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  rowMarkets: { ...Type.bodySmall, color: Colors.outline },
  rowRight: { alignItems: 'flex-end', gap: 3 },
  rowPrice: { ...TypeEmphasized.titleMedium, color: Colors.onSurface },
  rowDelta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rowDeltaText: { ...TypeEmphasized.labelSmall },
});
