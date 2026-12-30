// Shared by the visible book information, the server response and structured data.
export const seoEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const bookPath=id=>'/sach/'+encodeURIComponent(id);
export function bookListeningSummary(work){
 const editions=work.editions||[],author=work.author?' của '+work.author:'';
 const versions=editions.map(e=>{const count=e.chapterCount??e.chapters?.length,reader=e.reader&&e.reader!=='Chưa rõ giọng đọc'?e.reader:'Bản đọc';return reader+(Number.isSafeInteger(count)&&count>0?' ('+count+' phần)':'');});
 return 'Nghe '+work.title+author+'.'+(versions.length?' '+versions.length+' bản trong kho: '+versions.join('; ')+'.':'');
}
export function bookDescription(work){
 const text=work.about?.intro||work.reason||bookListeningSummary(work);
 if(text.length<=320)return text;
 const end=text.lastIndexOf(' ',317);return text.slice(0,end>100?end:317)+'…';
}
export const bookIdFromURL=value=>{const url=new URL(value,typeof location==='undefined'?'https://a12tuyen-source.github.io':location.origin);const match=url.pathname.match(/^\/sach\/([a-z0-9_-]+)\/?$/i);return match?match[1]:url.searchParams.get('sach')||'';};
export function bookAboutHTML(work,edition=work.editions?.[0],{open=false}={}){
 const a=work.about||{},parts=[];
 parts.push('<p>'+seoEscape(a.intro||work.reason||bookListeningSummary(work))+'</p>');
 if(a.highlights?.length)parts.push('<h3>Điểm đáng nghe</h3><ul>'+a.highlights.map(x=>'<li>'+seoEscape(x)+'</li>').join('')+'</ul>');
 if(a.audience)parts.push('<h3>Phù hợp với ai?</h3><p>'+seoEscape(a.audience)+'</p>');
 if(a.spoiler)parts.push('<details class="book-spoiler"><summary>Tóm tắt chi tiết — có tiết lộ nội dung</summary><p>'+seoEscape(a.spoiler)+'</p></details>');
 const count=edition?.chapterCount??edition?.chapters?.length,meta=[];
 if(work.author)meta.push('<dt>Tác giả</dt><dd>'+seoEscape(work.author)+'</dd>');
 if(work.topics?.length)meta.push('<dt>Chủ đề</dt><dd>'+seoEscape(work.topics.join(' · '))+'</dd>');
 if(edition?.reader&&edition.reader!=='Chưa rõ giọng đọc')meta.push('<dt>Người đọc</dt><dd>'+seoEscape(edition.reader)+'</dd>');
 if(count)meta.push('<dt>Bản đang chọn</dt><dd>'+count+' phần trong danh sách nguồn</dd>');
 if(edition?.duration>0&&edition.chapters?.length&&edition.chapters.every(c=>c.duration>0))meta.push('<dt>Thời lượng</dt><dd>'+Math.ceil(edition.duration/60)+' phút</dd>');
 parts.push('<dl class="book-facts">'+meta.join('')+'</dl>');
 if(edition?.contentNote)parts.push('<p class="quiet-note">'+seoEscape(edition.contentNote)+'</p>');
 if(a.checkedAt)parts.push('<p class="quiet-note">Thông tin tác phẩm đối chiếu '+seoEscape(a.checkedAt)+'. Nhận định về đối tượng nghe do Sâu Sách biên soạn.</p>');
 return '<details class="book-about"'+(open?' open':'')+'><summary>Về cuốn sách</summary><div class="book-about-body">'+parts.join('')+'</div></details>';
}
