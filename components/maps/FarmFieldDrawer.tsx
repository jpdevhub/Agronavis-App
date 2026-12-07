/**
 * Satellite map for tracing a 4-point field boundary. Shared by onboarding
 * step 2 and Farm › Add Field; `mode` only changes the copy and the skip link.
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Platform, KeyboardAvoidingView, Animated, PanResponder, ScrollView, Keyboard,
} from 'react-native';
import { Camera, MapView, MarkerView, ShapeSource, FillLayer, LineLayer, UserLocation } from '@rnmapbox/maps';
// Side-effect import: the access token must be set before any MapView mounts.
import '@/features/maps/init';
import * as Location from 'expo-location';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_FIELD_ACRES } from '@/constants/field';
import { describeArea } from '@/features/maps/area';
import { searchPlaces, type Place } from '@/features/maps/geocode';
import { Colors, Radii, Spacing, Type } from '@/constants/theme';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useCreateField } from '@/hooks/useFarmFields';
import { Loader } from '@/components/ui';

/**
 * Mapbox needs its public token before any map mounts. It is the pk.* one,
 * safe to ship — the sk.* download token is a build-time secret and never
 * reaches the app. Satellite imagery is on Mapbox's free tier, which is why
 * this is not Google Maps: that one watermarks every tile "for development
 * purposes only" until a billing account is attached to the Cloud project.
 */
/** Satellite with place labels is what you want for finding your own field. */
const SATELLITE_STYLE = 'mapbox://styles/mapbox/satellite-streets-v12';
const STREET_STYLE = 'mapbox://styles/mapbox/streets-v12';

/** Mapbox speaks zoom levels; the old map spoke degree spans. */
/**
 * Close enough to see a smallholding.
 *
 * Was 17, which is roughly 1.2 m per pixel at these latitudes. A Bengal katha
 * is 720 square feet — about 8 m on a side — so it arrived on screen as a
 * seven-pixel square and no amount of care would let a farmer tap its corners.
 * At 19 the same plot is about thirty pixels across. Most Indian holdings are
 * under a hectare, so this is the normal case rather than the awkward one.
 */
const ZOOM_FIELD = 19;

/**
 * Mapbox serves satellite tiles to 22 and will overzoom past the imagery's own
 * resolution. Blurry, but a farmer can place a corner far more precisely on an
 * upscaled tile than on a sharp one they cannot see.
 */
const ZOOM_MAX = 22;
const ZOOM_COUNTRY = 4;
/**
 * Where a search lands: the village, not the plot. Close enough to recognise
 * the ground, wide enough to find the field within it — dropping straight to
 * ZOOM_FIELD leaves a farmer staring at four roofs with no idea which way to
 * look.
 */
const ZOOM_SEARCH = 15;
/** Field height plus the gap above and below it. */
const SEARCH_BAR_SPACE = 56;

type LatLng = { latitude: number; longitude: number };

export type FarmFieldDrawerMode = 'onboarding' | 'add-field';

export interface FarmFieldDrawerProps {
  mode: FarmFieldDrawerMode;
  onComplete: () => void;
  onBack: () => void;
  onSkip?: () => void;
}

/** Haversine-corrected Shoelace formula: lat/lon polygon → acres */
function computeAcres(coords: LatLng[]): number {
  if (coords.length < 3) return 0;
  const avgLat = coords.reduce((s, p) => s + p.latitude, 0) / coords.length;
  const mPerLat = 111_320;
  const mPerLon = 111_320 * Math.cos(avgLat * (Math.PI / 180));
  const pts     = coords.map(p => ({ x: p.longitude * mPerLon, y: p.latitude * mPerLat }));
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return parseFloat((Math.abs(area) / 2 / 4046.86).toFixed(2));
}

/**
 * How much of the screen the keyboard is covering.
 *
 * Under edge-to-edge the window does not resize when the keyboard opens, so
 * `KeyboardAvoidingView` has nothing to shrink and the bottom of the sheet —
 * the Continue button — sits underneath the keys with no way to reach it.
 * Padding the sheet by this much puts it back within reach.
 */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (event) => setInset(event.endCoordinates?.height ?? 0),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setInset(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}

export default function FarmFieldDrawer({
  mode, onComplete, onBack, onSkip,
}: FarmFieldDrawerProps) {
  const keyboardInset = useKeyboardInset();
  const createField   = useCreateField();
  const { setLocation } = useOnboardingStore();
  const cameraRef     = useRef<Camera>(null);
  const insets        = useSafeAreaInsets();
  const tabBarHeight  = useTabBarHeight();

  // The sheet's height changes when it switches from "tap 4 corners" to the
  // naming form, so measure it and stack the map controls on top.
  const [sheetHeight, setSheetHeight] = useState(0);
  // The pan handlers are created once and would close over a stale height.
  const sheetHeightRef = useRef(0);

  /**
   * How far the sheet can be dragged out of the way.
   *
   * Tracing a boundary means tapping corners that the sheet may be sitting on
   * top of — the handle looked draggable and was not, so the only way to
   * reach a corner underneath was to give up. It now slides, leaving a strip
   * tall enough to grab it back by.
   */
  const PEEK = 64;
  const slide = useRef(new Animated.Value(0)).current;
  const slideTo = useRef(0);
  const [collapsed, setCollapsed] = useState(false);

  const settle = (toValue: number) => {
    slideTo.current = toValue;
    setCollapsed(toValue > 0);
    Animated.spring(slide, {
      toValue,
      useNativeDriver: Platform.OS !== 'web',
      bounciness: 0,
      speed: 14,
    }).start();
  };

  /**
   * The grab strip owns its gestures outright, tap included.
   *
   * It used to wrap a TouchableOpacity for the tap and rely on
   * `onMoveShouldSetPanResponder` for the drag, which never fired: once a
   * child takes the responder on press-down, a parent can only take it back
   * through the capture phase. The handle could be tapped and not dragged,
   * which is the one thing a handle is for. Both gestures are decided here
   * instead — a short press is a tap, anything further is a drag.
   */
  const settleRef = useRef(settle);
  settleRef.current = settle;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Once the drag is ours the map and the scroll view underneath may not
      // take it back mid-gesture.
      onPanResponderTerminationRequest: () => false,

      onPanResponderMove: (_e, g) => {
        const limit = Math.max(0, sheetHeightRef.current - PEEK);
        slide.setValue(Math.min(limit, Math.max(0, slideTo.current + g.dy)));
      },

      onPanResponderRelease: (_e, g) => {
        const limit = Math.max(0, sheetHeightRef.current - PEEK);

        // Barely moved: treat it as a tap and toggle, so the handle works for
        // anyone who does not think to drag it.
        if (Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6) {
          settleRef.current(slideTo.current > 0 ? 0 : limit);
          return;
        }

        const landed = Math.min(limit, Math.max(0, slideTo.current + g.dy));
        // A flick decides on its own; otherwise go wherever it is nearer to.
        const open = g.vy < -0.5 ? true : g.vy > 0.5 ? false : landed < limit / 2;
        settleRef.current(open ? 0 : limit);
      },

      // A gesture cut short by a phone call should not leave it mid-slide.
      onPanResponderTerminate: () => {
        settleRef.current(slideTo.current);
      },
    }),
  ).current;

  const [saveError, setSaveError] = useState<string | null>(null);

  const [region, setRegion]   = useState({ latitude: 20.5937, longitude: 78.9629, latitudeDelta: 15, longitudeDelta: 15 });
  const [pins, setPins]       = useState<LatLng[]>([]);
  const [locating, setLocating] = useState(false);
  // mapReady: false until we have real GPS — prevents the map rendering at the
  // hardcoded India centre and then jarring-jumping to the user's location.
  const [mapReady, setMapReady] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [locName, setLocName] = useState('');
  // The state alone, so the area can be shown in the unit used there — katha
  // in Bengal, guntha across the Deccan. "0.02 acres" means nothing to anyone.
  const [locState, setLocState] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [locationError, setLocationError] = useState<string | null>(null);
  // Map type toggle — satellite+labels (hybrid) is best for farm drawing
  const [mapViewType, setMapViewType] = useState<'hybrid' | 'roadmap'>('hybrid');

  // Once, on mount. `flyToLocation` is redeclared every render, so listing it
  // as a dependency would ask for the user's location and re-animate the
  // camera on every render instead.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { flyToLocation(); }, []);

  // ── Helpers ──

  async function flyToLocation() {
    setLocating(true);
    setLocationError(null);
    try {
      // On web, expo-location hangs — use the browser's native geolocation API instead.
      // IMPORTANT: This library ignores the `region` prop on web after mount.
      // Must use mapRef.current?.animateCamera() to pan the map.
      if (Platform.OS === 'web') {
        // Show India-level view immediately (initialRegion is set once at mount)
        setMapReady(true);

        if (!navigator.geolocation) {
          setLocationError('Geolocation is not supported by your browser.');
          setLocating(false);
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            setRegion({ latitude, longitude, latitudeDelta: 0.003, longitudeDelta: 0.003 });
            // animateCamera uses map.moveCamera() — works without LatLngBounds
            cameraRef.current?.setCamera({
              centerCoordinate: [longitude, latitude],
              zoomLevel: ZOOM_FIELD,
              animationDuration: 400,
            });
            setLocating(false);
          },
          (err) => {
            setLocationError('Could not get your location. Tap the locate button to retry.');
            setLocating(false);
            console.warn('Web geolocation error:', err.message);
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 }
        );
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        // Show map at India centre so it's not blank forever
        setRegion({ latitude: 20.5937, longitude: 78.9629, latitudeDelta: 8, longitudeDelta: 8 });
        setMapReady(true);
        setLocationError('Location permission denied. Grant access, then tap the locate button.');
        return;
      }

      // Fast path: last-known position → show map immediately at real location
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        const r = { latitude: last.coords.latitude, longitude: last.coords.longitude, latitudeDelta: 0.003, longitudeDelta: 0.003 };
        setRegion(r);
        setMapReady(true);           // ← map mounts only once we have real coords
        cameraRef.current?.setCamera({
          centerCoordinate: [last.coords.longitude, last.coords.latitude],
          zoomLevel: ZOOM_FIELD,
          animationDuration: 400,
        });
      }

      // Precise path: 10-second timeout so it never hangs on Android
      const gpsPromise = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const timeout    = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
      const result     = await Promise.race([gpsPromise, timeout]);

      if (!result) {
        // Timed out — if last-known already set mapReady we're fine; else show fallback
        if (!mapReady) {
          setRegion({ latitude: 20.5937, longitude: 78.9629, latitudeDelta: 8, longitudeDelta: 8 });
          setMapReady(true);
        }
        return;
      }

      const { coords } = result;
      const r = { latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.003, longitudeDelta: 0.003 };
      setRegion(r);
      if (!mapReady) setMapReady(true);
      cameraRef.current?.setCamera({
        centerCoordinate: [coords.longitude, coords.latitude],
        zoomLevel: ZOOM_FIELD,
        animationDuration: 600,
      });

      // Reverse geocode for label
      const geo = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
      if (geo[0]) {
        const s = geo[0].region ?? '';
        const d = geo[0].subregion ?? geo[0].city ?? '';
        setLocName([d, s].filter(Boolean).join(', '));
        setLocState(s);
        if (mode === 'onboarding') setLocation(s, d);
      }
    } catch (err: any) {
      // Show map at fallback rather than hanging on a black screen
      setRegion({ latitude: 20.5937, longitude: 78.9629, latitudeDelta: 8, longitudeDelta: 8 });
      setMapReady(true);
      setLocationError('Could not get your location. Tap the locate button to retry.');
      console.warn('FarmFieldDrawer location error:', err?.message);
    } finally {
      setLocating(false);
    }
  }

  // Mapbox reports a tap as a GeoJSON point, which is [longitude, latitude] —
  // the opposite order to the { latitude, longitude } the rest of this screen
  // and the API use. Converted once, here, so nothing downstream has to think
  // about it.
  function handleMapPress(feature: { geometry?: { coordinates?: number[] } }) {
    if (pins.length >= 4) return;
    const coords = feature?.geometry?.coordinates;
    if (!coords || coords.length < 2) return;
    setPins(prev => [...prev, { latitude: coords[1]!, longitude: coords[0]! }]);
  }

  function undoPin()  { setPins(p => p.slice(0, -1)); }
  function clearPins(){ setPins([]); setFieldName(''); }

  async function handleSave() {
    if (pins.length !== 4 || !fieldName.trim()) return;

    const acres = computeAcres(pins);
    if (acres > MAX_FIELD_ACRES) {
      setSaveError(
        `That boundary covers ~${Math.round(acres).toLocaleString('en-IN')} acres. ` +
          'Zoom in on your field and tap its four corners.',
      );
      return;
    }

    setSaveError(null);
    setSaving(true);
    try {
      const centerLat = pins.reduce((sum, p) => sum + p.latitude, 0) / pins.length;
      const centerLon = pins.reduce((sum, p) => sum + p.longitude, 0) / pins.length;
      // GeoJSON is [longitude, latitude], and the ring must close on itself.
      const ring: [number, number][] = pins.map((p) => [p.longitude, p.latitude]);
      ring.push(ring[0]);

      // Where the polygon sits, not where the phone is: a farmer can pan the
      // map to land they are not standing on, and the farm's state and district
      // drive the soil estimate. Best-effort — a failure here must not lose the
      // field that was just drawn.
      let place: { state?: string; district?: string } = {};
      try {
        const geo = await Location.reverseGeocodeAsync({
          latitude: centerLat,
          longitude: centerLon,
        });
        const region = geo[0]?.region ?? '';
        const sub = geo[0]?.subregion ?? geo[0]?.city ?? '';
        if (region) place = { state: region, ...(sub ? { district: sub } : {}) };
      } catch {
        /* keep whatever the farm already had */
      }

      // The API resolves or creates the parent farm and recomputes the area
      // from this geometry, so the client sends only what it measured.
      await createField.mutateAsync({
        name: fieldName.trim(),
        areaAcres: acres > 0 ? acres : 1,
        polygon: { type: 'Polygon', coordinates: [ring] },
        centerLatitude: Number(centerLat.toFixed(6)),
        centerLongitude: Number(centerLon.toFixed(6)),
        ...place,
      });

      onComplete();
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // ── Derived state ──

  /**
   * Searching for a place to map.
   *
   * GPS is right when the farmer is standing on the plot and useless when
   * they are not — and panning across the country at the zoom a boundary
   * needs is not something anyone will do.
   */
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) {
      setPlaces([]);
      setSearching(false);
      return;
    }

    // Debounced, and the previous request is abandoned rather than left to
    // land after a newer one and overwrite it with older results.
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      const found = await searchPlaces(text, controller.signal);
      if (!controller.signal.aborted) {
        setPlaces(found);
        setSearching(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const goToPlace = useCallback((place: Place) => {
    setQuery('');
    setPlaces([]);
    Keyboard.dismiss();
    cameraRef.current?.setCamera({
      centerCoordinate: [place.longitude, place.latitude],
      // The village, not the plot: close enough to recognise the ground,
      // wide enough to find the field within it.
      zoomLevel: ZOOM_SEARCH,
      animationDuration: 900,
    });
  }, []);

  const polygonReady    = pins.length === 4;
  const estimatedAcres  = computeAcres(pins);
  const isOnboarding    = mode === 'onboarding';

  // Show GPS-acquiring screen while waiting for real coordinates.
  // This prevents the map from mounting at the hardcoded India fallback centre
  // and then jarring-jumping — we wait for actual GPS before mounting MapView.
  if (!mapReady) {
    return (
      <View style={styles.gpsWait}>
        <Loader tone="onColor" size={48} />
        <Text style={styles.gpsText}>Finding you on the map</Text>
        <Text style={styles.gpsSubText}>Takes a moment the first time</Text>
      </View>
    );
  }

  /**
   * Room under the sheet for the bar or the home indicator — except when the
   * keyboard is up, which covers both. Keeping the full pad then left the
   * sheet capped at 45% of the screen with around 110px of it spent on empty
   * space below the fold, which clipped "Save & Continue" down to a green
   * sliver with white underneath it.
   */
  /**
   * Below the header, not under it.
   *
   * Mapbox's terms want the wordmark and the attribution notice visible on the
   * map. They were moved off the bottom-left corner because that is where a
   * farmer taps to place a vertex — but `top: 8` put them beneath the header,
   * which is absolutely positioned at the top of the screen with a dark
   * background. Present in the tree, invisible on the phone.
   *
   * The header is the top inset, 12 above and 12 below a 36pt button.
   */
  const mapChromeTop = insets.top + 68 + SEARCH_BAR_SPACE;

  const sheetPadBottom =
    keyboardInset > 0 ? Spacing.md : (tabBarHeight || insets.bottom) + 24;
  const aboveSheet = sheetHeight + 16;

  return (
    /* Android compensates for the keyboard below, by measuring it. Letting
       KeyboardAvoidingView shrink the container as well moved the sheet twice
       and left it stranded above the map. */
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

      {/* ── Find a place ── */}
      {/* Below the header and above everything else on the map, because the
          results list has to cover the map while it is open. */}
      <View style={[styles.searchLayer, { top: insets.top + 68 }]} pointerEvents="box-none">
        <View style={styles.searchBar}>
          <MaterialIcons name="search" size={20} color={Colors.onSurfaceVariant} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search a village or district"
            placeholderTextColor={Colors.onSurfaceVariant}
            autoCorrect={false}
            returnKeyType="search"
          />
          {searching ? <Loader size={18} /> : null}
          {query.length > 0 && !searching ? (
            <TouchableOpacity
              onPress={() => setQuery('')}
              accessibilityLabel="Clear the search"
              hitSlop={8}
            >
              <MaterialIcons name="close" size={18} color={Colors.onSurfaceVariant} />
            </TouchableOpacity>
          ) : null}
        </View>

        {places.length > 0 ? (
          <View style={styles.results}>
            {places.map((place) => (
              <TouchableOpacity
                key={`${place.longitude},${place.latitude}`}
                style={styles.result}
                onPress={() => goToPlace(place)}
              >
                <MaterialIcons name="place" size={18} color={Colors.primary} />
                <View style={styles.resultText}>
                  <Text style={styles.resultName} numberOfLines={1}>{place.name}</Text>
                  <Text style={styles.resultWhere} numberOfLines={1}>{place.label}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* Said once the search has actually run, never while it is still
            typing — "nothing found" under a half-typed word is a lie. */}
        {query.trim().length >= 3 && !searching && places.length === 0 ? (
          <View style={styles.results}>
            <Text style={styles.noResult}>No place by that name in India.</Text>
          </View>
        ) : null}
      </View>

      {/* ── Top header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={onBack} style={styles.headerIconBtn}>
          <MaterialIcons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Map Your Farm</Text>
          {isOnboarding && (
            <View style={styles.stepPill}>
              <Text style={styles.stepText}>Step 2 of 3</Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={styles.mapTypeBtn}
          onPress={() => setMapViewType(t => t === 'hybrid' ? 'roadmap' : 'hybrid')}
        >
          <MaterialIcons
            name={mapViewType === 'hybrid' ? 'map' : 'satellite'}
            size={18}
            color="#fff"
          />
          <Text style={styles.mapTypeText}>
            {mapViewType === 'hybrid' ? 'Map' : 'Satellite'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Map ── */}
      <MapView
        style={styles.map}
        styleURL={mapViewType === 'hybrid' ? SATELLITE_STYLE : STREET_STYLE}
        onPress={handleMapPress}
        // A scale bar is how someone judges whether the shape they have drawn
        // is the size of their plot. Essential when the plot is metres across.
        scaleBarEnabled
        scaleBarPosition={{ top: mapChromeTop + 30, left: 8 }}
        // Mapbox's terms require the wordmark and the attribution notice to be
        // visible on the map itself, not relegated to an about screen. They sat
        // bottom-left, over the corner someone taps to place a field vertex, so
        // they move to the top edge where nothing is drawn instead of off.
        logoEnabled
        logoPosition={{ top: mapChromeTop, left: 8 }}
        attributionEnabled
        attributionPosition={{ top: mapChromeTop, right: 8 }}
      >
        {/* Where the farmer is standing, which is the reference point for
            every corner they are about to tap. */}
        <UserLocation visible androidRenderMode="normal" showsUserHeadingIndicator />

        <Camera
          ref={cameraRef}
          // Let a farmer zoom past the imagery's own resolution. Blurry, but a
          // corner can be placed far more precisely on an upscaled tile than
          // on a sharp one too small to see.
          maxZoomLevel={ZOOM_MAX}
          defaultSettings={{
            centerCoordinate: [region.longitude, region.latitude],
            zoomLevel: region.latitudeDelta > 1 ? ZOOM_COUNTRY : ZOOM_FIELD,
          }}
        />

        {pins.map((pin, i) => (
          <MarkerView
            key={`pin-${i}`}
            id={`pin-${i}`}
            coordinate={[pin.longitude, pin.latitude]}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={styles.markerWrap}>
              <View style={styles.markerBubble}>
                <Text style={styles.markerNum}>{i + 1}</Text>
              </View>
              <View style={styles.markerTail} />
            </View>
          </MarkerView>
        ))}

        {/* A polygon is a shape source with a fill and an outline drawn over
            it. The ring has to close on itself, which the API expects too. */}
        {pins.length >= 3 && (
          <ShapeSource
            id="field"
            shape={{
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'Polygon',
                coordinates: [[...pins.map(p => [p.longitude, p.latitude]), [pins[0]!.longitude, pins[0]!.latitude]]],
              },
            }}
          >
            <FillLayer id="field-fill" style={{ fillColor: 'rgba(0,180,100,0.22)' }} />
            <LineLayer id="field-outline" style={{ lineColor: Colors.primary, lineWidth: 3 }} />
          </ShapeSource>
        )}
      </MapView>

      {/* ── Instruction banner ── */}
      {!polygonReady && (
        <View style={styles.banner}>
          <MaterialIcons name="touch-app" size={16} color="#fff" />
          <Text style={styles.bannerText}>
            Tap {4 - pins.length} more corner{4 - pins.length !== 1 ? 's' : ''} to outline your field
          </Text>
        </View>
      )}

      {locationError && (
        <View style={styles.locErrorBanner}>
          <MaterialIcons name="location-off" size={14} color="#92400e" />
          <Text style={styles.locErrorText}>{locationError}</Text>
        </View>
      )}

      {/* ── Pin dots + controls ── */}
      {/* Anchored to the sheet, so sliding it away gives these the room too
          instead of leaving them hovering over an empty strip. */}
      <Animated.View
        style={[
          styles.controls,
          { bottom: aboveSheet + keyboardInset, transform: [{ translateY: slide }] },
          keyboardInset > 0 && styles.hidden,
        ]}
        // Nothing to undo or clear while a name is being typed, and these are
        // anchored to the screen rather than to the lifted sheet, so with the
        // keyboard up they sat on top of it.
        pointerEvents={keyboardInset > 0 ? 'none' : 'auto'}
      >
        <View style={styles.pinRow}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={[styles.pinDot, i < pins.length && styles.pinDotFilled]}>
              <Text style={[styles.pinNum, i < pins.length && styles.pinNumFilled]}>{i + 1}</Text>
            </View>
          ))}
        </View>
        <View style={styles.ctrlRow}>
          <TouchableOpacity style={styles.ctrlBtn} onPress={undoPin} disabled={pins.length === 0}>
            <MaterialIcons name="undo" size={20} color={pins.length === 0 ? Colors.outline : Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.ctrlBtn} onPress={clearPins} disabled={pins.length === 0}>
            <MaterialIcons name="delete-outline" size={20} color={pins.length === 0 ? Colors.outline : '#ef4444'} />
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* ── My Location FAB ── */}
      <Animated.View
        style={[
          styles.locFab,
          { bottom: aboveSheet + 52 + keyboardInset, transform: [{ translateY: slide }] },
          keyboardInset > 0 && styles.hidden,
        ]}
        pointerEvents={keyboardInset > 0 ? 'none' : 'auto'}
      >
        <TouchableOpacity onPress={flyToLocation} style={styles.locFabTap}>
          {locating
            ? <Loader size={28} />
            : <MaterialIcons name="my-location" size={22} color={Colors.primary} />
          }
        </TouchableOpacity>
      </Animated.View>

      {/* ── Bottom sheet ── */}
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: sheetPadBottom, transform: [{ translateY: slide }] },
          // Sit the sheet on top of the keyboard rather than behind it, and
          // give it only the room that is left, so its scroll view can still
          // reach the button at the bottom.
          keyboardInset > 0 && { bottom: keyboardInset, maxHeight: '45%' },
        ]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          setSheetHeight(h);
          sheetHeightRef.current = h;
        }}
      >
        {/* The whole strip is the grab area, not just the bar: a 4 pt line is
            far below the 44 pt a thumb can reliably hit. */}
        <View
          {...pan.panHandlers}
          style={styles.grip}
          accessibilityRole="adjustable"
          accessibilityLabel={collapsed ? 'Panel collapsed' : 'Panel open'}
          accessibilityHint="Drag or tap to show more of the map"
        >
          <View style={styles.sheetHandle} />
        </View>

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
        {!polygonReady ? (
          <>
            <Text style={styles.sheetTitle}>Where is your field?</Text>
            {!!locName && (
              <View style={styles.locRow}>
                <MaterialIcons name="location-on" size={15} color={Colors.primary} />
                <Text style={styles.locText}>{locName}</Text>
              </View>
            )}
            <Text style={styles.sheetSub}>
              Tap 4 corners of your field on the satellite map to draw its boundary.
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.sheetTitle}>Name This Field</Text>
            <View style={styles.nameInput}>
              <MaterialIcons name="edit" size={18} color={Colors.outline} />
              <TextInput
                style={styles.nameText}
                placeholder="e.g. North Plot"
                placeholderTextColor={Colors.outline}
                value={fieldName}
                onChangeText={setFieldName}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.areaBadge}>
              <MaterialIcons name="straighten" size={14} color={Colors.primary} />
              <Text style={styles.areaText}>{describeArea(Number(estimatedAcres), locState)}</Text>
            </View>
            {saveError && <Text style={styles.saveError}>{saveError}</Text>}
            <TouchableOpacity onPress={handleSave} disabled={saving || !fieldName.trim()}>
              <View style={[styles.saveBtn, !fieldName.trim() && styles.saveBtnIdle]}>
                {saving
                  ? <Loader size={28} />
                  : <><MaterialIcons name="check" size={20} color="#fff" /><Text style={styles.saveBtnText}>Save & Continue</Text></>
                }
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={clearPins} style={styles.redrawBtn}>
              <Text style={styles.redrawText}>Redraw boundary</Text>
            </TouchableOpacity>
          </>
        )}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', width: '100%', height: '100%' },
  map:  { flex: 1, width: '100%', height: '100%' },

  // Find a place
  searchLayer: {
    position: 'absolute', left: 12, right: 12,
    // Above the header's 20 and the controls' 20: an open results list has to
    // cover the map, and the map is where the taps would otherwise land.
    zIndex: 30,
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    height: 48, paddingHorizontal: Spacing.lg,
    borderRadius: Radii.full, backgroundColor: Colors.surface,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18, shadowRadius: 6, elevation: 4,
  },
  searchInput: { flex: 1, ...Type.bodyLarge, color: Colors.onSurface, padding: 0 },
  results: {
    marginTop: Spacing.sm, borderRadius: Radii.lg, overflow: 'hidden',
    backgroundColor: Colors.surface,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18, shadowRadius: 6, elevation: 4,
  },
  result: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },
  resultText: { flex: 1, minWidth: 0 },
  resultName: { ...Type.bodyLarge, color: Colors.onSurface },
  resultWhere: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  noResult: {
    ...Type.bodyMedium, color: Colors.onSurfaceVariant,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
  },

  // Header
  header: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
    // Was half transparent, which let the sheet's text read through it.
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  headerIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center', gap: 4 },
  headerTitle:  { fontSize: 16, fontWeight: '800', color: '#fff' },
  stepPill: {
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: Radii.full,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  stepText:  { fontSize: 11, fontWeight: '700', color: '#fff' },
  skipBtn:   { paddingHorizontal: 8, paddingVertical: 6 },
  skipText:  { fontSize: 14, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  mapTypeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: Radii.full,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  mapTypeText: { fontSize: 12, fontWeight: '700', color: '#fff' },

  // Instruction banner
  banner: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 120 : 108,
    left: 16, right: 16, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: Radii.lg,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  bannerText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#fff' },

  // Controls
  controls: {
    position: 'absolute', left: 16, right: 70, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  pinRow:  { flexDirection: 'row', gap: 8 },
  pinDot: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.outlineVariant,
  },
  pinDotFilled:  { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pinNum:        { fontSize: 13, fontWeight: '800', color: Colors.onSurface },
  pinNumFilled:  { color: '#fff' },
  ctrlRow:       { flexDirection: 'row', gap: 8 },
  ctrlBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 4, elevation: 4,
  },

  // Location FAB
  hidden: { opacity: 0 },
  locFabTap: {
    width: '100%', height: '100%',
    alignItems: 'center', justifyContent: 'center',
  },
  locFab: {
    position: 'absolute', right: 16, zIndex: 20,
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2, shadowRadius: 8, elevation: 6,
  },

  // Bottom sheet
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10,
    // Never taller than the screen leaves room for. The header is only half
    // opaque, so a sheet that grows past it does not hide behind it — it
    // shows through, and "Name This Field" renders on top of "Map Your Farm".
    maxHeight: '72%',
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 22, gap: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.1, shadowRadius: 20, elevation: 20,
  },
  // The sheet sizes itself to its content up to maxHeight; without
  // flexShrink the scroll view inside an auto-height parent can collapse to
  // nothing, taking the form with it.
  sheetScroll: { flexShrink: 1 },
  sheetBody:   { gap: 10 },
  grip: {
    marginTop: -14, marginHorizontal: -22,
    paddingTop: 14, paddingBottom: 10,
    alignItems: 'center',
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.outlineVariant, alignSelf: 'center' },
  sheetTitle:  { fontSize: 20, fontWeight: '800', color: Colors.onSurface, letterSpacing: -0.3 },
  locRow:      { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText:     { fontSize: 13, fontWeight: '600', color: Colors.primary },
  saveError:   { ...Type.bodyMedium, color: Colors.error },
  sheetSub:    { fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 19 },

  nameInput: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: Radii.lg, height: 50, paddingHorizontal: 14,
  },
  nameText:    { flex: 1, fontSize: 15, color: Colors.onSurface },
  areaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primaryFixed, borderRadius: Radii.lg,
    paddingHorizontal: 12, paddingVertical: 6, alignSelf: 'flex-start',
  },
  areaText:    { fontSize: 13, fontWeight: '600', color: Colors.onSurface },
  saveBtn: { backgroundColor: Colors.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    height: 54, borderRadius: Radii.xxl, gap: 8,
  },
  saveBtnIdle: { backgroundColor: Colors.outlineVariant },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  redrawBtn:   { alignItems: 'center', paddingVertical: 4 },
  redrawText:  { fontSize: 13, color: Colors.outline, fontWeight: '500' },

  // Markers
  markerWrap:   { alignItems: 'center' },
  markerBubble: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3, shadowRadius: 4, elevation: 4,
  },
  markerNum: { fontSize: 13, fontWeight: '900', color: '#fff' },
  markerTail: {
    width: 0, height: 0,
    borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 7,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderTopColor: Colors.primary,
  },

  // GPS wait screen
  gpsWait: { flex: 1, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', gap: 16 },
  gpsText: { fontSize: 15, fontWeight: '600', color: Colors.onSurfaceVariant },
  gpsSubText: { fontSize: 12, color: Colors.outline },

  // Location error banner
  locErrorBanner: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 148 : 136,
    left: 16, right: 16, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fef3c7', borderRadius: Radii.lg,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: '#fde68a',
  },
  locErrorText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#92400e' },
});
