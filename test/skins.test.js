const test = require('node:test');
const assert = require('node:assert/strict');
const { CATALOG, normalize } = require('../skins.js');

const DEFAULTS = { background: 'toilet', stick: 'pole', poop: 'plain' };

test('背景・刺す棒・うんちが4種類ずつある', () => {
  for (const { items } of Object.values(CATALOG)) {
    assert.equal(Object.keys(items).length, 4);
    for (const item of Object.values(items)) {
      assert.ok(item.label);
      assert.equal(typeof item.draw, 'function');
    }
  }
});

test('保存した選択を復元し、おかしな値は初期の見た目に戻す', () => {
  const saved = { background: 'irori', stick: 'harpoon', poop: 'hard' };
  assert.deepEqual(normalize(saved), saved);
  assert.deepEqual(normalize({ ...saved, stick: 'nothing' }), { ...saved, stick: 'pole' });
  for (const broken of [null, undefined, 'x', 3, [], { background: 'constructor', stick: 1, poop: null }]) {
    assert.deepEqual(normalize(broken), DEFAULTS);
  }
});
