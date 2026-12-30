// The optional amplifier has a final output gate, so pausing also silences buffered DSP output.
export class AudioOutput {
 constructor(audio,{createContext,wanted=()=>false,recoverSuspension=()=>false,onIssue=()=>{},onState=()=>{}}={}){Object.assign(this,{audio,createContext,wanted,recoverSuspension,onIssue,onState});this.connected=false;this.percent=100;this.generation=0;this.silenced=true;this.resumeRequested=false;}
 quiet({suspend=true}={}){
  const at=this.context?.currentTime||0;
  for(const node of [this.gate,this.gain])if(node){node.gain.cancelScheduledValues?.(at);if(node.gain.setValueAtTime)node.gain.setValueAtTime(0,at);else node.gain.value=0;}
  if(suspend&&this.context&&this.context.state!=='suspended'&&this.context.state!=='closed')try{Promise.resolve(this.context.suspend?.()).catch(()=>{});}catch{}
 }
 pause(options){this.generation++;this.silenced=true;this.quiet(options);}
 prepare(percent=100){
  this.percent=percent;const generation=++this.generation;this.silenced=!this.wanted();
  if(!this.connected&&percent<=100)return Promise.resolve();
  if(!this.context){
   try{this.context=this.createContext();}catch{this.onIssue('Không bật được khuếch đại. Âm thanh gốc vẫn phát.');return Promise.resolve();}
   this.context.addEventListener('statechange',()=>{
    if(this.context.state==='running')this.resumeRequested=false;
    if(this.context.state==='running'&&(this.silenced||!this.wanted())){this.quiet({suspend:!this.wanted()});return;}
    this.onState(this.context.state);
    // Screen lock can suspend only the amplifier while the media clock is
    // still running. Try once in the event, never during a pause or phone call.
    if(this.connected&&!this.silenced&&this.wanted()&&this.context.state==='suspended'&&
       !this.audio.paused&&!this.audio.ended&&this.recoverSuspension()&&!this.resumeRequested){
     this.resumeRequested=true;
     void this.recover();
     return;
    }
    if(this.connected&&!this.silenced&&this.context.state!=='running'&&this.wanted())this.onIssue('Âm thanh bị gián đoạn. Chạm Phát lại tiếng để tiếp tục.');
   });
  }
  // Resume synchronously in the gesture; connecting/unmuting still requires the latest play intent.
  let resumed;try{resumed=this.context.resume();}catch(error){resumed=Promise.reject(error);}
  return Promise.resolve(resumed).then(()=>{
   if(generation!==this.generation||!this.wanted()||this.silenced){if(!this.wanted()||this.silenced)this.quiet({suspend:!this.wanted()});return;}
   if(this.context.state!=='running')throw Error('Audio context is interrupted');
   if(!this.connected){
    this.gain=this.context.createGain();this.gate=this.context.createGain();this.gate.gain.value=0;
    const compressor=this.context.createDynamicsCompressor();compressor.threshold.value=-6;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=.003;compressor.release.value=.2;
    this.gain.connect(compressor);compressor.connect(this.gate);this.gate.connect(this.context.destination);
    this.source=this.context.createMediaElementSource(this.audio);this.source.connect(this.gain);this.connected=true;
   }
   this.gain.gain.cancelScheduledValues?.(this.context.currentTime);this.gate.gain.cancelScheduledValues?.(this.context.currentTime);
   this.gain.gain.setTargetAtTime(this.percent/100,this.context.currentTime,.01);this.gate.gain.setTargetAtTime(1,this.context.currentTime,.01);this.onState('running');
  }).catch(()=>{
   if(generation!==this.generation||!this.wanted()||this.silenced){if(!this.wanted()||this.silenced)this.quiet({suspend:!this.wanted()});return;}
   this.onIssue(this.connected?'Chạm Phát lại tiếng để mở lại âm thanh.':'Chưa bật được khuếch đại. Tiếp tục phát âm thanh gốc.');
  });
 }
 recover(){if(this.connected&&this.context.state!=='running'&&this.wanted())return this.prepare(this.percent);return Promise.resolve();}
}
