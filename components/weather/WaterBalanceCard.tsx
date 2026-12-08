import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';

/**
 * Water in against water out, over the days that still matter.
 *
 * A negative balance means rain more than covered what the crop used, which
 * is the one case where the right action is to do nothing — so it is said in
 * words rather than left as a sign in front of a number.
 */

const SKY = '#6aa9e0';

/** Drop width plus its inset, so nothing is drawn underneath it. */
const DROP_CLEARANCE = 108;

export function WaterBalanceCard({
  deficitMm,
  days,
  areaAcres,
}: {
  /** Positive when the crop is short, negative when rain has covered it. */
  deficitMm: number | null;
  days: number;
  areaAcres: number | null;
}) {
  const short = deficitMm !== null && deficitMm > 0;
  // A millimetre over an acre is 4.047 cubic metres.
  const cubic = short && areaAcres ? Math.round(deficitMm * areaAcres * 4.047) : null;

  return (
    <View style={styles.card}>
      <View style={styles.drop} pointerEvents="none">
        <Morph name="pentagon" size={92} color={SKY} />
      </View>

      <Text style={styles.eyebrow}>WATER BALANCE · LAST {days} DAYS</Text>

      <View style={styles.readingRow}>
        <Text style={styles.reading} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {deficitMm === null ? '—' : `${deficitMm > 0 ? '' : '−'}${Math.abs(deficitMm).toFixed(1)}`}
        </Text>
        <Text style={styles.unit}>mm</Text>
      </View>

      <Text style={styles.caption}>Evapotranspiration minus rainfall</Text>

      <View style={[styles.verdict, short && styles.verdictShort]}>
        <MaterialIcons name={short ? 'water-drop' : 'check'} size={18} color={Colors.onLeaf} />
        <Text style={styles.verdictText}>
          {deficitMm === null
            ? 'No measurements yet'
            : short
              ? `Water about ${Math.round(deficitMm)} mm`
              : 'Water balance satisfied'}
        </Text>
      </View>

      <Text style={styles.detail}>
        {deficitMm === null
          ? 'NASA POWER publishes two to three days behind; the balance appears once it does.'
          : short
            ? `Replacing it takes about ${Math.round(deficitMm)} mm${cubic ? `, or ${cubic} m³ per acre` : ''}.`
            : 'Rain has covered what the crop used. Nothing to do today.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 22,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderBottomRightRadius: 32,
    borderBottomLeftRadius: 12,
    backgroundColor: Colors.forest,
    ...Elevation.level2,
  },
  drop: { position: 'absolute', right: 16, top: 24 },
  eyebrow: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: '#a9e07f',
    // The drop is decoration behind the text, not beside it.
    paddingRight: DROP_CLEARANCE,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    marginTop: 2,
    paddingRight: DROP_CLEARANCE,
  },
  reading: { fontSize: 58, lineHeight: 64, fontWeight: '800', letterSpacing: -2.5, color: Colors.onForest },
  unit: { fontSize: 20, lineHeight: 34, fontWeight: '800', color: Colors.onForest },
  caption: { fontSize: 14, lineHeight: 19, color: '#c3decb', marginTop: 2, paddingRight: DROP_CLEARANCE },
  verdict: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    height: 40,
    borderRadius: Shape.full,
    backgroundColor: Colors.leaf,
  },
  /** Amber when there is something to do, lime when there is not. */
  verdictShort: { backgroundColor: '#ffdf9e' },
  verdictText: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: Colors.onLeaf },
  detail: { fontSize: 13, lineHeight: 18, color: '#c3decb', marginTop: Spacing.md },
});
