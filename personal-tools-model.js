import {readActivity,storyId} from './catalog-model.js';
export const BOOKMARKS_KEY='cq-bookmarks-v1';
const text=(v,max=300)=>typeof v==='string'?v.slice(0,max):'';
export function readBookmarks(raw){const seen=new Set();return(Array.isArray(raw)?raw:[]).filter(m=>m&&typeof m==='object'&&text(m.id)&&text(m.story)&&text(m.work)&&Number.isInteger(m.number)&&m.number>0&&Number.isFinite(m.position)&&m.position>=0&&m.position<864000&&!seen.has(m.id)&&(seen.add(m.id),true)).slice(0,500).map(m=>({id:text(m.id),story:text(m.story),work:text(m.work),edition:text(m.edition),number:m.number,position:m.position,resourceKey:text(m.resourceKey),title:text(m.title),reader:text(m.reader),label:text(m.label),note:text(m.note,160),createdAt:Number(m.createdAt)||0})).sort((a,b)=>b.createdAt-a.createdAt);}
export function addBookmark(marks,moment,{note='',now=Date.now(),id=globalThis.crypto?.randomUUID?.()||String(now)+'-'+Math.random().toString(36).slice(2)}={}){
 const old=marks.find(m=>m.story===moment.story&&m.resourceKey===(moment.resourceKey||'')&&m.number===moment.number&&Math.abs(m.position-moment.position)<3);
 if(old)return{marks,bookmark:old,duplicate:true};
 const bookmark=readBookmarks([{...moment,id,note,createdAt:now}])[0];if(!bookmark)throw Error('Chưa có vị trí để lưu dấu trang.');
 if(marks.length>=500)throw Error('Đã có 500 dấu trang. Xóa vài dấu không còn cần trước khi thêm.');return{marks:[bookmark,...marks],bookmark,duplicate:false};
}
export function updateBookmarkNote(marks,id,note){
 const value=text(note,160).replace(/[\u0000-\u001f\u007f]/g,' ').trim();
 return marks.map(mark=>mark.id===id?{...mark,note:value}:mark);
}
export function resolveBookmark(mark,books,aliases={}){
 for(const work of books){const edition=work.editions.find(e=>storyId(work,e)===mark.story||(work.id===(aliases[mark.work]||mark.work)&&e.id===mark.edition));if(!edition)continue;return{work,edition};}return null;
}
export function personalProgress(books,storage){const activity=readActivity(storage);let started=0,finished=0,chapters=0;const completed=[];
 for(const w of books){let touched=false,done=false;for(const e of w.editions){const p=activity.get(storyId(w,e));if(!p)continue;touched=true;chapters+=p.done||0;const total=e.mediaKeys?.length||e.chapterCount||e.chapters?.filter(c=>!w.native||c.id).length||0;if(total&&(p.done||0)>=total)done=true;}if(touched)started++;if(done){finished++;completed.push(w);}}
 return{started,finished,chapters,completed};
}
export function mediaDirectory(books){const map=new Map();for(const work of books)for(const edition of work.editions){const chapters=edition.chapters?.filter(c=>!work.native||c.id)||[];for(const [i,key]of (edition.mediaKeys||[]).entries()){const full=String(edition.mediaPrefix||'')+key;if(!map.has(full))map.set(full,{work,edition,number:chapters[i]?.number||i+1,label:chapters[i]?.label||'Phần '+(i+1)});}}return map;}
export function personalDownloads(directory,items=[],jobs=[]){const rows=new Map();for(const item of items)if(item.pinned)rows.set(String(item.number),{key:item.number,item,info:directory.get(String(item.number))});for(const job of jobs){const key=String(job.number);rows.set(key,{...rows.get(key),key:job.number,job,info:directory.get(key)});}return[...rows.values()].sort((a,b)=>Number(!!b.job)-Number(!!a.job)||(a.info?.work.title||'').localeCompare(b.info?.work.title||'','vi')||(a.info?.number||0)-(b.info?.number||0));}
