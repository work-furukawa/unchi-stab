(function () {
  'use strict';

  const L = globalThis.UnchiLogic;
  const { width: W, height: H, floorY } = L.WORLD;
  const $ = (id) => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const INK = '#3b2314';
  const STICK_COLORS = ['#f2b91d', '#ee7b5b', '#5b93c7'];
  const STICK_NAMES = ['上の棒', '真ん中の棒', '下の棒'];
  const FIXED_DT = 1 / 120;
  const RESULT_DELAY = 0.7; // 最後の1個が落ちたのを見せてから結果を出す
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let mode = 'title'; // title | playing | paused | ending | result
  let level = 'easy';
  let game = null;
  let effects = [];
  let endTimer = 0;
  let shake = 0;
  let last = 0;
  let accumulator = 0;

  // --- 自己ベスト（保存できない環境では、開いている間だけ覚える） ---
  const memory = {};
  const bestKey = (key) => `unchi-stab:best:${key}`;
  function getBest(key) {
    try {
      return Number(localStorage.getItem(bestKey(key))) || memory[key] || 0;
    } catch {
      return memory[key] || 0;
    }
  }
  function setBest(key, score) {
    memory[key] = score;
    try {
      localStorage.setItem(bestKey(key), String(score));
    } catch { /* プライベートモードなど */ }
  }

  // --- 画面 ---
  const ROLL = `<svg class="roll" viewBox="0 0 26 26" aria-hidden="true">
    <path d="M13 3h6c3 0 5 4 5 9v11H13z" fill="#fffaf0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="10" cy="12" rx="8" ry="9" fill="#fffaf0" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="10" cy="12" rx="2.6" ry="3.2" fill="#b98a5e" stroke="${INK}" stroke-width="1.5"/></svg>`;
  $('lives').innerHTML = ROLL.repeat(L.MAX_LIVES);

  function show(next) {
    mode = next;
    $('title-screen').hidden = next !== 'title';
    $('pause-screen').hidden = next !== 'paused';
    $('result-screen').hidden = next !== 'result';
  }

  function updateHud() {
    const score = game ? game.score : 0;
    const lives = game ? game.lives : L.MAX_LIVES;
    $('score').textContent = score;
    $('best').textContent = Math.max(getBest(level), score);
    $('lives').setAttribute('aria-label', `残りライフ ${lives}`);
    [...$('lives').children].forEach((el, i) => el.classList.toggle('lost', i >= lives));
  }

  function showTitle() {
    game = null;
    effects = [];
    $('levels').innerHTML = Object.entries(L.DIFFICULTIES)
      .map(([key, d]) => {
        const best = getBest(key);
        return `<button class="level" data-level="${key}">${d.label}<small>${best ? `ベスト ${best}点` : ''}</small></button>`;
      })
      .join('');
    updateHud();
    show('title');
  }

  function start(key) {
    level = key;
    game = L.createGame(key);
    effects = [];
    shake = 0;
    accumulator = 0;
    updateHud();
    show('playing');
  }

  function showResult() {
    const best = getBest(level);
    const isNew = game.score > best;
    if (isNew) setBest(level, game.score);
    $('result-level').textContent = `${L.DIFFICULTIES[level].label}・${Math.floor(game.time)}秒`;
    $('result-score').textContent = game.score;
    $('result-best').textContent = isNew ? '自己ベスト更新！' : `自己ベスト ${best}点`;
    $('result-best').classList.toggle('new', isNew);
    $('result-hits').innerHTML = L.STICKS
      .map((_, i) => `<li>${STICK_NAMES[i]}<b>${game.hits[i]}個</b></li>`)
      .join('');
    updateHud();
    show('result');
  }

  // --- 入力 ---
  function poke(index) {
    if (mode === 'playing') L.thrust(game, index);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const y = ((e.clientY - rect.top) / rect.height) * H;
    let nearest = 0;
    L.STICKS.forEach((s, i) => {
      if (Math.abs(s.y - y) < Math.abs(L.STICKS[nearest].y - y)) nearest = i;
    });
    poke(nearest);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const index = ['1', '2', '3'].indexOf(e.key);
    if (index >= 0) poke(index);
    else if (e.key === 'Escape') {
      if (mode === 'playing') show('paused');
      else if (mode === 'paused') show('playing');
    }
  });

  $('levels').addEventListener('click', (e) => {
    const button = e.target.closest('[data-level]');
    if (button) start(button.dataset.level);
  });
  $('retry').addEventListener('click', () => start(level));
  $('to-title').addEventListener('click', showTitle);
  $('resume').addEventListener('click', () => show('playing'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') show('paused');
  });

  // --- 進行 ---
  function update(dt) {
    if (mode === 'playing') {
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        L.step(game, FIXED_DT);
        accumulator -= FIXED_DT;
      }
      if (game.events.length) {
        for (const ev of game.events) {
          effects.push({ ...ev, age: 0 });
          if (ev.type === 'drop') shake = 0.25;
        }
        game.events = [];
        updateHud();
      }
      if (game.over) {
        endTimer = RESULT_DELAY;
        mode = 'ending';
      }
    } else if (mode === 'ending') {
      endTimer -= dt;
      if (endTimer <= 0) showResult();
    }
    if (mode !== 'paused') {
      shake = Math.max(0, shake - dt);
      for (const fx of effects) fx.age += dt;
      effects = effects.filter((fx) => fx.age < (fx.type === 'drop' ? 2 : 0.7));
    }
  }

  // --- 描画 ---
  function drawRoom() {
    ctx.fillStyle = '#cfe9e2';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.strokeStyle = '#b9dad2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 60) { ctx.moveTo(x, -20); ctx.lineTo(x, floorY); }
    for (let y = 50; y < floorY; y += 60) { ctx.moveTo(-20, y); ctx.lineTo(W + 20, y); }
    ctx.stroke();
    ctx.fillStyle = '#8fb4b0';
    ctx.fillRect(-20, floorY, W + 40, H - floorY + 20);
    ctx.fillStyle = '#769c98';
    ctx.fillRect(-20, floorY, W + 40, 6);
  }

  function drawPoop({ x, y, size }, stabbed) {
    const { scale } = L.SIZES[size];
    // 縮小しても輪郭が消えないよう、線は倍率ほどには細くしない
    const line = (w) => w / Math.sqrt(scale);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineWidth = line(2.5);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#8a5429';
    // 下の段から順に重ねる
    for (const [cy, rx, ry] of [[12, 23, 10], [0, 17, 9]]) {
      ctx.beginPath();
      ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.quadraticCurveTo(-9, -17, 3, -24);
    ctx.quadraticCurveTo(3, -17, 9, -14);
    ctx.quadraticCurveTo(15, -4, 0, -4);
    ctx.quadraticCurveTo(-12, -4, -11, -9);
    ctx.fill();
    ctx.stroke();

    if (stabbed) {
      ctx.beginPath();
      for (const ex of [-8, 8]) {
        ctx.moveTo(ex - 3.5, -4.5); ctx.lineTo(ex + 3.5, 2.5);
        ctx.moveTo(ex + 3.5, -4.5); ctx.lineTo(ex - 3.5, 2.5);
      }
      ctx.stroke();
    } else {
      for (const ex of [-7, 7]) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(ex, 1.5, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.lineWidth = line(2);
    ctx.beginPath();
    if (stabbed) ctx.ellipse(0, 13, 3.5, 4, 0, 0, Math.PI * 2);
    else ctx.arc(0, 9, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function drawStick(stick, index) {
    const { y, tipX } = stick;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#e3b778';
    ctx.beginPath();
    ctx.moveTo(tipX, y);
    ctx.lineTo(tipX + 20, y - 6);
    ctx.lineTo(W + 30, y - 6);
    ctx.lineTo(W + 30, y + 6);
    ctx.lineTo(tipX + 20, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const p of stick.stuck) drawPoop(p, true);
    if (stick.stuck.length) {
      // 突き抜けた先端を手前に描く
      const front = Math.min(...stick.stuck.map((p) => p.x - 18 * L.SIZES[p.size].scale));
      if (front > tipX + 20) {
        ctx.fillStyle = '#e3b778';
        ctx.beginPath();
        ctx.moveTo(front, y - 6);
        ctx.lineTo(tipX + 20, y - 6);
        ctx.lineTo(tipX, y);
        ctx.lineTo(tipX + 20, y + 6);
        ctx.lineTo(front, y + 6);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 得点の札
    ctx.fillStyle = STICK_COLORS[index];
    ctx.beginPath();
    ctx.roundRect(W - 34, y - 48, 44, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 20px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${stick.bonus}`, W - 16, y - 31);
  }

  function drawSplat(fx) {
    ctx.globalAlpha = Math.min(1, (2 - fx.age) / 0.6);
    ctx.fillStyle = '#8a5429';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const { scale } = L.SIZES[fx.size];
    ctx.ellipse(fx.x, floorY + 14, 34 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawPoints(fx) {
    ctx.globalAlpha = 1 - fx.age / 0.7;
    ctx.font = '700 30px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = STICK_COLORS[fx.index];
    const y = fx.y - 14 - 24 * L.SIZES[fx.size].scale - fx.age * 40;
    ctx.strokeText(`+${fx.points}`, fx.x, y);
    ctx.fillText(`+${fx.points}`, fx.x, y);
    ctx.globalAlpha = 1;
  }

  const idleSticks = L.createGame('easy').sticks;

  function draw() {
    const scale = canvas.width / W;
    const dx = shake > 0 && !calmMotion.matches ? Math.sin(shake * 90) * shake * 24 : 0;
    ctx.setTransform(scale, 0, 0, scale, dx * scale, 0);
    drawRoom();
    for (const fx of effects) if (fx.type === 'drop') drawSplat(fx);
    if (game) for (const p of game.poops) drawPoop(p, false);
    (game ? game.sticks : idleSticks).forEach(drawStick);
    for (const fx of effects) if (fx.type === 'hit') drawPoints(fx);
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    draw();
  }
  new ResizeObserver(resize).observe(canvas);

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  showTitle();
  requestAnimationFrame((now) => { last = now; frame(now); });
})();
