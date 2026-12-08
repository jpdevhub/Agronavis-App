import { asShares, dominantBand, isCloseCall } from '../SpreadRow';

/**
 * The Soil Health Card publishes sample counts, not percentages.
 *
 * Treating them as shares printed "Medium 19405%" on a West Bengal district
 * and made the close-call test fire on sample size rather than on how close
 * the bands actually were. These pin the conversion.
 */
describe('reading a nutrient spread', () => {
  // A real West Bengal row: 34,791 samples.
  const bengal = { high: 199, medium: 19405, low: 15187 };

  it('turns counts into shares that sum to a hundred', () => {
    const shares = asShares(bengal);
    expect(Math.round(shares.high)).toBe(1);
    expect(Math.round(shares.medium)).toBe(56);
    expect(Math.round(shares.low)).toBe(44);
    expect(shares.high + shares.medium + shares.low).toBeCloseTo(100, 6);
  });

  it('never reports a share above a hundred', () => {
    for (const spread of [bengal, { high: 0, medium: 0, low: 157 }, { high: 5, medium: 5, low: 5 }]) {
      const shares = asShares(spread);
      for (const v of Object.values(shares)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });

  it('survives a district with no samples at all', () => {
    expect(asShares({ high: 0, medium: 0, low: 0 })).toEqual({ high: 0, medium: 0, low: 0 });
  });

  it('names the band holding most samples', () => {
    expect(dominantBand(bengal)).toBe('medium');
    expect(dominantBand({ high: 0, medium: 0, low: 157 })).toBe('low');
  });

  describe('close call', () => {
    it('is judged on percentage points, not sample counts', () => {
      // 56% against 44% — twelve points apart, so not a close call, even
      // though the counts differ by four thousand.
      expect(isCloseCall(bengal)).toBe(false);
    });

    it('fires when the top two bands are within ten points', () => {
      expect(isCloseCall({ high: 100, medium: 4800, low: 5100 })).toBe(true);
    });

    it('does not fire merely because a district is small', () => {
      // Counts differ by 2 — under the old rule this read as a close call.
      expect(isCloseCall({ high: 0, medium: 1, low: 2031 })).toBe(false);
    });
  });
});
