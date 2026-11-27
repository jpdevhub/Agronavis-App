import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { NearbyFire } from '@agronavis/shared-types';
import { Colors, Spacing } from '@/constants/theme';

/**
 * Fires around the field, placed by bearing and distance.
 *
 * A list sorted by distance answers "how close", which is the wrong
 * question: a fire eight kilometres downwind is nothing and one twenty
 * kilometres upwind is smoke by evening. Direction is the fact that matters,
 * and a list cannot show it.
 *
 * The shaded wedge is where the wind is coming from, so the fires inside it
 * are the ones whose smoke arrives here.
 */

const SIZE = 300;
const CENTRE = SIZE / 2;
const EDGE = CENTRE - 26;

/** Half-width of the sector whose smoke can reach the field. */
const WIND_SPREAD_DEG = 45;

const UPWIND = '#ba1a1a';
const DOWNWIND = '#e8a33d';

/** Compass bearing to a point on the plot. North is up, degrees clockwise. */
function place(bearingDeg: number, distanceKm: number, radiusKm: number) {
  const r = Math.min(1, distanceKm / radiusKm) * EDGE;
  const radians = ((bearingDeg - 90) * Math.PI) / 180;
  return { x: CENTRE + r * Math.cos(radians), y: CENTRE + r * Math.sin(radians) };
}

/** The wedge the wind blows out of, as an SVG path. */
function windWedge(fromDeg: number): string {
  const a = place(fromDeg - WIND_SPREAD_DEG, 1, 1);
  const b = place(fromDeg + WIND_SPREAD_DEG, 1, 1);
  return `M${CENTRE},${CENTRE} L${a.x},${a.y} A${EDGE},${EDGE} 0 0 1 ${b.x},${b.y} Z`;
}

export function FireCompass({
  fires,
  windFromDeg,
  radiusKm,
}: {
  fires: NearbyFire[];
  /** Degrees the wind blows *from*, or null when the forecast cannot say. */
  windFromDeg: number | null;
  radiusKm: number;
}) {
  // Three rings, labelled, so a dot's distance can be read off the plot.
  const rings = [radiusKm / 3, (radiusKm * 2) / 3, radiusKm];
  const wind = windFromDeg === null ? null : place(windFromDeg, radiusKm * 0.78, radiusKm);

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {windFromDeg !== null ? (
          <Path d={windWedge(windFromDeg)} fill={UPWIND} opacity={0.08} />
        ) : null}

        {rings.map((km, i) => (
          <Circle
            key={km}
            cx={CENTRE}
            cy={CENTRE}
            r={(EDGE * (i + 1)) / rings.length}
            fill="none"
            stroke={Colors.outlineVariant}
            strokeWidth={1}
          />
        ))}

        {/* The axes, dashed so they read as a grid rather than as roads. */}
        <Line x1={CENTRE} y1={CENTRE - EDGE} x2={CENTRE} y2={CENTRE + EDGE}
          stroke={Colors.outlineVariant} strokeWidth={1} strokeDasharray="4 4" />
        <Line x1={CENTRE - EDGE} y1={CENTRE} x2={CENTRE + EDGE} y2={CENTRE}
          stroke={Colors.outlineVariant} strokeWidth={1} strokeDasharray="4 4" />

        {rings.map((km, i) => (
          <SvgText
            key={`label-${km}`}
            x={CENTRE - 6}
            y={CENTRE + (EDGE * (i + 1)) / rings.length - 4}
            textAnchor="end"
            fontSize="10"
            fill={Colors.outline}
          >
            {Math.round(km)} km
          </SvgText>
        ))}

        {windFromDeg !== null && wind ? (
          <>
            <Line
              x1={wind.x} y1={wind.y} x2={CENTRE} y2={CENTRE}
              stroke={UPWIND} strokeWidth={2.5} strokeLinecap="round"
              markerEnd="url(#head)"
            />
            <Path
              d={`M${CENTRE},${CENTRE} l${(wind.x - CENTRE) * 0.18 - (wind.y - CENTRE) * 0.1},${(wind.y - CENTRE) * 0.18 + (wind.x - CENTRE) * 0.1} l${(wind.x - CENTRE) * 0.18 + (wind.y - CENTRE) * 0.1},${(wind.y - CENTRE) * 0.18 - (wind.x - CENTRE) * 0.1} Z`}
              fill={UPWIND}
            />
            <SvgText x={wind.x} y={wind.y - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill={UPWIND}>
              Wind
            </SvgText>
          </>
        ) : null}

        {fires.map((fire) => {
          const at = place(fire.bearingDeg, fire.distanceKm, radiusKm);
          const colour = fire.upwind ? UPWIND : DOWNWIND;
          return (
            <Circle
              key={`${fire.latitude},${fire.longitude},${fire.acquiredTime}`}
              cx={at.x} cy={at.y} r={7}
              fill={colour}
              opacity={fire.upwind ? 0.95 : 0.8}
            />
          );
        })}

        {/* The field itself, so the dots have something to be near. */}
        <Circle cx={CENTRE} cy={CENTRE} r={14} fill={Colors.primaryContainer} />
        <Circle cx={CENTRE} cy={CENTRE} r={7} fill={Colors.primary} />

        {(['N', 'E', 'S', 'W'] as const).map((point, i) => {
          const at = place(i * 90, radiusKm * 1.1, radiusKm);
          return (
            <SvgText
              key={point}
              x={at.x} y={at.y + 4}
              textAnchor="middle" fontSize="12" fontWeight="700"
              fill={Colors.onSurfaceVariant}
            >
              {point}
            </SvgText>
          );
        })}
      </Svg>

      <Text style={styles.caption}>
        {windFromDeg === null
          ? 'No wind direction in the forecast yet, so no fire can be called upwind.'
          : `Wind is coming from the ${compassName(windFromDeg)}. Only fires in that direction send their smoke to you.`}
      </Text>
    </View>
  );
}

const POINTS = [
  'north', 'north-east', 'east', 'south-east',
  'south', 'south-west', 'west', 'north-west',
];

/** A bearing as a farmer would say it. */
export function compassName(deg: number): string {
  return POINTS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]!;
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  caption: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
});
