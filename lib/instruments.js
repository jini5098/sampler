/**
 * lib/instruments.js
 * 46종 악기 라이브러리(카테고리·키트·패턴 정의) + DSP 합성 엔진.
 * 각 악기는 화면에 처음 올라올 때 한 번만 Float32 샘플로 렌더링되어
 * AudioBuffer 로 캐시되고, 이후에는 버퍼 재생만 하므로 가볍습니다.
 */

/* =========================================================
   1. sound bank definition
   ========================================================= */
export const CATS = [
  {id:"drum",  ko:"드럼·퍼커션", en:"DRUM",  c:"#b95a44"},
  {id:"bass",  ko:"베이스",       en:"BASS",  c:"#6f74a8"},
  {id:"keys",  ko:"건반·신스",    en:"KEY",   c:"#a8853f"},
  {id:"pluck", ko:"기타·플럭",    en:"PLUCK", c:"#4f8a6c"},
  {id:"orch",  ko:"브라스·오케스트라", en:"ORCH", c:"#9d6a7f"},
  {id:"fx",    ko:"보컬·FX",      en:"VOICE", c:"#4b8a94"}
];
export const CATMAP = {};
CATS.forEach(function(c){ CATMAP[c.id]=c; });

/* id, ko, sh(pad), en, cat, hz, dur, peak */
export const INSTR = [
  {id:"kickAc",   ko:"어쿠스틱 킥",      sh:"킥",       en:"ACOUSTIC KICK", cat:"drum",  hz:55,    d:1.0, g:0.95, gen:gKickAc},
  {id:"kick808",  ko:"808 킥",           sh:"808킥",   en:"808 KICK",      cat:"drum",  hz:55,    d:1.9, g:0.92, gen:gKick808},
  {id:"snare",    ko:"스네어",           sh:"스네어",   en:"SNARE",         cat:"drum",  hz:190,   d:0.7, g:0.88, gen:gSnare},
  {id:"clap",     ko:"클랩",             sh:"클랩",     en:"CLAP",          cat:"drum",  hz:1000,  d:0.6, g:0.86, gen:gClap},
  {id:"hatC",     ko:"클로즈드 햇",      sh:"클로즈햇", en:"CLOSED HAT",    cat:"drum",  hz:8000,  d:0.35,g:0.72, gen:gHatC},
  {id:"hatO",     ko:"오픈 햇",          sh:"오픈햇",   en:"OPEN HAT",      cat:"drum",  hz:7000,  d:1.0, g:0.66, gen:gHatO},
  {id:"crash",    ko:"크래시 심벌",      sh:"크래시",   en:"CRASH",         cat:"drum",  hz:6000,  d:2.6, g:0.56, gen:gCrash},
  {id:"ride",     ko:"라이드 심벌",      sh:"라이드",   en:"RIDE",          cat:"drum",  hz:7000,  d:2.2, g:0.56, gen:gRide},
  {id:"tom",      ko:"톰",               sh:"톰",       en:"TOM",           cat:"drum",  hz:150,   d:0.9, g:0.85, gen:gTom},
  {id:"cowbell",  ko:"카우벨",           sh:"카우벨",   en:"COWBELL",       cat:"drum",  hz:540,   d:0.6, g:0.62, gen:gCowbell},
  {id:"shaker",   ko:"셰이커",           sh:"셰이커",   en:"SHAKER",        cat:"drum",  hz:6500,  d:0.4, g:0.52, gen:gShaker},

  {id:"sub808",   ko:"808 서브 베이스",  sh:"808서브", en:"808 SUB",       cat:"bass",  hz:55,    d:1.7, g:0.95, gen:gSub808},
  {id:"fingerBass",ko:"핑거 베이스",     sh:"핑거",en:"FINGER BASS",  cat:"bass",  hz:82.41, d:1.3, g:0.90, gen:gFingerBass},
  {id:"slapBass", ko:"슬랩 베이스",      sh:"슬랩",en:"SLAP BASS",    cat:"bass",  hz:82.41, d:1.1, g:0.90, gen:gSlapBass},
  {id:"upright",  ko:"업라이트 베이스",  sh:"업라이트", en:"UPRIGHT",       cat:"bass",  hz:65.41, d:1.5, g:0.92, gen:gUpright},
  {id:"pluckBass",ko:"플럭 베이스",      sh:"플럭",en:"PLUCK BASS",   cat:"bass",  hz:82.41, d:0.9, g:0.88, gen:gPluckBass},
  {id:"reese",    ko:"리즈 베이스",      sh:"리즈",     en:"REESE",         cat:"bass",  hz:55,    d:1.3, g:0.80, gen:gReese},

  {id:"piano",    ko:"그랜드 피아노",    sh:"피아노",   en:"GRAND PIANO",   cat:"keys",  hz:261.63,d:3.1, g:0.95, gen:gPiano},
  {id:"rhodes",   ko:"Rhodes 일렉피아노",sh:"로즈",     en:"RHODES EP",     cat:"keys",  hz:261.63,d:2.7, g:0.88, gen:gRhodes},
  {id:"wurli",    ko:"워리 피아노",      sh:"워리",     en:"WURLI EP",      cat:"keys",  hz:196,   d:2.2, g:0.88, gen:gWurli},
  {id:"harpsi",   ko:"하프시코드",       sh:"하프시",   en:"HARPSICHORD",   cat:"keys",  hz:261.63,d:1.9, g:0.70, gen:gHarpsi},
  {id:"organ",    ko:"드로바 오르간",    sh:"오르간",   en:"DRAWBAR ORGAN", cat:"keys",  hz:261.63,d:2.7, g:0.70, gen:gOrgan},
  {id:"leadSaw",  ko:"아날로그 리드",    sh:"리드",     en:"SAW LEAD",      cat:"keys",  hz:220,   d:1.5, g:0.74, gen:gLeadSaw},
  {id:"supersaw", ko:"슈퍼 소우",        sh:"수퍼소우", en:"SUPERSAW",      cat:"keys",  hz:220,   d:1.9, g:0.64, gen:gSupersaw},
  {id:"fmBell",   ko:"FM 벨",            sh:"FM벨",     en:"FM BELL",       cat:"keys",  hz:440,   d:2.5, g:0.60, gen:gFmBell},
  {id:"warmPad",  ko:"웜 패드",          sh:"웜패드",   en:"WARM PAD",      cat:"keys",  hz:174.61,d:3.3, g:0.55, gen:gWarmPad},

  {id:"guitarN",  ko:"나일론 기타",      sh:"나일론",en:"NYLON GTR",    cat:"pluck", hz:196,   d:2.1, g:0.82, gen:gGuitarN},
  {id:"guitarE",  ko:"일렉 기타",        sh:"일렉기타", en:"ELECTRIC GTR",  cat:"pluck", hz:164.81,d:2.3, g:0.76, gen:gGuitarE},
  {id:"uke",      ko:"우쿨렐레",         sh:"우쿨렐레", en:"UKULELE",       cat:"pluck", hz:392,   d:1.4, g:0.70, gen:gUke},
  {id:"harp",     ko:"하프",             sh:"하프",     en:"HARP",          cat:"pluck", hz:261.63,d:2.7, g:0.70, gen:gHarp},
  {id:"kalimba",  ko:"칼림바",           sh:"칼림바",   en:"KALIMBA",       cat:"pluck", hz:523.25,d:1.2, g:0.66, gen:gKalimba},
  {id:"marimba",  ko:"마림바",           sh:"마림바",   en:"MARIMBA",       cat:"pluck", hz:392,   d:1.0, g:0.70, gen:gMarimba},
  {id:"pluckSyn", ko:"신스 플럭",        sh:"신스플럭", en:"SYNTH PLUCK",   cat:"pluck", hz:330,   d:1.0, g:0.66, gen:gPluckSyn},

  {id:"trumpet",  ko:"트럼펫",           sh:"트럼펫",   en:"TRUMPET",       cat:"orch",  hz:293.66,d:1.5, g:0.66, gen:gTrumpet},
  {id:"horn",     ko:"프렌치 호른",      sh:"호른",     en:"FRENCH HORN",   cat:"orch",  hz:220,   d:1.9, g:0.60, gen:gHorn},
  {id:"strings",  ko:"스트링 앙상블",    sh:"스트링",   en:"STRINGS",       cat:"orch",  hz:196,   d:2.3, g:0.66, gen:gStrings},
  {id:"cello",    ko:"첼로",             sh:"첼로",     en:"CELLO",         cat:"orch",  hz:130.81,d:2.3, g:0.68, gen:gCello},
  {id:"flute",    ko:"플루트",           sh:"플루트",   en:"FLUTE",         cat:"orch",  hz:523.25,d:1.7, g:0.56, gen:gFlute},
  {id:"timpani",  ko:"팀파니",           sh:"팀파니",   en:"TIMPANI",       cat:"orch",  hz:65.41, d:2.5, g:0.88, gen:gTimpani},
  {id:"orchHit",  ko:"오케스트라 히트",  sh:"오케히트", en:"ORCH HIT",      cat:"orch",  hz:220,   d:1.3, g:0.62, gen:gOrchHit},

  {id:"vocalAh",  ko:"보컬 '아'",        sh:"보컬아",   en:"VOCAL AH",      cat:"fx",    hz:220,   d:1.7, g:0.56, gen:gVocalAh},
  {id:"choir",    ko:"코러스 '오'",      sh:"코러스",   en:"CHOIR OH",      cat:"fx",    hz:174.61,d:2.5, g:0.56, gen:gChoir},
  {id:"riser",    ko:"라이저",           sh:"라이저",   en:"RISER",         cat:"fx",    hz:220,   d:1.9, g:0.50, gen:gRiser},
  {id:"impact",   ko:"임팩트",           sh:"임팩트",   en:"IMPACT",        cat:"fx",    hz:55,    d:2.3, g:0.85, gen:gImpact},
  {id:"siren",    ko:"사이렌",           sh:"사이렌",   en:"SIREN",         cat:"fx",    hz:700,   d:1.5, g:0.46, gen:gSiren},
  {id:"vinyl",    ko:"바이닐 노이즈",    sh:"바이닐",   en:"VINYL",         cat:"fx",    hz:1000,  d:1.3, g:0.34, gen:gVinyl}
];
export const INST = {};
INSTR.forEach(function(i){ INST[i.id]=i; });

export const KITS = [
  {ko:"Lo-Fi Chill", bpm:74,
   pads:["kickAc","snare","hatC","rhodes","upright","guitarN","warmPad","vinyl","kalimba"],
   fx:{rev:0.34, echo:0.22, lp:0.62, drive:0.16},
   demo:["x.......x..x....","....x.......x...","..x...x...x...x.","x...x...x...x...","x.......x...x...","........x.......","x...............","x...............","....x...x...x..."]},
  {ko:"Hip-Hop 808", bpm:86,
   pads:["kick808","snare","hatC","clap","sub808","rhodes","cowbell","fmBell","hatO"],
   fx:{rev:0.22, echo:0.30, lp:0.86, drive:0.22},
   demo:["x.....x...x.....","....x.......x...","x.x.x.x.x.x.x.x.","....x.......x...","x.....x...x...x.","x.......x.......","............x...","..........x.....","......x.......x."]},
  {ko:"Future Synth", bpm:124,
   pads:["kick808","clap","hatC","hatO","reese","leadSaw","supersaw","fmBell","riser"],
   fx:{rev:0.30, echo:0.38, lp:0.95, drive:0.20},
   demo:["x...x...x...x...","....x.......x...","..x...x...x...x.","......x.......x.","x..x..x.x..x..x.","....x.......x...","x...............","..x...x...x...x.","...............x"]},
  {ko:"Band Acoustic", bpm:96,
   pads:["kickAc","snare","shaker","tom","upright","guitarN","piano","strings","timpani"],
   fx:{rev:0.40, echo:0.14, lp:0.78, drive:0.10},
   demo:["x.......x.......","....x.......x...","..x...x...x...x.","..............x.","x...x...x...x...","x...x...x...x...","....x.......x...","x...............","x..............."]}
];
export const PATS = ["A","B","C","D"];

/* =========================================================
   2. DSP render engine  (samples are rendered once, then played
      back as buffers — exactly how a hardware sampler works)
   ========================================================= */
export let SRATE = 44100;
export function setSampleRate(sr){ SRATE = sr; }


/* fast sine table (saves a lot of Math.sin calls while the bank renders) */
var SINN = 4096, SINT = (function(){
  var t = new Float32Array(SINN+1);
  for(var i=0;i<=SINN;i++) t[i] = Math.sin(i/SINN*2*Math.PI);
  return t;
})();
function fsin(ph){
  var x = ph*(SINN/(2*Math.PI));
  x = x - Math.floor(x/SINN)*SINN;
  var i0 = x|0, fr = x-i0;
  return SINT[i0] + (SINT[i0+1]-SINT[i0])*fr;
}

function BQ(type,f,q,gainDb){
  var sr = SRATE;
  f = Math.min(f, sr*0.45); f = Math.max(f, 10);
  var w0 = 2*Math.PI*f/sr, cw = Math.cos(w0), sw = Math.sin(w0);
  q = Math.max(0.2, q||0.707);
  var al = sw/(2*q), b0,b1,b2,a0,a1,a2;
  if(type==="lp"){ b0=(1-cw)/2; b1=1-cw; b2=(1-cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }
  else if(type==="hp"){ b0=(1+cw)/2; b1=-(1+cw); b2=(1+cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }
  else if(type==="bp"){ b0=al; b1=0; b2=-al; a0=1+al; a1=-2*cw; a2=1-al; }
  else { var A=Math.pow(10,(gainDb||0)/40);
    b0=1+al*A; b1=-2*cw; b2=1-al*A; a0=1+al/A; a1=-2*cw; a2=1-al/A; }
  this.b0=b0/a0; this.b1=b1/a0; this.b2=b2/a0; this.a1=a1/a0; this.a2=a2/a0;
  this.x1=0;this.x2=0;this.y1=0;this.y2=0;
}
BQ.prototype.p = function(x){
  var y = this.b0*x + this.b1*this.x1 + this.b2*this.x2 - this.a1*this.y1 - this.a2*this.y2;
  this.x2=this.x1; this.x1=x; this.y2=this.y1; this.y1=y; return y;
};
function mkFilters(spec){
  if(!spec) return [];
  return spec.map(function(s){
    var p = s.split(":");
    return new BQ(p[0], parseFloat(p[1]), parseFloat(p[2]||"0.7"), parseFloat(p[3]||"0"));
  });
}

/* sine partial with exponential decay (rotator based, fast) */
function tone(L,t0,f,amp,decay,o){
  o = o||{};
  var n0 = Math.floor(t0*SRATE);
  if(n0>=L.length) return;
  var atk = Math.max(0.0006, o.attack==null?0.0025:o.attack);
  var life = atk + decay*6.5 + 0.01;
  var len = Math.min(L.length-n0, Math.ceil(life*SRATE));
  if(len<=0) return;
  var w = 2*Math.PI*f/SRATE;
  var c = Math.cos(w), s = Math.sin(w);
  var ph = o.phase||0;
  var x = Math.sin(ph), y = Math.cos(ph);
  var nA = Math.max(1, Math.floor(atk*SRATE));
  var dk = Math.exp(-1/(Math.max(0.008,decay)*SRATE));
  var g = amp/nA, i;
  for(i=0;i<len;i++){
    L[n0+i] += g*x;
    if(i<nA){ g += amp/nA; }
    else { g *= dk; }
    var nx = x*c + y*s; y = y*c - x*s; x = nx;
  }
}

/* sine partial with vibrato */
function toneV(L,t0,f,amp,decay,o){
  o = o||{};
  var n0 = Math.floor(t0*SRATE);
  if(n0>=L.length) return;
  var atk = Math.max(0.0008, o.attack==null?0.01:o.attack);
  var life = atk + decay*5.5 + 0.02;
  var len = Math.min(L.length-n0, Math.ceil(life*SRATE));
  var nA = Math.max(1,Math.floor(atk*SRATE));
  var dk = Math.exp(-1/(Math.max(0.01,decay)*SRATE));
  var vib = o.vib||0, vhz = o.vhz||5, vdel = o.vdelay==null?0.16:o.vdelay;
  var g = amp/nA, ph = o.phase||0, i;
  var w = 2*Math.PI/SRATE;
  for(i=0;i<len;i++){
    var t = i/SRATE;
    var vd = vib>0 ? Math.min(1, Math.max(0,(t-vdel)/0.25)) : 0;
    var fr = f*(1 + vib*vd*fsin(2*Math.PI*vhz*t));
    ph += w*fr;
    L[n0+i] += g*fsin(ph);
    if(i<nA) g += amp/nA; else g *= dk;
  }
}

/* noise layer with filters + envelope */
function noiseLayer(L,t0,dur,amp,spec,o){
  o = o||{};
  var n0 = Math.floor(t0*SRATE);
  if(n0>=L.length) return;
  var n = Math.min(L.length-n0, Math.ceil(dur*SRATE));
  var bq = mkFilters(spec);
  var atk = Math.max(0.0004, o.attack==null?0.001:o.attack);
  var nA = Math.max(1,Math.floor(atk*SRATE));
  var dk = Math.exp(-1/(Math.max(0.004, o.decay==null?dur:o.decay)*SRATE));
  var g = amp/nA, i, k;
  var am = o.am||0, amHz = o.amHz||30;
  for(i=0;i<n;i++){
    var x = Math.random()*2-1;
    for(k=0;k<bq.length;k++) x = bq[k].p(x);
    if(am) x *= (1 - am*0.5 + am*0.5*Math.sin(2*Math.PI*amHz*i/SRATE));
    L[n0+i] += g*x;
    if(i<nA) g += amp/nA; else g *= dk;
  }
}

/* pitched sweep (kick body, tom, timpani) */
function sweep(L,t0,f0,f1,dur,amp,o){
  o = o||{};
  var n0 = Math.floor(t0*SRATE);
  if(n0>=L.length) return;
  var n = Math.min(L.length-n0, Math.ceil(dur*SRATE));
  var glide = o.glide||0.03;
  var atk = Math.max(0.0004,o.attack==null?0.001:o.attack);
  var nA = Math.max(1,Math.floor(atk*SRATE));
  var dk = Math.exp(-1/(Math.max(0.008,o.decay||dur)*SRATE));
  var g = amp/nA, ph = 0, i;
  for(i=0;i<n;i++){
    var t = i/SRATE;
    var f = f1 + (f0-f1)*Math.exp(-t/glide);
    ph += 2*Math.PI*f/SRATE;
    L[n0+i] += g*Math.sin(ph);
    if(i<nA) g += amp/nA; else g *= dk;
  }
}

/* Karplus-Strong plucked string */
function ks(L,t0,f,dur,amp,o){
  o = o||{};
  var n0 = Math.floor(t0*SRATE);
  if(n0>=L.length) return;
  var n = Math.min(L.length-n0, Math.ceil(dur*SRATE));
  var N = Math.max(2, Math.round(SRATE/f));
  var ring = new Float32Array(N), prev = 0, i;
  var br = o.bright==null?0.6:o.bright;
  for(i=0;i<N;i++){
    var w = Math.random()*2-1;
    prev += (w-prev)*br;
    ring[i] = prev;
  }
  var m = 0; for(i=0;i<N;i++) m += ring[i]; m/=N;
  for(i=0;i<N;i++) ring[i] -= m;
  var damp = o.damp==null?0.9975:o.damp;
  var idx = 0;
  for(i=0;i<n;i++){
    var cur = ring[idx], nx = ring[(idx+1)%N];
    ring[idx] = (cur+nx)*0.5*damp;
    L[n0+i] += cur*amp;
    idx = (idx+1)%N;
  }
}

/* time-varying low-pass: the filter envelope that gives plucks and brass their bite */
function filtSweep(L,t0,dur,f0,f1,tc,q){
  var n0 = Math.floor(t0*SRATE);
  var n = Math.min(L.length-n0, Math.ceil(dur*SRATE));
  var low = 0, band = 0, i;
  var damp = 1/Math.max(0.5, q||0.9);
  for(i=0;i<n;i++){
    var t = i/SRATE;
    var fc = f1 + (f0-f1)*Math.exp(-t/(tc||0.08));
    var f = 2*fsin(Math.PI*Math.min(fc, SRATE*0.44)/SRATE);
    low += f*band;
    var high = L[n0+i] - low - damp*band;
    band += f*high;
    L[n0+i] = low;
  }
}
/* filter a region in place */
function filtRegion(L,t0,dur,spec){
  var n0 = Math.floor(t0*SRATE);
  var n = Math.min(L.length-n0, Math.ceil(dur*SRATE));
  var bq = mkFilters(spec), i, k;
  for(i=0;i<n;i++){
    var x = L[n0+i];
    for(k=0;k<bq.length;k++) x = bq[k].p(x);
    L[n0+i] = x;
  }
}
function ampMod(L,hz,depth,t0,dur){
  var n0 = Math.floor((t0||0)*SRATE);
  var n = Math.min(L.length-n0, Math.ceil((dur||L.length/SRATE)*SRATE));
  for(var i=0;i<n;i++){
    L[n0+i] *= (1 - depth*0.5 + depth*0.5*Math.sin(2*Math.PI*hz*i/SRATE));
  }
}
function drive(L,amt){
  if(!amt) return;
  var k = 1 + amt*3;   // unity small-signal gain: only the loud part is squashed
  for(var i=0;i<L.length;i++) L[i] = Math.tanh(L[i]*k)/k;
}
function formantGain(f,fs){
  var g = 0;
  for(var i=0;i<fs.length;i++){
    var d = (f-fs[i][0])/(fs[i][2]||200);
    g += fs[i][1]/(1+d*d);
  }
  return g;
}
/* additive voice shaped by vowel formants (brass, voice, strings body) */
function formantVoice(L,f0,o){
  o = o||{};
  var maxH = Math.min(o.maxH||24, Math.floor(SRATE*0.42/f0));
  var roll = o.roll||0.7, amp = o.amp||0.5, dec = o.decay||1.2;
  for(var n=1;n<=maxH;n++){
    var f = f0*n;
    var a = (o.flat?1:formantGain(f,o.formants||[[700,1,180]])) / Math.pow(n,roll);
    if(a < 0.0015) continue;
    var opt = {
      attack:(o.attack||0.05)*(0.85+Math.random()*0.3),
      phase:Math.random()*6.28
    };
    if(o.vib && n <= 6){          // vibrato only where it is heard
      opt.vib = o.vib; opt.vhz = o.vhz; opt.vdelay = o.vdelay;
      toneV(L,0,f,amp*a,dec/Math.pow(n,0.22),opt);
    } else {
      tone(L,0,f,amp*a,dec/Math.pow(n,0.22),opt);
    }
  }
}
/* detuned saw stack (synth) */
function sawStack(L,f0,o){
  o = o||{};
  var layers = o.layers||3, maxH = o.maxH||12, amp = o.amp||0.4, dec = o.decay||1.2;
  var det = o.detune||0.006, cut = o.roll||1.0;
  for(var l=0;l<layers;l++){
    var d = 1 + (l-(layers-1)/2)*det;
    var ph = Math.random()*6.28, la = amp*(0.75+Math.random()*0.5);
    for(var n=1;n<=maxH;n++){
      var f = f0*d*n;
      if(f > SRATE*0.44) break;
      tone(L,0,f,la/Math.pow(n,cut),dec/Math.pow(n,0.16),{
        attack:(o.attack||0.01)*(0.8+Math.random()*0.5), phase:ph+n
      });
    }
  }
}

/* ---- drum voices ---- */
function gKickAc(L){
  noiseLayer(L,0,0.05,0.55,["bp:3400:0.9","hp:900"],{attack:0.0002,decay:0.007});
  sweep(L,0,128,50,0.62,0.95,{glide:0.032,decay:0.28,attack:0.0008});
  tone(L,0,98,0.24,0.10,{attack:0.0008});
  tone(L,0,46,0.30,0.40);
  drive(L,0.30);
}
function gKick808(L){
  noiseLayer(L,0,0.02,0.20,["bp:4200:1.1"],{attack:0.0002,decay:0.003});
  sweep(L,0,240,44,1.6,1.0,{glide:0.020,decay:0.85,attack:0.0012});
  tone(L,0,44,0.34,1.25);
  drive(L,0.55);
}
function gSnare(L){
  tone(L,0,185,0.40,0.13,{attack:0.0006});
  tone(L,0,330,0.26,0.09,{attack:0.0006});
  tone(L,0,468,0.15,0.06,{attack:0.0006});
  noiseLayer(L,0,0.26,0.60,["bp:1900:0.7","hp:480"],{attack:0.0004,decay:0.12});
  noiseLayer(L,0,0.10,0.32,["hp:5200"],{attack:0.0003,decay:0.048});
  noiseLayer(L,0,0.22,0.26,["bp:7600:1.5"],{attack:0.001,decay:0.085});
  drive(L,0.16);
}
function gClap(L){
  var offs = [0,0.0095,0.0195,0.0305];
  for(var k=0;k<4;k++){
    noiseLayer(L,offs[k],0.045,0.52-k*0.05,["bp:1250:1.5","hp:450"],{attack:0.0004,decay:0.009});
  }
  noiseLayer(L,0.0305,0.30,0.30,["bp:1100:1.1","hp:400"],{attack:0.001,decay:0.12});
  filtRegion(L,0,0.4,["hp:350","lp:9000:0.7"]);
}
function metal(L,t0,base,ratios,amp,decay){
  for(var i=0;i<ratios.length;i++){
    tone(L,t0,base*ratios[i],amp/(1+i*0.32),decay*(1-i*0.055),
      {attack:0.0004, phase:Math.random()*6.28});
  }
}
function gHatC(L){
  metal(L,0,3560,[1,1.34,1.71,2.05,2.44,2.85,3.3],0.15,0.05);
  noiseLayer(L,0,0.13,0.60,["hp:7800","bp:11200:0.7"],{attack:0.0002,decay:0.022});
  filtRegion(L,0,0.2,["hp:7000","peak:10500:0.9:+2"]);
}
function gHatO(L){
  metal(L,0,3240,[1,1.34,1.71,2.05,2.44,2.85,3.3],0.13,0.5);
  noiseLayer(L,0,0.95,0.46,["hp:7200","bp:10400:0.6"],{attack:0.0003,decay:0.28});
  filtRegion(L,0,1.0,["hp:6000"]);
}
function gCrash(L){
  metal(L,0,1240,[1,1.34,1.72,2.11,2.63,3.16,3.81,4.52,5.31,6.19],0.12,2.1);
  noiseLayer(L,0,2.4,0.40,["hp:4200","bp:7800:0.5"],{attack:0.001,decay:1.35});
  noiseLayer(L,0,0.5,0.30,["hp:9000"],{attack:0.0006,decay:0.18});
  filtRegion(L,0,2.5,["hp:3000","peak:5200:0.8:+2"]);
}
function gRide(L){
  metal(L,0,1500,[1,1.41,1.89,2.37,2.96,3.6,4.4,5.2],0.13,1.8);
  tone(L,0,2620,0.18,0.55,{attack:0.0006});
  tone(L,0,3940,0.10,0.30,{attack:0.0006});
  noiseLayer(L,0,1.0,0.22,["hp:8200"],{attack:0.002,decay:0.45});
  filtRegion(L,0,2.1,["hp:2400","peak:3000:1.2:+3"]);
}
function gTom(L){
  sweep(L,0,215,104,0.62,0.85,{glide:0.055,decay:0.30});
  tone(L,0,168,0.22,0.16);
  noiseLayer(L,0,0.09,0.30,["bp:900:1.2","hp:300"],{attack:0.0004,decay:0.028});
  drive(L,0.18);
}
function gCowbell(L){
  tone(L,0,540,0.34,0.30,{attack:0.0005});
  tone(L,0,802,0.26,0.24,{attack:0.0005});
  tone(L,0,1618,0.09,0.07);
  noiseLayer(L,0,0.02,0.22,["hp:3200"],{attack:0.0003,decay:0.003});
  filtRegion(L,0,0.45,["bp:1150:0.9","hp:380"]);
}
function gShaker(L){
  noiseLayer(L,0,0.18,0.55,["bp:6800:1.6","hp:3200"],{attack:0.005,decay:0.042});
  noiseLayer(L,0.026,0.10,0.22,["bp:9200:2"],{attack:0.004,decay:0.026});
  filtRegion(L,0,0.3,["hp:2600"]);
}

/* ---- bass ---- */
function gSub808(L){
  sweep(L,0,120,55,1.5,0.95,{glide:0.014,decay:0.75,attack:0.002});
  tone(L,0,55,0.30,1.1);
  noiseLayer(L,0,0.02,0.10,["bp:3000:1.4"],{attack:0.0003,decay:0.003});
  drive(L,0.35);
}
function gFingerBass(L){
  ks(L,0,82.41,1.2,0.85,{bright:0.35,damp:0.9972});
  noiseLayer(L,0,0.04,0.20,["bp:1500:1.2"],{attack:0.0004,decay:0.008});
  filtRegion(L,0,1.25,["peak:110:1.2:+3"]);
  filtSweep(L,0,1.25,2800,520,0.075,1.1);
  drive(L,0.22);
}
function gSlapBass(L){
  ks(L,0,82.41,1.0,0.7,{bright:0.9,damp:0.997});
  noiseLayer(L,0,0.05,0.34,["bp:2600:1.6","hp:900"],{attack:0.0003,decay:0.010});
  tone(L,0,164.8,0.20,0.22,{attack:0.002});
  filtRegion(L,0,1.05,["hp:70"]);
  filtSweep(L,0,1.05,7000,760,0.045,1.5);
  drive(L,0.30);
}
function gUpright(L){
  ks(L,0,65.41,1.4,0.9,{bright:0.3,damp:0.9975});
  noiseLayer(L,0,0.06,0.18,["bp:900:1.4"],{attack:0.0005,decay:0.012});
  filtRegion(L,0,1.45,["peak:95:1.4:+4"]);
  filtSweep(L,0,1.45,2200,420,0.09,0.95);
  drive(L,0.18);
}
function gPluckBass(L){
  sawStack(L,82.41,{layers:2,maxH:8,amp:0.42,decay:0.45,detune:0.004,roll:1.05,attack:0.004});
  tone(L,0,82.41,0.35,0.45,{attack:0.004});
  filtRegion(L,0,0.9,["lp:1200:1.2","peak:160:1.1:+2"]);
  drive(L,0.2);
}
function gReese(L){
  sawStack(L,55,{layers:2,maxH:10,amp:0.32,decay:1.1,detune:0.012,roll:1.1,attack:0.02});
  tone(L,0,55,0.35,1.0,{attack:0.02});
  filtRegion(L,0,1.25,["lp:520:2.0"]);
}

/* ---- keys ---- */
function gPiano(L){
  var f0 = 261.63, B = 0.00038, maxN = 15;
  for(var n=1;n<=maxN;n++){
    var f = f0*n*Math.sqrt(1+B*n*n);
    if(f > SRATE*0.44) break;
    var a = Math.pow(n,-0.82);
    var d = 2.0/Math.pow(n,0.52);
    tone(L,0,f*0.9994,a*0.55,d,{attack:0.0035,phase:Math.random()*6.28});
    tone(L,0,f*1.0006,a*0.42,d*0.97,{attack:0.0045,phase:Math.random()*6.28});
  }
  noiseLayer(L,0,0.05,0.15,["bp:2400:0.7","hp:800"],{attack:0.0003,decay:0.011});
  filtRegion(L,0,3.05,["lp:6400:0.7","peak:260:1.1:+4","hp:40"]);
}
function gRhodes(L){
  var f0 = 261.63;
  var parts = [[1,0.55,1.7],[2.01,0.30,1.15],[3.02,0.17,0.75],[4.03,0.10,0.5],[6.1,0.055,0.3],[8.4,0.04,0.14]];
  parts.forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.004,phase:Math.random()*6.28});
  });
  noiseLayer(L,0,0.03,0.11,["bp:3200:1"],{attack:0.0003,decay:0.005});
  tone(L,0,f0*11.2,0.045,0.05,{attack:0.001});
  ampMod(L,5.3,0.16,0,2.5);
  filtRegion(L,0,2.6,["lp:5400:0.7","peak:900:1.0:+2"]);
}
function gWurli(L){
  var f0 = 196;
  var parts = [[1,0.55,1.35],[2,0.30,0.95],[3,0.22,0.7],[4,0.13,0.5],[5,0.09,0.35],[6,0.05,0.22]];
  parts.forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.0022,phase:Math.random()*6.28});
  });
  noiseLayer(L,0,0.03,0.13,["bp:2600:1.2"],{attack:0.0002,decay:0.005});
  ampMod(L,4.7,0.10,0,2.0);
  filtRegion(L,0,2.1,["lp:4800:0.8","peak:700:1.1:+3"]);
  drive(L,0.22);
}
function gHarpsi(L){
  ks(L,0,261.63,1.8,0.55,{bright:0.95,damp:0.9988});
  noiseLayer(L,0,0.02,0.26,["bp:5200:1.4","hp:2000"],{attack:0.0002,decay:0.004});
  filtRegion(L,0,1.85,["lp:8000:0.7","peak:2400:1.2:+2","hp:120"]);
}
function gOrgan(L){
  var f0 = 261.63;
  var bars = [[1,0.50],[2,0.38],[3,0.28],[4,0.22],[6,0.14],[8,0.11],[10,0.07]];
  bars.forEach(function(b){ tone(L,0,f0*b[0],b[1],2.4,{attack:0.007}); });
  noiseLayer(L,0,0.02,0.10,["hp:3000"],{attack:0.0003,decay:0.003});
  tone(L,0,f0*4,0.10,0.09,{attack:0.001});
  ampMod(L,6.1,0.20,0,2.6);
  filtRegion(L,0,2.6,["lp:6000:0.7","peak:1200:1.0:+2"]);
}
function gLeadSaw(L){
  sawStack(L,220,{layers:3,maxH:14,amp:0.34,decay:1.3,detune:0.007,roll:1.0,attack:0.008});
  filtRegion(L,0,1.45,["lp:4600:1.1","peak:1500:1.0:+2"]);
  ampMod(L,5.6,0.12,0,1.4);
  drive(L,0.18);
}
function gSupersaw(L){
  sawStack(L,220,{layers:4,maxH:12,amp:0.26,decay:1.6,detune:0.014,roll:0.95,attack:0.02});
  filtRegion(L,0,1.85,["lp:5200:0.7"]);
}
function gFmBell(L){
  var f0 = 440;
  [[1,0.45,2.0],[2.76,0.30,1.25],[5.4,0.18,0.65],[8.93,0.10,0.32],[13.3,0.055,0.15]].forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.002,phase:Math.random()*6.28});
  });
  noiseLayer(L,0,0.02,0.12,["bp:6000:1.4"],{attack:0.0002,decay:0.003});
  filtRegion(L,0,2.4,["lp:9500:0.7"]);
}
function gWarmPad(L){
  sawStack(L,174.61,{layers:4,maxH:11,amp:0.22,decay:2.8,detune:0.010,roll:0.95,attack:0.42});
  noiseLayer(L,0,0.5,0.03,["bp:1600:0.8"],{attack:0.3,decay:0.5});
  filtRegion(L,0,3.2,["lp:1700:0.8","peak:500:1.0:+2"]);
}

/* ---- pluck ---- */
function gGuitarN(L){
  ks(L,0,196,2.0,0.9,{bright:0.55,damp:0.9978});
  noiseLayer(L,0,0.02,0.18,["bp:3000:1.2","hp:1200"],{attack:0.0002,decay:0.004});
  filtRegion(L,0,2.05,["lp:4200:0.8","peak:250:1.4:+4","hp:80"]);
}
function gGuitarE(L){
  ks(L,0,164.81,2.2,0.85,{bright:0.92,damp:0.9986});
  noiseLayer(L,0,0.03,0.24,["bp:2200:1.2","hp:900"],{attack:0.0002,decay:0.006});
  filtRegion(L,0,2.2,["lp:4600:0.9","peak:1900:1.0:+4","hp:90"]);
  drive(L,0.35);
}
function gUke(L){
  ks(L,0,392,1.3,0.85,{bright:0.8,damp:0.9968});
  noiseLayer(L,0,0.02,0.16,["bp:3600:1.2"],{attack:0.0002,decay:0.004});
  filtRegion(L,0,1.35,["lp:6000:0.8","peak:500:1.2:+3"]);
}
function gHarp(L){
  ks(L,0,261.63,2.6,0.9,{bright:0.45,damp:0.9990});
  noiseLayer(L,0,0.02,0.12,["bp:3800:1.2"],{attack:0.0002,decay:0.004});
  filtRegion(L,0,2.65,["lp:5200:0.7","hp:70"]);
}
function gKalimba(L){
  var f0 = 523.25;
  [[1,0.60,0.72],[5.4,0.20,0.16],[9.6,0.09,0.08],[13.2,0.05,0.045]].forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.0015,phase:Math.random()*6.28});
  });
  noiseLayer(L,0,0.02,0.14,["bp:4200:1.4"],{attack:0.0002,decay:0.004});
  filtRegion(L,0,1.15,["lp:6200:0.7","peak:620:1.2:+3"]);
}
function gMarimba(L){
  var f0 = 392;
  [[1,0.55,0.52],[3.99,0.19,0.15],[9.2,0.075,0.055]].forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.0018,phase:Math.random()*6.28});
  });
  noiseLayer(L,0,0.03,0.16,["bp:1300:1.2"],{attack:0.0003,decay:0.008});
  filtRegion(L,0,1.0,["lp:7200:0.7","peak:800:1.2:+2"]);
}
function gPluckSyn(L){
  var f0 = 330;
  for(var n=1;n<=10;n++){
    var f = f0*n;
    if(f>SRATE*0.44) break;
    tone(L,0,f,0.40/Math.pow(n,1.1),0.55/Math.pow(n,0.35),{attack:0.003,phase:Math.random()*6.28});
  }
  filtRegion(L,0,0.95,["lp:3200:1.4","peak:900:1.0:+2"]);
}

/* ---- orchestra ---- */
function gTrumpet(L){
  formantVoice(L,293.66,{formants:[[1150,1.0,260],[2400,0.65,400],[3600,0.3,600]],
    maxH:18, roll:0.85, amp:0.30, decay:1.0, attack:0.045, vib:0.004, vhz:5.4, vdelay:0.22});
  noiseLayer(L,0,0.12,0.09,["bp:2400:1.0"],{attack:0.02,decay:0.09});
  filtRegion(L,0,1.5,["hp:120"]);
  filtSweep(L,0,1.5,7600,2400,0.11,0.9);
  drive(L,0.16);
}
function gHorn(L){
  formantVoice(L,220,{formants:[[430,1.0,300],[900,0.55,500],[2200,0.2,700]],
    maxH:14, roll:1.0, amp:0.30, decay:1.5, attack:0.09, vib:0.0035, vhz:4.8, vdelay:0.3});
  noiseLayer(L,0,0.2,0.05,["bp:900:1.0"],{attack:0.06,decay:0.2});
  filtRegion(L,0,1.9,["lp:4200:0.8","hp:80"]);
}
function gStrings(L){
  formantVoice(L,196,{formants:[[600,0.8,400],[1400,0.6,700],[2800,0.3,900]],
    maxH:16, roll:0.95, amp:0.22, decay:1.9, attack:0.26, vib:0.005, vhz:4.9, vdelay:0.35});
  formantVoice(L,196.6,{formants:[[620,0.7,420],[1450,0.5,700]],
    maxH:11, roll:1.0, amp:0.14, decay:1.8, attack:0.32, vib:0.005, vhz:5.2, vdelay:0.4});
  noiseLayer(L,0,0.4,0.05,["bp:2600:0.8"],{attack:0.18,decay:0.4});
  filtRegion(L,0,2.3,["peak:800:1.0:+2"]);
  filtSweep(L,0,2.3,5200,1900,0.35,0.75);
}
function gCello(L){
  formantVoice(L,130.81,{formants:[[320,1.0,220],[760,0.7,420],[2100,0.25,600]],
    maxH:18, roll:0.95, amp:0.26, decay:1.8, attack:0.13, vib:0.0045, vhz:4.6, vdelay:0.25});
  noiseLayer(L,0,0.2,0.06,["bp:1200:1.0"],{attack:0.08,decay:0.2});
  filtRegion(L,0,2.25,["lp:3800:0.8","hp:60"]);
}
function gFlute(L){
  var f0 = 523.25;
  toneV(L,0,f0,0.40,1.4,{attack:0.055,vib:0.006,vhz:5.1,vdelay:0.2});
  toneV(L,0,f0*2,0.10,1.0,{attack:0.06,vib:0.006,vhz:5.1,vdelay:0.2});
  toneV(L,0,f0*3,0.035,0.6,{attack:0.07,vib:0.006,vhz:5.1,vdelay:0.2});
  noiseLayer(L,0,1.3,0.11,["bp:2400:1.4","hp:1200"],{attack:0.05,decay:0.9,am:0.3,amHz:7});
  filtRegion(L,0,1.6,["lp:7000:0.7"]);
}
function gTimpani(L){
  var f0 = 65.41;
  [[1,0.55,1.5],[1.5,0.30,1.0],[1.99,0.22,0.8],[2.44,0.13,0.55],[2.93,0.08,0.4]].forEach(function(p){
    tone(L,0,f0*p[0],p[1],p[2],{attack:0.003,phase:Math.random()*6.28});
  });
  sweep(L,0,90,58,0.5,0.35,{glide:0.05,decay:0.25});
  noiseLayer(L,0,0.12,0.22,["bp:600:0.9","hp:200"],{attack:0.0006,decay:0.035});
  filtRegion(L,0,2.4,["lp:1800:0.7","peak:120:1.3:+3"]);
  drive(L,0.18);
}
function gOrchHit(L){
  var f0 = 220, chord = [1, 1.1892, 1.4983, 2];
  chord.forEach(function(r){
    formantVoice(L,f0*r,{formants:[[1100,0.8,400],[2500,0.5,700]],
      maxH:9, roll:0.95, amp:0.18, decay:0.85, attack:0.008, vib:0, flat:false});
  });
  noiseLayer(L,0,0.08,0.30,["bp:3000:0.8","hp:800"],{attack:0.0006,decay:0.02});
  noiseLayer(L,0,0.5,0.14,["hp:5000"],{attack:0.001,decay:0.16});
  filtRegion(L,0,1.25,["lp:6000:0.8","hp:90"]);
  drive(L,0.22);
}

/* ---- voice / fx ---- */
function gVocalAh(L){
  formantVoice(L,220,{formants:[[700,1.0,130],[1220,0.85,160],[2600,0.4,220],[3400,0.2,260]],
    maxH:20, roll:0.55, amp:0.30, decay:1.2, attack:0.10, vib:0.007, vhz:5.2, vdelay:0.18});
  noiseLayer(L,0,0.6,0.035,["bp:1800:1.0"],{attack:0.12,decay:0.5});
  filtRegion(L,0,1.6,["lp:8000:0.7","peak:1000:1.2:+2"]);
}
function gChoir(L){
  var fs = [[420,1.0,150],[840,0.8,190],[2400,0.35,260]];
  [0,0.004,-0.005].forEach(function(dt,i){
    formantVoice(L,174.61*(1+dt),{formants:fs,maxH:15,roll:0.6,amp:0.19,
      decay:2.0,attack:0.34+i*0.02,vib:0.006,vhz:4.6+i*0.2,vdelay:0.3});
  });
  noiseLayer(L,0,0.9,0.03,["bp:1400:0.9"],{attack:0.3,decay:0.7});
  filtRegion(L,0,2.4,["lp:6000:0.8","peak:900:1.0:+2"]);
}
function gRiser(L){
  var n = Math.floor(L.length), ph = 0, g = 0;
  for(var i=0;i<n;i++){
    var t = i/SRATE, p = t/1.79;
    var f = 180 + 2600*Math.pow(p,2.2);
    ph += 2*Math.PI*f/SRATE;
    var envv = Math.pow(Math.min(1,p*1.15),2.4) * (p>0.94? (1-(p-0.94)/0.06) : 1);
    g = envv*0.28;
    L[i] += g*Math.sin(ph) + g*0.5*Math.sin(ph*1.003);
  }
  var bq = new BQ("bp",1200,0.7), bq2 = new BQ("hp",400);
  var g2 = 0;
  for(i=0;i<n;i++){
    var t2 = i/SRATE, p2 = t2/1.79;
    var x = Math.random()*2-1;
    x = bq.p(x); x = bq2.p(x);
    g2 = Math.pow(Math.min(1,p2*1.1),2.0)*0.5;
    L[i] += g2*x;
  }
  filtRegion(L,0,1.8,["hp:300"]);
}
function gImpact(L){
  sweep(L,0,120,34,1.6,0.95,{glide:0.08,decay:0.75});
  tone(L,0,34,0.40,1.0);
  noiseLayer(L,0,0.9,0.30,["bp:3200:0.5"],{attack:0.0008,decay:0.22});
  noiseLayer(L,0.02,1.6,0.12,["lp:900:0.6"],{attack:0.004,decay:0.6});
  drive(L,0.35);
}
function gSiren(L){
  var n = Math.floor(L.length), ph = 0, g = 0;
  for(var i=0;i<n;i++){
    var t = i/SRATE;
    var f = 620 + 260*Math.sin(2*Math.PI*5.5*t) + 120*Math.sin(2*Math.PI*0.7*t);
    ph += 2*Math.PI*f/SRATE;
    g = Math.exp(-t/1.1)*(0.24 + 0.1*Math.sin(2*Math.PI*11*t));
    L[i] += g*Math.sin(ph);
  }
  filtRegion(L,0,1.4,["bp:1200:1.2","hp:400"]);
}
function gVinyl(L){
  noiseLayer(L,0,1.2,0.10,["hp:1400","lp:7000:0.7"],{attack:0.02,decay:1.1});
  var n = Math.floor(L.length);
  var pops = 22;
  for(var k=0;k<pops;k++){
    var t = Math.random()*1.05;
    var amp = 0.10 + Math.random()*0.28;
    var idx = Math.floor(t*SRATE);
    var w = Math.floor(SRATE*0.0016);
    for(var i=0;i<w;i++){
      if(idx+i<L.length) L[idx+i] += amp*(Math.random()*2-1)*Math.exp(-i/(w*0.35));
    }
  }
}

function fadeEdges(L){
  var n = L.length, f = Math.min(24, Math.floor(n/8));
  for(var i=0;i<f;i++) L[i] *= i/f;   // 0.5ms — keeps drum attacks intact
  var tf = Math.min(Math.floor(SRATE*0.6), Math.max(Math.floor(SRATE*0.06), Math.floor(n*0.12)));
  for(i=0;i<tf;i++){ var k = i/tf; L[n-1-i] *= k*k; }
}
function normalize(L,peak){
  var mx = 0, i;
  for(i=0;i<L.length;i++){ var a = Math.abs(L[i]); if(a>mx) mx=a; }
  if(mx < 1e-7) return 0;
  var s = peak/mx;
  for(i=0;i<L.length;i++) L[i] *= s;
  return mx;
}


/* ---------------------------------------------------------
   Sampler — renders each instrument once into an AudioBuffer
   (exactly how a hardware sampler works) and plays it back.
   --------------------------------------------------------- */
export class Sampler {
  constructor(ac, dest){
    this.ac = ac;
    this.dest = dest;          // pad bus
    this.bank = {};
    this.count = 0;
  }
  render(inst){
    if(this.bank[inst.id]) return this.bank[inst.id];
    var n = Math.max(1, Math.floor(inst.d*SRATE));
    var L = new Float32Array(n);
    try { inst.gen(L); } catch(e){ }
    normalize(L, 0.9*inst.g);
    fadeEdges(L);
    var buf = this.ac.createBuffer(1, n, SRATE);
    buf.getChannelData(0).set(L);
    this.bank[inst.id] = buf;
    this.count++;
    return buf;
  }
  get(id){
    if(this.bank[id]) return this.bank[id];
    var inst = INST[id];
    if(!inst || !this.ac) return null;
    return this.render(inst);
  }
  has(id){ return !!this.bank[id]; }
  reset(id){ delete this.bank[id]; }

  /* play one pad: pad = {inst, pitch, att, rel, vol} */
  trigger(pad, vel, when, index){
    var ac = this.ac;
    if(!ac || !pad) return;
    var inst = INST[pad.inst];
    if(!inst) return;
    var b = this.get(pad.inst);
    if(!b) return;
    var i = index|0;
    var t = when==null ? ac.currentTime + 0.004 : Math.max(when, ac.currentTime+0.002);
    var src = ac.createBufferSource();
    src.buffer = b;
    var rate = Math.pow(2, pad.pitch/12);
    src.playbackRate.value = rate;
    var g = ac.createGain();
    var peak = Math.max(0.001, vel * pad.vol);
    var atk = Math.max(0.0015, pad.att);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    var dur = b.duration / rate;
    var gate = 0.22 + pad.rel*2.2;
    var stopAt;
    if(gate < dur - 0.05){
      g.gain.setValueAtTime(peak, t + gate);
      g.gain.linearRampToValueAtTime(0.0001, t + gate + 0.10);
      stopAt = t + gate + 0.14;
    } else {
      stopAt = t + dur + 0.05;
    }
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if(pan){
      pan.pan.value = ((i%3)-1)*0.16;
      g.connect(pan); pan.connect(this.dest);
    } else {
      g.connect(this.dest);
    }
    src.connect(g);
    src.start(t);
    try { src.stop(stopAt); } catch(e){}
    src.onended = function(){ try{ g.disconnect(); }catch(e){} };
  }
}
