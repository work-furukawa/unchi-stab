// ゲームのルール本体。描画や入力には依存しない（Node のテストからも読み込む）。
(function (root) {
  'use strict';

  const WORLD = { width: 360, height: 640, floorY: 590 };
  const MAX_LIVES = 3;

  // speed: 落下速度(px/秒)  interval: 出現間隔(秒)
  // speedRamp / rateRamp: 1秒ごとに初期値の何倍ぶん速く・多くなるか
  const DIFFICULTIES = {
    easy: { label: 'EASY', speed: 130, interval: 1.6, speedRamp: 0.014, rateRamp: 0.016 },
    normal: { label: 'NORMAL', speed: 170, interval: 1.3, speedRamp: 0.012, rateRamp: 0.014 },
    hard: { label: 'HARD', speed: 215, interval: 1.05, speedRamp: 0.01, rateRamp: 0.012 },
    super: { label: 'SUPER', speed: 260, interval: 0.88, speedRamp: 0.009, rateRamp: 0.01 },
    hell: { label: 'HELL', speed: 310, interval: 0.75, speedRamp: 0.008, rateRamp: 0.009 },
  };

  // 上から順
  const STICKS = [
    { y: 160, points: 5 },
    { y: 310, points: 3 },
    { y: 460, points: 1 },
  ];

  const STICK = {
    restX: 318, // 待機中の先端の位置
    reachX: 36, // 伸びきったときの先端の位置
    extend: 0.08,
    hold: 0.05,
    retractHit: 0.18,
    retractMiss: 0.8, // 空振りは戻りが遅い（連打対策）
  };

  const POOP = { startY: -30, minX: 64, maxX: 250, hitHalfHeight: 22, pierceDepth: 6 };

  const speedAt = (d, t) => d.speed * (1 + d.speedRamp * t);
  const intervalAt = (d, t) => d.interval / (1 + d.rateRamp * t);

  function createGame(key, rng = Math.random) {
    return {
      difficulty: DIFFICULTIES[key],
      rng,
      time: 0,
      score: 0,
      lives: MAX_LIVES,
      over: false,
      nextSpawn: 0.4,
      poops: [],
      hits: [0, 0, 0],
      sticks: STICKS.map((s) => ({ ...s, phase: 'idle', t: 0, tipX: STICK.restX, stuck: [] })),
      events: [], // 描画側が演出に使い、読んだら空にする
    };
  }

  function thrust(game, index) {
    const stick = game.sticks[index];
    if (game.over || !stick || stick.phase !== 'idle') return false;
    stick.phase = 'extend';
    stick.t = 0;
    return true;
  }

  function moveStick(stick, dt) {
    const { restX, reachX } = STICK;
    stick.t += dt;
    if (stick.phase === 'extend') {
      stick.tipX = restX + (reachX - restX) * Math.min(1, stick.t / STICK.extend);
      if (stick.t >= STICK.extend) {
        stick.phase = 'hold';
        stick.t = 0;
      }
    } else if (stick.phase === 'hold') {
      if (stick.t >= STICK.hold) {
        stick.phase = 'retract';
        stick.t = 0;
      }
    } else if (stick.phase === 'retract') {
      const duration = stick.stuck.length ? STICK.retractHit : STICK.retractMiss;
      const before = stick.tipX;
      stick.tipX = reachX + (restX - reachX) * Math.min(1, stick.t / duration);
      for (const p of stick.stuck) p.x += stick.tipX - before;
      if (stick.t >= duration) {
        stick.phase = 'idle';
        stick.stuck = [];
      }
    }
  }

  function stab(game, index) {
    const stick = game.sticks[index];
    if (stick.phase !== 'extend' && stick.phase !== 'hold') return;
    game.poops = game.poops.filter((p) => {
      const hit =
        stick.tipX <= p.x - POOP.pierceDepth && Math.abs(p.y - stick.y) <= POOP.hitHalfHeight;
      if (!hit) return true;
      p.y = stick.y;
      stick.stuck.push(p);
      game.score += stick.points;
      game.hits[index] += 1;
      game.events.push({ type: 'hit', x: p.x, y: p.y, index, points: stick.points });
      return false;
    });
  }

  function step(game, dt) {
    if (game.over) return;
    const d = game.difficulty;
    game.time += dt;

    game.nextSpawn -= dt;
    if (game.nextSpawn <= 0) {
      const x = POOP.minX + (POOP.maxX - POOP.minX) * game.rng();
      game.poops.push({ x, y: POOP.startY });
      game.nextSpawn += intervalAt(d, game.time) * (0.7 + 0.6 * game.rng());
    }

    const speed = speedAt(d, game.time);
    for (const p of game.poops) p.y += speed * dt;

    game.sticks.forEach((stick, i) => {
      if (stick.phase === 'idle') return;
      moveStick(stick, dt);
      stab(game, i);
    });

    game.poops = game.poops.filter((p) => {
      if (p.y < WORLD.floorY) return true;
      if (game.lives > 0) {
        game.lives -= 1;
        game.events.push({ type: 'drop', x: p.x });
      }
      return false;
    });
    if (game.lives === 0) game.over = true;
  }

  const api = {
    WORLD, MAX_LIVES, DIFFICULTIES, STICKS, STICK, POOP,
    speedAt, intervalAt, createGame, thrust, step,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UnchiLogic = api;
})(globalThis);
