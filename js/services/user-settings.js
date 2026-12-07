// Per-account settings stored in the `user_settings` table (row-level security: only the owner can read or write it).
import { apiRequest, getSession } from './supabase.js';

// Returns the saved OMDb key, or '' when none is saved.
export async function fetchOmdbKey() {
  const response = await apiRequest('user_settings?select=omdb_key&user_id=eq.' + encodeURIComponent(getSession().uid));
  return String((await response.json())[0]?.omdb_key ?? '').trim();
}

export async function saveOmdbKey(key) {
  await apiRequest('user_settings?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: getSession().uid, omdb_key: key.trim() })
  });
}
