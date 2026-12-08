import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';

/**
 * What the satellite saw, and where it sits on the scale.
 *
 * A number on its own says nothing — 0.47 is good for a young crop and poor
 * for one near harvest. The scale underneath is what makes it readable, and
 * the direction of travel is what makes it worth acting on, so the fall
 * since the last pass is said in words next to the figure.
 */

/** Bare ground through to a closed canopy. */
const SCALE = ['#e9c9a0', '#e3e08a', '#7ecb4d', '#006c49'] as const;
const SCALE_STOPS = ['0', '0.3', '0.65', '1'] as const;

export function VigourCard({
  ndvi,
  band,
  changePercent,
  falling,
  passLabel,
  fresh,
  waitingNote,
  children,
  onPress,
}: {
  /** 0-1, or null when no pass has carried a reading. */
  ndvi: number | null;
  band: string | null;
  changePercent: number | null;
  falling: boolean;
  /** When a satellite last had a clear look. */
  passLabel: string;
  fresh: boolean;
  /** Why there is no reading yet, when there is none. */
  waitingNote?: string | null;
  /** The aerial view itself. */
  children: React.ReactNode;
  onPress: () => void;
}) {
  // The scale runs 0 to 1, so the knob sits where the reading does.
  const position = Math.min(1, Math.max(0, ndvi ?? 0));

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        ndvi === null
          ? 'Crop vigour, no reading yet'
          : `Crop vigour ${ndvi.toFixed(2)}, ${band}${changePercent !== null ? `, ${changePercent > 0 ? 'up' : 'down'} ${Math.abs(changePercent)} percent` : ''}`
      }
    >
      <View style={styles.image}>
        {children}
        {/*
          A row across the top, not two chips pinned to opposite edges. The
          pass label carries a date and a cloud figure, and pinned it ran
          straight into "SATELLITE VIEW" on a narrow phone.
        */}
        <View style={styles.chipRow} pointerEvents="none">
          <View style={styles.chip}>
            <View style={[styles.dot, !fresh && styles.dotIdle]} />
            <Text style={styles.chipLabel}>SATELLITE VIEW</Text>
          </View>
          <View style={[styles.chip, styles.chipPass]}>
            <Text style={styles.chipPassText} numberOfLines={1}>{passLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.label}>Farm monitoring · crop vigour</Text>

        {/*
          A dash and an empty scale look like a fault. A field measured for
          the first time has simply not been passed over yet, and saying so
          is the difference between waiting and something being broken.
        */}
        {ndvi === null ? (
          <View style={styles.waiting}>
            <Text style={styles.waitingTitle}>Waiting for the first clear pass</Text>
            <Text style={styles.waitingBody}>
              {waitingNote ??
                'A satellite reading arrives once one passes over without cloud. Nothing is wrong with the field.'}
            </Text>
          </View>
        ) : (
        <View style={styles.readingRow}>
          <Text style={styles.ndvi}>{ndvi === null ? '—' : ndvi.toFixed(2)}</Text>
          <View style={styles.readingText}>
            {band ? <Text style={styles.band}>{band}</Text> : null}
            {changePercent !== null ? (
              <View style={styles.change}>
                <MaterialIcons
                  name={changePercent > 0 ? 'trending-up' : 'trending-down'}
                  size={16}
                  color={changePercent > 0 ? Colors.primary : '#7a5900'}
                />
                <Text style={[styles.changeText, changePercent > 0 && styles.changeUp]}>
                  {changePercent > 0 ? 'up' : 'down'} {Math.abs(changePercent)}% since last pass
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        )}

        {ndvi !== null ? (
        <>
        <View style={styles.scale}>
          <Svg width="100%" height={10}>
            <Defs>
              <LinearGradient id="vigour" x1="0" y1="0" x2="1" y2="0">
                {SCALE.map((colour, i) => (
                  <Stop key={colour} offset={SCALE_STOPS[i]} stopColor={colour} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="10" rx="5" fill="url(#vigour)" />
          </Svg>
          {ndvi !== null ? (
            <View style={[styles.knob, { left: `${position * 100}%` }]} />
          ) : null}
        </View>

        <View style={styles.scaleLabels}>
          <Text style={styles.scaleLabel}>Bare</Text>
          <Text style={styles.scaleLabel}>Growing</Text>
          <Text style={styles.scaleLabel}>Dense</Text>
        </View>
        </>
        ) : null}

        {falling ? (
          <View style={styles.note}>
            <MaterialIcons name="directions-walk" size={20} color="#5c4200" />
            <Text style={styles.noteText}>
              Falling since the last pass. Worth walking the field.
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  image: { height: 150, backgroundColor: Colors.forest, position: 'relative' },
  chipRow: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  chip: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(8,50,31,0.78)',
  },
  /** Gives way first: the label beside it never truncates. */
  chipPass: { flexShrink: 1, marginLeft: 'auto' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.leaf },
  /** Grey until a satellite has genuinely had a clear look recently. */
  dotIdle: { backgroundColor: Colors.outline },
  chipLabel: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.6, color: '#ffffff' },
  chipPassText: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: '#e9f7ee' },

  body: { paddingTop: 14, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700', letterSpacing: 0.4, color: Colors.onSurfaceVariant },
  readingRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 2 },
  ndvi: { fontSize: 44, lineHeight: 50, fontWeight: '800', letterSpacing: -1.4, color: Colors.onSurface },
  readingText: { paddingBottom: Spacing.sm },
  band: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: Colors.primary },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  changeText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#7a5900' },
  changeUp: { color: Colors.primary },

  waiting: { gap: 2, marginTop: Spacing.sm },
  waitingTitle: { fontSize: 17, lineHeight: 23, fontWeight: '800', color: Colors.onSurface },
  waitingBody: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
  scale: { position: 'relative', height: 10, marginTop: 10 },
  knob: {
    position: 'absolute',
    top: -4,
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    borderWidth: 4,
    borderColor: Colors.onSurface,
    backgroundColor: '#ffffff',
  },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  scaleLabel: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: Colors.outline },

  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.md,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Shape.large,
    backgroundColor: '#ffdf9e',
  },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '700', color: '#2a1f00' },
});
