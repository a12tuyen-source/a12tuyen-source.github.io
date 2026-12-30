import {bookIdFromURL,bookAboutHTML} from './book-about.js';
import {readerLocalWrite} from './reader-sync-model.js';

import {inventoryLayoutKey} from './library-refresh.js';
import {readGarden,saveGarden,resetGardenCache,mergeRanges,samplePlayback,covered} from './garden-model.js';
import {setupPersonalTools} from './personal-tools.js';

import {KEY,clamp,speedStep,time,normalize,nextEpisode,mergeEntries} from './core.js';
import {LIBRARY_KEY,BUILTIN_ID,readLibrary,mediaKeyFor} from './story-model.js';
import {COLLECTION_ID,prepareCollection,matchesCatalog,searchText} from './curated-library.js';
import {EmbeddedPlayback,embedSource,progressEntry,EMBED_PROGRESS_KEY} from './embed-player.js';
import {businessStory,businessStoryId,editionLabel} from './business-model.js';
import {bookCover} from './book-covers.js';
import {setupBusinessLibrary} from './catalog-library.js';
import {ENTRY_CHOICE_KEY,hasListeningHistory,initialEntryView,setupEntryScreen} from './entry-screen.js';
import {AudioOutput} from './audio-output.js';
import {PlaybackTransport,BackgroundPlaybackChecks} from './playback.js';
import {PlaybackJournal} from './playback-journal.js';

import {ListeningMediaSession} from './media-session.js';
import {MiB,devicePolicy,bufferPlan,bufferedAhead,sleepChoice} from './mobile-policy.js';
const $=id=>document.getElementById(id),audio=$('audio'),DEVICE_KEY='cq-device-v2';
let library;try{library=readLibrary(JSON.parse(localStorage.getItem(LIBRARY_KEY)||'{}'));}catch{library=readLibrary({});}
let story={id:BUILTIN_ID,title:'Chiến Quốc Tung Hoành',version:'Diên Vỹ',subtitle:'Thế cục Quỷ Cốc Tử · Hàn Xuyên Tử · Diên Vỹ',episodes:[]},builtin,curated,resourceLimit=12,rawCacheItems=new Map(),cacheLayoutKey='';
const businessOpened=new Map();let businessUI,businessCurrentWork,entryUI,personalTools,starting=true,entryChosen=false;try{entryChosen=localStorage.getItem(ENTRY_CHOICE_KEY)==='1';}catch{}
const allBooks=()=>[builtin,curated,...businessOpened.values(),...library.items].filter(Boolean);
const progressKey=()=>story.id===BUILTIN_ID?KEY:'cq-progress-v2:'+story.id;
let state,device;try{state=normalize(JSON.parse(localStorage.getItem(progressKey())||'{}'),100000);}catch{state=normalize();}
const isPhone=!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const deviceDefaults={mode:'stable',theme:'light',nativeAudio:true,sleep:{end:false,until:0}};
try{device={...deviceDefaults,...JSON.parse(localStorage.getItem(DEVICE_KEY)||'{}')};}catch{device={...deviceDefaults};}
device.nativeAudio=true;
if(!['auto','stable','saver'].includes(device.mode))device.mode=deviceDefaults.mode;
let episodes=[],selected,filter='all',listStart=0,limit=30,pendingPosition=null,lastSaved=0,loading=false,scrubbing=false,miniScrubbing=false;
let worker,cacheReady=false,cacheInitializing=true,cacheItems=new Map(),policy=devicePolicy(),storageEstimate={},downloadJobs=new Map(),downloadLabels=new Map(),downloadsPaused=false;
let embedded,embedActive=false,embedEntries={},lastEmbed='',embedSavedAt=0;try{const data=JSON.parse(localStorage.getItem(EMBED_PROGRESS_KEY)||'{}');embedEntries=data.entries||{};lastEmbed=data.last||'';}catch{}
let autoTask=null,autoJobSerial=0,lastAutoKey='',lastAutoAt=0,lastStats=0,toastTimer,sleepLabelValue='';
const mediaKeeper=new ListeningMediaSession({session:navigator.mediaSession});
let playerDismissed=false;try{playerDismissed=sessionStorage.getItem('cq-player-dismissed')==='1';}catch{}
function setPlayerDismissed(value){playerDismissed=value;try{sessionStorage.setItem('cq-player-dismissed',value?'1':'0');}catch{}}
const mediaKey=(number=selected?.number)=>{const ep=typeof number==='object'?number:episodes.find(e=>e.number===number);return ep?mediaKeyFor(story,ep):null;};
const mediaLabel=key=>{for(const book of allBooks()){const ep=book.episodes.find(e=>mediaKeyFor(book,e)===key);if(ep)return (book.collection?ep.label:'Tập '+String(ep.number).padStart(3,'0'))+(book.id===story.id?'':' · '+book.title);}return 'tập đã chọn';};
const localSources=new Map(),badLocalSources=new Set();let localPlanKey='';
function resolveDeviceSource(base){return badLocalSources.has(base)?null:localSources.get(base)||null;}
function syncLocalSources(){
 if(!worker||!selected)return;const next=state.autoNext?nextEpisode(episodes,selected.number,1):null;
 const keep=[mediaKey(),next?mediaKey(next):null].filter(Boolean);worker.postMessage({type:'protect',keep});
 const paths=keep.map(n=>'/audio/'+n);
 for(const [path,url] of localSources){if((!paths.includes(path)||!rawCacheItems.get(/^\d+$/.test(path.slice(7))?Number(path.slice(7)):path.slice(7))?.complete)&&audio.src!==url){URL.revokeObjectURL(url);localSources.delete(path);}}
 const ready=keep.filter(n=>rawCacheItems.get(n)?.complete&&!localSources.has('/audio/'+n)&&!badLocalSources.has('/audio/'+n));const plan=ready.join('|');
 if(plan&&plan!==localPlanKey){localPlanKey=plan;worker.postMessage({type:'prepare-local',numbers:ready});}else if(!plan)localPlanKey='';
}
let pendingDownloadUI=false,pendingProgressUI=false;
function refreshInventory(){
 cacheItems=new Map(episodes.flatMap(ep=>{const item=rawCacheItems.get(mediaKey(ep));return item?[[ep.number,item]]:[];}));
 syncLocalSources();
 if(document.hidden){pendingDownloadUI=true;return;}
 renderSaved();updateLocal();
}
const num=n=>String(n).padStart(3,'0'),mb=n=>(n/MiB).toFixed(n<10*MiB?1:0)+' MB';
function status(message=''){$('status').textContent=message;$('status').hidden=!message;}
function toast(message,{actionLabel,onAction}={}){clearTimeout(toastTimer);const box=$('toast'),text=document.createElement('span');text.textContent=message;box.replaceChildren(text);if(actionLabel&&onAction){const button=document.createElement('button');button.type='button';button.textContent=actionLabel;button.onclick=()=>{clearTimeout(toastTimer);box.hidden=true;onAction();};box.append(button);}box.hidden=false;toastTimer=setTimeout(()=>box.hidden=true,onAction?10000:3500);}
function persist(){try{const old=JSON.parse(localStorage.getItem(progressKey())||'{}')||{};state.entries=mergeEntries(old.entries||{},state.entries);readerLocalWrite(progressKey(),JSON.stringify(state));if(document.hidden)pendingProgressUI=true;else{businessUI?.activityChanged();personalTools?.refresh();}}catch{status('Trình duyệt chưa cho lưu tiến độ. Hãy cho phép dữ liệu của trang để nhớ lần nghe sau.');}}
let gardenSample=null,gardenSavedAt=0;readGarden();
function trackGardenPlayback(){if(!selected||embedActive)return;const key=story.id+':'+selected.number,sample={key,wall:Date.now(),position:audio.currentTime||0,rate:audio.playbackRate||1,playing:!audio.paused&&!audio.ended&&!audio.seeking,seeking:audio.seeking},range=samplePlayback(gardenSample,sample);gardenSample=sample;const duration=currentDuration();if(!range||!duration)return;const data=readGarden(),rows=data.entries[story.id]||(data.entries[story.id]={}),entry=rows[selected.number]||(rows[selected.number]={ranges:[],duration});entry.duration=duration;entry.ranges=mergeRanges(entry.ranges,[Math.max(0,range[0]),Math.min(duration,range[1])]);if(Date.now()-gardenSavedAt>=5000){saveGarden(data);gardenSavedAt=Date.now();}}
function finishGardenEpisode(){if(!selected)return;const data=readGarden(),entry=data.entries[story.id]?.[selected.number],duration=currentDuration();if(entry&&!entry.complete&&duration>0&&covered(entry)/duration>=.9){entry.complete=true;entry.duration=duration;saveGarden(data);toast('🍃 Bạn nhận được một chiếc lá cho tập vừa hoàn thành.');}}
function saveDevice(){try{readerLocalWrite(DEVICE_KEY,JSON.stringify(device));}catch{}}
function currentPosition(){return pendingPosition??(transport.sourceReady?audio.currentTime||0:transport.position||0);}
function currentDuration(){return transport.sourceReady&&Number.isFinite(audio.duration)?audio.duration:state.entries[selected?.number]?.duration||0;}
function saveProgress(force=false,requestedPosition=null){
 if(force)saveGarden(readGarden());
 if(!selected||(requestedPosition===null&&(pendingPosition!==null||!transport.sourceReady||audio.readyState===0)))return;
 const now=Date.now();
 if(!force&&now-lastSaved<5000)return;
 const old=state.entries[selected.number]||{},position=requestedPosition??(transport.startedPlayback?Math.max(transport.position||0,audio.currentTime||0):audio.currentTime),duration=currentDuration();
 if(!Number.isFinite(position)||(position<=0&&!old.listenedAt))return;
 state.entries[selected.number]={position,duration,completed:!!old.completed,listenedAt:now};
 lastSaved=now;persist();if(document.hidden)return;updateCounts();
 const current=$('episodeList').querySelector('.episode-row.current');
 if(!current||old.completed||filter==='saved')return;
 const meta=current.querySelector('.ep-meta'),bar=current.querySelector('.ep-progress i');
 if(meta)meta.textContent='Nghe tiếp từ '+time(position);
 if(bar&&duration>0)bar.style.width=clamp(position/duration*100,0,100)+'%';
}
function updateCounts(){const entries=[...Object.values(state.entries),...(story.collection?Object.values(embedEntries).map(progressEntry):[])],history=entries.filter(x=>x.listenedAt>0),done=history.filter(x=>x.completed);$('historyCount').textContent=history.filter(x=>!x.completed).length;$('completedCount').textContent=done.length;$('progressSummary').textContent=done.length+' / '+(episodes.filter(e=>e.id).length+(story.collection?story.resources.length:0))+(story.collection?' bài đã nghe xong':' tập đã nghe xong');}
function bufferedSeconds(){try{const p=audio.currentTime;for(let i=0;i<audio.buffered.length;i++)if(audio.buffered.start(i)<=p+.2&&audio.buffered.end(i)>p)return Math.max(0,(audio.buffered.end(i)-p)/state.speed);}catch{}return 0;}
function updateMiniTimeline(duration,position){
 const input=$('miniSeek'),valid=Number.isFinite(duration)&&duration>0;position=Number.isFinite(position)?position:0;
 if(!miniScrubbing){input.max=valid?duration:100;input.value=valid?clamp(position,0,duration):0;}
 input.disabled=!valid;const preview=miniScrubbing?Number(input.value):position;
 const previewLabel=$('miniSeekPreview');
 if(previewLabel.hidden===miniScrubbing){
  previewLabel.hidden=!miniScrubbing;
  $('miniMeta').hidden=miniScrubbing;
 }
 if(miniScrubbing)previewLabel.textContent='Tua đến '+time(preview)+' / '+time(duration);
 $('miniProgress').style.width=(valid?clamp(preview/duration*100,0,100):0)+'%';input.setAttribute('aria-valuetext',time(preview)+' trên '+time(valid?duration:0));
}
function updateBufferTimeline(duration,position){
 const native=!embedActive;
 const ranges=native&&transport.sourceReady?audio.buffered:null;
 const local=native?cacheItems.get(selected?.number):null;
 const {start,end}=bufferedAhead(position,native?duration:0,ranges);
 const cached=bufferedAhead(position,native?duration:0,null,local);
 const label='Đệm '+(duration>0?time(end-start):'--:--');
 const cachedLabel=local?.complete?(local.pinned?'Đã lưu cả tập':'Có thể nghe không mạng'):cached.estimated?'Tải trước ≈'+time(cached.end-cached.start):'';
 for(const id of ['bufferAhead','miniBufferAhead']){
  const readout=$(id);
  readout.hidden=!native;
  // A complete device copy is playable even if the native buffer is empty.
  const text=id==='bufferAhead'&&cachedLabel?(local.complete?cachedLabel:label+' · '+cachedLabel):label;
  if(readout.textContent!==text)readout.textContent=text;
 }
 for(const id of ['seek','miniTimeline']){
  const track=$(id);
  track.style.setProperty('--buffer-start',(native&&duration?start/duration*100:0)+'%');
  track.style.setProperty('--buffer-end',(native&&duration?end/duration*100:0)+'%');
 }
}
function updateTimes(){
 personalTools?.updateCurrent();
 const duration=currentDuration(),position=currentPosition(),seek=$('seek');
 const preview=scrubbing?Number(seek.value):position;
 $('currentTime').textContent=time(preview);
 $('duration').textContent=duration?time(duration):'--:--';
 if(!scrubbing){seek.max=duration||100;seek.value=Math.min(position,duration||100);}
 updateMiniTimeline(embedActive?(embedded.controllable?embedded.duration:0):duration,embedActive?embedded.position:position);
 updateBufferTimeline(duration,position);
 if(!embedActive)$('miniMeta').textContent=(transport.waitingForGesture?'Chạm Phát để tiếp tục · ':loading?playbackLoadingText()+' · ':'')+(story.collection?selected?.label||'':'Tập '+num(selected?.number||1))+' · '+time(position)+' · '+(story.version||'');
 seek.disabled=duration<=0;
 seek.style.setProperty('--played',(duration?clamp(preview/duration*100,0,100):0)+'%');
 seek.setAttribute('aria-valuetext',time(preview)+' trên '+time(duration));
}
function playbackLoadingText(){
 if(transport.waitingForNetwork)return 'Chờ có mạng…';
 if(transport.retryOnPlay&&!transport.sourceReady)return 'Thử lại bằng nút Phát';
 if(transport.retryAt!==null||(transport.retries&&transport.retryStart===null))return 'Đang nối lại…';
 return transport.startedPlayback?'Đang đệm…':'Đang kết nối…';
}
function updatePlayback(){
 const playing=!audio.paused&&!audio.ended;
 const needsPlay=transport.waitingForGesture||transport.retryOnPlay;
 const active=!needsPlay&&(playing||transport.wanted);
 if(!embedActive)updateMedia();
 if(document.hidden)return;
 const icon=active?'#i-pause':'#i-play',label=active?'Tạm dừng':transport.retryOnPlay?'Phát lại từ vị trí đang nghe':'Phát';
 $('playIcon').querySelector('use').setAttribute('href',icon);
 $('play').setAttribute('aria-label',label);$('play').setAttribute('aria-pressed',String(active));$('playLabel').textContent=label;
 $('miniPlay').setAttribute('aria-label',label);$('miniPlay').querySelector('use').setAttribute('href',icon);
 if(!active)$('restoreSound').hidden=true;
 businessUI?.updatePlaying?.();
 document.querySelectorAll('.episode-row.current .ep-play use').forEach(use=>use.setAttribute('href',active?icon:state.entries[selected?.number]?.completed?'#i-check':'#i-play'));
 $('playingIndicator').classList.toggle('loading',loading);
 $('playingIndicator').lastChild.textContent=transport.waitingForGesture?'Chạm Phát để tiếp tục':loading?playbackLoadingText():playing?'Đang phát':'Sẵn sàng';
 updateTimes();
}
function updatePlayerCovers(){const work=businessUI?.catalog?.books.find(w=>w.id===(story.workId||story.id))||{id:story.workId||story.id,title:story.title,author:story.author||story.version||''};for(const id of ['miniCover','listenCover']){const host=$(id);if(host.dataset.work!==work.id){host.dataset.work=work.id;host.replaceChildren(bookCover(work));}}$('miniCover').setAttribute('aria-label','Mở trình phát: '+story.title);}
function updateDock(){$('shareListeningBook').hidden=!businessUI?.catalog?.books.some(w=>w.id===(story.workId||story.id));updatePlayerCovers();document.body.dataset.playerReady=String(!playerDismissed&&!!selected&&(entryChosen||hasListeningHistory(state.entries)));document.body.dataset.embedded=String(embedActive);$('miniTitle').textContent=embedActive?embedded.item?.title||story.title:story.title;$('listenTitle').textContent=story.title;$('playerBookTitle').setAttribute('aria-label','Mở trình phát: '+story.title);}
function updateSettings(){state.speed=transport.setRate(state.speed);$('speed').textContent=state.speed.toFixed(1)+'×';$('quickSpeed').textContent=state.speed+'×';$('miniSpeed').textContent=state.speed.toFixed(1)+'×';$('slower').disabled=state.speed<=.5;$('faster').disabled=state.speed>=3;$('nativeAudio').checked=device.nativeAudio;$('gain').disabled=device.nativeAudio;const effectiveGain=device.nativeAudio?100:state.gain;$('gain').value=effectiveGain;$('gainValue').textContent=effectiveGain+'%';$('quickGain').textContent=effectiveGain+'%';$('gainCompactValue').textContent=effectiveGain+'%';$('quickSlower').disabled=state.speed<=.5;$('quickFaster').disabled=state.speed>=3;$('autoNext').checked=state.autoNext;document.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.speed)===state.speed)));document.querySelectorAll('[name=networkMode]').forEach(r=>r.checked=r.value===device.mode);document.querySelectorAll('button[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===device.theme)));updateSleep();}
const output=new AudioOutput(audio,{
 recoverSuspension:()=>document.hidden&&navigator.audioSession?.state!=='interrupted',
 createContext:()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Unsupported');try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}return new AC();},wanted:()=>transport.wanted,onIssue:message=>{if(output.connected){$('restoreSound').hidden=false;status(message);updatePlayback();stats.track('error',{detail:'output'});}else toast(message);},onState:state=>{if(state==='running'){$('restoreSound').hidden=true;updatePlayback();}}});
function amplify(){return output.prepare(device.nativeAudio?100:state.gain);}
function hasCachedAudio(position){
 const duration=currentDuration(),item=cacheItems.get(selected?.number);
 if(!duration&&position===0&&item?.indices?.includes(0))return true;
 const {start,end}=bufferedAhead(position,duration,null,item);
 return end-start>=8||(end>start&&end===duration);
}
const journal=new PlaybackJournal({storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},context:()=>({
 book:story.workId||story.id,episode:selected?.number||0,position:Math.round(currentPosition()||0),duration:Math.round(currentDuration()||0),
 mode:audio.src?.startsWith('blob:')?'device-file':embedActive?'embedded':'stream',native:!output.connected,
 wanted:transport.wanted,paused:audio.paused,ready:audio.readyState,network:audio.networkState,
 clock:Math.round(audio.currentTime*100)/100,rate:audio.playbackRate,muted:audio.muted,seeking:audio.seeking,
 output:output.connected?output.context?.state:'native',cachedHere:hasCachedAudio(currentPosition()),
 online:navigator.onLine!==false,hidden:document.hidden,buffer:Math.round(bufferedSeconds()),retry:transport.retries,
 saved:!!cacheItems.get(selected?.number)?.complete,localReady:!!resolveDeviceSource(transport.base),
 hasMetadata:transport.sourceReady,openingCached:!!cacheItems.get(selected?.number)?.indices?.includes(0),
 pendingPlay:transport.starting,decoderReset:transport.decoderResetAt!=null,idleSeconds:Math.round(Math.max(0,Date.now()-(transport.lastProgress||Date.now()))/1000),
 waitingForNetwork:!!transport.waitingForNetwork,waitingForGesture:!!transport.waitingForGesture,
 audioSession:navigator.audioSession?.state||'unsupported',error:audio.error?.code||0
})});
const transport=new PlaybackTransport(audio,{resolveSource:resolveDeviceSource,canRecover:()=>navigator.audioSession?.state!=='interrupted',isBackground:()=>document.hidden,isOnline:()=>navigator.onLine!==false,hasLocalCopy:()=>cacheItems.get(selected?.number)?.complete===true,hasCachedAudio,canPlay:()=>{if(device.sleep?.until&&Date.now()>=device.sleep.until){device.sleep={end:false,until:0};saveDevice();updateSleep();toast('Đã hết giờ hẹn. Chúc bạn ngủ ngon.');return false;}return true;},prepare:()=>{if(audio.volume===0)audio.volume=1;if(output.connected||!device.nativeAudio&&state.gain>100)return amplify();},onSilence:options=>output.pause(options),onDecoderReset:reason=>journal.record('decoder-reset',reason,{force:true}),onState:info=>{backgroundChecks.sync();const recovered=loading&&!info.loading&&info.wanted;loading=info.loading;if(info.message||recovered)status(info.message);if(info.message)journal.record('state',info.message);if(recovered)journal.record('recovered');updatePlayback();},onSeek:position=>{pendingPosition=position;if(position===null&&transport.wanted)status();},onReload:position=>{pendingPosition=position;if(audio.src.startsWith('blob:')&&[3,4].includes(audio.error?.code)){const base=transport.base;badLocalSources.add(base);const url=localSources.get(base);localSources.delete(base);if(url)queueMicrotask(()=>URL.revokeObjectURL(url));worker?.postMessage({type:'invalidate-local',number:mediaKey()});}journal.record('reload','',{force:true});},onEnded:()=>{try{stats.finish();}catch{}finishEpisode();}});
const backgroundChecks=new BackgroundPlaybackChecks(transport,()=>cacheReady?worker:null,checkSleep);
const stats={track(){},finish(){},sampleExternal(){},endExternal(){}};

function play({showPlayer=true}={}){if(document.body.inert||!selected)return;if(document.getElementById('drivePanel')?.open)endDrivePreview();setPlayerDismissed(false);mediaKeeper.begin();updateDock();try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}if(embedActive){updateMedia();if(showPlayer)showListenDialog();embedded.play();return;}status();if(device.sleep?.until&&device.sleep.until<=Date.now()){device.sleep={end:false,until:0};saveDevice();updateSleep();}// Select a complete local file only before a new playback request, never
 // interrupt a healthy stream just because a download finished.
 const local=resolveDeviceSource(transport.base);
 if(local&&!transport.wanted&&audio.src!==local&&!audio.error&&!audio.ended)transport.setSource(transport.base,Math.max(transport.position,currentPosition()));
 journal.record('play-request','',{force:true});return transport.play();}
function pause(){journal.record('user-pause','',{force:true});businessUI?.cancelPending?.();if(embedActive)embedded.pause();transport.pause();saveProgress(true);updatePlayback();cancelAuto();renderList();}
function stopPlaybackSession(){
 journal.record('user-stop','',{force:true});saveListeningCheckpoint();mediaKeeper.release();setPlayerDismissed(true);pause();closeListenDialog();updateDock();
}
function togglePlay(){if(embedActive){(embedded.wanted||embedded.playing)?pause():play();return;}if(!transport.waitingForGesture&&!transport.retryOnPlay&&(transport.wanted||!audio.paused))pause();else play();}
function seekTo(value){
 const duration=currentDuration();
 if(!selected||duration<=0||!Number.isFinite(value))return;
 const target=clamp(value,0,duration);
 stats.track('seek',{value:target});
 // An explicit seek is a safe opportunity to use a fully downloaded file.
 // Do not interrupt normal listening just because preloading completed.
 const local=resolveDeviceSource(transport.base);
 if(local&&audio.src!==local){const resume=transport.wanted&&!transport.waitingForGesture;transport.setSource(transport.base,target);if(resume)transport.play();}
 else transport.seek(target);
 cancelAuto();
 // Save an explicit seek even if the browser still waits for audio at the destination.
 saveProgress(true,currentPosition());updateTimes();
}
function applyPosition(){transport.applySeek();transport.setRate(state.speed);updateTimes();}
function setFilter(value){filter=value;listStart=0;limit=story.business?10:30;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===value)));renderList();}
let currentListFrame;
function focusCurrentEpisodeList(behavior='auto'){
 if(!selected||embedActive)return;
 filter='all';$('search').value='';
 const index=episodes.findIndex(ep=>ep.number===selected.number);
 // A deep chapter should open with nearby chapters, even in a long book.
 listStart=index<30?0:Math.max(0,Math.min(index-12,episodes.length-30));
 limit=listStart+30;
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter==='all')));renderList();
 cancelAnimationFrame(currentListFrame);currentListFrame=requestAnimationFrame(()=>{
  if(!$('listenDialog').open)return;
  const scroll=$('listenDialog').querySelector('.listen-scroll'),row=$('episodeList').querySelector('.episode-row.current');if(!scroll||!row)return;
  const box=scroll.getBoundingClientRect(),item=row.getBoundingClientRect();
  // Align to a whole preceding row instead of leaving a clipped title under the filters.
  const targetTop=item.top-Math.max(0,(scroll.clientHeight-item.height)*.35);
  let top=row.previousElementSibling?item.top:targetTop;
  for(let previous=row.previousElementSibling;previous;previous=previous.previousElementSibling){
   const candidate=previous.getBoundingClientRect().top;
   if(item.top+item.height-candidate>scroll.clientHeight || (top<item.top&&candidate<targetTop))break;
   top=candidate;
  }
  scroll.scrollTo({top:Math.max(0,scroll.scrollTop+top-box.top),behavior});
 });
}
function goToCurrent(){const wasOpen=$('listenDialog').open;showListenDialog();if(embedActive){$('embeddedPlayer').scrollIntoView({behavior:'smooth',block:'start'});return;}if(wasOpen)focusCurrentEpisodeList(window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth');}
function select(number,autoplay=false){if(document.body.inert)return;const index=episodes.findIndex(e=>e.number===number&&e.id),ep=episodes[index];if(!ep)return;closeEmbedded();if(selected?.number===number){if(autoplay)play();return;}saveProgress(true);cancelAuto();selected=ep;state.selected=number;const entry=state.entries[number];pendingPosition=entry?.completed?0:entry?.position||0;transport.setSource('/audio/'+mediaKey(ep),pendingPosition);syncLocalSources();journal.record('chapter','',{force:true});transport.setRate(state.speed);if(autoplay)play();$('episodeTitle').textContent=story.collection?ep.label:'Tập '+num(number);$('chapterIndex').textContent=String(index+1).padStart(2,'0')+' / '+episodes.length;$('resumeNote').textContent=entry?.position&&!entry.completed?'Nghe tiếp từ '+time(entry.position):entry?.completed?'Đã nghe xong · Có thể nghe lại từ đầu.':(story.collection?ep.sourceTitle:story.id===BUILTIN_ID?'Thế cục Quỷ Cốc Tử':story.version||story.title);if($('openDrivePreview'))$('openDrivePreview').hidden=true;$('driveLink').hidden=true;$('driveLink').href=ep.driveUrl||ep.sourceUrl||story.sourceUrl||'/';$('driveLink').textContent='Mở nguồn bài đang chọn ↗';$('prev').disabled=!nextEpisode(episodes,number,-1);$('next').disabled=!nextEpisode(episodes,number,1);persist();status();updateTimes();updatePlayback();updateLocal();
 if(filter==='all'&&!$('search').value&&(index<listStart||index>=limit))focusCurrentEpisodeList();else renderList();
 updateMedia();
}
function finishEpisode(){if(!selected)return;if(episodes.filter(e=>e.id).at(-1)?.number===selected.number)businessUI?.completeBook(story.workId||story.id);finishGardenEpisode();saveProgress(true);const e=state.entries[selected.number]||{};state.entries[selected.number]={...e,position:audio.duration||0,duration:audio.duration||0,completed:true,listenedAt:Date.now()};persist();updateCounts();const stop=device.sleep?.end||device.sleep?.until&&Date.now()>=device.sleep.until;if(stop){device.sleep={end:false,until:0};saveDevice();updateSleep();toast('Đã hết tập. Chúc bạn ngủ ngon.');}const next=nextEpisode(episodes,selected.number,1);if(state.autoNext&&next&&!stop){stats.track('auto_next');select(next.number,true);}else{cancelAuto();updatePlayback();}renderList();}
function row(ep,{saved=false}={}){const entry=state.entries[ep.number],local=cacheItems.get(ep.number),current=ep.number===selected?.number,wrap=document.createElement('div');wrap.className='episode-row'+(current?' current':'')+(!ep.id?' unavailable':'');const b=document.createElement('button');b.className='episode-select';b.disabled=!ep.id;b.setAttribute('aria-label',story.collection?'Nghe: '+ep.label:'Nghe tập '+ep.number);if(current)b.setAttribute('aria-current','true');const no=document.createElement('span');no.className='ep-num';no.textContent=num(ep.number);no.hidden=!story.collection;const info=document.createElement('span');info.className='ep-info';const title=document.createElement('span');title.className='ep-title';title.textContent=story.collection?ep.label:'Tập '+num(ep.number)+(ep.number===episodes.at(-1)?.number?' · Cuối danh sách':'');const meta=document.createElement('span');meta.className='ep-meta';meta.textContent=!ep.id?'Chưa có liên kết từ nguồn':saved?(local.complete?'Sẵn sàng nghe không mạng':Math.round(local.bytes/local.total*100)+'% đã tải · Có thể tải tiếp'):entry?.completed?'Đã nghe xong':entry?.position?'Nghe tiếp từ '+time(entry.position):(story.collection?ep.sourceTitle+(ep.duration?' · '+time(ep.duration):''):story.id===BUILTIN_ID?'Thế cục Quỷ Cốc Tử':story.version||story.title);info.append(title,meta);if(local?.pinned){const badge=document.createElement('span');badge.className='ep-saved';badge.textContent=local.complete?(local.pinned?'✓ Đã tải':'✓ Có trên máy'):saved?'Tải chưa xong':'Tải chưa xong';info.append(badge);}if(entry?.duration&&entry.position&&!entry.completed){const bar=document.createElement('span');bar.className='ep-progress';const fill=document.createElement('i');fill.style.width=clamp(entry.position/entry.duration*100,0,100)+'%';bar.append(fill);info.append(bar);}const icon=document.createElement('span');icon.className='ep-play';icon.innerHTML='<svg aria-hidden="true"><use href="#'+(current&&transport.wanted&&!transport.waitingForGesture&&!transport.retryOnPlay?'i-pause':entry?.completed?'i-check':'i-play')+'"/></svg>';b.append(no,info,icon);b.onclick=()=>{if(current&&!embedActive)togglePlay();else select(ep.number,true);};wrap.append(b);if(local?.pinned&&local.complete&&!downloadJobs.has(mediaKey(ep))){const remove=document.createElement('button');remove.className='row-action';remove.setAttribute('aria-label','Xóa bản lưu tập '+ep.number);remove.title='Xóa bản lưu trên máy';remove.innerHTML='<svg aria-hidden="true"><use href="#i-close"/></svg>';remove.disabled=current&&transport.wanted;remove.onclick=()=>{stats.track('download',{detail:'remove',episode:ep.number});worker?.postMessage({type:'remove',number:mediaKey(ep)});toast('Đã yêu cầu xóa bản lưu Tập '+num(ep.number)+'.');lastAutoKey='';};wrap.append(remove);}else if(ep.id){const save=document.createElement('button');save.className='row-action';save.setAttribute('aria-label','Lưu tập '+ep.number+' để nghe không mạng');save.title='Lưu tập để nghe không mạng';save.dataset.downloadKey=String(mediaKey(ep));save.dataset.downloadLabel='tập '+ep.number;downloadButton(save,mediaKey(ep),'tập '+ep.number);save.onclick=()=>saveEpisode(ep.number);wrap.append(save);}if(story.collection&&ep.sourceUrl){const source=document.createElement('a');source.className='row-source';source.href=ep.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';source.textContent='↗';source.title=ep.sourceTitle+' · Mở nguồn';source.setAttribute('aria-label','Nguồn: '+ep.label);wrap.append(source);}return wrap;}
// Keep the search field and controls in place when filtering a long list.
// A short book keeps its natural height, and max-height follows the viewport.
function holdChapterHeight(sheet,filtering){
 if(!filtering||!sheet.open){sheet.style.height='';return;}
 if(!sheet.style.height)sheet.style.height=sheet.getBoundingClientRect().height+'px';
}
function renderList(){
 if(document.hidden){pendingProgressUI=true;return;}
 updateCounts();
 const q=$('search').value.trim().replace(/^tập\s*/i,'');
 holdChapterHeight($('listenDialog'),filter!=='all'||!!q);
 let list=filter==='all'&&!q?episodes:episodes.filter(ep=>{const entry=state.entries[ep.number];return(!q||num(ep.number).includes(q)||String(ep.number).includes(q)||story.collection&&matchesCatalog(ep,q))&&(filter==='all'||filter==='history'&&entry?.listenedAt&&!entry.completed||filter==='completed'&&entry?.completed||filter==='saved'&&cacheItems.get(ep.number)?.pinned&&cacheItems.get(ep.number)?.complete);});if(filter==='history')list.sort((a,b)=>(state.entries[b.number]?.listenedAt||0)-(state.entries[a.number]?.listenedAt||0));const target=$('episodeList');target.replaceChildren();for(const ep of list.slice(listStart,limit))target.append(row(ep,{saved:filter==='saved'}));if(!list.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=$('search').value?story.collection?'Chưa có bài khớp. Video và podcast bên dưới cũng được lọc theo từ khóa này.':'Chưa tìm thấy số tập này.':filter==='saved'?'Chưa có tập đã lưu. Bấm biểu tượng tải ở trình phát hoặc cạnh mỗi tập.':'Chưa có tập trong danh sách này.';target.append(empty);}$('loadEarlier').hidden=listStart===0;$('loadEarlier').textContent='Xem '+Math.min(listStart,30)+' tập trước';$('loadMore').hidden=list.length<=limit;$('loadMore').textContent='Xem thêm '+Math.min(50,list.length-limit)+' tập ↓';$('markDone').textContent=state.entries[selected?.number]?.completed?'Bỏ đánh dấu đã nghe':'Đánh dấu đã nghe';renderResources();}
function renderSaved(){const items=[...cacheItems.values()];$('storageUsed').textContent=mb(items.reduce((sum,item)=>sum+item.bytes,0));$('savedCount').textContent=items.filter(item=>item.pinned&&item.complete).length;$('storageBudget').textContent='Đệm tự động tối đa '+mb(policy.budgetBytes)+'. Giữ riêng các tập bạn chọn lưu.';}
function downloadButton(button,key,label){const job=downloadJobs.get(key),cached=rawCacheItems.get(key);button.classList.toggle('download-circle',!!job||!!cached?.pinned&&!cached.complete);button.style.removeProperty('--download-progress');
 if(job||cached?.pinned&&!cached.complete){const percent=job?.percent??Math.floor(cached.bytes/cached.total*100),active=job&&!['error','paused'].includes(job.state);button.style.setProperty('--download-progress',Math.max(0,Math.min(100,percent))+'%');button.replaceChildren();const n=document.createElement('span');n.textContent=job?.state==='error'?'!':percent+'%';button.append(n);button.title=job?.state==='error'?job.message+' · Chạm để thử lại':active?(downloadsPaused?'Chờ ưu tiên âm thanh · ':'Đang tải · ')+percent+'% · Chạm để dừng':'Đã tải '+percent+'% · Chạm để tiếp tục';button.setAttribute('aria-label',(active?'Dừng tải ':job?.state==='error'?'Thử tải lại ':'Tiếp tục tải ')+label+' · '+percent+'%');return;}
 button.innerHTML='<svg aria-hidden="true"><use href="#i-download"/></svg>';button.title='Tải '+label+' trên máy';button.setAttribute('aria-label','Tải '+label+' để nghe không mạng');}
function updateDownloadUI(){personalTools?.refresh();const jobs=[...downloadJobs.values()],working=jobs.filter(j=>!['error','paused'].includes(j.state)),active=working.filter(j=>j.state!=='queued'),errors=jobs.filter(j=>j.state==='error').length,pausedCount=jobs.filter(j=>j.state==='paused').length;$('downloadProgress').hidden=!jobs.length;$('downloadTitle').textContent=downloadsPaused&&working.length?'Đang ưu tiên phát âm thanh':active.length+' đang tải · '+(working.length-active.length)+' chờ'+(pausedCount?' · '+pausedCount+' tạm dừng':'')+(errors?' · '+errors+' lỗi':'');$('downloadPercent').textContent='';$('downloadBar').hidden=true;$('downloadDetail').textContent='';$('cancelDownload').textContent='Dừng tất cả';$('batchQueueSummary').textContent=jobs.length?'Danh sách tải · '+jobs.length+' tập':'Chưa có tập trong danh sách tải';$('clearPartialDownloads').hidden=![...rawCacheItems.values()].some(item=>item.pinned&&!item.complete&&(!downloadJobs.has(item.number)||downloadJobs.get(item.number).state==='error'));const list=$('batchQueueList'),oldRows=new Map([...list.children].map(r=>[r.dataset.queueKey,r]));for(const job of jobs){const row=oldRows.get(String(job.number))||document.createElement('div');oldRows.delete(String(job.number));row.dataset.queueKey=String(job.number);row.className='download-queue-row';const label=row.querySelector('span')||document.createElement('span');label.textContent=(downloadLabels.get(job.number)||mediaLabel(job.number))+' · '+(job.state==='error'?'Chạm ! để thử lại':downloadsPaused?'Chờ phát ổn định':job.state==='paused'?'Đã tạm dừng':job.state==='queued'?'Đang chờ':job.state==='waiting'?'Chờ kết nối':'Đang tải');const b=row.querySelector('button')||document.createElement('button');b.className='row-action';downloadButton(b,job.number,label.textContent);b.onclick=()=>{stats.track('download',{...personalTools?.mediaContext(job.number),detail:['error','paused'].includes(job.state)?'queue':'cancel'});if(['error','paused'].includes(job.state))worker?.postMessage({type:'download',number:job.number});else worker?.postMessage({type:'cancel-download',number:job.number});};row.append(label,b);list.append(row);}for(const row of oldRows.values())row.remove();for(const b of document.querySelectorAll('[data-download-key]')){const key=/^\d+$/.test(b.dataset.downloadKey)?Number(b.dataset.downloadKey):b.dataset.downloadKey;downloadButton(b,key,b.dataset.downloadLabel);}
 updateLocal();}
function updateLocal(){const item=cacheItems.get(selected?.number),key=mediaKey();$('localBadge').hidden=!item?.complete;$('localBadge').textContent=item?.pinned?'Đã lưu trên máy':'Có thể nghe không mạng';const main=$('saveEpisode');if(downloadJobs.has(key)||item?.pinned&&!item.complete){downloadButton(main,key,'tập '+num(selected?.number||1));}else{main.classList.remove('download-circle');main.style.removeProperty('--download-progress');main.innerHTML='<svg><use href="#i-download"/></svg><span id="saveLabel">'+(item?.complete&&item.pinned?'Đã tải':item?.complete?'Giữ tập này':'Tải tập')+'</span>';main.setAttribute('aria-label',item?.complete?'Tập này có trên máy':'Tải tập đang nghe');}main.dataset.saved=String(!!item?.complete);$('markDone').textContent=state.entries[selected?.number]?.completed?'Bỏ đánh dấu đã nghe':'Đánh dấu đã nghe';updateBuffer();}
function updateBuffer(){const available=Math.round(bufferedSeconds()),local=cacheItems.get(selected?.number),online=navigator.onLine!==false;
 $('bufferTitle').textContent=!online?(local?.complete?'Tập này đã sẵn sàng nghe không mạng':'Ngoại tuyến · Dùng phần âm thanh đã tải'):loading?playbackLoadingText():available>=60?'Đã sẵn '+Math.floor(available/60)+' phút âm thanh':available>0?'Đã sẵn '+available+' giây âm thanh':policy.saver?'Đang dùng chế độ tiết kiệm dữ liệu':'Đệm thông minh cho điện thoại';
 $('bufferDetail').textContent=!online&&!local?.complete?'Có mạng trở lại, trình phát sẽ tự thử tiếp.':local?.complete?(resolveDeviceSource('/audio/'+mediaKey())?'Tệp cục bộ đã sẵn sàng, ưu tiên phát trực tiếp trên máy.':'Âm thanh nằm trên máy, không cần tải lại.'):cacheReady?(policy.saver?'Tải trước vừa đủ. Bạn có thể lưu trọn tập bất cứ lúc nào.':'Tự giữ phần đã tải; chuẩn bị thêm khi mạng cho phép.'):'Vẫn phát trực tiếp nếu trình duyệt chưa hỗ trợ lưu đệm.';
 const next=nextEpisode(episodes,selected?.number,1),nextLocal=cacheItems.get(next?.number);$('nextStatus').hidden=!state.autoNext||!nextLocal;$('nextStatus').textContent=nextLocal?(nextLocal.complete?'Tập '+num(next.number)+' đã sẵn trên máy.':'Đã chuẩn bị '+mb(nextLocal.bytes)+' cho Tập '+num(next.number)+'.'):'';
}
let nextWarmup=null;
function cancelNextWarmup(){
 if(nextWarmup?.active)try{nextWarmup.controller.postMessage({type:'cancel-next',id:nextWarmup.id});}catch{}
 nextWarmup=null;
}
function cancelAuto(){cancelNextWarmup();worker?.postMessage({type:'cancel-auto'});autoTask=null;lastAutoKey='';}
function warmBackgroundNext(remaining,available){
 const controller=navigator.serviceWorker.controller;
 // Begin earlier on a healthy stable connection. Do not compete with
 // playback when it needs data, or extend the user's data-saving policy.
 const lead=policy.fullEpisodeLimit?policy.nextLeadSeconds*2:policy.nextLeadSeconds;
 if(!controller||policy.saver||navigator.connection?.saveData||remaining>lead||
    available+.25<Math.min(60,remaining))return false;
 const next=nextEpisode(episodes,selected.number,1);
 if(!next)return false;
 const number=mediaKey(next),item=cacheItems.get(next.number);
 if(!number||item?.complete||autoTask?.number===number)return false;
 const whole=!!policy.fullEpisodeLimit&&remaining<=policy.nextLeadSeconds&&available+.25>=remaining;
 const chunks=policy.backgroundNextChunks;
 if(item && (!whole||item.total>policy.fullEpisodeLimit) &&
    item.indices.filter(i=>i<chunks).length===chunks)return false;
 const now=Date.now();
 if(nextWarmup?.number===number&&nextWarmup.controller===controller){
  const age=now-nextWarmup.at;
  // A tab can briefly have the previous service worker after an update.
  // If it never acknowledges, fall through to the ordinary cache worker.
  if(nextWarmup.active&&age<(nextWarmup.started?27000:3500))return true;
  if(age<30000 && (!whole||nextWarmup.whole))return false;
 }
 const id=++autoJobSerial;
 try{
  controller.postMessage({type:'warm-next',number,current:mediaKey(),chunks,whole,budget:policy.budgetBytes,id});
 }catch{return false;}
 nextWarmup={id,number,controller,whole,at:now,active:true,started:false};
 journal.record('next-request',String(next.number));
 return true;
}
navigator.serviceWorker?.addEventListener('message',event=>{
 const m=event.data;
 if(m?.type!=='next-buffer'||!nextWarmup||event.source!==nextWarmup.controller||
    nextWarmup.id!==m.id||nextWarmup.number!==m.number)return;
 nextWarmup.started=true;
 if(m.state==='started')return;
 if(m.state!=='opening')nextWarmup.active=false;
 journal.record('next-'+m.state);
 requestStats(true);
});
function requestStats(force=false){if(worker&&(force||Date.now()-lastStats>8000)){lastStats=Date.now();worker.postMessage({type:'stats'});}}
function prepareAudio(){
 if(!worker||!cacheReady||!selected||!transport.wanted||!transport.sourceReady||!policy.autoEnabled
   ||loading||audio.paused||audio.seeking||navigator.onLine===false
   ||[...downloadJobs.values()].some(j=>!['error','paused'].includes(j.state)))return;

 const duration=currentDuration(),position=currentPosition(),rate=state.speed;
 const remaining=(duration-position)/rate,background=document.hidden;
 if(!Number.isFinite(remaining)||remaining<=0)return;
 const local=cacheItems.get(selected.number);
 const available=local?.complete?remaining:bufferedSeconds();
 const allowNext=state.autoNext&&!device.sleep?.end&&(!device.sleep?.until||device.sleep.until>Date.now()+remaining*1000);
 const warming=background&&allowNext&&navigator.serviceWorker?.controller&&warmBackgroundNext(remaining,available);
 if(autoTask){
  if(available+.25<Math.min(12,remaining))cancelAuto();
  return;
 }
 if(available<=0||available+.25<Math.min(20,remaining))return;

 const ahead=background?policy.backgroundSeconds:policy.aheadSeconds;
 let currentTask;
 if(ahead&&!local?.complete){
  const timing={duration,position,rate,policy,background,bufferedSeconds:available};
  const number=mediaKey();
  if(!local)currentTask={number,window:timing};
  else{
   const plan=bufferPlan({...timing,total:local.total});
   if(plan&&(!local.indices.includes(0)||local.indices.filter(i=>i>=plan.start&&i<=plan.end).length<plan.end-plan.start+1)){
    currentTask={number,...plan};
   } else if(policy.fullEpisodeLimit&&local.total<=policy.fullEpisodeLimit&&available>=Math.min(60,remaining)){
    const firstMissing=Array.from({length:Math.ceil(local.total/MiB)},(_,i)=>i).find(i=>!local.indices.includes(i));
    if(firstMissing!==undefined)currentTask={number,start:firstMissing,end:Math.min(firstMissing+5,Math.ceil(local.total/MiB)-1)};
   }
  }
 }

 let nextTask;
 const next=allowNext&&!warming&&remaining<=policy.nextLeadSeconds?nextEpisode(episodes,selected.number,1):null;
 if(next){
  const localNext=cacheItems.get(next.number);
  const chunks=localNext&&policy.fullEpisodeLimit&&localNext.total<=policy.fullEpisodeLimit&&available+.25>=remaining?Math.ceil(localNext.total/MiB):background?policy.backgroundNextChunks:policy.nextChunks;
  if(!localNext?.complete&&(localNext?.indices.filter(i=>i<chunks).length||0)<chunks){
   nextTask={number:mediaKey(next),start:0,end:chunks-1};
  }
 }

 // Once the browser has the current tail ready, give the next opening priority.
 const candidates=available+.25>=remaining?[nextTask,currentTask]:[currentTask,nextTask];
 const now=Date.now();
 for(const task of candidates){
  if(!task?.number)continue;
  const key=task.window?task.number+':start':[task.number,task.start,task.end].join(':');
  if(key===lastAutoKey&&now-lastAutoAt<30000)continue;
  lastAutoKey=key;lastAutoAt=now;
  autoTask={...task,id:++autoJobSerial};
  worker.postMessage({type:'buffer',...autoTask});
  return;
 }
}
async function updatePolicy(){try{storageEstimate=await navigator.storage?.estimate()||{};}catch{storageEstimate={};}const connection=navigator.connection||{};policy=devicePolicy({mode:device.mode,saveData:connection.saveData,effectiveType:connection.effectiveType,downlink:connection.downlink,memory:navigator.deviceMemory||4,cores:navigator.hardwareConcurrency||4,...storageEstimate});worker?.postMessage({type:'budget',bytes:policy.budgetBytes,keep:selected?[mediaKey(),mediaKey(nextEpisode(episodes,selected.number,1))].filter(Boolean):[]});$('deviceDetail').textContent='Tải trước khoảng '+Math.round(policy.aheadSeconds/60)+' phút'+(policy.backgroundSeconds?' · Khi chạy nền '+Math.round(policy.backgroundSeconds/60)+' phút':'')+' · Tối đa '+mb(policy.budgetBytes)+' trên máy';renderSaved();updateBuffer();}
async function setupCache(){if(!('serviceWorker'in navigator)||!('caches'in window)||!('Worker'in window)){cacheInitializing=false;return;}try{
// A failed update check while offline must not block an existing controller.
const registration=navigator.serviceWorker.register('/sw.js',{type:'module',updateViaCache:'none'});
if(navigator.serviceWorker.controller)void registration.catch(()=>{});
else{await registration;await navigator.serviceWorker.ready;}
if(!navigator.serviceWorker.controller)await new Promise(resolve=>{const timer=setTimeout(resolve,8000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve();},{once:true});});cacheReady=!!navigator.serviceWorker.controller;if(!cacheReady){cacheInitializing=false;return;}worker=new Worker('/cache-worker.js',{type:'module'});worker.onmessage=event=>{const m=event.data;
 if(m.type==='check-playback'){backgroundChecks.receive(m.id);return;}
 if(m.type==='local-ready'){
 const path='/audio/'+m.number;const next=state.autoNext?nextEpisode(episodes,selected?.number,1):null;
 if([mediaKey(),next?mediaKey(next):null].includes(m.number)&&rawCacheItems.get(m.number)?.complete&&!localSources.has(path)&&!badLocalSources.has(path)){
  try{localSources.set(path,URL.createObjectURL(m.file));}catch{return;}
  if(path===transport.base){
   journal.record('device-file-ready');
   transport.useLocalIfNeeded();
  }
  updateBuffer();
 }return;
 }if(m.type==='inventory'){const next=inventoryLayoutKey(m.items),changed=next!==cacheLayoutKey;cacheLayoutKey=next;rawCacheItems=new Map(m.items.map(x=>[x.number,x]));refreshInventory();if(document.hidden){if(changed)prepareAudio();return;}updateDownloadUI();queueTimelineRefresh();if(changed){renderList();businessUI?.render();window.dispatchEvent(new Event('reader-downloads-change'));}return;}if(m.type==='buffer-complete'){if(autoTask?.id===m.id)autoTask=null;return;}if(m.type==='downloads'){const old=[...downloadJobs.keys()].join('|');downloadJobs=new Map(m.jobs.map(j=>[j.number,j]));downloadsPaused=m.paused;if([...downloadJobs.values()].some(j=>!['error','paused'].includes(j.state)))autoTask=null;if(document.hidden){pendingDownloadUI=true;return;}updateDownloadUI();if(old!==[...downloadJobs.keys()].join('|'))renderList();return;}if(m.type==='downloaded'){stats.track('download_complete',personalTools?.mediaContext(m.number)||{book:'',edition:'',episode:0});toast((downloadLabels.get(m.number)||mediaLabel(m.number))+' đã tải xong.');requestStats(true);updateLocal();return;}if(m.type==='download-error'){toast(m.message);requestStats(true);return;}if(m.type==='cache-error'){if(autoTask?.id===m.id)lastAutoAt=Date.now();requestStats();}};worker.onerror=()=>{cacheReady=false;backgroundChecks.sync();autoTask=null;$('deviceDetail').textContent='Máy chưa bật được bộ đệm riêng. Bạn vẫn có thể phát trực tiếp.';};backgroundChecks.sync();await updatePolicy();requestStats(true);if(document.hidden)prepareAudio();}catch{cacheReady=false;}cacheInitializing=false;updateBuffer();}
async function saveEpisode(number=selected?.number){if(!number)return;try{void navigator.storage?.persist?.().catch(()=>{});}catch{}const key=mediaKey(number),job=downloadJobs.get(key);badLocalSources.delete('/audio/'+key);if(job&&!['error','paused'].includes(job.state)){stats.track('download',{detail:'cancel',episode:number});worker?.postMessage({type:'cancel-download',number:key});return;}if(cacheItems.get(number)?.complete&&cacheItems.get(number)?.pinned){showListenDialog();setFilter('saved');return;}if(!worker||!cacheReady){toast(cacheInitializing?'Bộ nhớ nghe đang chuẩn bị. Hãy thử lại sau vài giây.':'Trình duyệt này chưa hỗ trợ tải tập trên máy.');return;}downloadLabels.set(key,story.title+' · '+(story.collection?episodes.find(e=>e.number===number)?.label:'Tập '+num(number)));downloadJobs.set(key,{number:key,state:'queued',percent:job?.percent||0});stats.track('download',{detail:'queue',episode:number});cancelAuto();worker.postMessage({type:'download',number:key});updateDownloadUI();renderList();}
function openBatchDownloads(){if(!selected)return;$('batchFrom').value=selected.number;$('batchTo').value=Math.min(episodes.at(-1).number,selected.number+4);$('batchFrom').min=$('batchTo').min=episodes[0].number;$('batchFrom').max=$('batchTo').max=episodes.at(-1).number;updateBatchSelection();updateDownloadUI();$('downloadDialog').showModal();}
function batchSelection(){const from=Number($('batchFrom').value),to=Number($('batchTo').value);return Number.isInteger(from)&&Number.isInteger(to)&&to>=from?episodes.filter(e=>e.id&&e.number>=from&&e.number<=to):[];}
function updateBatchSelection(){const count=batchSelection().filter(e=>!(cacheItems.get(e.number)?.complete&&cacheItems.get(e.number)?.pinned)&&!downloadJobs.has(mediaKey(e))).length;$('batchSelectionCount').textContent=count+' tập sẽ được thêm';$('startBatchDownload').disabled=!count;}
$('clearPartialDownloads').onclick=()=>{for(const item of rawCacheItems.values())if(item.pinned&&!item.complete&&(!downloadJobs.has(item.number)||downloadJobs.get(item.number).state==='error'))worker?.postMessage({type:'remove',number:item.number});};$('openBatchDownload').onclick=openBatchDownloads;$('closeDownloads').onclick=()=>$('downloadDialog').close();$('batchFrom').oninput=$('batchTo').oninput=updateBatchSelection;document.querySelectorAll('[data-download-batch]').forEach(b=>b.onclick=()=>{const count=Number(b.dataset.downloadBatch);$('batchFrom').value=selected.number;$('batchTo').value=count?Math.min(episodes.at(-1).number,selected.number+count-1):episodes.at(-1).number;updateBatchSelection();});
$('startBatchDownload').onclick=()=>{try{void navigator.storage?.persist?.().catch(()=>{});}catch{}if(!worker||!cacheReady){toast('Trình duyệt chưa sẵn sàng tải trên máy.');return;}const list=batchSelection().filter(e=>!(cacheItems.get(e.number)?.complete&&cacheItems.get(e.number)?.pinned)&&!downloadJobs.has(mediaKey(e)));for(const ep of list){const key=mediaKey(ep);downloadLabels.set(key,story.title+' · '+(story.collection?ep.label:'Tập '+num(ep.number)));downloadJobs.set(key,{number:key,state:'queued',percent:0});}stats.track('download',{detail:'batch',value:list.length});cancelAuto();worker.postMessage({type:'download',numbers:list.map(e=>mediaKey(e))});updateDownloadUI();renderList();updateBatchSelection();};
function applyTheme(){const dark=device.theme==='dark'||device.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name=theme-color]').content=dark?'#171b17':'#f6f5f0';$('themeToggle').textContent=dark?'☀':'☾';$('themeToggle').setAttribute('aria-label',dark?'Chuyển sang giao diện sáng':'Chuyển sang giao diện tối');}
function openSettings(section){
 showListenDialog();
 const panel={speedSection:'speedPopover',sleepSection:'sleepPopover',gainSection:'gainPopover'}[section];
 if(panel){
  if(!embedActive||section==='sleepSection')$(panel).showPopover();
  return;
 }
 requestAnimationFrame(()=>{const content=$('settingsDialog').querySelector('.sheet-content'),target=section&&$(section);if(target)target.scrollIntoView({block:'nearest',behavior:'smooth'});else content.scrollTop=0;});}
function updateSleep(){const now=Date.now(),value=device.sleep?.end?'end':device.sleep?.until>now?'active':'0';const duration=embedActive?(embedded.controllable?embedded.duration:0):currentDuration(),position=embedActive?embedded.position:currentPosition();const remaining=value==='active'?Math.max(0,Math.ceil((device.sleep.until-now)/1000)):value==='end'&&duration?Math.max(0,Math.ceil((duration-position)/(embedActive?1:state.speed))):0;const label=value==='0'?'Hẹn giờ':value==='end'&&!duration?'Hết tập này':time(remaining);$('sleepLabel').textContent=label;$('openSleep').dataset.active=String(value!=='0');$('openSleep').setAttribute('aria-label',value==='0'?'Hẹn giờ tắt':'Hẹn giờ tắt, còn '+label);$('miniSleep').textContent='◷ '+label;$('miniSleep').setAttribute('aria-label',value==='0'?'Hẹn giờ ngủ':'Hẹn giờ: còn '+label);document.querySelectorAll('[data-sleep]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sleep===(value==='active'?device.sleep.preset:value))));$('sleepDetail').textContent=value==='end'?'Còn '+(duration?label:'đến hết tập đang nghe')+' · Dừng khi hết tập':value==='active'?'Còn '+label+' · Tự dừng khi đếm ngược kết thúc':'Chưa hẹn giờ';sleepLabelValue=value;}
function checkSleep(){if(device.sleep?.until&&Date.now()>=device.sleep.until){device.sleep={end:false,until:0};saveDevice();pause();updateSleep();toast('Đã hết giờ hẹn. Chúc bạn ngủ ngon.');}else if(device.sleep?.until||device.sleep?.end||sleepLabelValue==='active')updateSleep();}
function updateMedia(){
 if(!mediaKeeper.active||!selected)return;
 if(embedActive){const item=embedded?.item;if(!item)return;mediaKeeper.sync({metadata:{title:item.title,artist:item.sourceTitle,album:story.title},playing:embedded.playing||embedded.wanted,duration:embedded.controllable?embedded.duration:0,position:embedded.position});return;}
 const playing=!transport.waitingForGesture&&!transport.retryOnPlay&&((!audio.paused&&!audio.ended)||transport.wanted);
 const position=pendingPosition??Math.max(transport.position||0,transport.sourceReady?audio.currentTime||0:0);
 mediaKeeper.sync({metadata:{title:story.collection?selected.label:'Tập '+num(selected.number)+' · '+story.title,artist:story.version||'Truyện audio',album:story.title,artwork:[{src:location.origin+'/brand/icon-glow-512.png',sizes:'512x512',type:'image/png'}]},playing,duration:currentDuration(),position,rate:state.speed});
}
function showListenDialog(){if(!selected)return;if(playerDismissed){setPlayerDismissed(false);updateDock();}if($('bookDialog').open)$('bookDialog').close();$('listenTitle').textContent=story.title;$('settingsDialog').open=true;if(!$('listenDialog').open){$('listenDialog').showModal();if(!embedActive)focusCurrentEpisodeList();}}
function closeListenDialog(){if($('listenDialog').open)stats.track('minimize');if($('listenDialog').open)$('listenDialog').close();}
$('miniCover').onclick=$('playerBookTitle').onclick=showListenDialog;$('closeListen').onclick=closeListenDialog;$('miniPlay').onclick=togglePlay;$('miniBack').onclick=()=>embedActive?embedded.seek(embedded.position-15):seekTo(currentPosition()-15);
// A backdrop tap minimizes only when both press and release are outside the sheet.
let backdropPress=false;const outsideSheet=event=>{const r=$('listenDialog').getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};
$('listenDialog').addEventListener('pointerdown',event=>{backdropPress=event.target===$('listenDialog')&&outsideSheet(event);});
$('listenDialog').addEventListener('pointercancel',()=>backdropPress=false);
$('listenDialog').addEventListener('click',event=>{const dismiss=backdropPress&&event.target===$('listenDialog')&&outsideSheet(event);backdropPress=false;if(dismiss)closeListenDialog();});
$('listenDialog').addEventListener('close',()=>{for(const panel of $('listenDialog').querySelectorAll('[popover]:popover-open'))panel.hidePopover();if(embedActive)saveEmbedded(true);$('playerBookTitle').focus({preventScroll:true});});
for(const dialog of document.querySelectorAll('dialog')){const lock=()=>{const active=[...document.querySelectorAll('dialog[open]')].at(-1);document.body.classList.toggle('dialog-open',!!active);};dialog.addEventListener('close',lock);new MutationObserver(lock).observe(dialog,{attributes:true,attributeFilter:['open']});}
$('play').onclick=togglePlay;$('back').onclick=()=>seekTo(currentPosition()-15);$('forward').onclick=()=>seekTo(currentPosition()+15);$('prev').onclick=()=>select(nextEpisode(episodes,selected.number,-1)?.number,true);$('next').onclick=()=>select(nextEpisode(episodes,selected.number,1)?.number,true);
$('miniSeek').addEventListener('input',()=>{miniScrubbing=true;updateMiniTimeline(embedActive?(embedded.controllable?embedded.duration:0):currentDuration(),embedActive?embedded.position:currentPosition());});
$('miniSeek').addEventListener('change',()=>{const target=Number($('miniSeek').value);miniScrubbing=false;if(embedActive){embedded.seek(target);}else seekTo(target);updateMiniTimeline(embedActive?(embedded.controllable?embedded.duration:0):currentDuration(),embedActive?embedded.position:currentPosition());});
$('miniSeek').addEventListener('pointercancel',()=>{miniScrubbing=false;updateMiniTimeline(embedActive?(embedded.controllable?embedded.duration:0):currentDuration(),embedActive?embedded.position:currentPosition());});
$('seek').addEventListener('input',()=>{scrubbing=true;updateTimes();});$('seek').addEventListener('change',()=>{const value=Number($('seek').value);scrubbing=false;seekTo(value);});$('seek').addEventListener('pointercancel',()=>{scrubbing=false;updateTimes();});
$('quickSlower').onclick=$('slower').onclick=()=>{state.speed=speedStep(state.speed,-1);stats.track('speed',{value:state.speed});updateSettings();persist();lastAutoKey='';};$('quickFaster').onclick=$('faster').onclick=()=>{state.speed=speedStep(state.speed,1);stats.track('speed',{value:state.speed});updateSettings();persist();lastAutoKey='';};document.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{$('speedPopover').hidePopover();state.speed=Number(b.dataset.speed);stats.track('speed',{value:state.speed});updateSettings();persist();});
$('nativeAudio').onchange=()=>{
 device.nativeAudio=$('nativeAudio').checked;saveDevice();updateSettings();
 if(device.nativeAudio&&(output.connected||output.context)){
  // Web Audio cannot detach a media element. Switch only on this explicit
  // preference change; retain the exact chapter and position across reload.
  pause();saveListeningCheckpoint();journal.record('native-output-reload','',{force:true});location.reload();
 }else if(!device.nativeAudio&&transport.wanted)amplify();
};
$('exportPlaybackLog').onclick=async()=>{
 $('actionsPopover').hidePopover();
 const report=journal.report({version:new URL(import.meta.url).pathname,platform:navigator.userAgent});
 try{await navigator.clipboard.writeText(report);toast('Đã sao chép nhật ký kỹ thuật. Bạn có thể gửi để kiểm tra lỗi.');}
 catch{const url=URL.createObjectURL(new Blob([report],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='sau-sach-nhat-ky-phat.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),15000);}
};
$('gain').onchange=()=>stats.track('gain',{value:state.gain});$('gain').oninput=()=>{state.gain=Number($('gain').value);updateSettings();if(transport.wanted)amplify().catch(()=>toast('Chạm Phát để bật lại âm thanh.'));persist();};$('autoNext').onchange=()=>{state.autoNext=$('autoNext').checked;stats.track('auto_next',{detail:state.autoNext?'on':'off'});cancelAuto();persist();syncLocalSources();updateBuffer();};
$('markDone').onclick=()=>{$('actionsPopover').hidePopover();if(!selected)return;saveProgress(true);const old=state.entries[selected.number]||{position:0,duration:0};state.entries[selected.number]={...old,completed:!old.completed,listenedAt:Date.now()};stats.track('mark_complete',{detail:old.completed?'off':'on'});persist();renderList();updateLocal();};
$('search').oninput=()=>{listStart=0;limit=30;resourceLimit=12;renderList();};document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>setFilter(b.dataset.filter));$('loadEarlier').onclick=()=>{
 listStart=Math.max(0,listStart-30);renderList();
 const list=$('episodeList'),scroller=list.closest('.listen-scroll');
 if(scroller)scroller.scrollTop=Math.max(0,scroller.scrollTop+list.getBoundingClientRect().top-scroller.getBoundingClientRect().top);
 if(!listStart)list.querySelector('.episode-select:not(:disabled)')?.focus({preventScroll:true});
};$('loadMore').onclick=()=>{limit+=50;renderList();};$('showCurrentList').onclick=goToCurrent;
$('bufferSettings').onclick=()=>openSettings('connectionSection');$('openGain').onclick=()=>openSettings('gainSection');
document.querySelectorAll('[data-sleep]').forEach(b=>b.onclick=()=>{$('sleepPopover').hidePopover();stats.track('sleep',{value:Number(b.dataset.sleep)||0,detail:b.dataset.sleep==='0'?'off':'on'});device.sleep={...sleepChoice(b.dataset.sleep),preset:b.dataset.sleep};cancelNextWarmup();saveDevice();updateSleep();toast(b.dataset.sleep==='0'?'Đã tắt hẹn giờ ngủ.':b.dataset.sleep==='end'?'Sẽ dừng khi hết tập này.':'Sẽ dừng sau '+b.dataset.sleep+' phút.');});document.querySelectorAll('[name=networkMode]').forEach(r=>r.onchange=()=>{device.mode=r.value;saveDevice();cancelAuto();updatePolicy();});document.querySelectorAll('button[data-theme]').forEach(b=>b.onclick=()=>{device.theme=b.dataset.theme;saveDevice();applyTheme();updateSettings();});matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyTheme);
$('saveEpisode').onclick=()=>saveEpisode();$('cancelDownload').onclick=()=>{stats.track('download',{detail:'cancel_all',value:downloadJobs.size});worker?.postMessage({type:'cancel-download'});downloadJobs.clear();updateDownloadUI();renderList();};$('clearBuffer').onclick=()=>{if(!worker)return;cancelAuto();worker.postMessage({type:'clear-auto',keep:transport.wanted&&selected?[mediaKey()]:[]});toast('Dọn đệm cũ, giữ tập đã lưu và tập đang nghe.');};
for(const event of ['loadedmetadata','durationchange','canplay'])audio.addEventListener(event,()=>{applyPosition();updatePlayback();});audio.addEventListener('seeking',()=>{gardenSample=null;});let lastBackgroundBufferCheck=0,timelineFrame=0,bufferChanged=false;
function queueTimelineRefresh(){
 if(document.hidden||timelineFrame)return;
 timelineFrame=requestAnimationFrame(()=>{
  timelineFrame=0;
  if(document.hidden)return;
  updateTimes();
  if(bufferChanged){bufferChanged=false;updateBuffer();}
 });
}
for(const name of ['error','waiting','stalled','pause','playing','ended','seeking','seeked','emptied','loadstart']){
 audio.addEventListener(name,()=>journal.record(name,'',{force:['error','ended','pause'].includes(name)}));
}
let lastJournalProgress=0;
audio.addEventListener('timeupdate',()=>{
 if(Date.now()-lastJournalProgress>=60000){lastJournalProgress=Date.now();journal.record('progress');}
 trackGardenPlayback();saveProgress();checkSleep();
 if(!document.hidden){queueTimelineRefresh();return;}
 backgroundPulse();
});
function prepareListening(){
 // Run from native media and lifecycle events as well as the foreground timer.
 // A finished tail or a local file no longer has to compete for bandwidth.
 if(worker&&downloadJobs.size){
  const ahead=bufferedSeconds(),remaining=(currentDuration()-currentPosition())/state.speed;
  const covered=cacheItems.get(selected?.number)?.complete||remaining>0&&ahead+.25>=remaining;
  const pauseTransfers=transport.wanted&&!covered&&(loading||ahead<15);
  if(pauseTransfers||!transport.wanted||covered||ahead>40){
   if(downloadsPaused!==pauseTransfers)worker.postMessage({type:'playback-priority',paused:pauseTransfers});
  }
 }
 if(transport.wanted)prepareAudio();
}
function backgroundPulse(){
 if(!document.hidden||!transport.wanted||embedActive)return;
 const now=Date.now();
 if(now-lastBackgroundBufferCheck<3000)return;
 lastBackgroundBufferCheck=now;
 checkSleep();
 transport.wake({resumePaused:true});
 prepareListening();updateMedia();
}
audio.addEventListener('progress',()=>{bufferChanged=true;if(document.hidden)backgroundPulse();else queueTimelineRefresh();});
audio.addEventListener('suspend',backgroundPulse);
audio.addEventListener('waiting',()=>{
 if(!transport.wanted||!transport.loading)return;
 saveProgress(true);
 if(autoTask||nextWarmup?.active)cancelAuto();
 if(worker&&downloadJobs.size)worker.postMessage({type:'playback-priority',paused:true});
});audio.addEventListener('seeked',()=>{applyPosition();saveProgress(true);updateBuffer();});audio.addEventListener('playing',()=>{loading=transport.loading;status(pendingPosition!==null?'Đang chuyển đến vị trí đã chọn…':'');updatePlayback();updateMedia();requestStats(true);prepareListening();});audio.addEventListener('pause',()=>{savePlaybackCheckpoint();updatePlayback();});audio.addEventListener('error',()=>{if(!transport.wanted)status('Kết nối bị gián đoạn. Chạm Phát để thử lại.');});
window.addEventListener('online',()=>{journal.record('online','',{force:true});checkSleep();transport.online();updateMedia();updateBuffer();lastAutoKey='';prepareListening();});
window.addEventListener('offline',()=>{
 journal.record('offline','',{force:true});cancelAuto();
 checkSleep();
 if(!embedActive){
  transport.useLocalIfNeeded();
  requestStats(true);
 }
 updateBuffer();
});
function resumeListening(){
 checkSleep();
 if(!embedActive)transport.useLocalIfNeeded();
 transport.wake({resumePaused:true,retryGesture:!document.hidden});
 backgroundChecks.sync();
 if(!device.nativeAudio||output.connected)output.recover();
 updateMedia();
 if(document.hidden)prepareListening();
}
window.addEventListener('pageshow',resumeListening);
window.addEventListener('focus',resumeListening);
document.addEventListener('resume',resumeListening);
function savePlaybackCheckpoint(){
 // Some devices reset the native clock when the player loses its audio session.
 const position=!embedActive&&transport.startedPlayback
  ?pendingPosition??Math.max(transport.position,transport.sourceReady?audio.currentTime||0:0)
  :null;
 saveProgress(true,position);
}
function saveListeningCheckpoint(){savePlaybackCheckpoint();saveEmbedded(true);journal.flush();}
document.addEventListener('visibilitychange',()=>{
 journal.record(document.hidden?'hidden':'visible','',{force:true});resumeListening();
 if(document.hidden){
  saveListeningCheckpoint();
  syncLocalSources();
 }else{
  if(pendingProgressUI){businessUI?.activityChanged();personalTools?.refresh();}
  if(pendingDownloadUI){
   renderSaved();updateDownloadUI();businessUI?.render();
   window.dispatchEvent(new Event('reader-downloads-change'));
  }
  if(pendingDownloadUI||pendingProgressUI)renderList();
  pendingDownloadUI=pendingProgressUI=false;
  updatePlayback();updateBuffer();requestStats(true);
 }
});
navigator.audioSession?.addEventListener?.('statechange',()=>{
 journal.record('audio-session',navigator.audioSession.state,{force:true});
 if(navigator.audioSession.state==='interrupted'){backgroundChecks.sync();saveListeningCheckpoint();updateMedia();}
 else resumeListening();
});
document.addEventListener('freeze',()=>{journal.record('freeze','',{force:true});prepareListening();saveListeningCheckpoint();updateMedia();});
window.addEventListener('pagehide',()=>{journal.record('pagehide','',{force:true});saveListeningCheckpoint();updateMedia();});window.addEventListener('storage',event=>{if(event.key===progressKey())try{state.entries=mergeEntries(state.entries,normalize(JSON.parse(event.newValue||'{}'),100000).entries);updateCounts();renderList();}catch{}});navigator.connection?.addEventListener('change',()=>{cancelAuto();updatePolicy();});
if('mediaSession'in navigator){for(const[action,handler]of Object.entries({play:()=>play({showPlayer:false}),pause:()=>pause(),stop:()=>stopPlaybackSession(),seekbackward:()=>embedActive?embedded.seek(embedded.position-15):seekTo(currentPosition()-15),seekforward:()=>embedActive?embedded.seek(embedded.position+15):seekTo(currentPosition()+15),seekto:info=>embedActive?embedded.seek(info.seekTime):seekTo(info.seekTime),previoustrack:()=>embedActive?stepEmbedded(-1):select(nextEpisode(episodes,selected?.number,-1)?.number,true),nexttrack:()=>embedActive?stepEmbedded(1):select(nextEpisode(episodes,selected?.number,1)?.number,true)}))try{navigator.mediaSession.setActionHandler(action,handler);}catch{}}
setInterval(()=>{
 checkSleep();transport.wake();prepareListening();
 if(transport.wanted&&!document.hidden){requestStats();updateBuffer();}
 updateMedia();
},2000);
function saveLibrary(){readerLocalWrite(LIBRARY_KEY,JSON.stringify(library));}
function renderBooks(){const select=$('storySelect');select.replaceChildren();for(const book of allBooks()){const option=document.createElement('option');option.value=book.id;option.textContent=book.title+(book.version?' · '+book.version:'');select.append(option);}select.value=story.id;$('removeStory').hidden=story.id===BUILTIN_ID||story.curated;}
function switchStory(book,{remember=true,reveal=true}={}){$('listenBookAbout').replaceChildren();if(!book)return;closeEmbedded(false);saveProgress(true);transport.pause();cancelAuto();selected=null;pendingPosition=null;story=book;episodes=book.episodes;let loaded;try{loaded=normalize(JSON.parse(localStorage.getItem(progressKey())||'{}'),100000);}catch{loaded=normalize({},100000);}state={...loaded,speed:state.speed,gain:state.gain,autoNext:state.autoNext};$('storyTitle').textContent=book.title;$('storySubtitle').textContent=book.subtitle||book.version||'Truyện đã nạp trên trình duyệt này';$('episodeTotal').textContent=episodes.length;$('listLabel').textContent=book.collection?'Audio':'Mục lục';const jump=$('showCurrentList'),unit=book.business?'chương':book.collection?'bài':'tập';
jump.querySelector('span').textContent=book.business?'Chương này':book.collection?'Bài này':'Tập này';
jump.title='Về '+unit+' đang nghe';jump.setAttribute('aria-label',jump.title);
$('search').placeholder=book.collection?'Bài…':'Tập…';$('search').inputMode=book.collection?'search':'numeric';$('search').setAttribute('aria-label',book.collection?'Tìm bài nói và nguồn':'Tìm số tập');$('catalogIntro').hidden=!book.collection;$('catalogSources').hidden=!book.collection||!book.resources?.length;$('businessVoiceBar').hidden=!book.business;$('jumpResources').hidden=!!book.business;resourceLimit=12;if(book.collection){$('catalogSummary').textContent=book.episodes.length+' bài audio · '+book.resources.filter(x=>x.type==='video').length+' video · '+book.resources.filter(x=>x.type==='podcast').length+' podcast · nghe ngay trên trang';$('catalogChecked').textContent='Rà nguồn '+book.checkedAt+' · Chỉ lưu link, không lưu âm thanh trên máy chủ.';}if(book.business){$('catalogSummary').textContent=book.episodes.length+' phần · '+(book.language==='en'?'English':'Tiếng Việt');$('catalogChecked').textContent='Đọc: '+book.version+' · '+book.sourceTitle;$('listLabel').textContent='Mục lục';$('search').placeholder='Chương…';$('search').setAttribute('aria-label','Tìm chương trong cuốn đang nghe');}$('sourceNote').textContent=book.business?'Người đọc theo nguồn: '+book.version+' · Audio phát từ link công khai.':book.collection?'Phát tại đây bằng link audio công khai hoặc trình phát nhúng. Âm thanh không lưu trên máy chủ.':book.id===BUILTIN_ID?'326 liên kết · Nguồn chưa có tập 093 và 094.':episodes.length+' tập · '+(book.sourceUrl?new URL(book.sourceUrl).hostname:'Danh sách link của bạn');$('sourceLink').hidden=!book.sourceUrl;if(book.sourceUrl){$('sourceLink').href=book.sourceUrl;$('sourceLink').textContent='Mở trang nguồn ↗';}document.title=document.body.dataset.view==='choose'?'Sâu Sách · Sách nói & truyện':book.title+' · Sâu Sách';$('search').value='';setFilter('all');refreshInventory();select(episodes.find(e=>e.number===state.selected&&e.id)?.number||episodes.find(e=>e.id)?.number);if(remember){library.active=book.id;try{saveLibrary();}catch{toast('Bộ nhớ trình duyệt đầy, chưa nhớ được truyện đang chọn.');}}renderBooks();updateBusinessVoice(book);if(!starting){entryChosen=true;try{readerLocalWrite(ENTRY_CHOICE_KEY,'1');}catch{}if(reveal)entryUI?.listening();}updateDock();}
function updateBusinessVoice(book){if(!book.business){businessCurrentWork=null;return;}businessCurrentWork=businessUI?.catalog?.books.find(work=>work.id===book.workId);$('businessVoiceBar').hidden=(businessCurrentWork?.editions.length||0)<2;const selectVoice=$('businessCurrentVoice');selectVoice.replaceChildren();for(const edition of businessCurrentWork?.editions||[]){const option=document.createElement('option');option.value=edition.id;option.textContent=editionLabel(businessCurrentWork,edition);selectVoice.append(option);}selectVoice.value=book.editionId;}
$('storySelect').onchange=()=>switchStory(allBooks().find(b=>b?.id===$('storySelect').value));
$('removeStory').onclick=()=>{if(story.id===BUILTIN_ID||story.curated)return;const id=story.id,next={...library,active:BUILTIN_ID,items:library.items.filter(b=>b.id!==id)};try{readerLocalWrite(LIBRARY_KEY,JSON.stringify(next));}catch{toast('Chưa bỏ được truyện khỏi danh sách.');return;}library=next;switchStory(builtin);toast('Đã bỏ khỏi danh sách. Tiến độ và âm thanh đã lưu vẫn được giữ trên máy.');};
embedded=new EmbeddedPlayback({host:$('embedHost'),onState:info=>{
 if(!embedActive)return;stats.sampleExternal({...info,key:embedded.source?.key||embedded.item?.url||'embedded'});updateMiniTimeline(embedded.controllable?embedded.duration:0,embedded.position);
 for(const id of ['embedBack','embedForward'])$(id).disabled=!embedded.controllable||embedded.duration<=0;if(info.message)$('embeddedHint').textContent=info.message;
 updateMedia();if(info.limited)$('embeddedHint').textContent='Spotify đang giới hạn bản nghe thử trên thiết bị này.';else if(info.playing)$('embeddedHint').textContent='Đang phát ngay trên trang · Tự nhớ vị trí';else if(info.buffering)$('embeddedHint').textContent='Đang đệm từ '+(embedded.source?.provider==='youtube'?'YouTube':'Spotify')+'…';
 if(Number.isFinite(info.position)){$('embeddedProgress').textContent=time(info.position)+' / '+(info.duration?time(info.duration):'--:--');$('miniMeta').textContent=time(info.position)+' · '+(embedded.source?.provider==='youtube'?'YouTube':'Spotify');}if(typeof info.playing==='boolean'){$('miniPlay').setAttribute('aria-label',info.playing?'Tạm dừng':'Phát');$('miniPlay').querySelector('use').setAttribute('href',info.playing?'#i-pause':'#i-play');}
 },onProgress:(item,info,force=false)=>{const key=embedSource(item.url)?.key;if(!key)return;embedEntries[key]={...embedEntry(item),...info,listenedAt:Date.now()};saveEmbedded(force);},onEnded:item=>{
 const key=embedSource(item.url)?.key;embedEntries[key]={position:embedded.duration,duration:embedded.duration,completed:true,listenedAt:Date.now()};saveEmbedded(true);renderResources();
 if(device.sleep?.end){device.sleep={end:false,until:0};saveDevice();updateSleep();$('embeddedHint').textContent='Đã hết bài. Chúc bạn ngủ ngon.';}else if(state.autoNext)stepEmbedded(1);
 }});
$('embedPrev').onclick=()=>stepEmbedded(-1);$('embedNext').onclick=()=>stepEmbedded(1);$('embedBack').onclick=()=>embedded.seek(embedded.position-15);$('embedForward').onclick=()=>embedded.seek(embedded.position+15);$('embedSleep').onclick=()=>openSettings('sleepSection');
$('embedRetry').onclick=()=>{const item=embedded.item;if(item)openEmbedded(item);};$('closeEmbed').onclick=()=>{closeEmbedded();renderResources();};




businessUI=setupBusinessLibrary({
 getNativeBooks:()=>[builtin,curated,...library.items].filter(Boolean),
 getActive:()=>({id:entryChosen||hasListeningHistory(state.entries)?story.id:'',playing:embedActive?embedded.playing:transport.wanted&&!transport.waitingForGesture&&!transport.retryOnPlay,position:currentPosition()}),
 getSavedMedia:()=>[...rawCacheItems.values()],onOpenPlayer:showListenDialog,onToast:toast,onIntent:()=>amplify(),onAnalytics:(type,data)=>stats.track(type,data),
 onListen:(work,edition,{autoplay=true,number,position,resource,toggle=false,restart=false}={})=>{
  if(toggle){togglePlay();return;}
  const book=work.native||businessStory(work,edition);if(!work.native)businessOpened.set(book.id,book);
  if(story.id!==book.id)switchStory(book,{reveal:false});else{entryChosen=true;try{readerLocalWrite(ENTRY_CHOICE_KEY,'1');}catch{}updateDock();}
  $('listenBookAbout').innerHTML=bookAboutHTML(work,edition);
  if(number)select(number,false);
  if(restart){const first=episodes.find(e=>e.id);if(first){select(first.number,false);state.entries[first.number]={...state.entries[first.number],position:0,completed:false,listenedAt:Date.now()};transport.seek(0);persist();updateTimes();}}
  if(Number.isFinite(position)&&position>=0){if(resource){const key=embedSource(resource.url)?.key;if(key)embedEntries[key]={...embedEntry(resource),position,completed:false,listenedAt:Date.now()};}else{transport.seek(position);saveProgress(true,currentPosition());updateTimes();}}
  if(resource){openEmbedded(resource,autoplay);showListenDialog();}else if(autoplay){play();showListenDialog();}
 }});
$('backBusinessShelf').onclick=()=>entryUI.open('books');
$('businessCurrentVoice').onchange=()=>{if(businessCurrentWork){const edition=businessCurrentWork.editions.find(e=>e.id===$('businessCurrentVoice').value);if(edition)businessUI.listen(businessCurrentWork,edition,true);}};
personalTools=setupPersonalTools({getBooks:()=>businessUI?.catalog?.books||[],getAliases:()=>businessUI?.catalog?.aliases||{},
 getCurrent:()=>{if(starting||!selected||document.body.dataset.playerReady!=='true')return null;return{story:story.id,work:story.workId||story.id,edition:story.editionId||story.id,number:selected.number,position:embedActive?embedded.position:currentPosition(),resourceKey:embedActive?embedSource(embedded.item?.url)?.key||'':'',title:story.title,reader:story.version||'Chưa rõ giọng đọc',label:embedActive?embedded.item?.title||'Bài nói':selected.label||'Tập '+num(selected.number)};},
 getDownloads:()=>({ready:cacheReady,items:[...rawCacheItems.values()],jobs:[...downloadJobs.values()],currentKey:mediaKey(),playing:transport.wanted}),
 onListen:(work,edition,options)=>{if(options.detail){businessUI.openBook(work.id);return;}const resource=options.resourceKey?work.native?.resources?.find(r=>embedSource(r.url)?.key===options.resourceKey):null;if(options.resourceKey&&!resource){toast('Bài nói này không còn trong kho. Dấu trang vẫn được giữ.');return;}businessUI.listen(work,edition,true,{...options,resource});},
 onCacheAction:(action,key,context={book:'',edition:'',episode:0})=>{if(!worker||!cacheReady){toast('Bộ nhớ nghe chưa sẵn sàng.');return;}stats.track('download',{...context,detail:action==='download'?'queue':action==='pause'?'cancel':action});if(action==='download'){cancelAuto();worker.postMessage({type:'download',number:key});}else{if(nextWarmup?.number===key)cancelNextWarmup();worker.postMessage({type:action==='pause'?'pause-download':action==='cancel'?'cancel-download':'remove',number:key});}},onToast:toast,onAnalytics:(type,data)=>stats.track(type,data)
});
$('restoreSound').onclick=()=>{stats.track('restore_sound');amplify();play();};
$('shareListeningBook').onclick=()=>businessUI?.shareBook(story.workId||story.id,story.editionId);
$('themeToggle').onclick=()=>{device.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';saveDevice();applyTheme();};
$('miniClose').onclick=stopPlaybackSession;
$('miniNext').onclick=()=>embedActive?stepEmbedded(1):select(nextEpisode(episodes,selected?.number,1)?.number,true);
$('miniForward').onclick=()=>embedActive?embedded.seek(embedded.position+15):seekTo(currentPosition()+15);
$('miniSpeed').onclick=()=>openSettings('speedSection');$('miniSleep').onclick=()=>openSettings('sleepSection');
setInterval(()=>{if(device.sleep?.until||device.sleep?.end)checkSleep();},1000);
// A downward gesture on the header or a sheet already scrolled to the top minimizes it.
let sheetTouch;
$('listenDialog').addEventListener('touchstart',event=>{if(event.touches.length!==1)return;const target=event.target;if(target.closest('button,input,select,a'))return;const t=event.touches[0],scroll=$('listenDialog').querySelector('.listen-scroll');sheetTouch={x:t.clientX,y:t.clientY,eligible:!!target.closest('.dialog-header,.sheet-grip')||scroll.scrollTop<=0};},{passive:true});
$('listenDialog').addEventListener('touchend',event=>{const start=sheetTouch;sheetTouch=null;if(!start?.eligible)return;const t=event.changedTouches[0],dy=t.clientY-start.y;if(dy>65&&dy>Math.abs(t.clientX-start.x)*1.4)closeListenDialog();},{passive:true});
$('listenDialog').addEventListener('touchcancel',()=>{sheetTouch=null;},{passive:true});


applyTheme();updateSettings();
entryUI=setupEntryScreen({onBooks:options=>businessUI.open(options),onType:type=>businessUI.setType(type),onShowPlayer:showListenDialog,
 onBrowse:closeListenDialog
});
try{
 const [response,talkResponse]=await Promise.all([fetch('/episodes.json'),fetch('/le-tham-duong.json').catch(()=>null),businessUI.load()]);if(!response.ok)throw Error();const available=await response.json();
 builtin={...story,sourceUrl:'https://www.truyenaudiolhc.com/2025/09/free-truyen-audio-chien-quoc-tung-hoanh.html',episodes:Array.from({length:328},(_,i)=>available.find(e=>e.number===i+1)||{number:i+1,id:null})};
 try{if(talkResponse?.ok)curated=prepareCollection(await talkResponse.json());}catch{}


 const requested=new URL(location.href).searchParams.get('kho');
 // Restore privately saved progress in the background, never autoplay on arrival.
 switchStory(allBooks().find(b=>b.id===library.active)||builtin,{remember:false});

 if(story.collection&&!story.business&&lastEmbed){const item=story.resources.find(x=>embedSource(x.url)?.key===lastEmbed);if(item)openEmbedded(item,false);}
 starting=false;updateDock();
 void setupCache();
 await businessUI.open({restore:library.active.startsWith('business-'),activeId:library.active,scroll:true});personalTools?.refresh();
 document.title='Sâu Sách · Sách nói & truyện';
 await businessUI.openURL(new URL(location.href));
}catch{starting=false;entryUI.open('books',{scroll:false});}


function renderResources(){if(!story.collection)return;const q=$('search').value.trim(),type=$('resourceType').value;
 const items=story.resources.filter(item=>{const entry=embedEntry(item);return(type==='all'||item.type===type)&&matchesCatalog(item,q)&&(filter==='all'||filter==='history'&&entry.listenedAt&&!entry.completed||filter==='completed'&&entry.completed);});
 if(filter==='history')items.sort((a,b)=>embedEntry(b).listenedAt-embedEntry(a).listenedAt);
 $('resourceCount').textContent=items.length;const target=$('catalogResourceList');target.replaceChildren();
 for(const item of items.slice(0,resourceLimit)){const entry=embedEntry(item),current=embedActive&&embedded.item?.url===item.url,b=document.createElement('button');b.className='resource-row'+(current?' current':'');b.setAttribute('aria-label','Phát tại đây: '+item.title);if(current)b.setAttribute('aria-current','true');
 const info=document.createElement('span'),title=document.createElement('strong'),meta=document.createElement('small'),action=document.createElement('span');title.textContent=item.title;
 meta.textContent=item.sourceTitle+(item.official?' · Chính thức':'')+(entry.completed?' · ✓ Đã xong':entry.position?' · Nghe tiếp '+time(entry.position):item.duration?' · '+item.duration:'');action.className='resource-action';action.textContent=current?'▶ Đang chọn':'▶ Phát tại đây';info.append(title,meta);b.append(info,action);b.onclick=()=>openEmbedded(item);target.append(b);}
 if(!items.length){const empty=document.createElement('p');empty.className='quiet-note';empty.textContent=filter==='saved'?'Bản nhúng cần kết nối mạng. Bài audio đã lưu nằm ở danh sách phía trên.':'Chưa có bài khớp bộ lọc.';target.append(empty);}$('resourceMore').hidden=items.length<=resourceLimit;
 const directory=$('catalogDirectory');if(!directory.childElementCount||directory.dataset.book!==story.id){directory.replaceChildren();directory.dataset.book=story.id;for(const source of story.sourceDirectory){const a=document.createElement('a');a.className='directory-link';a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';const title=document.createElement('strong'),note=document.createElement('small');title.textContent=source.title+' ↗';note.textContent=source.note;a.append(title,note);directory.append(a);}}
}
function embedEntry(item){return progressEntry(embedEntries[embedSource(item.url)?.key]);}
function saveEmbedded(force=false){if(!force&&Date.now()-embedSavedAt<4000)return;embedSavedAt=Date.now();updateCounts();try{readerLocalWrite(EMBED_PROGRESS_KEY,JSON.stringify({entries:embedEntries,last:lastEmbed}));}catch{}}
function embeddedMode(active){embedActive=active;updateBufferTimeline(0,0);document.body.dataset.embedded=String(active);$('embeddedPlayer').hidden=!active;$('screen-player').hidden=false;$('playerExpanded').hidden=active;$('nativeListeningInfo').hidden=active;updateDock();for(const id of ['speedSection','gainSection','connectionSection'])$(id).hidden=active;}
function closeEmbedded(clearLast=true){if(!embedActive)return;stats.endExternal();embedded.close();embeddedMode(false);$('listenControls').append($('settingsDialog'));if(clearLast){lastEmbed='';saveEmbedded(true);}}
function openEmbedded(item,autoplay=true){
 if(document.body.inert)return;
 if(autoplay)stats.track('embedded_open',{episode:0,detail:'embedded'});
 const source=embedSource(item.url,location.origin);if(!source){toast('Liên kết này chưa hỗ trợ nghe nhúng.');return;}
 transport.pause();saveProgress(true);cancelAuto();status();embeddedMode(true);
 const entry=embedEntry(item);if(entry.completed)embedEntries[source.key]={...entry,position:0,completed:false};$('embeddedTitle').textContent=item.title;$('embeddedSource').textContent=item.sourceTitle;$('embeddedHint').textContent='Đang tải trình phát…';$('embeddedProgress').textContent=entry.position&&!entry.completed?'Nghe tiếp từ '+time(entry.position):'Vị trí nghe được nhớ trên thiết bị này.';
 $('embedHost').dataset.provider=source.provider;lastEmbed=source.key;saveEmbedded(true);
 const index=story.resources.indexOf(item);$('embedPrev').disabled=index<=0;$('embedNext').disabled=index>=story.resources.length-1;
 if(autoplay){setPlayerDismissed(false);mediaKeeper.begin();}embedded.open(item,{position:entry.completed?0:entry.position,autoplay});updateMedia();updateDock();renderResources();
 if(autoplay)showListenDialog();if(autoplay)$('embeddedPlayer').scrollIntoView({behavior:'smooth',block:'start'});
}
function stepEmbedded(direction){const index=story.resources.indexOf(embedded.item),item=story.resources[index+direction];if(index>=0&&item)openEmbedded(item);}
$('resourceMore').onclick=()=>{resourceLimit+=24;renderResources();};$('resourceType').onchange=()=>{resourceLimit=12;renderResources();};$('jumpResources').onclick=()=>$('catalogSources').scrollIntoView({behavior:'smooth',block:'start'});

if(typeof ResizeObserver!=='undefined')new ResizeObserver(entries=>{for(const entry of entries)document.documentElement.style.setProperty('--player-space','calc('+ (Math.ceil(entry.target.getBoundingClientRect().height)+16)+'px + env(safe-area-inset-bottom,0px))');}).observe($('screen-player'));
if(typeof ResizeObserver!=='undefined')new ResizeObserver(entries=>{document.documentElement.style.setProperty('--catalog-header-height',Math.ceil(entries[0].target.getBoundingClientRect().height)+'px');}).observe(document.querySelector('.app-header'));

document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();closeListenDialog();$('businessQuery').focus();return;}if(event.code==='Space'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.target.closest('input,select,textarea,button,a,summary,[contenteditable=true]')&&document.body.dataset.playerReady==='true'){event.preventDefault();togglePlay();}});





audio.addEventListener('error',()=>{
 const external=$('driveLink');
 external.hidden=!selected||!external.getAttribute('href')||external.origin===location.origin;
 if(!external.hidden)external.textContent='Không phát được tại đây? Mở nguồn gốc ↗';
});
audio.addEventListener('playing',()=>{$('driveLink').hidden=true;});

// Some browsers can open a shared Drive file only in Google's own player.
// Keep this isolated from the main transport. Cross-origin frames expose no time events.
import {directSource as directPagesSource} from './pages-audio.js';
const drivePanel=document.createElement('dialog');
drivePanel.id='drivePanel';
drivePanel.setAttribute('aria-labelledby','drivePanelHeading');
drivePanel.innerHTML=`
<style>
#drivePanel{background:var(--paper);color:var(--ink);padding:16px;border:1px solid #9995;border-radius:22px;width:min(96vw,520px);max-height:93dvh;overflow:auto;box-sizing:border-box;box-shadow:0 16px 65px #0004;margin:auto}
#drivePanel::backdrop{background:#161713a6}
#drivePanel header,#drivePanel footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
#drivePanel h2{font-size:17px;line-height:1.4;margin:0}
#drivePanel footer{margin-top:10px;font-size:14px}
#drivePanel button,#openDrivePreview{padding:9px 13px;line-height:1.3;font:inherit;border-radius:16px;background:var(--ink);color:var(--paper);border:none;cursor:pointer}
#drivePanel button:disabled{opacity:.4;cursor:default}
#drivePanel a{display:block;text-align:center;color:var(--ink);margin-top:12px;font-size:13px}
#drivePanel p{font-size:13px;line-height:1.55;margin:10px 0}
#drivePanel .driveInfo{color:var(--muted);font-size:12px}
#drivePanel iframe{display:block;width:100%;height:clamp(150px,36dvh,290px);border:0;background:#222;border-radius:14px}
#openDrivePreview:not([hidden]){display:block;margin:7px auto;font-size:13px}
</style>
<header><h2 id="drivePanelHeading"></h2><button type="button" id="driveClose" aria-label="Đóng trình phát Drive">✕</button></header>
<p>Chạm nút phát trong khung Google Drive để nghe tập này.</p>
<div id="driveFrameHost"></div>
<footer><button type="button" id="drivePrev">Tập trước</button><strong id="driveChapter"></strong><button type="button" id="driveNext">Tập sau</button></footer>
<a id="driveExternal" target="_blank" rel="noopener noreferrer">Mở trong Google Drive ↗</a>
<p class="driveInfo">Trong khung này, bạn cần tự chuyển tập. Sâu Sách không thể hẹn giờ hoặc ghi nhớ số phút đã nghe trên Drive.</p>`;
document.body.append(drivePanel);
const openDrive=document.createElement('button');
openDrive.id='openDrivePreview';openDrive.type='button';openDrive.hidden=true;
openDrive.textContent='Nghe bằng trình phát Google Drive';
$('status').after(openDrive);
function driveFileId(ep){
 if(!ep?.id)return '';
 const key=mediaKey(ep);
 if(!key)return '';
 try{
  const target=new URL(directPagesSource('/audio/'+key),location.origin);
  const id=target.searchParams.get('id');
  return target.hostname==='drive.usercontent.google.com'&&/^[\w-]{10,150}$/.test(id||'')?id:'';
 }catch{return '';}
}
function endDrivePreview(){
 $('driveFrameHost').replaceChildren();
 if(drivePanel.open)drivePanel.close();
}
function openDriveEpisode(ep){
 const id=driveFileId(ep);
 if(!id||embedActive||navigator.onLine===false)return;
 const url='https://drive.google.com/file/d/'+id;
 pause();mediaKeeper.release();
 if(ep!==selected)select(ep.number,false);
 if(selected!==ep)return;
 status('Tập này có thể nghe bằng trình phát Google Drive.');
 openDrive.hidden=false;
 $('drivePanelHeading').textContent=story.title;
 $('driveChapter').textContent='Tập '+ep.number;
 $('driveExternal').href=url+'/view';
 for(const [button,step]of [[$('drivePrev'),-1],[$('driveNext'),1]]){
  const next=nextEpisode(episodes,ep.number,step);
  button.disabled=!next;
  button.onclick=()=>{
   if(!next)return;
   if(driveFileId(next))openDriveEpisode(next);
   else{endDrivePreview();select(next.number,true);}
  };
 }
 const frame=document.createElement('iframe');
 frame.title='Google Drive · '+story.title+' · Tập '+ep.number;
 frame.referrerPolicy='no-referrer';
 frame.src=url+'/preview';
 $('driveFrameHost').replaceChildren(frame);
 if(!drivePanel.open)drivePanel.showModal();
}
openDrive.onclick=()=>openDriveEpisode(selected);
$('driveClose').onclick=endDrivePreview;
drivePanel.addEventListener('close',()=>{if(!drivePanel.open)$('driveFrameHost').replaceChildren();});
$('listenDialog').addEventListener('close',endDrivePreview);
audio.addEventListener('playing',()=>{openDrive.hidden=true;endDrivePreview();});
audio.addEventListener('error',()=>{
 if(!selected||embedActive||!audio.error||navigator.onLine===false||!driveFileId(selected)||!audio.src.startsWith('https://drive.')||transport.hasLocalCopy())return;
 openDrive.hidden=false;
 if(!transport.wanted||transport.startedPlayback||drivePanel.open)return;
 if($('listenDialog').open&&!document.hidden)openDriveEpisode(selected);
 else{pause();status('Mở trình phát để nghe tập này trên Google Drive.');}
});
