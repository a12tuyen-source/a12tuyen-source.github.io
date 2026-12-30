// A work-level snapshot of public reader feedback; never an audiobook or narrator rating.
export function validReception(value){
 if(!value||value.source!=='Goodreads'||!Number.isFinite(value.rating)||value.rating<1||value.rating>5||!Number.isSafeInteger(value.ratingCount)||value.ratingCount<1||!Number.isSafeInteger(value.reviewCount)||value.reviewCount<0||value.reviewCount>value.ratingCount||!/^\d{4}-\d{2}-\d{2}$/.test(value.checkedAt||''))return false;
 try{const u=new URL(value.url);return u.protocol==='https:'&&['goodreads.com','www.goodreads.com'].includes(u.hostname)&&/^\/(?:[a-z]{2}\/)?book\/show\/\d+/.test(u.pathname);}catch{return false;}
}
export function receptionScore(value){
 if(!validReception(value))return 0;
 const adjusted=(value.rating*value.ratingCount+3.5*1000)/(value.ratingCount+1000);
 const quality=(adjusted-1)/4,participation=Math.min(1,Math.log10(value.ratingCount+1)/6),written=Math.min(1,Math.log10(value.reviewCount+1)/4.5);
 return Math.round((70*quality+20*participation+10*written)*100)/100;
}
export function highlyRated(value){return validReception(value)&&value.rating>=4&&value.ratingCount>=1000&&value.reviewCount>=50;}
export function attachReception(work,evidence){
 const item=evidence?.works?.[work.id];
 return {...work,classic:!!item?.classic,classicRegion:item?.classic?.region||'',...(validReception(item?.reception)?{reception:{...item.reception,score:receptionScore(item.reception)}}:{})};
}
