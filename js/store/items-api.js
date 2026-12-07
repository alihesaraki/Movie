// Database access for the `items` table (Supabase REST).
import { apiRequest, getSession } from '../services/supabase.js';

const PAGE_SIZE = 1000;
const UPSERT_CHUNK_SIZE = 300;
const COLUMNS = 'id,type,title,year,tmdb,imdb,poster,progress,seasons';

let revisionAvailable = true;
export async function fetchRevision() {
  if (!revisionAvailable) return null;
  try {
    const response = await apiRequest('catalog_versions?select=version&user_id=eq.' + encodeURIComponent(getSession().uid));
    return String((await response.json())[0]?.version ?? 0);
  } catch (error) {
    if (error.status !== 404) throw error;
    revisionAvailable = false; // migration not installed; keep the original full pull
    return null;
  }
}

// Downloads the whole list (1000 rows per request).
export async function fetchAllItems() {
  const all = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await apiRequest(`items?select=${COLUMNS}&order=id&limit=${PAGE_SIZE}&offset=${offset}`);
    const page = await response.json();
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

const toRow = (item, userId) => ({
  user_id: userId, id: item.id, type: item.type, title: item.title,
  year: item.year || null, tmdb: item.tmdb || null, imdb: item.imdb || null,
  poster: item.poster || null, progress: item.progress || null, seasons: item.seasons || null
});

// Inserts/updates rows in chunks of 300 (one request per chunk).
export async function upsertItems(list) {
  const userId = getSession().uid;
  for (let start = 0; start < list.length; start += UPSERT_CHUNK_SIZE) {
    await apiRequest('items?on_conflict=user_id,id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(list.slice(start, start + UPSERT_CHUNK_SIZE).map(item => toRow(item, userId)))
    });
  }
}

export async function deleteItem(id) {
  await apiRequest('items?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}
