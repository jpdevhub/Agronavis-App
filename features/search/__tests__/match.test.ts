import { matchDestinations } from '../match';
import { DESTINATIONS } from '../destinations';

/**
 * Search is the only way to reach some screens without knowing the
 * navigation, so the test that matters is that nothing is unreachable and
 * that the obvious word finds the obvious screen.
 */
describe('finding a screen', () => {
  it('lists every destination when nothing is typed', () => {
    expect(matchDestinations('')).toHaveLength(DESTINATIONS.length);
    expect(matchDestinations('   ')).toHaveLength(DESTINATIONS.length);
  });

  it('every destination has a route, a summary and keywords', () => {
    for (const d of DESTINATIONS) {
      expect(d.href.startsWith('/')).toBe(true);
      expect(d.summary.length).toBeGreaterThan(8);
      expect(d.keywords.length).toBeGreaterThan(0);
    }
  });

  it('puts the screen a word belongs to first', () => {
    // "Soil health" also mentions water-adjacent words in its keywords.
    expect(matchDestinations('water')[0].title).toBe('Water and irrigation');
    expect(matchDestinations('price')[0].title).toBe('Live mandi');
    expect(matchDestinations('urea')[0].title).toBe('Soil health');
    expect(matchDestinations('disease')[0].title).toBe('Scan a leaf');
  });

  it('finds a screen by a word it never uses itself', () => {
    expect(matchDestinations('parali').map((d) => d.title)).toContain('Crop burning');
    expect(matchDestinations('bhav').map((d) => d.title)).toContain('Live mandi');
    expect(matchDestinations('yojana').map((d) => d.title)).toContain('Government schemes');
  });

  it('ignores case and surrounding space', () => {
    expect(matchDestinations('  SOIL  ')[0].title).toBe('Soil health');
  });

  it('returns nothing rather than everything for a word it does not know', () => {
    expect(matchDestinations('zzzz')).toHaveLength(0);
  });
});
