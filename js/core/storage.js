// Thin wrapper around localStorage (JSON values, never throws).
// The key names are kept exactly as in earlier versions so existing browser data keeps working.
export const STORAGE_KEYS = Object.freeze({
  session: 'session',            // { access, refresh, uid, email }
  connection: 'conn',            // { url, key }: Supabase project address + publishable key typed at login
  itemsCache: 'cache',           // cached copy of all titles
  dirtyIds: 'dirty',             // ids changed locally but not saved yet
  lastCheckTimes: 'chk',         // show id -> time of the last TVmaze season check
  tvmazeIds: 'tvm',              // app item id -> TVmaze show id
  skipAutoLogin: 'noauto',       // set after a manual "Sign out"
  seededPrefix: 'seeded:'        // + user id: the starter list was already offered
});

export const storage = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
};
