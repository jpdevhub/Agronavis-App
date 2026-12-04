import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { Motion } from '@/constants/theme';
import { FloatingTabBar } from '@/components/navigation/FloatingTabBar';
import { SahayakGateway } from '@/features/sahayak';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

// Exactly 4 tabs — no more, no less.
const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'dashboard/index', title: 'Dashboard', icon: 'dashboard'    },
  { name: 'farm',            title: 'My Farms',  icon: 'agriculture'  },
  { name: 'scan',            title: 'AI Scanner',icon: 'photo-camera' },
  { name: 'community/index', title: 'Community', icon: 'groups'       },
];

export default function TabsLayout() {
  return (
    <>
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      /*
       * `freezeOnBlur`: a tab you are not looking at stops re-rendering.
       * Nothing set it, so all four stayed live — every query refetch, every
       * store write and every interval re-rendered the dashboard, the farm
       * list and the community feed while the farmer was reading one of them.
       * That work lands on the same JS thread as the tab change, which is
       * what made the change feel slow.
       */
      screenOptions={{
        headerShown: false,
        /*
         * Not frozen.
         *
         * Freezing a blurred tab stops it re-rendering, which sounded right
         * and measured wrong: a frozen screen defers its updates and flushes
         * every one of them when it comes back. On a light screen that is
         * free; on the dashboard, with its own queries plus three cards each
         * carrying more, the flush lands as a blink on return.
         *
         * The tell was the scanner — the one tab excluded from freezing, to
         * protect the camera, and the one that was smooth. Community, light
         * and frozen, was fine. The dashboard and the farm list were not.
         *
         * Keeping them live costs background renders instead, and those are
         * now cheap: the three heavy cards are memoised, so a re-render of a
         * tab nobody is looking at does not reach into their subtrees.
         */
        /*
         * Bottom tabs default to `animation: 'none'` — the old screen is
         * replaced by the new one in a single frame, with nothing in between.
         * That is the blink: not a slow transition, no transition at all.
         *
         * `shift` carries the outgoing screen out and the incoming one in,
         * so the change has a direction. The spring is the app's own fast
         * spatial token rather than a duration, which is what keeps it quick
         * without ending abruptly.
         *
         * This works with `freezeOnBlur` rather than against it: a screen is
         * marked transitioning while it animates and only frozen once it has
         * settled, so nothing freezes mid-slide.
         */
        animation: 'shift',
        // `spatialDefault`, not `spatialFast`. Stiffness 900 arrives and stops;
        // 500 arrives just as quickly and settles, which is the difference
        // between a jump and a movement.
        transitionSpec: { animation: 'spring', config: Motion.spatialDefault },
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
    <SahayakGateway />
    </>
  );
}
