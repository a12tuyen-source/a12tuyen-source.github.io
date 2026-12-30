import {playbackAudio} from './media-cache.js';
import {backgroundAudioMessage} from './background-audio.js';
import {cachedAudio} from './prefix-stream.js';
export const PREFIX_CACHE = 'chien-quoc-prefix-v1';
export async function browserAudio(request,cache,network=fetch){
  const url=new URL(request.url);
  if(request.method!=='GET'||!/^\/audio\/\d+$/.test(url.pathname)||url.searchParams.has('preload')||url.searchParams.has('retry'))return network(request);
  const key=url.origin+url.pathname;
  try{
    const prefix=await cache.match(key);
    if(prefix&&Date.now()-Number(prefix.headers.get('X-Audio-Saved'))<900000){
      const result=await cachedAudio(request,prefix,(start,end,signal)=>{const headers=new Headers(request.headers);headers.set('Range','bytes='+start+'-'+end);headers.delete('If-Range');return network(new Request(request,{headers,signal}));},'browser-prefix');
      if(result)return result;
    }
  }catch{}
  return network(request);
}
const SHELL='cq-shell-pages-156-2';
const FILES=["/","/index.html","/site.css","/manifest.webmanifest","/icon.svg","/native-book-about.json","/episodes.json","/le-tham-duong.json","/catalog-index.json","/book-covers.json","/spotify-player.html","/app.js","/audio-output.js","/background-audio.js","/book-about.js","/book-covers.js","/book-journey.js","/book-luck.js","/book-share.js","/book-wishes.js","/bookmark-flight.js","/bookmark-link.js","/business-model.js","/cache-worker.js","/catalog-directory.js","/catalog-library.js","/catalog-media.js","/catalog-model.js","/core.js","/curated-library.js","/download-queue.js","/embed-player.js","/entry-screen.js","/favorite-motion.js","/garden-art.js","/garden-hatching.js","/garden-model.js","/garden-notices.js","/garden-ui.js","/library-refresh.js","/literary-origin.js","/local-audio.js","/media-cache.js","/media-session.js","/mobile-policy.js","/pages-audio.js","/personal-tools-model.js","/personal-tools.js","/personal-topics.js","/playback-journal.js","/playback.js","/prefix-stream.js","/reader-sync-model.js","/reception-model.js","/smart-search.js","/spotify-bridge.js","/story-model.js","/brand/apple-touch-icon-glow.png","/brand/apple-touch-icon.png","/brand/favicon-32.png","/brand/favicon-glow-32.png","/brand/icon-192.png","/brand/icon-512.png","/brand/icon-glow-192.png","/brand/icon-glow-512.png","/brand/logo-glow.webp","/brand/logo.webp","/garden/creatures.webp","/garden/meadow.webp"];
if(typeof self!=='undefined'&&self.registration){
 self.addEventListener('message',backgroundAudioMessage);
 self.addEventListener('install',event=>event.waitUntil(caches.open(SHELL).then(cache=>cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
 self.addEventListener('activate',event=>event.waitUntil((async()=>{const old=(await caches.keys()).filter(name=>name.startsWith('cq-shell-')&&name!==SHELL);for(const name of old.slice(0,-1))await caches.delete(name);await self.clients.claim();})()));
 self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(url.origin!==self.location.origin||request.method!=='GET')return;
  if(url.pathname==='/'&&url.searchParams.has('kiemthu'))return;
  // Route-aware navigation must not reuse the generic offline homepage as book HTML.
  if(request.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html'||url.pathname.startsWith('/sach/')||url.pathname.startsWith('/chu-de/')||url.pathname.startsWith('/tac-gia/'))){event.respondWith(fetch(new Request(request,{cache:'no-store'})).catch(()=>caches.open(SHELL).then(cache=>cache.match('/')).then(hit=>hit||Response.error())));return;}
  if(/^\/audio\/(?:\d+|[du]_[\w-]+)$/.test(url.pathname)){
   if(['meta','part','preload'].some(k=>url.searchParams.has(k)))return;
   event.respondWith(playbackAudio(request).catch(()=>Response.error()));return;
  }
  if(/^\/covers\/[a-f0-9]{20}\.webp$/.test(url.pathname)){event.respondWith(caches.open('cq-covers-v1').then(async cache=>{const hit=await cache.match(request);if(hit)return hit;const response=await fetch(request);if(response.ok){await cache.put(request,response.clone());const keys=await cache.keys();for(const key of keys.slice(0,Math.max(0,keys.length-160)))await cache.delete(key);}return response;}));return;}
  if(FILES.includes(url.pathname)||/^\/assets\/[a-z-]+\.[a-f0-9]{12}\.(?:js|css|json)$/.test(url.pathname)||url.pathname==='/catalog-media-index.json'||/^\/catalog-books\/[a-z0-9_-]+\.json$/i.test(url.pathname))event.respondWith(caches.open(SHELL).then(async cache=>{
   // The installed shell is internally versioned; an update installs all files together.
   const hit=await cache.match(url.pathname);if(hit)return hit;
   const response=await fetch(request);if(response.ok)await cache.put(url.pathname,response.clone());return response;
  }));
 });
}
