import type { Scheme } from '@/features/schemes/types';
import { closingSoon, maskPhone, profileStats, seasonOf } from '../summary';

const AT = (iso: string) => new Date(`${iso}T09:00:00`);

function scheme(id: string, closesOn: string | null): Scheme {
  return {
    id,
    name: id,
    fullName: id,
    summary: '',
    category: 'subsidy',
    farmerShare: null,
    closesOn,
    eligibility: [],
    documents: [],
    officialUrl: 'https://example.gov.in',
  };
}

describe('seasonOf', () => {
  it('puts the post-monsoon sowing in Rabi, across the year boundary', () => {
    expect(seasonOf(AT('2026-10-15'))).toBe('Rabi');
    expect(seasonOf(AT('2026-12-06'))).toBe('Rabi');
    expect(seasonOf(AT('2027-03-31'))).toBe('Rabi');
  });

  it('puts the monsoon sowing in Kharif', () => {
    expect(seasonOf(AT('2026-06-01'))).toBe('Kharif');
    expect(seasonOf(AT('2026-09-30'))).toBe('Kharif');
  });

  it('leaves the short summer window as Zaid', () => {
    expect(seasonOf(AT('2026-04-10'))).toBe('Zaid');
    expect(seasonOf(AT('2026-05-20'))).toBe('Zaid');
  });

  it('covers every month', () => {
    const seasons = Array.from({ length: 12 }, (_, m) =>
      seasonOf(new Date(2026, m, 15)),
    );
    expect(seasons.filter(Boolean)).toHaveLength(12);
  });
});

describe('profileStats', () => {
  it('counts the fields and their ground', () => {
    const stats = profileStats([{ areaAcres: 2.25 }, { areaAcres: 4.1 }], {}, AT('2026-12-06'));
    expect(stats.fields).toBe(2);
    expect(stats.acres).toBe(6.4);
  });

  it('rounds to one decimal rather than carrying polygon precision', () => {
    const stats = profileStats([{ areaAcres: 1.23456 }, { areaAcres: 2.11111 }], {});
    expect(stats.acres).toBe(3.3);
  });

  it('counts one crop per field, as the farm screens do', () => {
    const stats = profileStats([], { f1: 'Wheat', f2: 'Potato' });
    expect(stats.crops).toBe(2);
  });

  it('reads zero for a farmer with nothing mapped yet', () => {
    expect(profileStats(undefined, {})).toMatchObject({ fields: 0, acres: 0, crops: 0 });
  });

  it('ignores an area that is not a number', () => {
    // A field whose polygon failed to measure must not make the total NaN.
    const stats = profileStats([{ areaAcres: NaN }, { areaAcres: 3 }], {});
    expect(stats.acres).toBe(3);
  });
});

describe('closingSoon', () => {
  const now = AT('2026-12-06');

  it('puts the nearest deadline first', () => {
    const picked = closingSoon(
      [scheme('far', '2027-03-01'), scheme('near', '2026-12-31')],
      2,
      now,
    );
    expect(picked.map((s) => s.id)).toEqual(['near', 'far']);
  });

  it('drops schemes with no deadline, and ones already closed', () => {
    const picked = closingSoon(
      [scheme('open', null), scheme('gone', '2026-01-01'), scheme('live', '2026-12-31')],
      5,
      now,
    );
    expect(picked.map((s) => s.id)).toEqual(['live']);
  });

  it('shows at most what it is asked for', () => {
    const many = ['2026-12-10', '2026-12-20', '2026-12-30'].map((d, i) => scheme(`s${i}`, d));
    expect(closingSoon(many, 2, now)).toHaveLength(2);
  });
});

describe('maskPhone', () => {
  it('keeps the half that makes it recognisable, hides the half worth hiding', () => {
    expect(maskPhone('+91 98300 12321')).toBe('+91 98300 •••21');
  });

  it('works without a country code', () => {
    expect(maskPhone('9830012321')).toBe('98300 •••21');
  });

  it('says so when there is no number rather than masking nothing', () => {
    expect(maskPhone(null)).toBe('Not set');
    expect(maskPhone('   ')).toBe('Not set');
  });

  it('does not mangle something too short to mask', () => {
    expect(maskPhone('12')).toBe('12');
    expect(maskPhone('12345')).toBe('12345');
  });
});
