/**
 * Finding a place on the map by name.
 *
 * The drawer centres on GPS, which is right when a farmer is standing on the
 * plot. It is no help when they are mapping land they are not currently on —
 * and panning to it across the country, at the zoom needed to trace a
 * boundary, is not a thing anyone will do.
 *
 * Mapbox rather than `expo-location`'s `geocodeAsync`, for one reason: that
 * returns coordinates and nothing else, so there is no list to choose from.
 * A farmer typing "Nawabganj" needs to be shown which Nawabganj. Mapbox
 * returns ranked, named candidates.
 */

import { Env } from '@/constants/env';

export interface Place {
  /** What to show in the list: "Nawabganj, Hooghly, West Bengal". */
  label: string;
  /** The first line, bolder than the rest. */
  name: string;
  longitude: number;
  latitude: number;
}

/**
 * The feature types worth offering.
 *
 * No addresses or points of interest: nobody is mapping a field by its
 * postbox. Village, town, district and state are the units a farmer names.
 */
const TYPES = 'place,locality,district,region,neighborhood';

export function geocodeUrl(query: string, token: string): string {
  const q = encodeURIComponent(query.trim());
  return (
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${q}.json` +
    `?access_token=${token}` +
    // India only. A farmer searching "Barnala" means the one in Punjab, and
    // an unfiltered search answers with Ontario.
    `&country=in` +
    `&types=${TYPES}` +
    `&limit=6` +
    `&language=en`
  );
}

interface MapboxFeature {
  text?: string;
  place_name?: string;
  center?: [number, number];
}

/** Mapbox's answer, reduced to what the list needs. */
export function parsePlaces(body: unknown): Place[] {
  const features = (body as { features?: MapboxFeature[] })?.features;
  if (!Array.isArray(features)) return [];

  const out: Place[] = [];
  for (const f of features) {
    const center = f?.center;
    // A feature without a position cannot be flown to, whatever it is called.
    if (!Array.isArray(center) || center.length < 2) continue;
    const [longitude, latitude] = center;
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;

    const label = f.place_name ?? f.text ?? '';
    if (!label) continue;

    out.push({
      label,
      name: f.text ?? label.split(',')[0] ?? label,
      longitude,
      latitude,
    });
  }
  return out;
}

/**
 * Search, or an empty list.
 *
 * Never throws: this runs on a keystroke, and a dropped connection while
 * typing should leave the field working rather than take the screen down.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const token = Env.mapboxToken;
  if (!token || query.trim().length < 3) return [];

  try {
    const res = await fetch(geocodeUrl(query, token), { signal });
    if (!res.ok) return [];
    return parsePlaces(await res.json());
  } catch {
    return [];
  }
}
