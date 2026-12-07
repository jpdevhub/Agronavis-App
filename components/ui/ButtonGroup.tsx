import { Pressable, StyleSheet, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from 'react-native-reanimated';
import { Colors, Motion, Shape, Spacing, TypeEmphasized } from '@/constants/theme';

/**
 * A connected button group — M3 Expressive's replacement for the segmented
 * button.
 *
 * The segments sit as one run with a hairline between them, and the corners
 * tell you where you are in the run: the outer ends are round, the joins are
 * nearly square. That asymmetry is the whole idea, so it is computed from
 * position rather than passed in.
 */
export function ButtonGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup">
      {options.map((option, i) => (
        <Segment
          key={option.value}
          label={option.label}
          selected={option.value === value}
          first={i === 0}
          last={i === options.length - 1}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

const JOIN = Shape.extraSmall;
const END = Shape.full;

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

function Segment({
  label, icon, selected, first, last, onPress,
}: {
  label: string;
  icon?: IconName;
  selected: boolean;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const on = useDerivedValue(() => withSpring(selected ? 1 : 0, Motion.effectsDefault), [selected]);

  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [Colors.surfaceContainerHigh, Colors.primary]),
  }));
  const tint = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [Colors.onSurfaceVariant, Colors.onPrimary]),
  }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.press}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.segment,
          {
            borderTopLeftRadius: first ? END : JOIN,
            borderBottomLeftRadius: first ? END : JOIN,
            borderTopRightRadius: last ? END : JOIN,
            borderBottomRightRadius: last ? END : JOIN,
          },
          fill,
        ]}
      >
          {/*
            A plain icon, its colour switched rather than interpolated.
            `createAnimatedComponent(MaterialIcons)` crashes on Android with
            "this._icon.setNativeProps is not a function" — the font-based
            glyph has no native view to write to. The fill behind it animates,
            which carries the change; the glyph swapping colour inside it is
            not something the eye separates out.
          */}
          {icon ? (
            <MaterialIcons
              name={icon}
              size={18}
              color={selected ? Colors.onPrimary : Colors.onSurfaceVariant}
            />
          ) : null}
          <Animated.Text style={[styles.label, tint]} numberOfLines={1}>
            {label}
          </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', gap: 2 },
  // Each segment takes an equal share of the row. The design has the group
  // spanning its container, and segments sized to their own labels left a
  // ragged end wherever one word was shorter than the others.
  press: { flex: 1 },
  segment: {
    // 48, as the design has it: the group is a primary control on the screens
    // that carry it, not a filter bar.
    minHeight: 48,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...TypeEmphasized.labelLarge },
});
