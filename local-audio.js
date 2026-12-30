// Disk-backed fast path for completed device downloads. Existing chunk files
// remain canonical; OPFS is an optional acceleration layer, never required.
import {MiB,parseByteRange} from './mobile-policy.js';
const DIRECTORY='cq-audio-files-v1';
const MAX_FILE=48*MiB, MAX_TOTAL=128*MiB;
const validKey=n=>/^(?:\d+|[du]_[\w-]+)$/.test(String(n));
const fileName=(n,total)=>String(n)+'-'+total+'.audio';
const storage=()=>globalThis.navigator?.storage;
async function directory(){const root=await storage()?.getDirectory?.();return root?.getDirectoryHandle(DIRECTORY,{create:true});}
export async function localAudioFile(n,meta,{openDirectory=directory}={}){
 if(!validKey(n)||!Number.isSafeInteger(meta?.total)||meta.total<=0)return null;
 try{
  const dir=await openDirectory();if(!dir)return null;
  const file=await(await dir.getFileHandle(fileName(n,meta.total))).getFile();
  return file.size===meta.total?file.slice(0,file.size,meta.type||'audio/mpeg'):null;
 }catch{return null;}
}
export async function materializeAudio(n,meta,readChunk,{openDirectory=directory,estimate=()=>storage()?.estimate?.(),signal}={}){
 if(!validKey(n)||!Number.isSafeInteger(meta?.total)||meta.total<=0||meta.total>MAX_FILE||signal?.aborted)return null;
 const existing=await localAudioFile(n,meta,{openDirectory});if(existing)return existing;
 const run=async()=>{
  const dir=await openDirectory();if(!dir)return null;
  const again=await localAudioFile(n,meta,{openDirectory});if(again)return again;
  let bytes=0;for await(const entry of dir.values()){if(entry.kind==='file')bytes+=(await entry.getFile()).size;}
  const quota=await estimate()||{};
  if(bytes+meta.total>MAX_TOTAL||Number.isFinite(quota.quota)&&quota.quota-(quota.usage||0)<meta.total+16*MiB)return null;
  const name=fileName(n,meta.total);let writable;
  try{
   const handle=await dir.getFileHandle(name,{create:true});
   if(!handle.createWritable)return null;
   writable=await handle.createWritable();
   for(let i=0;i<Math.ceil(meta.total/MiB);i++){
    if(signal?.aborted)throw Error('Canceled');
    const chunk=await readChunk(i),length=Math.min(MiB,meta.total-i*MiB);
    if(!chunk||chunk.byteLength!==length)throw Error('Incomplete device copy');
    await writable.write(chunk);
   }
   if(signal?.aborted)throw Error('Canceled');
   await writable.close();writable=null;
   return await localAudioFile(n,meta,{openDirectory});
  }catch{try{await writable?.abort();}catch{}try{await dir.removeEntry(name);}catch{}return null;}
 };
 try{
  // Serialize disk-copy creation across workers/tabs, including quota checks.
  return globalThis.navigator?.locks?.request?await navigator.locks.request('cq-opfs-materialize',{mode:'exclusive',...(signal?{signal}:{})},run):await run();
 }catch{return null;}
}
export async function removeLocalAudio(n,{openDirectory=directory}={}){
 if(!validKey(n))return;
 try{const dir=await openDirectory();if(!dir)return;for await(const e of dir.values())if(e.kind==='file'&&e.name.startsWith(String(n)+'-'))await dir.removeEntry(e.name);}catch{}
}
export function localFileResponse(request,file,meta){
 const range=parseByteRange(request.headers.get('Range'),meta.total);
 if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.total}});
 const headers=new Headers({'Content-Type':meta.type||'audio/mpeg','Content-Length':String(range.end-range.start+1),'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Audio-Cache':'device-file'});
 if(range.status===206)headers.set('Content-Range','bytes '+range.start+'-'+range.end+'/'+meta.total);
 return new Response(request.method==='HEAD'?null:file.slice(range.start,range.end+1),{status:range.status,headers});
}
