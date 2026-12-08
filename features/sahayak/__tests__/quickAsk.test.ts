import { quickAsk, type QuickAskInput } from '../quickAsk';

const base: QuickAskInput = {
  fieldName: 'Kolkata',
  cropName: 'bitter gourd',
  areaAcres: 20.25,
  vigourChangePct: null,
  nitrogen: 'Medium',
  waterDeficitMm: null,
};

describe('what Sahayak offers to answer', () => {
  it('leads with vigour when it has actually moved', () => {
    const { contextLine, suggestions } = quickAsk({ ...base, vigourChangePct: -8 });
    expect(contextLine).toContain('fell 8%');
    expect(suggestions[0]).toBe('Why is crop vigour falling?');
  });

  it('ignores a change too small to mean anything', () => {
    const { suggestions } = quickAsk({ ...base, vigourChangePct: -2 });
    expect(suggestions).not.toContain('Why is crop vigour falling?');
  });

  it('offers urea only when nitrogen is low, and sizes it to the field', () => {
    const low = quickAsk({ ...base, nitrogen: 'Low' });
    expect(low.suggestions).toContain('How much urea for 20 acres of bitter gourd?');
    const ok = quickAsk({ ...base, nitrogen: 'High' });
    expect(ok.suggestions.join(' ')).not.toContain('urea');
  });

  it('says what it knows when nothing is wrong', () => {
    expect(quickAsk(base).contextLine).toContain('bitter gourd');
  });

  it('still offers something on a farm with no field', () => {
    const { contextLine, suggestions } = quickAsk({
      fieldName: null, cropName: null, areaAcres: null,
      vigourChangePct: null, nitrogen: 'N/A', waterDeficitMm: null,
    });
    expect(contextLine).toBeNull();
    expect(suggestions.length).toBeGreaterThan(0);
  });

  it('never offers more than three', () => {
    const { suggestions } = quickAsk({ ...base, vigourChangePct: -20, nitrogen: 'Low', waterDeficitMm: 12 });
    expect(suggestions).toHaveLength(3);
  });
});
