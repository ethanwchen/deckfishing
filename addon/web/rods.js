/* The nine rods, from a twig to The Answer Key. DF.makeRod(level, kit) builds one from the pieces in world.js.
   y runs along the rod from the hands to the tip, +x is the side that faces the water, and z looks at the viewer.
   The first 1.5 of the way passes the face, so everything big sits further out. The tip is always at LEN, where the line starts. */
(function () {
  const DF = window.DF, T = window.THREE, TAU = Math.PI * 2, LEN = 3.35, LEAN = .72, O3 = [0, 0, 0], FLAT = { flat: true }, FACE = [Math.PI / 2, 0, 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, dice = (n) => { const v = Math.sin(n * 127.1 + 3.1) * 43758.5453; return v - Math.floor(v); };
  const Z = new T.Vector3(0, 0, 1), GOLD = "#f3bf3a", GOLDD = "#c5801a", GLOW = "#ffe08a";
  const RODS = [twig, willow, bamboo, copper, lighthouse, coral, moonlit, comet, answerKey];

  DF.makeRod = function (level, kit) {
    const n = clamp(level | 0, 0, RODS.length - 1), { Build, G, M, add, motes, U } = kit, g = new T.Group(), pins = [], spins = [], bend = new T.Vector3(), v = new T.Vector3(), S = { rod: 1, lit: .72 };
    // shared by every rod of this world, so a swap leaves nothing behind. The last two make their own light
    const MATS = [M("#ffffff", { painted: 1, bend: LEN, pop: .12, ...S }), M("#ffffff", { painted: 1, pop: .12, ...S }), M("#ffffff", { painted: 1, bend: LEN, glow: 1, ...S }), M("#ffffff", { painted: 1, glow: 1, ...S })];
    let P = { t: 0, tug: 0, ch: 0, lamp: 0, big: 1, dark: 0 }, was = 0, turn = 0;
    const mesh = (to, fn, m, leaned) => { const b = new Build(0); if (leaned) b.light.applyAxisAngle(Z, LEAN); fn(b); return add(to, b.geo(), m); };
    const k = {
      G, kit,
      /* parts that bend with the rod */
      part: (fn, glow) => mesh(g, fn, MATS[glow ? 2 : 0], 1),
      /* a spot on the rod for things that move by themselves. `hang` lets them hang straight down */
      pin(y, x = 0, z = 0, hang = 0) { const q = new T.Group(); g.add(q); q.y0 = y; q.x0 = x; q.z0 = z; q.hang = hang; pins.push(q); return q; },
      /* a piece too stiff to bend, drawn at its height along the rod */
      stiff(y, fn) { return k.on(k.pin(y), (b) => { b.base.makeTranslation(0, -y, 0); fn(b); }); },
      sub(to, x = 0, y = 0, z = 0) { const q = new T.Group(); q.position.set(x, y, z); to.add(q); return q; },
      on: (to, fn, glow) => { let q = to; while (q.parent !== g) q = q.parent; return mesh(to, fn, MATS[glow ? 3 : 1], !q.hang); },
      /* a see-through shape of light, only there in the dark */
      light(to, geo, col, o) { const m = add(to, geo, M(col, { glow: 1, nofog: 1, opacity: o, rod: 1 })); m.renderOrder = 4; m.o = o; return m; },
      shine(m, more = 1) { m.visible = P.lamp > .05; m.material.uniforms.uOpacity.value = m.o * P.lamp * more; },
      /* pts: [y, radius, sideways] */
      shaft(b, pts, col, sides = 6, o) { for (let i = 0; i < pts.length - 1; i++) { const [a, r, x = 0] = pts[i], [c, q, w = 0] = pts[i + 1]; b.add(G.skin([[r, a, r, x], [q, c, q, w]], sides), typeof col === "string" ? col : col(i), O3, O3, 1, o); } },
      ring: (b, y, r, h, col, x = 0) => b.add(G.cyl(r, r, h, 8), col, [x, y, 0]),
      wrap(b, y0, y1, r, cols, n = 7) { for (let i = 0; i < n; i++) b.add(G.cyl(r, r, (y1 - y0) / n, 7), cols[i % cols.length], [0, lerp(y0, y1, (i + .5) / n), 0]); },
      /* a flat shape with some thickness */
      slab(b, pts, d, col, side, o = FLAT) { const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); for (const z of [d, -d]) b.add(new T.ShapeGeometry(s), col, [0, 0, z], O3, 1, o); const q = []; pts.forEach(([x, y], i) => { const [a, c] = pts[(i + 1) % pts.length]; q.push([x, y, d], [x, y, -d], [a, c, -d], [x, y, d], [a, c, -d], [a, c, d]); }); b.tri(q, side || col); },
      /* the reel hangs on the water side and turns when something pulls */
      reel(fn, y = .68, x = .27) { k.part((b) => b.add(G.box(.2, .1, .1), "greyL", [.1, y, 0])); const s = k.sub(k.pin(y, x, .04)); k.on(s, fn); spins.push(s); return s; },
      wheel(b, r, h, col, z = 0, sides = 11, o) { b.add(G.cyl(r, r, h, sides), col, [0, 0, z], FACE, 1, o); },
      crank(b, r, col, knob) { b.add(G.box(r, .06, .05), col, [r * .5, 0, .13], O3, 1, FLAT); b.add(G.box(.09, .09, .12), knob, [r, 0, .17], O3, 1, FLAT); },
      leaf(b, x, y, a, L, w, col, dark) { const c = Math.cos(a), s = Math.sin(a), at = (u, q) => [x + c * u - s * q, y + s * u + c * q, .02]; b.tri([at(0, 0), at(L * .45, w), at(L, 0)], col); b.tri([at(0, 0), at(L * .45, -w), at(L, 0)], dark); },
      star(b, r, inner, col, z = .03, n = 5) { const q = [], P2 = (a, l, h) => [Math.cos(a) * l, Math.sin(a) * l, h], d = TAU / n / 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.PI / 2; q.push([0, 0, z], P2(a - d, r * inner, 0), P2(a, r, 0), [0, 0, z], P2(a, r, 0), P2(a + d, r * inner, 0)); } b.tri(q, col); },
      /* a speck for this frame. dx and dy move it in the world, away from the rod */
      speck(x, y, z, col, size, shape = 0, dx = 0, dy = 0) { if (P.dark > .5) return; const u = Math.max(0, y) / LEN; v.set(x, y, z).addScaledVector(bend, u * u); g.localToWorld(v); motes.put(v.x + dx, v.y + dy, v.z, col, size * P.big, shape); },
    };
    const move = RODS[n](k);
    return {
      n, g,
      /* bent: where the tip is pushed to, seen from the rod. lean: how far the rod tips over.
         o.lamp forces the light on, o.big is the size of a speck, o.dark hides the colors */
      pose(o, t, bent, lean = LEAN) {
        bend.copy(bent); P = { t, tug: o.tug || 0, ch: o.cheer || 0, dark: o.dark || 0, big: o.big || 1, lamp: (o.lamp == null ? U.uLamp.value.w : o.lamp) * (1 - (o.dark || 0)) }; MATS[0].uniforms.uBend.value.copy(bend); MATS[2].uniforms.uBend.value.copy(bend); MATS[2].uniforms.uPop.value = MATS[3].uniforms.uPop.value = 1 - P.dark;
        for (const q of pins) { const u = q.y0 / LEN, a = -Math.atan2(2 * bend.x * u / LEN, 1 + 2 * bend.y * u / LEN); q.position.set(q.x0 + bend.x * u * u, q.y0 + bend.y * u * u, q.z0); q.rotation.z = q.hang ? lean : a; }
        turn += clamp(t - was, 0, .1) * (P.tug * 11 - P.ch * 5); was = t; for (const s of spins) s.rotation.z = -turn + Math.sin(t * .8) * .3; g.updateWorldMatrix(true, false); if (move) move(P);
      },
      tip: (q) => { g.updateWorldMatrix(true, false); return g.localToWorld(q.set(0, LEN, 0).add(bend)); },
      free() { g.removeFromParent(); g.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); },
    };
  };
  DF.makeRod.LEN = LEN;
  /* three tones that set each rod off in the shop */
  DF.RODTONE = [["#7cae8a", "#5c8f74", "#47705f"], ["#6fa8a0", "#4d8a86", "#356c6c"], ["#5fa08e", "#3f8274", "#2b665c"], ["#4f97a0", "#357a86", "#235f6c"], ["#4f7ca8", "#35608c", "#244a72"], ["#2f8f98", "#1d717e", "#135766"], ["#6a78b8", "#505e9e", "#3b4782"], ["#7a68b4", "#5f4f9a", "#483a7c"], ["#b8385a", "#96254a", "#74183c"]];

  DF.RODNOTE = ["It was free. It shows.", "Bends. Never complains.", "Comes with one card. It is due.", "Was plumbing. Found its calling.", "Fish see it coming. They come anyway.", "Still growing. Keep it wet.", "Please do not ask where the moon went.", "Comes back every 76 years, or every cast.", "Every answer, on both sides."];

  // ---- pictures, with the one shared portrait camera. shade 1 leaves only a dark shape
  const MID = 1.46; function stand(w, list, lean) { const g = new T.Group(); g.rods = list.map((n) => { const p = new T.Group(), r = DF.makeRod(n, w); r.g.position.y = -MID; p.rotation.z = -lean; p.add(r.g); g.add(p); r.p = p; return r; }); g.free = () => g.rods.forEach((r) => r.free()); return g; }
  function shoot(w, g, W, H, vh, lean, t, o = {}) { // vh: how many units fit in the height
    const U = w.U, c = w.cam, s = Math.sin(lean), d = Math.cos(lean), sag = o.sag == null ? .2 : o.sag, bent = new T.Vector3(d * .4 * sag + s * sag, s * .4 * sag - d * sag, 0); if (w.R.domElement.width !== W || w.R.domElement.height !== H) w.resize(W, H); w.scene.background = null;
    c.fov = 2 * Math.atan(vh / 28) * 180 / Math.PI; c.aspect = W / H; c.position.set(0, 0, 14); c.rotation.set(0, 0, 0); c.updateProjectionMatrix(); U.airMul.value.setScalar(1); U.airLo.value.set(.05, .11, .17); U.airHi.value.set(.32, .55, .6); U.airK.value = (o.shade || 0) * .97;
    g.updateMatrixWorld(true); for (const r of g.rods) r.pose({ tug: o.tug || 0, cheer: o.cheer || 0, dark: o.shade || 0, lamp: o.lamp == null ? 1 : o.lamp, big: o.big || 1 }, t, bent, lean); w.draw(t);
  }
  /* several rods in one live picture. draw(place, ...) gets place(rod, index, t) to put each one where it belongs */
  DF.rodLive = (list, W, H, vh, lean = .95) => { const P = DF.portrait(), g = stand(P.w, list, lean); P.swap(g); return { cv: P.cv, draw(place, t, o) { if (!g.parent) return; g.rods.forEach((r, i) => place(r.p, i, r.g)); shoot(P.w, g, W, H, vh, lean, t, o); } }; };
  DF.rodSprite = (n, W, H, shade = 0, lean = 0) => { const w = DF.portrait().w, was = w.scene.children.filter((m) => m.visible), g = stand(w, [n], lean), o = document.createElement("canvas"); o.width = W; o.height = H; was.forEach((m) => (m.visible = false)); w.scene.add(g); shoot(w, g, W, H, 4.1, lean, 20.62, { shade, lamp: 0, sag: 0 }); o.getContext("2d").drawImage(w.R.domElement, 0, 0); w.scene.remove(g); g.free(); was.forEach((m) => (m.visible = true)); return o; };

  // ====================================================================== found on the way to the lake: crooked, tied with thread, still has a leaf
  function twig(k) {
    const X = [[-.45, .085, -.02], [.3, .085, .02], [.95, .08, -.05], [1.45, .075, .08], [2.0, .065, -.09], [2.55, .055, .07], [3.0, .045, -.03], [3.35, .035, 0]];
    k.part((b) => {
      k.shaft(b, X, (i) => (i % 2 ? "#8a5727" : "brown"), 5); for (const i of [2, 3, 4, 5]) b.add(k.G.sph(X[i][1] * 1.45, 6, 4), "#6b3d1a", [X[i][2], X[i][0], 0]);
      b.bone([[.08, 1.45, 0], [.3, 1.72, 0], [.34, 2.0, 0]], .055, .035, "#8a5727", 5); b.bone([[-.09, 2.0, 0], [-.34, 2.16, 0], [-.44, 2.42, 0]], .055, .03, "brown", 5); b.bone([[-.32, 2.15, 0], [-.55, 2.16, 0]], .04, .025, "brown", 4); b.bone([[.07, 2.55, 0], [.26, 2.78, 0]], .04, .025, "#8a5727", 4);
      k.wrap(b, .52, .82, .115, ["cream", "sand"], 5); b.bone([[.1, .66, .04], [.26, .56, .06], [.3, .4, .06]], .025, .02, "cream", 4, FLAT); b.add(k.G.cyl(.05, .05, .02, 6), "tan", [.34, 2.02, 0], O3, 1, FLAT);
    });
    const a = k.pin(2.4, -.44), c = k.pin(2.78, .26), d = k.pin(2.16, -.55); k.on(a, (b) => k.leaf(b, 0, 0, 0, .44, .14, "lime", "moss")); k.on(c, (b) => k.leaf(b, 0, 0, 0, .36, .12, "moss", "olive")); k.on(d, (b) => k.leaf(b, 0, 0, 0, .3, .1, "moss", "olive")); const [la, lc, ld] = [a, c, d].map((p) => p.children[0]);
    return ({ t, tug }) => { const f = tug * Math.sin(t * 21) * .3; la.rotation.z = 1.9 + Math.sin(t * 2.3) * .22 + f; lc.rotation.z = .9 + Math.sin(t * 2.7 + 1) * .2 - f; ld.rotation.z = 2.8 + Math.sin(t * 1.9 + 2) * .25 + f; };
  }

  // ====================================================================== a young branch that weeps: long leaves hang from it and sway
  function willow(k) {
    k.part((b) => { k.shaft(b, [[-.45, .08], [.5, .08], [1.2, .075, -.05], [1.9, .065, -.04], [2.6, .05, .03], [3.35, .032]], (i) => (i % 2 ? "#b9a94a" : "#a89a3c"), 6); k.wrap(b, -.34, .48, .105, ["cream", "cream", "#e4c8a0"], 9); k.wrap(b, .9, 1.02, .11, ["crimson", "red"], 2); k.wrap(b, 1.86, 1.96, .1, ["crimson"], 1); });
    k.reel((b) => { k.wheel(b, .22, .12, "ochre"); k.wheel(b, .15, .16, "cream"); k.wheel(b, .06, .2, "crimson", 0, 7, FLAT); k.crank(b, .2, "deep", "red"); });
    const W = [[1.62, .62], [2.0, .86], [2.36, .98], [2.72, .82], [3.02, .56]].map(([y, L], i) => { // three links each, so the sway runs down them
      const p = k.pin(y, 0, i % 2 ? .06 : -.05, 1), q = [k.sub(p)], h = L / 3; for (let j = 0; j < 3; j++) { if (j) q.push(k.sub(q[j - 1], 0, -h, 0)); k.on(q[j], (b) => { b.add(k.G.box(.045, h, .04), "#8f8a2c", [0, -h / 2, 0], O3, 1, FLAT); for (const d of [-1, 1]) k.leaf(b, 0, -h * (d > 0 ? .1 : .45), -Math.PI / 2 + d * .55, h * 1.15, .075, d > 0 ? "#b5bb3e" : "lime", d > 0 ? "lime" : "moss"); if (j === 2) k.leaf(b, 0, -h, -Math.PI / 2, h * .9, .08, "#b5bb3e", "lime"); }); } return q;
    });
    return ({ t, tug, ch }) => W.forEach((q, i) => q.forEach((s, j) => (s.rotation.z = Math.sin(t * 1.5 - i * .7 - j * .8) * (.1 + ch * .2) + tug * Math.sin(t * 13 - j) * .14 - (j ? 0 : .06))));
  }

  // ====================================================================== bamboo: thick joints, a sprig of leaves, and one of your cards for luck
  function bamboo(k) {
    const N = [-.45, .5, 1.1, 1.68, 2.22, 2.72, 3.1, 3.35];
    k.part((b) => { for (let i = 0; i < N.length - 1; i++) { const r = .115 - i * .011, r1 = r - .012; k.shaft(b, [[N[i], r], [N[i] + .1, r1], [N[i + 1] - .08, r1], [N[i + 1], r]], () => (i % 2 ? "#e2b04a" : "#d8a03a"), 7); if (i) k.ring(b, N[i], r + .03, .07, "#9a6a1e"); } k.wrap(b, -.3, .46, .125, ["forest", "#54683a"], 8); b.bone([[-.06, 2.22, 0], [-.24, 2.36, 0]], .035, .025, "moss", 4, FLAT); });
    k.reel((b) => { k.wheel(b, .25, .1, "bark"); k.wheel(b, .18, .14, "tan"); k.wheel(b, .09, .18, "crimson", 0, 8, FLAT); k.crank(b, .22, "yellow", "red"); });
    const s = k.pin(2.36, -.24), L = [[1.2, .62, "moss", "olive"], [2.2, .66, "lime", "moss"], [3.1, .5, "moss", "olive"]].map(([a, l, c, d]) => { const q = k.sub(s); k.on(q, (b) => k.leaf(b, 0, 0, 0, l, .13, c, d)); q.a = a; return q; });
    const q = k.sub(k.pin(1.72, .02, .1, 1)); k.on(q, (b) => { b.add(k.G.box(.035, .3, .03), "red", [0, -.15, 0], O3, 1, FLAT); b.add(k.G.box(.44, .32, .03), "white", [0, -.45, 0], O3, 1, FLAT); b.add(k.G.box(.44, .05, .04), "red", [0, -.385, 0], O3, 1, FLAT); for (const [y, w] of [[-.47, .3], [-.54, .2]]) b.add(k.G.box(w, .035, .04), "sky", [w / 2 - .17, y, 0], O3, 1, FLAT); });
    return ({ t, tug, ch }) => { L.forEach((p, i) => (p.rotation.z = p.a + Math.sin(t * 1.8 + i) * .1 + tug * Math.sin(t * 17 + i) * .12)); q.rotation.z = Math.sin(t * 1.7) * .16 + tug * Math.sin(t * 9) * .4 + ch * Math.sin(t * 8) * .5; q.rotation.y = Math.sin(t * .9) * .5; };
  }

  // ====================================================================== copper plumbing: one proud loop, a valve for a reel, and a gauge that knows when something pulls
  function copper(k) {
    const C = "#cf7040", CD = "#8f3f26", o = { dark: CD }, H = "#eda56c", V = "#6fb59a", LY = 2.18, R = .34;
    k.part((b) => {
      k.shaft(b, [[-.45, .09], [1.8, .085], [LY, .08], [3.35, .04]], C, 7, o); 
      for (const [y, r] of [[-.4, .13], [1.02, .13], [1.8, .125], [2.62, .11], [3.0, .09]]) k.ring(b, y, r, .11, H); for (const [y, r] of [[1.11, .12], [2.54, .1], [3.28, .075]]) k.ring(b, y, r, .07, V); k.wrap(b, -.3, .46, .115, ["deep", "bark"], 7); b.add(k.G.box(.12, .09, .09), H, [-.12, 1.42, 0], O3, 1, FLAT);
    });
    k.stiff(LY, (b) => { b.add(new T.TorusGeometry(R, .085, 6, 14), C, [-R + .02, LY, 0], O3, 1, o); b.add(k.G.cyl(.12, .12, .1, 7), V, [-R * 2 + .02, LY + .02, 0]); });
    k.reel((b) => { b.add(new T.TorusGeometry(.23, .055, 5, 12), "red"); for (const a of [0, 1.57]) b.add(k.G.box(.42, .06, .05), "crimson", O3, [0, 0, a], 1, FLAT); k.wheel(b, .08, .16, H, 0, 7, FLAT); });
    const p = k.pin(1.42, -.3, .06, 1); k.on(p, (b) => { k.wheel(b, .2, .1, H, 0, 10, { dark: CD }); k.wheel(b, .15, .02, "white", .055, 10, FLAT); b.add(k.G.box(.07, .06, .02), "red", [.09, .06, .07], O3, 1, FLAT); }); const nd = k.sub(p, 0, -.02, .08); k.on(nd, (b) => b.add(k.G.box(.04, .15, .02), "deep", [0, .055, 0], O3, 1, FLAT));
    return ({ t, tug, ch }) => { const hot = Math.max(tug, ch); nd.rotation.z = .9 - Math.min(1.1, hot) * 1.7 + Math.sin(t * 2.1) * .1 + tug * Math.sin(t * 31) * .14; for (let i = 0; i < 5; i++) { const u = (t * .9 + i / 5) % 1; if (hot > .2 || (i < 2 && t % 5 < 1.6)) k.speck(-R * 2 + .02, LY + .1, 0, u < .5 ? "#fffaf0" : "#dfe9dc", u < .2 || u > .8 ? 1 : 2, 0, -u * .22 + Math.sin(u * 7 + i) * .06, .08 + u * .75); } };
  }

  // ====================================================================== a small lighthouse. After dark its beam goes round
  function lighthouse(k) {
    const r = (y) => lerp(.25, .165, (y - 1.42) / .96);
    k.part((b) => {
      k.shaft(b, [[-.45, .09], [1.36, .085]], "#33507a", 7); k.wrap(b, -.34, .46, .11, ["navy", "#33507a"], 6); k.ring(b, .98, .12, .09, "cream"); k.shaft(b, [[1.3, .07], [2.4, .05], [3.35, .032]], "white", 5); k.ring(b, 3.12, .055, .1, "red");
    });
    k.stiff(2.2, (b) => {
      k.ring(b, 1.36, .3, .1, "greyL"); for (let i = 0; i < 4; i++) k.shaft(b, [[1.42 + i * .24, r(1.42 + i * .24)], [1.66 + i * .24, r(1.66 + i * .24)]], i % 2 ? "white" : "red", 9);
      b.add(k.G.box(.09, .13, .04), "navy", [-.02, 1.8, .215], O3, 1, FLAT); k.ring(b, 2.41, .25, .07, "navy"); k.shaft(b, [[2.7, .25], [2.92, .06]], "red", 9); for (const s of [-1, 1]) b.add(k.G.box(.035, .28, .035), "navy", [s * .17, 2.57, .06], O3, 1, FLAT);
    });
    const p = k.pin(2.2), up = k.sub(p, 0, .37, 0); k.on(up, (b) => { b.add(k.G.cyl(.13, .13, .27, 8), GLOW, O3, O3, 1, FLAT); b.add(k.G.box(.08, .16, .04), "white", [-.03, .01, .12], O3, 1, FLAT); }, 1);
    k.reel((b) => { b.add(new T.TorusGeometry(.19, .045, 5, 12), "ochre"); for (let i = 0; i < 4; i++) b.add(k.G.box(.62, .05, .05), "brown", O3, [0, 0, i * Math.PI / 4], 1, FLAT); k.wheel(b, .08, .14, "yellow", 0, 7, FLAT); });
    const s = k.sub(up), beams = [1, -1].map((d) => { const m = k.light(s, new T.CylinderGeometry(.42, .07, 1.7, 7, 1, true).translate(0, .95, 0), "#ffe6a4", .26); m.rotation.z = -d * Math.PI / 2; return m; }), halo = k.light(up, new T.CircleGeometry(.55, 16), "#f9cf7a", .3); halo.position.z = -.02;
    return ({ t, tug, ch }) => { s.rotation.y = t * .9 + tug * Math.sin(t * 5) * .4; for (const m of beams) k.shine(m); k.shine(halo, 1 + Math.sin(t * 3) * .08 + ch * .3); };
  }

  // ====================================================================== a branch of living coral, with a starfish that came along
  function coral(k) {
    const C = "#e0705e", o = { dark: "#b54a50", cut: -.1 }, TIP = "#ffc4a6";
    k.part((b) => {
      k.shaft(b, [[-.45, .1], [.3, .09], [.9, .1], [1.4, .1, -.03], [1.9, .115, .02], [2.4, .09, -.03], [2.9, .075, .02], [3.35, .05]], C, 7, o); k.wrap(b, -.34, .46, .125, ["sand", "tan"], 7);
      const br = (pts, a, c) => { b.bone(pts, a, c, C, 6, o); b.add(k.G.sph(c * 1.35, 7, 5), TIP, pts[pts.length - 1], O3, 1, FLAT); };
      br([[0, 1.5, 0], [-.3, 1.62, 0], [-.42, 1.92, 0]], .1, .085); br([[.02, 1.85, 0], [.32, 2.0, 0], [.4, 2.34, 0]], .1, .08); br([[.28, 1.98, 0], [.54, 2.0, 0]], .08, .075); br([[0, 2.2, 0], [-.3, 2.32, 0], [-.38, 2.62, 0]], .09, .075); br([[0, 2.66, 0], [.24, 2.82, 0], [.3, 3.08, 0]], .08, .065); b.add(k.G.sph(.075, 7, 5), TIP, [0, 3.33, 0], O3, 1, FLAT);
    });
    const shell = k.sub(k.pin(.68, .27, .04)); k.part((b) => b.add(k.G.box(.2, .1, .1), "greyL", [.1, .68, 0])); k.on(shell, (b) => { const n = 7, L = (i) => { const a = Math.PI * (.08 + .84 * i / n); return [Math.cos(a) * .3, -.1 + Math.sin(a) * .36, 0]; }; for (let i = 0; i < n; i++) b.tri([[0, -.14, .08], L(i), L(i + 1)], i % 2 ? "#f0b8b0" : "white"); b.add(k.G.box(.16, .08, .1), "pink", [0, -.14, .05], O3, 1, FLAT); });
    const st = k.sub(k.pin(1.12, 0, .14)); k.on(st, (b) => { k.star(b, .27, .38, "yellow", .06); b.add(k.G.disc(.07, 6), "amber", [0, 0, .07], O3, 1, FLAT); });
    // sea anemones open and close
    const A = [[1.92, -.42, .95], [2.36, .4, 1.1], [2.64, -.38, .85]].map(([y, x, s], i) => { const p = k.pin(y, x, .03, 1); p.scale.setScalar(s); return Array.from({ length: 5 }, (_, j) => { const q = k.sub(p, (j - 2) * .055, .03, j % 2 ? .05 : 0); k.on(q, (b) => { b.bone([[0, 0, 0], [0, .24, 0]], .05, .04, "#3fae9c", 4, FLAT); b.add(k.G.sph(.055, 5, 4), "#a8f0d8", [0, .27, 0], O3, 1, FLAT); }); q.a = (2 - j) * .42; return q; }); });
    return ({ t, tug, ch }) => {
      shell.rotation.z = Math.sin(t * .8) * .12 - tug * Math.abs(Math.sin(t * 9)) * .4; st.rotation.z = Math.sin(t * .35) * .5 + ch * Math.sin(t * 7) * .5; A.forEach((arms, i) => { const open = clamp(.62 + Math.sin(t * .9 + i * 2) * .5, .15, 1) * (1 - tug * .8); arms.forEach((q, j) => { q.rotation.z = q.a * open + Math.sin(t * 2.1 + j * .9 + i) * .16; q.scale.y = .65 + open * .45; }); });
      for (let i = 0; i < 4; i++) { const c = t * .32 + i * .25, u = c % 1, p = [[-.42, 2.05], [.4, 2.5], [-.4, 2.75], [.54, 2.05]][(i + Math.floor(c) * 3) % 4]; k.speck(p[0], p[1], .1, "#bfe8e0", u > .92 ? 1 : i % 2 ? 4 : 5, 2, Math.sin(t * 2 + i * 2) * .07, .2 + u * .9); }
    };
  }

  // ====================================================================== the moon, caught in a branch of night. The reel shows its phases
  function moonlit(k) {
    const N = "#3a4486", ND = "#232a5a", o = { dark: ND }, MOON = "#ffdc78", SIL = "#cdd6e6", Y = 2.2;
    k.part((b) => { k.shaft(b, [[-.45, .09], [1.2, .085], [2.0, .075, .06], [2.7, .06, .03], [3.35, .035]], N, 7, o); k.wrap(b, -.34, .46, .112, ["violet", "#8a5ba0"], 7); for (const [y, r, x] of [[.98, .12, 0], [1.08, .11, 0], [1.6, .115, .03], [2.86, .085, .02], [3.2, .07, 0]]) k.ring(b, y, r, .06, SIL, x); });
    k.reel((b) => b.add(new T.TorusGeometry(.27, .035, 4, 14), SIL)); const ball = k.sub(k.pin(.68, .27, .06)); k.on(ball, (b) => b.add(k.G.sph(.21, 12, 8), (q, p) => (p[2] > 0 ? MOON : ND)), 1);
    // the crescent holds the rod between its horns
    const moon = k.pin(Y, .02, .04), face = k.sub(moon), R = .56, pts = []; for (let i = 0; i <= 14; i++) { const a = .55 + i / 14 * (TAU - 1.1); pts.push([Math.cos(a) * R, Math.sin(a) * R]); } for (let i = 1; i < 12; i++) { const a = TAU - .74 - i / 12 * (TAU - 1.48); pts.push([.21 + Math.cos(a) * .4, Math.sin(a) * .42]); }
    k.on(face, (b) => { k.slab(b, pts.map(([x, y]) => [x * 1.12 - .015, y * 1.12]), .03, "#e39a34", "#c97f22"); k.slab(b, pts, .08, MOON, "#e39a34"); for (const [x, y, q] of [[-.4, .12, .055], [-.36, -.16, .075], [-.2, -.4, .05]]) b.add(k.G.disc(q, 7), "#f0b850", [x, y, .085], O3, 1, FLAT); }, 1); const halo = k.light(moon, new T.CircleGeometry(.86, 20), "#9fb4e8", .22); halo.position.z = -.1;
    const sw = k.sub(k.pin(2.72, .05, .08, 1)); k.on(sw, (b) => b.add(k.G.box(.03, .28, .02), SIL, [0, -.14, 0], O3, 1, FLAT)); const st = k.sub(sw, 0, -.42, 0); k.on(st, (b) => k.star(b, .19, .46, "#fff6d8"), 1);
    const TW = [[-.3, 1.5], [.34, 1.75], [-.62, 2.75], [.5, 2.3], [.3, 2.95], [-.28, 3.15], [-.78, 2.1], [.24, 1.25]];
    return ({ t, tug, ch }) => {
      ball.rotation.y = t * .45; face.rotation.z = -.1 + Math.sin(t * .7) * .05 + ch * Math.sin(t * 7) * .2; sw.rotation.z = Math.sin(t * 1.3) * .18 + tug * Math.sin(t * 8) * .4; st.rotation.y = t * 1.4; k.shine(halo, 1 + Math.sin(t * 1.4) * .12);
      TW.forEach(([x, y], i) => { const u = (t * .38 + i * .37) % 1; if (u < .5) { const a = u < .1 || u > .4 ? 1 : u < .18 || u > .32 ? 3 : 5; k.speck(x, y, .1, i % 3 ? "#fff6d8" : "#b9c8f4", a, a > 1 ? 1 : 0); } });
    };
  }

  // ====================================================================== a comet that landed on a rod and never quite stopped
  function comet(k) {
    const FIRE = ["#2c2350", "#43306e", "#653b88", "#98447f", "#cf4f5e", "#ee7a34", "#f7a83c", "#ffd257"];
    k.part((b) => { const n = 8, at = (i) => -.45 + 3.8 * i / n, r = (i) => lerp(.1, .042, i / n); for (let i = 0; i < n; i++) k.shaft(b, [[at(i), r(i)], [at(i + 1), r(i + 1)]], FIRE[i], 7); k.wrap(b, -.34, .46, .115, ["#1d1a40", "#2c2350"], 7); k.ring(b, .98, .125, .08, GOLD); k.ring(b, 1.4, .11, .05, GOLD); });
    k.part((b) => b.add(k.G.box(.2, .1, .1), "greyL", [.1, .68, 0])); const planet = k.sub(k.pin(.68, .27, .04)); k.on(planet, (b) => { b.add(k.G.sph(.2, 10, 7), (q, p) => (Math.abs(p[1] + .02) < .06 ? "#8ee0cc" : q.x > .35 || q.y < -.5 ? "#1f7f86" : "#36a59c")); const v = [], n = 18, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r * .34, -Math.sin(a) * r * .94]; for (let i = 0; i < n; i++) { const a = i / n * TAU, c = (i + 1) / n * TAU; v.push(P(a, .27), P(a, .38), P(c, .38), P(a, .27), P(c, .38), P(c, .27)); } b.tri(v, GOLD); });
    // the head sits by the tip, its fire runs back along the rod
    const Y = 2.72, head = k.pin(Y, 0, .02), rock = k.sub(head); k.on(rock, (b) => b.add(k.G.ball(.25, 0), (q) => (q.y > .25 ? "#fffaf0" : q.x < -.1 ? "#fff0b8" : "#ffd257")), 1);
    const flames = [[-.2, 1.5, .17, "#cf4f5e", -.06, 0], [.19, 1.22, .15, "#653b88", -.05, 1.4], [-.07, 1.75, .13, "#ee7a34", .06, 2.6], [.1, .98, .14, "#f7a83c", .1, 4], [0, .66, .15, "#ffe08a", .14, 5]].map(([x, L, w, c, z, ph]) => { const q = [k.sub(head, x * .7, -.02, z)]; for (let j = 0; j < 3; j++) { if (j) q.push(k.sub(q[j - 1], 0, -L / 3, 0)); const a = w * (1 - j / 3), e = w * (1 - (j + 1) / 3); k.on(q[j], (b) => b.tri([[-a, 0, 0], [a, 0, 0], [e, -L / 3, 0], [-a, 0, 0], [e, -L / 3, 0], [-e, -L / 3, 0]], c), 1); } q.x = x; q.ph = ph; return q; });
    const halo = k.light(head, new T.CircleGeometry(.6, 18), "#ffb45e", .28); halo.position.z = -.12;
    return ({ t, tug, ch }) => {
      const go = 1 + tug * .8 + ch * .8; rock.rotation.set(t * 1.3, t * 1.9, 0); planet.rotation.z = .4 + Math.sin(t * .8) * .15 + tug * Math.sin(t * 9) * .4; for (const q of flames) q.forEach((s, j) => { s.rotation.z = (j ? 0 : q.x * -.55) + Math.sin(t * 5.2 - j * 1.1 + q.ph) * (.07 + j * .07) * go; if (!j) s.scale.y = 1 + Math.sin(t * 7 + q.ph) * .08 + tug * .2; }); k.shine(halo, 1 + Math.sin(t * 6) * .1);
      for (let i = 0; i < 14; i++) { const c = t * .62 + i / 14, u = c % 1, s = dice(i + Math.floor(c) * 17) - .5; k.speck(s * (.3 + u * .9), Y - .15 - u * 1.75, .12, u < .22 ? "#fff0b8" : u < .45 ? "#ffd257" : u < .7 ? "#ee7a34" : "#cf6f9a", u < .15 ? 3 : u < .6 ? 2 : 1, 0, 0, -u * u * .5); }
    };
  }

  // ====================================================================== the golden key with every answer. Cards circle it and turn over by themselves
  function answerKey(k) {
    const o = { dark: GOLDD }, HI = "#ffe89a", Y = 1.98, R = .46, TX = k.kit.TX;
    k.part((b) => {
      k.shaft(b, [[-.45, .1], [Y - R, .1]], GOLD, 8, o); k.shaft(b, [[Y + R, .1], [3.35, .06]], GOLD, 8, o); k.wrap(b, -.34, .46, .125, ["crimson", "maroon"], 7); for (const [y, r, h] of [[-.42, .15, .1], [.98, .14, .1], [1.12, .12, .05], [Y - R - .1, .17, .12], [Y + R + .08, .17, .12], [Y + R + .22, .135, .06], [3.32, .09, .07]]) k.ring(b, y, r, h, HI);
    });
    k.stiff(Y, (b) => {
      b.add(new T.TorusGeometry(R, .105, 6, 18), GOLD, [0, Y, 0], O3, 1, o); for (const a of [0, Math.PI, .82, -.82, Math.PI - .82, Math.PI + .82]) { const big = Math.abs(Math.sin(a)) < .1; b.add(k.G.sph(big ? .15 : .09, 7, 5), big ? "red" : HI, [Math.cos(a) * (R + (big ? .14 : .11)), Y + Math.sin(a) * (R + .11), 0], O3, 1, big ? {} : FLAT); }
    });
    k.stiff(2.93, (b) => { // the teeth point at the water
      for (const [y, x, h] of [[2.76, .48, .15], [2.93, .32, .1], [3.1, .48, .15]]) b.add(k.G.box(x, h, .13), GOLD, [x / 2, y, 0], O3, 1, o); b.add(k.G.box(.14, .49, .12), GOLD, [.14, 2.93, 0], O3, 1, o); for (const y of [2.76, 3.1]) b.add(k.G.box(.07, .15, .14), HI, [.47, y, 0], O3, 1, FLAT);
    });
    k.reel((b) => { k.wheel(b, .34, .1, GOLD, 0, 12, o); k.wheel(b, .29, .12, "red", 0, 12, FLAT); }); if (!TX.aplus) TX.aplus = k.kit.tex(8, 5, (c) => { c.fillStyle = "#fffaf0"; [".xx.....", "x..x..x.", "xxxx.xxx", "x..x..x.", "x..x...."].forEach((r, j) => [...r].forEach((q, i) => q === "x" && c.fillRect(i, j, 1, 1))); }); k.kit.add(k.pin(.68, .27, .12, 1), new T.PlaneGeometry(.46, .29), k.kit.M("#ffffff", { map: TX.aplus, rod: 1, lit: .72, pop: .12 }));
    // a tick floats in the ring
    const mid = k.pin(Y), tick = k.sub(mid); k.on(tick, (b) => k.slab(b, [[-.27, .02], [-.16, .13], [-.06, .02], [.18, .27], [.29, .15], [-.06, -.2]], .05, "#eafff0", "#5fc79a"), 1); const halo = k.light(mid, new T.CircleGeometry(.92, 22), "#ffd877", .2), inner = k.light(mid, new T.CircleGeometry(.42, 18), "#fff0b8", .22); halo.position.z = -.16; inner.position.z = -.08;
    const orbit = k.pin(Y), cards = [0, 1, 2].map((i) => { const q = k.sub(orbit); k.on(q, (b) => { const bit = (w, h, col, x, y, z, a = 0) => b.add(k.G.box(w, h, .012), col, [x, y, z], [0, 0, a], 1, FLAT); bit(.38, .27, "white", 0, 0, 0); bit(.38, .045, "red", 0, .06, .013); bit(.22, .035, "sky", -.04, -.03, .013); bit(.38, .27, "#47a878", 0, 0, -.013); bit(.12, .06, "white", .085, -.02, -.024, .8); bit(.21, .06, "white", -.025, .02, -.024, -.8); }, 1); return q; });
    const TW = [[-.5, 2.4], [.52, 1.6], [.6, 2.9], [-.3, 3.1], [-.62, 1.7], [.12, 1.3]];
    return ({ t, tug, ch }) => {
      const s = 1 + ch * Math.abs(Math.sin(t * 7)) * .3 + tug * .1, glint = (t % 3.4) / .9; tick.rotation.set(0, Math.sin(t * .9) * .6 + ch * Math.sin(t * 6) * .8, .72); tick.position.y = Math.sin(t * 1.7) * .035; tick.scale.set(s, s, s); k.shine(halo, 1 + Math.sin(t * 1.6) * .12); k.shine(inner);
      cards.forEach((q, i) => { const a = t * .75 + i * TAU / 3, c = t * .5 + i * .67, f = Math.min(1, (c % 1) / .16); q.position.set(Math.cos(a) * (.9 + ch * .15), Math.sin(a * 2 + i) * .16 + Math.sin(a) * .1, Math.sin(a) * .72); q.rotation.set(0, (Math.floor(c) + f * f * (3 - 2 * f)) * Math.PI + Math.sin(a) * .3, .55 + Math.sin(t + i) * .15); });
      if (glint < 1) { const y = .5 + glint * 2.8; k.speck(0, y, .16, "#fffaf0", glint > .1 && glint < .9 ? 5 : 3, 1); k.speck(0, y - .16, .16, HI, 2); } TW.forEach(([x, y], i) => { const w = (t * .5 + i * .29) % 1; if (w < .4) { const a = w < .08 || w > .32 ? 1 : w < .16 || w > .24 ? 3 : 5; k.speck(x, y, .2, i % 2 ? "#fff0b8" : "#ffd257", a, a > 1 ? 1 : 0); } });
    };
  }
})();
