const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

const DT = 1 / 120;
const run = (g, sec) => { for (let i = 0; i < Math.round(sec / DT); i++) L.step(g, DT); };
// 新しいうんちが出ない状態で、指定位置に1個だけ置く
const withPoop = (y, size = 'normal', x = 150) => {
  const g = L.createGame('easy', () => 0.5);
  g.nextSpawn = Infinity;
  if (y !== undefined) g.poops.push({ x, y, size });
  return g;
};

test('得点は 大きさ + 棒のボーナス', () => {
  const expected = { big: [4, 2, 1], normal: [5, 3, 2], small: [6, 4, 3], mini: [8, 6, 5], micro: [13, 11, 10] };
  assert.deepEqual(Object.keys(L.SIZES), Object.keys(expected));
  for (const [size, points] of Object.entries(expected)) {
    points.forEach((p, i) => {
      const g = withPoop(L.STICKS[i].y - 8, size);
      L.thrust(g, i);
      run(g, 0.15);
      assert.equal(g.score, p, `${size} を ${i} 番目の棒で`);
      assert.equal(g.events[0].points, p);
      assert.equal(g.poops.length, 0);
      assert.equal(g.hits[i], 1);
    });
  }
});

test('大きいほど当たりやすい', () => {
  const half = Object.values(L.SIZES).map((s) => s.hitHalfHeight);
  for (let i = 1; i < half.length; i++) assert.ok(half[i] < half[i - 1]);
  // 同じタイミングでも big には刺さり、micro には刺さらない
  const score = (size) => {
    const g = withPoop(L.STICKS[0].y - 40, size);
    L.thrust(g, 0);
    run(g, 0.13);
    return g.score;
  };
  assert.equal(score('big'), 4);
  assert.equal(score('micro'), 0);
});

test('5種類とも、決めた割合で出る', () => {
  const counts = {};
  for (let i = 0; i < 100; i++) {
    const size = L.pickSize(() => (i + 0.5) / 100);
    counts[size] = (counts[size] || 0) + 1;
  }
  assert.deepEqual(counts, { big: 10, normal: 35, small: 25, mini: 18, micro: 12 });
});

test('タイミングが外れると刺さらない', () => {
  const g = withPoop(L.STICKS[0].y - 80);
  L.thrust(g, 0);
  run(g, 0.2);
  assert.equal(g.score, 0);
  assert.equal(g.poops.length, 1);
});

test('空振りした棒は、刺さった棒より戻りが遅く、戻るまで出せない', () => {
  const hit = withPoop(L.STICKS[0].y - 8);
  const miss = withPoop();
  L.thrust(hit, 0);
  L.thrust(miss, 0);
  run(hit, 0.4);
  run(miss, 0.4);
  assert.equal(L.thrust(hit, 0), true);
  assert.equal(L.thrust(miss, 0), false);
  assert.equal(L.thrust(miss, 1), true);
  run(miss, 0.7);
  assert.equal(L.thrust(miss, 0), true);
});

test('3個落とすと終了し、以後は操作できない', () => {
  const g = withPoop();
  for (let n = 1; n <= 3; n++) {
    assert.equal(g.over, false);
    g.poops.push({ x: 100, y: L.WORLD.floorY - 1, size: 'normal' });
    run(g, 0.05);
    assert.equal(g.lives, 3 - n);
  }
  assert.equal(g.over, true);
  assert.equal(L.thrust(g, 0), false);
});

test('時間とともに速く・多くなり、難易度順に厳しい', () => {
  const ds = ['easy', 'normal', 'hard', 'super', 'hell'].map((k) => L.DIFFICULTIES[k]);
  for (const d of ds) {
    assert.ok(L.speedAt(d, 60) > L.speedAt(d, 0));
    assert.ok(L.intervalAt(d, 60) < L.intervalAt(d, 0));
  }
  for (const t of [0, 60, 120]) {
    for (let i = 1; i < ds.length; i++) {
      assert.ok(L.speedAt(ds[i], t) > L.speedAt(ds[i - 1], t));
      assert.ok(L.intervalAt(ds[i], t) < L.intervalAt(ds[i - 1], t));
    }
  }
});
