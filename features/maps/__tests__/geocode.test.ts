import { geocodeUrl, parsePlaces } from '../geocode';

describe('geocodeUrl', () => {
  it('restricts the search to India', () => {
    expect(geocodeUrl('Barnala', 'tok')).toContain('&country=in');
  });

  it('asks only for the units a farmer names', () => {
    const url = geocodeUrl('x', 'tok');
    expect(url).toContain('place');
    expect(url).toContain('district');
    expect(url).not.toContain('poi');
    expect(url).not.toContain('address');
  });

  it('escapes a query so a space or an ampersand cannot break the URL', () => {
    const url = geocodeUrl('North 24 Parganas & co', 'tok');
    expect(url).toContain('North%2024%20Parganas%20%26%20co');
    // One query string, not two.
    expect(url.split('?').length).toBe(2);
  });

  it('trims, so a trailing space is not part of the search', () => {
    expect(geocodeUrl('  Pune  ', 'tok')).toContain('/Pune.json');
  });
});

describe('parsePlaces', () => {
  const feature = (over: Record<string, unknown> = {}) => ({
    text: 'Nawabganj',
    place_name: 'Nawabganj, Hooghly, West Bengal, India',
    center: [88.3, 22.9],
    ...over,
  });

  it('keeps the full label and the short name apart', () => {
    const [p] = parsePlaces({ features: [feature()] });
    expect(p.name).toBe('Nawabganj');
    expect(p.label).toBe('Nawabganj, Hooghly, West Bengal, India');
    expect([p.longitude, p.latitude]).toEqual([88.3, 22.9]);
  });

  it('drops a feature with no position, which cannot be flown to', () => {
    expect(parsePlaces({ features: [feature({ center: undefined })] })).toEqual([]);
    expect(parsePlaces({ features: [feature({ center: [88.3] })] })).toEqual([]);
  });

  it('drops a position that is not numbers', () => {
    expect(parsePlaces({ features: [feature({ center: ['a', 'b'] })] })).toEqual([]);
  });

  it('falls back to the short name when there is no full one', () => {
    const [p] = parsePlaces({ features: [feature({ place_name: undefined })] });
    expect(p.label).toBe('Nawabganj');
  });

  it('survives a shape it did not expect', () => {
    for (const body of [null, undefined, {}, { features: null }, { features: 'no' }, []]) {
      expect(parsePlaces(body)).toEqual([]);
    }
  });
});
