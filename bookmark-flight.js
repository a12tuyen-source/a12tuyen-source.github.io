let clearActive;
// A passive popover keeps the bookmark visible above the listening dialog without moving focus.
export function flyBookmark(source,target){
 try{
  if(!source||!target)return;const from=source.getBoundingClientRect(),to=target.getBoundingClientRect();if(!from.width||!from.height||!to.width||!to.height)return;
  clearActive?.();
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,layer=document.createElement('div');layer.className='bookmark-flight-layer'+(reduced?' reduced-motion':'');layer.setAttribute('aria-hidden','true');
  const start={x:from.left+from.width/2-16,y:from.top+from.height/2-16},end={x:to.left+to.width/2-16,y:to.top+to.height/2-16};
  for(const [name,value]of Object.entries({sx:start.x,sy:start.y,mx:(start.x+end.x)/2-35,my:Math.max(8,Math.min(start.y,end.y)-55),tx:end.x,ty:end.y}))layer.style.setProperty('--flight-'+name,value+'px');
  const icon=document.createElement('span');icon.className='flying-bookmark';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');svg.setAttribute('viewBox','0 0 24 24');use.setAttribute('href','#i-bookmark');svg.append(use);icon.append(svg);layer.append(icon);
  const modal=source.closest('dialog[open]');
  if(modal&&!modal.contains(target)){
   const destination=document.createElement('span');destination.className='bookmark-flight-destination';destination.textContent='Của bạn';for(const [key,value]of Object.entries({left:to.left,top:to.top,width:to.width,height:to.height}))destination.style[key]=value+'px';layer.append(destination);
  }
  if(typeof layer.showPopover==='function')layer.setAttribute('popover','manual');(modal||document.body).append(layer);
  try{layer.showPopover?.();}catch{layer.removeAttribute('popover');}
  let arrivalTimer,cleanupTimer;
  const cleanup=()=>{clearTimeout(arrivalTimer);clearTimeout(cleanupTimer);target.classList.remove('bookmark-received');try{layer.hidePopover?.();}catch{}layer.remove();if(clearActive===cleanup)clearActive=undefined;};
  clearActive=cleanup;arrivalTimer=setTimeout(()=>target.classList.add('bookmark-received'),reduced?0:850);cleanupTimer=setTimeout(cleanup,reduced?650:1500);
 }catch{clearActive?.();}
}
