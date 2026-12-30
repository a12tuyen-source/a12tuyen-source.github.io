// Only official, public player URLs are embedded. Media stays with its publisher.
export const EMBED_PROGRESS_KEY='cq-embed-progress-v1';
export function embedSource(value,origin='https://localhost',position=0){
 let url;try{url=new URL(value);}catch{return null;}
 if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
 let id,provider;
 if(['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname)&&url.pathname==='/watch'){id=url.searchParams.get('v');provider='youtube';}
 else if(url.hostname==='youtu.be'){id=url.pathname.slice(1);provider='youtube';}
 else if(url.hostname==='open.spotify.com'){id=url.pathname.match(/^\/(?:intl-[a-z]+\/)?episode\/([A-Za-z0-9]{22})\/?$/)?.[1];provider='spotify';}
 if(provider==='youtube'&&!/^[\w-]{11}$/.test(id||''))return null;
 if(!id||!provider)return null;
 const key=provider+':'+id,start=Math.max(0,Math.floor(Number(position)||0));
 if(provider==='spotify')return{provider,id,key,uri:'spotify:episode:'+id,src:'https://open.spotify.com/embed/episode/'+id+'?utm_source=generator',height:232};
 const src=new URL('https://www.youtube.com/embed/'+id);
 Object.entries({enablejsapi:1,playsinline:1,rel:0,origin,start}).forEach(([k,v])=>src.searchParams.set(k,String(v)));
 return{provider,id,key,src:src.href,height:200};
}
export function progressEntry(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const number=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0,duration=number(raw.duration);
 return{position:Math.min(number(raw.position),duration||Infinity),duration,completed:raw.completed===true,listenedAt:number(raw.listenedAt)};
}
const apiPromises=new Map();
function providerApi(provider){
 if(provider==='youtube'&&window.YT?.Player)return Promise.resolve(window.YT);
 if(apiPromises.has(provider))return apiPromises.get(provider);
 const promise=new Promise((resolve,reject)=>{
  const youtube=provider==='youtube',name=youtube?'onYouTubeIframeAPIReady':'onSpotifyIframeApiReady',old=window[name];
  const script=document.createElement('script');let settled=false;
  const timer=setTimeout(()=>finish(new Error('API timeout')),20000);
  function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value);}
  window[name]=api=>{try{old?.(api);}catch{}finish(null,youtube?window.YT:api);};
  script.src=youtube?'https://www.youtube.com/iframe_api':'https://open.spotify.com/embed/iframe-api/v1';script.async=true;
  script.onerror=()=>finish(new Error('API unavailable'));document.head.append(script);
 });
 apiPromises.set(provider,promise);promise.catch(()=>apiPromises.delete(provider));return promise;
}
function frame(host,source,title){
 const iframe=document.createElement('iframe');iframe.src=source.src;iframe.title=title;
 iframe.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';iframe.allowFullscreen=true;
 iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.width='100%';iframe.height=String(source.height);
 host.replaceChildren(iframe);return iframe;
}
async function youtubePlayer({host,source,title,position,wantsPlayback,active,emit,ended,adopt}){
 const iframe=frame(host,source,title),YT=await providerApi('youtube');if(!active())return;
 const player=new YT.Player(iframe,{events:{
  onReady:e=>{if(!active()){e.target.destroy();return;}emit({ready:true,message:position?'Đã khôi phục vị trí nghe. Chạm ▶ nếu chưa tự phát.':'Chạm ▶ trong khung để nghe tại đây.'});if(wantsPlayback())e.target.playVideo();},
  onStateChange:e=>{if(!active())return;const p=e.target.getCurrentTime(),d=e.target.getDuration();emit({position:p,duration:d,playing:e.data===1,buffering:e.data===3});if(e.data===0)ended();},
  onAutoplayBlocked:()=>active()&&emit({message:'Chạm ▶ trong khung để bắt đầu nghe.'}),
  onError:e=>active()&&emit({error:true,message:[101,150].includes(e.data)?'Chủ video không cho phát nhúng. Hãy chọn bài khác trong kho.':e.data===100?'Video này đã bị gỡ hoặc chuyển riêng tư.':'YouTube chưa phát được trên thiết bị này (mã '+e.data+'). Hãy thử lại hoặc chọn bài khác.'})
 }});
 const timer=setInterval(()=>{if(active()&&player.getPlayerState?.()===1)emit({position:player.getCurrentTime(),duration:player.getDuration(),playing:true});},2000);
 adopt({play:()=>player.playVideo(),pause:()=>player.pauseVideo(),seek:p=>player.seekTo(p,true),destroy:()=>{clearInterval(timer);player.destroy();}});
}
async function spotifyPlayer({host,source,title,position,expectedDuration,wantsPlayback,active,emit,ended,adopt}){
 const iframe=document.createElement('iframe');iframe.src='/spotify-player.html#'+source.id;iframe.title=title;iframe.width='100%';iframe.height='232';iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';iframe.setAttribute('sandbox','allow-scripts allow-popups allow-presentation');
 let initialized=false,wasPlaying=false,finished=false,restored=false;
 const send=(command,value)=>iframe.contentWindow?.postMessage({channel:'cq-spotify',command,value},'*');
 const listener=event=>{
  if(event.source!==iframe.contentWindow||event.origin!=='null'||!active()||event.data?.channel!=='cq-spotify')return;
  const {type,data}=event.data;
  if(type==='ready'){initialized=true;emit({ready:true,controllable:true,message:'Chạm ▶ trong khung để nghe tại đây. Spotify có thể giới hạn bản nghe thử.'});if(wantsPlayback())send('play');}
  if(type==='error')emit({message:'Chạm ▶ trong khung để nghe. Điều khiển và nhớ vị trí tạm chưa kết nối được.'});
  if(type!=='update')return;if(data.playingURI&&data.playingURI!==source.uri)return;
  const duration=data.duration/1000,p=data.position/1000,limited=expectedDuration>60&&duration>0&&duration<expectedDuration*.8;
  if(!restored){restored=true;if(position>0&&(!limited||position<duration)){send('seek',Math.floor(position));return;}}
  const playing=!data.isPaused&&!data.isBuffering;wasPlaying||=playing;emit({position:p,duration,playing,limited,buffering:!!data.isBuffering});
  if(!limited&&wasPlaying&&!finished&&duration>0&&p>=duration-.25&&data.isPaused){finished=true;ended();}
 };
 window.addEventListener('message',listener);host.replaceChildren(iframe);
 adopt({play:()=>{if(initialized)send('play');},pause:()=>send('pause'),seek:p=>send('seek',Math.floor(p)),destroy:()=>{window.removeEventListener('message',listener);iframe.remove();}});
 emit({controllable:false});
}
export const providerFactories={youtube:youtubePlayer,spotify:spotifyPlayer};
// Generation guards make late SDK callbacks harmless after switching tracks.
export class EmbeddedPlayback{
 constructor({host,onState=()=>{},onProgress=()=>{},onEnded=()=>{},now=Date.now,factories=providerFactories,origin=globalThis.location?.origin||'https://localhost'}){Object.assign(this,{host,onState,onProgress,onEnded,now,factories,origin});this.generation=0;this.item=null;this.controller=null;this.position=0;this.duration=0;this.playing=false;}
 async open(item,{position=0,autoplay=true}={}){
  this.close();const source=embedSource(item.url,this.origin,position);if(!source){this.onState({error:true,message:'Chưa có trình phát nhúng cho liên kết này.'});return false;}
  this.item=item;this.source=source;this.position=position;this.wanted=autoplay;const generation=this.generation,active=()=>generation===this.generation;
  const emit=info=>{
   if(!active())return;
   if(info.playing===true&&!this.wanted){try{this.controller?.pause();}catch{}info={...info,playing:false,buffering:false};}
   if(typeof info.controllable==='boolean')this.controllable=info.controllable;
   if(Number.isFinite(info.duration))this.duration=info.duration;
   if(typeof info.playing==='boolean')this.playing=info.playing;
   if(Number.isFinite(info.position)){
    const pending=this.pendingSeek;
    if(pending&&Math.abs(info.position-pending.position)>3&&this.now()<pending.until){
     info={...info,position:this.position};
    }else{
     this.pendingSeek=null;
     this.position=info.position;
     if(this.position>0||pending)this.onProgress(item,{position:this.position,duration:this.duration});
    }
   }
   this.onState(info);
  };
  this.onState({loading:true,controllable:false,message:'Đang tải trình phát…'});
  try{await this.factories[source.provider]({host:this.host,source,title:item.title,position,expectedDuration:item.durationSeconds||0,wantsPlayback:()=>this.wanted,active,emit,ended:()=>{if(active()&&this.wanted&&!this.pendingSeek){this.wanted=false;this.playing=false;this.onEnded(item);}},adopt:controller=>{if(active()){this.controller=controller;if(!this.wanted)try{controller.pause();}catch{}emit({controllable:true});}else controller.destroy();}});}
  catch{if(active())this.onState({message:'Chạm ▶ trong khung để nghe. Điều khiển và nhớ vị trí tạm chưa kết nối được.'});}
  return active();
 }
 play(){this.wanted=true;try{this.controller?.play();}catch{}}
 pause(){this.wanted=false;try{if(this.controller)this.controller.pause();else{this.host.replaceChildren();this.onState({message:'Đã dừng. Bấm Thử lại để mở trình phát.'});}}catch{}this.playing=false;}
 seek(position){
  if(!this.item||!this.controllable||!this.controller?.seek||!Number.isFinite(position)||this.duration<=0)return false;
  const target=Math.max(0,Math.min(position,this.duration));
  try{this.controller.seek(target);}catch{return false;}
  this.position=target;
  this.pendingSeek={position:target,until:this.now()+8000};
  this.onProgress(this.item,{position:target,duration:this.duration},true);
  this.onState({position:target,duration:this.duration});
  return true;
 }
 close(){if(this.item&&this.position>0)this.onProgress(this.item,{position:this.position,duration:this.duration});this.generation++;this.wanted=false;try{this.controller?.destroy();}catch{}this.controller=null;this.item=null;this.position=0;this.duration=0;this.playing=false;this.controllable=false;this.pendingSeek=null;this.host.replaceChildren();}
}
