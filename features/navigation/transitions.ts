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

/** The screen behind, dimmed and held slightly back rather than frozen flat. */
function behind({ current, layouts }: StackCardInterpolationProps, axis: 'x' | 'y') {
  const distance = axis === 'x' ? layouts.screen.width : layouts.screen.height;
  return {
    transform: [
      axis === 'x'
        ? { translateX: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -distance * 0.25] }) }
        : { translateY: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -distance * 0.12] }) },
    ],
    opacity: current.progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }),
  };
}

/**
 * In from the right, the screen behind easing back under it. The parallax is
 * what makes one screen read as being on top of another rather than two
 * sliding in step.
 */
export const fromRight: StackCardStyleInterpolator = (props) => ({
  cardStyle: {
    transform: [
      {
        translateX: props.current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [props.layouts.screen.width, 0],
        }),
      },
    ],
  },
  overlayStyle: {
    opacity: props.current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18] }),
  },
  containerStyle: behind(props, 'x'),
});

/**
 * Down from the top, for things that arrive rather than things you go to —
 * alerts, and the profile reached from the bar at the top of the screen. The
 * native stack cannot do this direction at all.
 */
export const fromTop: StackCardStyleInterpolator = (props) => ({
  cardStyle: {
    transform: [
      {
        translateY: props.current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [-props.layouts.screen.height, 0],
        }),
      },
    ],
  },
  overlayStyle: {
    opacity: props.current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18] }),
  },
  containerStyle: behind(props, 'y'),
});

/** Up from the bottom, for a sheet-like screen laid over the current one. */
export const fromBottom: StackCardStyleInterpolator = (props) => ({
  cardStyle: {
    transform: [
      {
        translateY: props.current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [props.layouts.screen.height, 0],
        }),
      },
    ],
  },
  overlayStyle: {
    opacity: props.current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.24] }),
  },
});

const spec = { open, close };

/** Ready to spread into `options`. */
export const Transition = {
  fromRight: { transitionSpec: spec, cardStyleInterpolator: fromRight },
  fromTop: { transitionSpec: spec, cardStyleInterpolator: fromTop },
  fromBottom: { transitionSpec: spec, cardStyleInterpolator: fromBottom },
} as const;
