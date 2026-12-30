// Spotify's SDK uses eval. Keep it in an opaque sandbox, away from app storage.
const id=location.hash.slice(1),host=document.getElementById('player'),parentOrigin=location.origin;
let controller,wanted=false;
const report=(type,data={})=>parent.postMessage({channel:'cq-spotify',type,data},parentOrigin);
if(/^[A-Za-z0-9]{22}$/.test(id)){
 const fallback=document.createElement('iframe');fallback.src='https://open.spotify.com/embed/episode/'+id+'?utm_source=generator';fallback.title='Podcast Spotify';fallback.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';host.append(fallback);
 const timer=setTimeout(()=>report('error'),20000);
 window.onSpotifyIframeApiReady=api=>{
  clearTimeout(timer);const slot=document.createElement('div');host.replaceChildren(slot);
  api.createController(slot,{uri:'spotify:episode:'+id,width:'100%',height:232},value=>{
   controller=value;controller.addListener('ready',()=>{report('ready');if(wanted)controller.resume();});
   controller.addListener('playback_update',event=>{
    const data=event.data||{};report('update',{playingURI:data.playingURI,isPaused:!!data.isPaused,isBuffering:!!data.isBuffering,duration:Number(data.duration)||0,position:Number(data.position)||0});
   });
  });
 };
 const script=document.createElement('script');script.src='https://open.spotify.com/embed/iframe-api/v1';script.onerror=()=>{clearTimeout(timer);report('error');};document.head.append(script);
 window.addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==parentOrigin||event.data?.channel!=='cq-spotify')return;
  const {command,value}=event.data;
  if(command==='play'){wanted=true;controller?.resume();}
  else if(command==='pause'){wanted=false;controller?.pause();}
  else if(command==='seek'&&Number.isFinite(value)&&value>=0)controller?.seek(Math.floor(value));
 });
}
