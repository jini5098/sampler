/**
 * lib/wav-export.js
 * OfflineAudioContext 를 이용해 현재 패턴 또는 A→B→C→D SONG 체인 전체를
 * 마스터 이펙트(리버브·딜레이·로우패스·드라이브)와 함께 16-bit 스테레오 WAV 로 렌더링합니다.
 */
import { Sampler, SRATE, setSampleRate } from './instruments.js';
import { FxChain } from './effects.js';

export function encodeWav(buffer){
  var numCh = Math.min(2, buffer.numberOfChannels);
  var sr = buffer.sampleRate;
  var len = buffer.length;
  var dataBytes = len * numCh * 2;
  var ab = new ArrayBuffer(44 + dataBytes);
  var v = new DataView(ab);

  function str(off, s){
    for(var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  }

  str(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);               // PCM
  v.setUint16(22, numCh, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * numCh * 2, true);   // byte rate
  v.setUint16(32, numCh * 2, true);        // block align
  v.setUint16(34, 16, true);               // bits per sample
  str(36, "data");
  v.setUint32(40, dataBytes, true);

  var ch0 = buffer.getChannelData(0);
  var ch1 = numCh > 1 ? buffer.getChannelData(1) : ch0;
  var offset = 44;
  for(var i = 0; i < len; i++){
    var s0 = ch0[i];
    if(s0 > 1) s0 = 1; else if(s0 < -1) s0 = -1;
    v.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true);
    offset += 2;
    if(numCh > 1){
      var s1 = ch1[i];
      if(s1 > 1) s1 = 1; else if(s1 < -1) s1 = -1;
      v.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

export async function renderToWav(S, mode, sampleRate){
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if(!OAC) throw new Error("OfflineAudioContext unsupported");

  var sr = sampleRate || SRATE || 44100;
  var chain = (S.chain || []).filter(function(v){ return v !== null && v !== undefined; });
  var patList = (mode === "song" && chain.length > 0) ? chain : [S.pat];

  var stepDur = 60 / S.bpm / 4;
  var totalSteps = patList.length * 16;
  var musicDuration = totalSteps * stepDur;
  var tailSec = 2.4;
  var totalDur = musicDuration + tailSec;
  var totalFrames = Math.max(1, Math.ceil(totalDur * sr));

  var prevSr = SRATE;
  setSampleRate(sr);
  try {
    var offAc = new OAC(2, totalFrames, sr);
    var offFx = new FxChain(offAc, S.fx, S.bpm);
    var offSampler = new Sampler(offAc, offFx.input);

    var stepIdx = 0;
    for(var p = 0; p < patList.length; p++){
      var pat = patList[p];
      for(var s = 0; s < 16; s++){
        var when = 0.02 + stepIdx * stepDur;
        for(var i = 0; i < 9; i++){
          if(S.mute && S.mute[i]) continue;
          if(S.grid[pat] && S.grid[pat][i] && S.grid[pat][i][s]){
            offSampler.trigger(S.pads[i], 0.9, when, i);
          }
        }
        stepIdx++;
      }
    }

    var rendered = await offAc.startRendering();
    var blob = encodeWav(rendered);
    return {
      blob: blob,
      duration: totalDur,
      musicDuration: musicDuration,
      patterns: patList.length,
      size: blob.size
    };
  } finally {
    setSampleRate(prevSr);
  }
}
