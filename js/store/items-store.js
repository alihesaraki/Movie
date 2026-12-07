// In-memory list of titles + its local copy (localStorage) + tracking of unsaved changes.
// No network code here: see items-api.js and features/sync.js.
import { storage, STORAGE_KEYS } from '../core/storage.js';
import { debounce } from '../utils/timing.js';

const PERSIST_DELAY_MS = 400;

const owner = storage.get(STORAGE_KEYS.session, null)?.uid;
const cacheKey = STORAGE_KEYS.itemsCache + ':' + owner;
const dirtyKey = STORAGE_KEYS.dirtyIds + ':' + owner;
const revisions = new Map();
export const revisionOf = id => revisions.get(id) || 0;
let items = owner ? storage.get(cacheKey, []) : [];
let itemsById = new Map(items.map(item => [item.id, item]));
const dirtyIds = new Set(owner ? storage.get(dirtyKey, []) : []);   // changed locally, not saved yet

const changeListeners = [];
const dirtyListeners = [];

export const getItems = () => items;
export const getItem = id => itemsById.get(id);
export const hasDirtyItems = () => dirtyIds.size > 0;
export const getDirtyIds = () => [...dirtyIds];

// ---- persistence (written at most every 400 ms; also on pagehide, see main.js) ----
export function persistNow() {
  if (!owner) return;
  storage.set(cacheKey, items);
  storage.set(dirtyKey, [...dirtyIds]);
}
const persistSoon = debounce(persistNow, PERSIST_DELAY_MS);

// ---- subscriptions ----
// Listeners of "the list changed, redraw it" and of "an item needs saving".
export const onItemsChanged = listener => { changeListeners.push(listener); };
export const onItemDirty = listener => { dirtyListeners.push(listener); };
export const notifyItemsChanged = () => changeListeners.forEach(listener => listener());

// ---- changes ----
function replaceItems(next) {
  items = next;
  itemsById = new Map(items.map(item => [item.id, item]));
}

// Replaces the whole list (after a pull or an import of the starter list).
export function setItems(next) {
  replaceItems(next);
  persistNow();
}

// Merges the list downloaded from the database with unsaved local edits (local edits win).
export function mergeRemoteItems(remoteItems) {
  const merged = remoteItems.map(remote => {
    const local = itemsById.get(remote.id);
    if (!local) return remote;
    return dirtyIds.has(remote.id) ? local : Object.assign(local, remote);
  });
  const remoteIds = new Set(remoteItems.map(remote => remote.id));
  for (const id of dirtyIds) {
    const local = itemsById.get(id);
    if (local && !remoteIds.has(id)) merged.push(local);   // created locally, not uploaded yet
  }
  setItems(merged);
}

// Marks one title as changed and asks for a batched save.
export function markDirty(item) {
  if (itemsById.get(item.id) !== item) return; // deleted or detached
  revisions.set(item.id, revisionOf(item.id) + 1);
  dirtyIds.add(item.id);
  persistSoon();
  dirtyListeners.forEach(listener => listener(item));
}

export function clearDirty(ids) {
  ids.forEach(id => dirtyIds.delete(id));
  persistNow();
}

export function addItem(item) {
  items.push(item);
  itemsById.set(item.id, item);
  markDirty(item);
  notifyItemsChanged();
}

// Adds many titles that must be saved right away (backup import); the caller saves them.
export function addItemsUnsaved(newItems) {
  for (const item of newItems) {
    items.push(item);
    itemsById.set(item.id, item);
    revisions.set(item.id, revisionOf(item.id) + 1);
    dirtyIds.add(item.id);
  }
  persistNow();
  notifyItemsChanged();
}

export function removeItem(id) {
  replaceItems(items.filter(item => item.id !== id));
  dirtyIds.delete(id);
  persistNow();
  notifyItemsChanged();
}
