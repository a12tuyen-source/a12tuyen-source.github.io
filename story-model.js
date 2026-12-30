// Shared URL/metadata parsing. Source HTML is treated only as text, never executed.
export const LIBRARY_KEY='cq-stories-v1';
export const BUILTIN_ID='chien-quoc';
export const excludedSource=value=>/(^|\.)fonos\.(?:vn|com)(?:\.vn)?$/i.test(String(value).toLowerCase());
export function voiceInfo(text,reader=''){const sample=cleanText(text+' '+reader);if(/^(?:AI|TTS|Google Cloud|Microsoft Azure|Amazon Polly|ElevenLabs)(?:\b|_)/i.test(cleanText(reader))||/(?:giọng\s*(?:đọc\s*)?AI\b|đọc\s*(?:bằng\s*)?AI\b|AI\s*(?:voice|đọc)|text[ -]to[ -]speech|\bTTS\b|vbee|fpt[ .-]*ai|giọng\s* máy|máy\s*đọc|tổng hợp giọng|trí tuệ nhân tạo|voice\s*clon|AI[ -]generated|synthetic voice|neural voice|giong\s*(?:doc\s*)?ai|doc\s+may)/i.test(sample))return{status:'ai',reader:''};const name=cleanText(reader).replace(/^[ :–-]+/,'').slice(0,80);return{status:name&&!/^(?:nam|nữ|nu|female|male|admin|tự động|không rõ|audio|truyện)/i.test(name)?'credited':'unknown',reader:name};}
export function publicUrl(value,base){
 let url;try{url=new URL(value,base);}catch{throw Error('Link chưa hợp lệ.');}
 const host=url.hostname.toLowerCase();if(excludedSource(host))throw Error('Nguồn Fonos đã bị loại khỏi trang này.');
 if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443')||host.length>253||!host.includes('.')||host.endsWith('.')||/^[\d.]+$/.test(host)||host.includes(':')||/(^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(host)||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal'))throw Error('Chỉ hỗ trợ link HTTPS công khai, không có tài khoản trong link.');
 url.hash='';if(url.href.length>3000)throw Error('Link quá dài.');return url;
}
export function driveId(value){
 let u;try{u=new URL(value);}catch{return null;}
 if(!['drive.google.com','docs.google.com','drive.usercontent.google.com'].includes(u.hostname)||u.protocol!=='https:')return null;
 if(/\/folders\//.test(u.pathname))return null;
 const id=/\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1]||u.searchParams.get('id');return /^[\w-]{10,150}$/.test(id||'')?id:null;
}
export function audioLink(value,base,{allowUnknown=false}={}){
 let url;try{url=publicUrl(value,base);}catch{return null;}
 const id=driveId(url.href);if(id)return {id,url:'https://drive.google.com/file/d/'+id+'/view',key:'d_'+id};
 const publicPlaylistStream=url.hostname==='sachnoi.cc'&&url.pathname==='/index.php'&&[...url.searchParams].length===1&&/^\/_pda\/\d{4}\/\d{2}\/[^/\\?#]+\.(?:mp3|m4a|aac|ogg|opus|wav)$/i.test(url.searchParams.get('pda_v3_pf')||'');
 const catalogStream=publicPlaylistStream||url.hostname==='sachdoc.com'&&/^\/api\/stream\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(url.pathname);
 if(!allowUnknown&&!catalogStream&&!/\.(mp3|m4a|aac|ogg|opus|wav)(?:$)/i.test(url.pathname))return null;
 // Drive folders, YouTube pages and web documents aren't direct audio streams.
 if(/(^|\.)(google\.com|youtube\.com|youtu\.be)$/.test(url.hostname))return null;
 const encoded=btoa(String.fromCharCode(...new TextEncoder().encode(url.href))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return{id:'u_'+encoded,url:url.href,key:'u_'+encoded};
}
export function audioTarget(key){
 if(/^d_[\w-]{10,150}$/.test(key))return{id:key.slice(2),url:null};
 if(/^u_[\w-]{10,4096}$/.test(key)){try{const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(key.slice(2).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));const url=publicUrl(text);return{id:key,url:url.href};}catch{}}
 return null;
}
export function mediaKeyFor(story,episode){return story.id===BUILTIN_ID?episode.number:episode.key||('d_'+episode.id);}
export function cleanText(value){return String(value||'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|quot|apos|lt|gt|nbsp);|&#(?:x[0-9a-f]+|\d+);/gi,x=>{const map={'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' '};if(map[x.toLowerCase()])return map[x.toLowerCase()];const n=x.slice(2,-1),code=parseInt(n[0]?.toLowerCase()==='x'?n.slice(1):n,n[0]?.toLowerCase()==='x'?16:10);return Number.isFinite(code)&&code>0&&code<=0x10ffff?String.fromCodePoint(code):'';}).replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim();}
function decodeMarkup(s){return s.replace(/\\u0026/gi,'&').replace(/\\u003d/gi,'=').replace(/\\\//g,'/').replace(/&amp;|&#38;/gi,'&');}
export function episodeNumber(label,fallback){label=String(label||'').replace(/t\s+ập/gi,'tập').replace(/t\s+ap/gi,'tap');const m=/(?:tập|tap|part|chương|chuong|episode)\s*[-_:]?\s*(\d{1,5})(?!\d)/i.exec(label)||/^\s*(\d{1,5})(?=[\s_\-.])/i.exec(label);const n=m?Number(m[1]):fallback;return n>0&&n<=100000?n:fallback;}
export function fingerprint(episodes){let a=2166136261,b=3339675911;for(const ch of episodes.map(e=>e.number+':'+(e.key||'d_'+e.id)).join('|')){a=Math.imul(a^ch.charCodeAt(0),16777619);b=Math.imul(b^ch.charCodeAt(0),2246822519);}return 'book_'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');}
export function makeStory({title,version='',sourceUrl='',episodes,voice,listenerConfirmed=false}){
 const seen=new Set(),numbers=new Set(),valid=[];for(const ep of episodes||[]){const link=audioLink(ep.url||ep.driveUrl||'https://drive.google.com/file/d/'+ep.id+'/view');if(!link||seen.has(link.key))continue;seen.add(link.key);let number=Number(ep.number);if(!Number.isSafeInteger(number)||number<=0||number>100000||numbers.has(number))number=(valid.at(-1)?.number||0)+1;while(numbers.has(number))number++;numbers.add(number);valid.push({number,id:link.id,key:link.key,url:link.url,driveUrl:link.url,label:cleanText(ep.label).slice(0,180)});if(valid.length>=2000)break;}
 valid.sort((a,b)=>a.number-b.number);if(!valid.length)throw Error('Không tìm được link file âm thanh công khai.');return{id:fingerprint(valid),title:cleanText(title).slice(0,120)||'Truyện mới',version:cleanText(version).slice(0,100),sourceUrl:sourceUrl?publicUrl(sourceUrl).href:'',voice:voiceInfo(title+' '+version,voice?.reader||''),listenerConfirmed:!!listenerConfirmed,episodes:valid};
}
export function extractStories(raw,sourceUrl){
 const url=publicUrl(sourceUrl),html=decodeMarkup(raw);
 const title=cleanText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]||url.hostname).replace(/\s*[|–]\s*[^|–]+$/,'').replace(/^\[Free\]\s*/i,'').replace(/^Truyện audio:\s*/i,'');
 if(/\bfonos\b/i.test(title))return{sourceUrl:url.href,title,candidates:[],notice:'Đã loại bài từ Fonos.'};
 let body=html;const start=/<(?:div|article)[^>]*(?:id\s*=\s*["'](?:post-body|entry-content)["']|class\s*=\s*["'][^"']*(?:entry-content|post-content|post-body)[^"']*["'])[^>]*>/i.exec(html);
 if(start){body=html.slice(start.index+start[0].length);const end=/<(?:div|footer)[^>]*class\s*=\s*["'][^"']*(?:post-footer|entry-footer|related-post)[^"']*["']/i.exec(body);if(end)body=body.slice(0,end.index);}
 else{const main=/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i.exec(html);if(main)body=main[1];}
 if(/(?:nguồn|source|bản quyền|phát hành|publisher)\s*[:–-]?\s*Fonos\b/i.test(cleanText(body.slice(0,2000))))return{sourceUrl:url.href,title,candidates:[],notice:'Đã loại bài từ Fonos.'};
 const reader=cleanText(/(?:diễn\s*đọc|giọng\s*đọc|người\s*đọc)\s*:?\s*(?:<[^>]*>\s*)*([^<\n]{2,100})/i.exec(body)?.[1]||'').slice(0,80);
 const voice=voiceInfo(title+' '+cleanText(body.split(/<h[2-5]\b/i)[0].slice(0,1500)),reader);if(voice.status==='ai')return{sourceUrl:url.href,title,candidates:[],notice:'Đã loại bản đọc AI / giọng máy.'};
 const entries=[];const add=(href,label,pos)=>{if(/\bfonos\b/i.test(cleanText(label)))return;const link=audioLink(decodeMarkup(href),url.href);if(link)entries.push({...link,label:cleanText(label),pos});};
 for(const m of body.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi))add(m[1],m[2],m.index);
 for(const m of body.matchAll(/<(?:audio|source|iframe)\b[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/gi))add(m[1],'',m.index);
 // Public playlist entries embedded as JSON or JS strings; no evaluation of page code.
 for(const m of body.matchAll(/["'](?:file|src|url)["']?\s*:\s*["']([^"']+)["']/gi))add(m[1],cleanText(body.slice(Math.max(0,m.index-150),m.index).match(/(?:title|label)["']?\s*:\s*["']([^"']*)["']/i)?.[1]),m.index);
 for(const m of body.matchAll(/[\"'](https?:[^\"'<>\s]+\.(?:mp3|m4a|aac|ogg|opus|wav)(?:\?[^\"'<>\s]*)?)[\"']/gi))add(m[1],'',m.index);
 const groups=[];let current=[],version=reader||url.hostname,lastHeading='',seen=new Set();
 const headings=[...body.matchAll(/<h[2-5]\b[^>]*>([\s\S]*?)<\/h[2-5]>/gi)].filter(m=>/(?:giọng|diễn đọc|bản đọc|phiên bản|server|nguồn)/i.test(cleanText(m[1])));
 const flush=()=>{const named=/(?:bản đọc|giọng đọc|diễn đọc|người đọc|phiên bản)\s*[:–-]?\s*(.+)/i.exec(version)?.[1];const groupVoice=voiceInfo(title+' '+version,named||reader);if(current.length&&!/\bfonos\b/i.test(version)&&groupVoice.status!=='ai'){groups.push(makeStory({title,version,sourceUrl:url.href,episodes:current,voice:groupVoice}));}current=[];seen=new Set();};
 const unique=new Map();for(const e of entries){const old=unique.get(e.key);if(!old||!old.label&&e.label)unique.set(e.key,e);}
 for(const e of [...unique.values()].sort((a,b)=>a.pos-b.pos)){const heading=headings.filter(h=>h.index<e.pos).at(-1),headingText=heading?cleanText(heading[1]):'';if(headingText&&headingText!==lastHeading){flush();version=headingText;lastHeading=headingText;}
 if(seen.has(e.key))continue;const number=episodeNumber(e.label,current.length+1);
 if(current.some(x=>x.number===number)){if(number===1&&current.length>1){flush();version=(headingText||reader||url.hostname)+' · Bản '+(groups.length+1);}else continue;}
 seen.add(e.key);current.push({number,id:e.id,url:e.url,label:e.label});}
 flush();return {sourceUrl:url.href,title,candidates:groups,notice:groups.length?'':'Trang này chưa lộ link Drive hoặc file âm thanh trực tiếp. Bạn có thể sao chép các link file công khai rồi dán vào ô nạp.'};
}
export function readLibrary(raw){const items=[];for(const value of raw?.items||[]){try{if(items.length>=30)break;const story=makeStory(value);if(!items.some(s=>s.id===story.id))items.push(story);}catch{}}return{version:1,active:typeof raw?.active==='string'?raw.active:BUILTIN_ID,items};}

export function parseSearchResults(html){const items=[];for(const m of html.matchAll(/<a\b([^>]*class=["'][^"']*result__a[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)){const href=/href=["']([^"']+)["']/i.exec(m[1])?.[1];if(!href)continue;try{let u=new URL(decodeMarkup(href),'https://duckduckgo.com');if(u.hostname==='duckduckgo.com'&&u.searchParams.has('uddg'))u=new URL(u.searchParams.get('uddg'));const url=publicUrl(u.href),title=cleanText(m[2]);if(/\bfonos\b/i.test(title)||voiceInfo(title).status==='ai'||/\.(?:pdf|epub)(?:$)/i.test(url.pathname))continue;if(!items.some(x=>x.url===url.href))items.push({title,url:url.href});}catch{}}return items;}

export function relevantTitle(title,query){const words=value=>cleanText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().match(/[a-z0-9]+/g)||[];const terms=[...new Set(words(query).filter(x=>!['truyen','audio','sach','noi'].includes(x)))],available=new Set(words(title));return !terms.length||terms.filter(x=>available.has(x)).length>=Math.max(1,Math.ceil(terms.length*.65));}
