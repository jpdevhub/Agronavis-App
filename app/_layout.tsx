import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { JsStack } from '@/features/navigation/JsStack';
import { Transition } from '@/features/navigation/transitions';
import * as Linking from 'expo-linking';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { setAppLanguage } from '@/i18n';
import { useFarmer } from '@/hooks/useFarmer';
import { Colors, Spacing, Type } from '@/constants/theme';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { LoadingScreen, ScreenError } from '@/components/ui';
import { readLanding, writeLanding, type Landing } from '@/features/auth/landingCache';
import { isAuthCallback } from '@/features/auth/callbackLink';
import { onSignOut } from '@/features/auth/signOutCleanup';
import { ConnectivityProvider, NetworkBanner } from '@/shared/network';
import { isUsable, mapNetInfoToConnectivity } from '@/shared/network/connectivity';
import { useAppFonts } from '@/features/typography/useAppFonts';
import { useSyncOnReconnect } from '@/shared/offline';
import { authApi } from '@/services/endpoints';
import { useAuthStore } from '@/store/useAuthStore';
import { useFarmStore } from '@/store/useFarmStore';
// Side-effect import: gives Mapbox its token before any screen can mount a
// map. Doing this inside a component meant whichever map screen was opened
// first decided whether the others crashed.
import '@/features/maps/init';
import { warmApi } from '@/services/warmup';
import { setTwoFactorHandler } from '@/services/api';
import { supabase } from '@/utils/supabase';

/** A week. Long enough that an app opened yesterday still has yesterday's data. */
const CACHE_LIFETIME_MS = 7 * 24 * 60 * 60_000;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /**
       * Never retry a refusal the server meant.
       *
       * The default retried everything twice, so one rate-limited request
       * became three and pushed the farmer further past the limit — which is
       * how browsing mandi prices produced "Too many requests". A 4xx is the
       * server's answer, not a failure to deliver one; only network trouble
       * and 5xx are worth asking again.
       */
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 1000 * 60 * 5,
      /**
       * How long an answer survives after nothing is using it. The default is
       * five minutes, which meant an app reopened the next day started from
       * nothing and showed spinners while every screen refetched. Kept for a
       * week instead, so yesterday's reading is on screen immediately and the
       * network call behind it only corrects what changed.
       */
      gcTime: CACHE_LIFETIME_MS,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * The cache, written to the device.
 *
 * React Query holds everything in memory, so closing the app threw all of it
 * away — opening it the next morning meant ten to fifteen seconds of empty
 * screens while a sleeping free-tier API woke up and answered one request at a
 * time. Persisted, the app draws yesterday's figures at once and quietly
 * replaces them when the answers arrive.
 */
/*
 * Tell React Query whether there is a connection.
 *
 * Left alone it reads `navigator.onLine`, which React Native has no notion of
 * and reports as permanently true. Every query in a field with no bars
 * therefore fired, waited out the timeout and failed, which is retries and
 * radio on a phone a farmer needs to last the day — and nothing refetched on
 * its own when the signal came back.
 *
 * Reachability matters as much as the link: village connections routinely
 * associate to a tower and carry nothing, and that is the case worth pausing
 * for. `isUsable` is the same test the banner shows the farmer, so the two
 * cannot disagree.
 */
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => {
    const mapped = mapNetInfoToConnectivity(state);
    // Null is "the OS has not decided"; keep the last answer rather than
    // declaring the farmer offline on every cold start.
    if (mapped !== null) setOnline(isUsable(mapped));
  }),
);

/*
 * Refetch when the app comes back to the front.
 *
 * `refetchOnWindowFocus` is a browser idea and does nothing here. A farmer
 * who opens the app at the edge of a field after an hour should see today's
 * weather, not whatever was on screen when they pocketed the phone.
 */
AppState.addEventListener('change', (status) => {
  focusManager.setFocused(status === 'active');
});

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'agronavis.query-cache',
  // Writing on every change thrashes storage while a screen is loading.
  throttleTime: 2_000,
});

/*
 * The cache holds the last farmer's farm. Seven days of it, on disk.
 *
 * `clear()` empties what is in memory; `removeClient()` deletes what was
 * written to AsyncStorage, which is the copy that would otherwise still be
 * there tomorrow for whoever is holding the phone.
 */
onSignOut('query cache', async () => {
  queryClient.clear();
  await persister.removeClient();
});

/**
 * Where a farmer belongs, decided outside the navigator.
 *
 * This renders nothing, and that is the point. The decision needs
 * `useSegments()`, and segments change on every navigation — so while this
 * lived in AppShell, every push and every back re-rendered AppShell, and with
 * it the whole `<Stack>` and its eighteen screen configurations. Going to
 * Profile and back rebuilt the entire tree twice, which is the pause and the
 * flash that came with it.
 *
 * Here, a navigation re-renders this component and stops.
 */
function RouteGuard({ onResolving }: { onResolving: (value: boolean) => void }) {
  const router = useRouter();
  const segments = useSegments();
  const session = useAuthStore((s) => s.session);
  const isLoading = useAuthStore((s) => s.isLoading);
  const routingFor = useRef<string | null>(null);

  useEffect(() => {
    if (isLoading) return;

    const group = segments[0];
    const inAuth = group === '(auth)';
    const inOnboarding = group === '(onboarding)';
    /**
     * `/` itself, which is where a cold start begins. It renders a loader and
     * nothing else, so a farmer left sitting on it sees a blank app — which is
     * what happened: a signed-in farmer with onboarding behind them matched
     * none of the branches below, because every one of them asked for
     * `inAuth`. The redirect on the route was meant to cover it and does not
     * survive the first frame; backgrounding the app and returning forced the
     * re-render that rescued it.
     */
    const atRoot = group === undefined;

    if (!session) {
      routingFor.current = null;
      if (!inAuth) router.replace('/(auth)/welcome');
      return;
    }

    if (inOnboarding || routingFor.current === session.user.id) return;
    routingFor.current = session.user.id;

    const userId = session.user.id;

    // `inAuth || atRoot` throughout: both are places the farmer cannot stay.
    const land = (landing: Landing): void => {
      if (landing.twoFactorEnabled && (inAuth || atRoot)) {
        router.replace('/(auth)/two-factor' as never);
      } else if (!landing.onboardingComplete) {
        router.replace('/(onboarding)/language' as never);
      } else if (inAuth || atRoot) {
        router.replace('/(tabs)/dashboard');
      }
    };

    (async () => {
      // Where a returning farmer lands was decided last time and almost never
      // changes, so it is answered from the device and the screen moves at
      // once. Only a first sign-in on this device has nothing to go on, and
      // only that one waits.
      const remembered = await readLanding(userId);
      if (remembered) {
        land(remembered);
      } else if (inAuth || atRoot) {
        onResolving(true);
      }

      try {
        // Still asked either way. When it was answered from the cache this
        // runs behind whatever is now on screen and corrects the rare case
        // where onboarding was finished, or two-factor turned on, elsewhere.
        const { profile, twoFactor } = await authApi.me();
        const fresh: Landing = {
          onboardingComplete: profile.onboardingComplete,
          twoFactorEnabled: twoFactor.enabled,
        };
        await writeLanding(userId, fresh);

        const changed =
          !remembered ||
          remembered.onboardingComplete !== fresh.onboardingComplete ||
          remembered.twoFactorEnabled !== fresh.twoFactorEnabled;
        if (changed) land(fresh);
      } catch {
        // Unreachable, or still booting. Someone with nothing remembered is
        // let through rather than held on a loader; the screens they land on
        // have their own empty and error states.
        if (!remembered && (inAuth || atRoot)) router.replace('/(tabs)/dashboard');
      } finally {
        onResolving(false);
      }
    })();
  }, [session, isLoading, segments, router, onResolving]);

  return null;
}

function AppShell() {
  const router = useRouter();
  // Left and right, not top and bottom: in landscape the display cutout and
  // a side-mounted navigation bar are on the horizontal edges, and every
  // screen below sits inside this one view. Each already handles its own top
  // and bottom, which are the edges that exist in portrait.
  const insets = useSafeAreaInsets();
  const url = Linking.useURL();

  const isLoading = useAuthStore((s) => s.isLoading);
  const isOffline = useAuthStore((s) => s.isOffline);
  const initialize = useAuthStore((s) => s.initialize);
  const setSession = useAuthStore((s) => s.setSession);
  // Read so a link cannot replace a session that is already signed in.
  const session = useAuthStore((s) => s.session);

  /**
   * True while the session is being confirmed against the API, which is also
   * the call that decides where to send the farmer. It is a real network round
   * trip and on a cold server runs to several seconds; without this the login
   * button went idle the moment the password was accepted and the screen sat
   * blank until the answer arrived.
   */
  const [resolving, setResolving] = useState(false);

  // Read the remembered field back once, before anything asks for it.
  const hydrateFarm = useFarmStore((s) => s.hydrate);
  useEffect(() => {
    void hydrateFarm();
  }, [hydrateFarm]);

  /**
   * Wake the API while the farmer is still looking at yesterday's figures.
   *
   * The free tier sleeps after fifteen minutes idle and takes most of a
   * minute to come back. This was only called from the sign-in screens, so
   * anyone already signed in — which is everyone, after the first day — paid
   * that wait on their first real request instead. Pinging at launch means
   * the instance is usually up by the time anything needs it.
   */
  useEffect(() => {
    warmApi();
  }, []);

  /**
   * The server now refuses a session that has not passed the second factor,
   * and says so with a code. Without this the farmer would see a failure on
   * whatever they happened to tap rather than the screen that fixes it.
   */
  useEffect(() => {
    setTwoFactorHandler(() => {
      router.replace('/(auth)/two-factor' as never);
    });
    return () => setTwoFactorHandler(null);
  }, [router]);

  usePushNotifications();
  useSyncOnReconnect();

  // The farmer's stored language beats the device locale.
  const { data: profile } = useFarmer();
  useEffect(() => setAppLanguage(profile?.language), [profile?.language]);

  useEffect(() => initialize(), [initialize]);

  /*
   * Supabase email confirmation arrives as a deep link with tokens in the hash.
   *
   * This used to take tokens from a link on any path and call `setSession`
   * with them, over a live session and without asking. A link is something
   * anyone can send: `agronavis://anything#access_token=…&refresh_token=…`
   * in a message signed the farmer into the sender's account silently, and
   * every field, scan and soil test they entered afterwards went there.
   *
   * Two things close it. The tokens are only read from the one path the
   * confirmation mail actually uses, so a link pointing anywhere else is
   * ignored. And a farmer who is already signed in is left alone — the
   * legitimate case is confirming a new account, never swapping one live
   * session for another.
   */
  useEffect(() => {
    if (!url) return;

    const [path, hash] = url.split('#');
    if (!hash) return;
    if (!isAuthCallback(path)) return;
    // Signing a farmer out of their own account is not something a link gets
    // to do. They can sign out and open it again if it really is theirs.
    if (session) return;

    const params = new URLSearchParams(hash);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) return;

    supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ data, error }) => {
        if (!error && data.session) setSession(data.session);
      });
  }, [url, session, setSession]);


  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <StatusBar barStyle="dark-content" />
      {isOffline ? (
        <View style={styles.offline}>
          <Text style={styles.offlineText}>No connection. Changes will sync when you are back.</Text>
        </View>
      ) : null}

      <RouteGuard onResolving={setResolving} />

      <JsStack
        screenOptions={{
          headerShown: false,
          /*
           * Swipe from the edge to go back — on a phone. The native stack
           * gives this on iOS only; here it is both platforms, driven by the
           * same interpolator as the button, so a half-finished swipe lands
           * where the finger left it rather than snapping.
           *
           * Off on the web, which has a back button and no edge to swipe
           * from. It is not a missing feature there, it is a bug: the card
           * wraps its content in a PanGestureHandler, and the library keeps
           * that off the content with a negative `hitSlop` and a `failOffsetY`
           * that gesture-handler's web build does not honour. The handler
           * ends up over the whole card and swallows vertical scrolling —
           * every pushed screen stopped scrolling in the browser, while the
           * tabs kept working because the first card has no back gesture to
           * enable.
           */
          gestureEnabled: Platform.OS !== 'web',
          // Direction comes from the preset, so a screen is dragged back the
          // way it arrived.
          ...Transition.fromRight,
        }}
      >
        <JsStack.Screen name="(auth)" />
        <JsStack.Screen name="(onboarding)" />
        <JsStack.Screen name="(tabs)" />
        <JsStack.Screen name="crops/index" options={Transition.fromBottom} />
        <JsStack.Screen name="profile/index" options={Transition.fromTop} />
        <JsStack.Screen name="profile/edit" options={Transition.fromRight} />
        <JsStack.Screen name="profile/security" options={Transition.fromRight} />
        <JsStack.Screen name="profile/blocked" options={Transition.fromRight} />
        <JsStack.Screen name="alerts/index" options={Transition.fromTop} />
        <JsStack.Screen name="fires/index" options={Transition.fromRight} />
        <JsStack.Screen name="root-zone/index" options={Transition.fromRight} />
        <JsStack.Screen name="crop-health/index" options={Transition.fromRight} />
        <JsStack.Screen name="search" options={Transition.fromBottom} />
        <JsStack.Screen name="schemes/index" options={Transition.fromRight} />
        <JsStack.Screen name="schemes/[id]" options={Transition.fromRight} />
        {/*
          Sahayak was the only full-screen route missing from this list.
          Expo Router still routed to it, but inside a Stack whose children
          are declared explicitly an undeclared screen does not get the same
          native container configuration — and it showed: the screen mounted
          blank and only appeared after switching to another app and back,
          because returning forced the layout it had never been given.
        */}
        <JsStack.Screen name="sahayak" options={Transition.fromRight} />
        <JsStack.Screen name="weather-report" options={Transition.fromRight} />
        <JsStack.Screen name="soil-report" options={Transition.fromRight} />
        <JsStack.Screen name="soil/add" options={Transition.fromRight} />
        <JsStack.Screen name="soil/confirm" options={Transition.fromRight} />
        <JsStack.Screen name="fertiliser/index" options={Transition.fromRight} />
        <JsStack.Screen name="fertiliser/dealer" options={Transition.fromBottom} />
        <JsStack.Screen name="legal/terms" options={Transition.fromBottom} />
        <JsStack.Screen name="legal/privacy" options={Transition.fromBottom} />
        <JsStack.Screen name="legal/security" options={Transition.fromBottom} />
      </JsStack>

      {/*
        Drawn OVER the navigator, never instead of it. Returning early here
        unmounts the Stack, and the router.replace that decides where to land
        then fires into a navigator that no longer exists — so the redirect is
        lost and the remount lands back on the login screen. Which is the bug
        this screen was added to fix.
      */}
      {isLoading || resolving ? (
        <View style={styles.overlay}>
          <LoadingScreen
            message={resolving ? 'Getting your farm ready' : 'Warming up'}
            detail={resolving ? 'Two seconds. Promise.' : undefined}
            slowDetail={
              resolving
                ? 'Okay, slightly more than two seconds — our server naps when nobody is around and is stretching now. First sign-in of the day only, then it is instant.'
                : undefined
            }
          />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Holds the shell until the type is in memory.
 *
 * Only the shell: the providers above it start rehydrating the query cache
 * and reading the session while the cuts load, so the two waits overlap
 * instead of queueing. Rendering first and swapping the family underneath
 * reflows every screen and jumps the text a frame in.
 */
function FontGate() {
  const { ready } = useAppFonts();
  return ready ? <AppShell /> : <LoadingScreen />;
}

export default function RootLayout() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: CACHE_LIFETIME_MS,
        // Bump when a cached shape changes, so an old payload cannot be
        // rehydrated into code that no longer understands it.
        buster: 'v1',
        dehydrateOptions: {
          // Only successful answers are worth keeping. A cached error would
          // be restored tomorrow as though it were still true.
          shouldDehydrateQuery: (query) =>
            query.state.status === 'success' && query.state.data !== undefined,
        },
      }}
    >
      <SafeAreaProvider>
        <ConnectivityProvider>
          <GestureHandlerRootView style={styles.root}>
            <NetworkBanner />
            <FontGate />
          </GestureHandlerRootView>
        </ConnectivityProvider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  /** Covers the navigator without unmounting it. */
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
  },
  offline: {
    backgroundColor: Colors.tertiaryContainer,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
  },
  offlineText: { ...Type.labelMedium, color: Colors.onTertiaryContainer },
});

/**
 * Expo Router renders this instead of a crashed screen.
 *
 * Without it a render error produced a blank page — the Sahayak screen came
 * back as nothing but its background colour, which is indistinguishable from
 * a screen that is merely slow. There was no message, no way back, and
 * nothing a farmer could report. Exported from the root layout so it covers
 * every route rather than the handful anyone thought to wrap.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return <ScreenError error={error} retry={() => void retry()} />;
}
