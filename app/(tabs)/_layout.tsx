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
        freezeOnBlur: true,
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
            {
              title,
              tabBarIconName: icon,
              /*
               * The scanner is the exception and must not freeze. Releasing
               * the camera depends on a render that happens *after* blur —
               * the focus effect sets state, the render unmounts CameraView,
               * and unmounting is what unbinds the hardware. Freeze that
               * render and the preview stays bound with the indicator lit on
               * whatever screen the farmer moved to.
               */
              freezeOnBlur: name !== 'scan',
            } as never
          }
        />
      ))}
    </Tabs>
    <SahayakGateway />
    </>
  );
}
