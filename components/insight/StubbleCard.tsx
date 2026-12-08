import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { Home } from './homeType';

/**
 * Fires near the field, and which way the smoke is going.
 *
 * It never disappears on a quiet day. "No fires" is the answer a farmer
 * wants most often, and a card that only appears when something is wrong
 * teaches nobody to look for it.
 */
export function StubbleCard({
  headline,
  detail,
  tone,
  behindBy,
  onPress,
}: {
  headline: string;
  detail: string;
  /** 'clear' when nothing is burning near enough to matter. */
  tone: 'clear' | 'nearby' | 'upwind';
  behindBy: string;
  onPress: () => void;
}) {
  const alarm = tone !== 'clear';

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${headline}. ${detail}`}
    >
      <Morph
        name="cookie9"
        size={52}
        color={alarm ? '#ffdf9e' : Colors.secondaryContainer}
      >
        <MaterialIcons
          name={alarm ? 'local-fire-department' : 'check'}
          size={26}
          color={alarm ? '#5c4200' : Colors.primary}
        />
      </Morph>

      <View style={styles.text}>
        <Text style={Home.eyebrow}>STUBBLE WATCH</Text>
        <Text style={Home.cardTitle} numberOfLines={2}>{headline}</Text>
        <Text style={Home.rowMeta} numberOfLines={2}>{detail}</Text>
        <Text style={[Home.provenance, styles.behind]}>NASA FIRMS · {behindBy}</Text>
      </View>

      <MaterialIcons name="chevron-right" size={22} color={Colors.onSurfaceVariant} />
    </Pressable>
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
    ...Elevation.level1,
  },
  text: { flex: 1, minWidth: 0 },
  behind: { marginTop: 2 },
});
