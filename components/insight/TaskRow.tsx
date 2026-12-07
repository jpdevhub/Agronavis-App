import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeOut,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from 'react-native-reanimated';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Motion, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { Home } from './homeType';

/**
 * One job, in a connected run of them.
 *
 * The corners say where a row sits in the list — round at the ends of the
 * run, nearly square where one meets the next — so three jobs read as one
 * week's work rather than three unrelated cards.
 */

const ROUND = 22;
const JOIN = 6;

/** Long enough to read as a tick landing, short enough not to feel stuck. */
const LEAVE_AFTER_MS = 420;

export function TaskRow({
  title,
  meta,
  tag,
  icon,
  first,
  last,
  done,
  onToggle,
}: {
  title: string;
  /** Where and when, in one line. */
  meta: string;
  /** Why this job is here, when there is a reason worth naming. */
  tag?: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  first: boolean;
  last: boolean;
  done: boolean;
  onToggle: () => void;
}) {
  /**
   * Marked first, removed after.
   *
   * Completing used to delete the row on touch, so the only feedback was a
   * gap where the job had been — indistinguishable from a mis-tap. The
   * circle fills and the tick lands, and only then does the row leave.
   */
  const [marked, setMarked] = useState(done);
  const fill = useDerivedValue(() => withSpring(marked ? 1 : 0, Motion.effectsDefault), [marked]);

  useEffect(() => {
    if (!marked || done) return;
    const id = setTimeout(onToggle, LEAVE_AFTER_MS);
    return () => clearTimeout(id);
  }, [marked, done, onToggle]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.value, [0, 1], ['transparent', Colors.primary]),
    borderColor: interpolateColor(fill.value, [0, 1], [Colors.outline, Colors.primary]),
  }));
  const tick = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.6 + fill.value * 0.4 }],
  }));

  return (
    <Animated.View
      layout={LinearTransition.springify().damping(24).stiffness(500)}
      exiting={FadeOut.duration(180)}
      style={[
        styles.row,
        {
          borderTopLeftRadius: first ? ROUND : JOIN,
          borderTopRightRadius: first ? ROUND : JOIN,
          borderBottomLeftRadius: last ? ROUND : JOIN,
          borderBottomRightRadius: last ? ROUND : JOIN,
        },
      ]}
    >
      <Morph name="cookie12" size={44} color={tag ? '#ffdf9e' : Colors.secondaryContainer}>
        <MaterialIcons
          name={icon}
          size={22}
          color={tag ? '#5c4200' : Colors.onSecondaryContainer}
        />
      </Morph>

      <View style={styles.text}>
        {tag ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>{tag.toUpperCase()}</Text>
          </View>
        ) : null}
        <Text style={Home.rowTitle} numberOfLines={2}>{title}</Text>
        <Text style={Home.rowMeta} numberOfLines={1}>{meta}</Text>
      </View>

      <Pressable
        onPress={() => setMarked(true)}
        disabled={marked}
        style={styles.check}
        hitSlop={4}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: marked }}
        accessibilityLabel={`${title}. ${marked ? 'Done' : 'Not done'}`}
      >
        <Animated.View style={[styles.box, box]}>
          <Animated.View style={tick}>
            <MaterialIcons name="check" size={18} color={Colors.onPrimary} />
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  text: { flex: 1, minWidth: 0 },
  tag: {
    alignSelf: 'flex-start',
    marginBottom: 2,
    height: 22,
    paddingHorizontal: Spacing.sm,
    borderRadius: JOIN,
    justifyContent: 'center',
    backgroundColor: '#ffdf9e',
  },
  tagText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
    color: '#5c4200',
  },
  check: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: 26,
    height: 26,
    borderRadius: Shape.full,
    borderWidth: 2,
    borderColor: Colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
