export const MiB=1024*1024;
export function devicePolicy({mode='auto',saveData=false,effectiveType='',downlink,memory=4,cores=4,quota,usage=0}={}){
 const slow=['slow-2g','2g','3g'].includes(effectiveType)||(Number.isFinite(downlink)&&downlink<1);
 const saver=mode==='saver'||(mode==='auto'&&saveData);
 const ahead=saver?60:mode==='stable'?(slow?720:1080):slow?360:480;
 const backgroundSeconds=saver?0:mode==='stable'?(slow?480:720):360;
 const nextChunks=saver?1:mode==='stable'?(slow?4:6):slow?2:3;
 const backgroundNextChunks=saver?1:mode==='stable'&&!slow?4:2;
 const nextLeadSeconds=saver?90:mode==='stable'?(slow?300:360):slow?150:240;
 let budget=memory<=2?64:cores<=4?128:192;
 if(Number.isFinite(quota)){const free=Math.max(0,quota-usage);budget=Math.min(budget,Math.floor(free*.15/MiB));}
 budget=Math.max(0,Math.min(256,budget));
 return {fullEpisodeLimit:mode==='stable'&&!slow&&!saveData?Math.min(24*MiB,Math.floor(budget*MiB/3)):0,aheadSeconds:ahead,backgroundSeconds,nextChunks,backgroundNextChunks,nextLeadSeconds,budgetBytes:budget*MiB,saver,slow,autoEnabled:budget>=16};
}
export function bufferPlan({total,duration,position=0,rate=1,policy,background=false,bufferedSeconds=0,playing=true}){
 const ahead=background?policy.backgroundSeconds:policy.aheadSeconds;
 if(!playing||!policy.autoEnabled||!ahead||!Number.isFinite(total)||total<=0||!Number.isFinite(duration)||duration<=0||position>=duration)return null;
 // Give the active media request priority before starting extra transfers.
 if(bufferedSeconds<=0||bufferedSeconds+.25<Math.min(20,(duration-position)/rate))return null;
 const bytesPerSecond=total/duration,start=Math.max(0,Math.floor(position*bytesPerSecond/MiB));
 const maxChunks=Math.min(background?18:24,Math.floor(policy.budgetBytes/(4*MiB)));
 const end=Math.min(start+maxChunks-1,Math.ceil(total/MiB)-1,Math.floor((position+ahead*rate)*bytesPerSecond/MiB));
 return {start,end};
}
export function bufferedAhead(position,duration,ranges,local){
 if(!Number.isFinite(duration)||duration<=0)return {start:0,end:0,estimated:false};
 const start=Math.min(duration,Math.max(0,position||0));
 if(local?.complete)return {start,end:duration,estimated:false};
 let end=start;
 for(let i=0;i<(ranges?.length||0);i++){
  if(ranges.start(i)>end+.2)break;
  end=Math.max(end,Math.min(duration,ranges.end(i)));
 }
 if(end>=duration||!(local?.total>0)||!local.indices?.length)return {start,end,estimated:false};
 // Partial cache entries hold byte ranges. The corresponding time is an estimate for variable bit rates.
 const bytesPerSecond=local.total/duration;
 const first=Math.floor(end*bytesPerSecond/MiB);
 let next=first;
 for(const index of local.indices){
  if(index<next)continue;
  if(index!==next)break;
  next++;
 }
 const cachedEnd=Math.min(duration,next*MiB/bytesPerSecond);
 return next>first&&cachedEnd>=end+1?{start,end:cachedEnd,estimated:true}:{start,end,estimated:false};
}
export function parseByteRange(range,total){
 if(!Number.isSafeInteger(total)||total<=0)throw Error('Invalid size');
 if(!range)return {start:0,end:total-1,status:200};
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!m||(!m[1]&&!m[2]))return null;
 let start=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]));
 const end=m[1]?(m[2]?Math.min(Number(m[2]),total-1):total-1):total-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=total||end<start||(!m[1]&&Number(m[2])<=0))return null;
 return {start,end,status:206};
}
export function sleepChoice(value,now=Date.now()) {return value==='end'?{end:true,until:0}:Number(value)>0?{end:false,until:now+Number(value)*60000}:{end:false,until:0};}
