/**
 * How a screen arrives and leaves.
 *
 * The native stack hands its animation to the platform: you pick a name from
 * a fixed list and Android decides the rest. There is no duration on Android
 * — `animationDuration` is iOS only — and no way to say "from the top", which
 * is not in the list at all.
 *
 * So the root navigator is the JS stack, where the interpolator is ours. That
 * costs nothing native: the package is JavaScript, and every peer it wants was
 * already here.
 *
 * Everything below moves on the UI thread. The interpolators read only
 * `layouts` and `current.progress`, which React Navigation drives with the
 * native driver, so a busy JS thread does not stutter the slide.
 */

import { Easing } from 'react-native';
import type {
  StackCardInterpolationProps,
  StackCardStyleInterpolator,
  TransitionPreset,
} from '@react-navigation/stack';

/**
 * The timing half of a preset. `TransitionSpec` itself is declared but not
 * re-exported from the package index, so it is read off the type that is.
 */
type Spec = TransitionPreset['transitionSpec']['open'];

/**
 * Slow enough to watch, short enough not to wait.
 *
 * 320ms with a standard-decelerate curve. Material's own easing: quick to
 * leave, unhurried to arrive, so the screen settles rather than stopping.
 * Below about 250ms a slide reads as a cut; past 400ms it reads as lag.
 */
const DURATION = 320;

export const open: Spec = {
  animation: 'timing',
  config: { duration: DURATION, easing: Easing.bezier(0.05, 0.7, 0.1, 1) },
};

/**
 * Leaving is quicker than arriving. The farmer has already decided — holding
 * them for the full journey back is the part that feels slow.
 */
export const close: Spec = {
  animation: 'timing',
  config: { duration: 260, easing: Easing.bezier(0.3, 0, 0.8, 0.15) },
};

/**
 * How far this card is pushed back when another is laid on top of it.
 *
 * `next`, not `current`. `current.progress` is this card's own arrival, and
 * driving the push-back from it means a screen shoves *itself* a quarter-width
 * off to the left the moment it finishes arriving — which is exactly what it
 * did. `next.progress` is how far the screen above has come in, and is
 * undefined while this card is the top one.
 */
function pushedBack(
  next: StackCardInterpolationProps['next'],
  distance: number,
  fraction: number,
) {
  if (!next) return 0;
  return next.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -distance * fraction],
    extrapolate: 'clamp',
  });
}

function dimmed(next: StackCardInterpolationProps['next']) {
  if (!next) return 1;
  return next.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.85],
    extrapolate: 'clamp',
  });
}

/** The scrim that darkens the screen behind as this one covers it. */
function scrim(current: StackCardInterpolationProps['current'], to: number) {
  return current.progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, to],
    extrapolate: 'clamp',
  });
}

/**
 * In from the right, and pushed a quarter-width back under whatever arrives on
 * top of it. The parallax is what makes one screen read as being above
 * another rather than two sliding in step.
 */
export const fromRight: StackCardStyleInterpolator = ({ current, next, layouts }) => ({
  cardStyle: {
    transform: [
      {
        translateX: current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [layouts.screen.width, 0],
          extrapolate: 'clamp',
        }),
      },
      { translateX: pushedBack(next, layouts.screen.width, 0.25) },
    ],
    opacity: dimmed(next),
  },
  overlayStyle: { opacity: scrim(current, 0.18) },
});

/**
 * Down from the top, for things that arrive rather than things you go to —
 * alerts, and the profile reached from the bar at the top of the screen. The
 * native stack has no name for this direction at all.
 */
export const fromTop: StackCardStyleInterpolator = ({ current, next, layouts }) => ({
  cardStyle: {
    transform: [
      {
        translateY: current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [-layouts.screen.height, 0],
          extrapolate: 'clamp',
        }),
      },
      { translateY: pushedBack(next, layouts.screen.height, 0.12) },
    ],
    opacity: dimmed(next),
  },
  overlayStyle: { opacity: scrim(current, 0.18) },
});

/** Up from the bottom, for a sheet-like screen laid over the current one. */
export const fromBottom: StackCardStyleInterpolator = ({ current, layouts }) => ({
  cardStyle: {
    transform: [
      {
        translateY: current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [layouts.screen.height, 0],
          extrapolate: 'clamp',
        }),
      },
    ],
  },
  overlayStyle: { opacity: scrim(current, 0.24) },
});

const spec = { open, close };

/**
 * Ready to spread into `options`.
 *
 * The gesture matches the direction the screen came from. Dragging a screen
 * back the way it arrived is the only reading that makes sense — swiping right
 * to dismiss something that dropped from the top does not.
 *
 * `vertical-inverted` is the drag *downwards*: the screen came down from the
 * top, so it leaves the way it came.
 */
export const Transition = {
  fromRight: {
    transitionSpec: spec,
    cardStyleInterpolator: fromRight,
    gestureDirection: 'horizontal',
  },
  fromTop: {
    transitionSpec: spec,
    cardStyleInterpolator: fromTop,
    gestureDirection: 'vertical-inverted',
  },
  fromBottom: {
    transitionSpec: spec,
    cardStyleInterpolator: fromBottom,
    gestureDirection: 'vertical',
  },
} as const;
