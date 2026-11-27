import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors, Shape, Spacing } from '@/constants/theme';

/**
 * Where a soil-water reading sits between bone dry and saturated.
 *
 * The number alone means little — 59% is comfortable for most crops and
 * waterlogged for a few. The bands are what make it readable, and the knob
 * puts this field on them.
 */

const STOPS = [
  { at: '0', colour: '#e5b7b0' },
  { at: '0.25', colour: '#f0d9a8' },
  { at: '0.5', colour: '#a9d9b5' },
  { at: '1', colour: '#9cc4e8' },
] as const;

const BANDS = ['Dry', 'Drying', 'Adequate', 'Wet'];

export function SaturationScale({ percent }: { percent: number | null }) {
  const position = percent === null ? null : Math.min(100, Math.max(0, percent));

  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        <Svg width="100%" height={12}>
          <Defs>
            <LinearGradient id="saturation" x1="0" y1="0" x2="1" y2="0">
              {STOPS.map((s) => (
                <Stop key={s.at} offset={s.at} stopColor={s.colour} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="12" rx="6" fill="url(#saturation)" />
        </Svg>
        {position !== null ? <View style={[styles.knob, { left: `${position}%` }]} /> : null}
      </View>

      <View style={styles.bands}>
        {BANDS.map((band) => (
          <Text key={band} style={styles.band}>
            {band}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  track: { position: 'relative', height: 12 },
  knob: {
    position: 'absolute',
    top: -4,
    width: 20,
    height: 20,
    marginLeft: -10,
    borderRadius: Shape.full,
    borderWidth: 4,
    borderColor: Colors.onSurface,
    backgroundColor: '#ffffff',
  },
  bands: { flexDirection: 'row', justifyContent: 'space-between' },
  band: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: Colors.outline },
});
