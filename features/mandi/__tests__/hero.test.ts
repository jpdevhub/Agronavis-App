import type { DashboardPrice, MandiPrice } from '@agronavis/shared-types';
import {
  changeInRupees, mandiNames, movesByCommodity, placeLabel, sourceNote, splitQuotes, toQuote,
} from '../hero';

function row(partial: Partial<MandiPrice> & { commodity: string }): MandiPrice {
  return {
    variety: 'Common',
    state: 'West Bengal',
    district: 'Hooghly',
    market: '',
    minPrice: 1050,
    maxPrice: 1320,
    modalPrice: 1180,
    unit: 'Quintal',
    marketsReporting: 14,
    markets: [],
    arrivalDate: '2026-11-17',
    ...partial,
  };
}

function move(commodity: string, changePct: number, trend: DashboardPrice['trend']): DashboardPrice {
  return { commodity, price: 0, unit: 'Quintal', market: '', trend, changePct, arrivalDate: '' };
}

describe('splitQuotes', () => {
  const rows = [
    row({ commodity: 'Wheat', marketsReporting: 9 }),
    row({ commodity: 'Potato', marketsReporting: 14 }),
    row({ commodity: 'Mustard', marketsReporting: 6 }),
  ];

  it('leads with the crop the farmer is growing, wherever it sits', () => {
    const { lead, others } = splitQuotes(rows, [], [{ crop: 'Mustard', field: 'River plot' }]);
    expect(lead?.commodity).toBe('Mustard');
    expect(lead?.grownOn).toBe('River plot');
    expect(others.map((o) => o.commodity)).toEqual(['Wheat', 'Potato']);
  });

  it('matches a crop name whatever its casing or padding', () => {
    const { lead } = splitQuotes(rows, [], [{ crop: '  potato ', field: 'North field' }]);
    expect(lead?.commodity).toBe('Potato');
    expect(lead?.grownOn).toBe('North field');
  });

  it('falls back to the best-reported row when no crop of theirs is quoted', () => {
    const { lead, others } = splitQuotes(rows, [], [{ crop: 'Jute', field: 'Pond side' }]);
    // 14 mandis behind Potato, against 9 and 6.
    expect(lead?.commodity).toBe('Potato');
    expect(lead?.grownOn).toBeNull();
    expect(others).toHaveLength(2);
  });

  it('leads on the first match when a farmer grows two quoted crops', () => {
    const { lead } = splitQuotes(rows, [], [
      { crop: 'Mustard', field: 'River plot' },
      { crop: 'Wheat', field: 'North field' },
    ]);
    expect(lead?.commodity).toBe('Wheat');
  });

  it('has nothing to lead with when nothing is quoted', () => {
    expect(splitQuotes([], [], [])).toEqual({ lead: null, others: [] });
  });

  it('never drops or repeats a row', () => {
    const { lead, others } = splitQuotes(rows, [], [{ crop: 'Mustard', field: 'f' }]);
    const names = [lead!.commodity, ...others.map((o) => o.commodity)].sort();
    expect(names).toEqual(['Mustard', 'Potato', 'Wheat']);
  });
});

describe('the day move, which comes from the other feed', () => {
  it('attaches to the row it names', () => {
    const moves = movesByCommodity([move('Potato', 3.5, 'up')]);
    const quote = toQuote(row({ commodity: 'Potato' }), moves);
    expect(quote.changePct).toBe(3.5);
    expect(quote.direction).toBe('up');
  });

  it('leaves a row the feed says nothing about silent, not flat', () => {
    // Null, not zero: "no change reported" and "unchanged" are different claims.
    const quote = toQuote(row({ commodity: 'Jute' }), movesByCommodity([]));
    expect(quote.changePct).toBeNull();
    expect(quote.direction).toBeNull();
  });

  it('matches across the casing the two feeds disagree on', () => {
    const moves = movesByCommodity([move('POTATO', 1, 'up')]);
    expect(toQuote(row({ commodity: 'Potato' }), moves).direction).toBe('up');
  });
});

describe('changeInRupees', () => {
  it('turns a percentage into the money it is worth', () => {
    // 1180 after a 3.5% rise means about 40 rupees.
    const quote = toQuote(row({ commodity: 'Potato', modalPrice: 1180 }), movesByCommodity([move('Potato', 3.5, 'up')]));
    expect(changeInRupees(quote)).toBe(40);
  });

  it('signs a fall negative', () => {
    const quote = toQuote(row({ commodity: 'Potato', modalPrice: 6120 }), movesByCommodity([move('Potato', -0.8, 'down')]));
    expect(changeInRupees(quote)!).toBeLessThan(0);
  });

  it('says nothing where there is no move, or it rounds to nothing', () => {
    expect(changeInRupees(toQuote(row({ commodity: 'Potato' }), movesByCommodity([])))).toBeNull();
    const flat = toQuote(row({ commodity: 'Potato' }), movesByCommodity([move('Potato', 0, 'stable')]));
    expect(changeInRupees(flat)).toBeNull();
  });
});

describe('a row from an API older than this app', () => {
  it('is sorted rather than crashing the screen', () => {
    const old = { ...row({ commodity: 'Potato' }), commodity: undefined as unknown as string };
    expect(() => splitQuotes([old], [], [{ crop: 'Potato', field: 'f' }])).not.toThrow();
  });

  it('comes back with strings the screen can draw', () => {
    const old = {
      ...row({ commodity: 'Potato' }),
      commodity: undefined as unknown as string,
      unit: '' as string,
    };
    const { lead } = splitQuotes([old], [], []);
    // Both are called on directly while rendering — charAt and toLowerCase.
    expect(typeof lead!.commodity).toBe('string');
    expect(lead!.unit).toBe('quintal');
  });
});

describe('sourceNote', () => {
  it('names Agmarknet and counts the mandis behind the figure', () => {
    expect(sourceNote('agmarknet_district', 14)).toBe('14 mandis reported today · Agmarknet');
    expect(sourceNote('agmarknet_state', 1)).toBe('1 mandi reported today · Agmarknet');
  });

  it('says a cached figure is cached', () => {
    expect(sourceNote('cache', 8)).toBe('8 mandis reported today · last synced');
  });

  it('claims no source when none answered', () => {
    expect(sourceNote('none', 0)).toBe('No mandi reported today');
    expect(sourceNote(undefined, 3)).toBe('3 mandis reported today');
  });
});

describe('placeLabel', () => {
  it('names the district when the district is what answered', () => {
    expect(placeLabel('agmarknet_district', 'West Bengal', 'Hooghly')).toBe('Hooghly, West Bengal');
  });

  it('does not put the asked-for district on a state-wide median', () => {
    // The API echoes the requested district even when it fell back to the
    // state, so a label built from it would claim Hooghly measured this.
    expect(placeLabel('agmarknet_state', 'West Bengal', 'Hooghly')).toBe('West Bengal · all districts');
  });

  it('says a cached figure is cached, and only names a district it has', () => {
    expect(placeLabel('cache', 'Punjab', 'Ludhiana')).toBe('Ludhiana, Punjab · last synced');
    // The mirror widens to the state when a district has no rows — the feed
    // files under market towns, so West Bengal has Siliguri but no Kolkata.
    // The API blanks the district when it widens, and this must follow it.
    expect(placeLabel('cache', 'West Bengal', '')).toBe('West Bengal · last synced');
  });

  it('falls back to the state alone when nothing answered', () => {
    expect(placeLabel('none', 'Bihar', 'Patna')).toBe('Bihar');
    expect(placeLabel(undefined, 'Bihar', '')).toBe('Bihar');
  });

  it('drops a district that is only whitespace', () => {
    expect(placeLabel('agmarknet_district', 'Assam', '   ')).toBe('Assam');
  });
});

describe('mandiNames', () => {
  it('names them, since a farmer carting a crop needs the name', () => {
    expect(mandiNames(['Sheoraphuli', 'Tarakeswar'])).toBe('Sheoraphuli · Tarakeswar');
  });

  it('counts the rest once the line would not fit', () => {
    expect(mandiNames(['A', 'B', 'C', 'D', 'E'])).toBe('A · B · C +2 more');
  });

  it('says nothing when the feed named none', () => {
    expect(mandiNames([])).toBeNull();
    expect(mandiNames(['', ''])).toBeNull();
  });
});
