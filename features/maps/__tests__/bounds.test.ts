import { boundsOfPolygon } from '../bounds';

const ring = [[77, 28], [78, 28], [78, 29], [77, 29], [77, 28]];

describe('boundsOfPolygon', () => {
  it('reads a GeoJSON polygon', () => {
    expect(boundsOfPolygon({ type: 'Polygon', coordinates: [ring] })).toEqual([
      [77, 28], [78, 28], [78, 29], [77, 29],
    ]);
  });

  it('reads the bare ring the drawer produces', () => {
    expect(boundsOfPolygon(ring)).toEqual([[77, 28], [78, 28], [78, 29], [77, 29]]);
  });

  it('finds the box whatever order the corners come in', () => {
    const scrambled = [[78, 29], [77, 28], [78, 28], [77, 29]];
    expect(boundsOfPolygon(scrambled)).toEqual([[77, 28], [78, 28], [78, 29], [77, 29]]);
  });

  /** A thumbnail of the wrong ground is worse than no thumbnail. */
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'polygon'],
    ['an empty ring', []],
    ['too few points', [[77, 28], [78, 28]]],
    ['a point missing its latitude', [[77, 28], [78], [78, 29]]],
    ['coordinates that are not numbers', [[77, 28], ['x', 'y'], [78, 29]]],
    ['a ring with no extent', [[77, 28], [77, 28], [77, 28]]],
  ])('returns null for %s', (_label, input) => {
    expect(boundsOfPolygon(input)).toBeNull();
  });

  it('is not fooled by a polygon whose coordinates are empty', () => {
    expect(boundsOfPolygon({ type: 'Polygon', coordinates: [] })).toBeNull();
  });
});
