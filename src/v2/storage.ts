import type { World } from './model';
const DB='extraction-sport-v2';
type PackedSave={encoding:'gzip';data:Uint8Array};
// Retain complete historical inputs while keeping decades of saves practical.
export async function packSave(w:World):Promise<PackedSave|World>{
  if(typeof CompressionStream==='undefined')return w;
  const stream=new Blob([JSON.stringify(w)]).stream().pipeThrough(new CompressionStream('gzip'));
  return {encoding:'gzip',data:new Uint8Array(await new Response(stream).arrayBuffer())};
}
export async function unpackSave(value:PackedSave|World|undefined):Promise<World|undefined>{
  if(!value)return;
  if('encoding' in value){
    const bytes=new Uint8Array(value.data);
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }
  return value;
}
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
  const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('saves');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
});}
export async function loadWorld(key:'current'|'backup'='current'):Promise<World|undefined>{
  const db=await open();
  const stored=await new Promise<PackedSave|World|undefined>((resolve,reject)=>{
    const tx=db.transaction('saves','readonly'),r=tx.objectStore('saves').get(key);
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error);};
  });
  return unpackSave(stored);
}
export async function saveWorld(w:World):Promise<void>{
  const packed=await packSave(w),db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves');
    const previous=store.get('current');previous.onsuccess=()=>{if(previous.result)store.put(previous.result,'backup');store.put(packed,'current');};
    tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error??new Error('Save cancelled'));};
  });
}
export function exportWorld(w:World){
  const blob=new Blob([JSON.stringify(w)],{type:'application/json'}),url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download=`extraction-league-season-${w.game.season}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
