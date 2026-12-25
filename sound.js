// 効果音と BGM。音声ファイルを使わず Web Audio で合成する。
(function (root) {
  'use strict';

  // --- 音の部品 ---

  function tone(ctx, out, { type, from, to = from, at, length, volume }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  function noise(ctx, out, { filter, from, to, at, length, volume }) {
    const frames = Math.ceil(ctx.sampleRate * length);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.frequency.setValueAtTime(from, at);
    biquad.frequency.exponentialRampToValueAtTime(to, at + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(biquad).connect(gain).connect(out);
    source.start(at);
  }

  // --- 効果音 ---

  // 小さいうんちほど高い音
  const HIT_PITCH = { big: 330, normal: 440, small: 554, mini: 659, micro: 880 };

  // 「プスッ」と刺さって、音が上がる
  function playHit(ctx, out, at, size) {
    const pitch = HIT_PITCH[size];
    noise(ctx, out, { filter: 'highpass', from: 1800, to: 5000, at, length: 0.07, volume: 0.35 });
    tone(ctx, out, { type: 'triangle', from: pitch, to: pitch * 2, at: at + 0.02, length: 0.14, volume: 0.5 });
  }

  // 「ベチャッ」とつぶれて、音が下がる
  function playDrop(ctx, out, at) {
    noise(ctx, out, { filter: 'lowpass', from: 1600, to: 180, at, length: 0.28, volume: 0.8 });
    tone(ctx, out, { type: 'sine', from: 260, to: 65, at, length: 0.32, volume: 0.6 });
  }

  // --- BGM ---

  // 1マス = 8分音符、8マスで1小節。0 は休み（数字は MIDI ノート番号）
  const MELODY = [
    72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 74, 77, 74, 0, 0, 0,
    71, 0, 74, 0, 77, 0, 74, 0, 76, 0, 72, 76, 72, 0, 0, 0,
    72, 0, 76, 0, 79, 0, 76, 0, 81, 0, 77, 81, 77, 0, 0, 0,
    79, 0, 77, 0, 74, 0, 71, 0, 72, 0, 67, 0, 72, 0, 0, 0,
  ];
  const BASS = [48, 53, 55, 48, 48, 53, 55, 48]; // 小節ごとの根音
  const STEP_SECONDS = 60 / 132 / 2;
  const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

  function playStep(ctx, out, at, step) {
    const note = MELODY[step];
    if (note) {
      tone(ctx, out, { type: 'triangle', from: frequency(note), at, length: 0.2, volume: 0.3 });
    }
    // 「ズン・チャ・ズン・チャ」の伴奏
    const bass = BASS[Math.floor(step / 8)];
    if (step % 4 === 0) {
      tone(ctx, out, { type: 'triangle', from: frequency(bass), at, length: 0.22, volume: 0.4 });
    } else if (step % 4 === 2) {
      for (const up of [12, 19]) {
        tone(ctx, out, { type: 'triangle', from: frequency(bass + up), at, length: 0.09, volume: 0.12 });
      }
    }
  }

  // --- 再生の管理 ---

  const LOOK_AHEAD = 0.25; // この秒数だけ先まで音を予約しておく

  function createSound(enabled, AudioContextClass = root.AudioContext || root.webkitAudioContext) {
    let ctx = null;
    let master = null;
    let bgm = null; // { out, timer, nextAt }
    let step = 0;

    // ブラウザの制限で、音はユーザーの操作をきっかけに有効にする必要がある
    function unlock() {
      if (!AudioContextClass || !(enabled.sfx || enabled.bgm)) return;
      if (!ctx) {
        ctx = new AudioContextClass();
        // 同時に鳴っても音割れしないように抑える
        master = ctx.createDynamicsCompressor();
        master.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    }

    function effect(play, ...args) {
      // 止まっている間に予約すると、再開時にまとめて鳴ってしまう
      if (enabled.sfx && ctx && ctx.state === 'running') play(ctx, master, ctx.currentTime, ...args);
    }

    function schedule() {
      // 処理が遅れたときは、たまった分を鳴らさずに今の時刻から続ける
      if (bgm.nextAt < ctx.currentTime) bgm.nextAt = ctx.currentTime + 0.05;
      while (bgm.nextAt < ctx.currentTime + LOOK_AHEAD) {
        playStep(ctx, bgm.out, bgm.nextAt, step);
        step = (step + 1) % MELODY.length;
        bgm.nextAt += STEP_SECONDS;
      }
    }

    function startBgm({ restart = false } = {}) {
      if (restart) {
        stopBgm();
        step = 0;
      }
      if (!enabled.bgm || bgm) return;
      unlock();
      if (!ctx) return;
      const out = ctx.createGain();
      out.gain.value = 0.35; // 効果音より控えめに
      out.connect(master);
      bgm = { out, nextAt: ctx.currentTime + 0.05, timer: setInterval(schedule, 60) };
      schedule();
    }

    function stopBgm() {
      if (!bgm) return;
      clearInterval(bgm.timer);
      bgm.out.disconnect(); // 予約済みの音もここで止まる
      bgm = null;
    }

    return {
      unlock,
      startBgm,
      stopBgm,
      hit: (size) => effect(playHit, size),
      drop: () => effect(playDrop),
    };
  }

  // 保存データがない・壊れているときは ON
  const normalize = (saved) => ({ sfx: saved?.sfx !== false, bgm: saved?.bgm !== false });

  const api = { createSound, normalize, playHit, playDrop, playStep, HIT_PITCH, MELODY, BASS, STEP_SECONDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UnchiSound = api;
})(globalThis);
