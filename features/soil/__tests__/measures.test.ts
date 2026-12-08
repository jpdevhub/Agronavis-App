import {
  MAIN_NUTRIENTS, MICRONUTRIENTS, MORE_MICRONUTRIENTS, SOIL_MEASURES,
  classify, describeCarbon, describeMicro, describePh, describeSalt,
  isOutOfRange, parseMeasure, toReading,
} from '../measures';

describe('classify', () => {
  // The API's own THRESHOLDS: nitrogen [280, 560].
  it('matches the server at each boundary', () => {
    expect(classify('nitrogen', 279.9)).toBe('Low');
    expect(classify('nitrogen', 280)).toBe('Medium');
    expect(classify('nitrogen', 559.9)).toBe('Medium');
    expect(classify('nitrogen', 560)).toBe('High');
  });

  it('rates each nutrient on its own scale', () => {
    // 18 is mid-range for phosphorus and far below it for nitrogen.
    expect(classify('phosphorus', 18)).toBe('Medium');
    expect(classify('nitrogen', 18)).toBe('Low');
    expect(classify('potassium', 18)).toBe('Low');
  });

  it('says nothing about a measure nobody took', () => {
    expect(classify('potassium', null)).toBe('N/A');
    expect(classify('potassium', NaN)).toBe('N/A');
  });
});

describe('parseMeasure', () => {
  it('keeps blank distinct from zero', () => {
    // A card that does not list potassium is not a card reporting none.
    expect(parseMeasure('')).toBeNull();
    expect(parseMeasure('   ')).toBeNull();
    expect(parseMeasure('0')).toBe(0);
  });

  it('reads a decimal', () => {
    expect(parseMeasure('6.4')).toBe(6.4);
    expect(parseMeasure(' 0.42 ')).toBe(0.42);
  });

  it('rejects what is not a number, and negatives', () => {
    expect(parseMeasure('abc')).toBeNull();
    expect(parseMeasure('-5')).toBeNull();
    expect(parseMeasure('Infinity')).toBeNull();
  });
});

describe('toReading', () => {
  it('sends only the boxes that were filled', () => {
    const reading = toReading({ nitrogen: '230', phosphorus: '', potassium: '105' });
    expect(reading).toEqual({ nitrogen: 230, potassium: 105 });
    expect('phosphorus' in reading).toBe(false);
  });

  it('keeps a typed zero', () => {
    expect(toReading({ boron: '0' })).toEqual({ boron: 0 });
  });

  it('drops a value that is not a number rather than sending NaN', () => {
    expect(toReading({ zinc: 'half' })).toEqual({});
  });
});

describe('isOutOfRange', () => {
  const ph = SOIL_MEASURES.find((m) => m.key === 'phLevel')!;

  it('flags a value the server would reject', () => {
    // The API caps pH at 14; 64 is the usual slip for 6.4.
    expect(isOutOfRange(ph, 64)).toBe(true);
    expect(isOutOfRange(ph, 6.4)).toBe(false);
  });

  it('flags nothing for a blank box', () => {
    expect(isOutOfRange(ph, null)).toBe(false);
  });
});

describe('the words beside each number', () => {
  it('describes pH either side of neutral', () => {
    expect(describePh(5.2)).toBe('Strongly acidic');
    expect(describePh(6.4)).toBe('Slightly acidic');
    expect(describePh(7)).toBe('Neutral');
    expect(describePh(8.9)).toBe('Strongly alkaline');
  });

  it('describes organic carbon', () => {
    expect(describeCarbon(0.42)).toBe('Low');
    expect(describeCarbon(0.6)).toBe('Medium');
    expect(describeCarbon(0.9)).toBe('High');
  });

  it('calls low salt normal', () => {
    expect(describeSalt(0.3)).toBe('Normal');
    expect(describeSalt(3)).toBe('Saline');
  });

  it('measures each micronutrient against its own critical limit', () => {
    // 0.52 ppm is below zinc's 0.6 limit but above boron's 0.5.
    expect(describeMicro('zinc', 0.52)).toBe('Low');
    expect(describeMicro('boron', 0.52)).toBe('Sufficient');
  });

  it('says nothing about a micronutrient it has no limit for', () => {
    expect(describeMicro('selenium', 1)).toBeNull();
  });
});

describe('the rows on screen', () => {
  it('writes every row to a distinct key', () => {
    const keys = [...MAIN_NUTRIENTS, ...SOIL_MEASURES, ...MICRONUTRIENTS, ...MORE_MICRONUTRIENTS]
      .map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every row a rating that reads back', () => {
    for (const m of [...MAIN_NUTRIENTS, ...SOIL_MEASURES, ...MICRONUTRIENTS]) {
      expect(m.rate(null)).toBeNull();
      expect(typeof m.rate(1)).toBe('string');
    }
  });
});
