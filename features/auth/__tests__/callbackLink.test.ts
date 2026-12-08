import { AUTH_CALLBACK_PATH, isAuthCallback } from '../callbackLink';

describe('isAuthCallback', () => {
  it('accepts the confirmation link the mail actually sends', () => {
    expect(isAuthCallback('agronavis://auth/callback')).toBe(true);
    expect(isAuthCallback('agronavis://auth/callback?type=signup')).toBe(true);
    expect(isAuthCallback('https://agronavis.app/auth/callback')).toBe(true);
  });

  it('ignores a link on any other path', () => {
    // The whole finding: a link anybody can send carried a session.
    expect(isAuthCallback('agronavis://')).toBe(false);
    expect(isAuthCallback('agronavis://dashboard')).toBe(false);
    expect(isAuthCallback('agronavis://scan/result')).toBe(false);
  });

  it('is not fooled by a path that merely contains the words', () => {
    expect(isAuthCallback('agronavis://auth/callback-evil')).toBe(false);
    expect(isAuthCallback('agronavis://auth/callback/extra')).toBe(false);
    expect(isAuthCallback('agronavis://notauth/callback')).toBe(false);
  });

  it('ignores the query string, which the sender also chooses', () => {
    expect(isAuthCallback('https://evil.test/?next=auth/callback')).toBe(false);
    expect(isAuthCallback('agronavis://home?u=auth/callback')).toBe(false);
  });

  it('reads the path however the scheme was written', () => {
    expect(isAuthCallback('agronavis:/auth/callback')).toBe(true);
    expect(isAuthCallback('agronavis:auth/callback')).toBe(true);
    expect(isAuthCallback('AGRONAVIS://AUTH/CALLBACK')).toBe(true);
  });

  it('says no to nothing at all', () => {
    expect(isAuthCallback(null)).toBe(false);
    expect(isAuthCallback(undefined)).toBe(false);
    expect(isAuthCallback('')).toBe(false);
  });

  it('names the path once, so the link and the check cannot drift', () => {
    expect(AUTH_CALLBACK_PATH).toBe('auth/callback');
  });
});
