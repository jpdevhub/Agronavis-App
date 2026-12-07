import { useFonts } from 'expo-font';
/*
 * Imported one cut at a time, not from the package root.
 *
 * The root index re-exports all eighteen weights and their italics, and each
 * of those requires its own .ttf — Metro does not tree-shake, so importing
 * five names from it put 2.9 MB of typefaces in the app to use 800 KB of
 * them. The deep paths pull only the file named.
 */
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { Roboto_700Bold } from '@expo-google-fonts/roboto/700Bold';
import { Roboto_800ExtraBold } from '@expo-google-fonts/roboto/800ExtraBold';

/**
 * The five cuts the type scale names.
 *
 * Loaded, not bundled by the config plugin, so a cut that fails to load
 * leaves the app readable in the system font rather than refusing to start.
 * A farmer on a slow phone should never see a blank screen because a
 * typeface was late.
 */
export function useAppFonts(): { ready: boolean } {
  const [loaded, error] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
    Roboto_800ExtraBold,
  });

  // An error is a reason to carry on, not to wait: React Native falls back to
  // the system font for a family it cannot find.
  return { ready: loaded || error !== null };
}
