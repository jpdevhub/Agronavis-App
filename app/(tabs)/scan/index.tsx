/** Camera capture. The photo is identified on the result screen. */
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, StatusBar,
  AppState, Platform, ScrollView, useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CameraView, CameraType, useCameraPermissions, FlashMode } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { holdCapture } from '@/features/scan';
import { Loader } from '@/components/ui';

/**
 * The crop picker floats over the preview, and the aiming frame is placed as a
 * percentage of the area below it. Both need the same numbers: the frame's
 * inset used to be taken from the top of the camera, which on a normal phone
 * put its top corners at around 125pt — straight through a bar occupying 96 to
 * 136. The brackets were drawn across the chips.
 */
const CROP_BAR_TOP    = 96;
const CROP_BAR_HEIGHT = 40;

const CORNER_SIZE  = 44;
const CORNER_THICK = 4;
const CORNER_COLOR = Colors.primaryContainer;

export default function ScanScreen() {
  const tabBarHeight = useTabBarHeight();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const router  = useRouter();
  const cameraRef = useRef<CameraView>(null);
  /**
   * The browser's camera stream, held while the element showing it is alive.
   *
   * On web the only handle on the hardware is the MediaStream hanging off the
   * <video> element, and unmounting the view does not stop its tracks. Looking
   * the element up at teardown is too late: React removes it from the document
   * in the commit, and passive effects run after that, so the query comes back
   * empty and the tracks are left running with the indicator lit. Remembering
   * the stream while it is still attached is what makes it stoppable later.
   */
  const webStream = useRef<MediaStream | null>(null);

  // A share of the height works in portrait, where there is plenty of it.
  // Landscape has barely 400dp to divide, and giving a quarter of that to
  // the tips leaves a viewfinder too squat to aim a leaf into — so there it
  // keeps a fixed strip showing instead of a share.
  const cameraHeight =
    windowWidth > windowHeight ? windowHeight - Spacing.xxxl * 2 : windowHeight * 0.74;

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing]   = useState<CameraType>('back');
  const [flash,  setFlash]    = useState<FlashMode>('off');
  const [crop,   setCrop]     = useState<string | null>(null);
  const [busy,   setBusy]     = useState(false);
  /**
   * Gates whether CameraView is mounted at all. Unmounting is what actually
   * releases the hardware — there is no pause — so the camera must be torn
   * down when the screen is left and when the app goes to the background, not
   * only when the tab changes.
   */
  const [cropBarHeight, setCropBarHeight] = useState(CROP_BAR_HEIGHT);
  const [isFocused, setIsFocused] = useState(false);
  const [isForeground, setIsForeground] = useState(true);

  /**
   * Stop the browser's camera.
   *
   * The remembered stream is what does the work — it outlives the <video>
   * being removed from the document. The sweep after it catches a stream that
   * appeared without the poll above seeing it, and clears the element so a
   * stale srcObject cannot be resumed. No-op off the web, where there is no
   * document to query and the native release is `pausePreview`.
   */
  const stopWebCamera = useCallback(() => {
    if (Platform.OS !== 'web') return;
    webStream.current?.getTracks().forEach((track) => track.stop());
    webStream.current = null;
    for (const video of Array.from(document.querySelectorAll('video'))) {
      const stream = (video as HTMLVideoElement).srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
      (video as HTMLVideoElement).srcObject = null;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      cameraRef.current?.resumePreview();

      return () => {
        setIsFocused(false);
        /*
         * Release the hardware here, not by waiting for the unmount.
         *
         * Dropping `<CameraView>` from the tree does release it — Android's
         * `OnViewDestroys` unbinds the provider — but only once React has
         * rendered the screen again, and this is a tab in a nested navigator
         * that has just been detached. Leaving the release to depend on that
         * render is why the preview stayed bound, with the indicator lit, all
         * the way to the dashboard.
         *
         * `pausePreview` is `cameraProvider.unbindAll()` on Android and the
         * session stopped on iOS. It runs on blur, synchronously, needing no
         * render at all. The conditional mount below stays as the backstop.
         */
        cameraRef.current?.pausePreview();
        // Before the re-render takes the <video> away, not after.
        stopWebCamera();
      };
    }, [stopWebCamera]),
  );

  // Leaving the app entirely has to release it too. Without this the indicator
  // light stays on behind a locked screen, which is alarming and fair enough.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const active = next === 'active';
      setIsForeground(active);
      // Same reasoning as the blur above: say so rather than wait to be
      // re-rendered. A camera left bound behind a locked screen keeps the
      // indicator lit, which is alarming and fair enough.
      if (!active) {
        cameraRef.current?.pausePreview();
        stopWebCamera();
      }
    });
    return () => sub.remove();
  }, [stopWebCamera]);

  const cameraLive = isFocused && isForeground;

  // Grab the stream as soon as the preview has one, so there is something to
  // stop later. Polling because the element appears when expo-camera is ready,
  // with nothing to subscribe to; it stops at the first hit.
  useEffect(() => {
    if (Platform.OS !== 'web' || !cameraLive) return;
    const timer = setInterval(() => {
      const video = document.querySelector('video') as HTMLVideoElement | null;
      const stream = video?.srcObject as MediaStream | null;
      if (stream) {
        webStream.current = stream;
        clearInterval(timer);
      }
    }, 150);
    return () => clearInterval(timer);
  }, [cameraLive]);

  // The backstop, for a teardown no blur ran through.
  useEffect(() => {
    if (!cameraLive) stopWebCamera();
  }, [cameraLive, stopWebCamera]);

  // Request permission on mount if not yet decided. `requestPermission` is in
  // the deps because expo-modules-core memoises it on a stable native method,
  // so listing it does not make this run again.
  useFocusEffect(
    useCallback(() => {
      if (permission && !permission.granted && permission.canAskAgain) {
        requestPermission();
      }
    }, [permission, requestPermission])
  );

  // ── Capture ──
  async function handleCapture() {
    if (busy || !cameraRef.current) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.75 });
      if (photo?.uri) {
        router.push({ pathname: '/(tabs)/scan/result', params: { capture: holdCapture(photo.uri) } } as any);
      }
    } catch (e) {
      console.warn('Capture error:', e);
    } finally {
      setBusy(false);
    }
  }

  // ── Gallery ──
  async function handleGallery() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled && result.assets[0]) {
      router.push({
        pathname: '/(tabs)/scan/result',
        params: { capture: holdCapture(result.assets[0].uri) },
      } as any);
    }
  }

  // ── Permission not decided yet ──
  if (!permission) {
    return (
      <View style={styles.centered}>
        <Loader size={48} />
      </View>
    );
  }

  // ── Permission denied ──
  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <MaterialIcons name="no-photography" size={56} color={Colors.outline} />
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permSub}>Agronavis needs your camera to scan plant diseases.</Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.galleryFallback} onPress={handleGallery}>
          <MaterialIcons name="photo-library" size={20} color={Colors.primary} />
          <Text style={styles.galleryFallbackText}>Choose from Gallery instead</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Camera ready ──
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent />

      {/*
        The whole screen scrolls, not only the tips beneath it.
        Constraining the tips alone squashed them against the bar while the
        camera kept the rest, so neither part had room. The preview takes a
        fixed share of the height and everything below it scrolls past the
        tab bar and the Sahayak pill.
      */}
      <ScrollView
        style={styles.fill}
        // Grows to the full height so the tips panel can fill whatever the
        // camera leaves. Without it the panel ended at its content and the
        // screen's near-black background showed through underneath.
        contentContainerStyle={[Layout.content, styles.scrollBody]}
        showsVerticalScrollIndicator={false}
      >

      {/* ── Live camera (only mounted while tab is active) ── */}
      {/* The viewfinder gets most of the screen — it is what this page is
          for — and the tips sit below it, reached by scrolling rather than by
          squeezing both into one viewport. */}
      <View style={[styles.cameraWrap, { height: cameraHeight }]}>
        {cameraLive && (
          /*
           * `active` as well as the conditional mount, because the two cover
           * different platforms. Unmounting is what releases the camera on
           * Android (`OnViewDestroys` → `cleanupCamera` → `unbindAll`); on iOS
           * the view can outlive the unmount, and `active` is the prop
           * expo-camera provides to stop the session without waiting for it.
           *
           * Keep the prop list short and stable. expo-camera's Android module
           * queues `createCamera()` on a module-scoped coroutine for every
           * prop update, while cleanup runs on view destroy — so a prop change
           * still in flight when the view goes away can rebind the camera
           * after the unbind, leaving it on with nothing left to release it.
           * Fewer prop changes, smaller window.
           */
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            flash={flash}
            active={cameraLive}
          />
        )}

        <View style={styles.camTopBar}>
          <TouchableOpacity
            style={styles.camIconBtn}
            onPress={() => router.back()}
            accessibilityLabel="Back"
          >
            <MaterialIcons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.camLogo}>Scan a leaf</Text>
          <TouchableOpacity
            style={styles.camIconBtn}
            onPress={() => setFlash(f => f === 'off' ? 'on' : 'off')}
            accessibilityLabel={flash === 'on' ? 'Turn the flash off' : 'Turn the flash on'}
          >
            <MaterialIcons name={flash === 'on' ? 'flash-on' : 'flash-off'} size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/*
          Which crop is in front of the lens.
          The model reads 86 conditions across 19 crops, and narrowing it to
          the crop the farmer is actually standing in front of is the cheapest
          accuracy there is — early blight on potato and on tomato are
          different answers to the same photograph.
        */}
        <View
          style={styles.cropBar}
          onLayout={(e) => setCropBarHeight(e.nativeEvent.layout.height)}
        >
          <View style={styles.cropRow}>
            {CROPS.map((name) => {
              const on = name === crop;
              return (
                <TouchableOpacity
                  key={name}
                  onPress={() => setCrop(on ? null : name)}
                  style={[styles.cropChip, on ? styles.cropChipOn : styles.cropChipOff]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  {on ? <MaterialIcons name="check" size={18} color="#00513A" /> : null}
                  <Text style={[styles.cropText, on && styles.cropTextOn]}>{name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.frameWrap, { top: CROP_BAR_TOP + cropBarHeight + 12 }]}>
          <View style={styles.cornerTL} />
          <View style={styles.cornerTR} />
          <View style={styles.cornerBL} />
          <View style={styles.cornerBR} />
        </View>

        <View style={styles.hintWrap}>
          <Text style={styles.hintText}>Fill the frame with one affected leaf</Text>
        </View>

        {/* Said on the camera screen rather than in a tip below it: the
            question "will this work out here" is asked before the shutter. */}
        <View style={styles.offlineWrap}>
          <MaterialIcons name="phone-android" size={16} color="rgba(255,255,255,0.82)" />
          <Text style={styles.offlineText}>Works offline · Answer in about a second</Text>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={() => setFacing(f => f === 'back' ? 'front' : 'back')}
          >
            <MaterialIcons name="flip-camera-android" size={24} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.captureBtn} onPress={handleCapture} activeOpacity={0.85} disabled={busy}>
            <View style={styles.captureBtnInner}>
              {busy && <Loader size={28} />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.controlBtn} onPress={handleGallery}>
            <MaterialIcons name="photo-library" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Bottom tips ── */}
      {/*
        The tips sit in a strip of their own, and the camera keeps the rest.
        Padding this section to clear the tab bar made it tall enough to eat
        the preview, which is the part of this screen that matters — so the
        clearance moved inside, onto a scroll view. The strip stays the height
        it always was and its content scrolls out from under the bar.
      */}
      {/* The clearance lives on this panel rather than on the scroll view.
          Outside it, the padded strip showed the screen's near-black
          background as a band between the tips and the tab bar. */}
      <View style={[styles.bottomSection, { paddingBottom: tabBarHeight + Spacing.md }]}>
        <Text style={styles.tipsHeader}>Scanning Tips</Text>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            gap: 10,
            paddingBottom: Spacing.md,
          }}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {TIPS.map(tip => (
              <View key={tip.label} style={styles.tipCard}>
                <MaterialIcons name={tip.icon as any} size={22} color={Colors.primary} />
                <Text style={styles.tipText}>{tip.label}</Text>
              </View>
            ))}
          </ScrollView>
        </ScrollView>
      </View>
      </ScrollView>
    </View>
  );
}

/**
 * The crops the scanner is asked about most, in the order a farmer here would
 * expect. Not the whole catalogue: a bar of nineteen is a list to read, and
 * the point of this one is a single tap before the shutter.
 */
const CROPS = ['Potato', 'Wheat', 'Rice', 'Mustard', 'Tomato'] as const;

const TIPS = [
  { icon: 'wb-sunny',     label: 'Avoid Midday Shadows' },
  { icon: 'straighten',   label: 'Keep 15 cm Distance' },
  { icon: 'center-focus-strong', label: 'Focus on 1 Leaf' },
  { icon: 'brightness-7', label: 'Good Lighting Helps' },
];

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: '#0d0d0d' },
  centered:    { flex: 1, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  permTitle:   { fontSize: 20, fontWeight: '800', color: Colors.onSurface, textAlign: 'center' },
  permSub:     { fontSize: 14, color: Colors.onSurfaceVariant, textAlign: 'center', lineHeight: 21 },
  permBtn: {
    backgroundColor: Colors.primary, borderRadius: Radii.xxl,
    paddingHorizontal: 28, paddingVertical: 14, marginTop: 8,
  },
  permBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  galleryFallback: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  galleryFallbackText: { fontSize: 14, fontWeight: '600', color: Colors.primary },

  // Height comes from the component, not from here: reading the window at
  // module scope is evaluated once before anything renders and never again,
  // so it misses a rotation entirely.
  cameraWrap:  { position: 'relative', overflow: 'hidden' },
  fill:        { flex: 1 },

  camTopBar: {
    position: 'absolute', top: Platform.OS === 'ios' ? 56 : 44, left: 20, right: 20, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  camLogo: {
    flex: 1, paddingLeft: 8,
    fontSize: 22, lineHeight: 28, fontWeight: '700', color: '#fff',
  },

  // Crop picker
  cropBar: { position: 'absolute', left: 0, right: 0, top: CROP_BAR_TOP },
  cropRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, paddingHorizontal: 16 },
  cropChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: CROP_BAR_HEIGHT, borderRadius: 12, paddingHorizontal: 14,
    // A margin rather than the row's `gap`, so the spacing cannot depend on
    // flex-gap support, and rigid so a full row never compresses to fit.
    marginRight: 8, flexGrow: 0, flexShrink: 0,
  },
  cropChipOn: { backgroundColor: '#8CF3C0', paddingLeft: 10 },
  cropChipOff: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  cropText: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#fff' },
  cropTextOn: { color: '#00513A', fontWeight: '700' },

  offlineWrap: {
    position: 'absolute', left: 0, right: 0, bottom: 98,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  offlineText: { fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.82)' },
  camIconBtn:{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },

  frameWrap: {
    position: 'absolute',
    // `top` is set inline from the measured crop bar. The bottom clears the
    // hint and the shutter, which the corners were being drawn behind.
    left: 0, right: 0, bottom: '30%',
    alignItems: 'center', justifyContent: 'center',
  },
  cornerTL:  { position: 'absolute', top: 0, left: '15%', width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: CORNER_THICK, borderLeftWidth: CORNER_THICK, borderColor: CORNER_COLOR, borderRadius: 6 },
  cornerTR:  { position: 'absolute', top: 0, right: '15%', width: CORNER_SIZE, height: CORNER_SIZE, borderTopWidth: CORNER_THICK, borderRightWidth: CORNER_THICK, borderColor: CORNER_COLOR, borderRadius: 6 },
  cornerBL:  { position: 'absolute', bottom: 0, left: '15%', width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: CORNER_THICK, borderLeftWidth: CORNER_THICK, borderColor: CORNER_COLOR, borderRadius: 6 },
  cornerBR:  { position: 'absolute', bottom: 0, right: '15%', width: CORNER_SIZE, height: CORNER_SIZE, borderBottomWidth: CORNER_THICK, borderRightWidth: CORNER_THICK, borderColor: CORNER_COLOR, borderRadius: 6 },

  hintWrap:  { position: 'absolute', bottom: '22%', left: 0, right: 0, alignItems: 'center' },
  hintText: {
    backgroundColor: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.88)',
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: Radii.full,
    fontSize: 13, fontWeight: '500', overflow: 'hidden',
  },

  controls: {
    position: 'absolute', bottom: 24, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
  },
  controlBtn: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
  },
  captureBtn: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#fff', padding: 5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 10,
  },
  captureBtnInner: { flex: 1, borderRadius: 35, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },

  // Back to the height it was before the clearance went on the container.
  // The camera gets everything above it, which is the point of the screen.
  scrollBody:  { flexGrow: 1 },
  bottomSection:  {
    flexGrow: 1,
    backgroundColor: Colors.surface, paddingHorizontal: 20, paddingTop: 16,
    gap: 12,
  },
  tipsHeader:     { fontSize: 15, fontWeight: '800', color: Colors.onSurface },
  tipCard: {
    backgroundColor: Colors.surfaceContainerLow, borderRadius: Radii.xl,
    paddingHorizontal: 16, paddingVertical: 14, gap: 8, alignItems: 'center', width: 130,
  },
  tipText: { fontSize: 12, fontWeight: '700', color: Colors.onSurface, textAlign: 'center' },
});
