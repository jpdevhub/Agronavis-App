/**
 * The wave is geometry, so what matters is that the filled length tracks the
 * value and nothing is drawn outside the bar. A progress bar that overruns
 * its width is the one bug a farmer would actually see.
 */
const sample = (value: number, width = 200, amplitude = 3.5, wavelength = 22, height = 16) => {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const mid = height / 2;
  const end = width * clamped;
  const pts: [number, number][] = [];
  for (let x = 0; x <= end; x += 2) {
    pts.push([x, mid + amplitude * Math.sin((x / wavelength) * 2 * Math.PI)]);
  }
  return { clamped, end, pts };
};

describe('wavy progress geometry', () => {
  it('fills in proportion to the value', () => {
    expect(sample(0.5).end).toBe(100);
    expect(sample(0.25).end).toBe(50);
  });

  it('clamps a value outside 0..1 instead of drawing past the end', () => {
    expect(sample(1.8).end).toBe(200);
    expect(sample(-3).end).toBe(0);
    expect(sample(Number.NaN).end).toBe(0);
  });

  it('keeps the wave inside the bar', () => {
    const { pts } = sample(1);
    for (const [x, y] of pts) {
      expect(x).toBeLessThanOrEqual(200);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(16);
    }
  });

  it('draws nothing at zero', () => {
    expect(sample(0).pts).toHaveLength(1);
  });

  it('crests once per wavelength', () => {
    const { pts } = sample(1, 220);
    const crests = pts.filter(([, y], i) => i > 0 && i < pts.length - 1 && y < pts[i - 1][1] && y < pts[i + 1][1]);
    // 220px at a 22px wavelength is ten full cycles.
    expect(crests.length).toBe(10);
  });
});
