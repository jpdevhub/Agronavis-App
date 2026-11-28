import { CONTENT_MAX_WIDTH, cappedHeight, isExpandedWidth } from '../layout';

describe('isExpandedWidth', () => {
  it('leaves portrait phones alone', () => {
    expect(isExpandedWidth(360)).toBe(false);
    expect(isExpandedWidth(411)).toBe(false);
  });

  it('counts a phone on its side and a tablet as expanded', () => {
    expect(isExpandedWidth(891)).toBe(true);
    expect(isExpandedWidth(1280)).toBe(true);
  });

  it('takes 600 as the boundary itself', () => {
    expect(isExpandedWidth(599)).toBe(false);
    expect(isExpandedWidth(600)).toBe(true);
  });
});

describe('the content clamp', () => {
  // The point of the clamp is that the portrait layouts the design was tuned
  // against do not move. Any phone width must stay below it.
  it.each([320, 360, 390, 411, 428])('is inert at %ipx', (width) => {
    expect(width).toBeLessThan(CONTENT_MAX_WIDTH);
  });
});

describe('cappedHeight', () => {
  it('uses the aspect when height is plentiful', () => {
    // Portrait: 411 wide, 914 tall. 411 * 1.1 = 452, and 60% of 914 is 548,
    // so the shape wins and nothing changes.
    expect(cappedHeight(411, 914, 1.1)).toBe(452);
  });

  it('gives up the aspect rather than overflow a landscape window', () => {
    // Landscape: the same device turned over. 891 * 1.1 would be 980 on a
    // 411-tall window — taller than the screen it sits in.
    expect(cappedHeight(891, 411, 1.1)).toBe(246);
  });

  it('never exceeds the fraction of the window it was given', () => {
    for (const [w, h] of [[360, 780], [891, 411], [1280, 800], [600, 600]]) {
      expect(cappedHeight(w, h, 1.1)).toBeLessThanOrEqual(h * 0.6);
    }
  });

  it('honours a fraction passed in', () => {
    expect(cappedHeight(1000, 400, 1.1, 0.9)).toBe(360);
  });
});
