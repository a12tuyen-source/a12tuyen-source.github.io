import {creatureArt} from './garden-art.js';
import {bookCompletionWish} from './book-wishes.js';
const rank={egg:1,caterpillar:2,cocoon:3,butterfly:4};
export function gardenMilestone(entry){
 if(!entry.goal&&entry.complete)return {level:5,stage:'butterfly',kind:'complete',title:'Bạn đã nghe trọn một cuốn sách',message:bookCompletionWish(entry.work||{title:entry.title})};
 if(!entry.goal&&entry.stage==='egg'&&entry.total>0){
  const remaining=Math.max(1,Math.ceil((.3-entry.ratio)*entry.total-1e-7));
  if(entry.ratio>=.25||remaining===1)return {level:1.5,stage:'caterpillar',title:'Sắp đón một chú sâu',message:'“'+entry.title+'” · Nghe thêm khoảng '+remaining+' tập để trứng nở thành sâu.'};
 }
 if(entry.stage==='caterpillar')return {level:2,stage:'caterpillar',title:'Một chú sâu đã đến vườn',message:'Trứng của '+(entry.goal?'hành trình ':'sách ')+'“'+entry.title+'” đã nở thành sâu.'};
 if(entry.stage==='cocoon')return {level:3,stage:'cocoon',title:'Sâu đã tạo kén',message:'Sâu của '+(entry.goal?'hành trình ':'sách ')+'“'+entry.title+'” đã tạo kén. Cùng chờ ngày đón bướm nhé.'};
 return null;
}

// Checkpoints are local to this browser and profile; listening data remains the source of truth.
export class GardenNoticeTracker{
 constructor(storage){this.storage=storage;this.scope=null;this.levels=new Map();this.pending=new Map();}
 update(entries,scope='guest'){
  if(this.scope!==scope){this.scope=scope;this.pending.clear();let saved;try{this.lastSaved=this.storage.getItem('cq-garden-notices-v1:'+scope);saved=JSON.parse(this.lastSaved||'null');}catch{}
   this.initialized=saved?.version===1;this.completionBaseline=saved?.completionVersion===1;this.levels=new Map(this.initialized&&Array.isArray(saved.levels)?saved.levels.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isFinite(x[1])):[]);
  }
  try{const raw=this.storage.getItem('cq-garden-notices-v1:'+scope);if(raw!==this.lastSaved){this.lastSaved=raw;const saved=JSON.parse(raw||'null');if(saved?.version===1&&Array.isArray(saved.levels))for(const [id,level]of saved.levels){if(typeof id!=='string'||!Number.isFinite(level))continue;this.levels.set(id,Math.max(this.levels.get(id)||0,level));if(level>=(this.pending.get(id)?.level||Infinity))this.pending.delete(id);}}}catch{}
  let changed=!this.completionBaseline;
  if(!this.completionBaseline){for(const entry of entries)if(entry.complete&&!entry.goal)this.levels.set(entry.id,5);this.completionBaseline=true;}
  for(const entry of entries){
   const event=gardenMilestone(entry),level=Math.max(rank[entry.stage]||0,event?.level||0),previous=this.levels.get(entry.id)||0;
   if(level>previous){this.levels.set(entry.id,level);changed=true;if(this.initialized&&event)this.pending.set(entry.id,{...event,id:entry.id,work:entry.work});else this.pending.delete(entry.id);}
   if(!event||event.level<(this.pending.get(entry.id)?.level||0))this.pending.delete(entry.id);
  }
  if(this.pending.size>3)this.pending=new Map([...this.pending].sort((a,b)=>b[1].level-a[1].level).slice(0,3));
  if(changed||!this.initialized){this.initialized=true;try{this.lastSaved=JSON.stringify({version:1,completionVersion:1,levels:[...this.levels]});this.storage.setItem('cq-garden-notices-v1:'+scope,this.lastSaved);}catch{}}
 }
 take(){const event=[...this.pending.values()].sort((a,b)=>b.level-a.level)[0];if(event)this.pending.delete(event.id);return event;}
}

export class NotificationInbox{
 constructor(storage,scope){this.storage=storage;this.key='cq-notification-inbox-v1:'+scope;this.items=[];this.sync();}
 sync(){try{const rows=JSON.parse(this.storage.getItem(this.key)||'[]');if(Array.isArray(rows))this.items=rows.filter(r=>r&&typeof r.key==='string'&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.message==='string'&&Number.isFinite(r.at)&&r.at>0&&r.at<=8640000000000000).slice(0,50);}catch{}}
 save(){try{this.storage.setItem(this.key,JSON.stringify(this.items));}catch{}}
 add(event,now=Date.now()){this.sync();const key=event.id+'|'+event.level;if(this.items.some(r=>r.key===key))return false;this.items.unshift({key,id:event.id,title:event.title,message:event.message,stage:event.stage,kind:event.kind||'garden',book:event.work?.title||'',at:now,readAt:0});this.items=this.items.slice(0,50);this.save();return true;}
 read(key,now=Date.now()){this.sync();for(const row of this.items)if((!key||row.key===key)&&!row.readAt)row.readAt=now;this.save();}
 get unread(){return this.items.filter(r=>!r.readAt).length;}
}

export function setupGardenNotices({onOpen}){
 const $=id=>document.getElementById(id),bell=$('notificationBell'),dialog=$('notificationsDialog');
 const tracker=new GardenNoticeTracker(localStorage);let scope='',inbox,renderKey='';
 function owner(){try{return localStorage.getItem('cq-code-owner-v1')||'guest';}catch{return 'guest';}}
 function selectScope(){const next=owner();if(next!==scope){scope=next;inbox=new NotificationInbox(localStorage,scope);renderKey='';}}
 function render(){
  selectScope();inbox.sync();const unread=inbox.unread;
  bell.classList.toggle('has-unread',unread>0);bell.setAttribute('aria-label',unread?'Gửi bạn: '+unread+' tin chưa đọc':'Gửi bạn');bell.title=unread?unread+' lời nhắn chưa đọc':'Gửi bạn';
  const count=$('notificationUnread');count.hidden=!unread;count.textContent=unread>9?'9+':String(unread);
  $('notificationSummary').textContent=unread?unread+' tin chưa đọc':inbox.items.length?'Bạn đã đọc hết lời nhắn':'Chưa có lời nhắn';$('readAllNotifications').hidden=!unread;
  if(!dialog.open)return;const key=JSON.stringify(inbox.items);if(renderKey===key)return;renderKey=key;const list=$('notificationList');list.replaceChildren();
  if(!inbox.items.length)return;
  for(const row of inbox.items){
   const button=document.createElement('button');button.type='button';button.className='notification-item'+(!row.readAt?' is-unread':'');
   const art=document.createElement('span');art.className='notification-art';art.setAttribute('aria-hidden','true');art.append(creatureArt(row.stage,{journey:row.id.startsWith('journey:')},100));
   const copy=document.createElement('span');copy.className='notification-copy';const title=document.createElement('strong'),message=document.createElement('span'),time=document.createElement('time'),hint=document.createElement('small');
   title.textContent=row.title;message.textContent=row.message;time.dateTime=new Date(row.at).toISOString();time.textContent=new Date(row.at).toLocaleString('vi-VN',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});hint.textContent='Xem trong vườn →';copy.append(title,message,time,hint);button.append(art,copy);
   button.setAttribute('aria-label',(!row.readAt?'Chưa đọc. ':'')+row.title+'. '+row.message);button.onclick=()=>{inbox.read(row.key);render();dialog.close();onOpen(row.id);};list.append(button);
  }
 }
 bell.onclick=()=>{bell.setAttribute('aria-expanded','true');renderKey='';if(!dialog.open)dialog.showModal();render();};
 $('closeNotifications').onclick=()=>dialog.close();$('readAllNotifications').onclick=()=>{inbox.read();renderKey='';render();};
 dialog.addEventListener('close',()=>{bell.setAttribute('aria-expanded','false');bell.focus({preventScroll:true});});
 let outside=false;const isOutside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
 dialog.addEventListener('pointerdown',e=>{outside=e.target===dialog&&isOutside(e);});dialog.addEventListener('click',e=>{if(outside&&e.target===dialog&&isOutside(e))dialog.close();outside=false;});
 window.addEventListener('storage',event=>{if(event.key===inbox?.key){renderKey='';render();}});
 render();
 return{complete(work){selectScope();tracker.update([{id:work.id,title:work.title,work,complete:true}],scope);let event;while((event=tracker.take()))inbox.add(event);render();},refresh(entries){selectScope();tracker.update(entries,scope);let event;while((event=tracker.take()))inbox.add(event);render();},clear(){if(dialog.open)dialog.close();}};
}
