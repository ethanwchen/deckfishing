/* The small scene beside your cards. It stays calm on purpose: a shadow drifts closer with every answer,
   a catch hops into the cooler, and nothing here ever needs a click. */
(function () {
  const DF = window.DF, $ = (s) => document.querySelector(s), cv = $("canvas"), bossEl = $("#boss"), luckyEl = $("#lucky"), countEl = $("#count"), still = matchMedia("(prefers-reduced-motion: reduce)").matches, cmd = (s) => window.pycmd && window.pycmd("deckfish-review:" + s);
  const lerp = (a, b, k) => a + (b - a) * k, FLY = 1.15, FLYX = 1.5, SHOW = 3.1, GAP = .45, STAR = ["", "", "#7fb2d8", "#c58be0", "#ffd76a"];
  DF.autoplay = true;
  let CAT = null, S = null, w = null, last = 0, active = 0, shown = 0, cheerT = 0, tugT = 0, frames = 0, wide = 0; const pose = { tug: 0, cheer: 0, lid: 0 }, jumps = [], drops = [];
  /* Without 3D there is no scene, but messages still have to work. */
  try { w = new DF.World(cv, "review"); cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); w = null; document.body.classList.add("flat"); }); } catch (e) { w = null; document.body.classList.add("flat"); }
  const spOf = (id) => CAT.fish.find((f) => f.id === id);

  // ---- things in the water
  let shade = null, shadeId = ""; 
  function shadow(id) { if (id === shadeId) return shade; if (shade) { w.swimG.remove(shade); shade.material.dispose(); } shadeId = id; shade = w.fishMesh(spOf(id), {}, 48, { glow: 1, nofog: 1, flat: "#10131c" }); w.swimG.add(shade); return shade; }
  const spare = [], dropGeo = w && new w.T.PlaneGeometry(1, 1);
  function drop(x, y, z, vx, vy, s, col, g = 9) { let m = spare.pop(); if (!m) { if (drops.length > 40) return; m = new w.T.Mesh(dropGeo, w.mat("cream", { glow: 1, nofog: 1 })); m.renderOrder = 6; w.fx.add(m); } m.material.uniforms.uColor.value.copy(w.vec(col)); m.visible = true; m.position.set(x, y, z); m.scale.setScalar(s); drops.push({ m, vx, vy, g, a: g ? 1.2 : .7 }); }
  function splash(x, z, n, k = 1, tint) { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 1.9; drop(x + a * .2, .05, z, Math.sin(a) * 2.1 * k, (2.4 + (i * 7 % 5) * .35) * Math.cos(a * .8) * k, i % 3 ? .11 : .17, tint && i % 2 ? tint : "cream"); } }

  /* The lucky catch. A curtain of pixels hangs between the scene and one fish: the world goes quiet, gold breaks out
     of the water, and the fish hangs there for a moment before it hops into the cooler. It covers the picture and never the cards. */
  let veil = null;
  function curtain() {
    if (veil) return veil; const T = w.T, u = { uC: { value: new T.Vector2() }, uZ: { value: 2.4 }, uH: { value: 1 }, uT: { value: 0 }, uHush: { value: 0 }, uR: { value: 0 }, uG: { value: 0 }, uGone: { value: 0 } }; [["uInk", "#140d2b"], ["uA", "#2b1750"], ["uB", "#43247a"], ["uGold", "#f4a92e"], ["uSun", "#ffd257"], ["uCream", "#fff0b8"]].forEach(([k, c]) => (u[k] = { value: w.vec(c).clone() }));
    veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: "uniform float uZ; void main() { vec4 c = projectionMatrix * viewMatrix * vec4(0., 0., uZ, 1.); gl_Position = vec4(position.xy * c.w, c.z, c.w); }",
      fragmentShader: `uniform vec2 uC; uniform float uH, uT, uHush, uR, uG, uGone; uniform vec3 uInk, uA, uB, uGold, uSun, uCream;
        float b2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        void main() {
          vec2 q = gl_FragCoord.xy, p = floor(q - uC) + .5; float d = b2(q * .5) * .25 + b2(q) + .03, r = length(p) / uH, e = r + (d - .5) * .07, ray = step(.5, fract(atan(p.y, p.x) / 6.28318 * 9. + uT)); vec3 c;
          if (d <= uGone) discard;
          if (e < uR) { c = mix(uA, uB, ray); if (e < uG) c = mix(uGold, uSun, ray); if (e < uG * .66) c = uSun; if (e < uG * .5) c = uCream; if (e > uR - .09) c = uCream; else if (e > uR - .2) c = uSun; }
          else { if (d > uHush * smoothstep(.1, .55, r)) discard; c = uInk; }
          gl_FragColor = vec4(c, 1.);
        }` })); veil.frustumCulled = false; veil.renderOrder = 8; w.scene.add(veil); return veil;
  }
  const out3 = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3), ramp = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a))), one = (n) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  function lucky(j, t, bx, by) {
    const u = t - j.t, mini = S.mini, g = curtain().material.uniforms, [W, H] = w.size, c = DF.MUT[j.x] || { c: "#ffd257", l: "#fff0b8" }, V = w.T.Vector3, Z = 4.4; if (!j.m) { j.m = w.fishMesh(spOf(j.sp), { x: j.x }, 72, { nofog: 1, glow: 1, pop: 1 }); j.m.renderOrder = 9; j.m.visible = false; w.fx.add(j.m); j.n = 0; DF.sfx.luckySmall(); }
    const up = still ? 1 : out3((u - .6) / .42), leave = still ? 0 : ramp(2.3, SHOW, u), away = still ? ramp(2.75, SHOW, u) : ramp(2.3, 2.62, u), from = mini ? [.5, .92] : w.project(new V(bx, by, -.7)), mid = mini ? [.5, .5] : [.5, .385], fx = lerp(from[0], mid[0], up), fy = lerp(from[1], mid[1], up);
    veil.visible = away < 1; g.uC.value.set(Math.round(fx * W), Math.round((1 - fy) * H)); g.uH.value = Math.min(H, W); g.uT.value = still ? .1 : u * .16; g.uHush.value = ramp(0, .45, u) * .96; g.uR.value = still ? (u > .3 ? 9 : 0) : u < .6 ? 0 : (u - .6) * (u - .6) * 14 + (u - .6) * 2.6; g.uG.value = still ? .56 : u < .6 ? 0 : .56 + Math.max(0, .95 - u) * 1.4 + Math.sin(u * 5) * .012; g.uGone.value = away;
    // the fish: up from the bobber, two turns, a long look, then over the dock and in
    const b = DF.fishBox(spOf(j.sp), { x: j.x }), lo = w.at(0, 1, Z, new V()), hi = w.at(1, 0, Z, new V()), vw = hi.x - lo.x, vh = hi.y - lo.y, big = Math.min(vw * (mini ? .74 : .56) / b.w, vh * (mini ? .66 : .57) / b.h), P = w.at(fx, fy, Z, new V()), m = j.m; m.visible = u > (still ? .3 : .6);
    let s = big * (still ? 1 : lerp(.25, 1, up) * (1 + Math.sin(ramp(.6, 1.15, u) * Math.PI) * .14)), ry = Math.PI + (still ? 0 : (1 - out3((u - .6) / .75)) * -9.4 + Math.sin((u - 1.3) * 2.1) * .42 * ramp(1.25, 1.5, u) * (1 - leave)), rz = 0;
    if (leave > 0 && !mini) { const e = leave * leave * (3 - 2 * leave), cx = -w.halfW + 1.15; P.set(lerp(P.x, cx, e), lerp(P.y, 1.35, e) + Math.sin(leave * Math.PI) * .7, lerp(Z, -.9, Math.min(1, e * 1.25))); s = lerp(s, .95, e) * (leave > .93 ? Math.max(0, (1 - leave) / .07) : 1); rz = lerp(0, -.9, e); } else if (leave > 0) { P.y -= leave * leave * vh * .9 - Math.sin(leave * Math.PI) * vh * .12; rz = -leave * .5; }
    if (still && away) m.visible = away < .5; m.rotation.set(0, ry, rz); m.position.set(P.x - b.x * s * Math.cos(ry), P.y - b.y * s, P.z); m.scale.setScalar(Math.max(.01, s)); m.material.uniforms.uPhase.value = still ? 1 : t * (leave > 0 ? 15 : 7); m.material.uniforms.uAmp.value = leave > 0 ? 1.3 : 1; if (j.x) w.mutant(m, t, Math.max(.01, s), { seed: .37, calm: still, big: 1 });
    // specks: gold gathers under the bobber, bursts, drifts, and trails the fish home
    const B = w.at(from[0], from[1], Z, new V()), px = vh / H, go = (p, a, v, l, col, z, sh = 0, gr = 0, c2) => w.motes.spawn(p, Math.cos(a) * v, Math.sin(a) * v, l, col, z, sh, gr, c2);
    if (!still) {
      if (u < .6) for (; j.n < u * 26; j.n++) { const a = one(j.n) * 6.28, r = (18 + one(j.n + .3) * 22) * px; go({ x: B.x + Math.cos(a) * r, y: B.y + Math.sin(a) * r, z: Z }, a + Math.PI, r / .34, .34, j.n % 3 ? "#ffd257" : "#fff0b8", 2 + j.n % 2); }
      else if (!j.burst) { j.burst = 1; j.n = 0; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + one(i) * .2, v = (75 + one(i + 9) * 90) * px; go({ x: B.x, y: B.y, z: Z + .4 }, a * .5 + .1, v, .55 + one(i + 4) * .5, ["#fff0b8", "#ffd257", c.c, c.l][i % 4], i % 5 ? 3 : 7, i % 5 ? 0 : 1, 110 * px, "#f4a92e"); } }
      else if (leave <= 0) for (; j.n < (u - .6) * 13; j.n++) { const a = one(j.n) * 6.28, x = lerp(lo.x, hi.x, one(j.n + .5)), y = lerp(lo.y, hi.y, one(j.n + .7)); go({ x, y, z: Z - .9 }, 1.57, 9 * px, .8, j.n % 3 ? "#ffd257" : c.l || "#fff0b8", j.n % 2 ? 5 : 7, 1, 0, "#f4a92e"); }
      else for (; leave < .95 && j.n < 999 && (j.late || 0) < leave * 26; j.late = (j.late || 0) + 1) go({ x: P.x + (one(j.late) - .5) * .5, y: P.y + (one(j.late + .4) - .5) * .5, z: P.z - .1 }, -1.57, .3, .7, j.late % 2 ? "#ffd257" : c.c, j.late % 3 ? 3 : 5, j.late % 3 ? 0 : 1, 0, "#f4a92e");
    }
    const tag = u > (still ? .3 : .95) && u < (still ? 2.75 : 2.5) ? 1 : 0; if (tag !== j.tag) { j.tag = tag; luckyEl.classList.toggle("on", !!tag); luckyEl.textContent = tag ? "Lucky catch!" : ""; } document.body.classList.toggle("hush", u > .2 && away < .6); document.body.classList.toggle("gold", mini && u > .7 && u < 2.75);
    if (u >= SHOW) { if (!mini && !still) for (let i = 0; i < 16; i++) go({ x: -w.halfW + 1.15, y: 1.35, z: -.3 }, .3 + i / 15 * 2.5, 1.6 + one(i) * 1.6, .7, i % 3 ? "#ffd257" : "#fff0b8", i % 4 ? 3 : 5, i % 4 ? 0 : 1, 4, "#f4a92e"); w.fx.remove(m); m.material.dispose(); veil.visible = false; document.body.classList.remove("gold", "hush"); j.done = 1; }
  }

  // ---- size: whole device pixels per scene pixel
  function size() {
    active = performance.now(); if (!w || !innerWidth || !innerHeight) return; const dpr = devicePixelRatio || 1, mini = document.body.classList.contains("mini"), k = Math.max(1, Math.round((mini ? 1 : 1.5) * dpr)), a = Math.ceil(innerWidth * dpr / k), b = Math.ceil(innerHeight * dpr / k);
    cv.style.width = a * k / dpr + "px"; cv.style.height = b * k / dpr + "px"; view(mini); w.resize(a, b, mini ? { dockX: -4.05 } : {}); last = 0; place();
  }
  /* the small circle is a close-up of whoever fishes; the box steps back when something big is on the line */
  function view(mini) { mini ? w.frame(3.95, .15) : w.frame(lerp(4, 4.2, wide), lerp(-1.9, -3.4, wide)); }
  function place() { if (!w || !S) return; const n = S.count | 0, mini = S.mini; countEl.style.display = n && w ? "block" : "none"; if (!n) return; countEl.textContent = n; const [cw, ch] = [parseFloat(cv.style.width), parseFloat(cv.style.height)]; if (mini) { countEl.style.left = innerWidth / 2 + "px"; countEl.style.top = innerHeight - 13 + "px"; return; } const p = w.project(new w.T.Vector3(-w.halfW + 1.62, 1.66, -.6)); countEl.style.left = Math.round(p[0] * cw) + "px"; countEl.style.top = Math.round(p[1] * ch) + "px"; }
  addEventListener("resize", size);

  // ---- messages from Anki
  function set(s) {
    const near = s.line ? s.line.p / s.line.need : 0; if (!S) shown = near; const was = S && !!S.mini; S = s; DF.soundOn = !!s.sound; document.body.classList.toggle("mini", !!s.mini); if (w) { w.setLoc(s.loc); w.setChar(s.char || "otter"); w.setRod(s.rod || 0); } if (was !== !!s.mini) size();
    bossEl.style.display = s.boss ? "flex" : "none"; if (s.boss && CAT) { bossEl.querySelector("span").textContent = `${spOf(s.boss.sp).name} is ${spOf(s.boss.sp).name.length > 15 ? "here" : "on the line"}`; bossEl.querySelector("b").style.width = Math.min(100, 100 * s.boss.p / s.boss.need) + "%"; } place();
  }
  function queue(t, j) { const p = jumps[jumps.length - 1]; j.t = Math.max(t, p ? p.t + (p.lucky ? SHOW - .3 : j.lucky ? 1 : p.x ? .8 : GAP) : 0); jumps.push(j); }
  function event(m) {
    active = performance.now(); const t = active / 1000;
    // the lucky one always comes last, so nothing jumps in front of it
    if (m.events && m.events.length) for (const e of [...m.events].sort((a, b) => (a.k === "lucky") - (b.k === "lucky"))) {
      if (e.k === "lucky" && w && CAT) { queue(t, { sp: e.sp, x: e.x || null, r: e.r, lucky: 1 }); shown = 0; }
      if (e.k === "catch" || e.k === "boss_landed") { if (w && CAT && !m.state.mini) queue(t, { sp: e.sp, x: e.x || null, r: e.r == null ? 4 : e.r, big: e.k === "boss_landed" }); cheerT = Math.max(cheerT, t + 1.7 + jumps.length * GAP); shown = 0; DF.sfx.splash(); if (e.k === "boss_landed") DF.sfx.reveal(3); }
      if (e.k === "boss") DF.sfx.rumble(); if (e.k === "egg") DF.sfx.reveal(0);
    } else if (m.events) tugT = t + .35; set(m.state);
  }

  // ---- one frame
  function draw(ms) {
    requestAnimationFrame(draw); if (!w || !S || !CAT || document.hidden) return; const idle = (ms - active > 20000 || still) && !jumps.length; if (ms - last < (idle ? 120 : 32)) return; const dt = Math.min(.1, (ms - last) / 1000), t = ms / 1000; last = ms;
    if (DF.hour != null) w.setTime(DF.hour); else if (frames++ % 200 === 0) { const d = new Date(); w.setTime(d.getHours() + d.getMinutes() / 60); }
    const star = jumps.find((j) => j.lucky && t >= j.t), flying = jumps.length && t > jumps[0].t - .1; if (star && !star.m && t - star.t > .3) { const late = t - star.t; for (const j of jumps) if (j.t >= star.t) j.t += late; } // nobody was looking when it began
    if (star && t - star.t > 2.2) cheerT = Math.max(cheerT, star.t + SHOW + 1.3); const tug = star && t - star.t < 2.2 ? 1 : S.boss ? .74 + Math.sin(t * 2.6) * .1 : t < tugT ? .42 : 0, ch = t < cheerT ? 1 : 0, go = (k) => Math.min(1, dt * k); pose.tug += (tug * (1 - ch) - pose.tug) * go(6); pose.cheer += (ch - pose.cheer) * go(8); pose.lid += ((flying ? 1 : 0) - pose.lid) * go(9); w.pose(pose, t);
    const z1 = S.boss && !S.mini ? 1 : 0; if (Math.abs(z1 - wide) > .001) { wide += (z1 - wide) * go(2.2); if (Math.abs(z1 - wide) < .004) wide = z1; if (!S.mini) { view(false); place(); } }
    const bz = -.7, bx = S.mini ? 2.6 : Math.min(w.halfW - 1.9, -w.halfW + 7.5), by = w.waveY(bx, t) + Math.sin(t * 1.7) * .03 - pose.tug * .2; w.bob.position.set(bx, by, bz); w.bob.rotation.z = Math.sin(t * 1.2) * .1 + pose.tug * .25; w.castLine(t, .55 * (1 - Math.min(1, pose.tug * 1.4)));
    // the shadow keeps one shape, so it never gives the catch away. A legend is far bigger.
    const near = S.line ? S.line.p / S.line.need : 0; shown += (near - shown) * go(1.6); const m = shadow(S.boss ? S.boss.sp : "perch"), u = m.material.uniforms, f = u.uFlat.value, d = w.L.deep, dark = S.boss ? .5 : lerp(.8, .56, shown); f.set(d.x * dark, d.y * dark, d.z * dark + .015, 1); m.visible = !S.mini && !flying;
    if (S.boss) { const b = DF.fishBox(spOf(S.boss.sp), {}), s = Math.min(5.8 / b.w, 2.9 / b.h, 5.2 / Math.sqrt(b.w * b.h * 1.6)); m.scale.setScalar(s); m.position.set(bx - .7 + Math.max(0, 5.8 - b.w * s) * .3 - b.x * s + Math.sin(t * .4) * .6, -.3 - (b.y + b.h / 2) * s + Math.sin(t * .8) * .06, -1.3); m.rotation.y = .12 * Math.sin(t * .5); u.uPhase.value = t * 2.6; u.uAmp.value = .8; }
    else { const x = lerp(w.halfW + 1.6, bx + .95, shown); m.scale.setScalar(1.55); m.position.set(x + Math.sin(t * .6) * .12, -1 + Math.sin(t * .9) * .07, -.9); m.rotation.y = Math.PI + Math.sin(t * .5) * .15; u.uPhase.value = t * 3.4; u.uAmp.value = .8; }
    // catches: out of the water, over the dock, into the cooler
    for (const j of jumps) {
      if (t < j.t) continue; if (j.lucky) { lucky(j, t, bx, by); continue; } const k = (t - j.t) / (j.x ? FLYX : FLY), c = j.x && DF.MUT[j.x]; if (!j.m) { j.m = w.fishMesh(spOf(j.sp), { x: j.x }, 48, { nofog: 1, pop: .7, glow: c ? 1 : 0 }); w.fx.add(j.m); splash(bx, bz + .2, j.big ? 15 : j.x ? 13 : 9, j.big ? 1.3 : j.x ? 1.15 : 1, c && c.c); if (c) DF.sfx.mutant(j.x); j.next = 0; }
      const e = Math.min(1, k), cx = -w.halfW + 1.15, x = lerp(bx, cx, e), y = lerp(-.3, 1.5, e) + Math.sin(e * Math.PI) * (j.big ? 2.2 : 2.35), up = Math.cos(e * Math.PI) * 2.4 + .55, s = lerp(j.big ? 2.3 : j.x ? 2.1 : 1.7, .95, e * e) * (k > .93 ? Math.max(0, (1 - k) / .07) : 1); j.m.position.set(x, y, lerp(.3, -.9, e) - Math.sin(e * Math.PI) * (c ? -1.7 : 2)); // a mutant flies past in front, where you can see it
      j.m.scale.setScalar(Math.max(.01, s)); j.m.rotation.set(0, Math.PI, 0); j.m.rotation.z = Math.atan2(up, 2.1); j.m.material.uniforms.uPhase.value = t * 15; j.m.material.uniforms.uAmp.value = 1.3; if (c) w.mutant(j.m, t, Math.max(.01, s), { seed: .37, calm: still, big: 1 });
      if (k > j.next && k < .9) { j.next += c ? .06 : .09; if (c) drop(x + Math.sin(k * 40) * .5, y + Math.cos(k * 31) * .45, j.m.position.z - .4, 0, -.4, k * 50 % 2 < 1 ? .17 : .12, k * 34 % 2 < 1 ? c.c : c.l, 0); else if (j.r >= 2) drop(x + Math.sin(k * 40) * .5, y + Math.cos(k * 31) * .45, j.m.position.z + .4, 0, -.3, j.r > 2 ? .17 : .13, STAR[j.r], 0); else if (k < .5) drop(x, y - .2, .4, .3, 0, .1, "cream"); }
      if (k >= 1) { w.fx.remove(j.m); j.m.material.dispose(); j.done = 1; }
    }
    for (let i = jumps.length; i--;) if (jumps[i].done) jumps.splice(i, 1);
    for (let i = drops.length; i--;) { const q = drops[i], p = q.m.position; q.vy -= q.g * dt; p.x += q.vx * dt; p.y += q.vy * dt; q.a -= dt; if (q.a <= 0 || (q.g && p.y < -.05 && q.vy < 0)) { q.m.visible = false; spare.push(q.m); drops.splice(i, 1); } }
    w.draw(t);
  }

  // ---- drag it anywhere. Screen coordinates, because the page itself moves along with the pointer.
  let grab = null, moved = false, queued = false; const step = (k) => cmd(`drag:${k}:${Math.round(grab.dx)}:${Math.round(grab.dy)}`);
  addEventListener("pointerdown", (e) => { moved = false; if (e.button || e.target.closest("button")) return; grab = { x: e.screenX, y: e.screenY, dx: 0, dy: 0 }; try { e.target.setPointerCapture(e.pointerId); } catch (err) { } });
  addEventListener("pointermove", (e) => {
    if (!grab) return; grab.dx = e.screenX - grab.x; grab.dy = e.screenY - grab.y; if (!moved) { if (Math.hypot(grab.dx, grab.dy) < 5) return; moved = true; document.body.classList.add("held"); step("start"); }
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (grab) step("move"); }); }
  });
  const letGo = () => { if (grab && moved) step("end"); grab = null; document.body.classList.remove("held"); }; addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);

  $("button").onclick = (e) => { e.stopPropagation(); cmd("shrink"); }; $("#box").onclick = () => S && S.mini && !moved && cmd("grow");
  window.DFR = { event, set: (s) => { set(s); active = performance.now(); }, get world() { return w; } };
  size(); fetch("catalog.json" + location.search).then((r) => r.json()).then((j) => { CAT = j; if (S) set(S); requestAnimationFrame(draw); (function hello(n) { window.pycmd ? cmd("ready") : n < 100 && setTimeout(() => hello(n + 1), 50); })(0); });
})();
