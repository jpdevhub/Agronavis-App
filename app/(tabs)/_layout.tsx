import { useCallback } from 'react';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Motion } from '@/constants/theme';
import { FloatingTabBar } from '@/components/navigation/FloatingTabBar';
import { QuickAskHost } from '@/features/sahayak/components/QuickAskHost';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

// Exactly 4 tabs — no more, no less.
const TABS: { name: string; title: string; icon: IconName }[] = [
  // Short enough that four labels and the assistant fit one row on a small
  // phone. "AI Scanner" and "Dashboard" pushed the bar past both edges.
  { name: 'dashboard/index', title: 'Home',      icon: 'home'         },
  { name: 'farm',            title: 'Farms',     icon: 'map'          },
  { name: 'scan',            title: 'Scan',      icon: 'photo-camera' },
  { name: 'community/index', title: 'Community', icon: 'groups'       },
];

export default function TabsLayout() {
  // Hoisted out of the element tree: an inline arrow is a new prop identity
  // on every render, which re-renders the bar on each tab change.
  const renderTabBar = useCallback((props: BottomTabBarProps) => <FloatingTabBar {...props} />, []);

  return (
    <>
    <Tabs
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        /*
         * `shift`, not `fade`. Tabs default to no animation at all — the old
         * screen is replaced in a single frame — which is what read as a
         * blink. A fade covers that, but a shift says which way you went.
         *
         * The spring is the app's own spatial token rather than a duration:
         * stiffness 500 arrives as quickly as a 180ms curve and settles
         * instead of stopping dead.
         */
        animation: 'shift',
        /*
         * `spatialSlow`, the slowest of the three spatial tokens. 900 arrives
         * and stops; 500 is quick and correct; 260 is the one you actually
         * watch — the screen travels far enough, and takes long enough, that
         * the eye follows it instead of catching up afterwards.
         *
         * A spring rather than a duration on purpose: the ease-out is in the
         * physics, so it decelerates into place rather than running a curve
         * and halting at the end of it.
         */
        transitionSpec: { animation: 'spring', config: Motion.spatialSlow },
        /*
         * Not frozen, and this one was learned the hard way.
         *
         * Freezing a blurred tab stops it re-rendering, which sounds right and
         * behaves wrong: a frozen screen defers its updates and flushes every
         * one of them on return. Free on a light screen; on the dashboard it
         * arrives as a visible blink.
         *
         * The tell was which screens felt smooth. The scanner — the one tab
         * excluded from freezing, to protect its camera — was smooth.
         * Community, light and frozen, was fine. The dashboard and the farm
         * list, frozen and heavy, blinked.
         *
         * Staying live costs background renders instead, and the cards that
         * made those expensive are memoised, so they are cheap now.
         */
        freezeOnBlur: false,
        /*
         * Still lazy: a tab nobody has opened should not be built at launch.
         * The cost is that the first visit to each tab slides in a screen that
         * is still mounting — once per tab, per session, and cheaper than it
         * was now the heavy cards stop a parent render at their edge.
         */
        lazy: true,
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={
            { title, tabBarIconName: icon } as never
          }
        />
      ))}
    </Tabs>
    <QuickAskHost />
    </>
  );
}
