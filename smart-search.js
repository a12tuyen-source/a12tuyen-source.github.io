import {searchText} from './curated-library.js';
// Keep accents optional and punctuation/word spacing forgiving, without changing the user's query.
export const normalizeQuery=value=>searchText(String(value||'')).replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const compact=value=>value.replace(/\s/g,'');
export function withinEdits(a,b,max=1){
 if(Math.abs(a.length-b.length)>max)return false;
 let prev=Array.from({length:b.length+1},(_,i)=>i),before;
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++){next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(before&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])next[j]=Math.min(next[j],before[j-2]+1);}if(Math.min(...next)>max)return false;before=prev;prev=next;}return prev[b.length]<=max;
}
export function searchRank(work,query,{fuzzy=false}={}){
 return createSearchRank(query,{fuzzy})(work);
}
export function createSearchRank(query,{fuzzy=false}={}){
 const q=normalizeQuery(query);
 if(!q)return ()=>1;
 const terms=q.split(' '),joined=compact(q);
 const allowFuzzy=fuzzy&&q.length>=4&&q.length<=100&&terms.length<=8;
 return work=>{
  const title=work.titleSearch||normalizeQuery(work.title),author=work.authorSearch||normalizeQuery(work.author),hay=work.search||title+' '+author;
  if(title===q)return 1000;if(title.startsWith(q))return 900;if(title.includes(q))return 800;
  if(q.length>=4&&(work.titleCompact??compact(title)).includes(joined))return 750;
  if(terms.every(t=>hay.includes(t)))return author.includes(q)?650:500;
  if(!allowFuzzy)return 0;
  const words=(work.fuzzySearch||title+' '+author).split(' ');
  // One short typo (or a transposition); two edits only in long words.
  return terms.every(t=>hay.includes(t)||t.length>=4&&words.some(w=>withinEdits(t,w,t.length>=8?2:1)))?100:0;
 };
}
const suggestionIndexes=new WeakMap();
function suggestionIndex(works){
 if(suggestionIndexes.has(works))return suggestionIndexes.get(works);
 const found=new Map();
 for(const w of works)for(const [kind,names]of [['author',[w.author]],['reader',w.editions.flatMap(e=>e.readerNames?.length?e.readerNames:[e.reader])],['topic',w.topics||[]]])for(const value of new Set(names)){
  if(!value)continue;const normalized=normalizeQuery(value);if(/^(?:chua ro|nhieu tac gia|nhieu giong)/.test(normalized))continue;
  const key=kind+':'+normalized,old=found.get(key);if(old)old.count++;else found.set(key,{kind,value,normalized,count:1});
 }
 const index=[...found.values()];suggestionIndexes.set(works,index);return index;
}
export function termSuggestions(works,query,limit=3){
 const q=normalizeQuery(query);if(q.length<2)return[];const terms=q.split(' ');
 return suggestionIndex(works).filter(t=>terms.every(word=>t.normalized.includes(word))).map(({normalized,...t})=>({...t,rank:normalized===q?3:normalized.startsWith(q)?2:1})).sort((a,b)=>b.rank-a.rank||b.count-a.count||a.value.localeCompare(b.value,'vi')).slice(0,limit);
}
