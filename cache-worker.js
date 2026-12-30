import {getMeta,getChunk,inventory,setFlags,removeEpisode,trimAutomatic,prepareDeviceFile} from './media-cache.js';
import {MiB,bufferPlan} from './mobile-policy.js';
import {DownloadQueue} from './download-queue.js';
import {removeLocalAudio} from './local-audio.js';
let autoJob=null,autoAbort=null,busy=false,budget=128*MiB,localJob=null;
let protectedKeys=[];
let playbackCheck;
const post=(type,data={})=>self.postMessage({type,...data});
async function stats(){const items=await inventory();post('inventory',{items});return items;}
const downloads=new DownloadQueue({meta:getMeta,chunk:getChunk,inventory,pin:number=>setFlags(number,{pinned:true}),estimate:async()=>{try{return await navigator.storage?.estimate()||{};}catch{return{};}},emit:(type,data)=>{post(type,data);if(type==='downloaded')void stats();}});
async function process(){
 if(busy||downloads.busy)return;
 busy=true;
 try{
  while(autoJob&&!downloads.busy){
   const job=autoJob,controller=autoAbort=new AbortController();
   try{
    const meta=await getMeta(job.number,{signal:controller.signal});
    const plan=job.window?bufferPlan({...job.window,total:meta.total}):job;
    if(plan){
     const end=Math.min(plan.end,Math.ceil(meta.total/MiB)-1);
     for(let i=plan.start;i<=end&&!controller.signal.aborted;i++){
      await getChunk(job.number,i,meta,{signal:controller.signal});
      // A reopened decoder may read the file header before seeking to the
      // saved position. Keep it alongside a window that starts mid-episode.
      if(i===plan.start && i>0)await getChunk(job.number,0,meta,{signal:controller.signal});
     }
    }
    await trimAutomatic(budget,[...protectedKeys,job.number]);
    await stats();
   }catch(error){
    if(error.name!=='AbortError')post('cache-error',{number:job.number,id:job.id,message:error.message});
   }finally{
    if(autoJob===job)autoJob=null;
    post('buffer-complete',{number:job.number,id:job.id});
   }
  }
 }finally{busy=false;}
}
self.addEventListener('message',async event=>{const m=event.data;try{
 if(m.type==='watch-playback'){
  clearTimeout(playbackCheck);
  if(m.id)playbackCheck=setTimeout(()=>post('check-playback',{id:m.id}),m.delay);
  return;
 }
 if(m.type==='stats'){await stats();downloads.notify();return;}
 if(m.type==='budget'){budget=m.bytes;protectedKeys=m.keep||[];await trimAutomatic(budget,protectedKeys);return;}
 if(m.type==='protect'){protectedKeys=m.keep||[];return;}
 if(m.type==='invalidate-local'){await removeLocalAudio(m.number);return;}
 if(m.type==='prepare-local'){
  localJob?.abort();const controller=localJob=new AbortController();
  for(const number of (m.numbers||[]).slice(0,2)){
   if(controller.signal.aborted)break;
   try{
    const file=await prepareDeviceFile(number,{signal:controller.signal});
    if(file&&!controller.signal.aborted)post('local-ready',{number,file});
   }catch(error){
    // Failure to read one episode must not block preparation of the next.
    if(!controller.signal.aborted)post('cache-error',{number,message:error.message});
   }
  }
  return;
 }
 if(m.type==='clear-auto'){autoJob=null;autoAbort?.abort();await trimAutomatic(0,m.keep||[]);await stats();return;}
 if(m.type==='cancel-auto'){autoJob=null;autoAbort?.abort();return;}
 if(m.type==='playback-priority'){downloads.prioritizePlayback(m.paused);return;}
 if(m.type==='buffer'){
  if(downloads.busy){post('buffer-complete',{number:m.number,id:m.id});return;}
  autoAbort?.abort();autoJob={number:m.number,start:m.start,end:m.end,id:m.id,window:m.window};void process();return;
 }
 if(m.type==='download'){autoJob=null;autoAbort?.abort();downloads.add((m.numbers||[m.number]).slice(0,2000));return;}
 if(m.type==='pause-download'){downloads.pause(m.number);await stats();return;}
 if(m.type==='cancel-download'){downloads.cancel(m.number);await stats();return;}
 if(m.type==='remove'){const task=downloads.jobs.get(m.number)?.task;downloads.cancel(m.number);autoAbort?.abort();autoJob=null;await task;await removeEpisode(m.number);await stats();}
 }catch(error){post('cache-error',{message:error.message});}});
