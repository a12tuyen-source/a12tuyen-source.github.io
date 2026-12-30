import {PERSONAL_TOPICS,personalTopic} from './personal-topics.js';
import {searchText,COLLECTION_ID} from './curated-library.js';
import {normalizeQuery,createSearchRank} from './smart-search.js';
import {KEY,mergeEntries} from './core.js';
import {EMBED_PROGRESS_KEY} from './embed-player.js';
import {highlyRated,receptionScore} from './reception-model.js';
export const CATALOG_VIEW_KEY='cq-catalog-view-v1';
export const SUBJECTS=[
 ['business','Kinh doanh & Kinh tế'],['personal','Tâm lý & Phát triển bản thân'],
 ['literature','Văn học & Truyện'],['history','Lịch sử & Văn hóa'],['biography','Tiểu sử & Hồi ký'],
 ['science','Khoa học & Công nghệ'],['knowledge','Tri thức tổng hợp'],['philosophy','Triết học & Tôn giáo'],
 ['life','Sức khỏe & Đời sống'],['children','Thiếu nhi & Giáo dục']
].map(([id,label])=>({id,label}));
export const EMPTY_FILTERS={type:'all',subject:'all',topic:'all',language:'all',reader:'all',mode:'all',series:'all',author:'all',classicRegion:'all'};
const compareTitles=new Intl.Collator('vi',{numeric:true}).compare;
export function describeWork(book){
 const subjects=Array.isArray(book.subjects)&&book.subjects.length?book.subjects.filter(id=>SUBJECTS.some(s=>s.id===id)):['business'];
 if(!book.subjects?.length&&/Tư duy|Giao tiếp/.test(book.category||''))subjects.push('personal');
 if(!book.subjects?.length&&/Tiểu sử/.test(book.category||''))subjects.push('biography');
 const topics=Array.isArray(book.topics)&&book.topics.length?book.topics:[book.category].filter(Boolean);
 const work={...book,type:book.type||'books',subjects:[...new Set(subjects)],topics:[...new Set(topics)]};
 work.search=searchText([book.title,book.originalTitle,book.author,...topics,...subjects.map(id=>SUBJECTS.find(s=>s.id===id)?.label),...(book.keywords||[]),book.series?.title,...book.editions.flatMap(e=>[e.reader,...e.readerNames||[]])].filter(Boolean).join(' '));
 work.titleSearch=normalizeQuery(book.title);work.authorSearch=normalizeQuery(book.author);work.search=normalizeQuery(work.search);work.fuzzySearch=normalizeQuery([book.title,book.author,...book.editions.flatMap(e=>[e.reader,...e.readerNames||[]])].join(' '));
 work.titleCompact=work.titleSearch.replace(/\s/g,'');
 return work;
}
export function nativeWork(book){
 const talks=book.collection&&!book.business;
 return describeWork({id:book.id,title:book.title,author:talks?'Lê Thẩm Dương':book.id==='chien-quoc'?'Hàn Xuyên Tử':book.author||'',
  native:book,type:talks?'talks':'stories',category:talks?'Kinh doanh & kỹ năng':'Truyện dài',
  subjects:talks?['business','personal']:['literature'],topics:talks?['Kinh doanh & kỹ năng']:['Truyện dài'],priority:talks?450:400,
  reason:book.subtitle||'',editions:[{id:book.id,reader:book.version||'Chưa rõ giọng đọc',readerNames:book.version?[book.version]:[],language:'vi',chapterCount:book.episodes.length,mediaKeys:book.episodes.filter(e=>e.id).map(e=>book.id==='chien-quoc'?e.number:e.key||'d_'+e.id),sourceUrl:book.sourceUrl,contentType:'unspecified',chapters:book.episodes}],featured:false});
}
export const storyId=(work,edition)=>work.native?work.native.id:'business-'+(edition.progressWorkId||work.id)+'--'+edition.id;
export function readActivity(storage){
 const out=new Map();
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(key!==KEY&&!key?.startsWith('cq-progress-v2:'))continue;
  try{const state=JSON.parse(storage.getItem(key)||'{}'),entries=Object.entries(state.entries||{}).filter(([n,e])=>Number(n)>0&&e&&(e.listenedAt>0||e.position>0||e.completed));
   if(!entries.length)continue;const id=key===KEY?'chien-quoc':key.slice('cq-progress-v2:'.length);
   const [selected,current]=entries.find(([n])=>Number(n)===Number(state.selected))||entries.reduce((a,b)=>(b[1].listenedAt||0)>(a[1].listenedAt||0)?b:a,entries[0]);
   out.set(id,{selected:Number(selected),position:Math.max(0,Number(current.position)||0),duration:Math.max(0,Number(current.duration)||0),completed:current.completed===true,
    listenedAt:Math.max(...entries.map(([,e])=>Number(e.listenedAt)||0)),done:entries.filter(([,e])=>e.completed).length,hasProgress:true});
  }catch{}
 }
 try{const embed=JSON.parse(storage.getItem(EMBED_PROGRESS_KEY)||'{}'),latest=Object.entries(embed.entries||{}).filter(([,e])=>e&&!e.completed&&(e.listenedAt>0||e.position>0)).sort((a,b)=>(b[1].listenedAt||0)-(a[1].listenedAt||0))[0];
  if(latest&&(!out.has(COLLECTION_ID)||(out.get(COLLECTION_ID).listenedAt||0)<(latest[1].listenedAt||0)))out.set(COLLECTION_ID,{...latest[1],resourceKey:latest[0],hasProgress:true,selected:1,done:0});
 }catch{}
 return out;
}
export function workActivity(work,activity){
 let latest,editionId;
 for(const edition of work.editions){
  const candidate=activity.get(storyId(work,edition));
  if(candidate?.hasProgress&&(!latest||candidate.listenedAt>latest.listenedAt)){latest=candidate;editionId=edition.id;}
 }
 if(latest)return {...latest,editionId};
}
export function matchingEditions(work,{language='all',reader='all'}={}){return work.editions.filter(e=>(language==='all'||e.language===language)&&(reader==='all'||searchText(e.reader).includes(searchText(reader))));}
export function searchCatalog(works,{query='',filters=EMPTY_FILTERS,sort='curated',favorites=[],activity=new Map(),saved=new Set()}={}){
 const q=normalizeQuery(query);
 const favoriteIds=filters.mode==='favorites'?new Set(favorites):null;
 if((favoriteIds&&!favoriteIds.size)||(filters.mode==='history'&&!activity.size)||(filters.mode==='saved'&&!saved.size))return [];
 const filterAuthor=filters.author&&filters.author!=='all'?searchText(filters.author):'';
 const result=works.filter(w=>(filters.type==='all'||w.type===filters.type)&&(filters.subject==='all'||w.subjects.includes(filters.subject))&&
  (!filterAuthor||searchText(w.author)===filterAuthor)&&(filters.topic==='all'||(filters.subject==='personal'&&PERSONAL_TOPICS.includes(filters.topic)?personalTopic(w)===filters.topic:w.topics.includes(filters.topic)))&&(filters.series==='all'||w.series?.id===filters.series)&&
  (!favoriteIds||favoriteIds.has(w.id))&&(filters.mode!=='history'||(()=>{const p=workActivity(w,activity);const e=w.editions.find(e=>e.id===p?.editionId),total=e?.mediaKeys?.length||e?.chapterCount||e?.chapters?.length||Infinity;return p&&(p.resourceKey?!p.completed:p.done<total);})())&&matchingEditions(w,filters).length&&
  (filters.mode!=='saved'||saved.has(w.id))&&(filters.mode!=='rated'||highlyRated(w.reception))&&(filters.mode!=='classics'||w.classic===true&&(!filters.classicRegion||filters.classicRegion==='all'||w.classicRegion===filters.classicRegion)));
 const exactAuthor=q&&!result.some(w=>w.titleSearch===q)&&result.some(w=>w.authorSearch===q);
 const ranks=new Map();
 function ranked(candidates,rank){
  return candidates.filter(work=>{const value=rank(work);if(value)ranks.set(work,value);return value>0;});
 }
 let matched=result;
 if(q){
  const rank=createSearchRank(q);
  if(exactAuthor){
   matched=result.filter(w=>w.authorSearch===q);
   for(const work of matched)ranks.set(work,rank(work));
  }else matched=ranked(result,rank);
  if(!matched.length)matched=ranked(result,createSearchRank(q,{fuzzy:true}));
 }
 const recent=sort==='recent'?new Map(matched.map(w=>[w,workActivity(w,activity)?.listenedAt||0])):null;
 const score=w=>ranks.get(w)||0;
 matched.sort((a,b)=>sort==='rating'?receptionScore(b.reception)-receptionScore(a.reception)||compareTitles(a.title,b.title):sort==='title'?compareTitles(a.title,b.title):recent?recent.get(b)-recent.get(a)||compareTitles(a.title,b.title):
  score(b)-score(a)||(a.priority||999)-(b.priority||999)||Number(b.editions.some(e=>e.language==='vi'))-Number(a.editions.some(e=>e.language==='vi'))||compareTitles(a.title,b.title));
 return matched;
}
export function readView(raw={}){
 const filters=value=>Object.fromEntries(Object.keys(EMPTY_FILTERS).map(k=>[k,k==='language'?value?.[k]==='vi'?'vi':'all':typeof value?.[k]==='string'?value[k]:'all']));
 return{query:typeof raw.query==='string'?raw.query.slice(0,200):'',browse:filters(raw.browse),search:filters(raw.search),sort:['curated','title','recent','rating'].includes(raw.sort)?raw.sort:'curated',limit:Math.min(240,Math.max(24,Number(raw.limit)||24)),scroll:Math.max(0,Number(raw.scroll)||0),recent:Array.isArray(raw.recent)?raw.recent.filter(x=>typeof x==='string').slice(0,5):[]};
}

// A topic renamed during a catalogue review must not leave a stored filter with zero valid options.
export function repairTopicFilters(view,works){
 let changed=false;
 for(const state of [view.browse,view.search]){
  if(!state||state.topic==='all')continue;
  const scoped=works.filter(w=>state.subject==='all'||w.subjects.includes(state.subject));
  const valid=state.subject==='personal'&&PERSONAL_TOPICS.includes(state.topic)?scoped.some(w=>personalTopic(w)===state.topic):scoped.some(w=>w.topics.includes(state.topic));
  if(!valid){state.topic='all';changed=true;}
 }
 return changed;
}

// Repair the brief v38 alias regression without removing either progress record.
export function migrateProgressAliases(works,storage){
 const versions=new Map();for(const w of works)for(const e of w.editions){const key='cq-progress-v2:business-undefined--'+e.id;versions.set(key,versions.has(key)?null:{w,e});}
 const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith('cq-progress-v2:business-undefined--'))keys.push(key);}
 for(const key of keys){const version=versions.get(key);if(!version)continue;try{const prior=JSON.parse(storage.getItem(key)||'null');if(!prior)continue;const target='cq-progress-v2:'+storyId(version.w,version.e),current=JSON.parse(storage.getItem(target)||'{}'),latest=x=>Math.max(0,...Object.values(x.entries||{}).map(v=>Number(v.listenedAt)||0)),base=latest(prior)>latest(current)?prior:current;storage.setItem(target,JSON.stringify({...base,entries:mergeEntries(current.entries||{},prior.entries||{})}));}catch{}}
}

// Personal lists have their own predictable order and never inherit discovery filters.
export function personalCatalog(works,{mode='history',query='',favorites=[],hiddenHistory={},activity=new Map()}={}){
 if(!['history','favorites'].includes(mode))return[];
 const found=searchCatalog(works,{query,filters:{...EMPTY_FILTERS,mode},sort:mode==='history'?'recent':'curated',favorites,activity});
 if(mode==='history')return found.filter(w=>!hiddenHistory[w.id]);
 const order=new Map(favorites.map((id,i)=>[id,i]));return found.sort((a,b)=>order.get(a.id)-order.get(b.id));
}
export function resumeActivity(work,activity,preferredEdition){
 const progress=preferredEdition?activity.get(storyId(work,preferredEdition)):workActivity(work,activity);if(!progress)return null;
 const edition=preferredEdition||work.editions.find(e=>e.id===progress.editionId)||work.editions[0];let number=progress.selected,position=progress.position,duration=progress.duration,completed=progress.completed;
 if(progress.completed&&!progress.resourceKey){
  const next=edition.chapters?edition.chapters.find(c=>c.number>number&&(!work.native||c.id)):number<(edition.chapterCount||0)?{number:number+1}:null;
  if(next){number=next.number;position=0;duration=next.duration||0;completed=false;}
 }
 return{...progress,edition,number,position,duration,completed};
}
