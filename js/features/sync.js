// Synchronisation between the local copy and the Supabase database.
//  - changes are saved in one debounced batch (3 s after the last change)
//  - the database is pulled at start, on demand, and when the tab returns after 5 minutes
import { storage, STORAGE_KEYS } from '../core/storage.js';
import { getSession, isAuthError } from '../services/supabase.js';
import {
  clearDirty, getDirtyIds, getItem, getItems, hasDirtyItems, mergeRemoteItems,
  notifyItemsChanged, onItemDirty, revisionOf, removeItem, setItems
} from '../store/items-store.js';
import { fetchAllItems, upsertItems, deleteItem, fetchRevision } from '../store/items-api.js';
import { normalizeAllProgress, refreshShows } from './seasons.js';
import { askConfirm } from '../ui/dialogs.js';
import { setStatus } from '../ui/status.js';
import { debounce } from '../utils/timing.js';

const SAVE_DELAY_MS = 3000;
const AUTO_SYNC_INTERVAL_MS = 5 * 60e3;
const SEASON_CHECK_DELAY_MS = 1500;
const STARTER_LIST_URL = new URL('../../data/seed.json', import.meta.url);

let lastSyncAt = 0;

// Sends every locally changed title to the database in one batch.
let queue = Promise.resolve();
function enqueue(task) {
  queue = queue.then(task, task);
  return queue;
}
export const flushPendingChanges = () => enqueue(saveBatch);
export const deleteTitle = id => enqueue(async () => {
  await deleteItem(id);
  removeItem(id);
});
async function saveBatch() {
  if (!getSession()) return false;
  if (!hasDirtyItems()) return true;
  const ids = getDirtyIds();
  const versions = new Map(ids.map(id => [id, revisionOf(id)]));
  try {
    await upsertItems(ids.map(getItem).filter(Boolean));
    clearDirty(ids.filter(id => revisionOf(id) === versions.get(id)));
    setStatus(hasDirtyItems() ? 'Changes pending' : '✓ Synced');
    return true;
  } catch (error) {
    if (isAuthError(error)) return;
    console.error('save failed:', error);
    setStatus('⚠ Not synced (will retry): ' + String(error.message).slice(0, 100));
  }
}

// The 589-title starter list is downloaded only when it is really offered (empty, never-seeded account).
async function offerStarterList(userId) {
  const response = await fetch(STARTER_LIST_URL);
  if (!response.ok) throw new Error('starter-list-' + response.status);
  const starterList = await response.json();
  if (starterList.length && await askConfirm({ title: 'Import starter list?', text: `${starterList.length} titles from Trakt.`, confirmLabel: 'Import' })) {
    setStatus('Importing initial list…');
    setItems(starterList);
    await upsertItems(starterList);
  }
  storage.set(STORAGE_KEYS.seededPrefix + userId, true);
}

// Full sync: push local changes, pull the database, offer the starter list on a brand-new account.
let inFlight, lastRevision;
export function syncAll(options = {}) {
  if (!inFlight) inFlight = enqueue(() => reconcile(options)).finally(() => { inFlight = null; });
  return inFlight;
}
async function reconcile({ first = false } = {}) {
  const session = getSession();
  if (!session) return;
  setStatus('Syncing…');
  try {
    if (!await saveBatch()) return;
    const revision = await fetchRevision();
    if (revision === null || revision !== lastRevision) {
      mergeRemoteItems(await fetchAllItems());
      lastRevision = revision;
    }
    if (first && !getItems().length && !storage.get(STORAGE_KEYS.seededPrefix + session.uid, false)) {
      await offerStarterList(session.uid);
    }
    lastSyncAt = Date.now();
    normalizeAllProgress();
    notifyItemsChanged();
    setStatus(hasDirtyItems() ? 'Changes pending' : '✓ Synced');
    setTimeout(refreshShows, SEASON_CHECK_DELAY_MS);   // look for new seasons of shows
  } catch (error) {
    if (isAuthError(error)) return;
    console.error('sync failed:', error);
    // TypeError = the request never reached the server (no internet, DNS, blocked, paused project...)
    setStatus(error instanceof TypeError ? '⚠ Offline (cannot reach Supabase)' : '⚠ Server error: ' + String(error.message).slice(0, 120));
  }
}

// Sync again when the last sync is older than 5 minutes (used when the tab becomes visible).
export function syncIfStale() {
  if (getSession() && Date.now() - lastSyncAt > AUTO_SYNC_INTERVAL_MS) syncAll();
}

export function initSync() {
  onItemDirty(debounce(flushPendingChanges, SAVE_DELAY_MS));
}
