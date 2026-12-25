/* Things that carry post between lagoons: the mailbox on the dock, paper boats, presents and the crew's chest.
   Each maker takes the pieces of a world (world.js) and gives back a group. Shapes are built once per world and reused. */
(function () {
  const DF = window.DF, T = window.THREE, TAU = Math.PI * 2, O3 = [0, 0, 0], FLAT = { flat: true }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PAPER = "#fdf1da", FOLD = "#dcc39a", INSIDE = "#c9a878", LIT = { lit: .6, pop: .2 };
  const WRAP = [["#d13b2e", "#ffe08a"], ["#3f7fa6", "#ffeed5"], ["#5f8a3a", "#f0b0a0"], ["#8a5aa0", "#ffe08a"], ["#e6980f", "#d13b2e"]];

  /* A mailbox on a small float, moored next to the dock. pose(t, n, calm): n is how many things wait inside */
  DF.makeMailbox = function (w) {
    const { G, Build, add, M } = w, g = new T.Group(), box = new T.Group(), door = new T.Group(), flag = new T.Group(); g.add(box); box.rotation.y = -.5; box.position.y = .06; box.scale.setScalar(1.12);
    { const b = new Build(-.5); b.add(G.cyl(.12, .15, 1.3, 6), "bark", [0, -.62, 0]); b.add(G.box(.5, .1, .34), "bark", [0, .02, 0]); b.add(G.cyl(.62, .7, .26, 10), "cream", [0, -1.24, 0]); b.add(G.cyl(.72, .6, .3, 10), "red", [0, -1.5, 0]); b.add(G.cyl(.6, .4, .3, 10), "cream", [0, -1.8, 0]); w.put(g, b, { lit: .6, pop: .15, wet: .2 }); }
    { const b = new Build(-.5); b.add(G.box(.86, .4, 1.1), "crimson", [0, .26, 0]); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI, c = (i + 1) / 7 * Math.PI, p = (q, z) => [Math.cos(q) * .43, .46 + Math.sin(q) * .36, z]; b.tri([p(a, .55), p(a, -.55), p(c, -.55), p(a, .55), p(c, -.55), p(c, .55)], i < 2 ? "maroon" : i < 5 ? "crimson" : "#d6533f"); }
      b.add(G.box(.7, .1, .5), "bark", [0, .02, 0]); b.add(G.box(.92, .07, 1.14), "maroon", [0, .1, 0]);
      b.tri([[-.36, .14, .556], [.36, .14, .556], [.36, .46, .556], [-.36, .14, .556], [.36, .46, .556], [-.36, .46, .556]], "deep"); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, c = (i + 1) / 6 * Math.PI; b.tri([[0, .46, .556], [Math.cos(a) * .36, .46 + Math.sin(a) * .3, .556], [Math.cos(c) * .36, .46 + Math.sin(c) * .3, .556]], "deep"); }
      w.put(box, b, LIT); }
    { const b = new Build(-.5); b.tri([[-.41, 0, 0], [.41, 0, 0], [.41, .34, 0], [-.41, 0, 0], [.41, .34, 0], [-.41, .34, 0]], "#d6533f"); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, c = (i + 1) / 6 * Math.PI; b.tri([[0, .34, 0], [Math.cos(a) * .41, .34 + Math.sin(a) * .34, 0], [Math.cos(c) * .41, .34 + Math.sin(c) * .34, 0]], "#d6533f"); } b.add(G.box(.2, .08, .08), "yellow", [0, .5, .04], O3, 1, FLAT); w.put(door, b, LIT); door.position.set(0, .12, .57); box.add(door); }
    { const b = new Build(-.5); b.add(G.box(.06, .52, .06), "yellow", [0, .26, 0], O3, 1, FLAT); b.add(G.box(.06, .24, .34), "yellow", [0, .44, .16], O3, 1, FLAT); w.put(flag, b, LIT); flag.position.set(.47, .34, -.1); box.add(flag); }
    const letters = [["#fff6e2", -.13, .1, .1], ["#f6cf8e", .1, .16, -.12], ["#fbe7c4", 0, .3, .04]].map(([c, x, y, a]) => { const b = new Build(-.5); b.add(G.box(.44, .32, .03), c, O3, O3, 1, FLAT); b.add(G.box(.1, .1, .035), "red", [.13, .08, 0], O3, 1, FLAT); b.add(G.box(.2, .03, .035), "#b98c52", [-.07, -.06, 0], O3, 1, FLAT); const m = w.put(box, b, LIT); m.position.set(x, .2 + y, .74 - y * .25); m.rotation.set(-.25, 0, a); return m; });
    const glow = [[1.5, .14], [.8, .2]].map(([r, o], i) => { const m = add(g, new T.CircleGeometry(r, 20), M("#f6b65a", { glow: 1, nofog: 1, opacity: o }), 0, .5, .75 + i * .02); m.renderOrder = 4; return m; });
    let n0 = 0, open = 0, up = 0; g.pose = (t, n, calm, dt = .03) => {
      const k = Math.min(1, dt * 7); open += ((n ? 1 : 0) - open) * k; up += ((n ? 1 : 0) - up) * k; if (calm) open = up = n ? 1 : 0; n0 = n; door.rotation.x = open * 1.75; flag.rotation.x = (1 - up) * -1.5; const hop = n && !calm ? Math.max(0, Math.sin(t * 2.1)) ** 16 : 0; box.rotation.z = hop * Math.sin(t * 30) * .09; box.position.y = .06 + hop * .05;
      letters.forEach((m, i) => { m.visible = i < Math.min(3, n0) && open > .4; }); const L = w.U.uLamp.value.w; glow.forEach((m, i) => { m.visible = n > 0 && L > .05; m.scale.setScalar(1 + Math.sin(t * 2.4 + i) * .06); });
    };
    return g;
  };

  /* An origami boat, folded from an index card. The keel sits at y 0 and it points right */
  function boat(b, s = 1, sail = 1) {
    const p = (x, y, z) => [x * s, y * s, z * s], bow = p(2.1, 1.05, 0), stern = p(-2.1, 1.05, 0), a = p(-1.15, 0, 0), c = p(1.15, 0, 0), front = p(0, .62, .85), back = p(0, .62, -.85);
    b.tri([stern, back, a, a, back, c, c, back, bow], INSIDE); if (sail) { b.tri([p(-.95, .45, -.1), p(0, .45, -.1), p(0, 2.05, -.1)], PAPER); b.tri([p(0, .45, -.1), p(.95, .45, -.1), p(0, 2.05, -.1)], FOLD); }
    b.tri([stern, a, front], "#efdcb8"); b.tri([a, c, front], PAPER); b.tri([c, bow, front], FOLD);
    const on = (u, v) => p(-1.02 + u * 2.04 * (1 - v * .0), .1 + v * .5, .15 + v * .62 + .02), stripe = (v, h, col, q) => b.tri([on(q, v), on(1 - q, v), on(1 - q, v + h), on(q, v), on(1 - q, v + h), on(q, v + h)], col); stripe(.52, .1, "red", .32); stripe(.3, .07, "sky", .18); stripe(.12, .07, "sky", .1); return b;
  }
  /* A wrapped box. The bow is on top; look picks the paper */
  function parcel(b, look, s = 1, lid = 1) {
    const [col, rib] = WRAP[look % WRAP.length], G = parcel.G, B = (x, y, z, w, h, d, c) => b.add(G.box(w * s, h * s, d * s), c, [x * s, y * s, z * s]);
    B(0, .4, 0, 1.1, .8, .9, col); B(0, .4, 0, .22, .81, .92, rib); if (lid) top(b, look, s); return b;
  }
  function top(b, look, s = 1, y0 = 0) { const [col, rib] = WRAP[look % WRAP.length], G = parcel.G, y = .86 - y0; b.add(G.box(1.22 * s, .2 * s, 1.02 * s), col, [0, y * s, 0]); b.add(G.box(.23 * s, .21 * s, 1.04 * s), rib, [0, y * s, 0]); for (const q of [-1, 1]) b.tri([[0, (y + .1) * s, .1 * s], [q * .44 * s, (y + .52) * s, .12 * s], [q * .5 * s, (y + .14) * s, .12 * s]], rib); b.add(G.box(.18 * s, .18 * s, .18 * s), rib, [0, (y + .16) * s, .1 * s], O3, 1, FLAT); return b; }
  DF.WRAP = WRAP; DF.wrapOf = (id) => [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % WRAP.length;

  /* A present in its own small boat, for the lagoon. show(look) picks the paper */
  DF.makeGiftBoat = function (w) {
    parcel.G = w.G; const g = new T.Group(), kinds = []; { const b = new w.Build(0); boat(b, .46, 0); w.put(g, b, { lit: .6, pop: .2, wet: .2 }); }
    g.show = (i) => { kinds.forEach((m) => (m.visible = false)); if (!kinds[i]) { const b = new w.Build(0); parcel(b, i, .62); kinds[i] = w.put(g, b, LIT); kinds[i].position.set(0, .2, 0); kinds[i].rotation.y = -.3; } kinds[i].visible = true; }; return g;
  };

  /* The crew's chest: larger than the one on the sand, with a gold star. lid(k) opens it */
  function prize(w) {
    const { G, Build, put } = w, g = new T.Group(), lid = new T.Group(); { const b = new Build(0); b.add(G.box(2.2, 1, 1.4), "#8a4f22", [0, .5, 0]); for (const y of [.32, .66]) b.add(G.box(2.21, .05, 1.41), "bark", [0, y, 0]); for (const x of [-.92, .92, 0]) b.add(G.box(.24, 1.04, 1.46), "ochre", [x, .51, 0]); b.add(G.box(2.28, .14, 1.48), "ochre", [0, .98, 0]); b.add(G.box(1.9, .1, 1.1), "deep", [0, 1.02, 0], O3, 1, FLAT);
      for (const [x, y, z, r] of [[-.6, .16, .74, .13], [-.42, .1, .76, .09], [.66, .82, .74, .1]]) b.add(G.cone(r, r * 1.2, 6), "#cfe0cc", [x, y, z], [Math.PI / 2, 0, 0]); put(g, b, LIT); }
    { const b = new Build(0); b.add(new T.CylinderGeometry(.7, .7, 2.2, 10, 1, false, 0, Math.PI), "#8a4f22", [0, 0, .7], [0, 0, Math.PI / 2], [.8, 1, 1]); for (const x of [-.92, .92, 0]) b.add(new T.CylinderGeometry(.74, .74, .24, 10, 1, false, 0, Math.PI), "ochre", [x, 0, .7], [0, 0, Math.PI / 2], [.8, 1, 1]);
      const star = []; for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + Math.PI / 2, P = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r + .02, z]; star.push([0, .02, 1.56], P(q - TAU / 10, .15, 1.5), P(q, .33, 1.5), [0, .02, 1.56], P(q, .33, 1.5), P(q + TAU / 10, .15, 1.5)); } b.add(G.cyl(.36, .36, .08, 12), "#8a4f22", [0, .02, 1.45], [Math.PI / 2, 0, 0]); b.tri(star, "yellow"); put(lid, b, LIT); }
    lid.position.set(0, 1.02, -.7); g.add(lid); g.lid = (k) => (lid.rotation.x = -k * 1.5); return g;
  }

  // ---- pictures with the one shared portrait camera. TONE and the light are put back after each one, as fish cards use them too
  function shoot(w, g, W, H, vh, t, o = {}) {
    const U = w.U, c = w.cam; if (w.R.domElement.width !== W || w.R.domElement.height !== H) w.resize(W, H); w.scene.background = null; c.fov = 2 * Math.atan(vh / 28) * 180 / Math.PI; c.aspect = W / H; c.position.set(o.x || 0, (o.y || 0) + (o.above || 0), 14); c.lookAt(o.x || 0, o.y || 0, 0); c.updateProjectionMatrix();
    const n = o.night || 0; U.airMul.value.set(1 - .42 * n, 1 - .3 * n, 1 - .08 * n); U.airLo.value.set(.05, .11, .17); U.airHi.value.set(.32, .55, .6); U.airK.value = o.shade || 0; w.motes.clear(); w.draw(t); U.airMul.value.setScalar(1); U.airK.value = 0;
  }
  const live = (g, draw) => { const P = DF.portrait(); P.swap(g); return { cv: P.cv, get on() { return !!g.parent; }, draw: (...a) => { if (g.parent) draw(P.w, ...a); } }; };
  /* A boat on the sea with somebody in it, or a present. draw(t, night, cheer) */
  DF.boatLive = function (W, H, who, vh = 4.6) {
    const w = DF.portrait().w, g = new T.Group(), hull = new T.Group(); parcel.G = w.G; const b = new w.Build(0); boat(b, 1.15); w.put(hull, b, { pop: .4 }); g.add(hull); let r = null;
    if (who.char) { r = DF.makeChar(who.char, w, who.rod, who.hat || ""); r.g.position.set(-.2, .36, -.55); r.g.scale.setScalar(.92); hull.add(r.g); r.legs.forEach((l) => (l.visible = false)); if (r.tail) r.tail.visible = false; } else { const q = new w.Build(0); parcel(q, who.look, 1.25); const m = w.put(hull, q, LIT); m.position.set(0, .5, .1); m.rotation.y = -.25; }
    g.free = () => { if (r) r.free(); g.traverse((m) => m.geometry && m.geometry.dispose()); };
    return live(g, (w, t, night = 0, cheer = 0) => { hull.rotation.z = Math.sin(t * 1.7) * .07; hull.position.y = Math.sin(t * 1.7 + 1) * .07; hull.rotation.y = .12; if (r) { r.g.rotation.y = .52; r.pose({ cheer, hi: 0 }, t); } shoot(w, g, W, H, vh, t, { y: vh / 2 - .55, night }); });
  };
  /* A present to open. draw(t, shake, open): the lid flies off as open goes from 0 to 1 */
  DF.presentLive = function (W, H, look) {
    const w = DF.portrait().w, g = new T.Group(), body = new T.Group(), lid = new T.Group(); parcel.G = w.G; g.add(body); body.add(lid); { const b = new w.Build(0); parcel(b, look, 1.5, 0); b.add(w.G.box(1.5, .02, 1.2), "deep", [0, 1.21, 0], O3, 1, FLAT); w.put(body, b, LIT); const c = new w.Build(0); top(c, look, 1.5, .8); w.put(lid, c, LIT); } g.free = () => g.traverse((m) => m.geometry && m.geometry.dispose());
    return live(g, (w, t, shake = 0, open = 0) => { body.rotation.set(0, -.42 + Math.sin(t * .9) * .12, Math.sin(t * 38) * .07 * shake); body.scale.set(1 + shake * .03, 1 - shake * .04 + Math.sin(t * 2.2) * .012, 1); lid.position.set(open * 1.1, 1.2 + open * 2.6 - open * open * .5, 0); lid.rotation.z = -open * 1.6; lid.visible = open < 1; shoot(w, g, W, H, 3.7, t, { y: 1.05, above: 2.4 }); });
  };
  /* The crew's chest. draw(t, shake, open) */
  DF.prizeLive = function (W, H) {
    const w = DF.portrait().w, g = new T.Group(), q = prize(w); g.add(q); g.free = () => g.traverse((m) => m.geometry && m.geometry.dispose());
    return live(g, (w, t, shake = 0, open = 0) => { q.rotation.set(0, -.32 + Math.sin(t * .8) * .08, Math.sin(t * 36) * .045 * shake); q.position.y = Math.abs(Math.sin(t * 18)) * .08 * shake; q.lid(open); shoot(w, g, W, H, 4.4, t, { y: 1.15, above: 2.6 }); });
  };
  /* One still picture, copied out while whoever is in front of the camera waits */
  DF.postSprite = function (what, W, H, o = {}) {
    const w = DF.portrait().w, was = w.scene.children.filter((m) => m.visible), out = document.createElement("canvas"); out.width = W; out.height = H; was.forEach((m) => (m.visible = false)); let g;
    if (what === "prize") { g = prize(w); g.rotation.y = -.32; } else { parcel.G = w.G; g = new T.Group(); const b = new w.Build(0); parcel(b, o.look || 0, 1.5); w.put(g, b, LIT); g.rotation.y = -.42; }
    w.scene.add(g); shoot(w, g, W, H, what === "prize" ? 2.7 : 2.9, 1, { y: what === "prize" ? .85 : .95, above: 2.4, shade: o.shade || 0 }); out.getContext("2d").drawImage(w.R.domElement, 0, 0); w.scene.remove(g); g.traverse((m) => m.geometry && m.geometry.dispose()); was.forEach((m) => (m.visible = true)); return out;
  };
})();
