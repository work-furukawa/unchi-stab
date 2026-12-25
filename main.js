(function () {
  'use strict';

  const L = globalThis.UnchiLogic;
  const { INK, FONT, CATALOG, normalize: normalizeSkins } = globalThis.UnchiSkins;
  const { createSound, normalize: normalizeSound } = globalThis.UnchiSound;
  const { width: W, height: H, floorY } = L.WORLD;
  const $ = (id) => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const STICK_COLORS = ['#f2b91d', '#ee7b5b', '#5b93c7'];
  const STICK_NAMES = ['上の棒', '真ん中の棒', '下の棒'];
  const FIXED_DT = 1 / 120;
  const RESULT_DELAY = 0.7; // 最後の1個が落ちたのを見せてから結果を出す
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let mode = 'title'; // title | settings | playing | paused | ending | result
  let level = 'easy';
  let game = null;
  let effects = [];
  let endTimer = 0;
  let shake = 0;
  let last = 0;
  let accumulator = 0;

  // --- 保存（保存できない環境では、開いている間だけ覚える） ---
  const memory = {};
  function load(name) {
    try {
      return localStorage.getItem(`unchi-stab:${name}`) ?? memory[name];
    } catch {
      return memory[name];
    }
  }
  function save(name, value) {
    memory[name] = value;
    try {
      localStorage.setItem(`unchi-stab:${name}`, value);
    } catch { /* プライベートモードなど */ }
  }

  const getBest = (key) => Number(load(`best:${key}`)) || 0;
  const setBest = (key, score) => save(`best:${key}`, String(score));

  function loadJson(name) {
    try {
      return JSON.parse(load(name) ?? 'null');
    } catch {
      return null;
    }
  }
  const skins = normalizeSkins(loadJson('skins')); // { background, stick, poop }
  const skin = (group) => CATALOG[group].items[skins[group]];
  const soundOn = normalizeSound(loadJson('sound')); // { sfx, bgm }
  const sound = createSound(soundOn);

  // --- 画面 ---
  const ROLL = `<svg class="roll" viewBox="0 0 26 26" aria-hidden="true">
    <path d="M13 3h6c3 0 5 4 5 9v11H13z" fill="#fffaf0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="10" cy="12" rx="8" ry="9" fill="#fffaf0" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="10" cy="12" rx="2.6" ry="3.2" fill="#b98a5e" stroke="${INK}" stroke-width="1.5"/></svg>`;
  $('lives').innerHTML = ROLL.repeat(L.MAX_LIVES);

  function show(next) {
    mode = next;
    if (next === 'playing') sound.startBgm();
    else sound.stopBgm();
    $('title-screen').hidden = next !== 'title';
    $('settings-screen').hidden = next !== 'settings';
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
    sound.startBgm({ restart: true });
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

  // --- 設定 ---
  $('skin-groups').innerHTML = Object.entries(CATALOG)
    .map(([group, { label, items }]) => `<fieldset data-group="${group}"><legend>${label}</legend>${
      Object.entries(items)
        .map(([key, item]) => `<label class="skin"><input type="radio" name="${group}" value="${key}"${
          skins[group] === key ? ' checked' : ''}><canvas></canvas><span>${item.label}</span></label>`)
        .join('')
    }</fieldset>`)
    .join('');

  // 見本。width は見本の横幅に収めるゲーム内の長さ
  const THUMBNAILS = {
    background: { width: W, draw: (c, item) => item.draw(c, W, H, floorY) },
    stick: { width: 84, draw: (c, item) => item.draw(c, 8, 30, 130) },
    poop: {
      width: 96,
      draw: (c, item) => {
        c.translate(48, 37);
        item.draw(c, { line: (w) => w, stabbed: false, time: 0 });
      },
    },
  };

  function drawThumbnails() {
    for (const input of $('skin-groups').querySelectorAll('input')) {
      const thumb = input.nextElementSibling;
      const { width, draw: drawItem } = THUMBNAILS[input.name];
      const ratio = pixelRatio();
      thumb.width = Math.round(thumb.clientWidth * ratio);
      thumb.height = Math.round(thumb.clientHeight * ratio);
      const c = thumb.getContext('2d');
      c.scale(thumb.width / width, thumb.width / width);
      drawItem(c, CATALOG[input.name].items[input.value]);
    }
  }

  function applyBackground() {
    const { page } = skin('background');
    document.documentElement.style.setProperty('--wall', page);
    document.querySelector('meta[name="theme-color"]').content = page;
    renderBackdrop();
  }

  $('skin-groups').addEventListener('change', (e) => {
    skins[e.target.name] = e.target.value;
    save('skins', JSON.stringify(skins));
    if (e.target.name === 'background') applyBackground();
  });
  for (const input of $('sound-settings').querySelectorAll('input')) {
    input.checked = soundOn[input.name];
    input.addEventListener('change', () => {
      soundOn[input.name] = input.checked;
      save('sound', JSON.stringify(soundOn));
      sound.unlock();
      // ON にしたら、その場で試し聴きできるようにする（BGM は設定を閉じると止まる）
      if (input.name === 'bgm') {
        if (input.checked) sound.startBgm({ restart: true });
        else sound.stopBgm();
      } else {
        sound.hit('normal');
      }
    });
  }

  $('open-settings').addEventListener('click', () => {
    show('settings');
    drawThumbnails();
  });
  $('close-settings').addEventListener('click', showTitle);

  // --- 入力 ---
  // 着信などで音が止められても、次の操作で復帰させる
  for (const type of ['pointerdown', 'pointerup', 'keydown']) {
    addEventListener(type, sound.unlock, { capture: true });
  }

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
      else if (mode === 'settings') showTitle();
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
          if (ev.type === 'drop') {
            shake = 0.25;
            sound.drop();
          } else {
            sound.hit(ev.size);
          }
        }
        game.events = [];
        updateHud();
      }
      if (game.over) {
        endTimer = RESULT_DELAY;
        mode = 'ending';
        sound.stopBgm();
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
  const pixelRatio = () => Math.min(devicePixelRatio || 1, 3);

  // 背景は動かないので、一度だけ描いて使い回す（画面の揺れぶん、左右に余白を持つ）
  const MARGIN = 20;
  const backdrop = document.createElement('canvas');
  function renderBackdrop() {
    const scale = canvas.width / W;
    backdrop.width = Math.ceil((W + MARGIN * 2) * scale);
    backdrop.height = canvas.height;
    const c = backdrop.getContext('2d');
    c.setTransform(scale, 0, 0, scale, MARGIN * scale, 0);
    skin('background').draw(c, W, H, floorY);
  }

  function drawPoop({ x, y, size }, stabbed) {
    const { scale } = L.SIZES[size];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    skin('poop').draw(ctx, {
      // 縮小しても輪郭が消えないよう、線は倍率ほどには細くしない
      line: (w) => w / Math.sqrt(scale),
      stabbed,
      time: calmMotion.matches ? 0 : last / 1000,
    });
    ctx.restore();
  }

  function drawStick(stick, index) {
    const { y, tipX } = stick;
    const { draw: drawShape } = skin('stick');
    drawShape(ctx, tipX, y, W + 30);
    if (stick.stuck.length) {
      for (const p of stick.stuck) drawPoop(p, true);
      // 突き抜けた先端だけを、うんちの手前にもう一度描く
      const front = Math.min(...stick.stuck.map((p) => p.x - 18 * L.SIZES[p.size].scale));
      ctx.save();
      ctx.beginPath();
      ctx.rect(-MARGIN, y - 40, front + MARGIN, 80);
      ctx.clip();
      drawShape(ctx, tipX, y, W + 30);
      ctx.restore();
    }

    // 得点の札
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = STICK_COLORS[index];
    ctx.beginPath();
    ctx.roundRect(W - 34, y - 48, 44, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${stick.bonus}`, W - 16, y - 31);
  }

  function drawSplat(fx) {
    ctx.globalAlpha = Math.min(1, (2 - fx.age) / 0.6);
    ctx.fillStyle = skin('poop').splat;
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
    ctx.font = `700 30px ${FONT}`;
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, Math.round((dx - MARGIN) * scale), 0);
    ctx.setTransform(scale, 0, 0, scale, dx * scale, 0);
    for (const fx of effects) if (fx.type === 'drop') drawSplat(fx);
    if (game) for (const p of game.poops) drawPoop(p, false);
    (game ? game.sticks : idleSticks).forEach(drawStick);
    for (const fx of effects) if (fx.type === 'hit') drawPoints(fx);
  }

  function resize() {
    const ratio = pixelRatio();
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    renderBackdrop();
    draw();
    if (mode === 'settings') drawThumbnails();
  }
  applyBackground();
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
