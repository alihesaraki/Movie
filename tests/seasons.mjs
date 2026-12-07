import assert from 'node:assert/strict';
const cache = new Map([['session', JSON.stringify({uid:'test'})]]);
globalThis.localStorage = {getItem:k=>cache.get(k), setItem:(k,v)=>cache.set(k,v)};
const toast = {classList:{add(){}, remove(){}}};
globalThis.document = {querySelector:()=>toast};
const {recheckShow,needsSeasonRefresh} = await import('../js/features/seasons.js');
const {setItems} = await import('../js/store/items-store.js');
const item = {id:'a',type:'show',title:'Example',year:2020,progress:'all',seasons:5};
setItems([item]);
let future = true, pause, ambiguous = false, limited = false;
globalThis.fetch = async url => {
  if (limited) return new Response('',{status:429,headers:{'Retry-After':'120'}});
  if (url.includes('/search/')) {
    const hit = {show:{id:1,name:'Example',premiered:'2020-01-01'}};
    return Response.json(ambiguous ? [hit,hit] : [hit]);
  }
  if (!url.endsWith('/episodes')) return Response.json({id:1});
  if (pause) await pause;
  return Response.json([{season:5,airdate:'2000-01-01'},{season:6,airdate:future?'2999-01-01':'2001-01-01'}]);
};
await recheckShow(item); assert.equal(item.progress,'c5');
future=false; await recheckShow(item); assert.equal(item.progress,'n5');
item.progress='c5'; item.seasons=5;
let release; pause=new Promise(r=>release=r);
const pending=recheckShow(item); item.progress=null; release(); await pending;
assert.equal(item.progress,null); assert.equal(item.seasons,6);
const other={...item,id:'b',progress:'all',seasons:null}; setItems([other]);
ambiguous=true; await assert.rejects(recheckShow(other),/not-found/); assert.equal(other.progress,'unknown'); assert.equal(other.seasons,null);
limited=true; await assert.rejects(recheckShow(other),/429/); assert.equal(needsSeasonRefresh({id:'another'}),false);
console.log('Season regression checks passed');
