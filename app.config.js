const path = require('path');
const fs = require('fs');

// One .env for the whole repo, beside this file. Values already present in the
// environment win, which is how EAS Build injects secrets.
const rootEnv = path.resolve(__dirname, '.env');
if (fs.existsSync(rootEnv)) {
  require('dotenv').config({ path: rootEnv, override: false });
}

const publicEnv = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1',
  apiTimeout: Number(process.env.EXPO_PUBLIC_API_TIMEOUT ?? 30000),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  mapboxToken: process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '',
  features: {
    sahayak: process.env.EXPO_PUBLIC_ENABLE_SAHAYAK !== 'false',
    marketPrices: process.env.EXPO_PUBLIC_ENABLE_MARKET_PRICES !== 'false',
    iot: process.env.EXPO_PUBLIC_ENABLE_IOT === 'true',
  },
};

/**
 * The user-facing version, read from package.json so there is one place to
 * change it. It was written in both and they had already drifted — the app
 * shipped 1.0.1 while package.json still said 1.0.0.
 *
 * The build number is deliberately nowhere: eas.json sets
 * `appVersionSource: "remote"`, so EAS owns `versionCode` and increments it
 * per production build. A copy here would be ignored and would drift too.
 */
const { version: VERSION } = require('./package.json');

/** @type {import('expo/config').ExpoConfig} */
module.exports = () => ({
  name: 'Agronavis',
  slug: 'agronavis',
  version: VERSION,
  // Not 'portrait'. Android 16 ignores an orientation lock on large screens
  // regardless of what is declared, so the lock bought nothing there and only
  // hid that the layouts had never been looked at sideways. They have been
  // now, so the lock comes off everywhere rather than being a promise the
  // platform no longer keeps.
  orientation: 'default',
  icon: './assets/images/icon.png',
  scheme: 'agronavis',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  assetBundlePatterns: ['assets/images/*'],

  /*
   * Over-the-air updates.
   *
   * A JavaScript-only fix reaches farmers in minutes instead of waiting out a
   * store review, which matters for a crop app where a broken screen during
   * sowing week is a season, not an inconvenience.
   *
   * `appVersion` ties the runtime to the version above, so an update only ever
   * lands on a build that shares it. Anything touching native code — a new
   * permission, a plugin, an SDK bump — has to go through the store, and
   * bumping the version is what stops an update being handed to a binary that
   * cannot run it.
   */
  updates: {
    url: 'https://u.expo.dev/8a29ef5b-4b2a-4b41-949e-c391efad1ad9',
  },

  splash: {
    image: './assets/images/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0E3D1F',
  },

  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.agronavis.app',
    infoPlist: {
      NSCameraUsageDescription:
        'Agronavis uses your camera to scan crops for disease detection.',
      NSLocationWhenInUseUsageDescription:
        'Agronavis uses your location to provide weather and soil data for your farm.',
      NSPhotoLibraryUsageDescription:
        'Agronavis needs access to your photos to upload farm images.',
    },
  },

  android: {
    package: 'com.agronavis.app',
    runtimeVersion: { policy: 'appVersion' },
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#0E3D1F',
    },
    permissions: [
      'android.permission.CAMERA',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.RECORD_AUDIO',
    ],
    // Both arrive from Expo's default manifest and nothing in the app uses
    // either: no code writes to shared storage — the Sahayak model is saved
    // under the app's own documents directory — and nothing draws over other
    // apps. Left in, the Play listing tells a farmer this app can display
    // over other apps and write to their storage, which is not true.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
  },

  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },

  plugins: [
    'expo-router',
    'expo-font',
    // Only the plugin itself is declared here. The download token that fetches
    // Mapbox's native SDK at build time is read from the environment as
    // RNMAPBOX_MAPS_DOWNLOAD_TOKEN — passing it as a plugin option is
    // deprecated and writes it into gradle.properties, where it is one `git
    // add` away from being committed. It never reaches the app either way; the
    // runtime token is the public pk.* one in extra above.
    '@rnmapbox/maps',
    'expo-location',
    ['expo-camera', { cameraPermission: 'Allow Agronavis to access your camera for crop scanning.' }],
    // Sahayak listens as well as answers. Without this plugin the package
    // autolinks but its Android manifest entries do not — no RECORD_AUDIO
    // permission and no <queries> for the system speech service, so the
    // module is present and every call to it fails.
    [
      'expo-speech-recognition',
      {
        microphonePermission: 'Allow Agronavis to use the microphone so you can ask Sahayak out loud.',
        speechRecognitionPermission: 'Allow Agronavis to understand what you say to Sahayak.',
        androidSpeechServicePackages: ['com.google.android.googlequicksearchbox'],
      },
    ],
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: '#0E3D1F' }],
    [
      'expo-build-properties',
      {
        android: {
          // R8 strips unreachable classes from the app and its libraries;
          // resource shrinking then drops the drawables and strings that
          // nothing references. Together they take roughly 8 MB off the APK.
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // Sahayak's model is loaded through LiteRT-LM by reflection; R8
          // cannot see those references and would strip the classes.
          extraProguardRules: [
            '-keep class com.google.ai.edge.litertlm.** { *; }',
            '-keep class expo.modules.gemma.** { *; }',
            '-dontwarn com.google.ai.edge.litertlm.**',
          ].join('\n'),
        },
      },
    ],
    './plugins/withAbiFilter',
    // Last of the Android plugins: it strips attributes the ones above write,
    // so it has to run after them.
    './plugins/withEdgeToEdgeTheme',
    './plugins/withR8Optimisation',
    './plugins/withReleaseSigning',
  ],

  experiments: {
    typedRoutes: true,
    // Memoises components and hooks at build time. The dashboard re-renders
    // on every store write, and hand-memoising each one is work the compiler
    // does correctly and for free.
    reactCompiler: true,
  },

  extra: {
    // The project this app belongs to on EAS. Hand-written because this is a
    // dynamic config and `eas init` cannot edit one.
    eas: { projectId: '8a29ef5b-4b2a-4b41-949e-c391efad1ad9' },
    router: {},
    ...publicEnv,
  },
});
