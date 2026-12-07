import { storage, STORAGE_KEYS } from '../core/storage.js';
import { getItem, getItems, markDirty, notifyItemsChanged } from '../store/items-store.js';
import { getSession } from '../services/supabase.js';
import { fetchReleasedSeasonCount } from '../services/tvmaze.js';
import { normalizedProgress, parseProgress } from '../domain/progress.js';
import { showToast } from '../ui/dialogs.js';

const interval = 6 * 3600e3;
const key = STORAGE_KEYS.lastCheckTimes + ':' + getSession()?.uid;
const lastSuccess = storage.get(key, {});
const retries = new Map(), pending = new Map();
let serviceRetryAt = 0, running = false;
export const needsSeasonRefresh = item => Date.now() >= Math.max(serviceRetryAt, retries.get(item.id)?.at || 0, (lastSuccess[item.id] || 0) + interval);
export function applyProgressRules(item) {
  const next = normalizedProgress(item);
  if (next === (item.progress || null)) return false;
  item.progress = next;
  markDirty(item);
  return true;
}
export function normalizeAllProgress() {
  for (const item of getItems()) if (item.type === 'show') applyProgressRules(item);
}
export function recheckShow(item) {
  if (pending.has(item.id)) return pending.get(item.id);
  const task = check(item).finally(() => pending.delete(item.id));
  pending.set(item.id, task);
  return task;
}
async function check(item) {
  // Migrate before replacing the OLD count. Unknown legacy baselines stay unknown.
  applyProgressRules(item);
  try {
    const released = await fetchReleasedSeasonCount(item);
    if (getItem(item.id) !== item || !getSession()) return false;
    const changed = Number(item.seasons || 0) !== released;
    const wasCaughtUp = parseProgress(item.progress).completed;
    if (changed) { item.seasons = released || null; markDirty(item); }
    // Use the current user choice, never the one captured before the request.
    const updated = applyProgressRules(item);
    if (wasCaughtUp && parseProgress(item.progress).hasNewSeason) showToast(`New season started: “${item.title}”.`);
    lastSuccess[item.id] = Date.now();
    storage.set(key, lastSuccess);
    retries.delete(item.id);
    if (updated || changed) notifyItemsChanged();
    return updated || changed;
  } catch (error) {
    const delay = Math.min((retries.get(item.id)?.delay || 30000) * 2, interval);
    const at = Date.now() + Math.max(delay, error.retryMs || 0);
    retries.set(item.id, { delay, at });
    if (error.status === 429) serviceRetryAt = at;
    throw error;
  }
}
export async function refreshShows() {
  if (running || !getSession()) return;
  running = true;
  try {
    for (const item of getItems()) {
      if (!getSession() || Date.now() < serviceRetryAt) break;
      if (item.type !== 'show' || !needsSeasonRefresh(item)) continue;
      try { await recheckShow(item); } catch (error) { console.warn(item.title, error); }
    }
  } finally { running = false; }
}
