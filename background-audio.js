import {MiB} from './mobile-policy.js';
import {cacheIdentity, getMeta, getChunk, trimAutomatic} from './media-cache.js';

// One finite job per listening tab. A message event can finish its own work
// without waiting for the hidden page to run another timer or draw a frame.
const jobs = new Map();
const valid = key => /^(?:\d+|[du]_[\w-]+)$/.test(String(key));

export function backgroundAudioMessage(event) {
  const client=event.source, message=event.data;
  if (!client?.id || !message) return;
  const previous=jobs.get(client.id);
  if (message.type==='cancel-next') {
    if (previous?.id===message.id) previous.controller.abort();
    return;
  }
  if (message.type!=='warm-next' || !Number.isSafeInteger(message.id) ||
      !valid(message.number) || !valid(message.current) || String(message.current)===String(message.number) ||
      !Number.isSafeInteger(message.chunks) || message.chunks<1 || message.chunks>6 ||
      !Number.isSafeInteger(message.budget) || message.budget<16*MiB || message.budget>256*MiB) return;
  const {id,budget}=message;
  if (previous?.id===id) return;
  previous?.controller.abort();
  const controller=new AbortController(), {signal}=controller;
  const number=cacheIdentity(message.number), current=cacheIdentity(message.current);
  jobs.set(client.id,{id,controller});
  function notify(state) {
    try { client.postMessage({type:'next-buffer',id,number,state}); } catch {}
  }
  notify('started');
  event.waitUntil((async()=>{
    const timeout=setTimeout(()=>controller.abort(),25000);
    let state='incomplete';
    try {
      const meta=await getMeta(number,{signal});
      const whole=message.whole && meta.total<=Math.min(24*MiB,budget/3);
      const count=Math.min(Math.ceil(meta.total/MiB),whole?24:message.chunks,Math.floor(budget/(3*MiB)));
      for(let index=0;index<count;index++) {
        await getChunk(number,index,meta,{signal});
        if(signal.aborted)return;
        if(index===0)notify('opening');
      }
      state='finished';
    } catch {
      // Already verified chunks stay playable. The page can use its regular
      // cache worker for the missing parts when it next receives an event.
    } finally {
      clearTimeout(timeout);
      if(jobs.get(client.id)?.controller===controller) {
        jobs.delete(client.id);
        notify(state);
        try { await trimAutomatic(budget,[current,number]); } catch {}
      }
    }
  })());
}
