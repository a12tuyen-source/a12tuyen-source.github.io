import {pagesNetwork} from './pages-audio.js';
import {MiB,parseByteRange} from './mobile-policy.js';
import {localAudioFile,materializeAudio,removeLocalAudio,localFileResponse} from './local-audio.js';
export const AUDIO_CACHE='cq-audio-v2', META_CACHE='cq-meta-v2';
export const cacheIdentity=n=>/^\d+$/.test(String(n))?Number(n):String(n);
const origin=()=>globalThis.location?.origin||'https://example.test';
const key=(kind,n,index)=>origin()+'/__cq/'+kind+'/'+n+(index===undefined?'':'/'+index);
const cache=()=>caches.open(AUDIO_CACHE),metaCache=()=>caches.open(META_CACHE);
const abortError=()=>Object.assign(Error('Canceled'),{name:'AbortError'});
function check(signal){if(signal?.aborted)throw abortError();}
async function jsonRead(url){const r=await(await metaCache()).match(url);return r?r.json():null;}
async function jsonWrite(url,value){await(await metaCache()).put(url,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));}
export async function getFlags(n){return await jsonRead(key('flags',n))||{};}
export async function setFlags(n,flags){await jsonWrite(key('flags',n),{...await getFlags(n),...flags});}
export async function getMeta(n,{network=pagesNetwork,signal}={}){
 const saved=await jsonRead(key('meta',n));if(saved?.total>0)return saved;
 check(signal);const r=await network('/audio/'+n+'?meta=1',{signal,cache:'no-store'});if(!r.ok)throw Error('Không lấy được thông tin âm thanh.');
 const value=await r.json();if(!Number.isSafeInteger(value.total)||value.total<=0)throw Error('Thông tin âm thanh chưa hợp lệ.');
 const meta={number:n,total:value.total,type:/^audio\/[a-z0-9.+-]+$/i.test(value.type||'')?value.type:'audio/mpeg',etag:typeof value.etag==='string'?value.etag:'',modified:typeof value.modified==='string'?value.modified:'',updated:Date.now()};await jsonWrite(key('meta',n),meta);return meta;
}
async function boundedBody(response,expected){
 const reader=response.body.getReader();const bytes=new Uint8Array(expected);let size=0;
 try{for(;;){const r=await reader.read();if(r.done)break;if(size+r.value.byteLength>expected)throw Error('Đoạn âm thanh quá lớn.');bytes.set(r.value,size);size+=r.value.byteLength;}}
 catch(error){await reader.cancel().catch(()=>{});throw error;}
 if(size!==expected)throw Error('Chưa tải đủ đoạn âm thanh.');return bytes;
}
const inFlight=new Map();
function validatorsMatch(meta,response){return (!meta.etag||!response.headers.get('ETag')||meta.etag===response.headers.get('ETag'))&&(!meta.modified||!response.headers.get('Last-Modified')||meta.modified===response.headers.get('Last-Modified'));}
async function readValidChunk(audioCache,url,index,meta){
 const hit=await audioCache.match(url);if(!hit)return null;
 const bytes=new Uint8Array(await hit.arrayBuffer());
 if(bytes.length===Math.min(MiB,meta.total-index*MiB))return bytes;
 await audioCache.delete(url);return null;
}
export async function getChunk(n,index,meta,{network=pagesNetwork,signal,persist=true}={}){
 check(signal);const url=key('chunk',n,index),audioCache=await cache();let hit=await readValidChunk(audioCache,url,index,meta);if(hit)return hit;
 const transfer=async()=>{
  check(signal);const existing=await readValidChunk(audioCache,url,index,meta);if(existing)return existing;
  const start=index*MiB,end=Math.min(meta.total-1,start+MiB-1);if(start>=meta.total)throw Error('Đoạn âm thanh không tồn tại.');
  const response=await network('/audio/'+n+'?part='+index,{headers:{Range:'bytes='+start+'-'+end},signal,cache:'no-store'});
  if(response.status!==206||!validatorsMatch(meta,response)||response.headers.get('Content-Range')!=='bytes '+start+'-'+end+'/'+meta.total) {await response.body?.cancel();throw Error('Kết nối chưa trả đúng đoạn âm thanh.');}
  const bytes=await boundedBody(response,end-start+1);check(signal);
  if(persist)try{await audioCache.put(url,new Response(bytes,{headers:{'Content-Type':'audio/mpeg','X-Audio-Total':String(meta.total),'X-Cached-At':String(Date.now()),'Content-Length':String(bytes.byteLength)}}));}catch{/* Streaming still works when storage is full. */}
  return bytes;
 };
 const locks=globalThis.navigator?.locks;
 if(locks?.request)return locks.request('cq-'+n+'-'+index,{...(signal?{signal}:{}),mode:'exclusive'},transfer);
 // Avoid duplicate transfers within this worker when Web Locks is unavailable.
 if(inFlight.has(url)){try{await inFlight.get(url);}catch{}check(signal);hit=await readValidChunk(audioCache,url,index,meta);if(hit)return hit;}
 const work=transfer();inFlight.set(url,work);try{return await work;}finally{if(inFlight.get(url)===work)inFlight.delete(url);}
}
export async function cachedRange(request,{network=pagesNetwork}={}){
 const url=new URL(request.url),n=cacheIdentity(url.pathname.split('/').pop());
 const meta=await getMeta(n,{network,signal:request.signal}),range=parseByteRange(request.headers.get('Range'),meta.total);
 if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.total}});
 const headers=new Headers({'Content-Type':meta.type,'Content-Length':String(range.end-range.start+1),'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Audio-Cache':'device-chunks'});
 if(range.status===206)headers.set('Content-Range','bytes '+range.start+'-'+range.end+'/'+meta.total);
 if(request.method==='HEAD')return new Response(null,{status:range.status,headers});
 let offset=range.start;const controller=new AbortController();
 const body=new ReadableStream({async pull(stream){if(offset>range.end){stream.close();return;}try{const index=Math.floor(offset/MiB),bytes=await getChunk(n,index,meta,{network,signal:controller.signal});const start=offset-index*MiB,end=Math.min(bytes.byteLength,range.end-index*MiB+1);stream.enqueue(bytes.subarray(start,end));offset=index*MiB+end;if(offset>range.end)stream.close();}catch(error){stream.error(error);}},cancel(){controller.abort();}});
 return new Response(body,{status:range.status,headers});
}
// A download may fill a gap after the browser has already opened the URL.
// Race a slow or failed read against a *validated* cache lookup. Never wait for
// a download lock on the playback path. Healthy reads do not touch storage.
async function readOrRecover(read, lookup, signal, probeMs) {
 let timer,done=false,probes=0;
 const stop=()=>{done=true;clearTimeout(timer);};
 const local=async()=>{try{return await lookup();}catch{return null;}};
 let onAbort;
 const backup=new Promise((resolve,reject)=>{
  onAbort=()=>reject(abortError());
  signal.addEventListener('abort',onAbort,{once:true});
  const probe=async()=>{
   if(done)return;
   const chunk=await local();
   if(done)return;
   if(chunk)resolve({chunk});
   // The player has its own deadline. Stop polling even if an abandoned
   // browser request fails to propagate cancellation.
   else if(++probes<9)timer=setTimeout(probe,probeMs);
  };
  timer=setTimeout(probe,probeMs);
 });
 try{
  return await Promise.race([read().then(value=>({value}),async error=>{
   if(done||signal.aborted)throw error;
   const chunk=await local();
   if(chunk)return {chunk};
   throw error;
  }),backup]);
 }finally{stop();signal.removeEventListener('abort',onAbort);}
}

// Keep one byte cursor for disk and HTTP. A pending response belongs only to
// its own gap. Abort it when a saved chunk takes over, never abort the media URL.
async function localPlayback(request,n,meta,audioCache,{network,probeMs}){
 const range=parseByteRange(request.headers.get('Range'),meta.total);
 if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.total}});
 let offset=range.start,source=null,closed=false;
 const read=index=>readValidChunk(audioCache,key('chunk',n,index),index,meta);
 const startIndex=Math.floor(offset/MiB);
 let first=request.method==='HEAD'?await audioCache.match(key('chunk',n,startIndex)):await read(startIndex);
 if(!first && ((startIndex+1)*MiB>range.end || !await audioCache.match(key('chunk',n,startIndex+1))))return null;
 const headers=new Headers({'Content-Type':meta.type||'audio/mpeg','Content-Length':String(range.end-range.start+1),'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Audio-Cache':'device-chunks'});
 if(range.status===206)headers.set('Content-Range','bytes '+range.start+'-'+range.end+'/'+meta.total);
 if(request.method==='HEAD')return new Response(null,{status:range.status,headers});
 const controller=new AbortController();
 function disconnect(){
  const old=source;
  source=null;
  if(old){old.controller.abort();void old.reader?.cancel().catch(()=>{});}
 }
 const abort=()=>{controller.abort();disconnect();};
 const cleanup=()=>request.signal?.removeEventListener('abort',abort);
 request.signal?.addEventListener('abort',abort,{once:true});
 if(request.signal?.aborted)abort();
 async function readGap(gap){
  const signal=gap.controller.signal;
  if(!gap.reader){
   const h=new Headers(request.headers);
   h.set('Range','bytes='+gap.start+'-'+gap.end);h.delete('If-Range');
   const remote=await network(new Request(request,{headers:h,signal}));
   if(signal.aborted){void remote.body?.cancel().catch(()=>{});throw abortError();}
   if(remote.status!==206||!validatorsMatch(meta,remote)||remote.headers.get('Content-Range')!=='bytes '+gap.start+'-'+gap.end+'/'+meta.total){
    void remote.body?.cancel().catch(()=>{});throw Error('Audio range changed');
   }
   gap.reader=remote.body.getReader();
  }
  const part=await gap.reader.read();check(signal);
  if(part.done)throw Error('Incomplete audio range');
  if(part.value.byteLength>gap.end-offset+1)throw Error('Audio range too large');
  return part.value;
 }
 const body=new ReadableStream({
  async pull(stream){
   try{
    check(controller.signal);
    const index=Math.floor(offset/MiB);
    let chunk=first;first=null;
    // Revisit storage at chunk boundaries even when the upstream response
    // covers the entire rest of the episode. A late download can now take over.
    if(!chunk && source?.checked!==index){
     // A storage eviction or read failure must not terminate a viable stream.
     try{chunk=await read(index);}catch{chunk=null;}
     check(controller.signal);
     if(source)source.checked=index;
    }
    let value;
    if(!chunk){
     if(!source){
      const next=(index+1)*MiB;
      const follows=next<=range.end && await audioCache.match(key('chunk',n,index+1));
      check(controller.signal);
      source={controller:new AbortController(),checked:index,start:offset,end:follows?next-1:range.end};
     }
     const current=source;
     const result=await readOrRecover(()=>readGap(current),()=>read(index),controller.signal,probeMs);
     check(controller.signal);
     chunk=result.chunk;value=result.value;
    }
    if(chunk){
     disconnect();
     const start=offset-index*MiB;
     value=chunk.subarray(start,Math.min(chunk.length,range.end-index*MiB+1));
    }
    offset+=value.byteLength;
    stream.enqueue(value);
    if(source&&offset>source.end)disconnect();
    if(offset>range.end){closed=true;cleanup();stream.close();}
   }catch(error){closed=true;cleanup();abort();stream.error(error);}
  },
  cancel(){if(!closed){closed=true;cleanup();abort();}}
 });
 return new Response(body,{status:range.status,headers});
}
// Keep the existing cache format so previously downloaded books stay usable.
export async function prepareDeviceFile(n,{signal}={}){
 const meta=await jsonRead(key('meta',n));
 if(!Number.isSafeInteger(meta?.total)||meta.total<=0||signal?.aborted)return null;
 const audioCache=await cache();
 const file=await materializeAudio(n,meta,async index=>{
  const hit=await audioCache.match(key('chunk',n,index));
  return hit?new Uint8Array(await hit.arrayBuffer()):null;
 },{signal});
 if(file||signal?.aborted)return file;
 // Private storage can be unsupported, over its copy budget, or unable to
 // represent a long media key. Compose existing blobs instead of allocating
 // one large byte array. Only the active and next episode are kept alive.
 // Very large files keep the range-based service worker path.
 if(meta.total>64*MiB)return null;
 const parts=[];
 for(let i=0;i<Math.ceil(meta.total/MiB);i++){
  if(signal?.aborted)return null;
  const hit=await audioCache.match(key('chunk',n,i));
  if(!hit)return null;
  const part=await hit.blob();
  if(part.size!==Math.min(MiB,meta.total-i*MiB))return null;
  parts.push(part);
 }
 return signal?.aborted?null:new Blob(parts,{type:meta.type||'audio/mpeg'});
}
export async function playbackAudio(request,{network=pagesNetwork,probeMs=2000}={}){
 const url=new URL(request.url),n=cacheIdentity(url.pathname.split('/').pop());
 if(url.searchParams.get('repair')==='1')return network(request);
 let saved;
 try{
  saved=await jsonRead(key('meta',n));
  if(saved?.total>0){
   if(url.searchParams.get('chunks')!=='1'){
    const file=await localAudioFile(n,saved);if(file)return localFileResponse(request,file,saved);
   }
   const local=await localPlayback(request,n,saved,await cache(),{network,probeMs});if(local)return local;
  }
 }catch{}
 try{const response=await network(request);if(response.ok||!saved)return response;await response.body?.cancel();}
 catch(error){if(!saved)throw error;}
 return cachedRange(request,{network});
}
export async function inventory(onlyNumber){
 const audioCache=await cache(),keys=await audioCache.keys(),groups=new Map();
 for(const request of keys){const m=/\/chunk\/([\w-]+)\/(\d+)$/.exec(new URL(request.url).pathname);if(!m)continue;const n=cacheIdentity(m[1]);if(onlyNumber!==undefined&&n!==cacheIdentity(onlyNumber))continue;if(!groups.has(n))groups.set(n,[]);groups.get(n).push(+m[2]);}
 const items=[],entries=[...groups];let cursor=0;
 await Promise.all(Array.from({length:Math.min(8,entries.length)},async()=>{for(;;){const i=cursor++;if(i>=entries.length)return;const [number,indices]=entries[i];const [meta,flags]=await Promise.all([jsonRead(key('meta',number)),getFlags(number)]);if(!meta)continue;indices.sort((a,b)=>a-b);const bytes=indices.reduce((sum,i)=>sum+Math.min(MiB,meta.total-i*MiB),0);items.push({number,total:meta.total,bytes,indices,complete:indices.length===Math.ceil(meta.total/MiB)&&indices.every((index,i)=>index===i),pinned:!!flags.pinned});}}));
 return items.sort((a,b)=>String(a.number).localeCompare(String(b.number),undefined,{numeric:true}));
}
export async function removeEpisode(n){await removeLocalAudio(n);const audioCache=await cache();for(const request of await audioCache.keys())if(new URL(request.url).pathname.startsWith('/__cq/chunk/'+n+'/'))await audioCache.delete(request);await(await metaCache()).delete(key('flags',n));await(await metaCache()).delete(key('meta',n));}
export async function trimAutomatic(budget,keep=[]){
 const audioCache=await cache(),items=await inventory();let automatic=items.filter(x=>!x.pinned).reduce((s,x)=>s+x.bytes,0);
 if(automatic<=budget)return;
 const pinned=new Set(items.filter(x=>x.pinned).map(x=>x.number));const candidates=[];
 for(const request of await audioCache.keys()){const m=/\/chunk\/([\w-]+)\//.exec(new URL(request.url).pathname);if(!m||pinned.has(cacheIdentity(m[1]))||keep.includes(cacheIdentity(m[1])))continue;const r=await audioCache.match(request);candidates.push({request,number:cacheIdentity(m[1]),at:Number(r.headers.get('X-Cached-At'))||0,size:Number(r.headers.get('Content-Length'))||MiB});}
 candidates.sort((a,b)=>a.at-b.at);const removed=new Set();for(const item of candidates){if(automatic<=budget)break;await audioCache.delete(item.request);automatic-=item.size;removed.add(item.number);}for(const n of removed)await removeLocalAudio(n);
}
