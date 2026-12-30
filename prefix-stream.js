// Shared by the origin and the browser worker; never buffers a whole chapter.
export async function cachedAudio(request, cached, fetchRange, source = 'prefix') {
  const range=request.headers.get('Range'),total=Number(cached.headers.get('X-Audio-Total'));
  if(!Number.isSafeInteger(total)||total<=0)return null;
  const match=range?/^bytes=(\d+)-(\d*)$/.exec(range):null;
  if(range&&!match)return null;
  const start=match?Number(match[1]):0,end=match&&match[2]?Math.min(Number(match[2]),total-1):total-1;
  if(start>=total||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  const bytes=new Uint8Array(await cached.arrayBuffer());
  if(bytes.byteLength>1024*1024||!bytes.byteLength||start>=bytes.byteLength)return null;
  const firstEnd=Math.min(end+1,bytes.byteLength),head=bytes.slice(start,firstEnd);
  const headers=new Headers({'Content-Type':/^audio\/[a-z0-9.+-]+$/i.test(cached.headers.get('Content-Type')||'')?cached.headers.get('Content-Type'):'audio/mpeg','Cache-Control':'private, max-age=300','Accept-Ranges':'bytes','Content-Length':String(end-start+1),'X-Audio-Cache':source});
  if(range)headers.set('Content-Range','bytes '+start+'-'+end+'/'+total);
  if(end<bytes.byteLength)return new Response(head,{status:range?206:200,headers});
  let reader,remotePromise;const abort=new AbortController();
  const body=new ReadableStream({
    start(controller){controller.enqueue(head);remotePromise=fetchRange(firstEnd,end,abort.signal);remotePromise.catch(()=>{});},
    async pull(controller){try{if(!reader){const remote=await remotePromise;if(!remote.ok||remote.status!==206||remote.headers.get('Content-Range')!=='bytes '+firstEnd+'-'+end+'/'+total){await remote.body?.cancel();throw Error('Audio range changed');}reader=remote.body.getReader();}const chunk=await reader.read();if(chunk.done)controller.close();else controller.enqueue(chunk.value);}catch(error){controller.error(error);}},
    async cancel(){abort.abort();if(reader)await reader.cancel().catch(()=>{});else remotePromise.then(r=>r.body?.cancel()).catch(()=>{});}
  });
  return new Response(body,{status:range?206:200,headers});
}
