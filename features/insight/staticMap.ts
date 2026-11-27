import { Env } from '@/constants/env';

/**
 * A satellite still for the ground a reading covers.
 *
 * The home screen wants the field under the vegetation mask, not the mask
 * floating on a dark square. A full map would mean a GL context, a tile
 * cache and a style download on a screen that is already the heaviest in the
 * app; Mapbox's static endpoint returns the same imagery as one PNG.
 *
 * The bounds are the ones the grid was sampled from, so the still and the
 * mask describe the same ground and line up when stacked.
 *
 * Attribution is Mapbox's requirement, not an option: the caller has to show
 * it beside the image. See `MAP_ATTRIBUTION`.
 */

export const MAP_ATTRIBUTION = '© Mapbox © OpenStreetMap';

export function staticSatelliteUrl(
  /** Four [lon, lat] corners, as the NDVI report sends them. */
  bounds: [number, number][] | null,
  width: number,
  height: number,
): string | null {
  if (!bounds || bounds.length < 4 || !Env.mapboxToken) return null;

  const lons = bounds.map(([lon]) => lon);
  const lats = bounds.map(([, lat]) => lat);
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  if (![west, east, south, north].every(Number.isFinite)) return null;

  // Rounded to the pixel: a fractional size is rejected by the endpoint, and
  // a very large one costs a request we do not need at card size.
  const w = Math.min(1280, Math.max(1, Math.round(width)));
  const h = Math.min(1280, Math.max(1, Math.round(height)));

  const box = `[${west},${south},${east},${north}]`;
  return (
    `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static/${box}/${w}x${h}@2x` +
    `?attribution=false&logo=false&access_token=${Env.mapboxToken}`
  );
}
