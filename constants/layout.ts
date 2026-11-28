/**
 * Width rules for a layout that has to survive rotation.
 *
 * Until now every screen was portrait-only, so screen width and content width
 * were the same number and neither needed naming. Landscape separates them: a
 * phone on its side is around 900dp and an unfolded foldable is wider still,
 * and a card stretched to that width is not a wider card — it is a line of
 * text the eye loses its place in halfway across.
 */

import { Dimensions } from 'react-native';

/**
 * The widest a reading column goes, in dp.
 *
 * Material's window size classes call 600dp the line between a phone and
 * something larger, and the typographic rule of thumb is 45-75 characters a
 * line. At this app's 16dp body size, 560dp lands near 70.
 *
 * Portrait phones are narrower than this, so the clamp is inert there and the
 * layouts tuned against the design are untouched. It engages only once there
 * is more width than a column can use.
 */
export const CONTENT_MAX_WIDTH = 560;

/**
 * Material's breakpoint between a phone-shaped window and a larger one.
 *
 * Read per call rather than cached: the same process sees both orientations.
 */
export const EXPANDED_WIDTH = 600;

/**
 * The widest a bottom sheet goes, from Material's own guidance for sheets on
 * an expanded window. Wider than a reading column because a sheet holds rows
 * and controls rather than prose, and narrower than the window so it still
 * reads as a sheet laid over the screen and not as a new screen.
 */
export const SHEET_MAX_WIDTH = 640;

export function isExpandedWidth(width = Dimensions.get('window').width): boolean {
  return width >= EXPANDED_WIDTH;
}

/**
 * Centres a scroll view's content and clamps it.
 *
 * Goes in the `contentContainerStyle` array, where `width: '100%'` is what
 * keeps the container filling a narrow screen — without it the clamp would
 * collapse the content to its own intrinsic width.
 */
export const Layout = {
  content: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
} as const;

/**
 * Height for a block that wants to be a given shape but must not outgrow the
 * window, for the landscape case where width is the plentiful axis and height
 * the scarce one.
 *
 * `fraction` is how much of the window height it may take at most.
 */
export function cappedHeight(
  width: number,
  windowHeight: number,
  aspect: number,
  fraction = 0.6,
): number {
  // Floor, not round: rounding up is how a cap gets exceeded by a pixel.
  return Math.floor(Math.min(width * aspect, windowHeight * fraction));
}
