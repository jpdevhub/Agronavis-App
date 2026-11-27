import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Colors } from '@/constants/theme';

/**
 * M3 Expressive's wavy progress indicator.
 *
 * The filled part of the track is a wave and the remainder is flat, with a
 * gap and a dot marking the end. Reading it is the point: on the weather
 * card it carries soil moisture, where a flat bar says nothing about whether
 * the number is moving.
 */
export function WavyProgress({
  value,
  width,
  color = Colors.leaf,
  trackColor = Colors.outlineVariant,
  height = 16,
  amplitude = 3.5,
  wavelength = 22,
}: {
  /** 0 to 1. Anything outside is clamped rather than drawn off the end. */
  value: number;
  width: number;
  color?: string;
  trackColor?: string;
  height?: number;
  amplitude?: number;
  wavelength?: number;
}) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const mid = height / 2;
  // The dot sits past the wave, and the track resumes past the dot.
  const dotR = 3;
  const gap = 8;
  const end = width * clamped;

  const wave = useMemo(() => {
    if (end <= 0) return '';
    // Sampled rather than built from arcs: a sine sampled every two pixels
    // is smooth at this amplitude and keeps the crest spacing exact however
    // wide the bar is.
    const points: string[] = [];
    for (let x = 0; x <= end; x += 2) {
      const y = mid + amplitude * Math.sin((x / wavelength) * 2 * Math.PI);
      points.push(`${x === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(2)}`);
    }
    return points.join('');
  }, [end, mid, amplitude, wavelength]);

  const trackStart = Math.min(width, end + dotR + gap);

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Svg width={width} height={height}>
        {wave ? (
          <Path d={wave} stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" />
        ) : null}
        {clamped > 0 && clamped < 1 ? (
          <Circle cx={end + dotR + gap / 2} cy={mid} r={dotR} fill={color} />
        ) : null}
        {trackStart < width ? (
          <Path
            d={`M${trackStart},${mid}L${width},${mid}`}
            stroke={trackColor}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center' },
});
