import { fromRight, fromTop, fromBottom } from '../transitions';

/**
 * The interpolators are pure functions of their props, so they can be checked
 * without a renderer: hand them a progress object that records the ranges it
 * is asked for, and read back what each transform would resolve to.
 */
const node = () => ({
  progress: {
    interpolate: (cfg: { inputRange: number[]; outputRange: number[] }) => cfg,
  },
});

const props = (withNext: boolean) =>
  ({
    current: node(),
    next: withNext ? node() : undefined,
    index: 0,
    closing: { interpolate: () => 0 },
    swiping: { interpolate: () => 0 },
    inverted: { interpolate: () => 0 },
    layouts: { screen: { width: 400, height: 800 } },
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  }) as never;

/**
 * `cardStyle` is typed as a broad union of everything a style may be. The
 * interpolators always return an object with a transform array, so it is read
 * through this rather than casting at every call.
 */
type Card = { transform: Record<string, unknown>[]; opacity?: unknown };
const card = (style: unknown) => style as Card;

/** What a transform entry resolves to at the end of the animation. */
const settled = (t: Record<string, unknown>) => {
  const value = Object.values(t)[0] as { outputRange?: number[] } | number;
  return typeof value === 'number' ? value : value.outputRange?.[1];
};

describe.each([
  ['fromRight', fromRight, 'translateX', 400],
  ['fromTop', fromTop, 'translateY', -800],
] as const)('%s', (_name, interpolator, axis, offscreen) => {
  it('starts off screen and arrives at zero', () => {
    const { cardStyle } = interpolator(props(false));
    const first = card(cardStyle).transform[0] as Record<string, { outputRange: number[] }>;
    expect(Object.keys(first)[0]).toBe(axis);
    expect(first[axis].outputRange).toEqual([offscreen, 0]);
  });

  /**
   * The bug this file was written for. The push-back used to be driven by the
   * card's own progress, so a screen shoved itself a quarter of the way off
   * the moment it finished arriving — content shifted, blank strip beside it.
   */
  it('does not move itself once it is the top card', () => {
    const { cardStyle } = interpolator(props(false));
    const transforms = card(cardStyle).transform;
    for (const t of transforms) expect(settled(t)).toBe(0);
    expect(card(cardStyle).opacity).toBe(1);
  });

  it('is pushed back and dimmed only when something is on top of it', () => {
    const { cardStyle } = interpolator(props(true));
    const transforms = card(cardStyle).transform;
    const push = settled(transforms[1]);
    expect(push).toBeLessThan(0);
    expect(card(cardStyle).opacity).not.toBe(1);
  });
});

describe('fromBottom', () => {
  it('rises from below and settles at zero', () => {
    const { cardStyle } = fromBottom(props(false));
    const [first] = card(cardStyle).transform as Record<string, { outputRange: number[] }>[];
    expect(first.translateY.outputRange).toEqual([800, 0]);
  });

  it('stays put when it is the top card', () => {
    const { cardStyle } = fromBottom(props(false));
    for (const t of card(cardStyle).transform) {
      expect(settled(t)).toBe(0);
    }
  });
});
