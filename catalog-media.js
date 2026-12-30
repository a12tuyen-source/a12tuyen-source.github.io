// Resolve legacy downloaded-file identities only when the device actually has saved audio.
export async function mediaDigest(key){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(key)));
 return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
}
export async function savedWorkIds(keys,index){
 const ids=new Set();
 for(const key of keys)for(const id of index[await mediaDigest(key)]||[])ids.add(id);
 return ids;
}
export function knownEditionDuration(chapters,entries={}){
 let seconds=0,known=0;
 for(const [i,chapter]of chapters.entries()){
  const duration=Number(chapter.duration||entries[chapter.number||i+1]?.duration);
  if(Number.isFinite(duration)&&duration>0){known++;seconds+=duration;}
 }
 return {seconds,known,total:chapters.length,complete:known>0&&known===chapters.length};
}
