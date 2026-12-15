/**
 * lib/sequencer.js
 * 곡 상태(패드·패턴·체인·이펙트)의 저장/복원, 16스텝 시퀀서 트랜스포트,
 * 실시간 녹음, A/B/C/D 송 체인을 담당합니다.
 *
 * 상태는 localStorage("s9:") 에 조각 단위로 저장됩니다.
 * 화면 그리기는 이 파일에 없습니다 — hooks 로 app.js 에 알려 줍니다.
 */
import { KITS, INST } from './instruments.js';

export const LS = "s9:";

export function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
export function lsGet(k,d){ try{ var v=localStorage.getItem(k); return v===null?d:v; }catch(e){ return d; } }
export function lsSet(k,v){ try{ localStorage.setItem(k,String(v)); }catch(e){} }

export function keyPad(i){ return LS+"pad"+i; }
export function keyStep(p,i,s){ return LS+"g"+p+"."+i+"."+s; }
export function keyFx(k){ return LS+"fx."+k; }
export function keyChain(i){ return LS+"chain"+i; }

/* =========================================================
   상태
   ========================================================= */
export function createState(){
  return {
    bpm:74, pat:0, sel:0,
    pads:[], grid:[], chain:[], mute:[false,false,false,false,false,false,false,false,false],
    song:false, metro:false,
    fx:{rev:0.34, echo:0.22, lp:0.62, drive:0.16}
  };
}
export function blankPad(instId){
  return {inst:instId||"kickAc", pitch:0, att:0.004, rel:1.0, vol:0.9};
}
export function blankGrid(){
  var g = [];
  for(var p=0;p<4;p++){
    var rows = [];
    for(var i=0;i<9;i++){
      var row = [];
      for(var s=0;s<16;s++) row.push(false);
      rows.push(row);
    }
    g.push(rows);
  }
  return g;
}

/* =========================================================
   저장 / 복원 (프리셋)
   ========================================================= */
export function savePad(S,i){
  var p = S.pads[i];
  lsSet(keyPad(i), [p.inst,p.pitch,p.att,p.rel,p.vol].join("|"));
}
export function saveStep(S,p,i,s){ lsSet(keyStep(p,i,s), S.grid[p][i][s] ? "1" : "0"); }
export function saveFx(S){ Object.keys(S.fx).forEach(function(k){ lsSet(keyFx(k), S.fx[k]); }); }
export function saveMute(S){ lsSet(LS+"mute", S.mute.map(function(v){ return v?"1":"0"; }).join("")); }

export function loadState(S){
  var fresh = lsGet(LS+"init", null) === null;
  S.bpm = parseInt(lsGet(LS+"bpm", "74"),10) || 74;
  S.metro = lsGet(LS+"metro","0") === "1";
  S.pat = clamp(parseInt(lsGet(LS+"pat","0"),10)||0,0,3);
  ["rev","echo","lp","drive"].forEach(function(k){
    var v = parseFloat(lsGet(keyFx(k), S.fx[k]));
    if(!isNaN(v)) S.fx[k] = clamp(v,0,1);
  });
  S.grid = blankGrid();
  var kit = KITS[0], i, p, s;
  S.pads = [];
  for(i=0;i<9;i++) S.pads.push(blankPad(kit.pads[i]));
  // 저장된 패드 설정이 있으면 덮어쓴다
  for(i=0;i<9;i++){
    var raw = lsGet(keyPad(i), null);
    if(raw){
      var a = raw.split("|");
      if(INST[a[0]]){
        S.pads[i] = {inst:a[0], pitch:clamp(parseInt(a[1],10)||0,-12,12),
          att:clamp(parseFloat(a[2]),0.001,0.4), rel:clamp(parseFloat(a[3]),0.1,2.5),
          vol:clamp(parseFloat(a[4]),0,1.3)};
      }
    }
  }
  for(p=0;p<4;p++) for(i=0;i<9;i++) for(s=0;s<16;s++){
    if(lsGet(keyStep(p,i,s),"0") === "1") S.grid[p][i][s] = true;
  }
  S.chain = [];
  for(i=0;i<8;i++){
    var c = lsGet(keyChain(i),"");
    S.chain.push(c===""||c===null ? null : clamp(parseInt(c,10),0,3));
  }
  S.song = lsGet(LS+"song","0") === "1";
  var mRaw = lsGet(LS+"mute", "000000000");
  S.mute = [];
  for(i=0;i<9;i++) S.mute.push(mRaw.charAt(i)==="1");
  if(fresh){
    // 첫 화면에서 바로 음악이 나오도록 데모 패턴을 채운다 (한 번만)
    for(i=0;i<9;i++){
      var demo = kit.demo[i] || "";
      for(s=0;s<16;s++) S.grid[0][i][s] = demo.charAt(s)==="x";
    }
    lsSet(LS+"init", "1");
  }
  return S;
}

/* 키트 적용 — 상태만 바꾸고, 화면 갱신은 호출한 쪽(app.js)이 한다 */
export function applyKitData(S, idx, withDemo){
  var kit = KITS[idx];
  var i, s, p, r;
  S.bpm = kit.bpm;
  S.fx = {rev:kit.fx.rev, echo:kit.fx.echo, lp:kit.fx.lp, drive:kit.fx.drive};
  for(i=0;i<9;i++){
    S.pads[i] = blankPad(kit.pads[i]);
    savePad(S,i);
  }
  lsSet(LS+"bpm", S.bpm); saveFx(S);
  var empty = true;
  for(p=0;p<4 && empty;p++) for(r=0;r<9 && empty;r++) for(s=0;s<16;s++)
    if(S.grid[p][r][s]){ empty=false; break; }
  if(withDemo && empty){
    for(i=0;i<9;i++){
      for(s=0;s<16;s++){
        S.grid[0][i][s] = (kit.demo[i]||"").charAt(s)==="x";
        saveStep(S,0,i,s);
      }
    }
    S.pat = 0; lsSet(LS+"pat",0);
  }
  lsSet(LS+"kit", idx);
}

/* =========================================================
   16스텝 시퀀서 트랜스포트
   hooks: { trigger(i,vel,when), head(step), pattern(), transport(),
            padFlash(i,vel), syncStep(p,i,s), cellFlash(p,i,s) }
   ========================================================= */
export class Sequencer {
  constructor(state, hooks){
    this.S = state;
    this.hooks = hooks || {};
    this.ac = null;
    this.master = null;
    this.playing = false;
    this.rec = false;
    this.step16 = 0;
    this.curPat = 0;
    this.chainPos = 0;
    this.nextTime = 0;
    this.timer = null;
    this.silentTimer = null;
    this.queue = [];
  }

  /* 오디오가 준비되면 연결한다 */
  attach(ac, master){
    this.ac = ac;
    this.master = master;
  }

  stepDur(){ return 60/this.S.bpm/4; }
  chainList(){ return this.S.chain.filter(function(v){ return v!==null; }); }
  chainHas(){ return this.chainList().length > 0; }
  firstPattern(){ return (this.S.song && this.chainHas()) ? this.chainList()[0] : this.S.pat; }

  _fire(name){
    var fn = this.hooks[name];
    if(fn) fn.apply(null, Array.prototype.slice.call(arguments,1));
  }

  start(){
    if(this.playing) return;
    var S = this.S, self = this;
    this.playing = true;
    this.step16 = 0; this.chainPos = 0;
    this.curPat = this.firstPattern();
    if(this.curPat !== S.pat){
      S.pat = this.curPat; lsSet(LS+"pat", this.curPat);
      this._fire("pattern");
    }
    this._fire("transport");
    if(this.ac){
      this.queue = [];
      this.nextTime = this.ac.currentTime + 0.08;
      this.scheduler();
      this.timer = setInterval(function(){ self.scheduler(); }, 22);
    } else {
      // 오디오를 못 쓰는 환경에서도 LCD 진행만은 보여 준다
      this.silentTimer = setInterval(function(){
        self._fire("head", self.step16);
        self.step16 = (self.step16+1)%16;
      }, this.stepDur()*1000);
    }
  }

  stop(){
    this.playing = false;
    clearInterval(this.timer); this.timer = null;
    clearInterval(this.silentTimer); this.silentTimer = null;
    this.queue = [];
    this._fire("transport");
  }

  scheduler(){
    if(!this.playing || !this.ac) return;
    var dur = this.stepDur(), S = this.S;
    while(this.nextTime < this.ac.currentTime + 0.12){
      this.playStepAt(this.nextTime);
      this.queue.push({t:this.nextTime, s:this.step16});
      this.nextTime += dur;
      this.step16++;
      if(this.step16 >= 16){
        this.step16 = 0;
        // 송 체인: A→B→C→D 로 넘어간다
        if(S.song && this.chainHas()){
          var list = this.chainList();
          this.chainPos = (this.chainPos+1) % list.length;
          this.curPat = list[this.chainPos];
          S.pat = this.curPat;
          lsSet(LS+"pat", this.curPat);
          this._fire("pattern");
        }
      }
    }
  }

  playStepAt(t){
    var S = this.S, pat = this.curPat, self = this;
    for(var i=0;i<9;i++){
      if(S.mute && S.mute[i]) continue;
      if(S.grid[pat][i][this.step16]){
        this._fire("trigger", i, 0.82 + Math.random()*0.18, t);
        (function(idx){
          setTimeout(function(){ self._fire("padFlash", idx, 0.9); },
            Math.max(0,(t-self.ac.currentTime)*1000));
        })(i);
      }
    }
    if(S.metro && this.step16 % 4 === 0) this.click(t, this.step16===0);
  }

  /* 메트로놈 클릭 */
  click(t, accent){
    if(!this.ac) return;
    var ac = this.ac;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.value = accent ? 1760 : 1240;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(accent?0.14:0.07, t+0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t+0.045);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t+0.05);
  }

  /* 지금 들리는 스텝 (녹음 시 사용) */
  currentStep(){
    if(!this.ac) return -1;
    var now = this.ac.currentTime, s = -1;
    for(var i=0;i<this.queue.length;i++){
      if(this.queue[i].t <= now) s = this.queue[i].s; else break;
    }
    return s;
  }

  /* 실시간 녹음: 재생 중에 두드린 패드를 현재 스텝에 찍는다 */
  recordHit(i){
    var s = this.currentStep();
    if(s < 0) s = 0;
    var p = this.S.pat;
    if(!this.S.grid[p][i][s]){
      this.S.grid[p][i][s] = true;
      saveStep(this.S,p,i,s);
      this._fire("syncStep", p, i, s);
    }
    this._fire("cellFlash", p, i, s);
  }

  /* 화면 갱신용: 재생 위치 큐를 비우며 콜백 */
  drain(cb){
    if(!this.ac) return;
    var now = this.ac.currentTime;
    while(this.queue.length && this.queue[0].t <= now){
      var e = this.queue.shift();
      cb(e.s);
    }
  }

  /* 디버그용 */
  info(){
    return {
      playing: this.playing, rec: this.rec, step: this.step16,
      pat: this.curPat, chainPos: this.chainPos, chain: this.S.chain.slice()
    };
  }
}

