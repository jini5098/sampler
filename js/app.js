/**
 * js/app.js
 * 3×3 패드 · 모달(모드 탭) · 노브 · 레벨미터/스코프 등 화면 전체와
 * 이벤트 바인딩을 담당합니다. 소리 합성은 lib/, 곡 상태는 lib/sequencer.js.
 */
import { CATS, CATMAP, INSTR, INST, KITS, PATS, setSampleRate, Sampler } from '../lib/instruments.js';
import { FxChain, resumeContext } from '../lib/effects.js';
import {
  LS, clamp, lsGet, lsSet, keyFx, keyChain,
  createState, loadState, savePad, saveStep, saveMute, applyKitData,
  Sequencer
} from '../lib/sequencer.js';
import { renderToWav } from '../lib/wav-export.js';

/* =========================================================
   0. helpers
   ========================================================= */
var $ = function(s,r){ return (r||document).querySelector(s); };
var $$ = function(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };
function toast(msg){
  var el = $("#toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(function(){ el.classList.remove("show"); }, 1600);
}

/* =========================================================
   1. audio boot
   ========================================================= */
var ac = null, sampler = null, fxChain = null, audioDead = false;
var S = createState();

function ensureAudio(){
  if(ac || audioDead) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  if(!AC){ audioDead = true; setStatus(); return; }
  try { ac = new AC(); } catch(e){ audioDead = true; setStatus(); return; }

  setSampleRate(ac.sampleRate);
  fxChain = new FxChain(ac, S.fx, S.bpm);
  sampler = new Sampler(ac, fxChain.input);
  seq.attach(ac, fxChain.master);

  applyFx();
  document.body.classList.add("live");
  setTimeout(prerender, 40);
}
function resumeAudio(){ resumeContext(ac); }
function applyFx(){
  if(!ac || !fxChain) return;
  fxChain.apply(S.fx, S.bpm);
}

/* =========================================================
   2. sequencer (곡 상태 + 트랜스포트)
   ========================================================= */
var seq = new Sequencer(S, {
  trigger: function(i, vel, when){ if(sampler) sampler.trigger(S.pads[i], vel, when, i); },
  head: function(s){ setHead(s); },
  pattern: function(){ renderPatTabs(); renderSeqAll(); renderSong(); },
  transport: function(){
    document.body.classList.toggle("playing", seq.playing);
    if(!seq.playing) clearHead();
    updatePlayUI();
    renderSong();
    setStatus();
  },
  padFlash: function(i, vel){ flashPad(i, vel); },
  syncStep: function(p,i,s){ syncStep(p,i,s); },
  cellFlash: function(p,i,s){ flashCell(p,i,s); }
});

function startPlay(){ ensureAudio(); resumeAudio(); seq.start(); }
function stopPlay(){ seq.stop(); }

/* =========================================================
   3. transport UI
   ========================================================= */
function setStatus(){
  var st = $("#lcdStatus");
  if(!st) return;
  if(seq.rec) st.textContent = "REC";
  else if(seq.playing) st.textContent = "PLAYING";
  else st.textContent = "READY";
  document.body.classList.toggle("recording", !!seq.rec);
  $("#lcdInfo").textContent = ac
    ? ("BANK " + (sampler ? sampler.count : 0) + "/" + INSTR.length)
    : "TAP PAD TO START";
}
function updatePlayUI(){
  var btn = $("#playBtn");
  $("span", btn).textContent = seq.playing ? "STOP" : "PLAY";
  btn.setAttribute("aria-label", seq.playing ? "정지" : "재생");
  $("#recBtn").classList.toggle("on", seq.rec);
  $("#metroBtn").classList.toggle("on", S.metro);
  document.body.classList.toggle("recording", !!seq.rec);
  setStatus();
}

var bpmSaveT = null;
function syncBpm(){ $("#lcdBpm").textContent = S.bpm; }
function setBpm(v, save){
  S.bpm = clamp(Math.round(v), 50, 180);
  syncBpm();
  if(fxChain) fxChain.setBpm(S.bpm);
  clearTimeout(bpmSaveT);
  if(save !== false) bpmSaveT = setTimeout(function(){ lsSet(LS+"bpm", S.bpm); }, 180);
}

/* =========================================================
   4. pads
   ========================================================= */
var padEls = [], hitTimers = {};

function buildPads(){
  var wrap = $("#pads");
  wrap.innerHTML = "";
  padEls = [];
  for(var i=0;i<9;i++){
    var b = document.createElement("button");
    b.type = "button"; b.className = "pad"; b.dataset.i = i;
    b.innerHTML = '<span class="pnum">'+(i+1)+'</span><span class="pled"></span>'+
                  '<span class="pname"></span><span class="pcat"></span>'+
                  '<span class="pwav"><i></i><i></i><i></i><i></i><i></i></span>';
    wrap.appendChild(b);
    padEls.push(b);
  }
  wrap.addEventListener("pointerdown", function(e){
    var el = e.target.closest ? e.target.closest(".pad") : null;
    if(!el) return;
    e.preventDefault();
    var i = +el.dataset.i;
    selectPad(i);
    hitPad(i, 0.88 + Math.random()*0.12);
  }, {passive:false});
}
function renderPad(i){
  var el = padEls[i], p = S.pads[i], inst = INST[p.inst];
  if(!el || !inst) return;
  var cat = CATMAP[inst.cat];
  el.style.setProperty("--c", cat.c);
  $(".pname", el).textContent = inst.sh;
  $(".pcat", el).textContent = cat.en;
  el.setAttribute("aria-label", (i+1)+"번 패드 "+inst.ko);
  el.classList.toggle("sel", i===S.sel);
  el.classList.toggle("muted", !!(S.mute && S.mute[i]));
}
function renderAllPads(){
  for(var i=0;i<9;i++) renderPad(i);
  renderInspector();
  renderLibActive();
}
function selectPad(i){
  S.sel = i;
  for(var k=0;k<9;k++) padEls[k].classList.toggle("sel", k===i);
  renderInspector();
  renderLibActive();
}
function flashPad(i, vel){
  var el = padEls[i];
  if(!el) return;
  el.classList.add("hit");
  el.style.setProperty("--vel", vel||1);
  clearTimeout(hitTimers[i]);
  hitTimers[i] = setTimeout(function(){ el.classList.remove("hit"); }, 105);
}
function hitPad(i, vel){
  ensureAudio();
  resumeAudio();
  flashPad(i, vel||0.9);
  if(sampler) sampler.trigger(S.pads[i], (vel||0.9), null, i);
  if(seq.playing && seq.rec) seq.recordHit(i);
}

/* =========================================================
   5. knobs
   ========================================================= */
function makeKnob(root, opt){
  var v = opt.value;
  var el = document.createElement("div");
  el.className = "knob"; el.tabIndex = 0;
  el.setAttribute("role","slider");
  el.setAttribute("aria-label", opt.label);
  el.innerHTML = '<div class="ring"><div class="cap"><i></i></div></div>'+
                 '<span class="kname">'+opt.label+'</span><span class="kval"></span>';
  root.appendChild(el);
  if(opt.color) el.style.setProperty("--kc", opt.color);
  function paint(){
    var p = (v-opt.min)/(opt.max-opt.min);
    el.style.setProperty("--p", p);
    el.setAttribute("aria-valuenow", v);
    el.setAttribute("aria-valuetext", opt.fmt(v));
    $(".kval", el).textContent = opt.fmt(v);
  }
  function set(nv, fire){
    v = clamp(nv, opt.min, opt.max);
    if(opt.step){ v = Math.round(v/opt.step)*opt.step; }
    paint();
    if(fire && opt.onchange) opt.onchange(v);
  }
  var dg = null;
  el.addEventListener("pointerdown", function(e){
    e.preventDefault();
    try{ el.setPointerCapture(e.pointerId); }catch(err){}
    dg = {y:e.clientY, v:v};
    el.classList.add("grab");
  });
  el.addEventListener("pointermove", function(e){
    if(!dg) return;
    e.preventDefault();
    var dy = dg.y - e.clientY;
    var range = opt.max-opt.min;
    set(dg.v + dy/150*range, true);
  });
  function up(){ if(dg){ dg=null; el.classList.remove("grab"); } }
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", up);
  el.addEventListener("dblclick", function(){ set(opt.value, true); });
  el.addEventListener("keydown", function(e){
    var d = (opt.max-opt.min)/40;
    if(e.key === "ArrowUp" || e.key === "ArrowRight"){ e.preventDefault(); set(v+d,true); }
    if(e.key === "ArrowDown" || e.key === "ArrowLeft"){ e.preventDefault(); set(v-d,true); }
  });
  paint();
  return {el:el, set:function(nv,fire){ set(nv,fire); }, get:function(){ return v; }};
}

var padKnobs = [], fxKnobs = {};

function buildPadKnobs(){
  var root = $("#padKnobs");
  root.innerHTML = "";
  padKnobs = [];
  padKnobs.push(makeKnob(root, {
    label:"PITCH", min:-12, max:12, step:1, value:S.pads[S.sel].pitch,
    fmt:function(v){ return (v>0?"+":"")+Math.round(v)+"st"; },
    onchange:function(v){ S.pads[S.sel].pitch = Math.round(v); savePad(S,S.sel); }
  }));
  padKnobs.push(makeKnob(root, {
    label:"ATTACK", min:0, max:0.35, value:S.pads[S.sel].att,
    fmt:function(v){ return Math.round(v*1000)+"ms"; },
    onchange:function(v){ S.pads[S.sel].att = v; savePad(S,S.sel); }
  }));
  padKnobs.push(makeKnob(root, {
    label:"REL", min:0.1, max:2.5, value:S.pads[S.sel].rel,
    fmt:function(v){ return v.toFixed(1)+"s"; },
    onchange:function(v){ S.pads[S.sel].rel = v; savePad(S,S.sel); }
  }));
  padKnobs.push(makeKnob(root, {
    label:"VOL", min:0, max:1.3, value:S.pads[S.sel].vol,
    fmt:function(v){ return Math.round(v*100)+"%"; },
    onchange:function(v){ S.pads[S.sel].vol = v; savePad(S,S.sel); }
  }));
}
function renderInspector(){
  var p = S.pads[S.sel], inst = INST[p.inst];
  if(!inst) return;
  var cat = CATMAP[inst.cat];
  $("#inspNum").textContent = "P"+(S.sel+1);
  $("#inspName").textContent = inst.ko;
  $("#inspCat").textContent = cat.en;
  $("#inspCat").style.color = cat.c;
  padKnobs[0].set(p.pitch);
  padKnobs[1].set(p.att);
  padKnobs[2].set(p.rel);
  padKnobs[3].set(p.vol);
  $("#padHint").textContent = "P"+(S.sel+1)+" · "+inst.ko;
}

/* ---- master fx knobs ---- */
function buildFxKnobs(){
  var root = $("#fxKnobs");
  root.innerHTML = "";
  fxKnobs = {};
  [["rev","REVERB"],["echo","ECHO"],["lp","LOWPASS"],["drive","DRIVE"]].forEach(function(d){
    fxKnobs[d[0]] = makeKnob(root, {
      label:d[1], min:0, max:1, value:S.fx[d[0]],
      fmt:function(v){ return Math.round(v*100); },
      onchange:function(v){ S.fx[d[0]] = v; lsSet(keyFx(d[0]), v); applyFx(); }
    });
  });
}
function syncFxKnobs(){
  Object.keys(fxKnobs).forEach(function(k){ fxKnobs[k].set(S.fx[k]); });
}

/* =========================================================
   6. sound library
   ========================================================= */
var curCat = "drum";
var instListEl = null;

function buildKits(){
  var root = $("#kitRow");
  root.innerHTML = "";
  KITS.forEach(function(k,i){
    var b = document.createElement("button");
    b.type = "button"; b.className = "kit"; b.dataset.kit = i;
    b.innerHTML = k.ko + "<em>" + k.bpm + " BPM</em>";
    b.addEventListener("click", function(){
      applyKit(i, true);
      toast(k.ko + " 키트 로드");
    });
    root.appendChild(b);
  });
}
function applyKit(idx, withDemo){
  applyKitData(S, idx, withDemo);
  renderAllPads(); renderInspector(); syncFxKnobs(); syncBpm();
  renderSeqAll(); renderPatTabs(); highlightKit(idx);
}
function highlightKit(idx){
  $$(".kit", $("#kitRow")).forEach(function(b){
    b.classList.toggle("on", +b.dataset.kit === idx);
  });
}
function buildCats(){
  var root = $("#catRow");
  root.innerHTML = "";
  CATS.forEach(function(c){
    var b = document.createElement("button");
    b.type = "button"; b.className = "cat" + (c.id===curCat?" on":""); b.dataset.cat = c.id;
    b.style.setProperty("--c", c.c);
    b.innerHTML = "<i></i>" + c.ko;
    b.addEventListener("click", function(){ curCat = c.id; renderCats(); renderList(); });
    root.appendChild(b);
  });
}
function renderCats(){
  $$(".cat", $("#catRow")).forEach(function(b){
    b.classList.toggle("on", b.dataset.cat === curCat);
  });
}
function buildList(){
  instListEl = $("#instList");
  renderList();
}
function renderList(){
  var root = instListEl;
  if(!root) return;
  root.innerHTML = "";
  INSTR.filter(function(i){ return i.cat === curCat; }).forEach(function(inst){
    var row = document.createElement("div");
    row.className = "inst"; row.dataset.inst = inst.id;
    row.innerHTML = '<button class="aud" type="button" aria-label="미리듣기">▶</button>'+
      '<div class="iname"><b>'+inst.ko+'</b><span>'+CATMAP[inst.cat].en+' · '+inst.en+'</span></div>'+
      '<button class="take" type="button">→ P'+(S.sel+1)+'</button>';
    row.querySelector(".aud").addEventListener("click", function(e){
      e.stopPropagation(); audition(inst.id);
    });
    row.querySelector(".take").addEventListener("click", function(e){
      e.stopPropagation(); assignTo(inst.id);
    });
    row.addEventListener("click", function(){ audition(inst.id); });
    root.appendChild(row);
  });
  renderLibActive();
}
function renderLibActive(){
  if(!instListEl) return;
  var cur = S.pads[S.sel].inst;
  $$(".inst", instListEl).forEach(function(r){
    r.classList.toggle("cur", r.dataset.inst === cur);
    var t = r.querySelector(".take");
    if(t) t.textContent = "→ P"+(S.sel+1);
  });
  $("#libHint").textContent = "P"+(S.sel+1)+" · "+INST[cur].ko;
}
function audition(id){
  ensureAudio(); resumeAudio();
  if(!ac || !sampler) return;
  var b = sampler.get(id);
  if(!b) return;
  var t = ac.currentTime + 0.005;
  var src = ac.createBufferSource(); src.buffer = b;
  var g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.9, t + 0.004);
  src.connect(g); g.connect(fxChain.input);
  src.start(t);
  src.onended = function(){ try{ g.disconnect(); }catch(e){} };
}
function assignTo(id){
  S.pads[S.sel].inst = id;
  savePad(S,S.sel);
  renderPad(S.sel);
  renderInspector();
  renderLibActive();
  renderSeqLabs();
  audition(id);
  toast(INST[id].ko + " → P"+(S.sel+1));
}

/* =========================================================
   7. sequencer UI (16스텝 그리드)
   ========================================================= */
var cellEls = [], headEls = [], labEls = [], lastAud = -1;

function buildPatTabs(){
  var root = $("#patTabs");
  root.innerHTML = "";
  PATS.forEach(function(p,i){
    var b = document.createElement("button");
    b.type = "button"; b.className = "ptab"; b.dataset.p = i; b.textContent = p;
    b.addEventListener("click", function(){
      if(S.song && seq.chainHas()) toast("SONG 재생 중 - 패턴은 자동으로 넘어가요");
      S.pat = i; lsSet(LS+"pat", i);
      renderPatTabs(); renderSeqAll();
    });
    root.appendChild(b);
  });
}
function renderPatTabs(){
  $$(".ptab", $("#patTabs")).forEach(function(b){
    b.classList.toggle("on", +b.dataset.p === S.pat);
  });
  $("#lcdPat").textContent = PATS[S.pat];
}
function buildSeq(){
  var g = $("#grid");
  g.innerHTML = "";
  cellEls = []; labEls = []; headEls = [];
  var hold = document.createElement("div");
  hold.className = "cell hd"; hold.textContent = "#";
  g.appendChild(hold);
  for(var s=0;s<16;s++){
    var h = document.createElement("div");
    h.className = "cell hd" + (s%4===0 ? " beat" : "");
    h.textContent = s+1;
    g.appendChild(h); headEls.push(h);
  }
  for(var i=0;i<9;i++){
    var lab = document.createElement("div");
    lab.className = "cell lab";
    lab.dataset.p = i;
    lab.setAttribute("role", "button");
    lab.setAttribute("aria-label", (i+1)+"번 트랙 음소거");
    lab.innerHTML = '<b>'+(i+1)+'</b><span></span>';
    g.appendChild(lab);
    labEls.push(lab.querySelector("span"));
    cellEls[i] = [];
    for(s=0;s<16;s++){
      var c = document.createElement("button");
      c.type = "button";
      c.className = "cell st" + (s%4===0 ? " beat" : "");
      c.dataset.p = i; c.dataset.s = s;
      g.appendChild(c);
      cellEls[i].push(c);
    }
  }
  g.addEventListener("click", function(e){
    var lb = e.target.closest ? e.target.closest(".cell.lab") : null;
    if(lb && lb.dataset.p != null){
      toggleMute(+lb.dataset.p);
      return;
    }
    var c = e.target.closest ? e.target.closest(".st") : null;
    if(!c) return;
    toggleStep(+c.dataset.p, +c.dataset.s);
  });
}
function toggleMute(i){
  if(!S.mute) S.mute = [false,false,false,false,false,false,false,false,false];
  S.mute[i] = !S.mute[i];
  saveMute(S);
  renderMute();
  renderPad(i);
  toast("P"+(i+1)+" "+(S.mute[i] ? "음소거" : "음소거 해제"));
}
function renderMute(){
  for(var i=0;i<9;i++){
    var muted = !!(S.mute && S.mute[i]);
    var lb = labEls[i] && labEls[i].parentElement;
    if(lb) lb.classList.toggle("muted", muted);
    if(cellEls[i]) for(var s=0;s<16;s++) cellEls[i][s].classList.toggle("muted", muted);
  }
}
function renderSeqLabs(){
  for(var i=0;i<9;i++){
    if(!labEls[i]) continue;
    var inst = INST[S.pads[i].inst];
    labEls[i].textContent = inst ? inst.sh : "-";
    labEls[i].title = (inst ? inst.ko : "") + " (누르면 음소거)";
  }
}
function renderSeqAll(){
  for(var i=0;i<9;i++) for(var s=0;s<16;s++) syncStep(S.pat,i,s);
  renderSeqLabs();
  renderMute();
}
function syncStep(p,i,s){
  if(p !== S.pat) return;
  var c = cellEls[i] && cellEls[i][s];
  if(!c) return;
  var on = S.grid[p][i][s];
  c.classList.toggle("on", on);
  c.style.setProperty("--c", CATMAP[INST[S.pads[i].inst].cat].c);
  c.setAttribute("aria-pressed", on ? "true" : "false");
  c.setAttribute("aria-label", (i+1)+"번 패드 "+(s+1)+"스텝");
}
function toggleStep(i,s){
  var p = S.pat;
  S.grid[p][i][s] = !S.grid[p][i][s];
  saveStep(S,p,i,s);
  syncStep(p,i,s);
  if(S.grid[p][i][s] && !seq.playing){
    ensureAudio(); resumeAudio();
    if(sampler) sampler.trigger(S.pads[i], 0.8, null, i);
  }
}
function flashCell(p,i,s){
  if(p !== S.pat) return;
  var c = cellEls[i] && cellEls[i][s];
  if(!c) return;
  c.classList.add("now");
}
function setHead(s){
  if(s === lastAud) return;
  lastAud = s;
  for(var i=0;i<9;i++){
    var row = cellEls[i];
    if(!row) continue;
    for(var k=0;k<16;k++) row[k].classList.toggle("now", k===s);
  }
  for(var j=0;j<16;j++) if(headEls[j]) headEls[j].classList.toggle("beat", j===s || j%4===0);
}
function clearHead(){
  lastAud = -1;
  for(var i=0;i<9;i++){
    var row = cellEls[i];
    if(!row) continue;
    for(var k=0;k<16;k++) row[k].classList.remove("now");
  }
}
function clearPattern(){
  for(var i=0;i<9;i++) for(var s=0;s<16;s++){
    S.grid[S.pat][i][s] = false;
    saveStep(S,S.pat,i,s);
    syncStep(S.pat,i,s);
  }
  toast(PATS[S.pat]+" 패턴을 지웠어요");
}
function copyPattern(){
  var from = S.pat, to = (S.pat+1)%4;
  for(var i=0;i<9;i++) for(var s=0;s<16;s++){
    S.grid[to][i][s] = S.grid[from][i][s];
    saveStep(S,to,i,s);
  }
  S.pat = to; lsSet(LS+"pat", to);
  renderPatTabs(); renderSeqAll();
  toast(PATS[from]+" → "+PATS[to]+" 복사");
}

/* =========================================================
   8. song chain
   ========================================================= */
function buildSong(){
  var root = $("#songRow");
  root.innerHTML = "";
  for(var i=0;i<8;i++){
    (function(idx){
      var b = document.createElement("button");
      b.type = "button"; b.className = "slot"; b.dataset.slot = idx;
      b.addEventListener("click", function(){ cycleSlot(idx); });
      root.appendChild(b);
    })(i);
  }
  renderSong();
}
function cycleSlot(i){
  var v = S.chain[i];
  var next;
  if(v === null) next = 0;
  else if(v >= 3) next = null;
  else next = v+1;
  S.chain[i] = next;
  lsSet(keyChain(i), next===null ? "" : next);
  renderSong();
}
function renderSong(){
  $$(".slot", $("#songRow")).forEach(function(b,idx){
    var v = S.chain[idx];
    b.textContent = v===null ? "·" : PATS[v];
    b.classList.toggle("on", v!==null);
    b.classList.toggle("empty", v===null);
    b.classList.toggle("cur", seq.playing && S.song && seq.chainHas() && seq.chainPos===idx);
  });
  var btn = $("#songBtn");
  btn.textContent = (S.song && seq.chainHas()) ? "SONG 끄기" : "SONG 재생";
  btn.classList.toggle("warn", S.song && !seq.chainHas());
}

/* =========================================================
   9. meter & scope
   ========================================================= */
var meterEls = [[],[]];
var scopeCv = null, scopeCtx = null, scopeBuf = null, lvBuf = null;

function buildMeter(){
  var L = $("#mrowL"), R = $("#mrowR");
  L.innerHTML = ""; R.innerHTML = "";
  for(var i=0;i<14;i++){
    var a = document.createElement("i"); L.appendChild(a);
    var b = document.createElement("i"); R.appendChild(b);
  }
  meterEls = [Array.prototype.slice.call(L.children), Array.prototype.slice.call(R.children)];
}
function setupScope(){
  scopeCv = $("#scope");
  if(!scopeCv.getContext) return;
  scopeCtx = scopeCv.getContext("2d");
  resizeScope();
  window.addEventListener("resize", resizeScope);
}
function resizeScope(){
  if(!scopeCv || !scopeCtx) return;
  var dpr = Math.min(2, window.devicePixelRatio||1);
  var w = scopeCv.clientWidth || 300, h = scopeCv.clientHeight || 34;
  scopeCv.width = Math.round(w*dpr);
  scopeCv.height = Math.round(h*dpr);
  scopeCtx.setTransform(dpr,0,0,dpr,0,0);
}
function drawScope(){
  if(!scopeCtx) return;
  var w = scopeCv.clientWidth, h = scopeCv.clientHeight;
  var c = scopeCtx;
  c.clearRect(0,0,w,h);
  c.strokeStyle = "rgba(124,238,176,.16)";
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(0,h/2); c.lineTo(w,h/2); c.stroke();
  var anaL = fxChain && fxChain.analyserL;
  if(!anaL) return;
  if(!scopeBuf) scopeBuf = new Uint8Array(anaL.fftSize);
  anaL.getByteTimeDomainData(scopeBuf);
  c.strokeStyle = "rgba(124,238,176,.9)";
  c.lineWidth = 1.4;
  c.beginPath();
  var n = scopeBuf.length;
  for(var i=0;i<n;i++){
    var x = i/(n-1)*w;
    var y = h/2 + (scopeBuf[i]-128)/128*(h*0.44);
    if(i===0) c.moveTo(x,y); else c.lineTo(x,y);
  }
  c.stroke();
}
function meterLevel(ana){
  if(!ana) return 0;
  var sum = 0, i, v;
  if(ana.getFloatTimeDomainData){
    if(!lvBuf || !lvBuf.length || lvBuf.length !== ana.fftSize) lvBuf = new Float32Array(ana.fftSize);
    ana.getFloatTimeDomainData(lvBuf);
    for(i=0;i<lvBuf.length;i+=2){ v = lvBuf[i]; sum += v*v; }
  } else {
    if(!lvBuf || lvBuf.length !== ana.fftSize) lvBuf = new Uint8Array(ana.fftSize);
    ana.getByteTimeDomainData(lvBuf);
    for(i=0;i<lvBuf.length;i+=2){ v = (lvBuf[i]-128)/128; sum += v*v; }
  }
  return Math.sqrt(sum/(lvBuf.length/2));
}
function drawMeter(){
  if(!fxChain) return;
  paintMeter(meterEls[0], meterLevel(fxChain.analyserL));
  paintMeter(meterEls[1], meterLevel(fxChain.analyserR));
}
function paintMeter(segs, rms){
  if(!segs || !segs.length) return;
  var db = 20*Math.log10(rms + 1e-7);
  var frac = clamp((db + 46)/46, 0, 1);
  var lit = Math.round(frac*segs.length);
  for(var i=0;i<segs.length;i++){
    var on = i < lit;
    segs[i].className = on ? (i > segs.length-4 ? "hot" : "on") : "";
  }
}
function frame(){
  requestAnimationFrame(frame);
  if(document.hidden) return;
  if(seq.playing && ac) seq.drain(setHead);
  drawMeter();
  drawScope();
}

/* =========================================================
   10. export / import / WAV audio render
   ========================================================= */
async function exportWAV(mode){
  var b1 = $("#wavPatBtn"), b2 = $("#wavSongBtn"), st = $("#wavStatus");
  if(b1) b1.disabled = true;
  if(b2) b2.disabled = true;
  if(st) st.textContent = "오디오 렌더링 중…";
  try{
    var res = await renderToWav(S, mode, ac ? ac.sampleRate : 44100);
    var url = URL.createObjectURL(res.blob);
    var a = $("#wavDlBtn");
    if(a.dataset.blob){ try{ URL.revokeObjectURL(a.dataset.blob); }catch(e){} }
    var chain = S.chain.filter(function(v){ return v!==null; });
    var fname = (mode === "song" && chain.length > 0)
      ? "sample9-song-"+S.bpm+"bpm.wav"
      : "sample9-pat"+PATS[S.pat]+"-"+S.bpm+"bpm.wav";
    var mb = (res.size / (1024*1024)).toFixed(2);
    a.dataset.blob = url;
    a.href = url;
    a.download = fname;
    a.textContent = "WAV 다시 저장 ("+fname+" · "+mb+"MB)";
    a.style.display = "grid";
    a.click();
    if(st) st.textContent = res.duration.toFixed(1)+"초 · "+mb+" MB";
    toast("WAV 파일이 완성됐어요 ("+mb+"MB)");
  }catch(e){
    if(st) st.textContent = "렌더링 실패";
    toast("WAV 렌더링을 지원하지 않는 브라우저예요");
  }finally{
    if(b1) b1.disabled = false;
    if(b2) b2.disabled = false;
  }
}
function exportJSON(){
  var o = {
    app: "sample-9", v: 1, bpm: S.bpm, metro: S.metro, fx: S.fx, chain: S.chain,
    pads: S.pads.map(function(p){ return {inst:p.inst,pitch:p.pitch,att:+p.att.toFixed(3),rel:+p.rel.toFixed(2),vol:+p.vol.toFixed(2)}; }),
    patterns: S.grid.map(function(pat){
      return pat.map(function(row){
        return row.map(function(v){ return v?1:0; }).join("");
      });
    })
  };
  var txt = JSON.stringify(o, null, 1);
  $("#jsonBox").value = txt;
  try{
    var blob = new Blob([txt], {type:"application/json"});
    var url = URL.createObjectURL(blob);
    var a = $("#dlBtn");
    if(a.dataset.blob) { try{ URL.revokeObjectURL(a.dataset.blob); }catch(e){} }
    a.dataset.blob = url;
    a.href = url; a.textContent = "파일로 저장"; a.style.display = "block";
  }catch(e){}
  toast("곡 데이터를 만들었어요");
}
function importJSON(){
  var raw = $("#jsonBox").value.trim();
  if(!raw){ toast("먼저 데이터를 붙여넣어 주세요"); return; }
  var o;
  try { o = JSON.parse(raw); } catch(e){ toast("JSON 형식이 아니에요"); return; }
  if(!o || !o.pads || o.pads.length !== 9 || !o.patterns || o.patterns.length !== 4){
    toast("이 앱의 곡 데이터가 아니에요"); return;
  }
  var i,s,p;
  for(i=0;i<9;i++){
    var pd = o.pads[i];
    if(!pd || !INST[pd.inst]) continue;
    S.pads[i] = {inst:pd.inst, pitch:clamp(pd.pitch||0,-12,12), att:clamp(pd.att||0.004,0,0.4),
      rel:clamp(pd.rel||1,0.1,2.5), vol:clamp(pd.vol==null?0.9:pd.vol,0,1.3)};
    savePad(S,i);
  }
  for(p=0;p<4;p++) for(i=0;i<9;i++){
    var str = o.patterns[p] && o.patterns[p][i] ? String(o.patterns[p][i]) : "0";
    for(s=0;s<16;s++){
      S.grid[p][i][s] = str.charAt(s)==="1";
      saveStep(S,p,i,s);
    }
  }
  if(o.fx) ["rev","echo","lp","drive"].forEach(function(k){
    if(typeof o.fx[k] === "number"){ S.fx[k] = clamp(o.fx[k],0,1); lsSet(keyFx(k), S.fx[k]); }
  });
  if(typeof o.bpm === "number"){ S.bpm = clamp(Math.round(o.bpm),50,180); lsSet(LS+"bpm", S.bpm); }
  if(o.chain && o.chain.length===8) for(i=0;i<8;i++){
    var v = o.chain[i];
    S.chain[i] = (v===null||v===undefined) ? null : clamp(parseInt(v,10),0,3);
    lsSet(keyChain(i), S.chain[i]===null?"":S.chain[i]);
  }
  renderAllPads(); syncBpm(); syncFxKnobs(); applyFx();
  renderSeqAll(); renderPatTabs(); renderSong();
  toast("곡을 불러왔어요");
}

/* ---- 악기 뱅크 미리 렌더링 (재생이 끊기지 않게 나눠서) ---- */
function prerender(){
  if(!ac || !sampler) return;
  var list = INSTR.slice();
  function step(){
    if(!ac || !sampler) return;
    var inst = list.shift();
    if(!inst){ setStatus(); return; }
    try { sampler.get(inst.id); } catch(e){}
    setStatus();
    setTimeout(step, seq.playing ? 220 : 8);
  }
  setTimeout(step, 360);
}

/* =========================================================
   11. wiring & boot
   ========================================================= */
function wire(){
  $("#playBtn").addEventListener("click", function(){
    if(seq.playing) stopPlay(); else startPlay();
  });
  $("#recBtn").addEventListener("click", function(){
    seq.rec = !seq.rec;
    if(seq.rec && !seq.playing) startPlay();
    updatePlayUI();
    toast(seq.rec ? "녹음 켜짐 - 재생 중 패드를 두드려요" : "녹음 꺼짐");
  });
  $("#metroBtn").addEventListener("click", function(){
    S.metro = !S.metro;
    lsSet(LS+"metro", S.metro?"1":"0");
    updatePlayUI();
  });

  function holdRepeat(btn, fn){
    var to=null, iv=null;
    function end(){ clearTimeout(to); clearInterval(iv); to=iv=null; }
    btn.addEventListener("pointerdown", function(e){
      e.preventDefault(); fn();
      clearTimeout(to); clearInterval(iv);
      to = setTimeout(function(){ iv = setInterval(fn, 70); }, 420);
    });
    ["pointerup","pointerleave","pointercancel"].forEach(function(ev){
      btn.addEventListener(ev, end);
    });
  }
  holdRepeat($("#bpmUp"), function(){ setBpm(S.bpm+1); });
  holdRepeat($("#bpmDown"), function(){ setBpm(S.bpm-1); });

  $$(".mtab").forEach(function(t){
    t.addEventListener("click", function(){
      $$(".mtab").forEach(function(x){ x.classList.remove("on"); });
      t.classList.add("on");
      $$(".panel").forEach(function(p){
        p.classList.toggle("on", p.dataset.panel === t.dataset.tab);
      });
      if(t.dataset.tab === "fx") applyFx();
    });
  });

  var clearArmed = false, clearT = null;
  $("#clearBtn").addEventListener("click", function(){
    var b = $("#clearBtn");
    if(!clearArmed){
      clearArmed = true; clearT = setTimeout(function(){ clearArmed=false; b.textContent="패턴 지우기"; }, 2600);
      b.textContent = "한 번 더 누르면 지워요"; b.classList.add("warn");
      return;
    }
    clearTimeout(clearT); clearArmed = false;
    b.textContent = "패턴 지우기"; b.classList.remove("warn");
    clearPattern();
  });
  $("#copyBtn").addEventListener("click", copyPattern);

  $("#songBtn").addEventListener("click", function(){
    S.song = !S.song;
    lsSet(LS+"song", S.song?"1":"0");
    if(S.song && !seq.chainHas()) toast("아래 칸을 눌러 패턴을 넣어 주세요");
    renderSong();
    if(seq.playing){ stopPlay(); startPlay(); }
  });
  $("#clearSongBtn").addEventListener("click", function(){
    for(var i=0;i<8;i++){ S.chain[i]=null; lsSet(keyChain(i),""); }
    renderSong(); toast("체인을 비웠어요");
  });
  $("#wavPatBtn").addEventListener("click", function(){ exportWAV("pat"); });
  $("#wavSongBtn").addEventListener("click", function(){ exportWAV("song"); });
  $("#expBtn").addEventListener("click", exportJSON);
  $("#impBtn").addEventListener("click", importJSON);

  document.addEventListener("pointerdown", function(){ ensureAudio(); resumeAudio(); }, {passive:true});

  window.addEventListener("keydown", function(e){
    var tag = (e.target && e.target.tagName) || "";
    if(tag === "TEXTAREA" || tag === "INPUT") return;
    if(e.code === "Space"){ e.preventDefault(); if(seq.playing) stopPlay(); else startPlay(); return; }
    if(e.key >= "1" && e.key <= "9"){
      var i = parseInt(e.key,10)-1;
      selectPad(i); hitPad(i, 0.9);
    }
  });
}

function boot(){
  loadState(S);
  buildPads();
  buildPadKnobs();
  buildFxKnobs();
  buildKits();
  buildCats();
  buildList();
  buildPatTabs();
  buildSeq();
  buildSong();
  buildMeter();
  setupScope();
  wire();

  renderAllPads();
  renderInspector();
  syncBpm();
  syncFxKnobs();
  renderPatTabs();
  renderSeqAll();
  renderSong();
  highlightKit(parseInt(lsGet(LS+"kit","0"),10)||0);
  updatePlayUI();
  frame();
}

if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

/* light test hook (harmless) */
window.__s9 = {
  S: S, INSTR: INSTR, INST: INST, seq: seq,
  toggleMute: toggleMute,
  renderToWav: function(mode){ return renderToWav(S, mode || "pat", 44100); },
  getBank: function(id){ return sampler ? sampler.get(id) : null; },
  hitPad: hitPad, startPlay: startPlay, stopPlay: stopPlay,
  trigger: function(i, vel, when){ if(sampler) sampler.trigger(S.pads[i], vel, when, i); },
  assignTo: assignTo, audition: audition,
  isPlaying: function(){ return seq.playing; },
  bankCount: function(){ return sampler ? sampler.count : 0; },
  level: function(){
    if(!fxChain) return [0,0];
    return [+meterLevel(fxChain.analyserL).toFixed(4), +meterLevel(fxChain.analyserR).toFixed(4)];
  },
  fx: function(){ return S.fx; },
  setFx: function(k,v){ S.fx[k]=v; applyFx(); },
  nodes: function(){ return fxChain ? fxChain.nodes() : null; },
  bench: function(id){ if(!sampler) return null; sampler.reset(id); var t = performance.now(); sampler.get(id); return +(performance.now()-t).toFixed(1); },
  bankDump: function(){
    if(!sampler) return [];
    return INSTR.map(function(inst){
      var b = sampler.get(inst.id);
      if(!b) return {id:inst.id, dur:0, peak:0};
      var d = b.getChannelData(0), pk = 0;
      for(var i=0;i<d.length;i+=7){ var a = Math.abs(d[i]); if(a>pk) pk = a; }
      return {id:inst.id, dur:+b.duration.toFixed(3), peak:+pk.toFixed(3)};
    });
  }
};
