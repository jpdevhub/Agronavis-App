import { compassName } from '../FireCompass';

/**
 * The bearing is the whole point of the fire screen — a fire upwind matters
 * and the same fire downwind does not — so the wording has to be right at
 * the boundaries, including the wrap through north.
 */
describe('naming a bearing', () => {
  it('names the cardinals', () => {
    expect(compassName(0)).toBe('north');
    expect(compassName(90)).toBe('east');
    expect(compassName(180)).toBe('south');
    expect(compassName(270)).toBe('west');
  });

  it('names the diagonals', () => {
    expect(compassName(45)).toBe('north-east');
    expect(compassName(315)).toBe('north-west');
  });

  it('wraps through north rather than falling off the end', () => {
    expect(compassName(360)).toBe('north');
    expect(compassName(350)).toBe('north');
    expect(compassName(-45)).toBe('north-west');
    expect(compassName(720)).toBe('north');
  });

  it('rounds to the nearest point', () => {
    expect(compassName(22)).toBe('north');
    expect(compassName(23)).toBe('north-east');
  });
});
