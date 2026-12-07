/**
 * This module exists for the browser, so it is tested in one. The rest of the
 * suite runs under jest-expo's native environment, which has no document.
 *
 * @jest-environment jsdom
 */
import {
  openStreamCount, resetWebCameraWatch, stopWebCameraStreams, watchWebCameraStreams,
} from '../webCamera';

/** A MediaStream with just enough surface for the module under test. */
function fakeStream({ video = 1, audio = 0 } = {}) {
  const make = (kind: string) => {
    const listeners: Record<string, (() => void)[]> = {};
    return {
      kind,
      stopped: false,
      stop() {
        this.stopped = true;
        (listeners.ended ?? []).forEach((fn) => fn());
      },
      addEventListener: (name: string, fn: () => void) => {
        (listeners[name] ??= []).push(fn);
      },
    };
  };
  const tracks = [
    ...Array.from({ length: video }, () => make('video')),
    ...Array.from({ length: audio }, () => make('audio')),
  ];
  return {
    tracks,
    getTracks: () => tracks,
    getVideoTracks: () => tracks.filter((t) => t.kind === 'video'),
  } as unknown as MediaStream & { tracks: { kind: string; stopped: boolean; stop(): void }[] };
}

describe('watching the browser camera', () => {
  let granted: MediaStream;

  beforeEach(() => {
    resetWebCameraWatch();
    document.body.innerHTML = '';
    granted = fakeStream();
    (navigator as unknown as { mediaDevices: unknown }).mediaDevices = {
      getUserMedia: jest.fn(async () => granted),
    };
  });

  it('records a stream the page opens', async () => {
    expect(watchWebCameraStreams()).toBe(true);
    await navigator.mediaDevices.getUserMedia({ video: true });
    expect(openStreamCount()).toBe(1);
  });

  it('patches once however many times it is called', async () => {
    watchWebCameraStreams();
    const afterFirst = navigator.mediaDevices.getUserMedia;
    watchWebCameraStreams();
    expect(navigator.mediaDevices.getUserMedia).toBe(afterFirst);
  });

  it('still returns the stream to the caller', async () => {
    watchWebCameraStreams();
    const got = await navigator.mediaDevices.getUserMedia({ video: true });
    expect(got).toBe(granted);
  });

  it('stops every track it recorded', async () => {
    watchWebCameraStreams();
    const stream = (await navigator.mediaDevices.getUserMedia({ video: true })) as ReturnType<typeof fakeStream>;
    stopWebCameraStreams();
    expect(stream.tracks.every((t) => t.stopped)).toBe(true);
    expect(openStreamCount()).toBe(0);
  });

  it('ignores a microphone-only stream, which is not the camera', async () => {
    granted = fakeStream({ video: 0, audio: 1 });
    watchWebCameraStreams();
    await navigator.mediaDevices.getUserMedia({ audio: true });
    // Sahayak's speech recognition opens one of these and must keep it.
    expect(openStreamCount()).toBe(0);
  });

  it('forgets a stream the page ended itself', async () => {
    watchWebCameraStreams();
    const stream = (await navigator.mediaDevices.getUserMedia({ video: true })) as ReturnType<typeof fakeStream>;
    expect(openStreamCount()).toBe(1);
    stream.tracks[0].stop();
    expect(openStreamCount()).toBe(0);
  });

  it('stops a stream whose element has already left the document', async () => {
    watchWebCameraStreams();
    const stream = (await navigator.mediaDevices.getUserMedia({ video: true })) as ReturnType<typeof fakeStream>;
    // What React does on the commit that unmounts the preview: the element is
    // gone before any effect runs, which is what defeated looking it up.
    document.body.innerHTML = '';
    stopWebCameraStreams();
    expect(stream.tracks.every((t) => t.stopped)).toBe(true);
  });

  it('leaves a video playing from a URL alone', async () => {
    watchWebCameraStreams();
    // A community post, which shares the document with the scanner on web.
    const post = document.createElement('video');
    post.src = 'https://example.com/clip.mp4';
    document.body.appendChild(post);

    stopWebCameraStreams();
    // Untouched: it plays from a URL, so there is no stream of ours on it.
    expect(post.src).toBe('https://example.com/clip.mp4');
    expect(post.srcObject).toBeFalsy();
  });

  it('does nothing and says so where there is no camera API', () => {
    (navigator as unknown as { mediaDevices: unknown }).mediaDevices = undefined;
    expect(watchWebCameraStreams()).toBe(false);
    expect(() => stopWebCameraStreams()).not.toThrow();
  });
});
