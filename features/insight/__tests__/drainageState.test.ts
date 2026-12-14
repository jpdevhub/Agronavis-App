import { drainageState } from '../cardState';

describe('drainageState', () => {
  it('returns no-field when no active field is selected', () => {
    expect(
      drainageState({
        hasField: false,
        isLoading: false,
        available: true,
        latest: null,
        drainageEventCount: 0,
      }).kind,
    ).toBe('no-field');
  });

  it('returns no-data when no Sentinel-1 pass has been recorded yet', () => {
    expect(
      drainageState({
        hasField: true,
        isLoading: false,
        available: true,
        latest: null,
        drainageEventCount: 0,
      }).kind,
    ).toBe('no-data');
  });

  it('formats flooded and drained states accurately', () => {
    const state = drainageState({
      hasField: true,
      isLoading: false,
      available: true,
      latest: { date: '2026-12-10', waterFlag: 'drained' },
      drainageEventCount: 2,
    });
    expect(state.kind).toBe('ready');
    expect(state.waterLabel).toBe('Drained');
    expect(state.drainageEventCount).toBe(2);
    expect(state.measuredOn).toBe('2026-12-10');
  });
});
