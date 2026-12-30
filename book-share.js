import {bookPath,bookListeningSummary} from './book-about.js';

export function bookShareData(work,edition){
 const url=new URL(bookPath(work.id),'https://a12tuyen-source.github.io');
 if(edition?.id)url.searchParams.set('ban',edition.id);
 const title=work.title+(work.author?' — '+work.author:'');
 const intro=work.about?.intro||work.reason||bookListeningSummary(work);
 return {title,intro,url:url.href,text:title+'\n\n'+intro+'\n\nNghe tại Sâu Sách.'};
}

let initialized=false,current;
export function openBookShare(work,edition){openShareData({...bookShareData(work,edition),name:work.title,author:work.author||''});}
export function openShareData(data){
 const $=id=>document.getElementById(id),dialog=$('bookShareDialog');
 if(!initialized){
  initialized=true;
  $('closeBookShare').onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
  const copy=async withIntro=>{
   const data=current,text=withIntro?data.text+'\n'+data.url:data.url;
   try{await navigator.clipboard.writeText(text);if(current===data)$('bookShareStatus').textContent=withIntro?'Đã sao chép liên kết kèm lời giới thiệu.':data.kind==='bookmark'?'Đã sao chép liên kết dấu trang.':'Đã sao chép liên kết sách.';}
   catch{if(current!==data)return;$('bookShareFallback').hidden=false;const input=$('bookShareURL');input.value=text;input.focus();input.select();$('bookShareStatus').textContent='Nhấn giữ hoặc dùng Ctrl/Cmd + C để sao chép.';}
  };
  $('copyBookLink').onclick=()=>copy(false);
  $('copyBookIntro').onclick=()=>copy(true);
  $('nativeBookShare').onclick=async()=>{const data=current;try{await navigator.share({title:data.title,text:data.text,url:data.url});}catch(error){if(error.name!=='AbortError'&&current===data)$('bookShareStatus').textContent='Chưa mở được ứng dụng. Bạn có thể sao chép liên kết bên trên.';}};
 }
 current=data;
 $('bookShareTitle').textContent=data.kind==='bookmark'?'Chia sẻ dấu trang':'Chia sẻ sách';
 $('copyBookIntro').textContent=data.kind==='bookmark'?'Sao chép kèm mô tả':'Sao chép kèm giới thiệu';
 $('bookShareURL').setAttribute('aria-label',data.kind==='bookmark'?'Liên kết dấu trang':'Liên kết sách');
 $('bookShareName').textContent=data.name||data.title;
 $('bookShareAuthor').textContent=data.author||'';
 $('bookShareIntro').textContent=current.intro;
 $('bookShareStatus').textContent='';$('bookShareFallback').hidden=true;
 $('nativeBookShare').hidden=typeof navigator.share!=='function';
 const platforms=$('bookSharePlatforms');platforms.replaceChildren();
 const message=current.text+'\n'+current.url;
 for(const [label,href]of [
  ['Facebook','https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(current.url)],
  ['Telegram','https://t.me/share/url?url='+encodeURIComponent(current.url)+'&text='+encodeURIComponent(current.text)],
  ['WhatsApp','https://wa.me/?text='+encodeURIComponent(message)],
  ['Email','mailto:?subject='+encodeURIComponent(current.title)+'&body='+encodeURIComponent(message)]
 ]){const link=document.createElement('a');link.textContent=label;link.href=href;link.target='_blank';link.rel='noopener noreferrer';platforms.append(link);}
 if(!dialog.open)dialog.showModal();
}
