// TVmaze (free, no key, CORS enabled): how many seasons of a show have really started airing.
// A season counts only when one of its episodes has aired; air dates are used only for that
// comparison and are never shown on the site. Data: CC BY-SA, https://www.tvmaze.com/
import { storage, STORAGE_KEYS } from '../core/storage.js';
import { normalizeTitle } from '../utils/text.js';
import { localISODate } from '../utils/dates.js';

const TVMAZE_URL = 'https://api.tvmaze.com';
const cacheKey = STORAGE_KEYS.tvmazeIds + ':verified:' + storage.get(STORAGE_KEYS.session, null)?.uid;
const tvmazeIds = storage.get(cacheKey, {});

async function request(path) {
  const response = await fetch(TVMAZE_URL + path, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    const retry = response.headers.get('Retry-After');
    const retryMs = !retry ? 0 : /^\d+$/.test(retry) ? Number(retry) * 1000 : Math.max(0, Date.parse(retry) - Date.now());
    throw Object.assign(new Error('tvmaze-' + response.status), { status: response.status, retryMs });
  }
  return response.json();
}

function rememberShowId(itemId, showId) {
  tvmazeIds[itemId] = showId;
  storage.set(cacheKey, tvmazeIds);
}

// Finds the TVmaze show of a title: cached id -> IMDb id -> exact title (and year) search.
async function findShow(item) {
  let show = null;
  const cachedId = tvmazeIds[item.id];
  if (cachedId) {
    try { show = await request('/shows/' + encodeURIComponent(cachedId)); }
    catch (error) { if (error.status !== 404) throw error; delete tvmazeIds[item.id]; storage.set(cacheKey, tvmazeIds); }
  }
  if (!show && item.imdb) {
    try { show = await request('/lookup/shows?imdb=' + encodeURIComponent(item.imdb)); }
    catch (error) { if (error.status !== 404) throw error; }
  }
  if (!show) {
    const results = await request('/search/shows?q=' + encodeURIComponent(item.title || ''));
    const wanted = normalizeTitle(item.title);
    const matches = results.map(result => result.show).filter(candidate => normalizeTitle(candidate.name) === wanted);
    if (matches.length) {
      const wantedYear = Number(item.year) || 0;
      const eligible = matches.filter(candidate => !wantedYear || Number(candidate.premiered?.slice(0, 4)) === wantedYear);
      if (eligible.length === 1) show = eligible[0];
    }
  }
  if (!show || !show.id) throw new Error('tvmaze-show-not-found');
  rememberShowId(item.id, show.id);
  return show;
}

function hasAired(episode, nowMs, today) {
  if (episode.airstamp) {
    const time = Date.parse(episode.airstamp);
    if (!isNaN(time)) return time <= nowMs;
  }
  return Boolean(episode.airdate) && episode.airdate <= today;   // no exact time: the whole day counts
}

// Highest season number that has at least one aired episode (episode 1 always airs first).
export async function fetchReleasedSeasonCount(item) {
  const show = await findShow(item);
  const episodes = await request(`/shows/${encodeURIComponent(show.id)}/episodes`);
  const nowMs = Date.now(), today = localISODate();
  let released = 0;
  for (const episode of Array.isArray(episodes) ? episodes : []) {
    const season = Number(episode.season);
    if (season > released && hasAired(episode, nowMs, today)) released = season;
  }
  return released;
}
