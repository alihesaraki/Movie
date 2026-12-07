// Filtering, grouping and sorting of the title list. Pure functions.
import { matchesProgressFilter } from './progress.js';

const titleCollator = new Intl.Collator();
const UNKNOWN_YEAR = 'Unknown year';

// view = { type: 'all'|'movie'|'show', query, year, progress }
// Only titles that START with the typed text match (query is already trimmed and lower-case).
export function filterItems(items, view) {
  const { type, query, year, progress } = view;
  return items.filter(item =>
    (type === 'all' || item.type === type) &&
    matchesProgressFilter(item, progress) &&
    (!year || item.year === year) &&
    (!query || item.title.toLowerCase().startsWith(query)));
}

// Groups by release year -> [{ label, items }]. direction: 1 = oldest first, -1 = newest first.
// Titles without a year always come last; titles inside a year are sorted by name.
export function groupByYear(items, direction) {
  const byYear = new Map();
  for (const item of items) {
    const key = item.year || 0;
    if (!byYear.has(key)) byYear.set(key, []);
    byYear.get(key).push(item);
  }
  return [...byYear.keys()]
    .sort((a, b) => !a ? 1 : !b ? -1 : (a - b) * direction)
    .map(key => ({
      label: key || UNKNOWN_YEAR,
      items: byYear.get(key).sort((a, b) => titleCollator.compare(a.title, b.title))
    }));
}

// Distinct release years, newest first.
export const listYears = items =>
  [...new Set(items.map(item => item.year).filter(Boolean))].sort((a, b) => b - a);
