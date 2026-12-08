/**
 * A field's corners, from the boundary already in hand.
 *
 * The satellite thumbnails only appeared on the active field, because the
 * bounds came from the NDVI report and that is fetched for one field at a
 * time. Every other plot fell back to a grey square.
 *
 * None of that was necessary: the boundary is on the field record, loaded
 * with the list. The corners are arithmetic on coordinates the app already
 * has, so every field can show its own shape without a single extra request.
 */

type Ring = [number, number][];

/** A GeoJSON Polygon, or the bare ring the map drawer produces. */
function ringOf(polygon: unknown): Ring | null {
  if (Array.isArray(polygon)) return asRing(polygon);
  const coordinates = (polygon as { coordinates?: unknown })?.coordinates;
  if (Array.isArray(coordinates)) return asRing(coordinates[0]);
  return null;
}

function asRing(value: unknown): Ring | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const ring: Ring = [];
  for (const point of value) {
    if (!Array.isArray(point) || point.length < 2) return null;
    const [lon, lat] = point;
    if (typeof lon !== 'number' || typeof lat !== 'number') return null;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    ring.push([lon, lat]);
  }
  return ring;
}

/**
 * The four corners of the box a boundary sits in, in the order
 * `staticSatelliteUrl` reads them.
 *
 * Returns null rather than a guess when the shape is missing or malformed —
 * a thumbnail of the wrong ground is worse than no thumbnail.
 */
export function boundsOfPolygon(polygon: unknown): [number, number][] | null {
  const ring = ringOf(polygon);
  if (!ring) return null;

  const lons = ring.map(([lon]) => lon);
  const lats = ring.map(([, lat]) => lat);
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);

  // A boundary of no extent — every corner the same point — would ask the
  // map for a zero-width image, which it refuses.
  if (east - west <= 0 || north - south <= 0) return null;

  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];
}
