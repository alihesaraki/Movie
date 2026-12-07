import assert from 'node:assert/strict';
const values = new Map([['session', JSON.stringify({uid:'owner',access:'mock'})], ['conn', JSON.stringify({url:'https://example.supabase.co',key:'sb_publishable_test'})]]);
globalThis.localStorage = {getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v)};
globalThis.document = {querySelector:()=>({})};
const {syncAll,flushPendingChanges,deleteTitle} = await import('../js/features/sync.js');
const {getItem,markDirty} = await import('../js/store/items-store.js');
let row={id:'1',type:'movie',title:'Old'}, revision=1, pulls=0, writes=[], release;
globalThis.fetch = async (url, opts) => {
  if(url.includes('catalog_versions')) return Response.json([{version:revision}]);
  if(opts.method==='POST') {writes.push('save'); await new Promise(r=>release=r); revision++; return new Response(null,{status:204});}
  if(opts.method==='DELETE') {writes.push('delete'); row=null; revision++; return new Response(null,{status:204});}
  pulls++; return Response.json(row?[row]:[]);
};
await Promise.all([syncAll(),syncAll()]); assert.equal(pulls,1);
const openDialogItem=getItem('1'); await syncAll(); assert.equal(pulls,1);
row.title='Remote'; revision++; await syncAll(); assert.equal(pulls,2);
assert.equal(getItem('1'),openDialogItem); assert.equal(openDialogItem.title,'Remote');
openDialogItem.title='Edited'; markDirty(openDialogItem);
const save=flushPendingChanges(), deletion=deleteTitle('1');
await new Promise(r=>setImmediate(r)); assert.deepEqual(writes,['save']); release();
await Promise.all([save,deletion]); assert.deepEqual(writes,['save','delete']); assert.equal(getItem('1'),undefined);
await syncAll(); assert.equal(getItem('1'),undefined);
console.log('Sync regression checks passed');
