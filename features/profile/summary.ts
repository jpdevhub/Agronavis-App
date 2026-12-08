import { daysLeft, type Scheme } from '@/features/schemes/types';

/**
 * The three numbers at the top of a farmer's own page.
 *
 * All of them are counted from what the app already holds, so none can be
 * stale against the farm screens or claim ground that is not mapped.
 */

/**
 * India's cropping seasons.
 *
 * Rabi is sown after the monsoon and harvested in spring, Kharif runs with
 * the monsoon, and Zaid is the short summer window between them. The months
 * are the conventional boundaries rather than anything a farmer in a given
 * district would swear by — the label is there to say which planting the
 * count refers to, not to schedule work.
 */
export function seasonOf(date: Date): 'Rabi' | 'Kharif' | 'Zaid' {
  const month = date.getMonth() + 1;
  if (month >= 10 || month <= 3) return 'Rabi';
  if (month >= 6 && month <= 9) return 'Kharif';
  return 'Zaid';
}

export interface ProfileStats {
  fields: number;
  acres: number;
  crops: number;
  season: 'Rabi' | 'Kharif' | 'Zaid';
}

export function profileStats(
  fields: { areaAcres: number }[] | undefined,
  activeCropsByField: Record<string, string>,
  now = new Date(),
): ProfileStats {
  const mapped = fields ?? [];
  const acres = mapped.reduce((sum, f) => sum + (Number.isFinite(f.areaAcres) ? f.areaAcres : 0), 0);
  return {
    fields: mapped.length,
    // One decimal: a farmer knows their holding to the bigha, and trailing
    // digits from a polygon area read as false precision.
    acres: Math.round(acres * 10) / 10,
    crops: Object.keys(activeCropsByField).length,
    season: seasonOf(now),
  };
}

/**
 * The schemes worth surfacing on the profile, soonest deadline first.
 *
 * Deliberately not called "my schemes": nothing here knows what anyone has
 * enrolled in. These are the ones closing soonest from a directory that is
 * the same for everyone, and the labels say so.
 */
export function closingSoon(schemes: Scheme[], max = 2, now = new Date()): Scheme[] {
  return schemes
    .filter((s) => daysLeft(s, now) !== null)
    .sort((a, b) => (daysLeft(a, now) ?? 0) - (daysLeft(b, now) ?? 0))
    .slice(0, max);
}

/**
 * A phone number with the middle hidden.
 *
 * Enough to recognise it as yours, not enough to be read off a shoulder. The
 * last two digits are what people check against.
 */
export function maskPhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 7) return phone?.trim() || 'Not set';

  // An Indian mobile is the last ten digits; anything before it is the country
  // code. Keeping the first half of the number visible is what makes it
  // recognisable as yours — the hidden part is the half worth hiding.
  const local = digits.slice(-10);
  const country = digits.slice(0, digits.length - local.length);
  const shown = local.slice(0, Math.max(1, local.length - 5));
  return `${country ? `+${country} ` : ''}${shown} •••${local.slice(-2)}`;
}
