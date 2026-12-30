import {playSource,pagesNetwork} from './pages-audio.js';
const BUFFER_STALL_MS = 18000;
const OPEN_STALL_MS = 16000;
const CACHED_STALL_MS = 5000;
const CLOCK_STALL_MS = 3000;
const KEEP_STREAM_SECONDS = 30;
const SEEK_STALL_MS = 20000;
const BUFFERED_RESUME_LIMIT = 2;
const MAX_RECOVERY_ATTEMPTS = 8;

// One media element keeps the browser's playback permission across episodes.
export class PlaybackTransport {
  constructor(audio, {prepare = () => {}, canPlay = () => true, canRecover = () => true, isOnline = () => true, hasLocalCopy = () => false, hasCachedAudio = () => false, resolveSource = () => null, isBackground = () => false, onState = () => {}, onSilence = () => {}, onReload = () => {}, onDecoderReset = () => {}, onSeek = () => {}, onEnded = () => {}, now = Date.now, schedule = (fn,delay) => setTimeout(fn,delay), cancel = id => clearTimeout(id)} = {}) {
    Object.assign(this, {audio, prepare, canPlay, canRecover, isOnline, hasLocalCopy, hasCachedAudio, resolveSource, isBackground, onState, onSilence, onReload, onDecoderReset, onSeek, onEnded, now, schedule, cancel});
    this.rate = 1; this.generation = 0; this.wanted = false; this.loading = false; this.retries = 0; this.timer = null; this.position = 0; this.seekTarget = null; this.seekAssigned = false; this.sourceReady=false; this.startAnchor = null; this.finished = false; this.starting = false;
    this.stallTimer = null; this.stallAt = null; this.retryAt = null;
    this.startedPlayback = false; this.waitingForGesture = false; this.gestureRetryAvailable=false;
    this.resumeAttempts = 0; this.resumeAfterPendingPlay = false;
    audio.addEventListener('play', () => {if(!this.wanted){this.silence();this.audio.autoplay=false;this.audio.pause();}});
    audio.addEventListener('playing', () => { if (!this.wanted) {this.silence();this.audio.autoplay=false;this.audio.pause();this.emit();return;} this.startedPlayback=true;this.waitingForGesture=false;this.ensureStartPosition();this.applySeek();this.applyRate();this.openOutput();this.loading = this.seekTarget!==null;this.emit(this.loading?'Đang chuyển đến vị trí đã chọn…':''); });
    audio.addEventListener('error', () => {
      if (!this.wanted || !audio.error) return;
      this.mediaFailure([3, 4].includes(audio.error.code));
    });
    audio.addEventListener('waiting', () => this.buffering({waiting:true}));
    audio.addEventListener('stalled', () => {
      // A new source can stall before metadata, without an error event or
      // a settled play() promise. Handle the first real stall in this task.
      if (this.wanted && !this.waitingForGesture && this.canRecover() && this.isBackground() &&
          !this.sourceReady && !audio.ended && !audio.seeking && audio.readyState===0 &&
          this.retries===0 && this.now()-this.lastProgress>=3000 &&
          (this.isOnline() || this.hasReloadableCopy())) {
        this.reload();
        return;
      }
      if (audio.readyState < 3) this.buffering();
      else this.wake({resumePaused:true});
    });
    audio.addEventListener('pause', () => {
      if (!audio.paused) return;
      // A platform pause already stops native sound. Keep the media element
      // audible so the browser can retain its playback session during recovery.
      this.silence({mute: !this.wanted || this.seekTarget !== null});
      if (audio.ended && this.wanted) {
        // Some mobile browsers queue the final pause but defer the ended
        // task. Advance only on the native EOF flag, never on wall time.
        const generation=this.generation;
        queueMicrotask(()=>{if(generation===this.generation)this.checkEnd();});
        return;
      }
      if (this.wanted && !this.waitingForGesture && !audio.ended) {
        // Android can pause the element just before visibilitychange arrives.
        if (this.resumeAfterInterruption()) return;
        this.watchStall();
      }
    });
    audio.addEventListener('ended', () => this.checkEnd());
    audio.addEventListener('timeupdate', () => this.poll());
    const preserveUnexpectedReset=event=>{
      // A browser may unload/reopen the decoder when the screen locks.
      // Explicit source changes already clear sourceReady before assignment.
      const preserve=this.sourceReady&&this.wanted&&this.startedPlayback&&!this.finished;
      this.sourceReady=false;
      if(preserve && (this.isBackground()||!this.isOnline()) && !this.waitingForGesture && this.canRecover()){
        if(this.useLocalIfNeeded())return;
        // NETWORK_EMPTY means there is no request that can deliver metadata.
        // Reopen a lost local decoder once, before background timers stop.
        if(event.type==='emptied' && audio.networkState===0 && !audio.ended &&
           !this.starting && this.retries===0 && this.hasReloadableCopy()){
          this.reload();
          return;
        }
      }
      if(preserve&&this.seekTarget===null&&this.position>0)this.seek(this.position);
      this.applyRate();
    };
    audio.addEventListener('emptied',preserveUnexpectedReset);
    audio.addEventListener('loadstart',preserveUnexpectedReset);
    audio.addEventListener('loadstart',()=>{
      if (this.starting && !this.sourceReady) this.watchStall();
    });
    audio.addEventListener('loadedmetadata',()=>{this.sourceReady=!audio.currentSrc||audio.currentSrc===audio.src;this.applyRate();});
    audio.addEventListener('ratechange',()=>this.applyRate());
    for(const event of ['loadedmetadata','durationchange','canplay','progress'])audio.addEventListener(event,()=>this.applySeek());
    audio.addEventListener('seeked',()=>this.confirmSeek());
    audio.addEventListener('canplay', () => {
      this.applyRate();
      if (this.startedPlayback) this.resumeAfterInterruption();
      else this.resumeNative();
    });
  }
  // A successful currentTime assignment is only a seek request. Some mobile
  // browsers accept it before media is seekable, then reset to zero at play().
  seek(position) {
    const value=Number(position);if(!Number.isFinite(value)||value<0)return;
    this.decoderResetAt=null;
    const target=this.sourceReady&&Number.isFinite(this.audio.duration)&&this.audio.duration>0?Math.min(value,Math.max(0,this.audio.duration-.05)):value;
    this.clearStall();
    this.position=target;this.startAnchor=target;this.seekTarget=target;this.seekAssigned=false;this.seekStartedAt=this.now();this.lastProgress=this.now();this.loading=this.wanted;
    this.silence();this.onSeek(target);this.applySeek();this.emit();
    if (this.seekTarget !== null) this.watchStall();
  }
  ensureStartPosition(){
    if(this.startAnchor===null||this.seekTarget!==null)return;
    if(Math.abs(this.audio.currentTime-this.startAnchor)>.25)this.seek(this.startAnchor);
    else if(!this.audio.paused)this.startAnchor=null;
  }
  applySeek(){
    if(this.seekTarget===null||!this.sourceReady||this.audio.readyState===0||!Number.isFinite(this.audio.duration)||this.audio.duration<=0)return;
    const target=Math.min(this.seekTarget,Math.max(0,this.audio.duration-.05));
    if(target!==this.seekTarget){this.seekTarget=target;this.position=target;this.startAnchor=target;this.onSeek(target);}
    if(this.audio.seeking&&this.seekAssigned)return;
    // A late seeked event for an older target must never confirm the new one.
    if(this.seekAssigned&&Math.abs(this.audio.currentTime-target)<=.25)return;
    if(!this.seekAssigned&&!this.audio.seeking&&Math.abs(target-this.audio.currentTime)<=.05){this.finishSeek();return;}
    // currentTime is what asks the browser for the new byte range. Waiting for
    // seekable to contain the target can otherwise wait forever on mobile.
    try{this.seekAssigned=true;this.audio.currentTime=target;}catch{this.seekAssigned=false;}
  }
  confirmSeek(){
    if(this.seekTarget===null)return;
    if(!this.sourceReady||!this.seekAssigned||this.audio.seeking||this.audio.readyState===0||Math.abs(this.audio.currentTime-this.seekTarget)>.25){this.seekAssigned=false;this.applySeek();return;}
    this.finishSeek();
  }
  finishSeek(){
    this.lastProgress=this.now();
    this.position=this.audio.currentTime;this.seekTarget=null;this.seekAssigned=false;if(!this.audio.paused)this.startAnchor=null;this.onSeek(null);
    this.loading=this.wanted&&this.audio.paused;this.openOutput();this.emit();
  }
  openOutput(){
    if(!this.wanted||this.seekTarget!==null){this.silence();return;}
    this.audio.muted=false;try{Promise.resolve(this.prepare()).catch(()=>{});}catch{}
  }
  silence({mute=true}={}){if(mute)this.audio.muted=true;try{this.onSilence({suspend:!this.wanted});}catch{}}
  setRate(value){const rate=Number(value);if(Number.isFinite(rate))this.rate=Math.round(Math.max(.5,Math.min(3,rate))*10)/10;this.applyRate();return this.rate;}
  applyRate(){const a=this.audio;try{if(a.defaultPlaybackRate!==this.rate)a.defaultPlaybackRate=this.rate;if(a.playbackRate!==this.rate)a.playbackRate=this.rate;if(a.preservesPitch!==true)a.preservesPitch=true;if('webkitPreservesPitch'in a&&a.webkitPreservesPitch!==true)a.webkitPreservesPitch=true;}catch{}}
  emit(message = '') { this.onState({loading: this.loading, wanted: this.wanted, message}); }
  clearRetry() {
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null;
    this.retryAt = null;
  }
  clearStall() {
    if (this.stallTimer !== null) this.cancel(this.stallTimer);
    this.stallTimer = null;
    this.stallAt = null;
  }
  hasReloadableCopy() {
    // A partial download gets one chance per interruption. If the decoder
    // needs a missing byte range, wait for connectivity instead of looping.
    return this.hasLocalCopy() || !!this.resolveSource(this.base) ||
      (this.retries === 0 && this.hasCachedAudio(this.seekTarget ?? this.position));
  }
  get retryOnPlay() {
    // retryAt is cleared as soon as the request is sent. Keep Play useful
    // while the replacement HTTP request is itself stuck at HAVE_NOTHING.
    const reopening = this.retries>0 && this.retryStart===null && !this.sourceReady &&
      !this.audio.src?.startsWith('blob:');
    return this.wanted && (this.waitingForNetwork || (this.loading &&
      (!!this.audio.error || reopening || this.retryAt !== null || (this.stallAt !== null && this.now() >= this.stallAt))));
  }
  bufferedAhead() {
    const a=this.audio;
    if (!this.sourceReady) return 0;
    // Snapshot the ranges once. A large range after a hole cannot feed the decoder.
    const ranges=a.buffered, position=a.currentTime;
    for (let i=0;i<(ranges?.length||0);i++) {
      if (ranges.start(i)<=position && ranges.end(i)>position) return ranges.end(i)-position;
    }
    return 0;
  }
  // A download can finish after the streaming request was made. That open
  // request will never switch to the new file by itself. Use the same element
  // and the most recent decoded position, even if the old play() is pending.
  useLocalIfNeeded() {
    const a=this.audio;
    if (!this.wanted || this.waitingForGesture || this.finished || a.ended || !this.canRecover()) return false;
    const local=this.resolveSource(this.base);
    if (!local || a.src===local || this.failedLocal===local) return false;
    const failed=this.retryOnPlay || !!a.error || (this.stallAt!==null && !a.seeking && this.seekTarget===null && a.readyState<3);
    if (!failed) {
      if (this.isOnline() && !this.isBackground()) return false;
      if (this.sourceReady) {
        if (a.seeking || this.seekTarget!==null) return false;
        const ahead=this.bufferedAhead();
        if (ahead>0 && Number.isFinite(a.duration) && a.currentTime+ahead>=a.duration-.1) return false;
        // A completed download or a screen lock isn't a playback failure.
        // Keep long, healthy streams open. The file is ready for a real gap.
        if (this.isOnline() && !a.paused && a.readyState>=3 && ahead>=KEEP_STREAM_SECONDS*this.rate) return false;
      }
    }
    this.reload();
    return true;
  }
  resumeBufferedDecoder(reason) {
    const a=this.audio, position=a.currentTime;
    if (!this.startedPlayback || !this.sourceReady || this.starting || this.seekTarget!==null || a.seeking || a.ended ||
        this.decoderResetAt!=null || this.retries || this.timer!==null || a.error || a.paused ||
        a.readyState===0 || !(position>0) || position+.25<this.position || this.bufferedAhead()<5*this.rate) return false;
    if (!this.canPlay()) { this.pause(); return true; }
    // A native clock can freeze at HAVE_ENOUGH_DATA without firing waiting.
    // Re-prime the same decoder once without replacing the URL or skipping time.
    this.decoderResetAt=position;
    this.onDecoderReset(reason);
    this.applyRate();
    try { a.currentTime=position; } catch { this.decoderResetAt=null; return false; }
    this.position=Math.max(this.position,position);
    this.clearStall();
    this.watchStall();
    return true;
  }
  buffering({waiting=false}={}) {
    const a=this.audio;
    // Normal seeks and late waiting events must not start a second request.
    if (this.wanted && !this.waitingForGesture && this.canRecover() && !a.ended &&
        !a.seeking && this.seekTarget===null && a.readyState<3) {
      if (this.decoderResetAt!=null && this.stallAt!==null && this.now()<this.stallAt) return;
      if (waiting && this.resumeBufferedDecoder('waiting')) return;
      if (!this.isBackground() && this.isOnline()) return this.watchStall();
      if (this.useLocalIfNeeded()) return;
      // In the background the next timer may only run when the screen wakes.
      // Reopen a saved range once here. A second failure follows normal backoff.
      if (this.canRetryFromCache() && (this.isBackground() || this.hasLocalCopy())) {
        this.reload();
        return;
      }
    }
    this.watchStall();
  }
  mediaFailure(repair=false) {
    // A handoff can fail before loadedmetadata, including when play() rejects
    // without an error event. Do not schedule a timer for the first recovery.
    if (this.retries===0 && this.timer===null && this.wanted && !this.waitingForGesture && this.canRecover() &&
        ((this.isBackground() && this.startedPlayback && this.isOnline()) ||
         ((this.isBackground() || !this.isOnline()) && this.hasReloadableCopy()))) {
      this.repairCache ||= repair;
      return this.reload();
    }
    this.recover(false,repair);
    if (this.retryAt!==null && this.retries===0) this.useLocalIfNeeded();
  }
  canRetryFromCache() {
    return this.retries === 0 && this.startedPlayback && this.sourceReady && this.seekTarget === null &&
      !this.audio.seeking && !this.starting &&
      this.hasReloadableCopy();
  }
  watchStall() {
    const a = this.audio;
    if (!this.wanted || this.waitingForGesture || a.ended || !this.canRecover()) return;
    // A queued waiting event can arrive after the decoder already has enough data.
    if (a.readyState >= 3 && !a.paused && this.seekTarget === null && !a.seeking &&
        !this.starting && !this.resumeAttempts && this.decoderResetAt==null) return;
    if (!this.loading) { this.loading = true; this.emit(); }
    if (this.stallTimer !== null || this.timer !== null) return;
    const wait = !this.sourceReady && this.starting && this.seekTarget===null ? OPEN_STALL_MS :
      this.seekTarget !== null ? SEEK_STALL_MS :
      a.paused && !this.starting && !this.resumeAttempts ? 1500 :
      this.decoderResetAt!=null || this.canRetryFromCache() ? CACHED_STALL_MS : BUFFER_STALL_MS;
    const deadline = this.stallAt ?? this.now() + wait;
    const generation = this.generation;
    this.stallAt = deadline;
    // At EOF leave a deadline for native events / wake(), with no timer
    // dependency in the synchronous handoff. 'waiting' can arm it later.
    if (this.handoff) return;
    this.stallTimer = this.schedule(() => {
      if (generation !== this.generation || this.stallAt !== deadline) return;
      this.stallTimer = null;
      this.wake();
    }, Math.max(0,deadline - this.now()));
  }
  setSource(src, position = 0) {
    this.decoderResetAt=null;
    // Keep the same background playback session alive across a synchronous EOF handoff.
    if(this.handoff&&this.wanted){this.clearRetry();this.clearStall();this.starting=false;this.loading=true;}
    else { this.pause(); this.startedPlayback = false; }
    this.generation++; this.base = src; this.position = position; this.finished = false; this.retries = 0;this.repairCache=false;this.retryExhausted=false;
    this.resumeAttempts = 0; this.retryStart = null; this.waitingForNetwork = false; this.failedLocal=null;
    this.sourceReady=false;this.audio.preload = this.wanted?'auto':'none'; this.audio.loop=false;this.audio.src = this.resolveSource(src,{retry:false}) || playSource(src,0,this.hasLocalCopy());this.startAnchor=null;this.seekTarget=null;this.seekAssigned=false;if(position>0)this.seek(position);else this.onSeek(null);this.applyRate();
  }
  pause() {
    this.wanted = false; this.waitingForGesture = false; this.gestureRetryAvailable=false; this.loading = false; this.starting = false; this.generation++; this.clearRetry(); this.clearStall();
    this.silence();this.audio.autoplay = false; this.audio.pause(); this.emit();
  }
  play() {
    this.decoderResetAt=null;
    // A native replay rewinds currentTime when play() starts. Keep the
    // watchdog's position in the same playback pass.
    if (this.audio.ended && this.seekTarget === null) this.position = 0;
    const local = this.resolveSource(this.base);
    const reconnect = this.retryExhausted || this.audio.error || this.retryOnPlay ||
      (local && this.audio.src!==local && !this.audio.ended && (!this.wanted || this.loading || this.waitingForGesture));
    if ([3, 4].includes(this.audio.error?.code)) this.repairCache = true;
    this.clearRetry(); this.clearStall(); this.generation++; this.retries = 0; this.retryExhausted=false; this.wanted = true; this.waitingForGesture = false; this.gestureRetryAvailable=true; this.finished = false; this.starting = false;
    this.resumeAttempts = 0; this.retryStart = null; this.waitingForNetwork = false;
    // A user gesture can reopen the canonical URL once even before inventory
    // arrives. The service worker may already have the complete episode.
    if (reconnect) return this.reload({manual:true});
    this.lastProgress = this.now(); return this.attempt();
  }
  resumeAfterInterruption() {
    if (!this.startedPlayback || !this.sourceReady || !this.wanted || !this.audio.paused ||
        this.audio.ended || this.waitingForGesture || !this.canRecover()) return false;
    if (this.starting) {
      // Locking can pause audio while the previous play() promise is settling.
      this.resumeAfterPendingPlay = true;
      return false;
    }
    // A second pause can arrive before timeupdate confirms the first recovery.
    // Give an already buffered element one more chance before replacing its source.
    return this.resumeNative({allowBufferedRetry:true});
  }
  resumeNative({allowBufferedRetry = false} = {}) {
    const a = this.audio;
    const attemptLimit = allowBufferedRetry && this.sourceReady && a.readyState >= 2 ? BUFFERED_RESUME_LIMIT : 1;
    if (!this.wanted || this.waitingForGesture || !a.paused || a.ended || a.error || a.seeking ||
        this.resumeAttempts >= attemptLimit || !this.canRecover() || this.starting || this.timer !== null) return false;
    this.clearStall();
    this.resumeAttempts++;
    this.lastProgress = this.now();
    if (this.sourceReady && this.seekTarget === null) this.startAnchor = Math.max(this.position, a.currentTime);
    this.attempt();
    this.watchStall();
    return true;
  }
  attempt() {
    if (!this.wanted || this.waitingForGesture || this.starting) return;
    if (!this.canPlay()) { this.pause(); return; }
    const generation = this.generation; this.starting = true; this.loading = true;
    this.resumeAfterPendingPlay = false;
    this.ensureStartPosition();this.applySeek();this.applyRate();this.audio.muted=this.seekTarget!==null;this.audio.loop=false;this.audio.preload = 'auto'; this.audio.autoplay = true; this.emit();
    // Do not await AudioContext.resume(): play() must be in this same call stack.
    if(this.seekTarget===null)try { Promise.resolve(this.prepare()).catch(() => {}); } catch {}
    let result;
    try { result = this.audio.play(); } catch (error) { result = Promise.reject(error); }
    // A slow open may emit neither 'waiting' nor 'error'. Arm this before
    // awaiting play(), leaving a deadline that wake() can also check.
    if (!this.sourceReady && this.generation===generation) this.watchStall();
    return Promise.resolve(result).then(() => {
      if (generation !== this.generation || !this.wanted) {if(!this.wanted){this.silence();this.audio.autoplay=false;this.audio.pause();}return;}
      this.startedPlayback = true;
      if (!this.audio.paused && this.seekTarget===null && !this.resumeAttempts && !this.retries) this.clearStall();
      this.ensureStartPosition();this.applySeek();if(!this.audio.paused)this.openOutput();
      this.loading = this.seekTarget!==null||this.audio.paused;this.emit();
    }).catch(error => {
      if (generation !== this.generation || !this.wanted) return;
      if (error.name === 'NotAllowedError') {
        this.waitingForGesture = this.startedPlayback;
        this.wanted = this.waitingForGesture;
        this.loading = false;
        this.waitingForNetwork = false;
        this.silence({mute: !this.wanted || this.seekTarget !== null});
        this.audio.autoplay = false;
        this.clearRetry();
        this.clearStall();
        this.emit('Trình duyệt đang chặn tự phát. Chạm nút Phát để tiếp tục tập này.');
      } else if (error.name === 'AbortError' && this.startedPlayback && this.sourceReady &&
                 this.audio.paused && this.audio.readyState >= 2 && !this.audio.error && !this.audio.seeking &&
                 this.resumeAttempts < BUFFERED_RESUME_LIMIT &&
                 (this.resumeAttempts > 0 || this.isBackground() || this.resumeAfterPendingPlay)) {
        this.resumeAfterPendingPlay = true;
      } else this.mediaFailure([3,4].includes(this.audio.error?.code));
    }).finally(() => {
      if (generation !== this.generation) return;
      this.starting = false;
      if (this.resumeAfterPendingPlay) {
        this.resumeAfterPendingPlay = false;
        this.resumeAfterInterruption();
      }
    });
  }
  recover(immediate = false, repair = false) {
    this.repairCache=this.repairCache||repair;
    if (!this.wanted || this.waitingForGesture || !this.canRecover() || this.timer !== null) return;
    this.clearStall();
    if (!this.isOnline() && !this.hasReloadableCopy()) {
      this.loading = true;
      const changed = !this.waitingForNetwork;
      this.waitingForNetwork = true;
      if (changed) this.emit('Mất kết nối. Sẽ nghe tiếp khi có mạng.');
      return;
    }
    this.waitingForNetwork = false;
    if(this.retries>=MAX_RECOVERY_ATTEMPTS){
      // Keep the last known position; an explicit Play gets a fresh budget.
      this.retryExhausted=true;this.pause();this.emit('Chưa thể nối lại âm thanh. Đã giữ vị trí nghe; chạm Phát để thử lại.');
      return;
    }
    const generation = this.generation;
    const delay = immediate ? 0 : [800, 2000, 5000, 10000, 20000, 30000][Math.min(this.retries, 5)];
    this.retryAt = this.now() + delay;
    this.loading = true; this.emit('Kết nối gián đoạn, đang thử phát lại (lần ' + (this.retries + 1) + ')…');
    this.timer = this.schedule(() => {
      if (generation === this.generation) this.wake();
    }, delay);
  }
  reload({manual=false}={}) {
    if (!this.wanted || this.waitingForGesture || !this.canRecover()) return;
    this.clearRetry(); this.clearStall();
    if(this.retries>=MAX_RECOVERY_ATTEMPTS){this.retryExhausted=true;this.pause();this.emit('Chưa thể nối lại âm thanh. Đã giữ vị trí nghe; chạm Phát để thử lại.');return;}
    const online = this.isOnline();
    if (!manual && !online && !this.hasReloadableCopy()) { this.recover(); return; }
    if (!this.canPlay()) { this.pause(); return; }
    this.waitingForNetwork = false;
    this.generation++; this.starting = false; this.retries++;
    this.decoderResetAt=null;
    const a = this.audio;
    if (this.seekTarget === null && this.sourceReady && a.readyState > 0 && Number.isFinite(a.currentTime)) {
      this.position = Math.max(a.currentTime, this.position);
    }
    const position = this.seekTarget ?? this.position;
    // Some decoders reject a blob URL. The original downloaded chunks can
    // still be served through the same-origin range path without a network.
    const rejectedFile=a.src?.startsWith('blob:') && [3,4].includes(a.error?.code);
    const tryChunks=(rejectedFile&&(!online||a.error.code===4)) ||
      (online&&!rejectedFile&&this.retries===1&&this.repairCache&&this.hasLocalCopy()&&!this.failedLocal);
    if (rejectedFile) this.failedLocal=a.src;
    this.onReload(position);
    this.sourceReady = false;
    this.startAnchor = this.seekTarget = null;
    this.seekAssigned = false;
    this.resumeAttempts = 0;
    this.retryStart = null;
    const candidate=this.resolveSource(this.base,{retry:true});
    const local=candidate===this.failedLocal?null:candidate;
    // A decoder error on an HTTP stream is not evidence against a newly
    // prepared device file. Only bypass a copy that actually failed.
    if (tryChunks || (local && local!==a.src)) this.repairCache=false;
    const repair=online&&this.repairCache;
    // A blob URL is a complete disk-backed file, not an HTTP endpoint.
    // Never append query parameters to it. Decoder repair bypasses local bytes.
    const resolved=!repair&&local;
    a.src = resolved || playSource(this.base,this.retries,!repair && (tryChunks||this.hasLocalCopy()));
    if (position > 0) this.seek(position); else this.onSeek(null);
    this.lastProgress = this.now();
    const pending = this.attempt();
    this.watchStall();
    return pending;
  }
  wake({resumePaused = false, retryGesture = false} = {}) {
    // A previously authorised session can sometimes resume after the OS
    // returns the tab to the foreground. Try once; if still blocked, require
    // the user's Play action rather than spinning or defeating permissions.
    if(retryGesture&&this.waitingForGesture&&this.gestureRetryAvailable&&this.wanted&&this.canRecover()){
      this.gestureRetryAvailable=false;this.waitingForGesture=false;
      if(this.audio.error){return this.reload();}
      return this.attempt();
    }
    // Check actual progress even when a queued timer was frozen in background.
    this.poll();
    if (this.retryAt !== null && this.now() >= this.retryAt) return this.reload();
    if (resumePaused) this.resumeAfterInterruption();
  }
  checkEnd() {
    const a = this.audio;
    // The media element's ended flag is authoritative. VBR/stream metadata can
    // overestimate duration (or leave it infinite), even after the decoder has
    // reached EOF. Comparing timestamps here strands those episodes forever.
    // Reject stale events while a new source or a seek is still being loaded.
    if (!this.wanted || this.waitingForGesture || !this.sourceReady || a.readyState===0 || a.seeking || this.seekTarget!==null || this.finished || !a.ended) return false;
    this.finished = true;this.clearRetry();this.clearStall();
    const generation=this.generation;this.handoff=true;
    // The ended callback must select/play the next source in this event, before
    // timers can be frozen by the OS. Do not pause, mute or suspend output first.
    try{this.onEnded();}finally{
      this.handoff=false;
      if(this.generation===generation)this.pause();
    }
    return true;
  }
  hasPlaybackProgress() {
    const a = this.audio;
    return this.seekTarget === null && this.sourceReady && !a.error && !a.paused &&
      !a.seeking && a.readyState > 0 && a.currentTime > this.position;
  }
  poll() {
    if (this.checkEnd() || !this.wanted || this.waitingForGesture || !this.canRecover()) return;
    const a = this.audio;
    if (a.error) { this.recover(false, [3, 4].includes(a.error.code)); return; }
    this.ensureStartPosition();this.applySeek();
    if(this.seekTarget!==null&&this.now()-this.seekStartedAt>=SEEK_STALL_MS){this.recover();return;}
    // A final fraction of a second can drain after the last timeupdate.
    // Do not wait a second full window just because this sample moved a
    // little. Use the actual new sample so the reset never rewinds speech.
    if (this.now()-this.lastProgress>=CLOCK_STALL_MS &&
        a.currentTime-this.position<.25*this.rate && this.resumeBufferedDecoder('clock')) return;
    if (this.hasPlaybackProgress()) {
      if (this.decoderResetAt!=null && a.currentTime-this.decoderResetAt>=2) this.decoderResetAt=null;
      this.position = a.currentTime;
      this.lastProgress = this.now();
      this.gestureRetryAvailable=true;this.resumeAttempts = 0;
      this.waitingForNetwork = false;
      this.clearRetry();
      this.clearStall();
      // Only decoded progress proves the network or decoder recovered.
      if (this.retries || this.repairCache) {
        this.retryStart ??= a.currentTime;
        if (a.currentTime - this.retryStart >= 2) { this.retries = 0; this.repairCache = false; this.retryStart = null; }
      }
      if (this.loading) { this.loading = false; this.emit(); }
    }
    const idle = this.now() - this.lastProgress;
    if (idle >= 1500 && this.resumeNative()) return;
    if (this.stallAt !== null && this.now() >= this.stallAt) { this.reload(); return; }
    // Allow the same-position seek to complete before the cache fallback.
    if (this.decoderResetAt!=null && this.stallAt!==null) return;
    if ((this.loading || !a.paused) && !a.seeking) {
      if (idle >= CACHED_STALL_MS && this.canRetryFromCache()) this.recover(true);
      else if (idle >= 30000) this.recover();
    }
  }
  online() {
    const a = this.audio;
    if (this.checkEnd() || !this.wanted || this.waitingForGesture || !this.canRecover()) return;
    if (this.waitingForNetwork && !this.hasPlaybackProgress()) return this.reload();
    if (this.isBackground() && !this.sourceReady && this.loading &&
        (a.error || this.retryAt!==null || this.now()-this.lastProgress>=3000)) return this.reload();
    if (a.error || (a.readyState < 3 && this.timer !== null)) {
      this.clearRetry();
      this.recover(true);
    } else this.poll();
  }
}

// A background tab may stop receiving both timeupdate and window timers.
// Use the existing cache worker for a single outstanding check. The worker
// never decides to play, and cannot queue repeated checks while JS is frozen.
export class BackgroundPlaybackChecks {
  constructor(player, getWorker, checkSleep) {
    this.player=player;
    this.getWorker=getWorker;
    this.checkSleep=checkSleep;
    this.serial=0;
    this.pending=null;
  }
  enabled() {
    const p=this.player;
    return p.wanted && p.isBackground() && !p.waitingForGesture && !p.waitingForNetwork && p.canRecover();
  }
  sync() {
    const worker=this.getWorker(), p=this.player;
    if (!worker || !this.enabled()) {
      if (worker && this.pending) worker.postMessage({type:'watch-playback',id:0});
      this.pending=null;
      return;
    }
    if (this.pending?.generation===p.generation) return;
    const id=++this.serial, now=p.now();
    const next=p.retryAt ?? p.stallAt ?? (p.lastProgress+CLOCK_STALL_MS);
    const delay=next>now ? Math.max(500,Math.min(CLOCK_STALL_MS,next-now)) : CLOCK_STALL_MS;
    this.pending={id,generation:p.generation};
    worker.postMessage({type:'watch-playback',id,delay});
  }
  receive(id) {
    if (!this.pending || this.pending.id!==id) return;
    const {generation}=this.pending;
    this.pending=null;
    this.checkSleep();
    if (this.enabled() && generation===this.player.generation) this.player.wake({resumePaused:true});
    this.sync();
  }
}

export class NextEpisodePrefetch {
  constructor({request = pagesNetwork, now = Date.now, onState = () => {}, store = async () => false} = {}) { Object.assign(this, {request, now, onState, store}); this.target = null; this.state = 'idle'; this.attempts = 0; this.retryAt = 0; }
  reset() { this.controller?.abort(); this.controller = null; this.target = null; this.state = 'idle'; this.attempts = 0; this.retryAt = 0; this.onState('idle', null); }
  update({next, enabled, playing, duration, position, rate = 1}) {
    const target = enabled ? next?.number : null;
    if (this.target !== target) { this.reset(); this.target = target; }
    if (!target) return;
    if (!playing || !Number.isFinite(duration) || duration <= 0 || (duration - position) / Math.max(.5, rate) > 90) return;
    if (this.state === 'loading' || this.state === 'ready' || this.attempts >= 2 || this.now() < this.retryAt) return;
    this.attempts++; this.state = 'loading'; this.onState('loading', target);
    const controller = this.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let request;
    try { request = this.request('/audio/' + target + '?preload=1', {signal: controller.signal, cache: 'no-store', headers:{Range:'bytes=0-1048575'}}); } catch(error) { request = Promise.reject(error); }
    this.pending = Promise.resolve(request).then(async response => {
      if (!response.ok) throw Error('preload unavailable');
      const bytes=await response.arrayBuffer();
      if(controller.signal.aborted)return;
      const local=await this.store(target,bytes,response.headers,controller.signal);
      if(!local&&response.headers.get('X-Audio-Preloaded')!=='1')throw Error('preload unavailable');
      if (controller !== this.controller || controller.signal.aborted) return;
      this.state = 'ready'; this.onState('ready', target);
    }).catch(error => {
      if (controller !== this.controller) return;
      if(!controller.signal.aborted)console.warn('Audio preload:',error.message);
      this.state = 'waiting'; this.retryAt = this.now() + 30000; this.onState('waiting', target);
    }).finally(() => clearTimeout(timer));
  }
}
