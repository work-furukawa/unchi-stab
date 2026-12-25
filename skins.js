// 着せ替え（背景・刺す棒・うんち）の見た目。当たり判定や得点には影響しない。
(function (root) {
  'use strict';

  const INK = '#3b2314';
  const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif';

  // points: [x, y, x, y, ...]
  function poly(ctx, points, fill, stroke = true) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) ctx.stroke();
  }

  function oval(ctx, x, y, rx, ry, fill, stroke = true) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) ctx.stroke();
  }

  function box(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function lines(ctx, segments, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }

  // --- 背景 ---
  // 画面の揺れで端が見えないよう、左右と上下に 20px はみ出して描く。
  // うんちが見やすいよう、床より上は淡い色にそろえる。
  // page は画面の外側の色。上に濃い文字が乗るので明るい色にする。

  function embers(ctx, W, y, base) {
    box(ctx, -20, y, W + 40, 80, base);
    for (let i = 0; i < 17; i++) {
      oval(ctx, -8 + i * 24, y + 20 + (i % 3) * 7, 14, 8, i % 2 ? '#f0a04a' : '#e2703c', false);
    }
  }

  function drawToilet(ctx, W, H, floorY) {
    box(ctx, -20, -20, W + 40, H + 40, '#cfe9e2');
    const grid = [];
    for (let x = 0; x <= W; x += 60) grid.push([x, -20, x, floorY]);
    for (let y = 50; y < floorY; y += 60) grid.push([-20, y, W + 20, y]);
    lines(ctx, grid, '#b9dad2', 2);
    box(ctx, -20, floorY, W + 40, H - floorY + 20, '#8fb4b0');
    box(ctx, -20, floorY, W + 40, 6, '#769c98');
  }

  function drawYakitori(ctx, W, H, floorY) {
    box(ctx, -20, -20, W + 40, H + 40, '#f6e3bd');
    const planks = [];
    for (let x = 30; x <= W; x += 60) planks.push([x, -20, x, floorY]);
    lines(ctx, planks, '#ead0a0', 2);
    // のれん
    for (let i = 0; i < 4; i++) {
      box(ctx, i * 90 + 2, 0, 86, 50, '#86a3bd');
      ctx.fillStyle = '#f7f1e3';
      ctx.font = `700 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('やきとり'[i], i * 90 + 45, 26);
    }
    box(ctx, -20, -20, W + 40, 24, '#b98d5a');
    // お品書き
    ['ねぎま', 'つくね', 'かわ', 'レバー'].forEach((name, i) => {
      const x = 34 + i * 66;
      box(ctx, x, 215, 32, 92, '#fdf3da');
      ctx.fillStyle = '#c9a26c';
      ctx.font = `700 18px ${FONT}`;
      [...name].forEach((c, j) => ctx.fillText(c === 'ー' ? '｜' : c, x + 16, 236 + j * 24));
    });
    // ちょうちん
    for (const x of [60, 236]) {
      lines(ctx, [[x, 372, x, 392]], '#c9a26c', 2);
      oval(ctx, x, 428, 28, 34, '#f0ab8f', false);
      lines(ctx, [[x - 25, 414, x + 25, 414], [x - 28, 428, x + 28, 428], [x - 25, 442, x + 25, 442]], '#e39478', 2);
      box(ctx, x - 13, 390, 26, 7, '#b98d5a');
      box(ctx, x - 13, 459, 26, 7, '#b98d5a');
    }
    // 焼き台
    embers(ctx, W, floorY, '#6b4a40');
    box(ctx, -20, floorY, W + 40, 7, '#8f8a86');
  }

  function drawBarbecue(ctx, W, H, floorY) {
    box(ctx, -20, -20, W + 40, H + 40, '#d3edf6');
    oval(ctx, 62, 82, 30, 30, '#fbe08a', false);
    for (const [x, y] of [[210, 90], [110, 220], [280, 250]]) {
      oval(ctx, x, y, 42, 14, '#f3fbfd', false);
      oval(ctx, x - 8, y - 12, 22, 16, '#f3fbfd', false);
    }
    oval(ctx, 60, 520, 210, 130, '#c3e2ae', false);
    oval(ctx, 320, 540, 200, 120, '#b3d99d', false);
    for (const [x, y] of [[34, 420], [306, 440], [344, 456]]) {
      box(ctx, x - 4, y, 8, 40, '#b99a77');
      poly(ctx, [x, y - 62, x + 25, y + 8, x - 25, y + 8], '#93c487', false);
    }
    box(ctx, -20, 520, W + 40, 100, '#a9d490');
    // バーベキューコンロ
    lines(ctx, [[126, 540, 108, floorY], [214, 540, 232, floorY]], '#8d9297', 6);
    poly(ctx, [100, 508, 240, 508, 222, 546, 118, 546], '#a3a9ae', false);
    box(ctx, 94, 502, 152, 7, '#7d8388');
    for (const x of [116, 160, 204]) {
      lines(ctx, [[x - 12, 495, x + 30, 495]], '#b99a77', 2);
      ['#d98a6a', '#9fc36f', '#eebb5c'].forEach((c, i) => box(ctx, x - 8 + i * 11, 489, 10, 12, c));
    }
    box(ctx, -20, floorY, W + 40, H - floorY + 20, '#86b96d');
    box(ctx, -20, floorY, W + 40, 6, '#6fa258');
  }

  function drawIrori(ctx, W, H, floorY) {
    box(ctx, -20, -20, W + 40, H + 40, '#efe3cb');
    // 障子
    box(ctx, 30, 120, 120, 200, '#fdf9ee');
    const frame = [];
    for (let x = 30; x <= 150; x += 40) frame.push([x, 120, x, 320]);
    for (let y = 120; y <= 320; y += 40) frame.push([30, y, 150, y]);
    lines(ctx, frame, '#cdb28b', 4);
    // 柱と梁
    box(ctx, 262, -20, 26, floorY + 20, '#d2b68e');
    box(ctx, -20, 40, W + 40, 26, '#c6a67b');
    // 自在鉤と鉄びん
    lines(ctx, [[206, 66, 206, 474]], '#c6a67b', 5);
    ctx.strokeStyle = '#a39d96';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(206, 502, 25, Math.PI, 0);
    ctx.stroke();
    poly(ctx, [172, 512, 152, 498, 158, 520, 178, 534], '#a39d96', false);
    oval(ctx, 206, 524, 37, 25, '#a39d96', false);
    oval(ctx, 206, 501, 16, 5, '#8d8780', false);
    // 串焼きの魚
    for (const x of [44, 98, 320]) {
      lines(ctx, [[x, 498, x, floorY + 8]], '#b99a77', 4);
      oval(ctx, x, 536, 9, 25, '#b9c0c0', false);
      poly(ctx, [x, 556, x + 11, 572, x - 11, 572], '#b9c0c0', false);
    }
    // 炉
    embers(ctx, W, floorY + 4, '#cbc3b8');
    box(ctx, -20, floorY, W + 40, 9, '#9a7450');
  }

  const BACKGROUNDS = {
    toilet: { label: 'トイレ', page: '#bfe0d8', draw: drawToilet },
    yakitori: { label: '焼き鳥屋', page: '#eccf98', draw: drawYakitori },
    barbecue: { label: 'バーベキュー', page: '#b9dff0', draw: drawBarbecue },
    irori: { label: '囲炉裏', page: '#dcc7a2', draw: drawIrori },
  };

  // --- 刺す棒 ---
  // 先端が (tipX, y) に来るように、画面右外の endX まで描く。

  function outline(ctx) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  function drawPole(ctx, x, y, endX) {
    outline(ctx);
    poly(ctx, [x, y, x + 20, y - 6, endX, y - 6, endX, y + 6, x + 20, y + 6], '#e3b778');
  }

  const GRIP = 232; // 持ち手が始まる位置。一番右のうんちより手元側にする

  function drawKnife(ctx, x, y, endX) {
    outline(ctx);
    if (x + GRIP < endX) {
      poly(ctx, [x + GRIP, y - 8, endX, y - 8, endX, y + 9, x + GRIP, y + 9], '#7a4b35');
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y + 11, x + 40, y + 11);
    ctx.lineTo(x + GRIP, y + 11);
    ctx.lineTo(x + GRIP, y - 8);
    ctx.lineTo(x + 24, y - 8);
    ctx.closePath();
    ctx.fillStyle = '#e4ebee';
    ctx.fill();
    ctx.stroke();
    lines(ctx, [[x + 26, y + 5, x + GRIP - 4, y + 5]], '#a9b8bf', 2);
    outline(ctx);
    poly(ctx, [x + GRIP, y - 13, x + GRIP + 8, y - 13, x + GRIP + 8, y + 15, x + GRIP, y + 15], '#c9a24a');
  }

  function drawFinger(ctx, x, y, endX) {
    const skin = '#f6c9a4';
    outline(ctx);
    ctx.beginPath();
    ctx.moveTo(endX, y - 9);
    ctx.lineTo(x + 10, y - 9);
    ctx.quadraticCurveTo(x, y - 9, x, y);
    ctx.quadraticCurveTo(x, y + 9, x + 10, y + 9);
    ctx.lineTo(endX, y + 9);
    ctx.closePath();
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.stroke();
    // 爪と関節のしわ
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + 3, y - 5);
    ctx.quadraticCurveTo(x + 9, y - 1, x + 17, y - 3);
    ctx.lineTo(x + 17, y - 9);
    ctx.lineTo(x + 9, y - 9);
    ctx.closePath();
    ctx.fillStyle = '#ffe9e0';
    ctx.fill();
    ctx.stroke();
    lines(ctx, [
      [x + 32, y - 5, x + 32, y + 3], [x + 37, y - 4, x + 37, y + 2],
      [x + 130, y - 5, x + 130, y + 3], [x + 136, y - 4, x + 136, y + 2],
    ], '#c98f6a', 2);
    // 握った手
    if (x + GRIP < endX) {
      outline(ctx);
      for (const dy of [27, 16]) {
        ctx.beginPath();
        ctx.roundRect(x + GRIP + 4, y + dy - 7, 46, 15, 7);
        ctx.fillStyle = skin;
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.roundRect(x + GRIP + 24, y - 13, 100, 48, 14);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawHarpoon(ctx, x, y, endX) {
    outline(ctx);
    poly(ctx, [x + 30, y - 5, endX, y - 5, endX, y + 5, x + 30, y + 5], '#8fb0c4');
    poly(ctx, [
      x, y, x + 24, y - 12, x + 19, y - 4, x + 36, y - 4,
      x + 36, y + 4, x + 19, y + 4, x + 24, y + 12,
    ], '#cdd6da');
    // 柄に巻いた縄
    for (let i = 0; i < 4; i++) {
      poly(ctx, [x + 37 + i * 6, y - 7, x + 43 + i * 6, y - 7, x + 41 + i * 6, y + 7, x + 35 + i * 6, y + 7], '#ecd9ab');
    }
  }

  const STICKS = {
    pole: { label: '棒', draw: drawPole },
    knife: { label: 'ナイフ', draw: drawKnife },
    finger: { label: '指', draw: drawFinger },
    harpoon: { label: '銛', draw: drawHarpoon },
  };

  // --- うんち ---
  // 原点が中心、等倍の大きさで描く。line(w) は縮小しても細くなりすぎない線の太さ。

  function drawBody(ctx, line, color) {
    ctx.lineWidth = line(2.5);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    // 下の段から順に重ねる
    oval(ctx, 0, 12, 23, 10, color);
    oval(ctx, 0, 0, 17, 9, color);
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.quadraticCurveTo(-9, -17, 3, -24);
    ctx.quadraticCurveTo(3, -17, 9, -14);
    ctx.quadraticCurveTo(15, -4, 0, -4);
    ctx.quadraticCurveTo(-12, -4, -11, -9);
    ctx.fill();
    ctx.stroke();
  }

  function drawFace(ctx, line, stabbed) {
    ctx.strokeStyle = INK;
    if (stabbed) {
      const crosses = [];
      for (const x of [-8, 8]) {
        crosses.push([x - 3.5, -4.5, x + 3.5, 2.5], [x + 3.5, -4.5, x - 3.5, 2.5]);
      }
      lines(ctx, crosses, INK, line(2.5));
    } else {
      for (const x of [-7, 7]) {
        oval(ctx, x, 0, 5, 5, '#fff', false);
        oval(ctx, x, 1.5, 2.4, 2.4, INK, false);
      }
    }
    ctx.lineWidth = line(2);
    ctx.beginPath();
    if (stabbed) ctx.ellipse(0, 13, 3.5, 4, 0, 0, Math.PI * 2);
    else ctx.arc(0, 9, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // 左右対称の部品を、右側ぶんの描き方だけで両側に描く
  function mirrored(ctx, draw) {
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(side, 1);
      draw();
      ctx.restore();
    }
  }

  const BROWN = '#8a5429';

  function drawPlain(ctx, { line, stabbed }) {
    drawBody(ctx, line, BROWN);
    drawFace(ctx, line, stabbed);
  }

  function drawWinged(ctx, { line, stabbed, time }) {
    const angle = stabbed ? 0.7 : Math.sin(time * 14) * 0.35 - 0.1;
    mirrored(ctx, () => {
      ctx.translate(13, 0);
      ctx.rotate(angle);
      ctx.lineWidth = line(2.2);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.quadraticCurveTo(6, -18, 28, -19);
      ctx.quadraticCurveTo(29, -11, 23, -8);
      ctx.quadraticCurveTo(25, -2, 18, 0);
      ctx.quadraticCurveTo(17, 6, 0, 8);
      ctx.closePath();
      ctx.fillStyle = '#fffdf6';
      ctx.fill();
      ctx.stroke();
    });
    drawPlain(ctx, { line, stabbed });
  }

  function drawStrong(ctx, { line, stabbed }) {
    mirrored(ctx, () => {
      ctx.lineWidth = line(2.4);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      // 力こぶを作った腕。刺されると下がる
      ctx.translate(17, 6);
      if (stabbed) ctx.rotate(1.1);
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(19, 5);
      ctx.quadraticCurveTo(26, 3, 24, -17);
      ctx.lineTo(15, -17);
      ctx.lineTo(15, -7);
      ctx.quadraticCurveTo(7, -14, 0, -4);
      ctx.closePath();
      ctx.fillStyle = '#a5683a';
      ctx.fill();
      ctx.stroke();
      oval(ctx, 19, -20, 7, 6, '#a5683a');
    });
    drawBody(ctx, line, BROWN);
    // はちまき
    poly(ctx, [-13, -12, 11, -12, 13, -6, -14, -6], '#e2574c');
    drawFace(ctx, line, stabbed);
    if (!stabbed) lines(ctx, [[-13, -7, -3, -3], [13, -7, 3, -3]], INK, line(2.8));
  }

  function drawHard(ctx, { line, stabbed }) {
    ctx.lineWidth = line(2.5);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    // 石のように角ばった3段
    poly(ctx, [-23, 12, -17, 4, 16, 4, 23, 11, 20, 20, 9, 22, -12, 22, -21, 19], '#94887d');
    poly(ctx, [-17, 0, -12, -8, 11, -8, 17, -1, 13, 8, -13, 8], '#a4988c');
    poly(ctx, [-11, -8, -7, -16, 3, -24, 5, -16, 11, -12, 9, -6, -8, -6], '#b3a89c');
    lines(ctx, [[-5, -13, 1, -18], [-17, 11, -12, 8]], '#e6dfd6', line(2.4));
    const cracks = [[15, 6, 11, 12], [11, 12, 15, 17], [-15, 21, -12, 16]];
    if (stabbed) cracks.push([4, -20, 0, -13], [0, -13, 5, -8], [-20, 13, -13, 15], [-13, 15, -9, 21]);
    lines(ctx, cracks, INK, line(1.8));
    drawFace(ctx, line, stabbed);
  }

  // splat は床に落ちたときの色
  const POOPS = {
    plain: { label: 'ふつう', splat: BROWN, draw: drawPlain },
    winged: { label: '羽つき', splat: BROWN, draw: drawWinged },
    strong: { label: '力自慢', splat: BROWN, draw: drawStrong },
    hard: { label: 'カチカチ', splat: '#94887d', draw: drawHard },
  };

  const CATALOG = {
    background: { label: '背景', items: BACKGROUNDS },
    stick: { label: '刺す棒', items: STICKS },
    poop: { label: 'うんち', items: POOPS },
  };

  // 保存データが壊れていたり、知らない種類だったりしたら初期の見た目に戻す
  function normalize(saved) {
    const result = {};
    for (const [group, { items }] of Object.entries(CATALOG)) {
      const key = saved?.[group];
      result[group] = typeof key === 'string' && Object.hasOwn(items, key) ? key : Object.keys(items)[0];
    }
    return result;
  }

  const api = { INK, FONT, CATALOG, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UnchiSkins = api;
})(globalThis);
