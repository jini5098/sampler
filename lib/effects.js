/**
 * lib/effects.js
 * 마스터 이펙트 엔진 — 컨볼루션 리버브, 테이프 딜레이, 로우패스,
 * 드라이브(웨이브셰이퍼), 컴프레서 + 리미터, 그리고 레벨미터용 분석기.
 *
 * 신호 흐름
 *   input(패드 버스)
 *     ├─ shaper → driveMakeup → lpFilter → comp → limiter → master → destination
 *     ├─ revSend → convolver → revOut ─┐
 *     └─ delSend → delay ⇄ feedback → delOut ─┤→ master
 *   master → splitter → analyserL / analyserR
 */

/* 부드러운 포화 곡선 (작은 소리는 그대로, 큰 소리만 눌러 준다) */
export function driveCurve(amount){
  var n = 1024, c = new Float32Array(n), k = 1 + amount*7;
  for(var i=0;i<n;i++){
    var x = i*2/(n-1)-1;
    c[i] = Math.tanh(x*k)/Math.tanh(k);
  }
  return c;
}

/* 짧은 스튜디오 룸 임펄스 응답 생성 (초기 반사 탭 포함) */
export function makeIR(ac, sec){
  var n = Math.floor(ac.sampleRate*sec);
  var b = ac.createBuffer(2,n,ac.sampleRate);
  for(var ch=0;ch<2;ch++){
    var d = b.getChannelData(ch);
    for(var i=0;i<n;i++){
      var t = i/n;
      d[i] = (Math.random()*2-1)*Math.pow(1-t,2.9)*0.85;
    }
    var taps = [0.0105,0.0185,0.0295,0.0435,0.0615,0.0815];
    for(var k=0;k<taps.length;k++){
      var idx = Math.floor(taps[k]*ac.sampleRate) + ch*23;
      if(idx<n) d[idx] += (k%2?-1:1)*0.45*(1-k*0.13);
    }
  }
  return b;
}

export class FxChain {
  constructor(ac, fx, bpm){
    this.ac = ac;

    /* ---- 패드 버스 (모든 악기 소리가 여기로 모인다) ---- */
    this.input = ac.createGain();
    this.input.gain.value = 0.9;

    /* ---- 드라이브 ---- */
    this.shaper = ac.createWaveShaper();
    var initDrive = fx ? fx.drive : 0;
    this.shaper.curve = driveCurve(initDrive);
    this.driveMakeup = ac.createGain();
    var initDk = 1 + initDrive*7;
    this.driveMakeup.gain.value = fx ? (Math.tanh(initDk)/initDk*1.15) : 1;

    /* ---- 로우패스 (톤) ---- */
    this.lpFilter = ac.createBiquadFilter();
    this.lpFilter.type = "lowpass";
    this.lpFilter.frequency.value = fx ? Math.min(18000, Math.max(320, 400*Math.pow(45, fx.lp))) : 16000;
    this.lpFilter.Q.value = 0.6;

    /* ---- 컴프레서 / 리미터 / 마스터 ---- */
    this.comp = ac.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 12; this.comp.ratio.value = 3.2;
    this.comp.attack.value = 0.006; this.comp.release.value = 0.22;

    this.limiter = ac.createDynamicsCompressor();
    this.limiter.threshold.value = -2; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001; this.limiter.release.value = 0.08;

    this.master = ac.createGain();
    this.master.gain.value = 0.85;

    this.input.connect(this.shaper);
    this.shaper.connect(this.driveMakeup);
    this.driveMakeup.connect(this.lpFilter);
    this.lpFilter.connect(this.comp);
    this.comp.connect(this.limiter);
    this.limiter.connect(this.master);
    this.master.connect(ac.destination);

    /* ---- 레벨미터용 분석기 (L/R) ---- */
    this.splitter = ac.createChannelSplitter(2);
    this.analyserL = ac.createAnalyser();
    this.analyserR = ac.createAnalyser();
    this.analyserL.fftSize = 1024; this.analyserR.fftSize = 1024;
    this.master.connect(this.splitter);
    this.splitter.connect(this.analyserL,0);
    this.splitter.connect(this.analyserR,1);

    /* ---- 컨볼루션 리버브 (스튜디오 룸) ---- */
    this.conv = ac.createConvolver();
    this.conv.buffer = makeIR(ac, 2.6);
    this.revSend = ac.createGain();
    this.revSend.gain.value = (fx ? fx.rev : 0.34)*0.60;
    this.revOut = ac.createGain();
    this.revOut.gain.value = 1;
    this.input.connect(this.revSend);
    this.revSend.connect(this.conv);
    this.conv.connect(this.revOut);
    this.revOut.connect(this.master);

    /* ---- 테이프 딜레이 (에코) ---- */
    this.delay = ac.createDelay(1.5);
    this.delay.delayTime.value = bpm ? (60/bpm*0.75) : 0.28;
    this.feedback = ac.createGain();
    this.feedback.gain.value = (fx ? fx.echo : 0.22)*0.50;
    this.delSend = ac.createGain();
    this.delSend.gain.value = (fx ? fx.echo : 0.22)*0.45;
    this.delOut = ac.createGain();
    this.delOut.gain.value = 1;
    this.input.connect(this.delSend);
    this.delSend.connect(this.delay);
    this.delay.connect(this.feedback);
    this.feedback.connect(this.delay);
    this.delay.connect(this.delOut);
    this.delOut.connect(this.master);

    if(fx) this.apply(fx, bpm);
  }

  /* knob 값을 오디오 노드에 반영 */
  apply(fx, bpm){
    var ac = this.ac, now = ac.currentTime;
    this.revSend.gain.setTargetAtTime(fx.rev*0.60, now, 0.06);
    this.delSend.gain.setTargetAtTime(fx.echo*0.45, now, 0.06);
    this.feedback.gain.setTargetAtTime(fx.echo*0.50, now, 0.06);
    if(bpm) this.delay.delayTime.setTargetAtTime(60/bpm*0.75, now, 0.15);
    var f = 400*Math.pow(45, fx.lp);
    this.lpFilter.frequency.setTargetAtTime(Math.min(18000, Math.max(320, f)), now, 0.03);
    this.shaper.curve = driveCurve(fx.drive);
    var dk = 1 + fx.drive*7;
    this.driveMakeup.gain.setTargetAtTime(Math.tanh(dk)/dk*1.15, now, 0.05);
  }

  /* 템포가 바뀌면 딜레이 시간도 따라간다 */
  setBpm(bpm){
    if(!this.delay) return;
    this.delay.delayTime.setTargetAtTime(60/bpm*0.75, this.ac.currentTime, 0.15);
  }

  /* 디버그용 노드 상태 요약 */
  nodes(){
    return {
      ir: this.conv && this.conv.buffer ? +this.conv.buffer.duration.toFixed(2) : 0,
      rev: this.revSend ? +this.revSend.gain.value.toFixed(3) : -1,
      del: this.delSend ? +this.delSend.gain.value.toFixed(3) : -1,
      fb: this.feedback ? +this.feedback.gain.value.toFixed(3) : -1,
      lp: this.lpFilter ? Math.round(this.lpFilter.frequency.value) : -1,
      dt: this.delay ? +this.delay.delayTime.value.toFixed(3) : -1
    };
  }
}

/* 브라우저 자동재생 정책: 사용자 제스처 뒤에 컨텍스트를 깨운다 */
export function resumeContext(ac){
  if(ac && ac.state === "suspended"){
    try { ac.resume(); } catch(e){}
  }
}
