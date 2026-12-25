/* Who sits on the dock. Every character is one rig: the same grips and poses, with its own body, face, clothes and habit. rods.js makes the rod.
   DF.makeChar(id, kit) builds one from the pieces in world.js. All motion follows the clock, so any moment can be drawn again. */
(function () {
  const DF = window.DF, T = window.THREE, TAU = Math.PI * 2, YAW = .52, CY = .66, LIT = { lit: .72, pop: .12 }, FLAT = { flat: true }, O3 = [0, 0, 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
  const INK = "#10131c", WHITE = "#fffaf0", CREAM = "#feefd6", BLUSH = "#e8a184";
  /* 0 to 1 and back: every `each` seconds, for `long` seconds, with soft ends. `off` moves it in time. */
  const now = (t, each, long, off = 0, soft = .18) => { const u = (((t + off) % each) + each) % each; return u > long ? 0 : ease(clamp(Math.min(u, long - u) / soft, 0, 1)); };

  // ---- painting faces. Units are the same as in 3D: 0, 0 is the middle of the head and y points up
  const oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
  const line = (c, pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => (i ? (p.length > 2 ? c.quadraticCurveTo(...p) : c.lineTo(...p)) : c.moveTo(...p))); c.stroke(); };
  const area = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? (p.length > 2 ? c.quadraticCurveTo(...p) : c.lineTo(...p)) : c.moveTo(...p))); c.fill(); };
  const MOUTH = { // each mood of a mouth at x 0 and height y, s wide to each side
    cat(c, m, y, s, col) { if (m === "happy") return MOUTH.open(c, y, s); if (m === "effort") return MOUTH.zig(c, y - .06, s, col); line(c, [[0, y + .09], [0, y - .04]], .06, col); line(c, [[-s, y + .02], [-s * .6, y - .14, 0, y - .04], [s * .6, y - .14, s, y + .02]], .06, col); },
    smile(c, m, y, s, col) { if (m === "happy") return MOUTH.open(c, y, s * .72); if (m === "effort") return MOUTH.zig(c, y - .04, s * .7, col); line(c, [[-s, y + .07], [0, y - .16, s, y + .07]], .06, col); },
    open(c, y, s) { area(c, [[-s, y + .05], [0, y - .02, s, y + .05], [s * .94, y - .32, 0, y - .32], [-s * .94, y - .32, -s, y + .05]], "#591114"); oval(c, 0, y - .23, s * .5, .07, "#e0707a"); },
    zig(c, y, s, col) { line(c, [0, 1, 2, 3, 4, 5].map((i) => [lerp(-s, s, i / 5), y + (i % 2 ? .04 : -.03)]), .06, col); },
  };
  /* Both eyes, in one of the moods. e: x, y, rx, ry, p (pupil share), white, ink, brow, look and peek [dx, dy] */
  function eyes(c, m, e) {
    const ink = e.ink || INK; for (const s of [-1, 1]) {
      const x = s * e.x, y = e.y, w = e.rx * .84;
      if (m === "blink" || m === "calm") line(c, [[x - w, y - .02], [x, y - .12, x + w, y - .02]], .062, ink);
      else if (m === "happy") line(c, [[x - w, y - .08], [x, y + .22, x + w, y - .08]], .072, ink);
      else {
        const hard = m === "effort", [dx, dy] = hard ? [.05, -.05] : m === "look" ? e.peek || [.05, -.07] : e.look || [.03, -.024], k = (e.p || .72) * (hard ? .8 : 1);
        oval(c, x, y, e.rx, e.ry, e.white || CREAM); oval(c, x + dx, y + dy, e.rx * k, e.ry * k, INK); oval(c, x + dx - .055, y + dy + .08, .052, .052, WHITE);
        if (hard) line(c, [[x - s * .17, y + e.ry + .0], [x + s * .17, y + e.ry + .08]], .065, e.brow || "#481f0f");
      }
    }
  }
  const blush = (c, x, y, col = BLUSH) => { for (const s of [-1, 1]) oval(c, s * x, y, .125, .07, col); };

  const CAST = { otter, duck, frog, cat, capybara, raccoon, axolotl, penguin };
  DF.makeChar = function (id, kit, level = 0, wear = "") {
    if (!CAST[id]) id = "otter"; const { Build, G, put, mat, add, tex, shadeOf } = kit;
    const g = new T.Group(), body = new T.Group(), head = new T.Group(), rod = new T.Group(), side = new T.Group(), born = { own: [], ears: [], all: [] }; g.rotation.y = YAW; g.add(body); side.rotation.y = -YAW; g.add(side); head.position.set(0, .94, .04); body.add(head); body.add(rod);
    const r = { id, g, body, head, rod, legs: [], arms: [], tail: null }, skins = {}; let faceM = null;
    /* what a character is made with */
    const k = {
      G, r, born, at: (to, x, y, z) => { const q = new T.Group(); q.position.set(x, y, z); to.add(q); return q; }, add: (b, ...a) => b.add(...a),
      /* one mesh from what fn builds. `turn` is how far that part is turned away from the viewer's axes */
      part(to, fn, turn = YAW) { const b = new Build(turn); fn(b); return put(to, b, LIT); },
      /* a color for each face, chosen by where it is */
      by: (b, f) => (n, p, i) => { const c = f(p, n, i); return n.dot(b.light) > .02 ? c : shadeOf(c); },
      /* the painted face: W by H units, one texture for each mood */
      face(W, H, paint, moods = ["face", "blink", "happy", "effort"]) {
        const w = 256, h = Math.round(256 * H / W), s = w / W; for (const m of moods) skins[m] = tex(w, h, (c) => { c.setTransform(s, 0, 0, -s, w / 2, h / 2); c.lineCap = c.lineJoin = "round"; paint(c, m); });
        faceM = mat("#ffffff", { map: skins.face, painted: 1, ...LIT }); faceM.own = true; k.win = [W, H];
      },
      /* a shape that wears the face. dim is what its shaded side is multiplied with */
      wear(to, geo, x, y, z, dim = "#e2d2cc", ox = 0, oy = 0) {
        const b = new Build(YAW); b.add(geo, "#ffffff", O3, O3, 1, { dark: dim, cut: -.42 }); const q = b.geo(), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, clamp((p.getX(i) + x - ox) / k.win[0] + .5, .004, .996), clamp((p.getY(i) + y - oy) / k.win[1] + .5, .004, .996)); return add(to, q, faceM, x, CY + y, z);
      },
      /* a tail or a scarf: rings along points [x, y, radius], flattened by `thin`. color(i) picks the color of each piece */
      tube(b, pts, n, color, thin = .8, o = {}) {
        const ring = (j) => { const [x, y, q] = pts[j], a = pts[Math.max(0, j - 1)], c = pts[Math.min(pts.length - 1, j + 1)], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); return Array.from({ length: n }, (_, m) => { const t = m / n * TAU; return [x - dy / L * Math.cos(t) * q, y + dx / L * Math.cos(t) * q, Math.sin(t) * q * thin]; }); };
        for (let i = 0; i < pts.length - 1; i++) { const A = ring(i), B = ring(i + 1), v = []; for (let m = 0; m < n; m++) { const q = (m + 1) % n; v.push(A[m], A[q], B[q], A[m], B[q], B[m]); } b.tri(v, color(i), { flat: false, cut: -.35, ...o }); }
      },
      legs(fn, x = .29, y = .15, z = .82) { r.legs = [-1, 1].map((s) => { const l = k.at(body, s * x, y, z); k.part(l, (b) => fn(b, s)); return l; }); },
      /* arms reach along y from the shoulder; .92 is the hand */
      arms(fn, x = .36, y = .84, z = .1) { r.arms = [-1, 1].map((s) => { const a = k.at(body, s * x, y, z); a.s = s; k.part(a, (b) => fn(b, s)); return a; }); },
      sleeve(b, col, cuff, paw) { b.add(G.cyl(.15, .19, .8, 7), col, [0, .38, 0], O3, 1, FLAT); b.add(G.cyl(.17, .17, .12, 7), cuff, [0, .76, 0], O3, 1, FLAT); b.add(G.sph(.15, 7, 5), paw, [0, .92, 0], O3, 1, FLAT); },
      /* a coat or shirt that widens to the dock; colors from the hem up */
      bell(b, cols, w = 1) { const R = [[.62, 0, .56], [.66, .06, .6], [.6, .3, .56], [.45, .7, .44], [.36, 1, .34], [.1, 1.08, .1]].map(([a, y, c]) => [a * w, y, c * w]); b.add(G.skin(R, 10), typeof cols === "string" ? cols : k.by(b, cols)); },
      /* the same shape in even stripes */
      stripes(b, n, col, w = 1) { const at = (y) => { const R = [[.62, 0, .56], [.66, .06, .6], [.6, .3, .56], [.45, .7, .44], [.36, 1, .34], [.1, 1.08, .1]]; let i = 0; while (i < 4 && y > R[i + 1][1]) i++; const u = clamp((y - R[i][1]) / (R[i + 1][1] - R[i][1]), 0, 1); return [lerp(R[i][0], R[i + 1][0], u) * w, y, lerp(R[i][2], R[i + 1][2], u) * w]; }; for (let i = 0; i < n; i++) b.add(G.skin([at(i / n * 1.02), at((i + 1) / n * 1.02)], 10), col(i)); },
      lap(b, col, w = .23) { for (const s of [-1, 1]) b.bone([[s * .27, .17, .25], [s * .29, .17, .84]], w, w * .83, col, 7); },
    };
    const move = CAST[id](k);

    // ---- the rod comes from rods.js. It is turned to the viewer, so its reel always hangs on the water side
    let tool = null; const bent = new T.Vector3(); r.setRod = (n) => { if (tool && tool.n === n) return; if (tool) tool.free(); tool = DF.makeRod(n, kit); tool.g.rotation.y = -YAW; rod.add(tool.g); }; r.setRod(level);
    // ---- the hat comes from hats.js. Under it, `born` is what the animal has on its head by nature: its own hat goes for any other, ears only for a helmet
    let hat = null; r.setHat = (n) => { n = DF.makeHat && DF.hatOff(n) ? n : ""; if ((hat ? hat.id : "") === n) return; if (hat) hat.free(); hat = n ? DF.makeHat(n, kit, id, YAW, r) : null; if (hat) head.add(hat.g); const off = n ? DF.hatOff(n) : ""; for (const s of ["own", "ears", "all"]) for (const m of born[s]) m.visible = !off || (s === "ears" && off === "own") || (s === "all" && off !== "all"); };
    const up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), va = new T.Vector3(), vb = new T.Vector3(), q = new T.Quaternion(), grip = new T.Vector3();
    /* o: tug, cheer, hi (greets the viewer, for the pointer resting on it), land (1 in the air to 0 on the dock), get (1 to 0 while a new rod drops into its hands) */
    r.pose = (o, t) => {
      const tug = o.tug || 0, ch = o.cheer || 0, hi = (o.hi || 0) * (1 - ch) * (1 - Math.min(1, tug)), land = o.land || 0, br = Math.sin(t * 1.9), calm = (1 - ch) * (1 - Math.min(1, tug * 1.4)) * (1 - hi);
      side.position.y = land * 2.2; body.position.y = ch * Math.abs(Math.sin(t * 7)) * .12 + land * 2.2; body.rotation.set(-.02 - tug * .2 - ch * .06 + br * .006, 0, 0); body.scale.set(1, 1 + br * .008 + land * .12, 1);
      head.position.y = .94 + br * .012 - tug * .02; head.rotation.set(-.05 - ch * .16 + tug * .1 + Math.sin(t * .7) * .025, lerp(-.06 + Math.sin(t * .37) * .12 * (1 - tug), -YAW * .9, hi), Math.sin(t * .83) * .035 + ch * Math.sin(t * 7) * .06 + hi * Math.sin(t * 5) * .05);
      r.legs.forEach((l, i) => (l.rotation.x = -.1 + Math.sin(t * 1.9 + i * 2.5) * .2 - ch * .3)); if (r.tail) r.tail.rotation.set(0, Math.sin(t * 1.1) * .14, Math.sin(t * 1.5) * .05 - ch * .2);
      // the rod leans out over the water, dips on a tug and goes up in a cheer
      const lean = .72 - tug * .16 - ch * .2 + Math.sin(t * 1.1) * .012; rod.position.set(.3 + ch * .5, .66 + ch * .5 + tug * .06, .78 - ch * .5); dir.set(Math.sin(lean), Math.cos(lean), -.04).applyAxisAngle(up, -YAW); rod.quaternion.setFromUnitVectors(up, dir);
      const bend = .34 + tug * 1.5 + Math.sin(t * 1.3) * .03 + (tug > .3 ? Math.sin(t * 11) * .05 : 0); bent.set(bend * .45, -bend, 0).applyAxisAngle(up, -YAW).applyQuaternion(q.copy(rod.quaternion).invert()).applyAxisAngle(up, YAW);
      let mood = ch > .35 ? "happy" : tug > .4 ? "effort" : t % 4.4 < .13 || (t + 1.9) % 11 < .12 ? "blink" : "face"; const p = { t, tug, ch, hi, br, calm, mood, hand: null }; if (move) move(p); mood = p.mood; if (hat) { p.drop = o.put || 0; hat.pose(p); }
      // both paws hold the rod: the arms are aimed at the grips every frame
      for (const a of r.arms) { grip.set(0, a.s > 0 ? .28 : -.18, 0).applyQuaternion(rod.quaternion).add(rod.position); if (a.s < 0) { if (ch > 0) grip.lerp(vb.set(-.95, 1.5 + Math.sin(t * 9) * .1, .3), ch); if (hi > 0) grip.lerp(vb.set(-1.32 + Math.sin(t * 9) * .12, 1.42 + Math.cos(t * 9) * .05, .3), hi); if (p.hand) p.hand(grip); } va.copy(grip).sub(a.position); const L = va.length(); a.quaternion.setFromUnitVectors(up, va.normalize()); a.scale.y = L / .92; }
      if (faceM) faceM.uniforms.uMap.value = skins[mood] || skins.face;
      if (o.get) { rod.position.y += o.get * 2.6; rod.rotateY(o.get * 9); } tool.pose(o, t, bent, lean);
    };
    /* where the end of the bent rod is right now */
    r.tipWorld = (v) => tool.tip(v);
    if (wear) r.setHat(wear); Object.defineProperty(r, "hat", { get: () => (hat ? hat.id : "") });
    r.free = () => { g.removeFromParent(); g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.own) m.material.dispose(); }); for (const m in skins) skins[m].dispose(); };
    return r;
  };

  // ---- portraits, with the one shared portrait camera. shade 1 hides the colors, so only a dark figure is left
  const TOP = 3.08, FOOT = -.72;
  function sitter(id, rod, hat) { // someone on a plank
    const w = DF.portrait().w, g = new T.Group(), r = DF.makeChar(id, w, rod, hat), b = new w.Build(0); for (let i = -4; i < 5; i++) b.add(w.G.box(.98, .17, 1.6), i % 3 ? "brown" : "#85532a", [i, -.09, -.2]); b.add(w.G.box(9, .2, .1), "bark", [0, -.17, .62]); const dock = w.put(g, b, { pop: 1 }); g.add(r.g); g.free = () => { r.free(); dock.geometry.dispose(); }; g.rig = r; return g;
  }
  function shoot(id, g, W, H, pose, t, shade, x = .12, up = 0) { // up: rows of the picture that lie above the usual frame, for tall hats
    const w = DF.portrait().w, U = w.U, c = w.cam; if (w.R.domElement.width !== W || w.R.domElement.height !== H) w.resize(W, H); w.scene.background = null;
    const top = TOP + (TOP - FOOT) * up / (H - up); c.fov = 2 * Math.atan((top - FOOT) / 24) * 180 / Math.PI; c.aspect = W / H; c.position.set(x, (top + FOOT) / 2, 12); c.rotation.set(0, 0, 0); c.updateProjectionMatrix(); U.airMul.value.setScalar(1); U.airLo.value.set(.05, .11, .17); U.airHi.value.set(.32, .55, .6); U.airK.value = shade * .97; if (id === "capybara") { U.airLo.value.lerp(U.airHi.value, -.12); U.airHi.value.lerp(U.airLo.value, -.55); } pose.dark = shade; g.rig.pose(pose, t); w.draw(t);
  }
  DF.charLive = (id, W, H, rod, hat) => { const P = DF.portrait(), g = sitter(id, rod, hat); P.swap(g); return { cv: P.cv, draw(pose, t, shade = 0) { if (g.parent) shoot(id, g, W, H, pose, t, shade, .12, hat ? Math.round(H * .15) : 0); } }; };
  DF.charSprite = (id, W, H, shade = 0, rod = 0, hat = "", up = 0) => { // drawn once and copied, whoever is in front of the camera waits
    const w = DF.portrait().w, was = w.scene.children.filter((m) => m.visible), g = sitter(id, rod, hat), o = document.createElement("canvas"); o.width = W; o.height = H; was.forEach((m) => (m.visible = false)); w.scene.add(g); shoot(id, g, W, H, { hi: 1 }, 20.62, shade, .12, up); o.getContext("2d").drawImage(w.R.domElement, 0, 0); w.scene.remove(g); g.free(); was.forEach((m) => (m.visible = true)); return o;
  };

  // ====================================================================== the otter: a rain hat and coat, a thick tail along the dock
  function otter(k) {
    const { G, r } = k, FUR = "#84502a", PALE = "#f3d8a8";
    k.part(r.body, (b) => {
      k.bell(b, "yellow"); b.add(G.skin([[.665, .0, .605], [.675, .13, .615]], 10), "amber", O3, O3, 1, FLAT);
      b.add(G.skin([[.4, .88, .38], [.5, 1.04, .46]], 10), "amber", O3, O3, 1, FLAT); for (const y of [.36, .62]) b.add(G.disc(.07, 6), "deep", [0, y, .6 - y * .16], [-.3, 0, 0], 1, FLAT); k.lap(b, "teal");
    });
    k.legs((b) => { b.add(G.cyl(.18, .17, .3, 7), "teal", [0, -.16, 0]); b.add(G.cyl(.215, .2, .3, 7), "crimson", [0, -.4, .01]); b.add(G.cyl(.23, .23, .07, 7), "cream", [0, -.27, .01], O3, 1, FLAT); b.add(G.sph(.22, 8, 5), "crimson", [0, -.55, .13], O3, [1, .72, 1.5]); });
    r.tail = k.at(k.r.g.children[1], -.35, .3, -.12); k.part(r.tail, (b) => k.tube(b, [[0, 0, .3], [-.42, -.06, .31], [-.86, -.04, .28], [-1.24, .16, .23], [-1.48, .5, .17], [-1.56, .86, .09]], 7, () => FUR, .8, { dark: "#653917" }), 0);
    k.face(2.02, 1.39, (c, m) => { otterFace(c, m, FUR, PALE); });
    k.wear(r.head, G.skin([[.01, -.66, .01], [.5, -.65, .42], [.88, -.46, .7], [1, -.16, .8], [.97, .14, .8], [.85, .42, .68], [.5, .62, .4], [.01, .68, .01]], 12), 0, 0, 0, "#ffffff"); k.wear(r.head, G.skin([[.01, -.26, .01], [.3, -.23, .2], [.44, -.08, .3], [.42, .08, .3], [.24, .2, .2], [.01, .22, .01]], 10), 0, -.22, .68, "#ffffff");
    k.part(r.head, (h) => {
      h.add(G.sph(.17, 8, 5), INK, [0, CY - .05, .99], O3, [1.1, .68, .6], FLAT); h.add(G.box(.09, .04, .02), "greyL", [-.05, CY + .02, 1.08], O3, 1, FLAT);
      for (const s of [-1, 1]) { h.add(G.sph(.22, 8, 6), FUR, [s * .98, CY + .16, -.06], O3, [.9, 1, .5], FLAT); h.add(G.disc(.12, 7), "#5a3216", [s * 1.0, CY + .15, .07], [0, s * .25, 0], 1, FLAT); }
    }); k.born.own.push(k.part(r.head, (h) => {
      const n = 14, pt = (i, o) => { const t = i / n * TAU, f = Math.cos(t), R = o ? 1.1 + .24 * Math.max(0, -f) : .86; return [Math.sin(t) * R, CY + (o ? .42 + .1 * Math.max(0, f) - .46 * Math.max(0, -f) : .4), f * R * .86 - .02]; }, brim = []; for (let i = 0; i < n; i++) { const a = pt(i, 0), b = pt(i + 1, 0), c = pt(i, 1), d = pt(i + 1, 1); brim.push(a, c, d, a, d, b); }
      h.tri(brim, "amber"); h.add(G.skin([[.88, .38, .74], [.87, .5, .73], [.8, .72, .66], [.56, .95, .46], [.01, 1.04, .01]], 12), "yellow", [0, CY, -.02]); h.add(G.skin([[.895, .4, .755], [.885, .52, .745]], 12), "#d98f14", [0, CY, -.02], O3, 1, FLAT);
    }));
    k.arms((b) => k.sleeve(b, "#e3a225", "#c47f10", FUR));
  }
  function otterFace(c, mood, FUR, PALE) { // painted in canvas pixels, 256 by 176
    c.setTransform(1, 0, 0, 1, 0, 0); const HX = { black: INK, white: WHITE, cream: CREAM };
    const look = (o = {}) => { for (const s of [-1, 1]) { const x = 128 + s * 50, y = 74; oval(c, x, y, 25, 29, HX.cream); oval(c, x + (o.dx == null ? 4 : o.dx), y + (o.dy == null ? 3 : o.dy), o.rx || 18, o.ry || 21, HX.black); oval(c, x - 3, y - 7, 6.5, 6.5, HX.white); } };
    c.fillStyle = FUR; c.fillRect(0, 0, 256, 176); c.fillStyle = PALE; c.beginPath(); c.moveTo(-10, 186); c.lineTo(-10, 122); c.bezierCurveTo(30, 96, 74, 112, 104, 92); c.bezierCurveTo(116, 82, 140, 82, 152, 92); c.bezierCurveTo(182, 112, 226, 96, 266, 122); c.lineTo(266, 186); c.fill();
    c.strokeStyle = "#cf9f6c"; c.lineWidth = 6; for (const s of [-1, 1]) for (const [y, e] of [[130, 126], [142, 148]]) { c.beginPath(); c.moveTo(128 + s * 50, y); c.lineTo(128 + s * 84, e); c.stroke(); } c.strokeStyle = HX.black; c.lineWidth = 7.5;
    const smile = () => { c.beginPath(); c.moveTo(128, 104); c.lineTo(128, 124); c.moveTo(96, 116); c.bezierCurveTo(100, 132, 118, 132, 128, 124); c.bezierCurveTo(138, 132, 156, 132, 160, 116); c.stroke(); }; for (const s of [-1, 1]) oval(c, 128 + s * 82, 112, 15, 9, BLUSH);
    if (mood === "face") { look(); smile(); }
    if (mood === "blink") { smile(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(128 + s * 50 - 20, 76); c.quadraticCurveTo(128 + s * 50, 88, 128 + s * 50 + 20, 76); c.stroke(); } }
    if (mood === "happy") { for (const s of [-1, 1]) { c.lineWidth = 9; c.beginPath(); c.moveTo(128 + s * 50 - 20, 84); c.quadraticCurveTo(128 + s * 50, 48, 128 + s * 50 + 20, 84); c.stroke(); } c.fillStyle = "#591114"; c.beginPath(); c.moveTo(98, 114); c.quadraticCurveTo(128, 122, 158, 114); c.quadraticCurveTo(156, 156, 128, 156); c.quadraticCurveTo(100, 156, 98, 114); c.fill(); oval(c, 128, 148, 15, 9, "#e0707a"); }
    if (mood === "effort") { look({ dx: 7, dy: 6, rx: 14, ry: 16 }); c.lineWidth = 8; c.strokeStyle = "#481f0f"; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(128 + s * 28, 48); c.lineTo(128 + s * 70, 38); c.stroke(); } c.strokeStyle = HX.black; c.lineWidth = 7.5; c.beginPath(); c.moveTo(104, 126); c.lineTo(114, 119); c.lineTo(123, 127); c.lineTo(133, 119); c.lineTo(142, 127); c.lineTo(152, 120); c.stroke(); }
  }

  // ====================================================================== the duck: a green head, a swim ring and goggles. It shakes its tail
  function duck(k) {
    const { G, r } = k, HEAD = "#2f8a5e", BILL = "#f0a52a", CHEST = "#8a4a2e", FOOT = "#e0701f";
    k.part(r.body, (b) => {
      b.add(G.skin([[.3, 0, .3], [.62, .06, .58], [.72, .3, .68], [.62, .62, .58], [.4, .95, .38], [.3, 1.1, .3]], 12), k.by(b, (p) => (p[1] > .6 ? CHEST : "silver")));
      b.add(G.skin([[.42, .92, .4], [.44, 1.02, .42], [.36, 1.1, .34]], 12), WHITE, O3, O3, 1, FLAT);
      b.add(new T.TorusGeometry(.74, .22, 7, 16), k.by(b, (p) => ((Math.atan2(p[0], p[2]) / TAU * 8 + 8.5 | 0) % 2 ? "red" : "white")), [0, .44, 0], [Math.PI / 2, 0, 0], [1, .94, 1.1]);
      for (const s of [-1, 1]) b.bone([[s * .27, .12, .3], [s * .29, .12, .8]], .19, .12, FOOT, 6);
    });
    k.legs((b) => { b.add(G.cyl(.075, .07, .36, 6), FOOT, [0, -.18, 0]); b.add(G.cyl(.36, .34, .08, 3), FOOT, [0, -.42, .16], [.75, Math.PI, 0], [1, 1, 1.15]); for (const s of [-1, 0, 1]) b.add(G.box(.07, .1, .2), "#c2560f", [s * .2, -.5, .3], [.75, s * .3, 0], 1, FLAT); });
    r.tail = k.at(r.g.children[1], -.5, .34, -.2); k.part(r.tail, (b) => { const N = [[.2, .42, 0], [-.3, .56, 0], [-.52, .98, 0], [-.74, .72, 0], [-.92, .5, 0], [-.62, .1, 0], [0, -.26, 0]], v = []; for (const z of [.22, -.22]) for (let i = 1; i < N.length - 1; i++) v.push([.2, .42, z], [N[i][0], N[i][1], i > 1 && i < 5 ? 0 : z], [N[i + 1][0], N[i + 1][1], i > 0 && i < 4 ? 0 : z]); b.tri(v, "white", { flat: false, dark: "#cfc3b0" }); }, 0);
    const E = { x: .37, y: .1, rx: .2, ry: .23, brow: "#12402e" };
    k.face(1.9, 1.5, (c, m) => { c.fillStyle = HEAD; c.fillRect(-1, -1, 2, 2); blush(c, .62, -.16, "#c98a5a"); eyes(c, m, { ...E, ink: m === "happy" || m === "blink" ? "#0b2a20" : INK }); });
    k.wear(r.head, G.skin([[.01, -.68, .01], [.42, -.66, .4], [.7, -.48, .64], [.86, -.14, .78], [.84, .18, .78], [.7, .46, .64], [.4, .66, .38], [.01, .72, .01]], 12), 0, 0, 0, "#a8c4bc");
    k.born.own.push(k.part(r.head, (h) => { // goggles pushed up on the forehead, and a tuft
      h.at(0, CY, 0); h.add(G.skin([[.8, .3, .74], [.75, .43, .69]], 12), "navy", O3, [-.14, 0, 0], 1, FLAT);
      for (const s of [-1, 1]) { h.add(G.cyl(.25, .25, .14, 9), "red", [s * .27, .47, .62], [1.05, 0, s * -.12], [1.05, 1, .85]); h.add(G.cyl(.18, .18, .16, 9), "#a8dbe0", [s * .27, .48, .64], [1.05, 0, s * -.12], [1.05, 1, .85], FLAT); h.add(G.box(.06, .02, .14), WHITE, [s * .27 - .05, .565, .68], [1.05, 0, .5], 1, FLAT); }
      h.tri([[-.12, .62, 0], [.16, .66, .05], [-.34, 1.0, -.1], [-.02, .62, -.02], [.2, .6, 0], [.02, 1.02, -.12]], HEAD, { flat: false });
    }));
    const beak = k.at(r.head, 0, CY - .2, .64), low = k.at(r.head, 0, CY - .27, .64);
    k.part(beak, (b) => { b.add(G.skin([[.3, -.1, .2, 0, -.05], [.38, .06, .22, 0, -.04], [.36, .36, .16, 0, .0], [.46, .62, .16, 0, .04], [.42, .8, .14, 0, .06], [.2, .9, .08, 0, .06], [.02, .93, .02, 0, .06]], 10), BILL, O3, [Math.PI / 2, 0, 0], 1, { cut: -.1, dark: "#c97c16" }); for (const s of [-1, 1]) b.add(G.box(.06, .05, .12), "#8a4a12", [s * .13, .17, .26], [.2, 0, 0], 1, FLAT); });
    k.part(low, (b) => { b.add(G.skin([[.22, 0, .05], [.3, .5, .05], [.34, .68, .04], [.02, .8, .02]], 8), "#c9791a", O3, [Math.PI / 2, 0, 0]); b.add(G.disc(.2, 8), "#e0707a", [0, .055, .42], [-Math.PI / 2, 0, 0], [1, 1.4, 1], FLAT); });
    k.arms((b, s) => { b.add(G.skin([[.1, -.05, .1], [.2, .16, .15], [.19, .5, .13], [.13, .8, .1], [.02, 1.02, .02]], 7), k.by(b, (p) => (p[1] > .4 && p[1] < .7 ? "blue" : "#8d7f70"))); }, .42);
    return (p) => { // a quick shake of the tail every few seconds; a cheer flaps and quacks
      const w = now(p.t, 4.6, 1.7, 1) * p.calm, wag = Math.sin(p.t * 15); r.head.rotation.y += .2 * (1 - p.hi); r.tail.rotation.set(0, wag * .8 * w + Math.sin(p.t * 1.1) * .1, (.3 + wag * .42) * w + p.ch * Math.sin(p.t * 20) * .3); r.body.rotation.y = wag * .13 * w; r.body.rotation.z += wag * .045 * w;
      const q = Math.max(p.ch * (Math.sin(p.t * 14) > -.2 ? 1 : .2), now(p.t, 9, .34, 4, .08) * p.calm * .5); beak.rotation.x = .1 - q * .28; low.rotation.x = .1 + q * .42 + p.tug * .1;
      if (p.ch) p.hand = (v) => v.lerp(new T.Vector3(-1.2, 1.0 + Math.sin(p.t * 22) * .62, .2), p.ch);
    };
  }

  // ====================================================================== the frog: eyes on top with a water lily between them. Its throat puffs
  function frog(k) {
    const { G, r } = k, SKIN = "#93b13c", PALE = "#ece2a4", DEEP = "#6f8f33";
    k.part(r.body, (b) => { k.stripes(b, 6, (i) => (i % 2 ? "white" : "#d4707e")); b.add(G.skin([[.4, .88, .38], [.48, 1.02, .45]], 10), "#d4707e", O3, O3, 1, FLAT); for (const s of [-1, 1]) { b.add(G.sph(.34, 8, 6), SKIN, [s * .5, .18, .3], O3, [1, .8, 1.3]); b.bone([[s * .5, .22, .5], [s * .4, .16, .86]], .2, .15, SKIN, 7); } });
    k.legs((b) => { b.add(G.cyl(.12, .1, .36, 6), SKIN, [0, -.18, 0]); b.add(G.cyl(.4, .38, .08, 3), SKIN, [0, -.44, .16], [.8, Math.PI, 0], [1.1, 1, 1.1]); for (const s of [-1, 0, 1]) b.add(G.sph(.1, 6, 4), DEEP, [s * .3, -.6 + Math.abs(s) * .03, .36], O3, 1, FLAT); }, .4);
    const E = { x: .6, y: .6, rx: .26, ry: .28, p: .7, brow: DEEP };
    k.face(2.4, 2.1, (c, m) => { c.fillStyle = SKIN; c.fillRect(-2, -2, 4, 4); area(c, [[-1.3, -.08], [-.8, -.08], [0, -.36, .8, -.08], [1.3, -.08], [1.3, -1], [-1.3, -1]], PALE); blush(c, .84, .1, "#d99a5a"); for (const s of [-1, 1]) oval(c, s * .1, .16, .035, .03, DEEP); eyes(c, m, E);
      if (m === "happy") { area(c, [[-.7, -.08], [0, -.3, .7, -.08], [.6, -.62, 0, -.62], [-.6, -.62, -.7, -.08]], "#591114"); oval(c, 0, -.48, .3, .09, "#e0707a"); } else if (m === "effort") MOUTH.zig(c, -.2, .6, INK); else line(c, [[-.84, -.04], [-.78, -.1], [0, -.36, .78, -.1], [.84, -.04]], .06, INK); });
    k.wear(r.head, G.skin([[.01, -.62, .01], [.6, -.6, .5], [1, -.42, .76], [1.14, -.1, .86], [1.04, .18, .8], [.72, .4, .58], [.01, .48, .01]], 12), 0, 0, 0, "#c9d2a8"); for (const s of [-1, 1]) k.wear(r.head, G.sph(.38, 9, 7), s * .6, .58, .3, "#c9d2a8");
    k.born.own.push(k.part(r.head, (h) => { // a water lily between the eyes
      h.at(0, CY, 0);
      for (let i = 0; i < 5; i++) { const a = (i - 2) * .62; h.add(G.sph(.17, 7, 5), i % 2 ? "#ee8fa4" : "#fbd9d2", [Math.sin(a) * .25, .58 + Math.cos(a) * .25, .52 - Math.abs(i - 2) * -.02], [0, 0, -a], [.62, 1.25, .4], FLAT); } h.add(G.sph(.12, 7, 5), "yellow", [0, .6, .6], O3, [1.1, .8, .6], FLAT); for (const s of [-1, 1]) h.add(G.sph(.16, 7, 4), "#3f7a4a", [s * .2, .49, .56], [0, 0, s * .3], [1.3, .4, .6], FLAT);
    }));
    const throat = k.at(r.head, 0, CY - .5, .46); k.part(throat, (b) => b.add(G.sph(.36, 9, 6), PALE, O3, O3, [1.25, .8, .9], { dark: "#d3c47e" }));
    const tongue = k.at(r.head, 0, CY - .42, .84); k.part(tongue, (b) => { b.add(G.box(.16, .07, 1), "#d9606e", [0, 0, .5], O3, 1, FLAT); b.add(G.sph(.15, 7, 5), "#d9606e", [0, 0, 1], O3, [1, .7, .5], FLAT); });
    k.arms((b) => k.sleeve(b, "#c86a78", "white", SKIN));
    return (p) => { // three big puffs, then a wait. A cheer is a real jump
      const u = p.t % 5.4, puff = u < 3 ? Math.sin(u * Math.PI) ** 2 * (1 - p.ch) : 0; throat.scale.set(.72 + puff * 1.05, .72 + puff * .95, .72 + puff * 1.05); throat.position.set(0, CY - .5 - puff * .06, .46 + puff * .26); r.head.position.y += puff * .05;
      r.body.position.y += p.ch * Math.max(0, Math.sin(p.t * 7)) ** .7 * .16; r.legs.forEach((l, i) => (l.rotation.z = (i ? 1 : -1) * p.ch * .35)); const s = p.ch * Math.max(0, Math.sin(p.t * 7)); tongue.visible = s > .15; tongue.scale.z = Math.max(.01, s * .7); tongue.rotation.x = .35;
    };
  }

  // ====================================================================== the cat: striped shirt and a napkin. Its tail flicks and it eyes the water
  function cat(k) {
    const { G, r } = k, FUR = "#dd7d2e", STRIPE = "#a84e1a", PALE = "#fce6c2";
    k.part(r.body, (b) => { k.stripes(b, 8, (i) => (i % 2 ? "white" : "blue")); k.lap(b, "indigo", .22);
      b.tri([[-.5, .98, .26], [.5, .98, .26], [-.5, .74, .38], [.5, .98, .26], [-.5, .74, .38], [.5, .74, .38], [-.5, .74, .38], [.5, .74, .38], [0, .2, .78]], "red"); b.tri([[-.45, .98, .34], [.45, .98, .34], [-.45, .77, .44], [.45, .98, .34], [-.45, .77, .44], [.45, .77, .44], [-.45, .77, .44], [.45, .77, .44], [0, .29, .8]], WHITE); b.add(G.skin([[.41, .9, .4], [.46, 1.03, .44]], 10), "red", O3, O3, 1, FLAT); });
    k.legs((b) => { b.add(G.cyl(.18, .16, .28, 7), "indigo", [0, -.14, 0]); b.add(G.cyl(.15, .15, .2, 7), FUR, [0, -.34, 0]); b.add(G.sph(.21, 8, 5), CREAM, [0, -.5, .12], O3, [1, .72, 1.4]); });
    r.tail = k.at(r.g.children[1], -.34, .22, -.16); k.part(r.tail, (b) => k.tube(b, [[0, 0, .15], [-.4, -.06, .15], [-.8, 0, .15], [-1.06, .28, .145], [-1.12, .62, .14]], 6, (i) => (i === 2 ? STRIPE : FUR), 1), 0);
    const tip = k.at(r.tail, -1.12, .6, 0); k.part(tip, (b) => k.tube(b, [[0, 0, .14], [.02, .3, .14], [.12, .54, .13], [.3, .7, .11], [.44, .72, .03]], 6, (i) => (i === 0 ? STRIPE : i === 1 ? FUR : PALE), 1), 0);
    const E = { x: .4, y: .08, rx: .215, ry: .24, p: .76, white: "#f3cf55", peek: [.05, -.09] };
    k.face(2.04, 1.44, (c, m) => { c.fillStyle = FUR; c.fillRect(-2, -2, 4, 4); area(c, [[-.62, -.8], [-.6, -.36], [-.3, -.2, 0, .02], [.3, -.2, .6, -.36], [.62, -.8]], PALE); for (const [x, y, l] of [[0, .4, .26], [-.2, .42, .2], [.2, .42, .2]]) line(c, [[x, y + l], [x * .8, y]], .09, STRIPE); for (const s of [-1, 1]) for (const [y, e] of [[-.1, -.06], [-.28, -.3]]) line(c, [[s * .74, y], [s * 1.1, e]], .08, STRIPE);
      blush(c, .62, -.24, "#ef9f7a"); eyes(c, m, E); area(c, [[-.085, -.13], [.085, -.13], [0, -.23]], "#b03a48"); MOUTH.cat(c, m === "look" ? "face" : m, -.3, .25, INK); if (m === "look") oval(c, .1, -.4, .07, .06, "#e0707a"); }, ["face", "blink", "happy", "effort", "look"]);
    k.wear(r.head, G.skin([[.01, -.62, .01], [.48, -.61, .42], [.86, -.44, .7], [1, -.16, .8], [.96, .14, .78], [.8, .42, .64], [.5, .6, .4], [.01, .64, .01]], 12), 0, 0, 0, "#dcb8b4"); k.wear(r.head, G.skin([[.01, -.2, .01], [.24, -.17, .14], [.34, -.05, .2], [.3, .08, .18], [.01, .16, .01]], 10), 0, -.3, .7, "#ead0c4");
    const ears = [-1, 1].map((s) => { const e = k.at(r.head, s * .58, CY + .4, .02); e.rotation.z = -s * .3; k.part(e, (b) => { b.add(G.skin([[.4, -.14, .22], [.34, .1, .18], [.17, .4, .1], [.01, .66, .02]], 8), FUR, O3, O3, 1, { cut: -.2 }); b.tri([[-.2, .02, .22], [.2, .02, .22], [0, .44, .12]], "#f0ad98"); }); k.born.ears.push(e); return e; });
    k.part(r.head, (h) => { h.at(0, CY, 0); for (const s of [-1, 1]) for (const [y, d] of [[-.24, .08], [-.36, -.06]]) h.tri([[s * .5, y, .8], [s * .5, y - .045, .8], [s * 1.24, y + d, .62]], CREAM); });
    k.arms((b) => { b.add(G.cyl(.15, .19, .8, 7), "blue", [0, .38, 0]); b.add(G.cyl(.175, .175, .14, 7), "white", [0, .74, 0], O3, 1, FLAT); b.add(G.sph(.16, 7, 5), CREAM, [0, .9, 0], O3, 1, FLAT); });
    return (p) => { // the tip of the tail never rests; now and then the cat leans in and stares at the float
      const w = now(p.t, 7.5, 2.8, 2, .4) * p.calm, f = now(p.t, 2.6, .5, 0, .16); tip.rotation.z = Math.sin(p.t * 1.7) * .22 - f * .75 * (1 - p.ch) - p.ch * .2; r.tail.rotation.set(0, Math.sin(p.t * .9) * .08, Math.sin(p.t * 1.2) * .04 - p.ch * .55 - p.tug * .1 + p.ch * Math.sin(p.t * 24) * .05);
      if (w > .5 && p.mood === "face") p.mood = "look"; r.head.rotation.x += w * .14; r.head.rotation.y += w * .16; r.head.position.z = .04 + w * .1; ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = -s * (.3 - w * .16 + p.tug * .5) + now(p.t, 5.3, .3, i * 1.7, .1) * s * .3; e.rotation.x = w * .12; });
    };
  }

  // ====================================================================== the capybara: a bathrobe and a tangerine. Nothing worries it
  function capybara(k) {
    const { G, r } = k, FUR = "#bd8248", SNOUT = "#94592c", ROBE = "#7fb0a0";
    k.part(r.body, (b) => { k.bell(b, ROBE, 1.12); for (const s of [-1, 1]) b.tri([[s * .44, 1.02, .3], [s * .26, 1.02, .4], [-s * .1, .42, .64], [s * .44, 1.02, .3], [-s * .1, .42, .64], [-s * .02, .36, .66]], WHITE); b.add(G.skin([[.66, .3, .62], [.62, .44, .58]], 10), "#3f7f7a", O3, O3, 1, FLAT); b.add(G.skin([[.42, .88, .4], [.52, 1.04, .46]], 10), WHITE, O3, O3, 1, FLAT); k.lap(b, ROBE, .25); });
    k.legs((b) => { b.add(G.cyl(.24, .24, .22, 7), ROBE, [0, -.08, 0]); b.add(G.cyl(.16, .15, .26, 7), FUR, [0, -.3, 0]); b.add(G.sph(.21, 8, 5), SNOUT, [0, -.48, .12], O3, [1, .7, 1.4]); });
    const E = { x: .46, y: .24, rx: .16, ry: .175, p: 1, white: INK, look: [0, 0] };
    k.face(1.96, 1.44, (c, m) => { c.fillStyle = FUR; c.fillRect(-2, -2, 4, 4); area(c, [[-.62, -.06], [-.4, .1, 0, .12], [.4, .1, .62, -.06], [.7, -.9], [-.7, -.9]], SNOUT); blush(c, .78, -.06, "#d98a5a"); eyes(c, m === "happy" ? "calm" : m, E); for (const s of [-1, 1]) oval(c, s * .22, -.02, .09, .06, "#33140b", s * .5); line(c, [[0, -.1], [0, -.26]], .05, "#33140b"); if (m === "effort") line(c, [[-.28, -.28], [.28, -.28]], .06, "#33140b"); else line(c, [[-.36, -.2], [-.2, -.36, 0, -.26], [.2, -.36, .36, -.2]], .06, "#33140b"); });
    k.wear(r.head, G.skin([[.01, -.64, .01], [.62, -.62, .5], [.88, -.42, .72], [.94, -.06, .8], [.88, .3, .74], [.7, .54, .58], [.01, .6, .01]], 12), 0, 0, 0, "#d6b9b0"); k.wear(r.head, G.skin([[.01, -.5, .01], [.5, -.48, .34], [.68, -.28, .46], [.68, .06, .46], [.54, .26, .36], [.01, .32, .01]], 12), 0, -.08, .66, "#d6b9b0");
    const ears = [-1, 1].map((s) => { const e = k.at(r.head, s * .7, CY + .44, -.08); k.part(e, (b) => { b.add(G.sph(.2, 7, 5), FUR, [0, .06, 0], O3, [.9, 1.1, .5]); b.add(G.disc(.11, 7), "#6e3f1c", [0, .07, .11], O3, 1, FLAT); }); k.born.ears.push(e); return e; });
    const fruit = k.at(r.head, .02, CY + .82, .06); k.born.own.push(fruit); k.part(fruit, (b) => { b.base.setPosition(0, -.24, 0); b.add(G.sph(.3, 9, 6), "#ee8a1e", [0, .24, 0], O3, [1.08, .88, 1.08], { dark: "#c96612" }); b.add(G.cyl(.03, .04, .12, 5), "deep", [0, .54, 0], O3, 1, FLAT); b.tri([[0, .54, .02], [.34, .72, .02], [.3, .5, .1], [0, .54, .02], [.12, .74, -.02], [.34, .72, .02]], "#5c8a3a"); });
    k.arms((b) => { b.add(G.cyl(.23, .19, .7, 7), ROBE, [0, .33, 0]); b.add(G.cyl(.24, .24, .1, 7), WHITE, [0, .68, 0], O3, 1, FLAT); b.add(G.sph(.16, 7, 5), SNOUT, [0, .9, 0], O3, 1, FLAT); });
    return (p) => { // a slow look around with the fruit in balance. In a cheer only the fruit gets excited
      const sway = Math.sin(p.t * .9) * .06; r.head.rotation.y -= .16 * (1 - p.hi); r.head.rotation.z = sway + p.ch * Math.sin(p.t * 3.5) * .06; r.head.rotation.x = -.02 + p.tug * .06 - p.ch * .05; fruit.rotation.z = -sway * 2.6 + p.ch * p.t * 6 % TAU; r.body.position.y *= .25;
      const j = p.ch * Math.abs(Math.sin(p.t * 3.5)); fruit.position.y = CY + .82 + j * .46; if (p.ch < .02) fruit.rotation.z = -sway * 2.6; if (p.mood === "face" && now(p.t, 6, 1.5, 0, .1) > .5) p.mood = "blink"; ears.forEach((e, i) => (e.rotation.z = (i ? -1 : 1) * now(p.t, 4.7, .5, i * .3 + 1, .1) * Math.sin(p.t * 30) * .35));
      if (p.ch) p.hand = (v) => v.lerp(new T.Vector3(-.92, .98 + Math.sin(p.t * 3.5) * .05, .55), p.ch);
    };
  }

  // ====================================================================== the raccoon: a mask, a hoodie and a ringed tail. It eats your cookie
  function raccoon(k) {
    const { G, r } = k, FUR = "#8a8684", DARK = "#33313a", PALE = "#efe6d6";
    k.part(r.body, (b) => { k.bell(b, "crimson"); b.add(G.skin([[.665, 0, .605], [.675, .12, .615]], 10), "maroon", O3, O3, 1, FLAT); b.add(new T.TorusGeometry(.42, .15, 5, 12), "red", [0, .98, -.06], [Math.PI / 2 - .2, 0, 0], [1.1, 1, 1]); b.add(G.box(.62, .26, .1), "maroon", [0, .4, .52], [-.24, 0, 0], 1, FLAT); for (const s of [-1, 1]) b.bone([[s * .12, .9, .46], [s * .14, .62, .52]], .03, .035, CREAM, 4, FLAT); k.lap(b, "#3d4a63"); });
    k.legs((b) => { b.add(G.cyl(.18, .17, .32, 7), "#3d4a63", [0, -.16, 0]); b.add(G.cyl(.2, .19, .1, 7), "greyL", [0, -.32, 0], O3, 1, FLAT); b.add(G.sph(.21, 8, 5), DARK, [0, -.48, .13], O3, [1, .74, 1.45]); });
    r.tail = k.at(r.g.children[1], -.36, .3, -.12); k.part(r.tail, (b) => k.tube(b, [[0, 0, .2], [-.3, -.02, .32], [-.62, 0, .36], [-.92, .1, .38], [-1.2, .3, .37], [-1.4, .58, .34], [-1.5, .88, .27], [-1.52, 1.12, .06]], 8, (i) => (i % 2 ? DARK : "#a39d98"), .8, { cut: -.3 }), 0);
    const E = { x: .38, y: .06, rx: .185, ry: .21, white: CREAM, brow: DARK };
    k.face(2.06, 1.44, (c, m) => { c.fillStyle = FUR; c.fillRect(-2, -2, 4, 4); area(c, [[-1.1, -.3], [-.72, -.12], [-.5, .5, -.16, .38], [0, .2, .16, .38], [.5, .5, .72, -.12], [1.1, -.3], [1.1, -1], [-1.1, -1]], PALE); for (const s of [-1, 1]) area(c, [[s * .1, .06], [s * .3, .4, s * .62, .24], [s * .86, .06, s * .94, -.24], [s * .6, -.36, s * .3, -.22], [s * .12, -.14, s * .1, .06]], DARK); area(c, [[-.1, .8], [.1, .8], [.07, 0], [-.07, 0]], DARK);
      eyes(c, m, m === "happy" || m === "blink" || m === "chew" ? { ...E, ink: CREAM } : E); if (m === "chew") line(c, [[-.12, -.36], [.12, -.36]], .06, INK); else MOUTH.cat(c, m, -.36, .22, INK); }, ["face", "blink", "happy", "effort", "chew"]);
    k.wear(r.head, G.skin([[.01, -.62, .01], [.46, -.61, .42], [.84, -.44, .68], [1.02, -.16, .76], [.95, .14, .76], [.78, .42, .62], [.46, .6, .38], [.01, .64, .01]], 12), 0, 0, 0, "#c8c2cc"); k.wear(r.head, G.skin([[.01, -.22, .01], [.24, -.2, .16], [.33, -.06, .24], [.28, .1, .24], [.01, .18, .01]], 10), 0, -.24, .74, "#e2d8d0");
    k.part(r.head, (h) => { h.at(0, CY, 0); h.add(G.sph(.13, 8, 5), INK, [0, -.12, 1.0], O3, [1.1, .74, .7], FLAT);
      for (const s of [-1, 1]) h.tri([[s * .86, .1, .3], [s * 1.34, -.26, .1], [s * .84, -.24, .42], [s * .86, -.14, .36], [s * 1.2, -.52, .12], [s * .7, -.46, .44]], "#d8cdbd"); });
    k.born.ears.push(k.part(r.head, (h) => { h.at(0, CY, 0); for (const s of [-1, 1]) { h.add(G.skin([[.3, 0, .16], [.32, .2, .16], [.2, .42, .12], [.02, .5, .02]], 7), DARK, [s * .64, .42, -.02], [0, 0, -s * .34]); h.add(G.skin([[.19, 0, .03], [.2, .16, .03], [.02, .36, .01]], 7), PALE, [s * .65, .46, .13], [0, 0, -s * .34], 1, FLAT); } }));
    k.arms((b) => k.sleeve(b, "#8c1c26", "maroon", DARK));
    const food = [0, 1, 2].map((i) => { const c = k.at(r.body, 0, 0, 0); k.part(c, (b) => { const S = [[0, TAU], [.9, TAU - 1.8], [2, TAU - 3.6]][i]; b.add(new T.CylinderGeometry(.23, .23, .08, 9, 1, false, S[0], S[1]), "#cf9148", O3, [Math.PI / 2, 0, 0], 1, { cut: -.6 }); for (const [x, y] of [[-.1, -.08], [-.02, .1], [.1, -.1]].slice(0, 3 - i)) b.add(G.box(.07, .07, .11), "deep", [x, y, 0], O3, 1, FLAT); }); c.visible = false; return c; });
    const crumbs = [0, 1, 2].map((i) => { const c = k.at(r.body, 0, 0, 0); k.part(c, (b) => b.add(G.box(.07, .07, .07), "#cf9148", O3, O3, 1, FLAT)); return c; });
    return (p) => { // out of the pocket, three bites, and back to work as if nothing happened
      const u = (p.t + 3) % 10, on = u < 4.6 && p.calm > .5, out = on ? ease(clamp(u / .5, 0, 1)) * (1 - ease(clamp((u - 4.1) / .5, 0, 1))) : 0, bite = on ? clamp(Math.floor((u - 1.1) / .95) + 1, 0, 3) : 3, near = on ? .5 + .5 * Math.cos((u - 1.1) / .95 * TAU) : 0, x = -.2 - (1 - near) * .28, y = 1.2 - (1 - near) * .24, z = 1.0 + (1 - near) * .06, a = p.ch;
      if (out > 0) { p.hand = (v) => v.lerp(new T.Vector3(x - .1, y - .1, z), out); if (u > 1.1 && p.mood === "face") p.mood = Math.sin(p.t * 16) > 0 || near > .7 ? "chew" : "face"; r.head.rotation.x += out * (.08 + .05 * Math.sin(p.t * 16)); }
      food.forEach((c, i) => { c.visible = a > .5 ? i === 0 : on && out > .4 && i === bite; if (a > .5) c.position.set(-.98, 1.74 + Math.sin(p.t * 9) * .1, .36); else c.position.set(x, y + .06, z + .12); });
      crumbs.forEach((c, i) => { const v = (u - 1.15) % .95 - i * .06; c.visible = on && u > 1.15 && u < 4 && v > 0 && v < .5; c.position.set(-.16 + (i - 1) * (.08 + v * .3), 1.14 - v * v * 3.4, 1.12 + v * .3); });
      r.tail.rotation.z += Math.sin(p.t * 2.2) * .04 + p.ch * Math.sin(p.t * 14) * .1;
    };
  }

  // ====================================================================== the axolotl: six gills that wave, and the widest smile
  function axolotl(k) {
    const { G, r } = k, SKIN = "#f0a3a4", DEEP = "#d97a88", GILL = "#c23a5c";
    k.part(r.body, (b) => { k.bell(b, SKIN); b.add(G.skin([[.635, -.01, .575], [.68, .06, .62], [.62, .3, .58], [.52, .56, .5]], 10), "sky"); b.add(G.skin([[.53, .52, .51], [.515, .6, .495]], 10), "#35647f", O3, O3, 1, FLAT); b.add(G.box(.44, .34, .06), "sky", [0, .68, .46], [-.24, 0, 0], 1, FLAT); for (const s of [-1, 1]) { b.bone([[s * .2, .8, .44], [s * .27, 1.02, .28]], .06, .06, "sky", 4, FLAT); b.add(G.disc(.06, 6), "yellow", [s * .17, .79, .5], [-.2, 0, 0], 1, FLAT); } b.add(G.disc(.1, 5), "yellow", [0, .66, .5], [-.24, 0, .3], 1, FLAT); k.lap(b, "sky"); });
    k.legs((b) => { b.add(G.cyl(.22, .21, .18, 7), "#35647f", [0, -.1, 0], O3, 1, FLAT); b.add(G.cyl(.13, .12, .28, 7), SKIN, [0, -.28, 0]); b.add(G.sph(.18, 8, 5), SKIN, [0, -.46, .1], O3, [1, .7, 1.3]); for (const s of [-1, 0, 1]) b.add(G.sph(.075, 6, 4), DEEP, [s * .13, -.5, .32 - Math.abs(s) * .05], O3, 1, FLAT); });
    r.tail = k.at(r.g.children[1], -.36, .28, -.14); k.part(r.tail, (b) => { const P = [[0, 0, .24], [-.4, -.04, .23], [-.8, 0, .19], [-1.16, .18, .14], [-1.42, .46, .09], [-1.58, .8, .03]], f = []; for (let i = 0; i < 5; i++) { const a = P[i], c = P[i + 1], h = [.2, .34, .4, .36, .26, 0]; f.push([a[0], a[1], 0], [a[0] + h[i] * .25, a[1] + a[2] + h[i], 0], [c[0] + h[i + 1] * .25, c[1] + c[2] + h[i + 1], 0], [a[0], a[1], 0], [c[0] + h[i + 1] * .25, c[1] + c[2] + h[i + 1], 0], [c[0], c[1], 0]); } b.tri(f, DEEP); k.tube(b, P, 7, () => SKIN, .7); }, 0);
    const E = { x: .62, y: .08, rx: .18, ry: .2, p: .86 };
    k.face(2.4, 1.3, (c, m) => { c.fillStyle = SKIN; c.fillRect(-2, -2, 4, 4); area(c, [[-.9, -.8], [-.8, -.3], [0, -.42, .8, -.3], [.9, -.8]], "#fbd0c4"); blush(c, .74, -.2, "#e0707e"); for (const [x, y] of [[-.18, .4], [.12, .48], [.3, .36]]) oval(c, x, y, .05, .04, DEEP); eyes(c, m, E);
      if (m === "happy") { area(c, [[-.5, -.08], [0, -.2, .5, -.08], [.44, -.5, 0, -.5], [-.44, -.5, -.5, -.08]], "#591114"); oval(c, 0, -.4, .22, .07, "#e0707a"); } else line(c, [[-.5, -.04], [-.44, -.12], [0, m === "effort" ? -.2 : -.38, .44, -.12], [.5, -.04]], .06, INK); });
    k.wear(r.head, G.skin([[.01, -.58, .01], [.6, -.56, .48], [1, -.38, .72], [1.14, -.06, .8], [1.02, .24, .74], [.66, .46, .5], [.01, .54, .01]], 12), 0, 0, 0, "#e6c0c8");
    const gills = []; for (const s of [-1, 1]) [[.72, .34, .5, .92], [1.0, .12, 1.12, 1.0], [.98, -.2, 1.78, .84]].forEach(([x, y, a, L], i) => { const e = k.at(r.head, s * x, CY + y, -.1); e.base = -s * a; e.s = s; e.i = i; k.part(e, (b) => { const v = [], n = 3; for (let j = 0; j < n; j++) { const y0 = L * (.1 + j * .27), w = [.27, .25, .18][j]; for (const q of [-1, 1]) v.push([0, y0, 0], [q * w, y0 + L * .16, .02], [q * w * .95, y0 + L * .3, .02], [0, y0, 0], [q * w * .95, y0 + L * .3, .02], [0, y0 + L * .34, 0]); } b.tri(v, GILL); b.bone([[0, -.1, 0], [0, L * .6, 0], [0, L * 1.02, 0]], .12, .06, DEEP, 5, FLAT); }); gills.push(e); k.born.all.push(e); });
    k.arms((b) => { b.add(G.cyl(.12, .15, .84, 7), SKIN, [0, .4, 0]); b.add(G.sph(.15, 7, 5), SKIN, [0, .88, 0]); for (const s of [-1, 0, 1]) b.add(G.sph(.06, 5, 4), DEEP, [s * .1, 1.0, .02], O3, 1, FLAT); });
    return (p) => { // the gills wave one after another, and stand on end when something bites
      for (const e of gills) { const wave = Math.sin(p.t * 2.1 - e.i * .9 + (e.s > 0 ? .5 : 0)), quick = now(p.t, 6.5, 1.2, 0, .3) * p.calm * Math.sin(p.t * 13 - e.i * 1.2) * .16; e.rotation.set(-.1, 0, e.base * (1 - p.ch * .22 - p.tug * .15) + e.s * (wave * .12 + quick + p.ch * Math.sin(p.t * 16 + e.i) * .2)); e.scale.y = 1 + p.ch * .14; }
      r.body.rotation.z = p.ch * Math.sin(p.t * 7) * .09; r.tail.rotation.y += Math.sin(p.t * 1.6) * .1; r.tail.rotation.z += p.ch * Math.sin(p.t * 14) * .16;
    };
  }

  // ====================================================================== the penguin: a bow tie and a graduate's cap. It kicks its feet
  function penguin(k) {
    const { G, r } = k, COAT = "#2f3c60", FOOT = "#e88a1c", BELLY = "white";
    const front = (p, w) => p[2] > .1 && Math.abs(p[0]) < w;
    k.part(r.body, (b) => { b.add(G.skin([[.4, 0, .38], [.68, .06, .62], [.76, .3, .7], [.7, .62, .64], [.52, .92, .48], [.4, 1.1, .38]], 14), k.by(b, (p) => (front(p, .5) ? BELLY : COAT))); for (const s of [-1, 1]) { b.tri([[0, .92, .6], [s * .34, 1.1, .56], [s * .34, .76, .62]], "red"); b.tri([[0, .92, .605], [s * .34, .92, .6], [s * .34, .76, .625]], "crimson"); b.add(G.sph(.22, 7, 5), COAT, [s * .3, .12, .56], O3, [1, .7, 1]); } b.add(G.box(.13, .15, .08), "crimson", [0, .92, .62], O3, 1, FLAT); });
    k.legs((b) => { b.add(G.cyl(.1, .1, .22, 6), FOOT, [0, -.1, 0]); b.add(G.cyl(.4, .37, .1, 3), FOOT, [0, -.28, .16], [.7, Math.PI, 0], [1, 1, 1.1]); for (const s of [-1, 0, 1]) b.add(G.sph(.1, 6, 4), "#c96a10", [s * .24, -.42, .36], O3, 1, FLAT); });
    r.tail = k.at(r.g.children[1], -.6, .1, -.2); k.part(r.tail, (b) => b.tri([[.2, .26, .2], [-.4, .02, 0], [.2, -.06, .24], [.2, .26, -.2], [.2, -.06, -.24], [-.4, .02, 0], [.2, .26, .2], [.2, .26, -.2], [-.4, .02, 0]], COAT, { flat: false }), 0);
    const E = { x: .36, y: .06, rx: .17, ry: .2, p: .92, white: INK, brow: COAT };
    k.face(1.9, 1.44, (c, m) => { c.fillStyle = COAT; c.fillRect(-2, -2, 4, 4); area(c, [[0, .16], [.14, .44, .44, .42], [.78, .36, .72, -.1], [.68, -.46, .3, -.7], [-.3, -.7], [-.68, -.46, -.72, -.1], [-.78, .36, -.44, .42], [-.14, .44, 0, .16]], WHITE); blush(c, .5, -.24, "#f0a58a"); eyes(c, m, E); });
    k.wear(r.head, G.skin([[.01, -.66, .01], [.46, -.64, .44], [.76, -.44, .7], [.88, -.1, .8], [.84, .2, .77], [.66, .48, .6], [.36, .62, .34], [.01, .66, .01]], 12), 0, 0, 0, "#e6d8c4");
    const beak = k.at(r.head, 0, CY - .13, .76), low = k.at(r.head, 0, CY - .17, .74); k.part(beak, (b) => b.add(G.cone(.2, .44, 6), FOOT, [0, .02, .18], [Math.PI / 2, 0, 0], [1.1, 1, .62])); k.part(low, (b) => b.add(G.cone(.15, .3, 6), "#c96a10", [0, -.02, .12], [Math.PI / 2, 0, 0], [1.1, 1, .5]));
    const cap = k.at(r.head, 0, CY + .42, -.02); k.born.own.push(cap); cap.rotation.order = "YXZ"; k.part(cap, (b) => { b.add(G.skin([[.68, -.06, .62], [.66, .24, .6]], 10), "#23262f", O3, O3, 1, { dark: "#15171e" }); b.add(G.box(1.5, .08, 1.5), "#343844", [0, .28, 0], [0, Math.PI / 4, 0], 1, { dark: "#1b1e27" }); b.add(G.cyl(.07, .07, .06, 6), "yellow", [0, .35, 0], O3, 1, FLAT); b.tri([[0, .335, -.03], [0, .335, .04], [.94, .335, .06], [0, .335, .04], [.94, .335, .06], [.92, .335, .14]], "yellow"); });
    const tassel = k.at(cap, .95, .32, .1); k.part(tassel, (b) => { b.bone([[0, 0, 0], [0, -.3, 0]], .03, .03, "yellow", 4, FLAT); b.add(G.cyl(.05, .1, .26, 6), "yellow", [0, -.4, 0]); b.add(G.cyl(.07, .07, .06, 6), "amber", [0, -.29, 0], O3, 1, FLAT); });
    k.arms((b) => b.add(G.skin([[.08, -.06, .08], [.2, .12, .11], [.21, .5, .1], [.15, .84, .08], [.02, 1.04, .02]], 7), COAT), .5, .84, .06);
    return (p) => { // both feet kick in turn. A cheer throws the cap
      const w = now(p.t, 6, 3.2, 0, .5) * (1 - p.ch); r.legs.forEach((l, i) => (l.rotation.x = -.15 - Math.max(0, Math.sin(p.t * (5.4) + i * Math.PI)) * .85 * w - p.ch * (.3 + .5 * Math.abs(Math.sin(p.t * 7 + i * 1.57)))));
      const j = p.ch * Math.max(0, Math.sin(p.t * 3.5)); cap.position.y = CY + .42 + j * .5; cap.rotation.set(.36, -YAW + p.ch * j * 1.2, -.1 + j * .35); tassel.rotation.z = Math.sin(p.t * 2.3) * .16 + p.ch * Math.sin(p.t * 11) * .5 - r.head.rotation.z; const q = p.ch * (Math.sin(p.t * 14) > -.2 ? 1 : .3); beak.rotation.x = -q * .3; low.rotation.x = q * .5;
      r.body.rotation.z = Math.sin(p.t * 5.4) * .02 * w + p.ch * Math.sin(p.t * 7) * .06; if (p.ch) p.hand = (v) => v.lerp(new T.Vector3(-1.24, .95 + Math.sin(p.t * 20) * .45, .25), p.ch);
    };
  }
})();
