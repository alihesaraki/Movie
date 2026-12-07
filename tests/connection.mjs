import assert from 'node:assert/strict';
const values = new Map([
  ['session', JSON.stringify({ uid: 'owner', access: 'mock', refresh: 'r', email: 'a@example.com' })],
  ['conn', JSON.stringify({ url: 'https://example.supabase.co', key: 'sb_publishable_test' })]
]);
globalThis.localStorage = { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
const { parseConnection, hasConnection, saveConnection } = await import('../js/services/connection.js');
const { fetchOmdbKey, saveOmdbKey } = await import('../js/services/user-settings.js');

// Connection validation
assert.deepEqual(parseConnection(' https://abc.supabase.co/ ', ' sb_publishable_x '), { url: 'https://abc.supabase.co', key: 'sb_publishable_x' });
assert.deepEqual(parseConnection('http://localhost:54321', 'k'), { url: 'http://localhost:54321', key: 'k' });
assert.throws(() => parseConnection('', 'k'), /project URL/);
assert.throws(() => parseConnection('http://abc.supabase.co', 'k'), /https/);
assert.throws(() => parseConnection('https://abc.supabase.co', ' '), /publishable/);
assert.throws(() => parseConnection('https://abc.supabase.co', 'sb_secret_abc'), /secret key/);
const jwt = role => 'h.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.s';
assert.throws(() => parseConnection('https://abc.supabase.co', jwt('service_role')), /secret key/);
assert.equal(parseConnection('https://abc.supabase.co', jwt('anon')).key, jwt('anon'));

// Saved connection survives in storage
assert.equal(hasConnection(), true);
saveConnection({ url: 'https://new.supabase.co', key: 'sb_publishable_new' });
assert.equal(JSON.parse(values.get('conn')).url, 'https://new.supabase.co');

// OMDb key round trip against a mocked REST endpoint
let stored = null; const calls = [];
globalThis.fetch = async (url, options = {}) => {
  calls.push({ url, method: options.method || 'GET', apikey: options.headers.apikey });
  if (options.method === 'POST') { stored = JSON.parse(options.body); return new Response(null, { status: 204 }); }
  return Response.json(stored ? [{ omdb_key: stored.omdb_key }] : []);
};
assert.equal(await fetchOmdbKey(), '');
await saveOmdbKey('  abc123 ');
assert.deepEqual(stored, { user_id: 'owner', omdb_key: 'abc123' });
assert.equal(await fetchOmdbKey(), 'abc123');
assert.ok(calls.every(c => c.url.startsWith('https://new.supabase.co/rest/v1/user_settings') && c.apikey === 'sb_publishable_new'));
console.log('Connection and user-settings checks passed');
