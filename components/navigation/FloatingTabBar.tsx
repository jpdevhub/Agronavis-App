import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  LinearTransition,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Motion, Shape, Spacing, TypeEmphasized } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { useQuickAskStore } from '@/features/sahayak/useQuickAskStore';
import { Env } from '@/constants';
import { CONTENT_MAX_WIDTH } from '@/constants/layout';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

/**
 * Row height plus the padding around it, excluding the safe-area inset.
 * The assistant beside the pill is the tallest thing in the row, so it sets
 * the height — not the pill.
 */
export const FLOATING_BAR_HEIGHT = 68 + Spacing.md;

/**
 * M3 Expressive navigation bar: a floating pill detached from the screen edge.
 * Only the active destination carries a label, inside its own filled pill.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const showQuickAsk = useQuickAskStore((s) => s.show);

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom + Spacing.md, pointerEvents: 'box-none' }]}>
      {/*
        The strip the content scrolls behind. Without it a card sliding under
        the bar stayed perfectly legible right down to the system navigation,
        which reads as a layout fault rather than depth — the bar looked like
        it was floating over a bug. Frosted, the content clearly passes
        beneath something.

        Android needs the Dimezis path to blur at all; where it is unavailable
        the view falls back to its own translucent background, which still
        softens what is behind it rather than failing open to nothing.
      */}
      <BlurView
        intensity={Platform.OS === 'android' ? 24 : 32}
        tint="light"
        experimentalBlurMethod="dimezisBlurView"
        style={[StyleSheet.absoluteFill, styles.scrim]}
      />
      <View style={styles.row}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = (options.title ?? route.name) as string;
          const icon = (options as { tabBarIconName?: IconName }).tabBarIconName;

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          return (
            <TabItem
              key={route.key}
              icon={icon ?? 'circle'}
              label={label}
              focused={focused}
              onPress={onPress}
            />
          );
        })}
      </View>

        {/*
          Sahayak, beside the destinations rather than over the content.
          As a floating pill it had to be hidden on the scanner and the field
          drawer, because it landed across the only instruction on each. Here
          it has a place of its own and never covers anything.
        */}
        {Env.features.sahayak ? (
          <Pressable
            onPress={showQuickAsk}
            style={styles.assistant}
            accessibilityRole="button"
            accessibilityLabel="Ask Sahayak"
          >
            <Morph name="cookie9" size={50} color={Colors.primary}>
              <MaterialIcons name="auto-awesome" size={24} color={Colors.leaf} />
            </Morph>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function TabItem({
  icon, label, focused, onPress,
}: { icon: IconName; label: string; focused: boolean; onPress: () => void }) {
  /**
   * On the UI thread, which is the whole point here.
   *
   * This ran on React Native's own `Animated` with `useNativeDriver: false`,
   * because the thing being animated is `paddingHorizontal` and the native
   * driver refuses layout props. So the pill grew one JS frame at a time —
   * during a tab change, which is exactly when the JS thread is busy
   * mounting the incoming screen. Reanimated animates layout from a worklet,
   * so a busy JS thread no longer shows.
   */
  const grow = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    grow.value = withSpring(focused ? 1 : 0, Motion.spatialDefault);
  }, [focused, grow]);

  const pill = useAnimatedStyle(() => ({
    paddingHorizontal: interpolate(grow.value, [0, 1], [4, Spacing.sm]),
    backgroundColor: interpolateColor(grow.value, [0, 1], ['transparent', Colors.primary]),
  }));

  /**
   * Two glyphs crossfading, rather than one with an animated colour.
   *
   * Driving `color` through `createAnimatedComponent(MaterialIcons)` makes
   * Reanimated reach for `setNativeProps`, which vector-icons forwards to an
   * inner node that does not implement it on web — `this._icon.setNativeProps
   * is not a function`. Opacity on a plain view has no such problem and gets
   * the same result.
   */
  const restTint = useAnimatedStyle(() => ({ opacity: 1 - grow.value }));
  const activeTint = useAnimatedStyle(() => ({ opacity: grow.value }));
  const tint = useAnimatedStyle(() => ({
    color: interpolateColor(grow.value, [0, 1], [Colors.onSurfaceVariant, Colors.onPrimary]),
  }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.press}
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
    >
      {/*
        `layout` carries the width change when the label comes and goes. The
        label used to be mounted and unmounted outright, so the pill jumped
        to its new width in one frame while the padding was still easing into
        it — two animations of the same box, disagreeing.
      */}
      <Animated.View
        layout={LinearTransition.springify().damping(Motion.spatialDefault.damping).stiffness(Motion.spatialDefault.stiffness)}
        style={[styles.item, focused && styles.itemFlexible, pill]}
      >
        <View style={styles.glyph}>
          <Animated.View style={restTint}>
            <MaterialIcons name={icon} size={24} color={Colors.onSurfaceVariant} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, activeTint]}>
            <MaterialIcons name={icon} size={24} color={Colors.onPrimary} />
          </Animated.View>
        </View>
        {/*
          Every destination is named, not only the selected one. A row of
          four unlabelled glyphs asks the farmer to remember what each one
          means; the selected pill is distinguished by its fill, which does
          not need to take the names away from the rest.
        */}
        <Animated.Text style={[styles.label, tint]} numberOfLines={1}>
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  /**
   * The row is the width budget: padded off both edges, with the assistant
   * at a fixed size and the pill taking what remains. Sizing the pill to its
   * own contents instead pushed it past the left edge and the assistant off
   * the right.
   */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    // Was `alignSelf: 'stretch'`, which on a landscape window spread four tabs
    // and the assistant button across 900dp — a bar too wide to read as one,
    // with the outer tabs out of thumb reach at either end. The wrap above
    // centres whatever this is, so a clamp is all it takes.
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    paddingHorizontal: Spacing.lg,
  },
  assistant: {
    width: 68,
    height: 68,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    ...Elevation.level2,
  },
  scrim: {
    // Tints the frost toward the app's surface and stands in for the blur
    // entirely on a device that cannot do one. Never fully opaque: the point
    // is that content is visible but clearly behind.
    backgroundColor: 'rgba(248, 249, 255, 0.72)',
    pointerEvents: 'none',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    padding: 6,
    borderRadius: Shape.full,
    // Neutral chrome, one accent: the bar recedes, the active pill carries the
    // colour. A tinted bar plus a tinted pill is two competing greens.
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    ...Elevation.level2,
  },
  item: {
    height: 52,
    // Room for "Community" at 11pt. Below this it ellipsises to "Commu…",
    // which is worse than the pill being a few points wider.
    minWidth: 70,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: Shape.full,
    flex: 1,
  },
  /**
   * Only the selected item gives way, and it gives way by truncating its
   * label. The icons beside it keep their size however long that label is —
   * letting them shrink packed all of them into the left of the bar.
   */
  itemFlexible: {},
  press: { flex: 1 },
  glyph: { width: 24, height: 24 },
  label: { ...TypeEmphasized.labelMedium, fontSize: 10.5, textAlign: 'center' },
});
