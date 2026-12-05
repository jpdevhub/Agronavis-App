import type { AppNotification } from '@agronavis/shared-types';
import { categoryChips, categoryOf, groupAlerts, needsAction } from '../grouping';

const now = new Date(2026, 11, 5, 10, 0);
const at = (days: number, hour = 9) =>
  new Date(2026, 11, 5 - days, hour).toISOString();

const alert = (over: Partial<AppNotification> = {}): AppNotification => ({
  id: Math.random().toString(36).slice(2),
  title: 'Something',
  body: '',
  type: 'weather',
  severity: 'low',
  data: null,
  read: true,
  createdAt: at(0),
  ...over,
});

describe('categoryOf', () => {
  it.each([
    ['disease_risk', 'alerts'],
    ['stubble_fire', 'alerts'],
    ['fertiliser_due', 'crop'],
    ['satellite_vigour', 'crop'],
    ['mandi_price', 'prices'],
    ['scheme_deadline', 'schemes'],
    ['community_reply', 'community'],
  ])('puts %s under %s', (type, expected) => {
    expect(categoryOf(type)).toBe(expected);
  });

  it('leaves a type it does not know uncategorised rather than guessing', () => {
    expect(categoryOf('something_new')).toBeNull();
  });
});

describe('needsAction', () => {
  it('is what is unread and urgent', () => {
    expect(needsAction(alert({ read: false, severity: 'critical' }))).toBe(true);
    expect(needsAction(alert({ read: false, severity: 'high' }))).toBe(true);
  });

  it('is not something already seen, however urgent it was', () => {
    expect(needsAction(alert({ read: true, severity: 'critical' }))).toBe(false);
  });

  it('is not a low-severity note, however new', () => {
    expect(needsAction(alert({ read: false, severity: 'low' }))).toBe(false);
  });
});

describe('groupAlerts', () => {
  /**
   * The reason this is not a sort by date. A warning that still needs acting
   * on belongs at the top however long it has sat there.
   */
  it('keeps what needs action above anything newer', () => {
    const sections = groupAlerts(
      [
        alert({ title: 'Price', createdAt: at(0) }),
        alert({ title: 'Disease', read: false, severity: 'high', createdAt: at(3) }),
      ],
      'all',
      now,
    );
    expect(sections[0].title).toContain('NEEDS ACTION');
    expect(sections[0].alerts[0].title).toBe('Disease');
  });

  it('counts the new ones in the heading', () => {
    const sections = groupAlerts(
      [
        alert({ read: false, severity: 'high' }),
        alert({ read: false, severity: 'critical' }),
      ],
      'all',
      now,
    );
    expect(sections[0].title).toBe('NEEDS ACTION · 2 NEW');
  });

  it('files the rest by when they happened', () => {
    const sections = groupAlerts(
      [
        alert({ title: 'T', createdAt: at(0) }),
        alert({ title: 'Y', createdAt: at(1) }),
        alert({ title: 'W', createdAt: at(4) }),
        alert({ title: 'O', createdAt: at(30) }),
      ],
      'all',
      now,
    );
    expect(sections.map((s) => s.title)).toEqual([
      'EARLIER TODAY', 'YESTERDAY', 'THIS WEEK', 'OLDER',
    ]);
  });

  it('shows newest first inside a section', () => {
    const sections = groupAlerts(
      [
        alert({ title: 'early', createdAt: at(0, 6) }),
        alert({ title: 'late', createdAt: at(0, 9) }),
      ],
      'all',
      now,
    );
    expect(sections[0].alerts.map((a) => a.title)).toEqual(['late', 'early']);
  });

  it('filters to one category', () => {
    const sections = groupAlerts(
      [alert({ type: 'mandi_price' }), alert({ type: 'disease_risk' })],
      'prices',
      now,
    );
    expect(sections.flatMap((s) => s.alerts)).toHaveLength(1);
  });

  it('drops empty sections rather than showing a bare heading', () => {
    expect(groupAlerts([alert()], 'all', now).map((s) => s.title)).toEqual(['EARLIER TODAY']);
  });

  it('survives a date it cannot read', () => {
    const sections = groupAlerts([alert({ createdAt: 'not a date' })], 'all', now);
    expect(sections.flatMap((s) => s.alerts)).toHaveLength(1);
  });
});

describe('categoryChips', () => {
  it('keeps every category on screen', () => {
    const chips = categoryChips([{ type: 'weather_alert' }]);
    expect(chips.map((c) => c.key)).toEqual(['all', 'alerts', 'crop', 'prices', 'schemes', 'community']);
  });

  it('counts what is behind each one, and zero for the rest', () => {
    const mixed = [{ type: 'weather_alert' }, { type: 'storm' }, { type: 'irrigation' }];
    const by = Object.fromEntries(categoryChips(mixed).map((c) => [c.key, c.count]));
    expect(by).toMatchObject({ all: 3, alerts: 2, crop: 1, prices: 0, schemes: 0, community: 0 });
  });

  it('counts an uncategorised type under All only', () => {
    const chips = categoryChips([{ type: 'welcome' }, { type: 'sahayak' }]);
    expect(chips.find((c) => c.key === 'all')?.count).toBe(2);
    expect(chips.filter((c) => c.key !== 'all').every((c) => c.count === 0)).toBe(true);
  });
});
