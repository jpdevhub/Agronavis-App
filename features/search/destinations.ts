import type { MaterialIcons } from '@expo/vector-icons';

/**
 * Every place in the app, in one list.
 *
 * Search is how a farmer who does not know the navigation finds anything, so
 * this has to stay complete — a screen missing from here is a screen only
 * reachable by knowing where it already is. The keywords carry the words a
 * farmer would actually type, including the ones the screen itself never
 * uses: "fertiliser" finds soil health, "rain" finds the weather record.
 */

export type DestinationGroup = 'field' | 'money' | 'advice' | 'account';

export interface Destination {
  /** Where it goes. Passed to the router untouched. */
  href: string;
  title: string;
  /** One line saying what is there, shown under the title. */
  summary: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  group: DestinationGroup;
  /** Extra words that should find it. The title is always searched too. */
  keywords: string[];
}

export const GROUP_LABEL: Record<DestinationGroup, string> = {
  field: 'YOUR FIELD',
  money: 'MONEY',
  advice: 'ADVICE AND HELP',
  account: 'YOUR ACCOUNT',
};

export const DESTINATIONS: Destination[] = [
  {
    href: '/(tabs)/dashboard',
    title: 'Home',
    summary: 'Weather, water, soil and today’s work',
    icon: 'home',
    group: 'field',
    keywords: ['dashboard', 'today', 'overview', 'start'],
  },
  {
    href: '/(tabs)/farm',
    title: 'My farms',
    summary: 'Every plot you have mapped',
    icon: 'agriculture',
    group: 'field',
    keywords: ['field', 'plot', 'land', 'acre', 'boundary', 'khet'],
  },
  {
    href: '/(tabs)/farm/map',
    title: 'Map a field',
    summary: 'Draw a boundary to add a plot',
    icon: 'map',
    group: 'field',
    keywords: ['draw', 'boundary', 'gps', 'area', 'add field', 'new plot'],
  },
  {
    href: '/crops',
    title: 'Add a crop',
    summary: 'What is worth planting, ranked for your field',
    icon: 'eco',
    group: 'field',
    keywords: ['sow', 'plant', 'seed', 'grow', 'recommend', 'kharif', 'rabi', 'variety'],
  },
  {
    href: '/soil-report',
    title: 'Soil health',
    summary: 'Nitrogen, phosphorus, potassium and what to add',
    icon: 'science',
    group: 'field',
    keywords: ['npk', 'nitrogen', 'phosphorus', 'potassium', 'fertiliser', 'fertilizer', 'urea', 'dap', 'ph', 'mitti'],
  },
  {
    href: '/weather-report',
    title: 'Weather record',
    summary: 'Rain, temperature and the forecast for your plot',
    icon: 'cloud',
    group: 'field',
    keywords: ['rain', 'forecast', 'temperature', 'humidity', 'wind', 'barish', 'mausam'],
  },
  {
    href: '/root-zone',
    title: 'Water and irrigation',
    summary: 'How much water the soil is holding',
    icon: 'water-drop',
    group: 'field',
    keywords: ['irrigation', 'moisture', 'water', 'pani', 'sinchai', 'deficit'],
  },
  {
    href: '/crop-health',
    title: 'Crop health',
    summary: 'Vigour from the satellite, pass by pass',
    icon: 'insights',
    group: 'field',
    keywords: ['ndvi', 'vigour', 'satellite', 'growth', 'green', 'monitoring'],
  },
  {
    href: '/fires',
    title: 'Crop burning',
    summary: 'Fires near your field and which way the smoke is going',
    icon: 'local-fire-department',
    group: 'field',
    keywords: ['fire', 'stubble', 'smoke', 'burning', 'parali', 'firms'],
  },

  {
    href: '/(tabs)/community',
    title: 'Live mandi',
    summary: 'What your crop is selling for today',
    icon: 'storefront',
    group: 'money',
    keywords: ['price', 'rate', 'market', 'mandi', 'sell', 'bhav', 'quintal'],
  },
  {
    href: '/schemes',
    title: 'Government schemes',
    summary: 'Insurance, credit and income support you can apply to',
    icon: 'account-balance',
    group: 'money',
    keywords: ['subsidy', 'insurance', 'loan', 'credit', 'pm kisan', 'fasal bima', 'kcc', 'yojana', 'sarkari'],
  },

  {
    href: '/sahayak',
    title: 'Sahayak',
    summary: 'Ask anything about your farm, in your language',
    icon: 'forum',
    group: 'advice',
    keywords: ['ask', 'assistant', 'help', 'chat', 'advice', 'question', 'voice'],
  },
  {
    href: '/(tabs)/scan',
    title: 'Scan a leaf',
    summary: 'Photograph a leaf to name the disease',
    icon: 'photo-camera',
    group: 'advice',
    keywords: ['disease', 'pest', 'blight', 'fungus', 'camera', 'photo', 'bimari', 'keeda'],
  },
  {
    href: '/(tabs)/community',
    title: 'Community',
    summary: 'Ask other farmers near you',
    icon: 'groups',
    group: 'advice',
    keywords: ['forum', 'post', 'neighbour', 'discuss', 'feed'],
  },
  {
    href: '/alerts',
    title: 'Alerts',
    summary: 'Everything the app has told you',
    icon: 'notifications',
    group: 'advice',
    keywords: ['notification', 'warning', 'message', 'reminder'],
  },

  {
    href: '/profile',
    title: 'Profile',
    summary: 'Your details, language and preferences',
    icon: 'person',
    group: 'account',
    keywords: ['account', 'name', 'phone', 'language', 'settings'],
  },
  {
    href: '/profile/edit',
    title: 'Edit profile',
    summary: 'Change your name, village or language',
    icon: 'edit',
    group: 'account',
    keywords: ['change', 'update', 'village', 'district', 'state'],
  },
  {
    href: '/profile/security',
    title: 'Security',
    summary: 'Two-factor sign-in and account deletion',
    icon: 'lock',
    group: 'account',
    keywords: ['2fa', 'password', 'delete account', 'two factor', 'otp'],
  },
  {
    href: '/profile/blocked',
    title: 'Blocked people',
    summary: 'Who you have blocked in the community',
    icon: 'block',
    group: 'account',
    keywords: ['block', 'mute', 'report', 'hide'],
  },
  {
    href: '/legal/terms',
    title: 'Terms of use',
    summary: 'The rules of using Agronavis',
    icon: 'gavel',
    group: 'account',
    keywords: ['legal', 'agreement', 'conditions'],
  },
  {
    href: '/legal/privacy',
    title: 'Privacy policy',
    summary: 'What is collected and who receives it',
    icon: 'privacy-tip',
    group: 'account',
    keywords: ['data', 'personal', 'gdpr', 'dpdp', 'collect'],
  },
  {
    href: '/legal/security',
    title: 'Security policy',
    summary: 'How to report a vulnerability',
    icon: 'security',
    group: 'account',
    keywords: ['vulnerability', 'disclosure', 'bug bounty'],
  },
];
