import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { CONTENT_MAX_WIDTH, cappedHeight } from '@/constants/layout';
import Svg, { Path, G } from 'react-native-svg';
import { geoMercator, geoPath } from 'd3-geo';
import type { FeatureCollection, Geometry } from 'geojson';
import { Colors } from '@/constants/theme';

/**
 * India by state, drawn as paths rather than tiles.
 *
 * No map service and no key: the outline is a file in the bundle, so it draws
 * in a field with no signal and costs nothing per view. A state outline at
 * phone size needs no more detail than this.
 *
 * Knows nothing about crops. It takes which states to mark and reports which
 * was tapped, so the same map serves the browse screen and anything later.
 *
 * Boundaries are Survey of India's own — see `assets/geo/README.md`. They are
 * not interchangeable with a community file.
 */

export interface MapState {
  name: string;
  /** Drawn filled: the states this farmer has a field in. */
  highlighted?: boolean;
}

/**
 * Required rather than imported, so the 200 KB of geometry is read when the
 * map first mounts instead of at every app launch.
 */
function useIndia(): FeatureCollection<Geometry, { name: string }> {
  return useMemo(
    () => require('@/assets/geo/india-states.json') as FeatureCollection<Geometry, { name: string }>,
    [],
  );
}

export function IndiaMap({
  states,
  selected,
  onSelect,
  height,
}: {
  states: MapState[];
  selected: string | null;
  onSelect: (state: string) => void;
  height?: number;
}) {
  const india = useIndia();
  const { width: screenWidth, height: windowHeight } = useWindowDimensions();

  // The map lives in a clamped column like the rest of the content, so it
  // reads at the same width as the cards around it instead of sprawling.
  const width = Math.min(screenWidth, CONTENT_MAX_WIDTH);

  // India is taller than it is wide, and following that shape unconditionally
  // is what broke in landscape: 1.1 times a 900dp width is a 990dp map in a
  // 400dp window, so the whole screen became one long scroll through it.
  // Height is the scarce axis there, so it gives up the aspect instead.
  const mapHeight = height ?? cappedHeight(width, windowHeight, 1.1, 0.62);

  const paths = useMemo(() => {
    const projection = geoMercator().fitSize([width, mapHeight], india);
    const toPath = geoPath(projection);
    return india.features
      .map((feature) => ({ name: feature.properties.name, d: toPath(feature) }))
      .filter((p): p is { name: string; d: string } => Boolean(p.d));
  }, [india, width, mapHeight]);

  const marked = useMemo(
    () => new Set(states.filter((s) => s.highlighted).map((s) => s.name)),
    [states],
  );

  return (
    <View style={[styles.wrap, { height: mapHeight }]}>
      <Svg width={width} height={mapHeight}>
        <G>
          {paths.map(({ name, d }) => {
            const isSelected = name === selected;
            const isMine = marked.has(name);
            return (
              <Path
                key={name}
                d={d}
                fill={
                  isSelected ? Colors.primary : isMine ? Colors.primaryFixed : Colors.surfaceContainerLow
                }
                stroke={isSelected ? Colors.primary : Colors.outlineVariant}
                strokeWidth={isSelected ? 1.6 : 0.6}
                /*
                 * Selection happens on press-in, not on press, and that is
                 * deliberate.
                 *
                 * `onPress` on an svg shape runs through react-native-svg's
                 * touchable mixin, which wires `onResponderTerminationRequest`
                 * to the React Native default — and that default agrees to
                 * hand the responder over whenever something else asks. The
                 * map sits inside a scroll view, which asks as soon as the
                 * finger moves at all. A finger always moves a little, so the
                 * press was terminated before it ever became a press and
                 * tapping a state did nothing.
                 *
                 * The mixin does honour an `onResponderTerminationRequest`
                 * prop, so refusing termination is possible — but that would
                 * make the map a dead zone for scrolling, and it covers half
                 * the screen. Press-in fires on the grant, before any of that
                 * negotiation, and leaves the scroll alone.
                 *
                 * It fires once per gesture, so a scroll that begins on the
                 * map selects one state and then scrolls. That costs a single
                 * query, cached for an hour, which is the better trade.
                 *
                 * `onPress` stays for accessibility activation, where there
                 * is no responder contest to lose.
                 */
                onPressIn={() => onSelect(name)}
                onPress={() => onSelect(name)}
                // Every state is tappable, including the ones with no field.
                accessible
                accessibilityLabel={name}
              />
            );
          })}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center', backgroundColor: Colors.surface },
});
