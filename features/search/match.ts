import { DESTINATIONS, type Destination } from './destinations';

/**
 * Finding a screen by what a farmer calls it.
 *
 * Ranked, not filtered: a title that starts with the query beats one that
 * merely contains it, and both beat a keyword hit. Without that, typing
 * "water" put "Soil health" above "Water and irrigation" purely because it
 * sits higher in the list.
 */

interface Scored {
  destination: Destination;
  score: number;
}

const norm = (s: string) => s.toLowerCase().trim();

export function matchDestinations(query: string, all: Destination[] = DESTINATIONS): Destination[] {
  const q = norm(query);
  if (!q) return all;

  const scored: Scored[] = [];
  for (const destination of all) {
    const title = norm(destination.title);
    const summary = norm(destination.summary);

    let score = 0;
    if (title === q) score = 100;
    else if (title.startsWith(q)) score = 80;
    else if (title.includes(q)) score = 60;
    else if (destination.keywords.some((k) => norm(k) === q)) score = 50;
    else if (destination.keywords.some((k) => norm(k).startsWith(q))) score = 40;
    else if (destination.keywords.some((k) => norm(k).includes(q))) score = 30;
    else if (summary.includes(q)) score = 20;

    if (score > 0) scored.push({ destination, score });
  }

  // Ties keep the registry's own order, which groups related screens.
  return scored
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((s) => s.destination);
}
