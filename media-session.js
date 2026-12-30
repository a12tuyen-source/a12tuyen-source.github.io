// Keep the OS media session separate from transient decoder/network state.
// A pause is not a dismissal: only the explicit stop command releases it.
export class ListeningMediaSession {
 constructor({session,makeMetadata=(data)=>new MediaMetadata(data)}={}){
  this.session=session;this.makeMetadata=makeMetadata;this.active=false;this.metadataKey='';
 }
 begin(){this.active=true;}
 sync({metadata,playing=false,duration=0,position=0,rate=1}={}){
  if(!this.active||!this.session||!metadata)return;
  const session=this.session;
  // Reassert missing metadata after the browser resets its media state, but
  // do not create a new notification on every timeupdate.
  const key=JSON.stringify(metadata);
  try{if(key!==this.metadataKey||!session.metadata){session.metadata=this.makeMetadata(metadata);this.metadataKey=key;}}catch{}
  try{const state=playing?'playing':'paused';if(session.playbackState!==state)session.playbackState=state;}catch{}
  // Preserve the previous valid position when metadata is temporarily absent.
  if(Number.isFinite(duration)&&duration>0&&Number.isFinite(position)&&Number.isFinite(rate)&&rate>0)
   try{session.setPositionState?.({duration,position:Math.max(0,Math.min(position,duration)),playbackRate:rate});}catch{}
 }
 release(){
  this.active=false;this.metadataKey='';
  if(!this.session)return;
  try{this.session.playbackState='none';}catch{}
  try{this.session.metadata=null;}catch{}
  try{this.session.setPositionState?.({});}catch{}
 }
}
