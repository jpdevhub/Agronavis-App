import { buildSchedule, currentDose, isNitrogenOnly, totalBags } from '../schedule';

const plan = {
  needed: { n: 120, p: 60, k: 60 },
  products: [
    // The strings the server actually writes, symbols and all.
    { name: 'Urea', kg: 260, bags: 5.8, supplies: '120 kg N' },
    { name: 'DAP', kg: 130, bags: 2.6, supplies: '60 kg P₂O₅ and 23 kg N' },
    { name: 'Potash (MOP)', kg: 100, bags: 2, supplies: '60 kg K₂O' },
  ],
  workings: [],
};

const sown = new Date(2026, 9, 19); // 19 Oct
const args = { plan, sownOn: sown, fieldId: 'f1', cropName: 'Bitter gourd' };

describe('isNitrogenOnly', () => {
  /**
   * The server writes symbols, not words. Matching "nitrogen" matched none of
   * them, which left every dose after sowing empty.
   */
  it('reads the symbols the server writes', () => {
    expect(isNitrogenOnly('120 kg N')).toBe(true);
    expect(isNitrogenOnly('60 kg P₂O₅ and 23 kg N')).toBe(false);
    expect(isNitrogenOnly('60 kg K₂O')).toBe(false);
  });

  it('keeps a compound product whole rather than splitting its nitrogen away', () => {
    expect(isNitrogenOnly('27 kg P₂O₅ and 12 kg N')).toBe(false);
  });
});

describe('buildSchedule', () => {
  it('lays the season out as three doses', () => {
    const s = buildSchedule({ ...args, today: sown });
    expect(s.map((d) => d.label)).toEqual(['Base dose', 'First top-up', 'Second top-up']);
    expect(s.map((d) => d.day)).toEqual([0, 30, 55]);
  });

  it('dates them from the day the crop went in', () => {
    const [base, first, second] = buildSchedule({ ...args, today: sown });
    expect(base.date.toDateString()).toBe(new Date(2026, 9, 19).toDateString());
    expect(first.date.toDateString()).toBe(new Date(2026, 10, 18).toDateString());
    expect(second.date.toDateString()).toBe(new Date(2026, 11, 13).toDateString());
  });

  /**
   * The reason the schedule exists. Phosphorus and potassium stay where they
   * are put, so they go in once; nitrogen washes away, so it is split.
   */
  it('puts all the phosphorus and potash in at sowing', () => {
    const s = buildSchedule({ ...args, today: sown });
    const atSowing = (name: string) => s[0].products.find((p) => p.name === name)?.kg;
    expect(atSowing('DAP')).toBe(130);
    expect(atSowing('Potash (MOP)')).toBe(100);
    for (const dose of s.slice(1)) {
      expect(dose.products.map((p) => p.name)).toEqual(['Urea']);
    }
  });

  it('splits the nitrogen 40/30/30 and spends all of it', () => {
    const s = buildSchedule({ ...args, today: sown });
    const urea = s.map((d) => d.products.find((p) => p.name === 'Urea')?.kg ?? 0);
    expect(urea).toEqual([104, 78, 78]);
    expect(urea.reduce((a, b) => a + b, 0)).toBe(260);
  });

  it('marks where the farmer is in the season', () => {
    const onDay30 = buildSchedule({ ...args, today: new Date(2026, 10, 18) });
    expect(onDay30.map((d) => d.status)).toEqual(['due', 'today', 'upcoming']);
  });

  it('respects what has already been done', () => {
    const s = buildSchedule({
      ...args,
      today: new Date(2026, 10, 18),
      doneIds: ['f1:Bitter gourd:0'],
    });
    expect(s.map((d) => d.status)).toEqual(['done', 'today', 'upcoming']);
  });

  it('reads the same at any hour of the day', () => {
    const morning = buildSchedule({ ...args, today: new Date(2026, 10, 18, 6) });
    const night = buildSchedule({ ...args, today: new Date(2026, 10, 18, 23, 59) });
    expect(morning.map((d) => d.status)).toEqual(night.map((d) => d.status));
  });

  it('has nothing to say without a sowing date', () => {
    expect(buildSchedule({ ...args, sownOn: null })).toEqual([]);
    expect(buildSchedule({ ...args, sownOn: new Date('nonsense') })).toEqual([]);
  });

  it('gives a dose an id that survives a reload', () => {
    const a = buildSchedule({ ...args, today: sown });
    const b = buildSchedule({ ...args, today: new Date(2026, 11, 1) });
    expect(a.map((d) => d.id)).toEqual(b.map((d) => d.id));
  });
});

describe('currentDose', () => {
  it('asks about today before anything else', () => {
    const s = buildSchedule({ ...args, today: new Date(2026, 10, 18) });
    expect(currentDose(s)?.label).toBe('First top-up');
  });

  it('falls back to one that was missed', () => {
    const s = buildSchedule({ ...args, today: new Date(2026, 10, 20) });
    expect(currentDose(s)?.status).toBe('due');
  });

  it('looks ahead when nothing is owed yet', () => {
    const s = buildSchedule({ ...args, today: sown, doneIds: ['f1:Bitter gourd:0'] });
    expect(currentDose(s)?.label).toBe('First top-up');
  });
});

describe('totalBags', () => {
  it('adds a product across the doses it appears in', () => {
    const s = buildSchedule({ ...args, today: sown });
    const urea = totalBags(s).find((p) => p.name === 'Urea');
    expect(urea?.kg).toBe(260);
  });

  it('counts only the doses it is given', () => {
    const s = buildSchedule({ ...args, today: sown });
    expect(totalBags([s[1]]).map((p) => p.name)).toEqual(['Urea']);
  });
});
