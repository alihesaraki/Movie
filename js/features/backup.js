// Backup to / restore from a JSON file.
import { addItemsUnsaved, getItems } from '../store/items-store.js';
import { flushPendingChanges } from './sync.js';

export function downloadBackup() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(getItems(), null, 1)], { type: 'application/json' }));
  link.download = 'movies-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

// Restores titles from a backup file (ids that already exist are skipped). Returns how many were added.
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data)) throw new Error('invalid-backup');
  const added = [];
  const seen = new Set(getItems().map(item => item.id));
  for (const entry of data) {
    if (!entry?.title || !entry.type) continue;
    const id = entry.id || 'u' + crypto.randomUUID();
    if (seen.has(id)) continue;
    seen.add(id);
    added.push({
      id,
      type: entry.type, title: entry.title, year: entry.year || null,
      tmdb: entry.tmdb || null, imdb: entry.imdb || null,
      poster: entry.poster || null, progress: entry.progress || null, seasons: entry.seasons || null
    });
  }
  addItemsUnsaved(added);
  flushPendingChanges();
  return added.length;
}
