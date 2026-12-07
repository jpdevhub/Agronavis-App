/**
 * Holding on to the browser's camera so it can be switched off again.
 *
 * On the web the only handle on the hardware is the MediaStream, and nothing
 * in React Native's camera surface hands it to you. Every previous attempt
 * here went looking for it in the DOM instead — `document.querySelector`
 * for a `<video>`, read its `srcObject` — and that is wrong in three ways at
 * once on this app:
 *
 *   - It takes the first video in the document. Tabs stay mounted on web, and
 *     the community feed renders videos of its own, so the first one is
 *     frequently somebody's post rather than the preview.
 *   - By teardown the preview element is often already gone: React removes it
 *     during the commit and effects run after, so the query comes back empty.
 *   - A stream whose element was replaced mid-session is invisible to it and
 *     keeps running with the indicator lit.
 *
 * So take the stream at the source. `getUserMedia` is the only way one is
 * created, and wrapping it once records every stream the page opens. Stopping
 * them then needs no element, no timing and no guesswork.
 */

type GetUserMedia = (constraints?: MediaStreamConstraints) => Promise<MediaStream>;

/** Live streams this page has opened. Ended ones are pruned as they go. */
const open = new Set<MediaStream>();
let patched = false;

function isWeb(): boolean {
  return typeof navigator !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Starts recording camera streams. Safe to call repeatedly; it patches once.
 *
 * Returns whether the wrap is in place, so a caller can tell "the browser has
 * no camera API" from "we are watching".
 */
export function watchWebCameraStreams(): boolean {
  if (!isWeb()) return false;
  if (patched) return true;

  const media = navigator.mediaDevices;
  if (!media?.getUserMedia) return false;

  const original = media.getUserMedia.bind(media) as GetUserMedia;
  media.getUserMedia = async function wrapped(constraints?: MediaStreamConstraints) {
    const stream = await original(constraints);
    // Only streams carrying video; a microphone-only stream is not ours to
    // stop, and Sahayak's speech recognition opens one.
    if (stream.getVideoTracks().length > 0) {
      open.add(stream);
      // Drop it once the page itself has finished with it, so the set does
      // not grow across a long session of opening and closing the scanner.
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => open.delete(stream), { once: true });
      }
    }
    return stream;
  } as typeof media.getUserMedia;

  patched = true;
  return true;
}

/**
 * Stops every camera stream this page opened.
 *
 * Also clears the `srcObject` of any element still pointing at one, so a
 * preview cannot be resumed from a stream whose tracks are now dead.
 */
export function stopWebCameraStreams(): void {
  if (!isWeb()) return;

  for (const stream of open) {
    for (const track of stream.getTracks()) track.stop();
  }
  open.clear();

  for (const video of Array.from(document.querySelectorAll('video'))) {
    const element = video as HTMLVideoElement;
    const stream = element.srcObject as MediaStream | null;
    // Only a live camera stream, never a post playing from a URL.
    if (stream && typeof stream.getTracks === 'function') {
      for (const track of stream.getTracks()) track.stop();
      element.srcObject = null;
    }
  }
}

/** How many camera streams are open. Exposed for tests. */
export function openStreamCount(): number {
  return open.size;
}

/** Test seam: forget the patch and anything recorded. */
export function resetWebCameraWatch(): void {
  open.clear();
  patched = false;
}
