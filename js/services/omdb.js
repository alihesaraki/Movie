// OMDb (free key, 1000 requests/day): poster lookup and title search.

const OMDB_URL = 'https://www.omdbapi.com/';
const LIMIT_ERROR_PATTERN = /limit|invalid api/i;

// The key is loaded from the user's account after sign-in; requests wait until it is known.
let keyPromise = Promise.resolve('');
export function setOmdbKeySource(promise) {
  keyPromise = Promise.resolve(promise).then(key => String(key || '').trim(), error => {
    console.warn('OMDb key could not be loaded:', error);
    return '';
  });
}
export const hasOmdbKey = async () => Boolean(await keyPromise);

class OmdbLimitError extends Error {
  constructor(message) { super(message); this.name = 'OmdbLimitError'; }
}

let onLimitReached = () => {};
// Called once OMDb reports the daily limit or an invalid key.
export const setOmdbLimitHandler = handler => { onLimitReached = handler; };

async function request(params) {
  const apiKey = await keyPromise;
  if (!apiKey) throw new Error('No OMDb key saved for this account');
  const url = new URL(OMDB_URL);
  url.searchParams.set('apikey', apiKey);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const data = await (await fetch(url)).json().catch(() => ({}));
  if (data.Response === 'False' && LIMIT_ERROR_PATTERN.test(data.Error || '')) {
    onLimitReached(data.Error);
    throw new OmdbLimitError(data.Error);
  }
  return data;
}

const validPoster = value => (value && value !== 'N/A' ? value : null);

// One call returns the IMDb id and the poster of a title (poster is null when OMDb has none).
export async function fetchTitleDetails(item) {
  const data = await request(item.imdb
    ? { i: item.imdb }
    : { t: item.title, type: item.type === 'movie' ? 'movie' : 'series', ...(item.year ? { y: item.year } : {}) });
  return { imdb: data.imdbID || null, poster: validPoster(data.Poster) };
}

// Live search for the "Add" dialog. `poster` is 'none' when OMDb has no image.
export async function searchTitles(query) {
  const data = await request({ s: query });
  const results = (data.Search || [])
    .filter(entry => entry.Type === 'movie' || entry.Type === 'series')
    .slice(0, 10)
    .map(entry => ({
      imdb: entry.imdbID,
      type: entry.Type === 'movie' ? 'movie' : 'show',
      title: entry.Title,
      year: parseInt(entry.Year, 10) || null,
      poster: validPoster(entry.Poster) || 'none'
    }));
  return { results, message: data.Error || '' };
}
