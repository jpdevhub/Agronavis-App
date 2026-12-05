import { useCallback, useEffect, useRef } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

/**
 * Pages you can swipe between, kept in step with a control above them.
 *
 * A paging `ScrollView` rather than a pager library: the scroll is the
 * platform's own, so the drag tracks the finger and the settle is native on
 * both phones and the web, and it costs no native dependency.
 *
 * The control and the swipe drive each other — tapping a segment scrolls
 * here, and dragging reports back which page won. `index` is the single
 * source of truth; this only tells the parent when the user moved it.
 */
export function Pager({
  index,
  onIndexChange,
  children,
}: {
  index: number;
  onIndexChange: (index: number) => void;
  children: React.ReactNode[];
}) {
  const { width } = useWindowDimensions();
  const ref = useRef<ScrollView>(null);
  /** The page the user is on, so a scroll we caused does not report back. */
  const settled = useRef(index);
  /**
   * Where a scroll we started is heading, while it is still travelling.
   *
   * Tapping a segment two along scrolls across the page between them, and
   * every frame of that journey reports an offset. Rounding one of those to a
   * page would report the page being passed through, which set the control
   * to it, which started another scroll — the double-press flicker.
   */
  const target = useRef<number | null>(null);

  useEffect(() => {
    if (settled.current === index) return;
    settled.current = index;
    target.current = index;
    ref.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  /**
   * Driven by `onScroll`, not by the end of a drag.
   *
   * React Native Web emits neither `onMomentumScrollEnd` nor
   * `onScrollEndDrag` — both are native gesture events — so a swipe in the
   * browser moved the pages and left the control behind, still pointing at
   * the page you had left.
   *
   * `onScroll` fires on every platform. The guard is the settled page: a
   * scroll this component caused reports the page it already knows about and
   * stops there, so the control and the swipe cannot drive each other round
   * in a loop.
   */
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));

      // Mid-journey on a scroll we started: say nothing until it arrives.
      if (target.current !== null) {
        if (page === target.current) target.current = null;
        return;
      }

      if (page === settled.current) return;
      settled.current = page;
      onIndexChange(page);
    },
    [onIndexChange, width],
  );

  return (
    <ScrollView
      ref={ref}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      // The pages are full-width children; the content container must not
      // clamp them the way a reading column would.
      style={styles.scroll}
      onScroll={onScroll}
      // 16ms: the page only changes when the offset crosses a half-width, so
      // this is about following the finger, not about redrawing.
      scrollEventThrottle={16}
    >
      {children.map((child, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <View key={i} style={[styles.page, { width }]}>
          {child}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { flex: 1 },
});
