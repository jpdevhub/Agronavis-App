const { withAndroidStyles } = require('expo/config-plugins');

/**
 * Takes the deprecated system-bar attributes out of the app theme.
 *
 * Android 15 draws every app edge to edge and deprecated the attributes that
 * used to colour the bars, because under edge-to-edge the app's own content is
 * what sits behind them. Play Console reports their presence as "your app uses
 * deprecated APIs or parameters for edge-to-edge", and Android 16 ignores them
 * outright — so they are a warning in exchange for nothing.
 *
 * Prebuild writes `android:statusBarColor` from the splash background and
 * `android:enforceNavigationBarContrast` as a default. Both are listed in
 * Google's deprecation notice, and neither has any effect on the SDK level this
 * app targets.
 *
 * The bars are styled from JavaScript instead, which is where every screen
 * already sets its own `StatusBar` appearance, and the safe-area insets the
 * layouts use are what keep content clear of them.
 */
const DEPRECATED = [
  'android:statusBarColor',
  'android:navigationBarColor',
  'android:navigationBarDividerColor',
  'android:enforceStatusBarContrast',
  'android:enforceNavigationBarContrast',
];

const withEdgeToEdgeTheme = (config) =>
  withAndroidStyles(config, (cfg) => {
    for (const style of cfg.modResults.resources.style ?? []) {
      if (!style.item) continue;
      style.item = style.item.filter(
        (item) => !DEPRECATED.includes(item.$?.name),
      );
    }
    return cfg;
  });

module.exports = withEdgeToEdgeTheme;
