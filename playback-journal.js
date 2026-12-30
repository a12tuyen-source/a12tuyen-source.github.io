// A tiny, device-only flight recorder. No network, account ID or source URL.
const KEY='cq-playback-diagnostics-v1', LIMIT=200;
export class PlaybackJournal{
 constructor({storage,context=()=>({}),now=Date.now}={}){
  Object.assign(this,{storage,context,now});this.entries=[];this.last=new Map();this.persistedAt=0;
  try{const saved=JSON.parse(storage?.getItem(KEY)||'[]');if(Array.isArray(saved))this.entries=saved.slice(-LIMIT);}catch{}
 }
 record(event,detail='',{force=false}={}){
  const t=this.now(),key=event+':'+detail;
  if(!force&&this.last.has(key)&&t-this.last.get(key)<3000)return;
  if(this.last.size>LIMIT)this.last.clear();this.last.set(key,t);
  let ctx={};try{ctx=this.context()||{};}catch{}
  this.entries.push({at:new Date(t).toISOString(),event,detail:String(detail).slice(0,120),...ctx});
  if(this.entries.length>LIMIT)this.entries.splice(0,this.entries.length-LIMIT);
  if(force||t-this.persistedAt>5000)this.flush();
 }
 flush(){try{this.storage?.setItem(KEY,JSON.stringify(this.entries));this.persistedAt=this.now();}catch{}}
 report({version='',platform=''}={}){this.flush();return JSON.stringify({version,platform,createdAt:new Date(this.now()).toISOString(),events:this.entries},null,2);}
}
