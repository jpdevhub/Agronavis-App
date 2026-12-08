/**
 * Government schemes a farmer can apply to.
 *
 * The screens are built against this shape, not against a server: there is
 * no schemes module in the API yet and no sourced feed of real ones. The
 * seed below is the handful whose terms are published and stable enough to
 * state, so the screens are real rather than placeholder — but nothing here
 * is personalised, and `matchedFor` is deliberately absent until something
 * can actually decide it.
 */

export interface Scheme {
  id: string;
  /** Short name as a farmer would recognise it. */
  name: string;
  /** The full name, for the detail screen. */
  fullName: string;
  /** One line a farmer can act on. */
  summary: string;
  category: 'insurance' | 'credit' | 'subsidy' | 'income';
  /** What the farmer pays, where there is a premium. */
  farmerShare: string | null;
  /** ISO date the window closes, when one is published. */
  closesOn: string | null;
  /** Who it is for, in the scheme's own terms. */
  eligibility: string[];
  /** What to take to the application. */
  documents: string[];
  /** The scheme's own page. Never a third party's summary of it. */
  officialUrl: string;
}

/** Days until the window closes, or null when there is no published date. */
export function daysLeft(scheme: Scheme, now = new Date()): number | null {
  if (!scheme.closesOn) return null;
  const close = new Date(`${scheme.closesOn}T00:00:00`);
  if (Number.isNaN(close.getTime())) return null;
  const days = Math.ceil((close.getTime() - now.getTime()) / 86_400_000);
  return days < 0 ? null : days;
}
