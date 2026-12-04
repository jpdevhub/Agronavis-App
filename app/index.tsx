import { LoadingScreen } from '@/components/ui';

/**
 * The entry URL, and only ever a waiting room.
 *
 * It used to render `<Redirect href="/(auth)/welcome" />`, which renders
 * nothing — so for as long as the redirect had not taken effect the app was a
 * blank screen, and if it never took effect the app stayed blank. The root
 * layout decides where a farmer belongs, because only it knows whether there
 * is a session and whether onboarding is behind them; this shows a loader
 * until it says.
 */
export default function Index() {
  return <LoadingScreen />;
}
