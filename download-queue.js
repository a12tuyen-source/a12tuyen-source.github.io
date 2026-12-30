const canceled=()=>Object.assign(Error('Canceled'),{name:'AbortError'});
export const downloadWait=(ms,signal)=>new Promise((resolve,reject)=>{const stop=()=>{clearTimeout(timer);reject(canceled());},timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);if(signal?.aborted)stop();else signal?.addEventListener('abort',stop,{once:true});});
// One manager owns all user downloads. Separate keys prevent cross-book collisions.
export class DownloadQueue{
 constructor({meta,chunk,inventory,pin,estimate=async()=>({}),emit=()=>{},wait=downloadWait,chunkBytes=1048576,concurrency=2,maxRetries=4}={}){Object.assign(this,{meta,chunk,inventory,pin,estimate,emit,wait,chunkBytes,concurrency,maxRetries});this.jobs=new Map();this.active=0;this.paused=false;}
 get busy(){return [...this.jobs.values()].some(j=>!['error','paused'].includes(j.state));}
 snapshot(){return [...this.jobs.values()].map(({number,state,percent,bytes,total,message})=>({number,state,percent,bytes,total,message}));}
 notify(){this.emit('downloads',{jobs:this.snapshot(),paused:this.paused});}
 add(numbers){for(const input of new Set(Array.isArray(numbers)?numbers:[numbers])){const number=/^\d+$/.test(String(input))?Number(input):input;if(!/^(?:\d+|[du]_[\w-]+)$/.test(String(number)))continue;const old=this.jobs.get(number);if(old?.state==='paused'){old.state='queued';old.message='';continue;}if(old&&old.state!=='error')continue;this.jobs.set(number,{number,state:'queued',percent:old?.percent||0,bytes:old?.bytes||0,total:old?.total||0});}this.notify();this.pump();}
 pause(number){const job=this.jobs.get(number);if(!job||job.state==='error')return;job.state='paused';job.message='Đã tạm dừng';job.controller?.abort();this.notify();this.pump();}
 cancel(number){if(number===undefined){for(const job of this.jobs.values())job.controller?.abort();this.jobs.clear();}else{this.jobs.get(number)?.controller?.abort();this.jobs.delete(number);}this.notify();}
 prioritizePlayback(paused){if(this.paused===paused)return;this.paused=paused;if(paused){for(const job of this.jobs.values())if(!['error','paused'].includes(job.state))job.controller?.abort();}this.notify();this.pump();}
 pump(){if(this.paused)return;for(const job of this.jobs.values()){if(this.active>=this.concurrency)break;if(job.state==='queued'&&!job.running){job.running=true;this.active++;job.task=this.run(job);}}}
 async run(job){const controller=job.controller=new AbortController(),signal=controller.signal,valid=()=>this.jobs.get(job.number)===job&&!signal.aborted;
  try{
   job.state='loading';this.notify();await this.pin(job.number);if(!valid())throw canceled();const meta=await this.meta(job.number,{signal});if(!valid())throw canceled();job.total=meta.total;
   const existing=(await this.inventory(job.number)).find(i=>i.number===job.number);const cached=new Set(existing?.indices||[]);job.bytes=existing?.bytes||0;job.percent=Math.floor(job.bytes/meta.total*100);const available=await this.estimate();if(!valid())throw canceled();job.remaining=meta.total-job.bytes;
   const reserved=[...this.jobs.values()].filter(j=>j!==job&&j.running).reduce((n,j)=>n+(j.remaining||0),0);
   if(job.remaining>0&&Number.isFinite(available.quota)&&available.quota-(available.usage||0)<job.remaining+reserved+8*this.chunkBytes)throw Error('Máy không còn đủ chỗ để tải tập này.');
   const chunks=Math.ceil(meta.total/this.chunkBytes);let attempts=0;
   for(let i=0;i<chunks;){
    if(!valid())throw canceled();if(cached.has(i)){i++;continue;}try{await this.chunk(job.number,i,meta,{signal});if(!valid())throw canceled();i++;attempts=0;job.state='loading';if(!cached.has(i-1)){job.bytes=Math.min(meta.total,job.bytes+Math.min(this.chunkBytes,meta.total-(i-1)*this.chunkBytes));cached.add(i-1);}job.remaining=meta.total-job.bytes;job.percent=Math.min(99,Math.floor(job.bytes/meta.total*100));job.message='';this.notify();}
    catch(error){if(error.name==='AbortError'||!valid())throw error;if(++attempts>this.maxRetries)throw error;job.state='waiting';job.message='Chờ kết nối, tự tải tiếp';this.notify();await this.wait([2000,5000,15000,30000][Math.min(attempts-1,3)],signal);}
   }
   const saved=(await this.inventory(job.number)).find(i=>i.number===job.number);if(!valid())throw canceled();if(!saved?.complete)throw Error('Chưa lưu đủ tập. Hãy kiểm tra dung lượng máy rồi thử lại.');
   job.percent=100;this.notify();this.jobs.delete(job.number);this.emit('downloaded',{number:job.number});
  }catch(error){if(this.jobs.get(job.number)!==job)return;if(error.name==='AbortError'){if(job.state!=='paused')job.state='queued';}else{job.state='error';job.message=error.message;this.emit('download-error',{number:job.number,message:error.message});}}
  finally{job.running=false;job.remaining=0;job.controller=null;this.active--;this.notify();this.pump();}
 }
}
