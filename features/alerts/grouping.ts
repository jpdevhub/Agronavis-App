import type { AppNotification } from '@agronavis/shared-types';

/**
 * Alerts, sorted the way a farmer reads them.
 *
 * Not newest-first. Something that still needs doing belongs at the top
 * however long it has sat there, and a price change from this morning does
 * not displace a disease warning from yesterday. Everything else falls into
 * when it happened, because that is the only question left about it.
 */

export type Category = 'all' | 'alerts' | 'crop' | 'prices' | 'schemes' | 'community';

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'alerts', label: 'Alerts' },
  { key: 'crop', label: 'Crop care' },
  { key: 'prices', label: 'Prices' },
  { key: 'schemes', label: 'Schemes' },
  { key: 'community', label: 'Community' },
];

/** Which bucket a type falls in. Unknown types stay visible under "All". */
export function categoryOf(type: string): Exclude<Category, 'all'> | null {
  const t = type.toLowerCase();
  if (/(disease|fungal|pest|fire|stubble|storm|weather|frost)/.test(t)) return 'alerts';
  if (/(fertilis|fertiliz|irrigat|water|sow|harvest|task|vigour|satellite|crop)/.test(t)) return 'crop';
  if (/(mandi|price|market)/.test(t)) return 'prices';
  if (/(scheme|subsid|insur)/.test(t)) return 'schemes';
  if (/(community|reply|post|comment)/.test(t)) return 'community';
  return null;
}

/** An alert that is asking for something, rather than reporting it. */
export function needsAction(alert: AppNotification): boolean {
  return !alert.read && (alert.severity === 'critical' || alert.severity === 'high');
}

export interface Section {
  title: string;
  alerts: AppNotification[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function groupAlerts(
  alerts: AppNotification[],
  category: Category,
  now = new Date(),
): Section[] {
  const visible =
    category === 'all' ? alerts : alerts.filter((a) => categoryOf(a.type) === category);

  const today = startOfDay(now.getTime());
  const action: AppNotification[] = [];
  const earlier: AppNotification[] = [];
  const yesterday: AppNotification[] = [];
  const week: AppNotification[] = [];
  const older: AppNotification[] = [];

  for (const alert of visible) {
    if (needsAction(alert)) {
      action.push(alert);
      continue;
    }
    const at = startOfDay(new Date(alert.createdAt).getTime());
    if (Number.isNaN(at) || at >= today) earlier.push(alert);
    else if (at >= today - DAY_MS) yesterday.push(alert);
    else if (at >= today - 7 * DAY_MS) week.push(alert);
    else older.push(alert);
  }

  const newest = (a: AppNotification, b: AppNotification) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

  const unreadCount = action.filter((a) => !a.read).length;

  return [
    { title: unreadCount ? `NEEDS ACTION · ${unreadCount} NEW` : 'NEEDS ACTION', alerts: action.sort(newest) },
    { title: 'EARLIER TODAY', alerts: earlier.sort(newest) },
    { title: 'YESTERDAY', alerts: yesterday.sort(newest) },
    { title: 'THIS WEEK', alerts: week.sort(newest) },
    { title: 'OLDER', alerts: older.sort(newest) },
  ].filter((section) => section.alerts.length > 0);
}

/**
 * The chip row, with what each one holds.
 *
 * Every category stays on screen — the row is how a farmer learns the app
 * sorts alerts at all — but a chip with nothing behind it is dimmed and inert
 * rather than opening onto an empty list.
 */
export function categoryChips(
  notifications: { type: string }[],
): { key: Category; label: string; count: number }[] {
  const counts = new Map<Category, number>();
  for (const n of notifications) {
    const c = categoryOf(n.type);
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return CATEGORIES.map((c) => ({
    ...c,
    count: c.key === 'all' ? notifications.length : (counts.get(c.key) ?? 0),
  }));
}
