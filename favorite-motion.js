// Measure the source before the shelf redraws; animation never changes saved data.
export function flyFavorite(origin,target){
 if(!origin||!target)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const destination=target.getBoundingClientRect();
 const pulse=()=>{if(target.isConnected&&target.animate&&!reduced)target.animate([{transform:'scale(1)'},{transform:'scale(1.14)',color:'#cf4f70'},{transform:'scale(1)'}],{duration:360,easing:'ease-out'});};
 if(reduced||!document.body.animate){pulse();return;}
 const heart=document.createElement('span');heart.className='favorite-flight';heart.setAttribute('aria-hidden','true');heart.setAttribute('popover','manual');
 heart.innerHTML='<svg viewBox="0 0 24 24"><use href="#i-heart"/></svg>';
 const x=origin.left+origin.width/2-14,y=origin.top+origin.height/2-14;
 heart.style.left=x+'px';heart.style.top=y+'px';document.body.append(heart);
 try{heart.showPopover();}catch{const modal=document.querySelector('dialog[open]');if(modal)modal.append(heart);}
 const dx=Math.max(14,Math.min(innerWidth-14,destination.left+destination.width/2))-14-x;
 const dy=Math.max(14,Math.min(innerHeight-14,destination.top+destination.height/2))-14-y;
 const animation=heart.animate([
  {transform:'translate(0,0) scale(.8)',opacity:1},
  {transform:`translate(${dx*.3}px,${Math.min(-60,dy*.5)}px) scale(1.4) rotate(-14deg)`,offset:.36,opacity:1},
  {transform:`translate(${dx}px,${dy}px) scale(.35)`,opacity:.2}
 ],{duration:720,easing:'cubic-bezier(.3,.05,.45,1)',fill:'forwards'});
 animation.finished.then(pulse,()=>{}).finally(()=>heart.remove());
}
