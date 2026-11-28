const { withGradleProperties } = require('expo/config-plugins');

/**
 * Turns on R8's full optimiser and the optimised resource shrinker.
 *
 * `enableProguardInReleaseBuilds` only puts R8 in compatibility mode, which
 * strips unreachable code but skips the optimisations that matter for memory
 * — inlining, class merging, outlining. Play Console reports that as
 * "optimisation isn't enabled", which reads like the shrinker is off when it
 * is not.
 *
 * Full mode is stricter about reflection: anything looked up by name has to
 * be kept explicitly. The rules already in `expo-build-properties` cover
 * LiteRT-LM and the Gemma module, which is where this app's reflection is.
 *
 * `android.r8.optimizedResourceShrinking` is the shrinker that rewrites the
 * resource table rather than only blanking entries. Both are gradle
 * properties, which `expo-build-properties` does not expose.
 */
const PROPERTIES = [
  ['android.enableR8.fullMode', 'true'],
  ['android.r8.optimizedResourceShrinking', 'true'],
];

const withR8Optimisation = (config) =>
  withGradleProperties(config, (cfg) => {
    for (const [key, value] of PROPERTIES) {
      const existing = cfg.modResults.find(
        (item) => item.type === 'property' && item.key === key,
      );
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });

module.exports = withR8Optimisation;
