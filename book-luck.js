// New rolls replace older requests and expiry timers. There is no cooldown.
export class BookLuck {
 constructor({choose,onRolling,onReveal,onExpire,onError,now=Date.now,setTimer=(fn,delay)=>setTimeout(fn,delay),clearTimer=id=>clearTimeout(id)}){Object.assign(this,{choose,onRolling,onReveal,onExpire,onError,now,setTimer,clearTimer});this.token=0;this.expiresAt=0;}
 clear(){this.clearTimer(this.revealTimer);this.clearTimer(this.expiryTimer);this.expiresAt=0;}
 async roll(){const token=++this.token;this.clear();this.onRolling();try{const value=await this.choose();if(token!==this.token)return;this.revealTimer=this.setTimer(()=>{if(token!==this.token)return;this.expiresAt=this.now()+15000;this.onReveal(value);this.expiryTimer=this.setTimer(()=>this.expire(),15000);},1400);}catch(error){if(token===this.token)this.onError(error);}}
 expire(){if(!this.expiresAt||this.now()<this.expiresAt)return;this.token++;this.clear();this.onExpire();}
}
