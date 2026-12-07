// Supabase client: sign-in, session handling and authenticated REST requests.
import { getConnection, saveConnection } from './connection.js';
import { storage, STORAGE_KEYS } from '../core/storage.js';

class AuthError extends Error {
  constructor() { super('auth'); this.name = 'AuthError'; }
}
export const isAuthError = error => error instanceof AuthError;

let session = storage.get(STORAGE_KEYS.session, null);   // { access, refresh, uid, email }
let onSessionLost = () => {};

export const getSession = () => session;
// Called when the session cannot be renewed any more (the login screen should be shown).
export const setSessionLostHandler = handler => { onSessionLost = handler; };

async function authRequest(connection, path, body) {
  let response;
  try {
    response = await fetch(`${connection.url}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: connection.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    throw new Error('Could not reach Supabase. Check the project URL and your connection.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error_description || data.msg || data.message || 'Sign-in failed'), { status: response.status });
  return data;
}

function saveSession(data) {
  session = { access: data.access_token, refresh: data.refresh_token, uid: data.user.id, email: data.user.email };
  storage.set(STORAGE_KEYS.session, session);
}

// `connection` ({ url, key }) is kept only after the sign-in succeeded.
export async function signInWithPassword(email, password, connection) {
  const data = await authRequest(connection, 'token?grant_type=password', { email, password });
  saveConnection(connection);
  saveSession(data);
  storage.remove(STORAGE_KEYS.skipAutoLogin);
}

let renewal;
function renewSession() {
  if (!renewal) renewal = (async () => {
    const original = session;
    if (!original) throw new AuthError();
    try {
      const data = await authRequest(getConnection(), 'token?grant_type=refresh_token', { refresh_token: original.refresh });
      if (session !== original || data.user.id !== original.uid) throw new AuthError();
      saveSession(data);
    } catch (error) {
      if (session === original && [400,401,403].includes(error.status)) { signOut(); onSessionLost(); throw new AuthError(); }
      throw error;
    }
  })().finally(() => { renewal = null; });
  return renewal;
}

export function signOut({ manual = false } = {}) {
  session = null;
  storage.remove(STORAGE_KEYS.session);
  if (manual) storage.set(STORAGE_KEYS.skipAutoLogin, true);
}

// Authenticated REST request; renews the token once when the server answers 401.
export async function apiRequest(path, options = {}, canRetry = true) {
  const original = session;
  const connection = getConnection();
  if (!original || !connection) throw new AuthError();
  const response = await fetch(`${connection.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: connection.key,
      Authorization: 'Bearer ' + session.access,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (response.status === 401 && canRetry) {
    if (!session || session.uid !== original.uid) throw new AuthError();
    if (session === original) await renewSession();
    return apiRequest(path, options, false);
  }
  if (!response.ok) throw Object.assign(new Error(await response.text()), {status: response.status});
  return response;
}
