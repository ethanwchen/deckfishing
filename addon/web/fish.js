/* Every fish is drawn in code from its species entry plus its own genes: a few big flat shapes in two to four
   colors, no outlines, and a clear eye. The same painting becomes a pixel sprite and the skin of the 3D fish.
   Unit space: 180 by 135, center at 0, nose near +50, tail to the left, y down. */
(function () {
  const DF = (window.DF = window.DF || {}), INK = (DF.INK = "#161e2c"), CREAM = "#feefd6", BLACK = "#10131c", TAU = Math.PI * 2, VW = 180, VH = 135;

  // ---- color
  function toHsl(hex) {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l * 100]; const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s * 100, l * 100];
  }
  function hslRgb(h, s, l) { h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(3, Math.min(97, l)) / 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
  const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  /* pull a color halfway to the game palette, so any mix of genes still belongs in the world */
  function earth(c) { if (!DF.snap) return hex(c); const p = DF.snap(...c); return hex(c.map((v, i) => v * .45 + p[i] * .55)); }
  const shift = (h, dh, ds = 1, dl = 0) => { const c = toHsl(h); return earth(hslRgb(c[0] + dh, c[1] * ds, c[2] + dl)); };
  const mix = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };

  function palette(sp, g) {
    const h = g.hue || 0, m = g.morph, x = g.x; let [back, base, belly, fin, accent] = sp.pal.map((c) => shift(c, h)), eye = BLACK, white = CREAM;
    if (m === "albino") { back = shift("#f0b8b0", h * .5); base = shift("#f8ddd2", h * .5); belly = "#fffaf0"; fin = shift("#e88f92", h * .5); accent = shift("#f0b0a8", h * .5); eye = "#c22b45"; }
    if (m === "ink") { back = "#10131f"; base = "#232842"; belly = "#454a70"; fin = "#161a2e"; accent = shift("#6a5fa8", h); }
    if (m === "gold") { back = "#c47a12"; base = "#f0b429"; belly = "#fbe08a"; fin = "#d98a14"; accent = "#fff0b8"; }
    if (m === "neon") { back = "#151433"; base = "#1f1c4a"; belly = "#2c2766"; const n = 165 + h * 2; fin = hex(hslRgb(n, 85, 60)); accent = hex(hslRgb(n + 130, 85, 66)); }
    if (m === "ghost") { back = "#8fbcc4"; base = "#b9d9d8"; belly = "#dcebe2"; fin = "#a3cbd0"; accent = "#fffaf0"; }
    if (m === "galaxy") { back = "#1c1650"; base = "#4a2f96"; belly = "#b04fb8"; fin = "#6b46c8"; accent = "#ffe9a0"; }
    if (m === "calico") { back = "#f3e6cc"; base = "#fffaf0"; belly = "#fffaf0"; fin = "#e8813a"; accent = "#e8813a"; }
    const pale = toHsl(base)[2] > 78, P = { back, base, belly, fin, accent, eye, white, line: pale ? mix(back, "#7a4a3a", .55) : mix(back, BLACK, .5), finD: mix(fin, pale ? "#c08a70" : BLACK, pale ? .3 : .24) }; return x ? sick(P, x) : P;
  }

  // ---- drawing
  function spline(c, pts, closed) {
    const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), k = 1 / 6; c.bezierCurveTo(b[0] + (d[0] - a[0]) * k, b[1] + (d[1] - a[1]) * k, d[0] - (e[0] - b[0]) * k, d[1] - (e[1] - b[1]) * k, d[0], d[1]); } if (closed) c.closePath();
  }
  function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function shape(c, pts, fill, line, w) { c.beginPath(); spline(c, pts, true); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } }
  function poly(c, pts, fill, line, w) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } }
  function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function stroke(c, pts, w, col) { c.lineCap = c.lineJoin = "round"; c.beginPath(); spline(c, pts, false); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  const blob = (x, y, s, r, sy = .8) => { const p = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = s * (.8 + r() * .4); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q * sy]); } return p; };
  const star = (c, x, y, s, col) => poly(c, [[x, y - s], [x + s * .3, y - s * .3], [x + s, y], [x + s * .3, y + s * .3], [x, y + s], [x - s * .3, y + s * .3], [x - s, y], [x - s * .3, y - s * .3]], col);

  // ---- bodies: outline points from nose over the back to the tail root, then along the belly
  const sym = (h, k = 1, x0 = -34) => ({ top: [[43, -h * .62], [24, -h * .98], [2, -h], [-18, -h * .66], [x0, -h * .3]], bot: [[x0, h * .3 * k], [-18, h * .64 * k], [2, h * k], [24, h * .95 * k], [43, h * .56 * k]] });
  const BODY = {
    slim: { ...sym(14), eye: [32, -3, 7], tail: 17, fin: .8, fat: .8 },
    oval: { ...sym(25), eye: [29, -6, 9], tail: 19, fin: 1.05, fat: .62 },
    torpedo: { ...sym(18), eye: [32, -4, 7.6], tail: 20, fin: 1, fat: .75 },
    bass: { ...sym(21.5), eye: [30, -5, 8.4], tail: 20, fin: 1.05, fat: .7 },
    long: { ...sym(13, 1, -46), eye: [33, -3, 6.6], tail: 17, fin: .85, fat: .85 },
    disc: { top: [[39, -13], [22, -32], [-2, -38], [-22, -23], [-32, -7]], bot: [[-32, 7], [-22, 23], [-2, 37], [22, 31], [39, 12]], eye: [26, -8, 8.6], tail: 17, fin: 1.1, fat: .36 },
    ball: { top: [[45, -14], [28, -31], [2, -36], [-20, -23], [-32, -7]], bot: [[-32, 7], [-20, 23], [2, 37], [28, 33], [45, 15]], eye: [26, -11, 10.5], tail: 14, fin: .8, fat: .82 },
    hatchet: { top: [[43, -11], [26, -18], [4, -17], [-16, -10], [-32, -5]], bot: [[-32, 5], [-18, 8], [-2, 26], [20, 34], [40, 16]], eye: [27, -2, 10], tail: 14, fin: .8, fat: .42 },
    mahi: { top: [[49, -16], [38, -28], [12, -21], [-14, -11], [-36, -4]], bot: [[-36, 4], [-14, 10], [12, 15], [36, 15], [48, 8]], eye: [35, -5, 7.4], tail: 23, fin: .9, fat: .55 },
    shark: { ...sym(16, 1, -38), eye: [32, -3, 6], tail: 24, fin: 1.15, fat: .8 },
    whale: { top: [[47, -14], [32, -27], [6, -29], [-20, -17], [-42, -5]], bot: [[-42, 5], [-20, 14], [6, 23], [30, 24], [47, 13]], eye: [30, 0, 6.6], tail: 20, fin: 1.1, fat: .85 },
    mola: { top: [[44, -16], [26, -33], [0, -37], [-20, -33], [-30, -15]], bot: [[-30, 15], [-20, 33], [0, 37], [26, 33], [44, 16]], eye: [27, -9, 9], tail: 0, fin: .8, fat: .4 },
    angler: { top: [[43, -20], [26, -33], [2, -32], [-18, -18], [-33, -7]], bot: [[-33, 7], [-18, 20], [4, 33], [28, 34], [46, 19]], eye: [24, -14, 8.4], tail: 16, fin: .85, fat: .72 },
    tadpole: { top: [[46, -12], [32, -22], [12, -20], [-6, -7], [-58, -2]], bot: [[-58, 2], [-6, 7], [12, 20], [32, 21], [46, 11]], eye: [29, -6, 9], tail: 0, fin: 0, fat: .85 },
  };
  /* an eel is a tapering ribbon along a wavy spine */
  const eelBody = (wide, wave, o) => { const n = 11, spine = [], top = [], bot = []; for (let i = 0; i <= n; i++) { const u = i / n, x = 42 - u * 112, y = Math.sin(u * 7.2 + .2) * wave * Math.min(1, u * 2.4), w = wide * Math.pow(1 - u, .55) + 1; spine.push([x, y]); top.push([x, y - w]); bot.unshift([x, y + w]); } return { top, bot, spine, tail: 0, fin: .4, fat: .9, like: "eel", ...o }; };
  BODY.eel = eelBody(13.5, 11, { eye: [36, -4, 6.8] });
  const SPECIAL = new Set(["jelly", "squid", "octo", "seahorse", "crab"]), PLANS = {}, EXTRA = {};
  /* How a body moves. pace: speed of the beat. swing: turn of the limbs listed in the plan's `swing`. wing: how far it folds along its back,
     like a ray. fluke: tail up and down, like a whale. wag: tail side to side, like a fish. soft: the squeeze of a jelly. */
  // low: lives on the seabed. front: has no side to turn, it always faces you. walk: the legs go only as far as the body does
  const GAIT = { jelly: { soft: 1, front: 1 }, squid: { soft: 1 }, octo: { soft: 1, low: 1, front: 1 }, seahorse: { soft: 1, low: 1 }, crab: { soft: 1, low: 1, front: 1 }, whale: { pace: .5, fluke: 1, wag: 0 } };
  function bodyY(pts, x) { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; if ((x <= ax && x >= bx) || (x >= ax && x <= bx)) return ay + (by - ay) * ((x - ax) / (bx - ax || 1)); } return pts[x > 0 ? 0 : pts.length - 1][1]; }

  // ---- markings: always a few big ones, never a sprinkle
  function pattern(c, sp, P, B, r) {
    const T = B.top[2][1], b = B.bot[2][1], a = P.accent, up = (x) => bodyY(B.top, x), dn = (x) => bodyY([...B.bot].reverse(), x), mid = (x) => (up(x) + dn(x)) / 2;
    switch (sp.pat) {
      case "bands": if (B.like === "eel") { for (const x of [16, -4, -24, -44]) poly(c, [[x + 6, up(x + 6) - 3], [x - 6, up(x - 6) - 3], [x - 4, dn(x) - 3], [x + 2, dn(x) - 3]], P.back); break; } for (const [x, w] of [[14, 9], [-4, 9], [-21, 7]]) poly(c, [[x + w / 2 + 2, T * 1.2], [x - w / 2 + 2, T * 1.2], [x - w * .2, b * .5], [x + w * .2, b * .5]], P.back); break;
      case "whitebands": for (const [x, w] of [[14, 11], [-11, 10], [-31, 7]]) stroke(c, [[x, T * 1.4], [x + 5, 0], [x, b * 1.4]], w, a); break;
      case "spots": if (B.like === "eel") { for (const [x, d, s] of [[18, -4, 4.4], [4, 5, 4], [-8, -4, 4.4], [-22, 3, 3.8], [-36, -2, 3.2], [-50, 0, 2.6]]) dot(c, x, mid(x) + d, s, a); break; } for (const [x, y, s] of [[10, .62, 5.4], [-5, .34, 4.6], [-12, .74, 4.4], [2, .02, 3.8], [-24, .3, 3.8], [18, .1, 3.4]]) dot(c, x, T * y, s, a); break;
      case "trout": stroke(c, [[22, 2], [0, 3], [-44, 0]], 8, a); for (const [x, y] of [[14, .66], [2, .5], [-9, .7], [-20, .42], [6, .84]]) dot(c, x, T * y, 2.7, P.line); break;
      case "line": stroke(c, [[20, 0], [0, 1], [-44, 0]], 5.6, a); break;
      case "scales": for (let k = 0; k < 2; k++) for (let x = 12 - k * 5; x > -28; x -= 11) { c.beginPath(); c.arc(x, T * (.48 - k * .42), 5, Math.PI * .5, Math.PI * 1.5); c.strokeStyle = P.back; c.lineWidth = 3.2; c.stroke(); } break;
      case "patches": for (const [x, y, s] of [[13, -12, 13], [-14, -7, 12], [-33, 0, 7], [36, -15, 7]]) shape(c, blob(x, y, s, r), a); break;
      case "eyeband": stroke(c, [[27, -50], [26, 50]], 13, a); stroke(c, [[-26, -40], [-26, 40]], 7, a); break;
      case "squiggle": if (B.like === "eel") { for (const x of [20, 6, -8, -22, -36, -48]) stroke(c, [[x + 3, up(x) - 2], [x - 2, mid(x) - 1]], 4.2, a); break; } for (const x of [16, 3, -10, -23]) stroke(c, [[x, T * 1.2], [x + 5, T * .7], [x - 1, T * .35], [x + 3, T * -.05]], 4.4, a); break;
      case "scutes": for (let i = 0, x = 16; i < 6; i++, x -= 11) { const s = 5.4 - i * .4; poly(c, [[x + s, -2], [x, -2 - s], [x - s, -2], [x, -2 + s]], a); } break;
      case "lights": for (let i = 0, x = 18; i < 5; i++, x -= 11) dot(c, x, b * (.44 - Math.abs(i - 1.5) * .06), 3.6, a); break;
      case "stars": for (const [x, y, s] of [[8, .5, 8], [-13, .15, 6.4], [-6, .84, 5], [6, -.35, 5], [-28, .3, 4.6]]) star(c, x, T * y, s, a); break;
      case "quarters": c.fillStyle = P.fin; c.fillRect(0, -60, 70, 60); c.fillStyle = P.back; c.fillRect(-70, 0, 70, 60); break;
    }
  }
  /* colors that belong to the morph and not the species */
  function morphOver(c, m, box, r, P) {
    const [x0, y0, w, h] = box, X = (k) => x0 + w * k, Y = (k) => y0 + h * k;
    if (m === "calico") for (const [x, y, s, k] of [[.74, .22, .17, 0], [.42, .3, .16, 1], [.2, .56, .13, 0], [.56, .74, .1, 1], [.9, .5, .07, 1]]) shape(c, blob(X(x), Y(y), s * w, r), k ? "#2a2a3a" : "#e8813a");
    if (m === "galaxy") { poly(c, [[X(.58), Y(-.2)], [X(1.2), Y(-.2)], [X(1.2), Y(1.2)], [X(.86), Y(1.2)]], "#1c1650"); poly(c, [[X(-.2), Y(.5)], [X(.34), Y(1.2)], [X(-.2), Y(1.2)]], "#2f9fc0"); for (const [x, y, s] of [[.5, .3, .075], [.3, .42, .05], [.62, .62, .05], [.72, .2, .04], [.44, .74, .045]]) star(c, X(x), Y(y), s * w, x < .55 ? "#ffe9a0" : "#fffaf0"); }
    if (m === "gold") for (const [x, k] of [[.44, .1], [.62, .045]]) poly(c, [[X(x), Y(-.1)], [X(x + k), Y(-.1)], [X(x + k - .16), Y(1.1)], [X(x - .16), Y(1.1)]], "#fff0b8");
  }

  // ---- fish with a spine. Returns the layers so that the 3D fish knows what is body and what is fin.
  function planFish(sp, g) {
    const B = BODY[sp.body], kind = B.like || sp.body, ex = new Set(sp.ex), P = palette(sp, g), long = 1 + .42 * (g.fin || 0), F = B.fin * long, eel = kind === "eel", top = B.top[2][1], bot = B.bot[2][1], tx = eel ? -70 : B.top[4][0], up = (x) => bodyY(B.top, x), dn = (x) => bodyY([...B.bot].reverse(), x), plain = !["calico", "galaxy", "ghost"].includes(g.morph), r = rng(sp.id.length * 131 + 7), extras = sp.ex.map((e) => EXTRA[e]).filter(Boolean), nose = B.nose ? B.nose : ex.has("longsnout") ? 61 : ex.has("snout") ? 59 : 50;
    const outline = eel ? [[51, 1], ...B.top, [-72, B.spine[11][1]], ...B.bot] : [[nose, kind === "angler" ? 0 : ex.has("longsnout") ? 4 : 1], ...B.top, ...B.bot], grim = ex.has("teeth");
    const Q = { sp, g, P, B, ex, up, dn, top, bot, tx, long, F, plain, r, nose }, more = (c, part) => { for (const e of extras) if (e[part]) e[part](c, Q); }, no = (what) => extras.some((e) => e.no && e.no.includes(what)); // an extra can draw more, and can replace a part
    const behind = (c) => {
      more(c, "behind"); if (B.tail && !no("tail")) { const s = B.tail * (.75 + .25 * long), tl = tx - s * long, col = ex.has("yellowtail") && !g.morph ? "#f3bf3a" : P.fin; let p;
        if (kind === "shark") p = [[tx + 8, -5], [tl - 2, -s * 1.15], [tx - 9, 0], [tl + 6, s * .8], [tx + 8, 5]]; else if (kind === "whale") p = [[tx + 10, -5], [tl - 2, -s * .95], [tl + 8, 0], [tl - 2, s * .8], [tx + 10, 6]]; else if (ex.has("fantail") || g.fin) p = [[tx + 9, -7], [tx - s * .4, -s], [tl - 6, -s * .95], [tl + 5, 0], [tl - 6, s], [tx - s * .3, s * .85], [tx + 9, 7]]; else p = [[tx + 9, -7], [tl + 1, -s * .92], [tl + s * .42, 0], [tl + 1, s * .92], [tx + 9, 7]]; shape(c, p, col);
      } else if (kind === "mola") shape(c, [[-22, -27], [-42, -15], [-37, -5], [-43, 5], [-37, 15], [-22, 27]], P.fin); else if (kind === "tadpole") shape(c, [[-4, -9], [-34, -15 * long], [-66, -1], [-34, 13 * long], [-4, 9]], P.fin);
      if (ex.has("ribbon")) { stroke(c, [[-44, 4], [-54, 22], [-42, 34], [-54, 52]], 4, P.finD); for (const [x, y, q] of [[-50, 24, P.back], [-47, 42, P.accent]]) { poly(c, [[x, y], [x - 11, y - 7], [x - 11, y + 7]], q); poly(c, [[x, y], [x + 11, y - 7], [x + 11, y + 7]], q); } }
      if (no("dorsal")) { /* drawn by the extra */ } else if (ex.has("ridge")) { const p = [[40, up(38) + 6]]; for (let x = 34, i = 0; x >= -62 && x > tx + 4; x -= 9, i++) p.push([x + 3, up(x) - (i % 2 ? 6 : 13) * long * (eel ? 1 - i * .05 : 1)]); for (let x = tx + 4; x < 40; x += 12) p.push([x, up(x) + 6]); poly(c, p, P.fin); }
      else if (ex.has("sail")) shape(c, [[22, top * .5], [18, top - 26 * long], [2, top - 30 * long], [-18, top - 14 * long], [-22, top * .3]], P.fin); else if (ex.has("spiny")) { const h = 16 * F; poly(c, [[22, top * .7], [18, top - h * .8], [10, top - h * .2], [6, top - h], [-2, top - h * .2], [-6, top - h * .9], [-13, top - h * .1], [-18, top - h * .5], [-24, top * .3]], P.fin); }
      else if (kind === "shark") poly(c, [[16, top * .7], [-4, top - 22 * long], [-10, top * .6]], P.fin); else if (kind === "mola") { const k = .8 + .2 * long; for (const s of [-1, 1]) shape(c, [[6, 28 * s], [-5, 60 * k * s], [-18, 62 * k * s], [-24, 24 * s]], P.fin); }
      else if (F && !["whale", "eel"].includes(kind)) shape(c, [[20, top * .75], [10, top - 11 * F], [-10, top - 12 * F], [-22, top * .55 - 4 * F], [-20, top * .3]], P.fin);
      if (F && !no("anal") && !["whale", "eel", "mola", "shark", "ball"].includes(kind)) shape(c, [[2, bot * .75], [-7, bot + 10 * F], [-18, bot * .7 + 9 * F], [-22, bot * .3]], P.fin);
      if (ex.has("spines")) for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + .1, x = 6 + Math.cos(a) * 34, y = Math.sin(a) * 33; if (x > 34) continue; poly(c, [[x + Math.sin(a) * 5, y - Math.cos(a) * 5], [x + Math.cos(a) * 14, y + Math.sin(a) * 14], [x - Math.sin(a) * 5, y + Math.cos(a) * 5]], g.morph ? P.fin : sp.id === "jester" ? P.accent : P.back); }
      if (ex.has("mane")) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = 18 - i * 8, h = (43 - Math.abs(i - 2.2) * 4) * (.85 + .15 * long); stroke(c, [[x, s * 12], [x - 5, s * h * .7], [x - 14, s * h]], 5.4, i % 2 ? P.belly : P.fin); }
      if (ex.has("sword")) poly(c, [[38, -8], [88, -1], [38, 5]], P.back); if (ex.has("fluffy")) for (const [x, y, s] of [[22, -20, 13], [3, -26, 15], [-17, -17, 13], [17, 20, 12], [-3, 23, 14], [-20, 13, 11]]) dot(c, x, y, s, P.belly);
      if (ex.has("moss")) for (const x of [12, -4, -20]) shape(c, [[x + 6, up(x) + 4], [x + 2, up(x) - 10], [x - 6, up(x) - 6], [x - 9, up(x) + 4]], "#5f9a56");
      if (ex.has("bigmouth")) shape(c, [[50, -12], [62, -6], [60, 24], [40, 32], [14, 20], [20, 0]], P.base);
    };
    const solid = [outline]; if (ex.has("hammer")) solid.push([[40, -25], [53, -26], [55, 0], [53, 26], [40, 25], [35, 0]]); if (ex.has("bigmouth")) solid.push([[50, -10], [58, -5], [57, 20], [40, 28], [16, 16], [20, 0]]); for (const e of extras) if (e.solid) { solid.push(...e.solid(Q)); solid.forEach((p, i) => { solid[i] = wind(p); }); }
    const skin = (c) => {
      c.fillStyle = P.base; c.fillRect(-90, -68, 180, 136);
      const band = (list, k, off) => { c.beginPath(); c.moveTo(90, off < 0 ? -70 : 70); for (let x = 90; x >= -90; x -= 6) { const a = up(Math.max(tx, Math.min(43, x))), b = dn(Math.max(tx, Math.min(43, x))); c.lineTo(x, a + (b - a) * k); } c.lineTo(-90, off < 0 ? -70 : 70); c.fill(); };
      if (sp.pat !== "quarters") { c.fillStyle = P.back; band(0, kind === "whale" ? .5 : .3, -1); c.fillStyle = P.belly; band(0, kind === "whale" ? .68 : .72, 1); }
      more(c, "shade"); if (plain) { pattern(c, sp, P, B, r); more(c, "marks"); } morphOver(c, g.morph, [-44, top, 94, bot - top], r, P); more(c, "face");
      if (ex.has("greenhead") && plain && !g.morph) { c.fillStyle = P.accent; c.beginPath(); c.arc(50, 0, 32, 0, TAU); c.fill(); }
      if (ex.has("hammer")) { c.fillStyle = P.base; c.fillRect(38, -40, 30, 80); }
      if (g.morph === "ghost") { stroke(c, eel ? B.spine : [[20, 0], [-10, 1], [tx, 0]], 4, P.accent); for (let i = 0; i < 4; i++) { const x = 12 - i * 11, a = up(x) * .56, b = dn(x) * .56; stroke(c, [[x, a], [x - 4, (a + b) / 2], [x, b]], 3.6, P.accent); } }
      if (g.morph === "neon") { c.beginPath(); spline(c, outline, true); c.strokeStyle = P.fin; c.lineWidth = 7; c.stroke(); }
      if (ex.has("gilldot") && plain) shape(c, [[14, -9], [8, -3], [9, 6], [16, 5], [18, -3]], P.accent);
    };
    const front = (c) => {
      if (ex.has("wings")) shape(c, [[16, 2], [4, -30 * long], [-22, -38 * long], [-18, -14], [0, 6]], P.finD); else if (F && !eel && !no("pec")) { const k = kind === "whale" || kind === "shark" ? 1.8 : 1; shape(c, [[11, bot * .22], [2, bot * .26], [-9 * k * long, bot * .4 + 9 * k * F], [2, bot * .45 + 11 * k * F], [12, bot * .55]], P.finD); }
      if (no("mouth")) { /* drawn by the extra */ } else if (ex.has("lure")) { shape(c, [[52, -4], [40, 14], [14, 9], [22, 22], [42, 24], [53, 10]], "#33131f"); for (const [x, y] of [[46, 5], [37, 11], [27, 12]]) poly(c, [[x + 5, y - 3], [x - 5, y - 1], [x, y + 9]], CREAM); stroke(c, [[20, -30], [26, -54], [46, -58], [56, -44]], 4, P.line); dot(c, 57, -39, 8.5, P.accent); dot(c, 55, -41, 3.4, CREAM); }
      else if (ex.has("bigmouth")) { shape(c, [[56, -6], [52, 12], [40, 20], [26, 12], [30, 0], [44, 2]], g.morph === "neon" ? P.fin : "#c84a78"); }
      else if (grim) { stroke(c, [[nose - 2, 4], [nose - 10, 7], [nose - 21, 5]], 3.4, P.line); for (const x of [nose - 5, nose - 12, nose - 19]) poly(c, [[x + 3.4, 5], [x - 3.4, 5.6], [x - .4, 13]], CREAM); }
      else if (kind === "whale") stroke(c, [[49, 4], [38, 11], [22, 10]], 3.4, P.line); else if (ex.has("smile")) stroke(c, [[47, 2], [42, 8], [35, 7]], 3.6, P.line); else if (ex.has("hookjaw")) stroke(c, [[52, -2], [54, 5], [46, 6], [39, 7]], 3.8, P.line); else if (ex.has("hammer")) stroke(c, [[34, 9], [28, 11], [22, 9]], 3.2, P.line); else stroke(c, [[nose - 2, 4], [nose - 7, 7], [nose - 13, 6]], 3.4, P.line);
      if (ex.has("whiskers")) { stroke(c, [[nose - 6, 5], [nose + 2, 12], [nose, 21]], 3.4, P.finD); stroke(c, [[nose - 13, 7], [nose - 9, 16], [nose - 13, 23]], 3.4, P.finD); }
      if (ex.has("barnacles")) for (const [x, y, s] of [[14, -24, 4.4], [4, -20, 3.4], [22, -20, 3]]) dot(c, x, y, s, "#e8dcc0");
      if (ex.has("crown")) { const cx = B.eye[0] - 9, cy = up(cx) + 3.5; c.save(); c.translate(cx, cy); c.rotate(eel ? .02 : kind === "mola" || kind === "angler" ? -.32 + .1 : .1); c.scale(1.5, 1.5); poly(c, [[-9, 1], [-10, -12], [-4.6, -6], [0, -14], [4.6, -6], [10, -12], [9, 1]], "#f3bf3a"); c.fillStyle = "#d98a14"; c.fillRect(-9, -2.4, 18, 3.4); dot(c, 0, -5, 2.2, "#c8302a"); c.restore(); }
      if (grim) { const [x, y, q] = B.eye; stroke(c, [[x - q * 1.1, y - q * 1.5], [x + q * 1.1, y - q * 1.05]], 4, P.line); }
      more(c, "front");
    };
    const [x, y, q] = B.eye, eyes = ex.has("hammer") ? [[46, -21, 5.6], [46, 21, 5.6]] : [[x, y, q]];
    return { P, behind, solid, skin, front, eyes: eyes.map(([a, b, s]) => ({ x: a, y: b, r: s, p: grim ? .5 : .68, lid: B.lid })), fat: B.fat, swing: extras.flatMap((e) => (e.swing ? e.swing(Q) : [])), bulk: extras.some((e) => e.bulk) ? (c) => more(c, "bulk") : null };
  }

  // ---- everything without a spine, and the seahorse
  function planSpecial(sp, g) {
    if (PLANS[sp.body]) return planMore(sp, g);
    const P = palette(sp, g), k = 1 + .28 * (g.fin || 0), r = rng(41), plain = !["calico", "galaxy", "ghost"].includes(g.morph); let behind = () => {}, solid, front = () => {}, eyes, box, fat = .85, belly = null;
    if (sp.body === "jelly") {
      solid = [[[34, -2], [32, -22], [16, -40], [-16, -40], [-32, -22], [-34, -2], [-17, 4], [0, 0], [17, 4]]]; box = [-34, -40, 68, 44]; belly = [[-40, -9], [40, -9], [40, 20], [-40, 20]];
      behind = (c) => { for (let i = 0; i < 5; i++) { const x = -23 + i * 11.5; stroke(c, [[x, -4], [x + 5, 14 * k], [x - 4, 30 * k], [x + 4, 44 * k]], i % 2 ? 5 : 8, i % 2 ? P.accent : P.fin); } }; eyes = [[1, -13, 6.6, 1], [20, -13, 6.6, 1]];
      front = (c) => { if (plain) for (const [x, y, s] of [[-17, -25, 5.4], [2, -32, 4.4], [-22, -13, 3.6]]) dot(c, x, y, s, sp.pat === "stars" ? P.belly : P.accent); stroke(c, [[7, -6], [10.5, -3.6], [14, -6]], 3, P.line); };
    } else if (sp.body === "squid") {
      solid = [[[28, 0], [22, -15], [-6, -17], [-34, -8], [-52, 0], [-34, 8], [-6, 17], [22, 15]]]; box = [-50, -17, 78, 34]; behind = (c) => { for (let i = 0; i < 4; i++) stroke(c, [[16, -9 + i * 6], [38, -13 + i * 8.6], [56 * (.8 + .2 * k), -11 + i * 7 + (i % 2) * 5]], 6, i % 2 ? P.finD : P.fin); shape(c, [[-20, -9], [-34 * k, -30 * k], [-54, -3], [-54, 3], [-34 * k, 30 * k], [-20, 9]], P.fin); }; eyes = [[15, -2, 8.6]]; front = (c) => { if (plain) for (const [x, y, s] of [[-8, -7, 4], [-22, -1, 3.6], [-6, 6, 3]]) dot(c, x, y, s, P.accent); };
    } else if (sp.body === "octo") {
      const arm = [[-20, -46, 20], [-9, -26, 34], [2, -6, 38], [12, 16, 38], [21, 36, 32], [26, 50, 16]].map(([a, b, y]) => [[a, 2], [(a + b) / 2, 18 * k], [b, y * k], [b + (b > 4 ? 7 : -7), (y - 9) * k]]); solid = [[[31, 2], [31, -18], [18, -44], [-12, -48], [-32, -28], [-30, 2], [0, 12]]]; box = [-32, -48, 64, 60]; behind = (c) => arm.forEach((a, i) => stroke(c, a, 11, i % 2 ? P.back : P.base)); eyes = [[3, -11, 8.4, 1], [23, -11, 7.6, 1]]; front = (c) => { if (plain) for (const [x, y, s] of [[-13, -34, 5.6], [2, -40, 4], [-20, -20, 4]]) dot(c, x, y, s, P.back); stroke(c, [[9, 1], [13, 4], [17, 1]], 3.2, P.line); }; fat = .8;
    } else if (sp.body === "seahorse") {
      solid = [[[46, -22], [46, -31], [26, -40], [8, -49], [-10, -38], [-9, -22], [-15, -4], [-8, 16], [4, 26], [14, 12], [17, -4], [12, -16], [26, -23]]]; box = [-16, -50, 62, 90]; behind = (c) => { poly(c, [[-9, -36], [-10, -54], [0, -48], [6, -60], [14, -46], [6, -36]], P.fin); shape(c, [[-9, -12], [-32 * k, -18], [-34 * k, 3], [-12, 14]], P.fin); stroke(c, [[2, 14], [6, 32], [-3, 46], [-17, 42], [-14, 32]], 11, P.base); }; eyes = [[13, -33, 7.6]]; front = (c) => { if (plain) for (const y of [-8, 2, 12]) stroke(c, [[2, y], [13 - Math.abs(y) * .1, y + 1]], 4, P.belly); }; fat = .9;
    } else {
      solid = [[[32, -2], [23, -16], [0, -18], [-18, -13], [-20, 5], [-6, 15], [20, 13]]]; box = [-20, -18, 52, 34]; behind = (c) => { for (const x of [-12, -1, 10]) stroke(c, [[x, 8], [x - 5, 21], [x + 1, 29]], 5, P.finD); shape(c, [[-34, 0], [-54, -15 * k], [-60, 0], [-54, 15 * k]], P.fin); shape(c, [[-22, -12], [-40, -10], [-42, 0], [-40, 10], [-22, 12]], P.fin); shape(c, [[-12, -14], [-28, -12], [-30, 0], [-28, 12], [-12, 14]], P.base); stroke(c, [[22, 0], [38, -6], [42, -20]], 7, P.base); shape(c, [[34, -14], [29, -34], [38, -46], [43, -33], [51, -43], [55, -26], [46, -12]], P.fin); stroke(c, [[28, -6], [50, -6], [66, 8]], 3.2, P.finD); }; eyes = [[17, -10, 7.6]]; fat = .8;
    }
    const skin = (c) => { c.fillStyle = P.base; c.fillRect(-90, -68, 180, 136); if (belly) poly(c, belly, P.belly); else if (sp.body === "squid" || sp.body === "crab") { c.fillStyle = P.belly; c.fillRect(-90, 7, 180, 60); } morphOver(c, g.morph, box, r, P); if (g.morph === "ghost") for (let i = 0; i < 3; i++) stroke(c, [[box[0] + box[2] * .15, box[1] + box[3] * (.3 + i * .2)], [box[0] + box[2] * .5, box[1] + box[3] * (.22 + i * .2)]], 4, P.accent); if (g.morph === "neon") { c.beginPath(); spline(c, solid[0], true); c.strokeStyle = P.fin; c.lineWidth = 7; c.stroke(); } };
    return { P, behind, solid, skin, front, eyes: eyes.map(([x, y, q, one]) => ({ x, y, r: q, p: .68, one: 0 })), fat };
  }
  /* one winding for every outline, or two that overlap would cut a hole */
  const wind = (p) => (p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0) < 0 ? [...p].reverse() : p);
  /* The bodies in bodies.js. Each one hands over: solid outlines, a box for the morphs, eyes, and what to paint behind, on and in front of the body. */
  function planMore(sp, g) {
    const P = palette(sp, g), plain = !["calico", "galaxy", "ghost"].includes(g.morph), r = rng(41 + sp.id.length), L = PLANS[sp.body](P, 1 + .28 * (g.fin || 0), { sp, ex: new Set(sp.ex), plain, g, r }), none = () => { }, [x, y, w, h] = L.box, shade = L.shade || none;
    L.solid = L.solid.map(wind);
    const skin = (c) => {
      c.fillStyle = P.base; c.fillRect(-90, -68, 180, 136); shade(c); if (plain && L.marks) L.marks(c); morphOver(c, g.morph, L.box, r, P); if (L.face) L.face(c);
      if (g.morph === "ghost") for (let i = 0; i < 3; i++) stroke(c, [[x + w * .15, y + h * (.3 + i * .2)], [x + w * .5, y + h * (.22 + i * .2)]], 4, P.accent); if (g.morph === "neon") for (const s of L.solid) { c.beginPath(); spline(c, s, true); c.strokeStyle = P.fin; c.lineWidth = 7; c.stroke(); }
    };
    return { P, behind: L.behind || none, solid: L.solid, skin, front: L.front || none, eyes: L.eyes.map(([a, b, q, p, own, far]) => ({ x: a, y: b, r: q, p: p || .68, one: 0, own, far })), fat: L.fat || .8, swing: L.swing, bulk: L.bulk, axis: L.axis, glow: L.glow, aura: L.aura };
  }

  // ---- mutants. A mutation wraps the plan of any species: it measures the body from its own drawing, then adds, cuts and splits.
  /* c = the color of its tag, d = darker, l = lighter */
  const MUT = {
    slime: { c: "#93c247", d: "#5a8a2c", l: "#d8ec94" }, zombie: { c: "#8d9c62", d: "#55663f", l: "#e2dfb0" }, cyclops: { c: "#dc7a3c", d: "#a8481f", l: "#f7c98a" },
    twohead: { c: "#4f93b0", d: "#2c627f", l: "#a9d3d8" }, crystal: { c: "#e08fc4", d: "#a8508f", l: "#fbdcee" }, storm: { c: "#f3cf3a", d: "#46507c", l: "#fff3b0" },
    magma: { c: "#ee6a2a", d: "#a8321a", l: "#ffd25e" }, glitch: { c: "#e8508c", d: "#a82a62", l: "#62ddd4" }, void: { c: "#9a78d8", d: "#3a2878", l: "#ffe2a0" },
  };
  const PATH = { slime: 1, zombie: 2, cyclops: 3, twohead: 4, crystal: 5, storm: 6, magma: 7, glitch: 8, void: 9 }, SPACE = "#0d0b20", bone = (c, pts, w) => stroke(c, pts, w, "#f2e6c4");
  function sick(P, x) { // a mutation tints the fish but never hides its own colors
    const all = (h, k, k2 = k) => { for (const n of ["back", "base", "fin", "accent", "finD"]) P[n] = mix(P[n], h, n === "accent" ? k2 : k); P.belly = mix(P.belly, h, k * .7); };
    if (x === "zombie") { all("#75895a", .52, .3); P.white = "#ece39a"; P.line = "#3a2a24"; } if (x === "storm") all("#3c466e", .42, .2); if (x === "void") { all("#2c1f5c", .34, .1); P.white = "#1b1238"; P.eye = "#ffeeb8"; }
    if (x === "magma") { const f = P.fin; all("#2e1a1e", .7, .5); P.fin = mix(f, "#e85a22", .7); P.finD = mix(f, "#a8321a", .7); P.line = "#1a0f12"; } return P;
  }
  const sizes = new Map();
  /* where the body is, column by column */
  function measure(sp, L) {
    if (sizes.has(sp.id)) return sizes.get(sp.id); const [cv, c] = canvas(VW, VH); c.translate(90, VH / 2); c.fillStyle = "#fff"; c.beginPath(); for (const s of L.solid) spline(c, s, true); c.fill("nonzero"); const d = c.getImageData(0, 0, VW, VH).data, T = [], B = []; let x0 = VW, x1 = 0, y0 = VH, y1 = 0, n = 0, sx = 0, sy = 0;
    for (let x = 0; x < VW; x++) for (let y = 0; y < VH; y++) if (d[(y * VW + x) * 4 + 3] > 120) { if (T[x] == null) T[x] = y; B[x] = y + 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; n++; sx += x; sy += y; }
    for (let x = x0 + 1; x <= x1; x++) if (T[x] == null) { T[x] = T[x - 1]; B[x] = B[x - 1]; }
    const col = (x) => Math.max(x0 + 1, Math.min(x1 - 1, Math.round(x + 90))), m = { up: (x) => T[col(x)] - VH / 2, dn: (x) => B[col(x)] - VH / 2, x0: x0 - 90, x1: x1 - 89, y0: y0 - VH / 2, y1: y1 + 1 - VH / 2, cx: sx / n - 90, cy: sy / n - VH / 2 }; { const q = (m.up(m.x0 + 6) + m.dn(m.x0 + 6)) / 2; m.root = Math.abs(q) < 5 ? 0 : q; } m.w = m.x1 - m.x0; m.h = m.y1 - m.y0; sizes.set(sp.id, m); return m;
  }
  /* What a mutation has to be told about a body, because the outline cannot say it. A plain fish needs nothing here, and everything left out is measured.
     up: the head is on top, not at the right. limbs: arms, legs or a curled tail, the paths that rot to bone (limbW wide, limbN bones each) and send out lightning.
     tail: the path of a long tail that is part of the body, with long: 1, and bolt: where its lightning starts and ends. neck: where two heads split off, y if up, else x; a deep body without one carries two small whole faces.
     The rest only moves a detail for a body that is bent: wound [x, y], ball [y, r], crest [shift, end, drop], vent x, heads, bolts, hole, ring y. */
  const FORM = {
    jelly: { up: 1, neck: 4, limbs: [[[-11, 2], [-7, 14], [-15, 30], [-8, 46]], [[23, 2], [28, 14], [19, 30], [27, 46]]] },
    octo: { up: 1, neck: -2, limbs: [[[-9, 10], [-15, 22], [-26, 36], [-33, 27]], [[21, 10], [28, 20], [36, 34], [43, 25]]] },
    squid: { neck: 0, limbs: [[[24, -6], [40, -12], [58, -10]], [[22, 5], [40, 9], [60, 13]]] },
    crab: { limbW: 30, limbN: 2, whole: 1, limbs: [[[30, -4], [39, -10], [43, -24], [40, -42]], [[-24, 0], [-40, 0], [-56, 0]]] },
    seahorse: { up: 1, neck: -14, limbs: [[[4, 17], [6, 32], [-3, 46], [-17, 42], [-14, 32]]], wound: [.28, 4], ball: [-32, 11.5], crest: [-13, -20], vent: 2, heads: { px: 2, dx: 5, dy: 1, qx: 3, a: .3, s: .84 }, bolts: [[[-12, 4], [-44, 20], 8]], hole: [-8, [[-90, 0], [6, 0], [20, 8], [90, 4]]], ring: 4 },
    eel: { long: 1, neck: 10, tail: BODY.eel.spine.slice(5), bolt: [[-24, BODY.eel.spine[6][1]], [-72, 4]] }, tadpole: { long: 1, tail: [[-14, 0], [-34, -2], [-60, 0]], bolt: [[-14, -1], [-70, 2]] },
  };
  function zig(c, a, b, w, col, core) { // a flat lightning bolt from a to b
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, at = (k, s) => [a[0] + dx * k - uy * s, a[1] + dy * k + ux * s], draw = (q, f) => poly(c, [at(0, -q), at(.42, -q * 1.15), at(.36, q * .35), at(.72, -q * .1), at(.64, q * .75), at(1, q * .2), at(.5, q * 1.9), at(.56, q * .75), at(.2, q * 1.25), at(.26, q * .4), at(0, q * .5)], f); draw(w, col); if (core) { c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.scale(.62, .82); c.translate(-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2); draw(w * .62, core); c.restore(); }
  }

  const GROW = {
    slime(sp, g, L, M, B, X) {
      const r = rng(sp.id.length * 77 + 5), e = L.eyes, back = L.behind, front = L.front, drips = []; for (let x = M.x0 + 5, i = 0; x < M.x1 - 6; x += 12.5, i++) drips.push([x + r() * 3, M.dn(x), [10, 19, 7, 23, 13][i % 5] * (.85 + r() * .3), 3.4 + (i % 3) * .7]);
      const drip = (c, [x, y, l, w], f) => { shape(c, [[x - w * 1.7, y - 3], [x - w * .75, y + l * .45], [x - w * 1.15, y + l], [x, y + l + w * 1.2], [x + w * 1.15, y + l], [x + w * .75, y + l * .45], [x + w * 1.7, y - 3]], f); }, coat = (c, col, w) => { c.lineJoin = "round"; for (const s of L.solid) { c.beginPath(); spline(c, s, true); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } };
      L.behind = (c) => { back(c); for (const [k, q] of [[.35, 13], [.8, 9]]) if (!X.special && M.x0 > -50) drip(c, [M.x0 - 10 - k * 14, 10 + k * 5, q, 3.4], MUT.slime.c); coat(c, MUT.slime.d, 14); for (const d of drips) drip(c, d, MUT.slime.d); c.save(); c.translate(0, -2.4); coat(c, MUT.slime.c, 11); for (const d of drips) drip(c, [d[0], d[1], d[2] - .6, d[3] * .8], MUT.slime.c); c.restore(); };
      L.mass = (c) => { coat(c, "#fff", 14); for (const d of drips) drip(c, d, "#fff"); };
      L.front = (c) => { // the coat runs down over the back and stops above the eye
        front(c); const low = (x) => { const a = M.up(x), h = M.dn(x) - a; let y = a + h * (.4 + .17 * Math.sin(x * .33 + 1.2) + .1 * Math.sin(x * .71)); for (const q of e) if (Math.abs(x - q.x) < q.r + 7) y = Math.min(y, q.y - q.r * .72); return Math.max(a + 2, y); }; const p = []; for (let x = M.x1 - 1; x >= M.x0; x -= 5) p.push([x, M.up(x) - 7]); for (let x = M.x0; x < M.x1; x += 5) p.push([x, low(x)]);
        c.save(); c.beginPath(); for (const s of L.solid) spline(c, s, true); c.clip("nonzero"); poly(c, p, MUT.slime.d); poly(c, p.map(([x, y], i) => [x, i < p.length / 2 ? y - 4 : y - 4]), MUT.slime.c); c.restore();
        const hx = M.cx - M.w * .12, hy = M.up(hx) + 3; stroke(c, [[hx - 9, hy + 3], [hx, hy], [hx + 8, hy]], 5, MUT.slime.l); dot(c, hx + 16, hy + 1.6, 2.8, MUT.slime.l); dot(c, M.x0 + M.w * .2, (M.up(M.x0 + M.w * .2) + M.cy) / 2, 3.4, MUT.slime.l); };
      L.wt = (x, y) => [Math.min(X.special ? .7 : 1.1, Math.max(0, y - M.dn(x)) / 24), 0, 0]; L.glow = [];
    },
    zombie(sp, g, L, M, B, X) {
      const back = L.behind, front = L.front, skin = L.skin, up = X.up, e = L.eyes[0], limbs = X.limbs, ry0 = M.root, tail = limbs ? null : X.tail || [[M.x0 + 6, ry0], [M.x0 - 14, ry0], [M.x0 - 27, ry0]], tx = tail && tail[0][0];
      L.skin = (c) => { skin(c); if (tail) poly(c, [[tx + 10, -70], [tx + 4, -20], [tx + 9, -6], [tx + 3, 3], [tx + 9, 12], [tx + 4, 70], [-90, 70], [-90, -70]], "#6e2028"); };
      const nx = up ? M.x0 + M.w * .3 : M.cx - M.w * .05, notch = (c) => { const y = M.up(nx); poly(c, [[nx + 9, y - 60], [nx + 7, y - 6], [nx + 5, y + 5], [nx, y + 2], [nx - 4, y + 7], [nx - 8, y + 1], [nx - 12, y - 60]], "#000"); if (tail && L.solid.length < 2) dot(c, M.cx - M.w * .22, M.dn(M.cx - M.w * .22) + 3, 6.5, "#000"); };
      L.cut = (c) => { c.save(); c.globalCompositeOperation = "destination-out"; notch(c); if (tail) poly(c, [[tx + 4, -70], [tx - 1, -20], [tx + 4, -6], [tx - 3, 3], [tx + 4, 12], [tx - 1, 70], [-100, 70], [-100, -70]], "#000"); else for (const p of limbs) stroke(c, p, X.limbW || 17, "#000"); c.restore(); if (X.whole) { c.save(); c.beginPath(); for (const s of L.solid) spline(c, s, true); c.clip("nonzero"); L.skin(c); c.restore(); } };
      const bones = (c, p, n, h0, h1) => { bone(c, p, 5.4); const at = (k) => { const q = k * (p.length - 1), i = Math.min(p.length - 2, q | 0), f = q - i, a = p[i], b = p[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0], b[1] - a[1]]; }; for (let i = 0; i < n; i++) { const [x, y, dx, dy] = at((i + .75) / (n + .15)), l = Math.hypot(dx, dy) || 1, h = h0 + (h1 - h0) * i / Math.max(1, n - 1), ax = -dy / l, ay = dx / l; bone(c, [[x - ax * h + dx / l * 4, y - ay * h + dy / l * 4], [x, y], [x + ax * h + dx / l * 4, y + ay * h + dy / l * 4]], 4.6); } };
      const rx = up ? M.x0 + M.w * (X.wound ? X.wound[0] : .24) : M.cx - M.w * .13, ry = X.wound ? X.wound[1] : up ? M.y0 + M.h * .62 : (M.up(rx) + M.dn(rx)) / 2 + 1, rw = up ? 8 : Math.min(17, M.w * .2), rh = up ? 8.5 : Math.min(14, (M.dn(rx) - M.up(rx)) * .33);
      L.front = (c) => { front(c); if (tail) { const long = X.long, end = tail[tail.length - 1]; bones(c, tail, long ? 5 : 2, long ? 11 : 13, long ? 5 : 10); if (!long) { bone(c, [[end[0] - 7, end[1] - 13], end, [end[0] - 7, end[1] + 13]], 5.4); } } else for (const p of limbs) bones(c, p, X.limbN || 3, 6.5, 5);
        poly(c, [[rx - rw, ry - rh * .5], [rx - rw * .4, ry - rh * .8], [rx - rw * .1, ry - rh * 1.15], [rx + rw * .5, ry - rh * .85], [rx + rw, ry - rh * .3], [rx + rw * .75, ry + rh * .5], [rx + rw * .2, ry + rh], [rx - rw * .3, ry + rh * .75], [rx - rw * .9, ry + rh * .6]], "#6e2028"); const n = up ? 2 : 3; for (let i = 0; i < n; i++) { const x = rx + (i - (n - 1) / 2) * rw * .62; bone(c, [[x + 1.4, ry - rh * .75], [x - 1.6, ry], [x + .6, ry + rh * .6]], 4); }
        if (!up) { const x = Math.min(e.x - e.r - 4, rx + rw + 8), a = M.up(x) + 3, b = a + (M.dn(x) - a) * .5; stroke(c, [[x + 1, a], [x - 1, (a + b) / 2], [x + 1, b]], 3, "#3a2a24"); for (let i = 0; i < 3; i++) { const y = a + (b - a) * (.16 + i * .34); stroke(c, [[x - 5, y - 1], [x + 5, y + 1]], 3, "#3a2a24"); } } };
      L.eyes.forEach((q, i) => { q.r *= i ? .8 : 1.22; q.p = i ? .62 : .36; }); L.lid = 1; L.wt = (x) => [Math.max(0, tx == null ? 0 : tx - x) / 40, 0, 0];
    },
    cyclops(sp, g, L, M, B, X) {
      const E = L.eyes, x = E.reduce((a, e) => a + e.x, 0) / E.length, h = M.dn(x) - M.up(x), crown = sp.ex.includes("crown"), r = X.up ? 18.5 : Math.max(14.5, Math.min(18, h * .42)), y = E.reduce((a, e) => a + e.y, 0) / E.length, top = M.up(x) + r * (crown ? 1.02 : .72), front = L.front, a = toHsl(L.P.accent), b = toHsl(L.P.base), calm = a[2] > 72 || a[2] < 28 || a[1] < 25 || Math.abs((a[0] - b[0] + 540) % 360 - 180) < 28;
      const o = L.ball = { x: x + (X.special || E.length > 1 ? 0 : -1), y: X.ball ? X.ball[0] : X.up ? M.y0 + r * 1.04 : Math.min(y, top) + (h > 60 ? 0 : (M.cy - y) * .25), r: X.ball ? X.ball[1] : r, iris: calm ? "#e08a2a" : mix(L.P.accent, "#ffffff", .08), lid: mix(L.P.back, BLACK, .16) }; L.eyes = [];
      L.front = (c) => { front(c); for (const s of [-.62, 0, .62]) { const q = s * 1.05 - Math.PI / 2, u = Math.cos(q), v = Math.sin(q); poly(c, [[o.x + u * o.r - v * 3.4, o.y + v * o.r + u * 3.4], [o.x + u * (o.r + 10) - 2, o.y + v * (o.r + 9)], [o.x + u * o.r + v * 3.4, o.y + v * o.r - u * 3.4]], o.lid); } dot(c, o.x, o.y, o.r + 2.8, o.lid); };
      L.mass = (c) => dot(c, o.x, o.y, o.r + 2.8, "#fff"); L.late = (c) => { dot(c, o.x, o.y, o.r, CREAM); dot(c, o.x + o.r * .16, o.y + o.r * .06, o.r * .66, o.iris); dot(c, o.x + o.r * .18, o.y + o.r * .06, o.r * .4, BLACK); dot(c, o.x - o.r * .14, o.y - o.r * .3, Math.max(2.4, o.r * .19), "#fffaf0"); }; L.glow = [];
    },
    twohead(sp, g, L, M, B, X) {
      const e = L.eyes[0], tall = !!X.up; let cut, a, s, gap, H0;
      if (tall) { const h = X.heads || { px: 0, dx: 15, dy: 0, qx: 0, a: .6, s: .72, turn: 1 }; cut = X.neck == null ? Math.max(...L.eyes.map((q) => q.y + q.r)) + 8 : X.neck; L.heads = { tall, cut, list: [-1, 1].map((f) => ({ px: h.px + f * h.dx, py: cut + h.dy, qx: h.qx, qy: cut, a: f * h.a, s: h.s, f: h.turn ? (f > 0 ? 1 : -1) : f })) }; }
      else if (M.h > 38 && !sp.ex.includes("hammer") && X.neck == null) { // deep bodies carry two whole little faces, not half ones
        cut = M.h > 58 ? -13 : -7; const cy = (M.dn(cut) + M.up(cut)) / 2; s = M.h > 58 ? .62 : .7; gap = Math.min(24, M.h * s * .46); L.heads = { tall: false, cut, body: 9, list: [-1, 1].map((f) => ({ px: M.h > 58 ? 3 : 1, py: cy + f * gap, qx: cut, qy: cy, a: f * .34, s, f: 1 })) }; }
      else { cut = Math.min(X.neck == null ? 10 : X.neck, e.x - e.r - 5); const h = M.dn(cut) - M.up(cut), cy = (M.dn(cut) + M.up(cut)) / 2; s = h > 58 ? .62 : h > 44 ? .72 : h > 32 ? .8 : .9; a = h > 58 ? .5 : h > 32 ? .46 : .5; gap = h * s * (h > 58 ? .46 : .43); L.heads = { tall: false, cut, list: [-1, 1].map((f) => ({ px: cut - 1, py: cy + f * gap, qx: cut, qy: cy, a: f * a, s, f: 1 })) }; const S0 = L.solid, neck = [[cut - 16, cy - h * .4], [cut + 2, cy - gap - h * s * .4], [cut + 12, cy - gap], [cut + 9, cy], [cut + 12, cy + gap], [cut + 2, cy + gap + h * s * .4], [cut - 16, cy + h * .4]]; H0 = neck; }
      const H = L.heads; H.neck = H0; for (const h of H.list) { const c = Math.cos(h.a), n = Math.sin(h.a); h.at = (x, y) => { const u = (x - h.qx) * h.s * h.f, v = (y - h.qy) * h.s; return [h.px + u * c - v * n, h.py + u * n + v * c]; }; h.un = (x, y) => { const u = x - h.px, v = y - h.py; return [(u * c + v * n) / h.s / h.f + h.qx, (-u * n + v * c) / h.s + h.qy]; }; }
      L.eyes = H.list.flatMap((h) => L.eyes.map((q) => { const [x, y] = h.at(q.x, q.y); return { ...q, x, y, r: q.r * h.s * 1.12, dir: h }; }));
      L.wt = (x, y) => { let w = 0, k = null; H.list.forEach((h, i) => { const [u, v] = h.un(x, y), d = H.tall ? cut - v : u - cut; if (d > w && (H.tall ? (x - H.list[0].px / 2 - H.list[1].px / 2) * (i ? 1 : -1) > -1 : (y - (H.list[0].py + H.list[1].py) / 2) * (i ? 1 : -1) > -1)) { w = d; k = i ? 1 : -1; } }); return k ? [k * Math.min(1, w / 14), H.list[k > 0 ? 1 : 0].px / 100, -H.list[k > 0 ? 1 : 0].py / 100] : [0, 0, 0]; };
    },
    crystal(sp, g, L, M, B, X) {
      const r = rng(sp.id.length * 31 + 9), skin = L.skin, behind = L.behind, list = L.shards = [], add = (x, y, a, l, w, z = 0) => list.push({ x, y, a, l, w, z }), crown = sp.ex.includes("crown"), e = L.eyes[0];
      if (X.up) { const T = M.y0 + 5 + ((X.crest && X.crest[2]) || 0), m = (M.x0 + M.x1) / 2 + (X.crest ? X.crest[0] : 0); add(m - 15, T + 10, -2.25, 25, 8, .3); add(m - 3, T, -1.72, 34, 10); add(m + 10, T + 3, -1.2, 26, 8, -.3); add(M.x0 + 5, M.cy + 6, 3.0, 19, 7, .2); if (!X.crest) add(M.x1 - 6, M.cy + 5, -.12, 17, 6.4, -.2); }
      else { const xs = [[.7, -1.3, 20, 7], [.52, -1.52, 34, 10], [.34, -1.92, 27, 8.6], [.16, -2.3, 20, 7]]; for (const [k, a, l, w] of xs) { const x = M.x0 + M.w * k; if (x > e.x - e.r - (crown ? 14 : 2)) continue; add(x, M.up(x) + 5, a, l * (M.h > 60 ? .8 : 1), w, (k > .4 ? .22 : -.25)); } const q = M.x0 + M.w * .3; add(q, M.dn(q) - 4, 1.95, 19, 7, .2); add(q + 14, M.dn(q + 14) - 4, 1.35, 14, 6, -.2); }
      const m = X.up ? [M.x0 + M.w * .2, M.cy + 2] : [M.cx - M.w * .1, M.cy + 1]; for (const f of [1, -1]) { add(m[0], m[1], -2.2, 13, 6.5, f * 1.15); add(m[0] + 8, m[1] + 4, -.9, 9, 5, f * 1.25); }
      const shard = (c, s) => { const u = Math.cos(s.a), v = Math.sin(s.a), at = (d, o) => [s.x + u * d - v * o, s.y + v * d + u * o], side = s.x - v * s.w < s.x ? 1 : -1, A = [at(-3, 0), at(-3, s.w * .62), at(s.l * .62, s.w), at(s.l, 0)], C = [at(-3, 0), at(-3, -s.w * .62), at(s.l * .62, -s.w), at(s.l, 0)], lit = v < -.2 ? -u * 1 + .1 < 0 : true; poly(c, A, lit ? "#c06aa8" : "#f3b4da"); poly(c, C, lit ? "#f3b4da" : "#c06aa8"); poly(c, [at(s.l * .62, (lit ? -1 : 1) * s.w), at(s.l, 0), at(s.l * .5, 0)], "#fff0f8"); };
      L.skin = (c) => { // cut like a gem: a few big facets
        skin(c); const n = X.up ? 3 : 4, tint = (p, f, a) => { c.globalAlpha = a; poly(c, p, f); c.globalAlpha = 1; }; for (let i = 0; i <= n; i++) { const x = M.x0 + M.w * i / n, w = M.w / n; tint([[x, M.y0 - 2], [x + w, M.y0 - 2], [x + w * .45, M.cy + (i % 2 ? 4 : -4)]], "#ffffff", .42); tint([[x + w * .45, M.cy + (i % 2 ? 4 : -4)], [x + w * 1.45, M.cy + (i % 2 ? -4 : 4)], [x + w, M.y1 + 2]], "#8a3f86", .3); } };
      L.behind = (c, flat) => { behind(c); if (!flat) for (const s of list) if (Math.abs(s.z) < 1) shard(c, s); }; const late = L.late; L.late = (c) => { late && late(c); for (const s of list) if (s.z > 1) shard(c, s); };
      L.glow = ["#c06aa8", "#f3b4da", "#fff0f8"];
    },
    storm(sp, g, L, M, B, X) {
      const behind = L.behind, front = L.front, limbs = X.limbs, e = L.eyes[0], crown = sp.ex.includes("crown"), Y = "#f7d23e", Yl = "#fff6c4", puffs = [], long = X.long; const a = X.up ? M.x0 - 2 : M.x0 + (long ? M.w * .32 : 0), b = X.up ? M.x1 + (X.crest ? X.crest[1] : 2) : Math.min(e.x - (crown ? 24 : 4), M.x1 - 14), n = 4;
      for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + .3) / (n - .4), r = [8.5, 12.5, 14, 9.5][i] * (M.h > 60 ? 1 : .9); puffs.push([x, X.up ? M.y0 + [10, 1, -1, 9][i] : Math.min(M.up(x) - 1, -10) - [0, 4, 4, 0][i], r]); }
      const cloud = (c, col, dy, k) => { for (const [x, y, r] of puffs) dot(c, x, y + dy, r * k, col); }, base = Math.max(...puffs.map((p) => p[1] + p[2] * .72)), bolt = (c, p, q, w) => zig(c, p, q, w, Y, Yl);
      const tail = !limbs && !long && [[M.x0 + 9, M.root - 2], [M.x0 - 42, M.root + 3]], rear = long && (X.bolt || [X.tail[0], X.tail[X.tail.length - 1]]);
      if (tail || rear) L.cut = (c) => { c.save(); c.globalCompositeOperation = "destination-out"; const x = (tail || rear)[0][0] - 3; poly(c, [[x, -70], [x + 3, -8], [x - 5, 0], [x + 3, 9], [x, 70], [-100, 70], [-100, -70]], "#000"); c.restore(); };
      L.behind = (c) => { behind(c); if (limbs) { const y = M.y1 - 5; if (X.bolts) for (const q of X.bolts) bolt(c, ...q); else if (X.up) { bolt(c, [M.x0 + M.w * .22, y - 6], [M.x0 + M.w * .1, Math.min(64, y + 48)], 7); bolt(c, [M.x0 + M.w * .72, y - 6], [M.x0 + M.w * .84, Math.min(62, y + 40)], 7); } else for (const [q, l] of [[-9, 30], [7, 23]]) bolt(c, [M.cx + q, M.dn(M.cx + q) - 4], [M.cx + q - 9, M.dn(M.cx + q) + l], 7.4); } else { const x = M.cx - 2; bolt(c, [x, M.dn(x) - 5], [x - 10, M.dn(x) + 24], 6.4); } };
      L.front = (c) => { front(c); if (tail || rear) bolt(c, ...(tail || rear), 9.5); c.save(); c.beginPath(); c.rect(-90, -68, 180, base + 68); c.clip(); cloud(c, "#39426a", 0, 1); cloud(c, "#5d6a94", -2.6, .84); cloud(c, "#93a3bf", -5, .5); c.restore(); const x = X.up ? M.x0 + M.w * .12 : M.cx - M.w * .12; bolt(c, [x + 4, base - 3], [x - 5, Math.max(base + 17, M.dn(x) - 4)], 5.6); };
      L.mass = (c) => { c.save(); c.beginPath(); c.rect(-90, -68, 180, base + 68); c.clip(); cloud(c, "#fff", 0, 1); c.restore(); }; L.glow = [Y, Yl]; L.emit = tail ? [M.x0 - 34, 2] : rear ? rear[1] : [M.cx, M.y1 + 16]; L.wt = (x) => [tail || rear ? Math.max(0, (tail || rear)[0][0] - x) / 45 : 0, 0, 0];
    },
    magma(sp, g, L, M, B, X) {
      const skin = L.skin, behind = L.behind, front = L.front, e = L.eyes[0], O = "#ee5f22", Yl = "#ffd25e", R = "#3a2226", crown = sp.ex.includes("crown"), vx = X.up ? (X.vent == null ? (M.x0 + M.x1) / 2 - 1 : X.vent) : Math.min(M.cx - 2, e.x - e.r - (crown ? 34 : 16)), vy = X.up ? M.y0 + 7 : Math.min(M.up(vx - 9), M.up(vx + 9), M.up(vx)) + 7, vh = Math.min(28, vy + 66), w = X.up ? 17 : 18;
      const line = (c, p) => { c.lineCap = c.lineJoin = "miter"; for (const [q, col] of [[6, O], [2.4, Yl]]) { c.beginPath(); p.forEach((z, i) => (i ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1]))); c.lineWidth = q; c.strokeStyle = col; c.stroke(); } };
      L.skin = (c) => { skin(c); const at = (u, v) => { const x = M.x0 + M.w * u, a = M.up(x), b = M.dn(x); return X.up ? [x, M.y0 + M.h * v] : [x, a + (b - a) * v]; }; for (const p of X.up ? [[[-.02, .5], [.16, .6], [.3, .44], [.28, .24], [.42, 0]], [[.16, .6], [.2, .8], [.1, 1.1]], [[1.02, .3], [.84, .36], [.74, .14], [.62, 0]], [[1.02, .84], [.84, .92], [.7, .86], [.5, 1.1]]] : [[[-.05, .4], [.14, .56], [.3, .4], [.42, .62], [.6, .5], [.66, .74], [.8, .86], [.98, .95]], [[.3, .4], [.26, .16], [.34, -.05]], [[.42, .62], [.36, .84], [.42, 1.05]], [[.14, .56], [.12, 1.05]]]) line(c, p.map((q) => at(...q))); };
      L.behind = (c) => { behind(c); const flame = (x, y, a, s) => { for (const [k, f] of [[1, O], [.55, Yl]]) { const u = Math.cos(a), v = Math.sin(a), q = (d, o) => [x + (u * d - v * o) * s * k, y + (v * d + u * o) * s * k]; shape(c, [q(-2, -6), q(8, -8), q(25, -1), q(13, 2), q(8, 8), q(-2, 6)], f); } }; if (!X.special && M.x0 > -50) flame(M.x0 - 7, M.root, Math.PI, 1.05); };
      const cone = (c, a, b, d) => { poly(c, [[vx - w, vy + 3], [vx - w * .72, vy - vh * .42], [vx - w * .42, vy - vh * .72], [vx - w * .34, vy - vh], [vx + w * .34, vy - vh], [vx + w * .5, vy - vh * .6], [vx + w * .8, vy - vh * .38], [vx + w, vy + 3]], a); if (!b) return; poly(c, [[vx + 1, vy + 3], [vx + 3, vy - vh * .8], [vx + w * .34, vy - vh], [vx + w * .5, vy - vh * .6], [vx + w * .8, vy - vh * .38], [vx + w, vy + 3]], b); poly(c, [[vx - w * .4, vy - vh - 2], [vx + w * .4, vy - vh - 2], [vx + w * .44, vy - vh + 4], [vx + 3, vy - vh + 5], [vx + 2, vy - vh * .3], [vx - 3, vy - vh * .1], [vx - 5, vy - vh * .5], [vx - w * .46, vy - vh + 5]], O); poly(c, [[vx - w * .2, vy - vh - 2], [vx + w * .24, vy - vh - 2], [vx, vy - vh * .5]], Yl); };
      L.front = (c) => { front(c); cone(c, "#5c3a38", R); }; L.mass = (c) => cone(c, "#fff"); L.glow = [O, Yl]; L.emit = [vx, vy - vh]; L.wt = () => [0, 0, 0];
    },
    glitch(sp, g, L, M, B, X) {
      const r = rng(sp.id.length * 53 + 3), e = L.eyes[0], y0 = Math.min(M.y0 - 12, -30), y1 = Math.max(M.y1 + 14, 30), ey = [Math.min(...L.eyes.map((q) => q.y - q.r)) - 2, Math.max(...L.eyes.map((q) => q.y + q.r)) + 2], cuts = [-70, ey[0] - Math.max(8, (ey[0] - y0) * .42), ey[0], ey[1], ey[1] + Math.max(7, (y1 - ey[1]) * .3), ey[1] + Math.max(16, (y1 - ey[1]) * .62), 70], off = [13, -11, 0, 13, -12, 9], C = MUT.glitch.l, K = MUT.glitch.c, late = L.late;
      L.slabs = cuts.slice(0, -1).map((y, i) => ({ y, h: cuts[i + 1] - y, dx: off[i] })); const size = Math.max(5, M.h * .11), n = X.up ? 3 : 4, bx = X.up ? M.x0 + 2 : M.x0 + 5, by = X.up ? M.y0 + M.h * .5 : ey[1] + 1;
      L.front = ((f) => (c) => { f(c); c.save(); c.beginPath(); for (const s of L.solid) spline(c, s, true); c.clip("nonzero"); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? K : "#17131f"; c.fillRect(bx + i * size, by - size + j * size, size + .4, size + .4); } c.restore(); })(L.front);
      L.loose = [[M.x0 - 15, M.cy - 20, 7, C], [M.x0 - 26, M.cy + 13, 6, K], [M.cx - 18, M.y0 - 17, 6, K], [M.cx + 26, M.y1 + 13, 6, C], [M.x0 - 33, M.cy - 5, 4.5, C]].map((q) => [Math.max(-88, q[0]), Math.max(-65, Math.min(60, q[1])), q[2], q[3]]); L.fringe = [C, K]; L.glow = [C, K];
      L.eyes.forEach((q) => { q.square = 1; });
    },
    void(sp, g, L, M, B, X) {
      const skin = L.skin, behind = L.behind, front = L.front, r = rng(sp.id.length * 19 + 11), e = L.eyes[0], up = X.up, edge = up ? null : Math.min(e.x - e.r - 5, M.x0 + M.w * .62), N = "#4a2f96", rim = "#f0a0d0";
      const hole = (c, k) => { if (up) { const y = X.hole ? X.hole[0] : Math.min(...L.eyes.map((q) => q.y - q.r)) - 3; poly(c, X.hole ? [...X.hole[1].map(([x, d]) => [x, y + d - k]), [90, 70], [-90, 70]] : [[-90, -70], [90, -70], [90, y - 8 + k], [18, y + k], [4, y - 5 + k], [-12, y + 3 + k], [-16, y + 22 + k], [-28, y + 30 + k], [-90, y + 24 + k]], "#000"); } else { const p = [[-90, -70]]; for (let y = -70, i = 0; y <= 70; y += 9, i++) p.push([edge + k + (i % 2 ? 5 : -5) - Math.abs(y - M.cy) * .22, y]); p.push([-90, 70]); poly(c, p, "#000"); } };
      const space = (c) => { c.fillStyle = SPACE; c.fillRect(-90, -70, 180, 140); poly(c, [[M.x0 - 30, M.cy + 18], [M.cx - 8, M.cy - 4], [M.x1, M.cy - 22], [M.x1, M.cy - 6], [M.cx, M.cy + 12], [M.x0 - 30, M.cy + 36]], N); for (let i = 0; i < 9; i++) { const x = M.x0 + M.w * (i * .37 % 1), y = M.y0 + M.h * ((i * .61 + .13) % 1); i % 3 ? c.fillRect(0, 0, 0, 0) : star(c, x, y, 7, "#fff3c8"); if (i % 3) dot(c, x, y, 2.6, i % 2 ? "#c9b0f0" : "#fff3c8"); } };
      const within = (c, k, col) => { const [t, q] = canvas(c.canvas.width, c.canvas.height); q.setTransform(c.getTransform()); hole(q, k); q.globalCompositeOperation = "source-in"; q.fillStyle = col || SPACE; q.fillRect(-90, -70, 180, 140); if (!col) { q.globalCompositeOperation = "source-atop"; space(q); } c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(t, 0, 0); c.restore(); };
      L.skin = (c) => { skin(c); within(c, 4.5, rim); within(c, 0); };
      const R = L.ring = { x: up ? 0 : M.cx - M.w * .06, y: up ? M.cy + (X.ring || -2) : M.cy, a: Math.max(40, Math.min(54, (up ? M.w : M.w * .5) * .5 + 24)), k: .3, t: -.42, w: 8 };
      const arc = (c, front) => { c.save(); c.translate(R.x, R.y); c.rotate(-R.t); c.scale(1, R.k); for (const [q, w, col] of [[R.a, R.w * 2, MUT.void.c], [R.a - 1, R.w * .9, MUT.void.l]]) { c.beginPath(); c.arc(0, 0, q, front ? 0 : Math.PI, front ? Math.PI : TAU); c.lineWidth = w; c.lineCap = "butt"; c.strokeStyle = col; c.stroke(); } c.restore(); };
      L.behind = (c, flat) => { if (!flat) arc(c, false); behind(c); }; const late = L.late; L.late = (c) => { late && late(c); arc(c, true); }; L.glow = [SPACE, N, "#fff3c8", "#c9b0f0"]; L.eyes.forEach((q) => { q.p = .5; q.r *= 1.06; });
    },
  };
  function mutate(sp, g, L) {
    const X = { special: SPECIAL.has(sp.body), ...FORM[sp.body] }, M = measure(sp, L); L.x = g.x; L.M = M; L.wt = null; L.emit = [M.cx, M.cy]; GROW[g.x](sp, g, L, M, BODY[sp.body], X);
    return L;
  }
  /* Whatever grew, a second head or a long fin, must still fit the frame: a bigger fish is moved and scaled into it. */
  function fit(sp, g) {
    const key = keyOf(sp, g); let f = fits.get(key); if (!f) { const L = draft(sp, g), [cv, c] = canvas(270, 220); c.translate(135, 110); L.s = 1; L.ox = L.oy = 0; paint(c, L); const [x, y, w, h] = bounds(cv), s = Math.min(1, (VW - 4) / w, (VH - 4) / h); f = [s, Math.max(-88 - (x - 135) * s, Math.min(0, 88 - (x + w - 135) * s)), Math.max(-65.5 - (y - 110) * s, Math.min(0, 65.5 - (y + h - 110) * s))]; if ((x - 135) * s < -88) f[1] = -88 - (x - 135) * s; if ((y - 110) * s < -65.5) f[2] = -65.5 - (y - 110) * s; keep(fits, key, f, 300); }
    return f;
  }
  const fits = new Map(), bounds = (cv) => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let a = cv.width, b = cv.height, x1 = 0, y1 = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 120) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y; } return [a, b, x1 - a + 1, y1 - b + 1]; };
  const draft = (sp, g) => { const L = (SPECIAL.has(sp.body) ? planSpecial : planFish)(sp, g); return g.x && GROW[g.x] ? mutate(sp, g, L) : L; };
  /* measured on a draft of its own: painting uses up the random numbers behind patches and stars */
  const plan = (sp, g) => { const L = draft(sp, g || {}); [L.s, L.ox, L.oy] = fit(sp, g || {}); return L; };

  // ---- from plan to canvas
  const inside = (c, L) => { c.beginPath(); for (const s of L.solid) spline(c, s, true); };
  /* flat = false for the skin of a 3D fish, where eyes, crystals and rings are real shapes instead */
  function layers(c, L, flat) { L.behind(c, !flat); c.save(); inside(c, L); c.clip("nonzero"); L.skin(c); c.restore(); if (L.cut) L.cut(c); L.front(c); }
  function split(c, L, draw) { // one body, and its front end twice
    const H = L.heads, half = (f) => { c.beginPath(); H.tall ? c.rect(-100, f ? -100 : H.cut - 2, 200, f ? 101 + H.cut : 200) : c.rect(f ? H.cut - 1 : -100, -100, f ? 200 : 102 + (H.body || H.cut), 200); c.clip(); };
    c.save(); half(0); draw(); c.restore(); if (H.neck) { c.save(); c.beginPath(); spline(c, H.neck, true); c.clip(); draw(true); c.restore(); } for (const h of H.list) { c.save(); c.translate(h.px, h.py); c.rotate(h.a); c.scale(h.s * h.f, h.s); c.translate(-h.qx, -h.qy); half(1); draw(); c.restore(); }
  }
  function slice(c, L, tint) { // cut into slabs that no longer line up
    const t = c.getTransform(), src = c.canvas, [cv, q] = canvas(src.width, src.height); q.drawImage(src, 0, 0); const ghost = (col) => { const [o, z] = canvas(src.width, src.height); z.drawImage(src, 0, 0); z.globalCompositeOperation = "source-in"; z.fillStyle = col; z.fillRect(0, 0, o.width, o.height); return o; }, parts = tint ? [[ghost(L.fringe[0]), -5.5], [ghost(L.fringe[1]), 5.5], [cv, 0]] : [[cv, 0]];
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, src.width, src.height); L.slabs.forEach(({ y, h, dx }) => { const a = Math.round(y * t.d + t.f), b = Math.round((y + h) * t.d + t.f); for (const [im, d] of parts) if (b > a) c.drawImage(im, 0, a, src.width, b - a, (dx + d) * t.a, a, src.width, b - a); }); c.restore(); if (tint) for (const [x, y, s, col] of L.loose) { c.fillStyle = col; c.fillRect(x, y, s, s); }
  }
  function paint(c, L, eyes = true) {
    c.save(); c.translate(L.ox, L.oy); c.scale(L.s, L.s); L.heads ? split(c, L, (neck) => (neck ? L.skin(c) : layers(c, L, eyes))) : layers(c, L, eyes); if (L.slabs) slice(c, L, true);
    if (eyes) for (const e of L.eyes) { if (e.own) continue; if (e.square) { const r = e.r * .92; c.fillStyle = L.P.white; c.fillRect(e.x - r, e.y - r, r * 2, r * 2); c.fillStyle = L.P.eye; c.fillRect(e.x - r * .38, e.y - r * .6, r * 1.2, r * 1.2); continue; } dot(c, e.x, e.y, e.r, L.P.white); dot(c, e.x + e.r * .12, e.y, e.r * e.p, L.P.eye); if (e.lid) { c.save(); c.beginPath(); c.arc(e.x, e.y, e.r + .8, 0, TAU); c.clip(); c.fillStyle = L.P.back; c.fillRect(e.x - 30, e.y - 30, 60, 30 - e.r + e.r * 2 * e.lid); c.restore(); } } if (eyes && L.late) L.late(c); c.restore();
  }
  /* the part of a painting that gets puffed up, in white */
  function mask(c, L) { c.save(); c.translate(L.ox, L.oy); c.scale(L.s, L.s); const fill = (neck) => { c.fillStyle = "#fff"; if (neck) return c.fillRect(-90, -70, 180, 140); inside(c, L); c.fill("nonzero"); if (L.bulk) L.bulk(c); if (L.mass) L.mass(c); if (L.cut && !L.mass) { const f = L.skin; L.skin = () => c.fillRect(-90, -70, 180, 140); L.cut(c); L.skin = f; } }; L.heads ? split(c, L, fill) : fill(); if (L.slabs) slice(c, L, false); c.restore(); }
  function canvas(w, h) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return [cv, cv.getContext("2d", { willReadFrequently: true })]; }
  /* Force every pixel to one of the fish's own colors, and every edge to on or off. */
  function crisp(c, w, h, cols, cut = 128) {
    const im = c.getImageData(0, 0, w, h), d = im.data, L = cols.map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16))); let last = -1, lp = null; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < cut) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue; } const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; if (k !== last) { last = k; let b = 1e9; for (const p of L) { const q = 2 * (d[i] - p[0]) ** 2 + 4 * (d[i + 1] - p[1]) ** 2 + 3 * (d[i + 2] - p[2]) ** 2; if (q < b) { b = q; lp = p; } } } d[i] = lp[0]; d[i + 1] = lp[1]; d[i + 2] = lp[2]; d[i + 3] = 255; } c.putImageData(im, 0, 0);
  }
  /* The flat colors a painting really uses, most common first. */
  function used(c, w, h, n = 14) { const d = c.getImageData(0, 0, w, h).data, m = new Map(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; m.set(k, (m.get(k) || 0) + 1); } return [...m].filter((e) => e[1] > w * h * .0002).sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => "#" + e[0].toString(16).padStart(6, "0")); }

  const cache = new Map(), keep = (map, k, v, n) => { if (map.size > n) map.delete(map.keys().next().value); map.set(k, v); return v; }, keyOf = (sp, g) => [sp.id, g.hue || 0, g.morph || "", g.fin || 0, g.x || ""].join("|");
  /* size = pixel width of 100 units. Returns a canvas 1.8 times that wide so fins and swords fit. */
  function sprite(sp, g, size) {
    g = g || {}; const s = Math.max(24, Math.round(size / 12) * 12), key = keyOf(sp, g) + "|" + s; if (cache.has(key)) return cache.get(key); const [cv, c] = canvas(Math.ceil(s * 1.8), Math.ceil(s * 1.35)); c.translate(cv.width / 2, cv.height / 2); c.scale(s / 100, s / 100); paint(c, plan(sp, g)); cv.unit = s; return keep(cache, key, cv, 200);
  }
  const small = new Map();
  /* The pixel fish for cards and lists: `u` pixels per 100 units, nose to the right. */
  function pixelFish(sp, g, u = 56) {
    g = g || {}; const key = keyOf(sp, g) + "|" + u; if (small.has(key)) return small.get(key); const src = sprite(sp, g, u * 6 > 480 ? 480 : u * 6), cols = used(src.getContext("2d"), src.width, src.height, g.x ? 26 : 14), [cv, c] = canvas(Math.round(u * 1.8), Math.round(u * 1.35)); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(src, 0, 0, cv.width, cv.height); crisp(c, cv.width, cv.height, cols, 118); cv.unit = u; return keep(small, key, cv, 220);
  }
  /* How far a point belongs to a moving limb: [0 at the joint to 1 at the tip, joint x, joint y, its place in the step] */
  function limbAt(J, x, y, S, ox, oy) {
    for (const j of J) { const dx = j.q[0] - j.p[0], dy = j.q[1] - j.p[1], n = dx * dx + dy * dy, u = Math.max(0, Math.min(1.15, ((x - j.p[0]) * dx + (y - j.p[1]) * dy) / n)), d = Math.hypot(x - j.p[0] - dx * u, y - j.p[1] - dy * u); if (u > 0 && d < j.r) return [Math.min(1, u * 2.2) * (j.a || 1), (j.p[0] * S + ox) / 100, -(j.p[1] * S + oy) / 100, j.o || 0]; } return null;
  }
  /* Everything world.js needs to make a 3D fish. Sizes are in world units: 100 units of drawing = 1. */
  function fishSkin(sp, g) {
    const L = plan(sp, g), k = 2, [cv, c] = canvas(VW * k, VH * k), [body, b] = canvas(VW * .75, VH * .75), S = L.s, ox = L.ox, oy = L.oy; c.translate(cv.width / 2, cv.height / 2); c.scale(k, k); paint(c, L, false); c.setTransform(1, 0, 0, 1, 0, 0); crisp(c, cv.width, cv.height, used(c, cv.width, cv.height, L.x ? 26 : 14)); c.clearRect(0, 0, cv.width, L.x ? 4 : 0); c.fillStyle = L.P.white; c.fillRect(0, 0, 4, 4); c.fillStyle = L.P.eye; c.fillRect(cv.width - 4, 0, 4, 4); c.fillStyle = L.P.back; c.fillRect(4, 0, 4, 4);
    b.translate(body.width / 2, body.height / 2); b.scale(.75, .75); mask(b, L); const out = { cv, body, w: VW / 100, h: VH / 100, fat: L.fat, eyes: L.eyes.map((e) => ({ x: (e.x * S + ox) / 100, y: -(e.y * S + oy) / 100, r: e.r * S / 100, p: e.p, one: e.one, square: e.square, lid: e.lid, own: e.own || e.far })) }; const J = L.swing || []; if (J.length) out.swing = (x, y) => limbAt(J, (x * 100 - ox) / S, (-y * 100 - oy) / S, S, ox, oy); out.axis = -((L.axis || 0) * S + oy) / 100; if (!L.x && !L.glow) return out;
    // glowing colors are marked with a lower alpha, so the shader can find and move them
    const at = (x, y) => [(x * S + ox) / 100, -(y * S + oy) / 100], inks = ["#c06aa8", "#f3b4da", "#fff0f8"]; inks.forEach((h, i) => { c.fillStyle = h; c.fillRect(8 + i * 4, 0, 4, 4); }); if (L.glow && L.glow.length) { const G = new Set(L.glow.map((h) => parseInt(h.slice(1), 16))), im = c.getImageData(0, 0, cv.width, cv.height), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && G.has(d[i] << 16 | d[i + 1] << 8 | d[i + 2])) d[i + 3] = 200; c.putImageData(im, 0, 0); }
    if (!L.x) return L.aura ? Object.assign(out, { aura: { ...L.aura, p: L.aura.p.map((q) => at(...q)) } }) : out; const wt = L.wt; return Object.assign(out, { x: L.x, wt: wt && ((x, y) => wt((x * 100 - ox) / S, (-y * 100 - oy) / S)), pivot: L.heads && L.heads.list.map((h) => at(h.px, h.py)), emit: at(...L.emit), body3: { x: at(L.M.x0, 0)[0], x1: at(L.M.x1, 0)[0], y: at(0, L.M.y1)[1], y1: at(0, L.M.y0)[1] }, ink: (i) => (10 + i * 4) / cv.width,
      shards: (L.shards || []).map((s) => ({ ...s, p: at(s.x, s.y), l: s.l * S / 100, w: s.w * S / 100 })), ball: L.ball && { ...L.ball, p: at(L.ball.x, L.ball.y), r: L.ball.r * S / 100 }, ring: L.ring && { ...L.ring, p: at(L.ring.x, L.ring.y), a: L.ring.a * S / 100, w: L.ring.w * S / 100 } });
  }
  /* Center and size of the drawn fish in world units, y up. */
  function fishBox(sp, g) { const cv = sprite(sp, g, 96), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; if (!cv.box) { let a = cv.width, b = cv.height, x1 = 0, y1 = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 120) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y; } const q = 1 / 96; cv.box = { x: ((a + x1 + 1) / 2 - cv.width / 2) * q, y: -((b + y1 + 1) / 2 - cv.height / 2) * q, w: (x1 - a + 1) * q, h: (y1 - b + 1) * q }; } return cv.box; }
  function silhouette(sp, size, col) { const src = sprite(sp, {}, size), [cv, c] = canvas(src.width, src.height); c.drawImage(src, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = col || INK; c.fillRect(0, 0, cv.width, cv.height); cv.unit = src.unit; return cv; }

  const genes = (f) => ({ hue: f.hue, morph: f.morph, fin: f.f ? f.f[0] + f.f[1] : 0, x: f.x || null });
  /* Draw a flat sprite centered at x,y, `w` CSS pixels per 100 units, facing dir, bending with `phase`. */
  function swim(c, cv, sp, x, y, w, dir, phase, amp = 1, tilt = 0) {
    const k = w / cv.unit, dw = cv.width * k, dh = cv.height * k; c.save(); c.translate(x, y); c.scale(dir, 1); c.rotate(tilt);
    if (SPECIAL.has(sp.body)) { const p = Math.sin(phase); c.scale(1 + p * .05 * amp, 1 - p * .05 * amp); c.drawImage(cv, -dw / 2, -dh / 2, dw, dh); }
    else { const n = Math.max(14, Math.min(120, Math.round(dw / 2.6))), sw = cv.width / n, q = dw / n; for (let i = 0; i < n; i++) { const u = i / n; c.drawImage(cv, i * sw, 0, sw + 1, cv.height, -dw / 2 + i * q, -dh / 2 + Math.sin(phase + u * 4.2) * .06 * w * amp * Math.pow(1 - u, 1.7), q + .7, dh); } } c.restore();
  }
  const limb = (c, pts, w, col) => stroke(c, pts, w, col);
  /* bodies.js adds its creatures here: profiles for planFish, plans for everything else, extras any fish can wear */
  const more = ({ profiles = {}, plans = {}, extras = {}, gaits = {}, forms = {} }) => { Object.assign(BODY, profiles); Object.assign(PLANS, plans); Object.keys(plans).forEach((k) => SPECIAL.add(k)); Object.assign(EXTRA, extras); Object.assign(GAIT, gaits); Object.assign(FORM, forms); };
  Object.assign(DF, { more, gait: (b) => ({ known: SPECIAL.has(b) || !!BODY[b], pace: 1, swing: 0, wing: 0, fluke: 0, wag: 1, soft: 0, ...GAIT[b], ...(BODY[b] && BODY[b].gait) }), draw: { spline, shape, poly, dot, stroke, star, blob, mix, rng, sym, eelBody }, sprite, silhouette, swim, genes, shape, poly, dot, limb, spline, rng, pixelFish, fishSkin, fishBox, isSpecial: (b) => SPECIAL.has(b), MUT, MUTID: PATH });
})();
