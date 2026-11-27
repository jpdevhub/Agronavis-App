import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Elevation, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { WavyProgress } from '@/components/ui';

/**
 * Weather and irrigation on one dark card — the design's anchor.
 *
 * They are one question, not two: a farmer looks at the sky to decide about
 * water. Splitting them put the temperature at the top of the screen and the
 * irrigation advice three cards below, so the reading and the decision never
 * appeared together.
 */
export function ConditionsCard({
  fieldName,
  temperature,
  feelsLike,
  description,
  humidity,
  windKph,
  rainChance,
  irrigationHeadline,
  irrigationDetail,
  soilMoisture,
  moistureNote,
  onPress,
}: {
  fieldName: string;
  temperature: number | null;
  feelsLike: number | null;
  description: string | null;
  humidity: number | null;
  windKph: number | null;
  rainChance: number | null;
  irrigationHeadline: string | null;
  irrigationDetail: string | null;
  /** 0..1, or null when no reading covers this field. */
  soilMoisture: number | null;
  moistureNote: string | null;
  onPress?: () => void;
}) {
  const [barWidth, setBarWidth] = useState(0);

  const facts = [
    humidity != null ? `Humidity ${Math.round(humidity)}%` : null,
    windKph != null ? `Wind ${Math.round(windKph)} km/h` : null,
    rainChance != null ? `Rain ${Math.round(rainChance)}%` : null,
  ].filter(Boolean);

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${fieldName}, ${temperature != null ? `${Math.round(temperature)} degrees` : 'weather unavailable'}`}
    >
      {/*
        Decoration, behind the words and clipped by the card's own corner.
        As a flex child it forced the reading row to its own height, which is
        where the gap between the temperature and the humidity came from.
      */}
      <View style={styles.badge} pointerEvents="none">
        <Morph name="sunny" size={96} color={Colors.leaf} />
      </View>

      <Text style={styles.eyebrow}>{fieldName.toUpperCase()} · RIGHT NOW</Text>

      <View style={styles.reading}>
        <Text style={styles.temp} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55}>
          {temperature != null ? `${Math.round(temperature)}°` : '—'}
        </Text>
        <View style={styles.conditions}>
          {description ? <Text style={styles.condition}>{description}</Text> : null}
          {feelsLike != null ? (
            <Text style={styles.condition}>Feels like {Math.round(feelsLike)}°</Text>
          ) : null}
        </View>
      </View>

      {facts.length > 0 ? <Text style={styles.facts}>{facts.join(' · ')}</Text> : null}

      {irrigationHeadline ? (
        <View style={styles.irrigation}>
          <Text style={styles.eyebrow}>IRRIGATION</Text>
          <Text style={styles.headline}>{irrigationHeadline}</Text>
          {irrigationDetail ? <Text style={styles.detail}>{irrigationDetail}</Text> : null}
        </View>
      ) : null}

      {soilMoisture != null ? (
        <View style={styles.moisture} onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
          <View style={styles.moistureRow}>
            <Text style={styles.moistureLabel}>Soil moisture {Math.round(soilMoisture * 100)}%</Text>
            {moistureNote ? <Text style={styles.moistureNote}>{moistureNote}</Text> : null}
          </View>
          {barWidth > 0 ? (
            <WavyProgress
              value={soilMoisture}
              width={barWidth}
              color={Colors.leaf}
              trackColor="rgba(255,255,255,0.26)"
            />
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

/** Badge width plus its inset, so text never reaches it. */
const BADGE_CLEARANCE = 112;

/** The card's own pair: a lighter leaf for labels, a soft one for prose. */
const LEAF_TEXT = '#a9e07f';
const MUTED = '#c3decb';

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 22,
    // Three round corners and one tight one, so the card reads as the one
    // the screen is built around rather than another in the stack.
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderBottomRightRadius: 32,
    borderBottomLeftRadius: 12,
    backgroundColor: Colors.forest,
    // Holds the badge inside the corner.
    overflow: 'hidden',
    position: 'relative',
    ...Elevation.level2,
  },
  badge: { position: 'absolute', right: 18, top: 34 },
  eyebrow: { ...TypeEmphasized.labelMedium, color: LEAF_TEXT, letterSpacing: 1.2 },
  reading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
    marginTop: 2,
    // The badge is decoration and sits behind, so the reading stops short of
    // it. Two digits and a degree clear it; a sub-zero reading on a hill
    // field is four characters at 82pt and ran straight underneath.
    paddingRight: BADGE_CLEARANCE,
  },
  temp: {
    ...TypeEmphasized.displayLarge,
    fontSize: 82,
    lineHeight: 84,
    letterSpacing: -4,
    color: Colors.onForest,
  },
  conditions: { flex: 1, minWidth: 0, paddingBottom: Spacing.md },
  condition: { ...Type.bodyMedium, fontSize: 15, lineHeight: 20, color: MUTED },
  facts: {
    ...Type.bodySmall,
    fontSize: 13,
    lineHeight: 18,
    color: MUTED,
    marginTop: 4,
    // The badge reaches below the reading row on a short card.
    paddingRight: BADGE_CLEARANCE,
  },
  irrigation: { gap: 4, marginTop: 18 },
  headline: {
    ...TypeEmphasized.headlineSmall,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: Colors.onForest,
  },
  detail: { ...Type.bodyMedium, fontSize: 15, lineHeight: 21, color: MUTED },
  moisture: { gap: Spacing.sm, marginTop: 18 },
  moistureRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  moistureLabel: { ...TypeEmphasized.labelLarge, color: Colors.onForest },
  moistureNote: { ...Type.bodySmall, fontSize: 13, color: MUTED },
});
