import { StyleSheet, Text, View } from 'react-native';
import type { NutrientLevel } from '@agronavis/shared-types';
import { Colors, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph, type ShapeName } from '@/features/shapes';
import { Home } from './homeType';

/**
 * One soil nutrient: a letter in a shape, a word, and three steps.
 *
 * Low, medium and high are a scale rather than three unrelated states, so
 * the bar shows where the reading sits on it. The shape tells the three
 * tiles apart before any of them is read — they otherwise differ by one
 * word in the same position.
 */

export type Nutrient = 'nitrogen' | 'phosphorus' | 'potassium';

/** The silhouette names the nutrient; the colour says how much there is. */
const MORPH: Record<Nutrient, ShapeName> = {
  nitrogen: 'flower',
  phosphorus: 'clover',
  potassium: 'sunny',
};

const LETTER: Record<Nutrient, string> = { nitrogen: 'N', phosphorus: 'P', potassium: 'K' };
const NAME: Record<Nutrient, string> = {
  nitrogen: 'Nitrogen',
  phosphorus: 'Phosphorus',
  potassium: 'Potassium',
};

const STEPS: Record<NutrientLevel | 'N/A', number> = { Low: 1, Medium: 2, High: 3, 'N/A': 0 };

/**
 * Low is the only band that asks for anything, so it is the only one that
 * carries colour. Medium and high sit in the neutral, which is what keeps
 * three tiles side by side from reading as three warnings.
 */
const TONE: Record<NutrientLevel | 'N/A', { fill: string; ink: string; bar: string }> = {
  Low: { fill: '#ffdf9e', ink: '#5c4200', bar: '#7a5900' },
  Medium: { fill: '#e2eae4', ink: '#3f4943', bar: '#3f4943' },
  High: { fill: Colors.primaryContainer, ink: Colors.onPrimaryContainer, bar: Colors.primary },
  'N/A': { fill: '#e2eae4', ink: Colors.outline, bar: Colors.outlineVariant },
};

export function NutrientBar({
  nutrient,
  level,
}: {
  nutrient: Nutrient;
  level: NutrientLevel | 'N/A';
}) {
  const tone = TONE[level] ?? TONE['N/A'];
  const filled = STEPS[level] ?? 0;

  return (
    <View
      style={styles.tile}
      accessibilityRole="text"
      accessibilityLabel={`${NAME[nutrient]}, ${level === 'N/A' ? 'no reading' : level}`}
    >
      <Morph name={MORPH[nutrient]} size={36} color={tone.fill}>
        <Text style={[styles.letter, { color: tone.ink }]}>{LETTER[nutrient]}</Text>
      </Morph>

      <View>
        <Text style={Home.tileName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {NAME[nutrient]}
        </Text>
        <Text style={[Home.tileLevel, { color: tone.bar }]} numberOfLines={1}>
          {level === 'N/A' ? 'No reading' : level}
        </Text>
      </View>

      <View style={styles.track}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={[styles.step, { backgroundColor: i < filled ? tone.bar : Colors.surfaceContainerHigh }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingLeft: Spacing.md,
    paddingRight: 10,
    borderRadius: Shape.largeIncreased,
    backgroundColor: Colors.surface,
  },
  letter: { fontSize: 16, fontWeight: '800' },
  track: { flexDirection: 'row', gap: 3 },
  step: { flex: 1, height: 5, borderRadius: Shape.full },
});
