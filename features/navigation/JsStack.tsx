/**
 * The root navigator, as a JavaScript stack.
 *
 * expo-router's `Stack` is the native one, which hands its animation to the
 * platform: a name from a fixed list, no duration on Android, and no way to
 * say "from the top" — that direction is not in the list.
 *
 * `withLayoutContext` is expo-router's own way of teaching it a different
 * navigator while keeping file-based routing, `<Stack.Screen>`, `router.push`
 * and the rest exactly as they were. Nothing about how screens are declared
 * changes; only who animates them.
 *
 * The package is JavaScript — no native module, no prebuild change — and the
 * interpolators it drives run on the UI thread through the native driver.
 */

import { createStackNavigator } from '@react-navigation/stack';
import type {
  StackNavigationOptions,
  StackNavigationEventMap,
} from '@react-navigation/stack';
import { withLayoutContext } from 'expo-router';
import type { ParamListBase, StackNavigationState } from '@react-navigation/native';

const { Navigator } = createStackNavigator();

export const JsStack = withLayoutContext<
  StackNavigationOptions,
  typeof Navigator,
  StackNavigationState<ParamListBase>,
  StackNavigationEventMap
>(Navigator);
