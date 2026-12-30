import {bookPath,bookIdFromURL} from './book-about.js';
import {time} from './core.js';
import {embedSource} from './embed-player.js';
const ident=value=>typeof value==='string'&&/^[a-z0-9_-]{1,300}$/i.test(value);
export function bookmarkShareData(mark){
 const url=new URL(bookPath(mark.work),'https://a12tuyen-source.github.io');
 url.searchParams.set('ban',mark.edition);url.searchParams.set('tap',String(mark.number));
 url.searchParams.set('t',String(Math.round(mark.position*1000)/1000));url.searchParams.set('nghe','1');
 if(mark.resourceKey)url.searchParams.set('bai',mark.resourceKey);
 const intro=(mark.label||'Phần '+mark.number)+' · '+time(mark.position)+(mark.reader?' · '+mark.reader:'');
 return {kind:'bookmark',name:mark.title,title:mark.title+' · '+time(mark.position),intro,author:'Nghe từ dấu trang',url:url.href,text:mark.title+'\n'+intro+'\nMở để nghe từ đoạn này tại Sâu Sách.'};
}
export function readBookmarkLink(value){
 const url=new URL(value,'https://a12tuyen-source.github.io'),q=url.searchParams,work=bookIdFromURL(url),edition=q.get('ban'),number=Number(q.get('tap')),position=Number(q.get('t')),resourceKey=q.get('bai')||'';
 if(q.get('nghe')!=='1'||!ident(work)||!ident(edition)||!/^\d{1,6}$/.test(q.get('tap')||'')||!Number.isInteger(number)||number<1||number>100000||!/^\d+(?:\.\d{1,3})?$/.test(q.get('t')||'')||!Number.isFinite(position)||position<0||position>=864000||resourceKey.length>300)return null;
 return {work,edition,number,position,resourceKey};
}
export function sharedBookmarkTarget(work,link){
 const edition=work.editions.find(e=>e.id===link.edition);
 if(!edition)throw Error('Bản đọc trong dấu trang không còn trong kho.');
 const resource=link.resourceKey?work.native?.resources?.find(r=>embedSource(r.url)?.key===link.resourceKey):null;
 if(link.resourceKey&&!resource)throw Error('Bài nói trong dấu trang không còn trong kho.');
 const chapter=edition.chapters?.find(c=>c.number===link.number&&(!work.native||c.id));
 if(!resource&&!chapter)throw Error('Tập trong dấu trang không còn trong kho.');
 return {number:link.number,position:link.position,...(resource?{resource}:{})};
}
