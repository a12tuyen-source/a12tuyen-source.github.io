import {audioLink,cleanText,makeStory,publicUrl,voiceInfo} from './story-model.js';
import {searchText} from './curated-library.js';
export const BUSINESS_ID='kinh-doanh',BUSINESS_PREFS_KEY='cq-business-v1';
export const isEnglishEdition=(edition,book={})=>/^(?:en(?:[-_].*)?|eng|english|tieng anh)$/.test(searchText(edition?.language||book.language||''));
const safeId=value=>typeof value==='string'&&/^[a-z0-9_-]{1,140}$/i.test(value)?value:'';
const humanName=value=>{const name=cleanText(value);return !/(?:studio|channel|shine bright|bà già đọc sách|maymaymay|sách hay bizbook|radio|thư viện|đọc sách|chính tác giả|da['’]?farm)/i.test(name)&&voiceInfo('',name).status==='credited'&&!/^(?:chưa rõ|chua ro|nhiều|nhieu|tập thể|tap the|sưu tầm|suu tam|unknown|various|narrator|libriVox|BBC|sách nói|sach noi|kênh|kenh|đài|vov|voh)(?=\s|[:–-]|$)/i.test(name);};
export function editionLabel(book,edition){const same=book.editions.filter(e=>e.reader===edition.reader);return same.length>1?edition.reader+' · '+(edition.sourceTitle||'Nguồn')+' · Bản '+(same.indexOf(edition)+1):edition.reader;}
export function prepareBusinessCatalog(raw){
 const books=[],seen=new Set();let rejected=0;
 for(const input of raw?.books||[]){
  const id=safeId(input.id),title=cleanText(input.title),author=cleanText(input.author);if(!id||!title||!author||seen.has(id))continue;
  const editions=[],signatures=new Set();
  for(const edition of input.editions||[]){try{
   if(isEnglishEdition(edition,input)){rejected++;continue;}
   const eid=safeId(edition.id),sourceUrl=publicUrl(edition.sourceUrl).href,evidenceUrl=publicUrl(edition.evidenceUrl||edition.sourceUrl).href;
   const ownerNarration=id==='vi-quy-coc-tu-quyen-thuong-ai'&&eid==='quy-coc-tu-nam-20261223'&&sourceUrl==='https://a12tuyen-source.github.io/sach/vi-quy-coc-tu-quyen-thuong-ai'&&edition.chapters?.length===1&&edition.chapters[0].url==='https://a12tuyen-source.github.io/owned-audio/quy-coc-tu-quyen-thuong.mp3';
   const names=(edition.readerNames?.length?edition.readerNames:[edition.reader]).map(cleanText).filter(Boolean),evidence=cleanText(edition.voiceEvidence),collective=names.length===1&&names[0]==='LibriVox Volunteers'&&new URL(sourceUrl).hostname==='librivox.org'&&edition.humanPolicyUrl==='https://wiki.librivox.org/index.php/Recording_%26_Text_Policies';
   const sourceCredit=names.join(' · '),known=collective||names.length>0&&names.every(humanName);
   if(!eid||/\bfonos\b/i.test([edition.sourceTitle,evidence,sourceUrl].join(' '))||(!ownerNarration&&voiceInfo([evidence,edition.contentNote].join(' '),sourceCredit).status==='ai')){rejected++;continue;}
   const chapters=[],urls=new Set();for(const chapter of edition.chapters||[]){const link=audioLink(chapter.url);if(!link||urls.has(link.key))continue;urls.add(link.key);chapters.push({number:chapters.length+1,label:cleanText(chapter.title||chapter.label)||'Phần '+(chapters.length+1),url:link.url,duration:Math.max(0,Number(chapter.duration)||0)});if(chapters.length>=2000)break;}
   if(!chapters.length){rejected++;continue;}
   const signature=chapters.map(x=>x.url).join('|');if(signatures.has(signature)||editions.some(x=>x.id===eid))continue;signatures.add(signature);
   editions.push({id:eid,...(safeId(edition.progressWorkId)?{progressWorkId:safeId(edition.progressWorkId)}:{}),reader:ownerNarration?'Giọng nam AI':collective?'Nhóm tình nguyện viên LibriVox':known?sourceCredit:'Chưa rõ giọng đọc',readerNames:ownerNarration?['Giọng nam AI']:known?names:[],voiceStatus:ownerNarration?'ai':known?'credited':'unknown',sourceReaderCredit:sourceCredit,language:['vi','en'].includes(edition.language)?edition.language:input.language==='en'?'en':'vi',sourceUrl,evidenceUrl,sourceTitle:cleanText(edition.sourceTitle)||new URL(sourceUrl).hostname,voiceEvidence:ownerNarration?evidence:known?evidence||'Nguồn ghi người đọc: '+sourceCredit:(sourceCredit?'Tên kênh / nguồn ghi: '+sourceCredit+'. ':'')+'Chưa xác định người đọc; chưa xác minh giọng người hay AI.',contentType:['full','abridged','excerpt','summary'].includes(edition.contentType)?edition.contentType:'unspecified',contentNote:cleanText(edition.contentNote),duration:chapters.reduce((n,c)=>n+c.duration,0),chapters});
  }catch{rejected++;}}
  if(!editions.length)continue;seen.add(id);books.push({id,title,originalTitle:cleanText(input.originalTitle),author,category:cleanText(input.category)||'Tư duy & hiệu suất',reason:cleanText(input.reason||input.description),featured:!!input.featured,priority:Number(input.priority)||999,editions});
 }
 books.sort((a,b)=>a.priority-b.priority||a.title.localeCompare(b.title,'vi'));
 return{books,checkedAt:cleanText(raw?.checkedAt),rejected,notes:cleanText(raw?.notes)};
}
export const businessStoryId=(book,edition)=>'business-'+(edition.progressWorkId||book.id)+'--'+edition.id;
export function businessStory(book,edition){
 if(!book?.editions.includes(edition))throw Error('Bản đọc chưa thuộc cuốn sách này.');
 const base=makeStory({title:book.title,version:edition.reader,sourceUrl:edition.sourceUrl,voice:{reader:edition.reader},episodes:edition.chapters});
 return{...base,voice:{...base.voice,status:edition.voiceStatus||'credited'},id:businessStoryId(book,edition),curated:true,business:true,collection:true,workId:book.id,editionId:edition.id,author:book.author,language:edition.language,contentType:edition.contentType,contentNote:edition.contentNote,evidenceUrl:edition.evidenceUrl,voiceEvidence:edition.voiceEvidence,sourceTitle:edition.sourceTitle,subtitle:book.author+' · Đọc: '+edition.reader,resources:[],sourceDirectory:[],episodes:base.episodes.map((ep,i)=>({...ep,label:edition.chapters[i]?.label||'Phần '+ep.number,duration:edition.chapters[i]?.duration||0,sourceTitle:edition.reader,sourceUrl:edition.sourceUrl}))};
}
export function filterBusinessBooks(books,{query='',category='all',language='vi',mode='all',favorites=[]}={}){
 const terms=searchText(query).split(' ').filter(Boolean);
 return books.filter(book=>(category==='all'||book.category===category)&&(mode!=='featured'||book.featured)&&(mode!=='favorites'||favorites.includes(book.id))&&book.editions.some(e=>language==='all'||e.language===language)&&terms.every(word=>searchText([book.title,book.originalTitle,book.author,book.category,...book.editions.map(e=>e.reader)].join(' ')).includes(word)));
}
export function readBusinessPrefs(value){const raw=value&&typeof value==='object'?value:{};return{choices:raw.choices&&typeof raw.choices==='object'?raw.choices:{},favorites:Array.isArray(raw.favorites)?[...new Set(raw.favorites.filter(safeId))]:[],hiddenHistory:Object.fromEntries(Object.entries(raw.hiddenHistory&&typeof raw.hiddenHistory==='object'?raw.hiddenHistory:{}).filter(([id,at])=>safeId(id)&&Number.isFinite(at)&&at>0)),last:typeof raw.last==='string'?raw.last:''};}
