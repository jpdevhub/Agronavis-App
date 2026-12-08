/**
 * Which deep links are allowed to carry a session.
 *
 * Supabase sends email confirmation as a link with the tokens in the hash,
 * and the app used to accept them from a link on any path at all. That made
 * `agronavis://anything#access_token=…&refresh_token=…` — a string anybody
 * can put in a message — enough to sign a farmer into the sender's account
 * without a word on screen, with everything they entered afterwards going
 * there.
 *
 * Only the path the confirmation mail actually uses is honoured now.
 */

/** The one path a session may arrive on. */
export const AUTH_CALLBACK_PATH = 'auth/callback';

/**
 * Whether this is the confirmation link's own path.
 *
 * Compared segment by segment rather than with `includes`, which would have
 * let `agronavis://x/auth/callback-evil` and `https://evil.test/?u=auth/callback`
 * through. The query string is dropped first: it is attacker-chosen too.
 */
export function isAuthCallback(url: string | null | undefined): boolean {
  if (!url) return false;

  const withoutQuery = url.split('?')[0]!;
  // Everything after the scheme, however the scheme was written:
  // agronavis://auth/callback, https://host/auth/callback, agronavis:/auth/callback.
  const afterScheme = withoutQuery.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/{0,2}/, '');

  const segments = afterScheme.split('/').filter(Boolean).map((s) => s.toLowerCase());
  const wanted = AUTH_CALLBACK_PATH.split('/');

  // The path has to END with the callback segments, so a host in front is
  // fine and a longer tail is not.
  if (segments.length < wanted.length) return false;
  return wanted.every((part, i) => segments[segments.length - wanted.length + i] === part);
}
