// Small text helpers shared by several features.

// "1 title" / "3 titles"
export const pluralize = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// "Inception (2010)" - the year is omitted when unknown.
export const titleWithYear = item => item.title + (item.year ? ` (${item.year})` : '');

// Lower-case, accent-free, letters and digits only: used to compare titles between services.
export const normalizeTitle = value => String(value || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '');
