import { ScrollView, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ForecastDay } from '@agronavis/shared-types';
import { Colors, Shape, Spacing } from '@/constants/theme';

/**
 * The next few days, with the wet ones marked.
 *
 * A farmer reads this for one thing: when it will rain. So a day carrying
 * rain is tinted and given a drop, and the dry ones say "dry" rather than
 * "0 mm" — a zero still reads as a measurement worth considering.
 */

const WET_GROUND = '#d3e8ff';
const WET_INK = '#0b3d63';

export function ForecastStrip({ days }: { days: ForecastDay[] }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={styles.content}
    >
      {days.slice(0, 7).map((day) => {
        const wet = day.rainMm >= 1;
        const when = new Date(day.date);
        const label = Number.isNaN(when.getTime())
          ? day.date
          : when.toLocaleDateString('en-IN', { weekday: 'short' });

        return (
          <View
            key={day.date}
            style={[styles.day, wet && styles.dayWet]}
            accessibilityRole="text"
            accessibilityLabel={`${label}, high ${Math.round(day.tempMax)}, low ${Math.round(day.tempMin)}, ${wet ? `${Math.round(day.rainMm)} millimetres of rain` : 'dry'}`}
          >
            <Text style={[styles.name, wet && styles.inkWet]}>{label}</Text>

            <View style={[styles.glyph, wet ? styles.glyphWet : styles.glyphDry]}>
              <MaterialIcons
                name={wet ? 'water-drop' : 'wb-sunny'}
                size={18}
                color={wet ? '#ffffff' : Colors.onSurfaceVariant}
              />
            </View>

            <Text style={[styles.high, wet && styles.inkWet]}>{Math.round(day.tempMax)}°</Text>
            <Text style={styles.low}>{Math.round(day.tempMin)}°</Text>
            <Text style={[styles.rain, wet && styles.rainWet]}>
              {wet ? `${Math.round(day.rainMm)} mm` : 'dry'}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0, flexShrink: 0 },
  content: { gap: Spacing.sm, paddingVertical: 2 },
  day: {
    width: 76,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.md,
    borderRadius: Shape.largeIncreased,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  dayWet: { backgroundColor: WET_GROUND },
  name: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: Colors.onSurface },
  inkWet: { color: WET_INK },
  /*
   * Every day carries a glyph, wet or dry.
   *
   * The dry days used to hold an empty 34pt box to keep the cards the same
   * height as the wet ones. In a dry week that is every card with a hole
   * punched through it, so the slot says what the day is instead.
   */
  glyph: {
    width: 34,
    height: 34,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.sm,
  },
  glyphWet: { backgroundColor: WET_INK },
  glyphDry: { backgroundColor: Colors.surfaceContainerHigh },
  high: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: Colors.onSurface },
  low: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
  rain: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant, marginTop: 2 },
  rainWet: { fontWeight: '800', color: WET_INK },
});
