// Supabase project address + publishable key.
// The user types them on the login screen; they stay in this browser and are never part of the source code.
import { storage, STORAGE_KEYS } from '../core/storage.js';

const SECRET_KEY_PREFIX = 'sb_secret_';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

let connection = storage.get(STORAGE_KEYS.connection, null);   // { url, key } | null

// Legacy secret keys are JWTs whose payload says role=service_role.
function readJwtRole(key) {
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))).role ?? null;
  } catch { return null; }
}

// Validates what the user typed. Throws an Error with a message that can be shown as is.
export function parseConnection(rawUrl, rawKey) {
  let url;
  try { url = new URL(String(rawUrl).trim()); }
  catch { throw new Error('Enter the project URL, e.g. https://abcdxyz.supabase.co'); }
  const isLocalHttp = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  if (url.protocol !== 'https:' && !isLocalHttp) throw new Error('The project URL must start with https://');

  const key = String(rawKey).trim();
  if (!key) throw new Error('Enter the Supabase publishable (anon) key.');
  if (key.startsWith(SECRET_KEY_PREFIX) || readJwtRole(key) === 'service_role') {
    throw new Error('This is a secret key. Use the publishable (anon) key: a secret key must never be used in a browser.');
  }
  return { url: url.origin, key };
}

export const getConnection = () => connection;
export const hasConnection = () => Boolean(connection?.url && connection?.key);

export function saveConnection(value) {
  connection = { url: value.url, key: value.key };
  storage.set(STORAGE_KEYS.connection, connection);
}
