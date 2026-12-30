import {readGarden,saveGarden,bookGrowth,goalGrowth,resetGardenCache,GARDEN_KEY} from './garden-model.js';
import {JOURNEY_GOALS,JOURNEY_PREFS_KEY,readJourneyPrefs} from './book-journey.js';
import {creatureArt} from './garden-art.js';
import {hatchPending,gardenStage,confirmHatch,HatchWatch} from './garden-hatching.js';
import {setupGardenNotices} from './garden-notices.js';
const $=id=>document.getElementById(id),el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text!==undefined)n.textContent=text;return n;};
const names={egg:'Trứng',caterpillar:'Sâu',cocoon:'Kén',butterfly:'Bướm'},order=['egg','caterpillar','cocoon','butterfly'];
const hash=s=>[...s].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
export function setupGarden({getBooks,onListen,onJourney}){
 let worksById=new Map(),entries=[],states=new Map(),page=0,picked='',signature='',headerSignature='',activeHatch='';
 const watch=new HatchWatch();readGarden();
 const notices=setupGardenNotices({onOpen:id=>{if($('listenDialog').open)$('listenDialog').close();openGarden();const entry=entries.find(e=>e.id===id);if(entry)showInfo(entry);}});
 function collect(){
  const data=readGarden(),books=getBooks();let journeyPrefs;try{journeyPrefs=readJourneyPrefs(JSON.parse(localStorage.getItem(JOURNEY_PREFS_KEY)||'{}'));}catch{journeyPrefs=readJourneyPrefs();}worksById=new Map(books.map(w=>[w.id,w]));states=new Map(books.map(w=>[w.id,bookGrowth(w,data)]));
  const result=books.filter(w=>states.get(w.id).stage).map(w=>({id:w.id,title:w.title,work:w,...states.get(w.id)}));
  for(const [i,g]of JOURNEY_GOALS.entries()){const state=goalGrowth(g,books,data,journeyPrefs);if(state.leaves>0)result.push({id:'journey:'+g.id,title:g.title,work:{journey:true},goal:g,goalIndex:i,percent:Math.min(100,Math.floor(state.leaves/12*100)),...state});}
  return result;
 }
 function decorate(){
  const data=readGarden();
  for(const node of document.querySelectorAll('[data-cover-work]')){
   const w=worksById.get(node.dataset.coverWork),s=states.get(node.dataset.coverWork);if(!w||!s)continue;
   const entry={id:w.id,...s},pending=hatchPending(entry,data),stage=gardenStage(entry,data),key=stage+':'+s.percent+':'+pending;
   if(node.dataset.growth===key)continue;node.dataset.growth=key;node.querySelector('.growth-badge')?.remove();if(!stage)continue;
   const badge=el('span','growth-badge');badge.title=(pending?'Kén chờ nở':names[stage])+' · '+s.percent+'%';badge.setAttribute('aria-label',badge.title);badge.append(creatureArt(stage,w,s.percent));node.append(badge);
  }
 }
 function header(){
  const data=readGarden(),count=stage=>entries.filter(e=>gardenStage(e,data)===stage).length,pending=entries.filter(e=>hatchPending(e,data)).length;
  const bookButterflies=entries.filter(e=>!e.goal&&gardenStage(e,data)==='butterfly').length,journeyButterflies=entries.filter(e=>e.goal&&gardenStage(e,data)==='butterfly').length;
  const counts=JSON.stringify([...order.map(count),bookButterflies,journeyButterflies,pending]);if(counts===headerSignature)return;headerSignature=counts;
  const strip=$('gardenStrip'),totals=el('span','garden-strip-counts');strip.hidden=false;strip.classList.toggle('has-hatch',pending>0);strip.replaceChildren(el('span','garden-strip-title','Vườn của bạn'));
  for(const [type,title,n]of [['cocoon','Kén',count('cocoon')],['book','Bướm sách',bookButterflies],['journey','Bướm hành trình',journeyButterflies]]){
   const part=el('span','collection-count');part.append(creatureArt(type==='cocoon'?'cocoon':'butterfly',{journey:type==='journey',subjects:['literature']},100),el('strong','',String(n)));part.title=title;part.setAttribute('aria-label',title+': '+n);totals.append(part);
  }
  strip.append(totals);if(pending)strip.append(el('small','garden-hatch-notice',pending+' kén chờ nở'));
  strip.setAttribute('aria-label','Mở vườn của bạn: '+count('egg')+' trứng, '+count('caterpillar')+' sâu, '+count('cocoon')+' kén, '+bookButterflies+' bướm sách, '+journeyButterflies+' bướm hành trình'+(pending?', '+pending+' kén chờ nở':''));
 }
 function dismissHatch(){watch.stop();activeHatch='';$('gardenHatch').hidden=true;if($('gardenDialog').open)renderScene();}
 function startHatch(entry){
  if(!hatchPending(entry,readGarden()))return;
  activeHatch=entry.id;$('gardenInfo').hidden=true;$('gardenHatch').hidden=false;$('hatchTitle').textContent=entry.title;$('leaveGardenHatch').textContent='Để sau';
  const visible=()=>activeHatch===entry.id&&$('gardenDialog').open&&!document.hidden;
  watch.start({onPhase:phase=>{
   if(!visible()){dismissHatch();return;}
   const butterfly=phase==='butterfly';if(butterfly){const data=readGarden();if(!confirmHatch(entry,data)){dismissHatch();return;}saveGarden(data);} $('gardenHatch').dataset.phase=phase;$('hatchArt').replaceChildren(creatureArt(butterfly?'butterfly':'cocoon',entry.work,entry.percent,entry.goalIndex));
   $('hatchCaption').textContent=butterfly?'Một chú bướm đã đến với vườn của bạn':phase==='opening'?'Chiếc kén đang mở…':'Một điều đẹp đẽ đang thức giấc…';
   if(butterfly){header();decorate();$('leaveGardenHatch').textContent='Về vườn';}
  },onComplete:()=>{if(visible())$('gardenHatch').dataset.phase='settled';else dismissHatch();}});
 }
 function showInfo(entry){
  picked=entry.id;const box=$('gardenInfo');box.hidden=false;box.replaceChildren();
  const data=readGarden(),pending=hatchPending(entry,data),stage=gardenStage(entry,data),close=el('button','garden-info-close','×');close.type='button';close.setAttribute('aria-label','Đóng thông tin');close.onclick=()=>{picked='';box.hidden=true;};
  box.append(close,el('small','garden-info-kind',pending?'Kén chờ nở':entry.goal?'Hành trình':names[stage]+' · Sách'),el('strong','',entry.title));
  if(pending){box.append(el('span','garden-info-progress','Kén đã sẵn sàng. Khoảnh khắc này sẽ chỉ diễn ra một lần.'));const open=el('button','garden-listen','Xem kén nở');open.type='button';open.onclick=()=>startHatch(entry);box.append(open);return;}
  if(entry.stage==='butterfly')return;
  box.append(el('span','garden-info-progress',entry.goal?entry.leaves+' lá · '+entry.done+'/3 chặng':entry.percent+'% · '+entry.done+'/'+entry.total+' tập · Tiến độ quy đổi theo tập'));
  const timeline=el('div','garden-timeline');for(const phase of order){const item=el('span','growth-step'+(phase===entry.stage?' active':''));item.title=names[phase];item.append(creatureArt(phase,entry.work,entry.percent,entry.goalIndex));timeline.append(item);}box.append(timeline);
  const play=el('button','garden-listen',entry.goal?'Tiếp tục hành trình':'▶ Nghe tiếp');play.type='button';play.onclick=()=>{closeGarden();entry.goal?onJourney(entry.goal.id):onListen(entry.work);};box.append(play);
 }
 function renderScene(){
  const data=readGarden(),scene=$('gardenCreatures'),all=[...entries].sort((a,b)=>Number(hatchPending(b,data))-Number(hatchPending(a,data))),size=18,max=Math.max(0,Math.ceil(all.length/size)-1);
  page=Math.min(page,max);scene.replaceChildren();$('gardenEmpty').hidden=all.length>0;$('gardenEmpty').textContent='Nghe hoàn thành một tập để đón quả trứng đầu tiên. Vườn sẽ lớn lên cùng bạn.';
  $('gardenPage').hidden=all.length<=size;$('gardenPageText').textContent=(page+1)+' / '+(max+1);$('gardenPrev').disabled=page===0;$('gardenNext').disabled=page===max;
  const count=stage=>entries.filter(e=>gardenStage(e,data)===stage).length,pending=entries.filter(e=>hatchPending(e,data)).length;
  $('gardenTotals').textContent=count('egg')+' trứng · '+count('caterpillar')+' sâu · '+count('cocoon')+' kén · '+count('butterfly')+' bướm';
  $('gardenAnnouncement').textContent=pending?'Bạn có '+pending+' kén chờ nở. Chạm vào kén để đón bướm.':'';
  const perches=[[14,27],[80,76],[15,65],[79,88],[18,47],[72,67],[27,82],[66,91],[12,81],[88,60],[24,37],[75,45],[36,74],[63,79],[35,58],[64,60],[38,87],[53,91]];let perch=0,seenChanged=false;
  for(const entry of all.slice(page*size,(page+1)*size)){
   const pending=hatchPending(entry,data),stage=gardenStage(entry,data),seed=hash(entry.id),node=el('button','garden-being '+stage+(entry.goal?' journey-being':'')+(pending?' hatch-pending':''));node.type='button';node.setAttribute('aria-label',(pending?'Kén chờ nở':names[stage])+': '+entry.title);node.dataset.being=entry.id;
   const flying=stage==='butterfly',[x,y]=flying?[entry.goal?52:18+seed%65,entry.goal?25:20+(seed>>>7)%53]:perches[perch++];node.style.left=x+'%';node.style.top=y+'%';node.style.setProperty('--fly-x',((seed%2?1:-1)*(10+seed%35))+'px');node.style.setProperty('--fly-y',(-15-(seed>>>4)%30)+'px');node.style.setProperty('--fly-duration',(18+seed%15)+'s');node.style.setProperty('--fly-delay',-(seed%15)+'s');
   if(!flying)node.append(el('span',stage==='cocoon'?'cocoon-branch':'being-leaf'));node.append(creatureArt(stage,entry.work,entry.percent,entry.goalIndex));if(pending)node.append(el('span','hatch-ready-dot'));
   node.onclick=()=>{for(const other of scene.children)other.classList.remove('selected');node.classList.add('selected');showInfo(entry);};
   const previous=data.seen[entry.id];if(!pending&&entry.stage!=='butterfly'&&order.indexOf(entry.stage)>order.indexOf(previous)){node.classList.add('just-evolved');data.seen[entry.id]=entry.stage;seenChanged=true;}
   scene.append(node);
  }
  if(seenChanged)saveGarden(data);
  if(picked&&!activeHatch){const item=entries.find(e=>e.id===picked);if(item)showInfo(item);else $('gardenInfo').hidden=true;}
 }
 function refresh(){entries=collect();header();decorate();notices.refresh(entries);const next=JSON.stringify(entries.map(e=>[e.id,e.stage,e.percent,e.leaves,hatchPending(e,readGarden())]));if($('gardenDialog').open&&next!==signature)renderScene();signature=next;}
 function openGarden(){refresh();picked='';$('gardenInfo').hidden=true;$('gardenDialog').showModal();renderScene();}
 function closeGarden(){watch.stop();activeHatch='';$('gardenHatch').hidden=true;$('gardenDialog').close();}
 $('gardenStrip').onclick=openGarden;$('closeGarden').onclick=closeGarden;$('leaveGardenHatch').onclick=dismissHatch;
 $('gardenDialog').addEventListener('close',()=>{watch.stop();activeHatch='';$('gardenHatch').hidden=true;$('businessQuery').focus({preventScroll:true});});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeHatch)dismissHatch();});
 $('gardenPrev').onclick=()=>{page--;renderScene();};$('gardenNext').onclick=()=>{page++;renderScene();};
 window.addEventListener('storage',e=>{if(e.key===GARDEN_KEY){resetGardenCache();refresh();}});
 return{refresh,open:openGarden,completeBook:work=>notices.complete(work)};
}
