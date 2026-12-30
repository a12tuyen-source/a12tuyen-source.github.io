// Completion is durable; the presentation remains pending until it is watched in the foreground.
export const hatchPending=(entry,data)=>entry.stage==='butterfly'&&data.seen?.[entry.id]!=='butterfly';
export const gardenStage=(entry,data)=>hatchPending(entry,data)?'cocoon':entry.stage;
export function confirmHatch(entry,data){if(!hatchPending(entry,data))return false;data.seen??={};data.seen[entry.id]='butterfly';return true;}
export class HatchWatch {
 constructor({setTimer=(fn,delay)=>setTimeout(fn,delay),clearTimer=id=>clearTimeout(id)}={}){Object.assign(this,{setTimer,clearTimer});this.token=0;this.timers=[];}
 stop(){this.token++;for(const timer of this.timers)this.clearTimer(timer);this.timers=[];}
 start({onPhase,onComplete}){this.stop();const token=this.token;onPhase('cocoon');for(const [delay,phase]of [[1800,'opening'],[3200,'butterfly']])this.timers.push(this.setTimer(()=>{if(token===this.token)onPhase(phase);},delay));this.timers.push(this.setTimer(()=>{if(token===this.token){this.timers=[];onComplete();}},6000));}
}
