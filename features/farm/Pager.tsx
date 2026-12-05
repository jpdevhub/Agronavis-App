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

  useEffect(() => {
    if (settled.current === index) return;
    settled.current = index;
    ref.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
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
      onMomentumScrollEnd={onMomentumEnd}
      // The web has no momentum phase, so the settle has to be read from the
      // end of the drag as well or a swipe there never reports a new page.
      onScrollEndDrag={onMomentumEnd}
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
