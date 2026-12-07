// Automatic poster lookup on OMDb.
// A title is looked up ONCE; the result (a URL, or 'none') is stored in the database.
// Requests are queued and run a few at a time; lookups stop when OMDb reports its daily limit.
import { getItem, markDirty } from '../store/items-store.js';
import { fetchTitleDetails, setOmdbLimitHandler } from '../services/omdb.js';
import { POSTER_NOT_FOUND } from '../domain/poster.js';
import { setStatus } from '../ui/status.js';

const MAX_PARALLEL_LOOKUPS = 8;
const MAX_FAILURES_BEFORE_GIVING_UP = 8;

const waiting = [];                 // { item, resolve }
const attemptedIds = new Set();     // ids already queued in this session (prevents loops)
let running = 0;
let lookupsDisabled = false;
let successCount = 0;
let failureCount = 0;

setOmdbLimitHandler(message => {
  lookupsDisabled = true;
  setStatus('⚠ OMDb: ' + message);
});

async function lookupDetails(item) {
  const details = await fetchTitleDetails(item);
  if (getItem(item.id) !== item) return;
  let changed = false;
  if (details.imdb && !item.imdb) { item.imdb = details.imdb; changed = true; }
  if (!item.poster) { item.poster = details.poster || POSTER_NOT_FOUND; changed = true; }
  if (changed) markDirty(item);
}

function drainQueue() {
  while (running < MAX_PARALLEL_LOOKUPS && waiting.length && !lookupsDisabled) {
    const { item, resolve } = waiting.shift();
    running++;
    lookupDetails(item)
      .then(() => { successCount++; resolve(true); })
      .catch(() => {
        resolve(false);
        if (++failureCount >= MAX_FAILURES_BEFORE_GIVING_UP && !successCount) {
          lookupsDisabled = true;
          setStatus('⚠ OMDb unavailable (daily limit or invalid key)');
        }
      })
      .finally(() => { running--; drainQueue(); });
  }
}

// Queues a lookup. Returns a promise that resolves to true when a result was stored,
// or null when this title was already queued in this session.
export function requestPosterLookup(item) {
  if (attemptedIds.has(item.id)) return null;
  attemptedIds.add(item.id);
  return new Promise(resolve => { waiting.push({ item, resolve }); drainQueue(); });
}

// Lets one title be looked up again (after "Reset to auto").
export function allowPosterRetry(item) {
  attemptedIds.delete(item.id);
  lookupsDisabled = false;
}

// Lets every title be looked up again (Settings > Retry posters).
export function allowAllPosterRetries() {
  attemptedIds.clear();
  lookupsDisabled = false;
  failureCount = 0;
  successCount = 0;
}
