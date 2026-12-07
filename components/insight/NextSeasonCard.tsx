import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { Home } from './homeType';

/**
 * What to do when the season's work is finished.
 *
 * "Nothing due this week" is true and useless — it ends the screen on a
 * dead line. A crop that has run out of jobs is a crop near its end, and
 * the next decision a farmer makes is what follows it. Offering that is the
 * difference between a quiet week and an empty app.
 */
export function NextSeasonCard({
  cropName,
  onPlan,
}: {
  /** What is growing now, when something is. */
  cropName: string | null;
  onPlan: () => void;
}) {
  return (
    <View style={styles.card}>
      <Morph name="flower" size={44} color={Colors.secondaryContainer}>
        <MaterialIcons name="event-available" size={22} color={Colors.onSecondaryContainer} />
      </Morph>

      <View style={styles.text}>
        <Text style={Home.rowTitle}>Nothing due this week</Text>
        <Text style={Home.rowMeta}>
          {cropName
            ? `Your ${cropName} has no jobs left on its plan. Pick what follows it and the next season's dates are laid out.`
            : 'Pick what to grow next and the season’s dates are laid out for you.'}
        </Text>
      </View>

      <Pressable
        style={styles.go}
        onPress={onPlan}
        accessibilityRole="button"
        accessibilityLabel="Plan the next crop"
      >
        <MaterialIcons name="arrow-forward" size={20} color={Colors.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: Spacing.lg,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  go: {
    width: 40,
    height: 40,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
});
