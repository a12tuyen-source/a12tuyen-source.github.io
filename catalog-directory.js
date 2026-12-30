import {SUBJECTS} from './catalog-model.js';
import {searchText} from './curated-library.js';
export function directoryEntries(books,kind='topics',query=''){
 const groups=new Map();for(const book of books){const values=kind==='subjects'?(book.subjects||[]).map(id=>({value:id,label:SUBJECTS.find(s=>s.id===id)?.label||id})):kind==='authors'?[{value:book.author,label:book.author}]:kind==='readers'?book.editions.flatMap(e=>(e.readerNames?.length?e.readerNames:[e.reader]).map(n=>({value:n,label:n}))):(book.topics||[]).map(n=>({value:n,label:n}));
  for(const {value,label}of new Map(values.filter(v=>v.value).map(v=>[v.value,v])).values()){const old=groups.get(value);if(old)old.count++;else groups.set(value,{value,label,count:1});}
 }
 const terms=searchText(query).split(' ').filter(Boolean);return [...groups.values()].filter(e=>terms.every(t=>searchText(e.label).includes(t))).sort((a,b)=>a.label.localeCompare(b.label,'vi'));
}
export function setupCatalogDirectory({getBooks,onSelect}){
 const $=id=>document.getElementById(id);let kind='topics';const names={topics:'Chủ đề',authors:'Tác giả',readers:'Giọng đọc'};
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;};
 function select(key,value){$('browseDialog').close();onSelect(key,value);}
 function render(){const books=getBooks()||[],query=$('browseQuery').value,entries=directoryEntries(books,kind,query),body=$('browseEntries');body.replaceChildren();$('browseTitle').textContent='Duyệt theo '+names[kind].toLowerCase();$('browseQuery').placeholder='Tìm '+names[kind].toLowerCase()+'…';$('browseCategories').hidden=kind!=='topics'||!!query;$('browseCategories').replaceChildren();
  if(kind==='topics'&&!query)for(const item of directoryEntries(books,'subjects'))$('browseCategories').append(button(item.label+' · '+item.count,()=>select('subject',item.value)));
  let letter='';for(const item of entries){const first=item.label[0].toLocaleUpperCase('vi');if(first!==letter){letter=first;const h=document.createElement('h3');h.textContent=first;body.append(h);}const b=button('',()=>select(kind==='authors'?'author':kind==='readers'?'reader':'topic',item.value)),label=document.createElement('span'),count=document.createElement('small');label.textContent=item.label;count.textContent=item.count+' sách';b.append(label,count);body.append(b);}
  if(!entries.length){const p=document.createElement('p');p.textContent='Chưa có kết quả phù hợp.';body.append(p);}for(const b of document.querySelectorAll('[data-browse-kind]'))b.setAttribute('aria-pressed',String(b.dataset.browseKind===kind));
 }
 function open(next='topics'){kind=next;$('browseQuery').value='';render();$('browseDialog').showModal();}
 for(const b of document.querySelectorAll('[data-open-browse]'))b.onclick=()=>open(b.dataset.openBrowse);for(const b of document.querySelectorAll('[data-browse-kind]'))b.onclick=()=>{kind=b.dataset.browseKind;$('browseQuery').value='';render();};$('browseQuery').oninput=render;$('closeBrowse').onclick=()=>$('browseDialog').close();return{open};
}
