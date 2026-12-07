// progress stores the user's baseline independently of item.seasons (latest aired).
// c5 = caught up through season 5; n5 = a newer season aired; 5 = manual progress.
export const COMPLETED = 'all'; // legacy only
export function parseProgress(value) {
  const m = /^([cn]?)(\d+)$/.exec(String(value));
  return { completed: m?.[1] === 'c', season: Number(m?.[2]) || 0, hasNewSeason: m?.[1] === 'n' };
}
export function normalizedProgress(item) {
  let value = item.progress || null;
  const latest = Number(item.seasons) || 0;
  if (value === 'all' || value === 'upcoming') return latest ? `c${latest}` : 'unknown';
  if (String(value).includes(':')) {
    let season = parseInt(value, 10) || 0;
    if (latest && season >= latest) season--;
    value = season > 0 ? String(season) : null;
  }
  const p = parseProgress(value);
  if (!p.season || !latest) return value;
  if (p.season === latest) return `c${p.season}`;
  if (p.season < latest && (p.completed || p.hasNewSeason)) return `n${p.season}`;
  return value;
}
export function describeProgress(item) {
  const p = parseProgress(item.progress);
  if (p.completed) return { label: `✓ Completed ${p.season}/${item.seasons || p.season}`, variant: 'completed' };
  if (item.progress === 'unknown') return { label: 'Confirm season', variant: 'partial' };
  if (!p.season) return { label: '+ Progress', variant: 'none' };
  return { label: `Season ${p.season}` + (item.seasons ? '/' + item.seasons : ''), variant: p.hasNewSeason ? 'new' : 'partial' };
}
export function matchesProgressFilter(item, filter) {
  if (!filter) return true;
  if (item.type !== 'show') return false;
  const p = parseProgress(item.progress);
  if (filter === 'all') return p.completed;
  if (filter === 'new') return p.hasNewSeason;
  if (filter === 'part') return !p.completed && (p.season > 0 || item.progress === 'unknown');
  return !item.progress;
}
