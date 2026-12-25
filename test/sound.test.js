const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sound.js');
const { SIZES } = require('../logic.js');

// 鳴らした音の数だけを数える、最小限の AudioContext
function fakeAudio() {
  const log = { contexts: 0, started: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({
    frequency: param(), gain: param(),
    connect: (next) => next, disconnect() {}, start() { log.started += 1; }, stop() {},
  });
  class FakeContext {
    constructor() {
      log.contexts += 1;
      Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 8000, destination: node() });
    }
    createOscillator() { return node(); }
    createGain() { return node(); }
    createBiquadFilter() { return node(); }
    createBufferSource() { return node(); }
    createDynamicsCompressor() { return node(); }
    createBuffer(_, frames) { return { getChannelData: () => new Float32Array(frames) }; }
    resume() { return Promise.resolve(); }
  }
  return { log, FakeContext };
}

test('効果音 ON なら鳴り、OFF にすると鳴らない', () => {
  const { log, FakeContext } = fakeAudio();
  const enabled = { sfx: true, bgm: false };
  const sound = S.createSound(enabled, FakeContext);
  sound.unlock();
  for (const size of Object.keys(SIZES)) sound.hit(size);
  sound.drop();
  assert.equal(log.started, 12);
  enabled.sfx = false;
  sound.hit('big');
  sound.drop();
  assert.equal(log.started, 12);
});

test('BGM ON なら鳴り、OFF なら鳴らない', () => {
  const { log, FakeContext } = fakeAudio();
  const enabled = { sfx: true, bgm: false };
  const sound = S.createSound(enabled, FakeContext);
  sound.startBgm();
  assert.equal(log.started, 0);
  enabled.bgm = true;
  sound.startBgm();
  const count = log.started;
  assert.ok(count > 0);
  sound.startBgm(); // 二重には鳴らさない
  assert.equal(log.started, count);
  sound.stopBgm();
});

test('どちらも OFF、または Web Audio がない環境でもエラーにならない', () => {
  const { log, FakeContext } = fakeAudio();
  for (const sound of [
    S.createSound({ sfx: false, bgm: false }, FakeContext),
    S.createSound({ sfx: true, bgm: true }, null),
  ]) {
    sound.unlock();
    sound.startBgm({ restart: true });
    sound.hit('normal');
    sound.drop();
    sound.stopBgm();
  }
  assert.equal(log.contexts, 0);
});

test('BGM の伴奏とメロディの長さがそろっている', () => {
  assert.equal(S.MELODY.length, S.BASS.length * 8);
});

test('設定は初期状態で ON、保存した OFF は復元する', () => {
  for (const broken of [null, undefined, 'x', {}]) {
    assert.deepEqual(S.normalize(broken), { sfx: true, bgm: true });
  }
  assert.deepEqual(S.normalize({ sfx: false, bgm: true }), { sfx: false, bgm: true });
});
