import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Colors, Spacing } from '@/constants/theme';

/**
 * The field in cross-section, with water drawn as a share of what the soil
 * can hold.
 *
 * Filled from the left rather than from the floor up. Both say the same
 * thing, but a bottom-up fill covers the band's own label at exactly the
 * moment the reading matters most — a wet root zone hid the words "root
 * zone". Filling sideways leaves the dry remainder to write on.
 *
 * Two bands because they answer different questions: the top five
 * centimetres govern germination and crusting and dry within a day, the
 * metre below is what the crop actually drinks from.
 */

const SOIL_DRY = '#d8c3a0';
const SOIL_DEEP = '#c0a87f';
const WATER = '#7fb0dc';
const SKY_TOP = '#d9ecfb';
const SKY_LOW = '#eaf4fc';
const INK = '#4a3b22';

export function SoilProfile({
  surface,
  root,
  height = 210,
}: {
  /** 0–1 fraction of saturation, or null when POWER published none. */
  surface: number | null;
  root: number | null;
  height?: number;
}) {
  const W = 320;
  const H = height;

  const SKY = H * 0.2;
  const TOP_END = SKY + (H - SKY) * 0.24;
  const DEEP_START = H - (H - SKY) * 0.12;

  const pct = (v: number | null) => (v === null ? null : Math.round(v * 100));
  const topPct = pct(surface);
  const rootPct = pct(root);

  // Water reaches this far across its band.
  const fill = (v: number | null) => (v === null ? 0 : Math.min(1, Math.max(0, v)) * W);

  return (
    <View style={styles.wrap}>
      <View
        accessible
        accessibilityLabel={
          root === null
            ? 'Soil cross-section, no reading available'
            : `Soil cross-section. Top five centimetres ${topPct ?? '—'} per cent of saturation, root zone ${rootPct} per cent.`
        }
      >
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={SKY_TOP} />
              <Stop offset="1" stopColor={SKY_LOW} />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width={W} height={SKY} fill="url(#sky)" />

          {/* Dry soil first; water is painted over it from the left. */}
          <Rect x="0" y={SKY} width={W} height={TOP_END - SKY} fill={SOIL_DRY} />
          <Rect x="0" y={TOP_END} width={W} height={DEEP_START - TOP_END} fill={SOIL_DRY} />
          <Rect x="0" y={DEEP_START} width={W} height={H - DEEP_START} fill={SOIL_DEEP} />

          <Rect x="0" y={SKY} width={fill(surface)} height={TOP_END - SKY} fill={WATER} opacity={0.85} />
          <Rect x="0" y={TOP_END} width={fill(root)} height={DEEP_START - TOP_END} fill={WATER} opacity={0.85} />

          {/* Band boundaries, and the ground line itself. */}
          <Rect x="0" y={SKY - 1.5} width={W} height={3} fill={INK} opacity={0.45} />
          <Rect x="0" y={TOP_END} width={W} height={1} fill={INK} opacity={0.2} />
          <Rect x="0" y={DEEP_START} width={W} height={1} fill={INK} opacity={0.2} />

          {/* The plant, rooted into the band the lower reading describes. */}
          <G>
            <Path
              d={`M160 ${SKY} L160 ${SKY - SKY * 0.52}`}
              stroke="#4e7a2e"
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d={`M160 ${SKY - SKY * 0.3} C 138 ${SKY - SKY * 0.42}, 132 ${SKY - SKY * 0.74}, 152 ${SKY - SKY * 0.78} Z`}
              fill="#6aa84f"
            />
            <Path
              d={`M160 ${SKY - SKY * 0.4} C 182 ${SKY - SKY * 0.52}, 190 ${SKY - SKY * 0.84}, 168 ${SKY - SKY * 0.88} Z`}
              fill="#7ebc5f"
            />
          </G>

          <G stroke="#7a5c38" strokeWidth="1.8" fill="none" strokeLinecap="round">
            <Path d={`M160 ${SKY} L160 ${DEEP_START - 8}`} />
            <Path d={`M160 ${TOP_END} C 140 ${TOP_END + 18}, 130 ${TOP_END + 34}, 126 ${DEEP_START - 14}`} />
            <Path d={`M160 ${TOP_END + 8} C 180 ${TOP_END + 22}, 192 ${TOP_END + 38}, 196 ${DEEP_START - 10}`} />
            <Path d={`M160 ${TOP_END + 30} C 150 ${TOP_END + 42}, 147 ${TOP_END + 52}, 149 ${DEEP_START - 6}`} />
          </G>

          {/* Labels sit on the dry side, which is why the fill runs sideways. */}
          <SvgText
            x={W - 12}
            y={(SKY + TOP_END) / 2 + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill={INK}
          >
            {topPct === null ? 'Top 5 cm' : `Top 5 cm · ${topPct}%`}
          </SvgText>
          <SvgText
            x={W - 12}
            y={(TOP_END + DEEP_START) / 2 + 4}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill={INK}
          >
            {rootPct === null ? 'Root zone, to 1 m' : `Root zone, to 1 m · ${rootPct}%`}
          </SvgText>
          <SvgText x={W - 12} y={H - 7} textAnchor="end" fontSize="10" fontWeight="700" fill={INK} opacity={0.75}>
            Deeper soil
          </SvgText>
        </Svg>
      </View>

      <View style={styles.legend}>
        <View style={styles.swatch} />
        <Text style={styles.legendText}>Blue shows water, as a share of what the soil can hold</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  swatch: { width: 12, height: 12, borderRadius: 3, backgroundColor: WATER },
  legendText: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant, flex: 1 },
});
