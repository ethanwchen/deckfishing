/* The 3D world. Low-poly shapes in flat colors, drawn small and scaled up in whole pixels.
   Every face gets its color when it is built, so surfaces stay perfectly flat. Pixel patterns only appear where
   one color fades into another: far ground, the sky and deep water. No image or model files are used. */
(function () {
  const DF = window.DF, T = window.THREE, TAU = Math.PI * 2, rng = DF.rng;
  if (T && T.ColorManagement) T.ColorManagement.enabled = false;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);

  // ---- color
  const HEX = {
    cream: "#feefd6", sand: "#ecd0a0", tan: "#d3a160", ochre: "#b07736", brown: "#7a4a20", bark: "#612811", deep: "#481f0f", maroon: "#591114", crimson: "#a81224", red: "#c8302a", orange: "#dc6426", amber: "#e6980f", yellow: "#f3bf3a",
    olived: "#565a0c", olive: "#72750f", moss: "#8c8f1c", lime: "#a49f2e", sage: "#5c8760", forest: "#44562e", pine: "#31452a",
    tealD: "#0f4a48", teal: "#1f7060", tealM: "#2c9179", foam: "#7cc9a6", navy: "#161e2c", indigo: "#232a4e", blue: "#2f4a7c", sky: "#4a7f9c", ice: "#9cc3c8", snow: "#dfe9dc",
    purple: "#40243f", violet: "#6e3f82", lilac: "#a880b4", pink: "#d9808c", blush: "#f2c0b4", grey: "#6c6864", greyL: "#a4988c", silver: "#cfc3b0", white: "#fffaf0", black: "#10131c",
  };
  /* The shaded side of each color, picked by hand so shadows shift in hue and never look grey. */
  const DARK = {
    cream: "#ead0a6", sand: "#d6b07a", tan: "#b5803f", ochre: "#8f5a26", brown: "#5a3214", bark: "#481f0f", deep: "#33140b", maroon: "#3f0b10", crimson: "#7d0c1e", red: "#96201f", orange: "#ad4416", amber: "#bf760c", yellow: "#dc9a1e",
    olived: "#40430a", olive: "#5c600c", moss: "#72750f", lime: "#8c8f1c", sage: "#456f52", forest: "#31452a", pine: "#223321",
    tealD: "#0b3534", teal: "#175548", tealM: "#1f7060", foam: "#4fa988", navy: "#0e141f", indigo: "#181d38", blue: "#223760", sky: "#35647f", ice: "#739fae", snow: "#a9c6cc",
    purple: "#2b1730", violet: "#4e2a62", lilac: "#83609a", pink: "#b85a70", blush: "#dd9c94", grey: "#4f4b4a", greyL: "#82776e", silver: "#a89a88", white: "#dccfb8", black: "#0a0c12",
  };
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const hexOf = (c) => HEX[c] || c, vec = (h) => new T.Vector3(...rgb(hexOf(h)));
  const shadeOf = (c) => DARK[c] || "#" + rgb(hexOf(c)).map((v, i) => Math.round(255 * v * [.72, .7, .76][i]).toString(16).padStart(2, "0")).join("");

  // ---- small painted textures. They are point sampled, so they are drawn big and bold instead of pixel by pixel.
  function tex(w, h, paint, rep) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; paint(cv.getContext("2d", { willReadFrequently: true }), w, h); return canvasTex(cv, rep); }
  function canvasTex(cv, rep) { const t = new T.CanvasTexture(cv); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  function hard(c, w, h) { const i = c.getImageData(0, 0, w, h); for (let k = 3; k < i.data.length; k += 4) i.data[k] = i.data[k] > 120 ? 255 : 0; c.putImageData(i, 0, 0); }

  // ---- shader pieces
  const COMMON = `
    uniform vec3 uMul, uLo, uHi; uniform float uMapK, uPop; uniform vec4 uLamp; uniform float uLit;
    vec3 grade(vec3 c) { float y = dot(c, vec3(.3, .56, .14)); return mix(mix(c * uMul, mix(uLo, uHi, y), uMapK), c, uPop); }
    vec3 warm(vec3 c) { return c * vec3(1.04, .88, .62) + vec3(.035, .012, 0.); }`;
  const BAND = `
    float b2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
    float bayer(vec2 a) { return b2(.5 * a) * .25 + b2(a); }
    /* 0..1 in n flat steps, with a narrow pixel pattern where two steps meet */
    float band(float f, float n) { float v = clamp(f, 0., 1.) * n, k = floor(v); return min(1., (k + step(bayer(gl_FragCoord.xy) + .03, smoothstep(.28, .72, v - k))) / n); }`;
  const VERT = `
    varying vec2 vUv; varying vec3 vW; varying vec3 vC; varying float vF; uniform vec4 uUv; uniform vec3 uColor; uniform float uTime; uniform vec2 uFogR;
    #ifdef PAINTED
    attribute vec3 color; attribute vec3 aO;
    #endif
    #ifdef SWAY
    attribute float aS; uniform float uSway;
    #endif
    #ifdef SWIM
    uniform float uPhase, uAmp, uSoft, uPace, uAxis; uniform vec4 uGait; attribute vec4 aL; // see GAIT in fish.js. aL = a limb: how far along, its joint, its place in the step
    #endif
    #ifdef MUT
    attribute vec3 aM; varying vec3 vM; uniform float uX, uMt; uniform vec4 uJ; float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    #endif
    #ifdef BEND
    uniform vec3 uBend; uniform float uLen;
    #endif
    void main() {
      vUv = uv * uUv.xy + uUv.zw; vec3 p = position; vec3 o = vec3(0.); vC = uColor;
    #ifdef PAINTED
      vC *= color; o = aO;
    #endif
    #ifdef MUT
      vM = aM; float T = uMt; // aM means something else for every mutant, see fishSkin's wt and puff
      if (uX < 1.5) { p.y -= aM.x * (.45 + .55 * sin(T * 2.3 + floor(p.x * 8.) * 2.3)) * .15 * uJ.x; p.x += sin(T * 5. + p.y * 9.) * .024 * uJ.x; p.y += sin(T * 6. + p.x * 8.) * .03 * uJ.x; }
      else if (uX < 2.5) p.y -= aM.x * aM.x * .2 * uJ.x;
      else if (uX < 3.5) p += aM * uJ.y;
      else if (uX < 4.5) { float s = step(0., aM.x), w = abs(aM.x), a = w * mix(uJ.x, uJ.y, s), b = w * mix(uJ.z, uJ.w, s); vec2 q = p.xy - aM.yz; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); p.xy = aM.yz + vec2(q.x * mix(1., cos(b), w), q.y); p.z = p.z * mix(1., cos(b), w) + q.x * sin(b); }
      else if (uX > 5.5 && uX < 6.5) { p.xy += (vec2(hash(floor(T * 15.) + floor(p.x * 7.)), hash(floor(T * 15.) + floor(p.y * 7.) + 9.)) - .5) * .07 * uJ.x; p.y += aM.x * (hash(floor(T * 9.)) - .5) * (.1 + .3 * uJ.x) * uJ.z; }
      else if (uX > 6.5 && uX < 7.5) p.xy *= 1. + .05 * uJ.x * clamp(.3 - p.x, 0., 1.);
      else if (uX > 7.5 && uX < 8.5) { float k = floor(T * 9.), b = floor((p.y + .8) * 9. + hash(k) * 2.); p.x += (hash(b + k * 3.1) - .5) * step(.45, hash(b * 1.7 + k)) * .62 * uJ.x; }
      else if (uX > 8.5 && aM.x < .5) { float a = uJ.x * exp(-dot(p.xy, p.xy) * 8.); p.xy = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); p.x += sin(T * 1.6 + p.y * 7.) * .022 * uJ.y; }
    #endif
    #ifdef SWIM
      float beat = uPhase * uPace, back = clamp(.5 - p.x, 0., 1.3), hard = (1. - uSoft) * uGait.w;
      if (aL.x > 0.) { float a = aL.x * uGait.x * sin(beat + aL.w) * uAmp; vec2 q = p.xy - aL.yz; p.xy = aL.yz + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
      if (uGait.y > 0.) { float s = p.y - uAxis, d = max(0., abs(s) - .1), a = uGait.y * (.25 + sin(beat + p.x * 1.6) * uAmp) * smoothstep(0., .5, d); p.y = uAxis + sign(s) * (abs(s) - d + d * cos(a)); p.z += d * sin(a); }
      p.y += sin(beat + p.x * 2.4) * uAmp * (.015 + .15 * back * back) * uGait.z;
      p.z += sin(beat + p.x * 3.6) * uAmp * (.02 + .16 * back * back) * hard; p.y += sin(beat * .5) * uAmp * .012 * hard;
      p.xy *= 1. + uSoft * vec2(.06, -.06) * sin(beat); p.x += uSoft * sin(beat * .7 + p.y * 5.) * .035 * clamp(-p.y * 2., 0., 1.);
    #endif
    #ifdef SWAY
      float ph = aO.x * 1.7 + aO.z; p.x += (sin(uTime * 1.1 + ph + aS * .8) + .4 * sin(uTime * 1.9 + ph * 2.)) * uSway * aS;
    #endif
    #ifdef BEND
      float bt = max(0., p.y) / uLen; p += uBend * bt * bt;
    #endif
      vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vec4 v = viewMatrix * w;
    #ifdef GROUND
      vF = 0.;
    #else
      vF = clamp((-(viewMatrix * modelMatrix * vec4(o, 1.)).z - uFogR.x) / (uFogR.y - uFogR.x), 0., 1.);
    #endif
      gl_Position = projectionMatrix * v; }`;
  const FRAG = `
    varying vec2 vUv; varying vec3 vW; varying vec3 vC; varying float vF; uniform vec3 uFog; uniform vec2 uFogR; uniform sampler2D uMap; uniform float uOpacity; uniform float uNoFog, uWet, uRise; uniform vec4 uFlat; ${COMMON}
    #ifdef GROUND
    ${BAND}
    #endif
    #ifdef MUT
    varying vec3 vM; uniform float uX, uMt; uniform vec4 uJ; uniform vec3 uLook, uShine, uIris, uLid; float hash(vec2 n) { return fract(sin(dot(n, vec2(127.1, 311.7))) * 43758.5453); }
    /* own = 1 where the color makes its own light and ignores the time of day */
    vec3 mutant(vec3 c, float mark, out float own) {
      own = mark * .8; vec2 px = gl_FragCoord.xy; float T = uMt;
      if (uX > 2.5 && uX < 3.5 && dot(vM, vM) > .2) { vec3 n = normalize(vM); float d = dot(n, uLook); own = .45; return n.y > uJ.x || n.y < -1.95 - uJ.x ? uLid : dot(n, uShine) > .955 ? vec3(1., .98, .94) : d > .88 ? vec3(.063, .075, .11) : d > .66 ? uIris : d > .6 ? uIris * .72 : vec3(.996, .937, .84); }
      if (uX > 4.5 && uX < 5.5) { float d = vUv.x + vUv.y * .55 - uJ.x; if (abs(d) < .022 || abs(d - .06) < .01) { own = .9; return mix(c, vec3(1., .97, .98), mark > .5 ? .95 : .7); } own = max(own, vM.x * .5 * step(.5, sin(T * 2. + vM.y * 40.))); }
      else if (uX > 5.5 && uX < 6.5) { if (mark > .5) { own = 1.; float k = hash(vec2(floor(T * 11.), floor(vUv.x * 9.))); return k > .82 - uJ.x * .3 ? vec3(1.) : k < .1 ? vec3(.86, .56, .16) : c; } own = uJ.y * .6; return mix(c, vec3(1., .96, .78), uJ.y * .55); }
      else if (uX > 6.5 && uX < 7.5) { if (mark > .5) { own = 1.; float k = sin(vUv.x * 22. + vUv.y * 9. - T * 2.6) * .5 + uJ.x * .9; float y = step(.6, c.g); return k > .62 ? mix(vec3(1., .82, .37), vec3(1., .95, .7), y) : k > -.18 ? c : mix(vec3(.72, .2, .1), vec3(.93, .4, .14), y); } own = uJ.x * .12; }
      else if (uX > 7.5 && uX < 8.5) { float k = floor(T * 8.), r = hash(vec2(floor(px.y / 5.), k)); if (uJ.x > .5 && r > .62) { own = .5; float y = dot(c, vec3(.3, .56, .14)); return r > .82 ? mix(vec3(.1, .2, .3), vec3(.56, .95, .9), y) : mix(vec3(.3, .06, .2), vec3(1., .5, .68), y); } }
      else if (uX > 8.5) {
        if (vM.x > .5) { own = 1.; float a = vM.y * 14. - T * .8; if (vM.z > .62 && fract(a) > .8) discard; return vM.z < .3 ? vec3(.35, .24, .62) : vM.z < .62 ? vec3(1., .886, .627) : vec3(.604, .47, .847); }
        if (mark > .5) { own = 1.; vec2 g = px + vec2(T * 5., T * 1.6), q = floor(g / 7.), f = floor(g - q * 7.); float r = hash(q), n = sin(px.x * .07 + T * .5 + sin(px.y * .09 - T * .4) * 1.6) + sin(px.y * .11 + px.x * .04); vec3 v = n + (mod(px.x + px.y, 2.) - .5) * .35 > .95 ? vec3(.42, .24, .6) : n > -.1 ? vec3(.17, .12, .38) : vec3(.05, .043, .125); vec2 o = floor(vec2(hash(q + 3.), hash(q + 7.)) * 5.) + 1.; float on = step(.72, r) * step(.2, fract(r * 13. + T * .35)); vec2 e = abs(f - o); if (on > 0. && (e.x + e.y < .5 || (r > .93 && e.x + e.y < 1.5))) return r > .86 ? vec3(1., .93, .72) : vec3(.8, .74, .98); return v; }
      }
      return c;
    }
    #endif
    void main() { vec3 c = vC; float own = 0.;
    #ifdef MAP
      vec4 t = texture2D(uMap, vUv); if (t.a < .5) discard; c *= t.rgb;
    #ifdef MUT
      c = mutant(c, 1. - step(.9, t.a), own);
    #else
      own = (1. - step(.9, t.a)) * .85;
    #endif
    #endif
      vec3 g = mix(mix(grade(c), c, own), uFlat.rgb, uFlat.a); float lit = uLit;
    #ifdef LAMP
      float d = distance(vW, uLamp.xyz); lit = d < 1.9 ? .8 : d < 3. ? .5 : d < 4.4 ? .22 : 0.;
    #endif
      g = mix(g, warm(c), lit * uLamp.w);
    #ifdef GROUND
      float f = band((distance(vW.xz, cameraPosition.xz) - uFogR.x) / (uFogR.y - uFogR.x), 6.);
    #else
      float f = vF;
    #endif
      if (vW.y < uRise + .02) f = max(f, uWet);
      gl_FragColor = vec4(mix(g, uFog, f * (1. - uNoFog)), uOpacity); }`;

  // ---- builds one mesh out of many shapes, with a flat color baked into every face
  const LIGHT = new T.Vector3(-.42, .8, .42).normalize();
  const ZERO = [0, 0, 0], v3a = new T.Vector3(), v3b = new T.Vector3(), v3c = new T.Vector3(), nrm = new T.Vector3(), mtx = new T.Matrix4(), qt = new T.Quaternion(), eul = new T.Euler();
  class Build {
    constructor(turn = 0) { this.p = []; this.c = []; this.o = []; this.s = []; this.uv = []; this.light = LIGHT.clone().applyAxisAngle(new T.Vector3(0, 1, 0), -turn); this.base = new T.Matrix4(); this.origin = null; this.sway = false; }
    /* everything added next is placed relative to this spot */
    at(x, y, z, s = 1, ry = 0) { this.base.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(s, s, s)); this.origin = [x, y, z]; return this; }
    add(geo, color, pos = ZERO, rot = ZERO, scl = 1, o = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position; mtx.compose(v3a.set(...pos), rot.isQuaternion ? rot : qt.setFromEuler(eul.set(...rot)), Array.isArray(scl) ? v3b.set(...scl) : v3b.set(scl, scl, scl)); mtx.premultiply(this.base);
      const lit = typeof color === "string" ? rgb(hexOf(color)) : null, dim = lit ? rgb(o.dark ? hexOf(o.dark) : shadeOf(color)) : null, cut = o.cut == null ? .02 : o.cut, org = this.origin || [mtx.elements[12], mtx.elements[13], mtx.elements[14]];
      for (let i = 0; i < a.count; i += 3) {
        const A = v3a.fromBufferAttribute(a, i).applyMatrix4(mtx).toArray(), B = v3b.fromBufferAttribute(a, i + 1).applyMatrix4(mtx).toArray(), D = v3c.fromBufferAttribute(a, i + 2).applyMatrix4(mtx).toArray();
        nrm.set(B[1] - A[1], 0, 0); v3a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); v3b.set(D[0] - A[0], D[1] - A[1], D[2] - A[2]); nrm.crossVectors(v3a, v3b).normalize();
        let c; if (lit) c = o.flat || nrm.dot(this.light) > cut ? lit : dim; else { c = color(nrm, [(A[0] + B[0] + D[0]) / 3, (A[1] + B[1] + D[1]) / 3, (A[2] + B[2] + D[2]) / 3], i / 3 | 0); c = rgb(hexOf(c)); }
        for (const q of [A, B, D]) { this.p.push(...q); this.c.push(...c); this.o.push(...org); this.s.push(o.sway ? Math.max(0, q[1] - org[1]) : 0); }
      }
      if (o.sway) this.sway = true; return this;
    }
    tri(pts, color, o) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts.flat(), 3)); return this.add(g, color, ZERO, ZERO, 1, { flat: true, ...o }); }
    /* a chain of tapering limbs through the given points */
    bone(pts, r0, r1, color, n = 6, o = {}) {
      const up = new T.Vector3(0, 1, 0); for (let i = 0; i < pts.length - 1; i++) { const a = new T.Vector3(...pts[i]), b = new T.Vector3(...pts[i + 1]), L = a.distanceTo(b), m = pts.length - 1; this.add(new T.CylinderGeometry(lerp(r0, r1, (i + 1) / m), lerp(r0, r1, i / m), L * 1.05, n, 1), color, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], new T.Quaternion().setFromUnitVectors(up, b.sub(a).normalize()), 1, o); } return this;
    }
    geo() { const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); f("position", this.p, 3); f("color", this.c, 3); f("aO", this.o, 3); if (this.sway) f("aS", this.s, 1); f("uv", new Float32Array(this.p.length / 3 * 2), 2); g.computeBoundingSphere(); return g; }
  }
  const G = {
    box: (w, h, d) => new T.BoxGeometry(w, h, d), cyl: (a, b, h, n = 7, open) => new T.CylinderGeometry(a, b, h, n, 1, !!open), cone: (r, h, n = 7) => new T.ConeGeometry(r, h, n), ball: (r, d = 1) => new T.IcosahedronGeometry(r, d), sph: (r, a = 9, b = 7) => new T.SphereGeometry(r, a, b), disc: (r, n = 9) => new T.CircleGeometry(r, n),
    /* wobbles the corners a little so a shape looks cut by hand */
    rough(geo, amt, seed) { const r = rng(seed), p = geo.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!m.has(k)) m.set(k, [r() - .5, r() - .5, r() - .5]); const o = m.get(k); p.setXYZ(i, p.getX(i) + o[0] * amt, p.getY(i) + o[1] * amt, p.getZ(i) + o[2] * amt); } return geo; },
    /* rings of points joined into a skin: ring = [radius x, y, radius z, x, z] */
    skin(rings, n = 10, wob) { const p = [], P = rings.map((r, j) => { const a = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, w = wob ? wob(j, i) : [1, 0]; a.push([(r[3] || 0) + Math.sin(t) * r[0] * w[0], r[1] + w[1], (r[4] || 0) + Math.cos(t) * r[2] * w[0]]); } return a; }); for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = P[j][i], b = P[j][k], c = P[j + 1][i], d = P[j + 1][k]; p.push(...a, ...b, ...d, ...a, ...d, ...c); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); return g; },
  };

  // ---- the six places
  /* sky: [top, horizon] for day, dusk, night. water: surface [near, far]. sea: colors below the waterline. */
  const PLACE = {
    pond: { sky: [["#feefd6", "#feefd6"], ["#e98a5c", "#fbd09a"], ["#182140", "#33566a"]], water: ["#22715f", "#46ac86"], sea: { top: "#25806c", deep: "#0f6b5e", floor: "#a89a62", far: "#5c8a74", ridge: ["#1c6f60", "#2c7765"], plant: ["#5c8760", "#7f9a48"] } },
    river: { sky: [["#eef0da", "#e2ead6"], ["#c9788a", "#f7c79a"], ["#15203a", "#2f5a72"]], water: ["#22667a", "#74b3ac"], sea: { top: "#2f8088", deep: "#1b5f6e", floor: "#93958a", far: "#578a8c", ridge: ["#256a78", "#357782"], plant: ["#4f8a68", "#6f9a5c"] } },
    reef: { sky: [["#fdf0cd", "#fff4d8"], ["#ef7f5e", "#ffc887"], ["#1c2350", "#3f6a86"]], water: ["#2f9c86", "#8ad8ae"], sea: { top: "#54bd9a", deep: "#2b9481", floor: "#ecd3a0", far: "#9bcaa2", ridge: ["#379f89", "#4fae92"], plant: ["#e08a5a", "#d9808c"] } },
    sea: { sky: [["#e4ece0", "#f6f0dc"], ["#a8638a", "#f8b98c"], ["#121a38", "#2c4a72"]], water: ["#205f7c", "#6fb2b4"], sea: { top: "#2e7296", deep: "#1c4c78", floor: "#b7a27a", far: "#537f98", ridge: ["#255a84", "#316892"], plant: ["#4a8a72", "#6a9a62"] } },
    trench: { sky: [["#2b3768", "#8a86b4"], ["#262c5c", "#b0789a"], ["#10152c", "#2a3f66"]], water: ["#1b3a5c", "#5b86ac"], sea: { top: "#1f4164", deep: "#131d3a", floor: "#5f4678", far: "#36386a", ridge: ["#1a2748", "#24345c"], plant: ["#4fc0b8", "#8a6ac0"] } },
    sky: { sky: [["#f6c3bc", "#fde3cc"], ["#c9709a", "#ffc49a"], ["#2a2558", "#76589a"]], water: ["#b98abf", "#f6cfd0"], sea: { top: "#d3a3c6", deep: "#a673b0", floor: "#f9dccb", far: "#e2b0c6", ridge: ["#b381b9", "#c593c0"], plant: ["#f2c0b4", "#d9808c"] } },
  };
  /* grading: [multiply, dark end, light end, how much of the dark-to-light ramp] for air and for water */
  const GRADE = { day: { air: ["#ffffff", "#000000", "#ffffff", 0], sea: ["#ffffff", "#000000", "#ffffff", 0] }, dusk: { air: ["#ffd6ac", "#4a1c34", "#ffcf98", .3], sea: ["#f6dcd2", "#2c2450", "#ffc8a8", .12] }, night: { air: ["#5c7cb4", "#101630", "#8fb8cc", .62], sea: ["#7f9ccc", "#0e1836", "#a4c8d4", .34] } };

  function World(canvas, mode) {
    const review = mode === "review", portrait = mode === "portrait";
    const R = new T.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: portrait, powerPreference: "low-power" }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setPixelRatio(1);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(47.2, 2, .1, 140), uv3 = (a = 0, b = 0, c = 0) => ({ value: new T.Vector3(a, b, c) });
    const U = { uTime: { value: 0 }, uLamp: { value: new T.Vector4(0, 0, 0, 0) }, uRise: { value: 0 }, airFog: uv3(), airR: { value: new T.Vector2(24, 74) }, seaFog: uv3(), seaR: { value: new T.Vector2(14.2, 25) },
      airMul: uv3(1, 1, 1), airLo: uv3(), airHi: uv3(1, 1, 1), airK: { value: 0 }, seaMul: uv3(1, 1, 1), seaLo: uv3(), seaHi: uv3(1, 1, 1), seaK: { value: 0 } };

    /* o: map, sea (under water colors), glow (ignores the time of day), nofog, swim, sway, ground, lamp, lit, opacity */
    function mat(color, o = {}) {
      const d = {}, s = o.sea ? "sea" : "air"; if (o.map) d.MAP = 1; if (o.swim) d.SWIM = 1; if (o.sway) d.SWAY = 1; if (o.painted) d.PAINTED = 1; if (o.ground) d.GROUND = 1; if (o.lamp) d.LAMP = 1; if (o.bend) d.BEND = 1; if (o.mut) d.MUT = 1; const clear = o.opacity != null && o.opacity < 1;
      return new T.ShaderMaterial({ defines: d, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, transparent: clear, depthWrite: !clear,
        uniforms: { uTime: U.uTime, uLamp: U.uLamp, uMul: U[s + "Mul"], uLo: U[s + "Lo"], uHi: U[s + "Hi"], uMapK: U[s + "K"], uFog: U[s + "Fog"], uFogR: U[s + "R"], uPop: { value: o.glow ? 1 : o.pop || 0 }, uLit: { value: o.lit || 0 }, uNoFog: { value: o.nofog ? 1 : 0 }, uWet: { value: o.wet || 0 }, uRise: U.uRise, uFlat: { value: new T.Vector4(...(o.flat ? rgb(hexOf(o.flat)) : ZERO), o.flat ? 1 : 0) },
          uColor: { value: vec(color) }, uMap: { value: o.map || null }, uUv: { value: new T.Vector4(o.rx || 1, o.ry || 1, 0, 0) }, uOpacity: { value: o.opacity == null ? 1 : o.opacity }, uPhase: { value: 0 }, uAmp: { value: 1 }, uSoft: { value: 0 }, uPace: { value: 1 }, uAxis: { value: 0 }, uGait: { value: new T.Vector4(0, 0, 0, 1) }, uSway: { value: o.sway || 0 }, uBend: uv3(), uLen: { value: o.bend || 1 }, ...(o.mut ? { uX: { value: DF.MUTID[o.mut] }, uMt: { value: 0 }, uJ: { value: new T.Vector4() }, uLook: uv3(0, 0, 1), uShine: uv3(-.3, .35, .9), uIris: uv3(), uLid: uv3() } : {}) } });
    }
    const mats = new Map(), M = (color, o) => { const { map, ...rest } = o || {}, k = color + JSON.stringify(rest) + (map ? map.uuid : ""); if (!mats.has(k)) mats.set(k, mat(color, o)); return mats.get(k); };
    const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };
    const put = (g, b, o = {}) => { const m = new T.Mesh(b.geo(), M("#ffffff", { painted: 1, ...(b.sway ? { sway: .1 } : {}), ...o })); if (b.sway) m.frustumCulled = false; g.add(m); return m; };
    function clear(g) { for (let i = g.children.length; i--;) { const o = g.children[i]; g.remove(o); o.traverse((q) => { if (q.geometry && !q.geometry.keep) q.geometry.dispose(); if (q.material && q.material.own) q.material.dispose(); }); } }

    // ---- shared textures
    const TX = portrait && World.TX ? World.TX : (World.TX = paintTextures());
    function sprite(map, w, h, o = {}) { const m = add(o.to || scene, new T.PlaneGeometry(w, h), mat("#ffffff", { map, glow: 1, nofog: 1, ...o })); m.renderOrder = o.order || 5; return m; }

    // ---- decor for the seabed
    const DECOR = makeDecor({ mat, M, add, put, TX }); if (DF.moreDecor) Object.assign(DECOR, DF.moreDecor({ M, add, put, Build, G, night: () => U.uLamp.value.w }));

    // ---- fish: painted flat, then puffed up from the shape of the body
    const fishGeo = new Map();
    function fishMesh(sp, genes, u, o = {}) {
      const k = [sp.id, genes.hue || 0, genes.morph || "", genes.fin || 0, genes.x || ""].join("|"); let e = fishGeo.get(k);
      if (!e) {
        if (fishGeo.size >= (portrait ? 10 : 48)) for (const [k0, q] of fishGeo) { q.ms = q.ms.filter((m) => m.parent); if (!q.ms.length) { q.geo.dispose(); q.tex.dispose(); fishGeo.delete(k0); break; } } // drop one nobody is using
        const s = DF.fishSkin(sp, genes); e = { geo: puff(s), tex: canvasTex(s.cv), ms: [], s }; e.geo.keep = true; fishGeo.set(k, e);
      }
      const m = new T.Mesh(e.geo, mat("#ffffff", { map: e.tex, swim: 1, pop: .5, ...(genes.x ? { mut: genes.x } : {}), ...o })); m.material.own = true; { const q = DF.gait(sp.body), u = m.material.uniforms; u.uSoft.value = q.soft; u.uPace.value = q.pace; u.uGait.value.set(q.swing, q.wing, q.fluke, q.wag); u.uAxis.value = e.s.axis || 0; } m.frustumCulled = false; e.ms.push(m);
      if (!genes.x) m.aura = e.s.aura; if (genes.x) { m.x = genes.x; m.skin = e.s; m.mv = { go: 1, ph: 1 }; m.due = 0; if (e.s.ball) { m.material.uniforms.uIris.value.copy(vec(e.s.ball.iris)); m.material.uniforms.uLid.value.copy(vec(e.s.ball.lid)); } } return m;
    }
    const { mutant, motes } = makeMutants({ T, vec, scene, cam, review, portrait });

    const api = { R, T, scene, cam, U, M, mat, add, put, sprite, TX, HEX, vec, Build, G, fishMesh, mutant, motes, DECOR, canvasTex, tex, shadeOf };
    if (portrait) return Object.assign(this, api, { L: {}, resize(w, h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }, draw(t) { U.uTime.value = t; motes.flush(t); R.render(scene, cam); } });

    // ---- the assembled world
    const land = new T.Group(), bed = new T.Group(), dockG = new T.Group(), decorG = new T.Group(), swimG = new T.Group(), fx = new T.Group(); scene.add(land, bed, dockG, decorG, swimG, fx);
    let ticks = [], decorTicks = [], W = 2, H = 2, halfW = 10, viewH = 10.5, loc = null, hour = 12, tuned = ""; const L = { day: 1, dusk: 0, night: 0, sky: new T.Vector3(), deep: new T.Vector3() };
    /* the camera looks straight ahead and the picture is shifted up, so the waterline stays level at z = 0 */
    const DIST = 12, EYE = 2, VIEW = { fov: 0, shift: 0 }, lens = (top, bottom) => { const f = 2 * DIST / (top - bottom); VIEW.fov = Math.atan(1 / f) * 360 / Math.PI; VIEW.shift = 1 - f * (top - EYE) / DIST; }; lens(...(review ? [4, -1.9] : [4.797, -5.69]));

    // sky: one flat color by day, a few soft steps toward the horizon at dusk and night
    const FLATV = "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
    const skyM = new T.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { uA: uv3(), uB: uv3(), uY: { value: .7 } }, vertexShader: "varying float vY; void main() { vY = position.y * .5 + .5; gl_Position = vec4(position.xy, .999, 1.); }", fragmentShader: `varying float vY; uniform vec3 uA, uB; uniform float uY; ${BAND} void main() { gl_FragColor = vec4(mix(uB, uA, band((vY - uY - .015) / (.94 - uY), 5.)), 1.); }` });
    const skyQ = new T.Mesh(new T.PlaneGeometry(2, 2), skyM); skyQ.frustumCulled = false; skyQ.renderOrder = -20; scene.add(skyQ);

    // the top of the water, lighter toward the horizon
    const waterM = new T.ShaderMaterial({ uniforms: { uA: uv3(), uB: uv3(), uTime: U.uTime, uLamp: U.uLamp, uGlint: { value: new T.Vector4() }, uSpark: uv3(), uSwell: { value: 0 } }, vertexShader: FLATV,
      fragmentShader: `varying vec3 vW; uniform vec3 uA, uB, uSpark; uniform float uTime, uSwell; uniform vec4 uLamp, uGlint; ${BAND}
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { float d = 12. - vW.z, f = floor(clamp(1.08 - 14. / (d + 1.), 0., 1.) * 6. + .5) / 6.; vec3 c = mix(uA, uB, f);
        // flat dashes in rows, the same size on screen near and far
        float sy = 400. / d, row = floor(sy), dir = mod(row, 2.) * 2. - 1., u = vW.x / d * 34. + uTime * .16 * dir + rnd(vec2(row, 3.)) * 40.; vec2 cell = vec2(floor(u), row); float r = rnd(cell), x = fract(u);
        if (r > .8 && x < r * .8) c = mix(c, uB, .3);
        float w = abs(vW.x / d - uGlint.x), k = rnd(cell + floor(uTime * 1.4 + r * 7.) * .37); if (x < .3 + r * .5 && k > 1. - uGlint.z * clamp(1. - w / uGlint.y, 0., 1.) - uGlint.w) c = uSpark;
        float q = length((vW.xz - uLamp.xz) * vec2(1., .6)); if (uLamp.w > 0. && q < 4.) { float a = q < 2.4 ? .5 : .24; c = mix(c, vec3(.93, .66, .32), uLamp.w * (x < .7 && k > .35 ? a : a * .4)); }
        if (uSwell > 0.) { float h = 1. / d - uSwell; if (h < 0. && h > -.011 && (h < -.004 || x < .8)) c = mix(c, uSpark, h < -.004 ? .55 : .85); } // the swell that brings a new tide level in
        gl_FragColor = vec4(c, 1.); }` });
    const water = add(scene, new T.PlaneGeometry(260, 110), waterM, 0, 0, -55, -Math.PI / 2);

    // where the world is cut open: a foam line and a bright strip under it
    const waveY = (x, t) => U.uRise.value + Math.sin(x * .9 + t * 1.3) * .045 + Math.sin(x * .37 - t * .8) * .05;
    const edgeM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uRise: U.uRise, uFoam: uv3(), uGlow: uv3(), uPx: { value: .05 } }, vertexShader: FLATV,
      fragmentShader: `varying vec3 vW; uniform float uTime, uPx, uRise; uniform vec3 uFoam, uGlow;
      void main() { float x = vW.x, t = uTime, h = sin(x * .9 + t * 1.3) * .045 + sin(x * .37 - t * .8) * .05, d = floor((h + uRise - vW.y) / uPx); if (d < 0.) discard;
        float s = sin(x * 1.7 + t * .55) + sin(x * 3.1 - t * .4) * .6 + sin(x * .6 + t * .2) * .7, foam = 2. + floor(clamp((s - .9) * 1.6, 0., 2.));
        if (d < foam) { gl_FragColor = vec4(uFoam, 1.); return; }
        float g = foam + floor(3.5 + sin(x * .8 - t * .5) * 1.2 + sin(x * 2.3 + t * .3) * .9); gl_FragColor = vec4(uGlow, d < g ? .6 : .24); if (d > g * 2.) discard; }` });
    const edge = add(scene, new T.PlaneGeometry(90, 1.4), edgeM, 0, -.5, .03); edge.renderOrder = 3;

    // deep water behind everything below the line
    const deepM = new T.ShaderMaterial({ uniforms: { uA: uv3(), uB: uv3() }, vertexShader: FLATV, fragmentShader: `varying vec3 vW; uniform vec3 uA, uB; ${BAND} void main() { gl_FragColor = vec4(mix(uA, uB, band((-vW.y - 1.9) / 5.6, 3.)), 1.); }` });
    const deep = add(scene, new T.PlaneGeometry(120, 34).translate(0, -17, 0), deepM, 0, -.02, -12);

    // the seabed: big soft dunes, flat color, fading out with distance
    const bedY = (x) => -5.6 + Math.sin(x * .5) * .16;
    const floorM = mat("#ffffff", { sea: 1, ground: 1 }), dune = mat("#ffffff", { sea: 1 }); { const g = new T.PlaneGeometry(90, 18, 45, 9); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) - 4.2; p.setY(i, Math.sin(p.getX(i) * .5) * .16 + (z < -3 ? Math.sin(p.getX(i) * .35 + 2) * .12 * Math.min(1, (-3 - z) / 3) : 0)); } add(bed, g, floorM, 0, -5.6, -4.2); }
    const rocksG = new T.Group(); bed.add(rocksG);

    // slow shafts of light
    const rayM = mat("#ffffff", { glow: 1, nofog: 1, opacity: .1 }), rayG = new T.Group(); scene.add(rayG); const rays = [[-.62, 1.5, 0], [-.18, .7, 1], [.02, 2.1, 2], [.44, 1, 3], [.8, 1.8, 4]].map(([x, w, i]) => { const g = new T.BufferGeometry(), t = w * .55, b = w * 1.15; g.setAttribute("position", new T.Float32BufferAttribute([-t, 0, 0, t, 0, 0, b - 3, -7.6, 0, -t, 0, 0, b - 3, -7.6, 0, -b - 3, -7.6, 0], 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(12), 2)); const m = add(rayG, g, rayM, 0, -.3, -3.4 - i * .8); m.renderOrder = 2; m.fx = x; m.i = i; return m; });

    /* small square specks that drift: bubbles, snow, leaves, stars. One draw call for each kind. */
    function swarm(n, o) {
      const r = rng(o.seed || 7), a = new Float32Array(n * 4), g = new T.BufferGeometry(); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aSeed", new T.BufferAttribute(a, 4));
      const m = new T.ShaderMaterial({ depthWrite: false, uniforms: { uTime: U.uTime, uMin: uv3(...o.min), uMax: uv3(...o.max), uVel: uv3(...(o.vel || ZERO)), uWob: { value: o.wob || 0 }, uSize: { value: o.size || 2 }, uTwinkle: { value: o.twinkle || 0 }, uColor: { value: vec(o.color) }, uCol2: { value: vec(o.color2 || o.color) }, uRing: { value: o.ring ? 1 : 0 } },
        vertexShader: `attribute vec4 aSeed; uniform float uTime, uWob, uSize, uTwinkle; uniform vec3 uMin, uMax, uVel; varying float vS; varying float vP; void main() { vec3 R = uMax - uMin, p = uMin + fract(aSeed.xyz + uVel * uTime * (.7 + .6 * aSeed.w) / max(R, .001)) * R; p.x += sin(uTime * (.8 + aSeed.w) + aSeed.y * 40.) * uWob; vS = aSeed.w; float on = uTwinkle > 0. ? step(-uTwinkle, sin(uTime * (.4 + aSeed.w) + aSeed.x * 50.)) : 1.; vP = floor(uSize * (.55 + aSeed.w * .75) + .5) * on; gl_PointSize = vP; gl_Position = on > 0. ? projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.) : vec4(9., 9., 9., 1.); }`,
        fragmentShader: `varying float vS; varying float vP; uniform vec3 uColor, uCol2; uniform float uRing; void main() { if (uRing > 0. && vP > 3.5) { vec2 q = floor(gl_PointCoord * vP) - (vP - 1.) * .5; float d = length(q), r = vP * .5; if (d > r - .1 || (d < r - 1.05 && !(q.x < 0. && q.y < 0. && d < r * .62 && d > r * .3))) discard; } gl_FragColor = vec4(fract(vS * 7.) > .5 ? uCol2 : uColor, 1.); }` });
      const q = new T.Points(g, m); q.frustumCulled = false; q.renderOrder = 4; q.vary = m.uniforms; return q;
    }
    const bubbles = swarm(26, { min: [-12, -5.6, -7], max: [12, -.4, -.6], vel: [0, .42, 0], wob: .12, size: 4.4, ring: 1, color: "#bfe0c8", seed: 3 }); scene.add(bubbles);
    const stars = swarm(110, { min: [-52, 5, -90], max: [52, 27, -90], size: 1.5, twinkle: .93, color: "#feefd6", color2: "#9cc3c8", seed: 12 }); stars.renderOrder = -10; scene.add(stars);

    // sun, moon, clouds
    const sun = add(scene, new T.CircleGeometry(3, 18), mat("#ffffff", { glow: 1, nofog: 1 }), 0, 0, -89); sun.renderOrder = -9;
    const moon = add(scene, new T.PlaneGeometry(6, 6), mat("#ffffff", { map: TX.moon, glow: 1, nofog: 1 }), 0, 0, -89); moon.renderOrder = -9;
    const cloudM = mat("#ffffff", { map: TX.cloud, glow: 1, nofog: 1 }), cloudM2 = mat("#ffffff", { map: TX.cloud2, glow: 1, nofog: 1 }), clouds = [[13, 5.2, 13, 0], [20, 7, 18, 1], [10, 4, 21, 0], [17, 6, 10.5, 1]].map(([w, h, y, k], i) => { const m = add(scene, new T.PlaneGeometry(w, h), k ? cloudM2 : cloudM, i * 26 - 40, y, -84 + i * .3); m.renderOrder = -8; return m; });

    // ---- dock, cooler, lantern, and whoever fishes
    const DX = 5.6, DY = .86, OX = DX - 1.62; {
      const b = new Build(), r = rng(5); for (let i = 0; i < 11; i++) { const x = -.35 + i * .54; b.add(G.box(.51, .16, 2.35), i % 4 === 1 ? "#85532a" : "brown", [x + .02, DY - .08, -1.2 + r() * .1], [0, (r() - .5) * .02, 0]); }
      b.add(G.box(DX, .2, .12), "bark", [DX / 2 - .5, DY - .26, -.16]); b.add(G.box(DX, .2, .12), "bark", [DX / 2 - .5, DY - .26, -2.2]);
      b.add(G.cyl(.2, .22, 1.3, 7), "bark", [DX - .28, DY + .02, -2.05]); b.add(G.cyl(.205, .205, .03, 7), "tan", [DX - .28, DY + .68, -2.05], ZERO, 1, { flat: true });
      // a crooked pole for the lantern
      b.bone([[1.42, DY, -2], [1.47, DY + 1.5, -2], [1.4, DY + 2.5, -2], [1.1, DY + 2.8, -2], [.8, DY + 2.68, -2]], .075, .055, "deep", 5);
      put(dockG, b, { lamp: 1 });
      // the dock stands on decks of index cards
      const s = new Build(), bottom = review ? -4.6 : -5.9; for (const [px, pz, w] of [[.35, -.55, 1], [DX - .85, -.6, 1], [DX - .95, -2.1, .8]]) { const q = rng(px * 9 | 0); let y = DY - .36, k = 0; while (y > bottom) { const n = 3 + (q() * 3 | 0), ox = (q() - .5) * .09, a = (q() - .5) * .14, h = n * .19, at = [px + ox, y - h / 2, pz]; s.add(G.box(.98 * w, h, .62), "cream", at, [0, a, 0], 1, { dark: "#dcbf93" }); for (let i = 1; i < n; i++) s.add(G.box(.985 * w, .048, .63), "#e6c894", [px + ox, y - i * .19, pz], [0, a, 0], 1, { dark: "#dcbf93" }); y -= h; s.add(G.box(1.1 * w, .1, .7), ["red", "teal", "yellow", "sky"][k++ % 4], [px + ox * .4, y - .05, pz], [0, a * .5, 0], 1); y -= .1; } }
      put(dockG, s, { sea: 1, pop: .1, wet: .24 });
    }
    const lampG = new T.Group(); lampG.position.set(.8, DY + 2.64, -2); { const b = new Build(); b.add(G.cyl(.02, .02, .2, 4), "deep", [0, -.08, 0]); b.add(G.cone(.24, .18, 6), "crimson", [0, -.24, 0]); b.add(G.cyl(.2, .22, .1, 6), "crimson", [0, -.74, 0]); for (const x of [-.17, .17]) b.add(G.box(.035, .44, .035), "maroon", [x, -.5, .06]); put(lampG, b, { lit: .5 }); } const flame = add(lampG, G.cyl(.15, .17, .38, 6), mat("yellow", { glow: 1, nofog: 1 }), 0, -.52, 0); dockG.add(lampG);
    const halo = add(lampG, new T.CircleGeometry(1.5, 20), mat("#f6b65a", { glow: 1, nofog: 1, opacity: .16 }), 0, -.5, -.05), halo2 = add(lampG, new T.CircleGeometry(.75, 16), mat("#f9cf7a", { glow: 1, nofog: 1, opacity: .22 }), 0, -.5, -.04); halo.renderOrder = halo2.renderOrder = 1;
    const cool = new T.Group(), lid = new T.Group(); { const b = new Build(.2); b.add(G.box(1.06, .6, .72), "sky", [0, .3, 0]); b.add(G.box(1.09, .11, .75), "cream", [0, .5, 0], ZERO, 1, { flat: true }); b.add(G.box(.3, .2, .03), "cream", [0, .24, .37], ZERO, 1, { flat: true }); put(cool, b, { lamp: 1 }); const c = new Build(.2); c.add(G.box(1.12, .16, .78), "crimson", [0, .08, .38]); c.add(G.box(.42, .08, .1), "cream", [0, .2, .38]); put(lid, c, { lamp: 1 }); lid.position.set(0, .6, -.38); cool.add(lid); cool.position.set(1.05, DY, -1.05); cool.rotation.y = .2; cool.scale.setScalar(1.18); dockG.add(cool); }
    let ot = null, landAt = -9, getAt = -9, putAt = -9, clock = 0, rodN = 0, hatN = ""; // chars.js builds whoever sits here, rods.js what it holds, hats.js what it wears
    function setRod(n, drop) { if (n === rodN) return; rodN = n; ot.setRod(n); if (drop) getAt = clock; }
    function setHat(id, drop) { hatN = id || ""; if (ot.hat === hatN) return; ot.setHat(hatN); if (drop && hatN) putAt = clock; }
    function setChar(id, drop) { if (ot && ot.id === id) return; if (ot) ot.free(); ot = DF.makeChar(id, api, rodN, hatN); ot.g.position.set(OX, DY, -.62); ot.g.scale.setScalar(1.06); dockG.add(ot.g); if (drop) landAt = clock; } setChar("otter");

    // ---- float and line
    const bob = new T.Group(); let float = null; function setBob(id) { id = id || ""; if (float && float.want === id) return; if (float) float.free(); float = DF.makeBob(id, api); float.want = id; bob.add(float.g); } setBob(""); const ripple = add(bob, new T.PlaneGeometry(1.2, 1.2), mat("cream", { map: TX.ring, nofog: 1, glow: 1 }), 0, .03, 0, -Math.PI / 2); scene.add(bob);
    const N = 24, lineG = new T.BufferGeometry(); lineG.setAttribute("position", new T.BufferAttribute(new Float32Array((N + 1) * 3), 3));
    /* dark against the bright sky, cream against the land and the water */
    const lineM = new T.ShaderMaterial({ uniforms: { uUp: uv3(), uDown: uv3(), uEye: { value: EYE } }, vertexShader: FLATV, fragmentShader: "varying vec3 vW; uniform vec3 uUp, uDown; uniform float uEye; void main() { gl_FragColor = vec4(vW.y > uEye + .04 ? uUp : uDown, 1.); }" }), line = new T.Line(lineG, lineM); line.frustumCulled = false; line.renderOrder = 6; scene.add(line);

    // ---- treasure chest and nest
    const chestG = new T.Group(), chestLid = new T.Group(); { const b = new Build(); b.add(G.box(1.3, .62, .86), "ochre", [0, .31, 0]); for (const x of [-.45, .45]) b.add(G.box(.16, .65, .9), "deep", [x, .315, 0]); b.add(G.box(1.34, .1, .9), "deep", [0, .6, 0]); put(chestG, b, { sea: 1, pop: .42 }); const c = new Build(); c.add(new T.CylinderGeometry(.45, .45, 1.3, 9, 1, false, 0, Math.PI), "ochre", [0, 0, .43], [0, 0, Math.PI / 2], [.95, 1, 1]); for (const x of [-.45, .45]) c.add(new T.CylinderGeometry(.47, .47, .16, 9, 1, false, 0, Math.PI), "deep", [x, 0, .43], [0, 0, Math.PI / 2], [.95, 1, 1]); c.add(G.box(.28, .32, .08), "yellow", [0, .02, .9], ZERO, 1, { flat: true }); c.add(G.box(.08, .12, .1), "deep", [0, -.02, .91], ZERO, 1, { flat: true }); put(chestLid, c, { sea: 1, pop: .42 }); chestLid.position.set(0, .62, -.43); chestG.add(chestLid); } scene.add(chestG);
    const nestG = new T.Group(), eggMs = []; { const b = new Build(); for (let j = 0; j < 2; j++) for (let i = 0; i < 11; i++) { const a = (i + j * .5) / 11 * TAU; b.add(G.box(.62, .15, .17), (i + j) % 3 ? "ochre" : "brown", [Math.cos(a) * (.82 - j * .06), .09 + j * .15, Math.sin(a) * (.56 - j * .04)], [.1, -a + 1.57 + (i % 2 ? .25 : -.2), (i % 2 ? .16 : -.12)]); } b.add(G.disc(.7, 10), "deep", [0, .1, 0], [-Math.PI / 2, 0, 0], [1, .7, 1], { flat: true }); put(nestG, b, { sea: 1, pop: .2 }); const eg = G.skin([[.01, -.28, .01], [.2, -.22, .2], [.29, -.04, .29], [.25, .17, .25], [.13, .33, .13], [.01, .38, .01]], 10); eg.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(eg.attributes.position.count * 2), 2)); eg.keep = true; for (let i = 0; i < 3; i++) { const e = add(nestG, eg, mat(["blush", "ice", "yellow"][i], { sea: 1, pop: .5 }), (i - 1) * .44, .38, i === 1 ? -.08 : .06); e.rotation.z = (1 - i) * .14; eggMs.push(e); } } scene.add(nestG);

    // ---- places and time
    const tide = DF.tideWorld && DF.tideWorld({ api, U, L, BAND, FLATV, review, water, deep, edge, waterM, edgeM, moon, sun, bed, swarm, bedY, half: () => halfW, hour: () => hour, loc: () => loc });
    const SCENERY = makeScenery({ Build, G, put, add, mat, M, TX, swarm, scene, L, U });
    function place(l) { clear(land); clear(rocksG); ticks = []; SCENERY.land(l, land, ticks); SCENERY.bed(l, rocksG, ticks, bedY); }
    const mixv = (list, w) => { const o = new T.Vector3(); list.forEach((h, i) => { const c = rgb(h); o.x += c[0] * w[i]; o.y += c[1] * w[i]; o.z += c[2] * w[i]; }); return o; };
    /* hour -> how much of day, dusk and night */
    const KEY = [[0, 0, 0, 1], [5, 0, 0, 1], [6.3, 0, 1, 0], [8, 1, 0, 0], [16.6, 1, 0, 0], [18.3, 0, 1, 0], [19, 0, .8, .2], [20.2, 0, 0, 1], [24, 0, 0, 1]];
    function setTime(h) {
      hour = h; if (!loc) return; const key = loc + h.toFixed(2); if (key === tuned) return; tuned = key; let i = 0; while (i < KEY.length - 2 && h >= KEY[i + 1][0]) i++; const k = ease(clamp((h - KEY[i][0]) / (KEY[i + 1][0] - KEY[i][0]), 0, 1)), w = [1, 2, 3].map((j) => lerp(KEY[i][j], KEY[i + 1][j], k)), P = PLACE[loc]; L.day = w[0] + w[1] * .55; L.dusk = w[1]; L.night = w[2];
      for (const s of ["air", "sea"]) { const g = [GRADE.day[s], GRADE.dusk[s], GRADE.night[s]]; U[s + "Mul"].value.copy(mixv(g.map((q) => q[0]), w)); U[s + "Lo"].value.copy(mixv(g.map((q) => q[1]), w)); U[s + "Hi"].value.copy(mixv(g.map((q) => q[2]), w)); U[s + "K"].value = g[0][3] * w[0] + g[1][3] * w[1] + g[2][3] * w[2]; } if (loc === "trench") { U.airMul.value.lerp(vec("#7f97cc"), w[0] * .8); U.airLo.value.lerp(vec("#1a2142"), w[0]); U.airHi.value.lerp(vec("#c0cfe0"), w[0]); U.airK.value += .32 * w[0]; }
      const grade = (hex, s, extra = 1) => { const c = typeof hex === "string" ? vec(hex) : hex, y = c.x * .3 + c.y * .56 + c.z * .14, lo = U[s + "Lo"].value, hi = U[s + "Hi"].value, kk = U[s + "K"].value * extra; return new T.Vector3().copy(c).multiply(U[s + "Mul"].value).lerp(lo.clone().lerp(hi, y), kk); };
      const top = mixv(P.sky.map((s) => s[0]), w), bot = mixv(P.sky.map((s) => s[1]), w); skyM.uniforms.uA.value.copy(top); skyM.uniforms.uB.value.copy(bot); L.sky.copy(top); L.deep.copy(grade(P.sea.deep, "sea")); U.airFog.value.copy(bot);
      const night = (hex) => { const c = vec(hex), y = c.x * .3 + c.y * .56 + c.z * .14, G = GRADE.night.air, n = c.clone().multiply(vec(G[0])).lerp(vec(G[1]).lerp(vec(G[2]), y), G[3]); return c.multiplyScalar(1 - .08 * w[1]).lerp(n, Math.max(w[2], loc === "trench" ? .3 : 0)); }; waterM.uniforms.uA.value.copy(night(P.water[0])).lerp(top, .36 * w[1]); waterM.uniforms.uB.value.copy(night(P.water[1])).lerp(bot, .1 + .56 * w[1] + .14 * w[2]); const S = P.sea; deepM.uniforms.uA.value.copy(grade(S.top, "sea")); deepM.uniforms.uB.value.copy(grade(S.deep, "sea")); U.seaFog.value.copy(grade(S.far, "sea")); floorM.uniforms.uColor.value.copy(vec(S.floor));
      const foam = grade("#feefd6", "air", .7); if (w[2]) foam.lerp(vec("#cfe3dc"), w[2] * .5); edgeM.uniforms.uFoam.value.copy(foam); edgeM.uniforms.uGlow.value.copy(grade(S.top, "sea")).lerp(foam, .32); bubbles.vary.uColor.value.copy(deepM.uniforms.uA.value).lerp(foam, .5); bubbles.vary.uCol2.value.copy(bubbles.vary.uColor.value);
      rayM.uniforms.uColor.value.copy(foam); rayM.uniforms.uOpacity.value = (review ? .07 : .085) * (w[0] + w[1] * .7 + w[2] * .45); stars.visible = w[2] > .3 || loc === "trench";
      // sun and moon travel left to right across the part of the sky that is in frame
      const up = h > 5.6 && h < 19.3, u = up ? (h - 5.6) / 13.7 : ((h + 24 - 19.3) % 24) / 10.3, hw = Math.tan(cam.fov * Math.PI / 360) * 101 * cam.aspect, sx = lerp(-.55, .72, u) * hw, sy = 2.5 + Math.sin(u * Math.PI) * (up ? 17 : 14); sun.visible = up && loc !== "trench"; moon.visible = !up; (up ? sun : moon).position.set(sx, up ? sy : 13 + Math.sin(u * Math.PI) * 6, -89); sun.material.uniforms.uColor.value.copy(mixv(["#f7cf6a", "#f4693a", "#f4693a"], w)); moon.material.uniforms.uColor.value.copy(vec("#fbeccb"));
      waterM.uniforms.uSpark.value.copy(mixv(["#feefd6", "#ffd79a", "#e6e4c8"], w)); waterM.uniforms.uGlint.value.set(sx / 101, .1, up ? .5 * w[1] + .1 * w[0] : .55, .018 + .014 * w[0]);
      const cl = bot.clone().lerp(top, .35); cloudM.uniforms.uColor.value.copy(cl).lerp(mixv(["#fffaf0", "#ffdcb0", "#5f86a0"], w), .72 - .4 * w[2]); cloudM2.uniforms.uColor.value.copy(cl).lerp(mixv(["#fffaf0", "#e99a86", "#5f86a0"], w), .5 - .3 * w[2]);
      lineM.uniforms.uUp.value.copy(mixv(["#481f0f", "#481f0f", "#cfe0dc"], w)); if (loc === "trench") lineM.uniforms.uUp.value.copy(vec("#dfe9dc")); lineM.uniforms.uDown.value.copy(mixv(["#feefd6", "#feefd6", "#cfe0dc"], w));
      const lamp = Math.min(1, w[2] + w[1] * .3 + (loc === "trench" ? .55 : 0)); L.lamp = lamp; burn(); for (const f of ticks) if (f.time) f.time(w); if (tide) tide.time(w, top, bot, sx, up);
    }

    /* The lantern on the dock burns once the first card of the day is answered. Lighting it is a small flare. */
    let lit = 1, litTo = 1, litAt = 0; function burn(t) {
      let pop = 0; if (t != null && litAt) { if (litAt < 0) litAt = t; const u = t - litAt; lit = litTo ? clamp(u / .35, 0, 1) : 0; pop = litTo ? Math.sin(clamp(u / 1.5, 0, 1) * Math.PI) : 0; if (u > 1.5) litAt = 0; } const lamp = L.lamp || 0, k = Math.max(.01, lit);
      flame.material.uniforms.uColor.value.copy(vec("#7d6650")).lerp(vec("#e8cf9a").lerp(vec("#ffe08a"), Math.max(lamp, pop)), lit); flame.scale.set(1 + pop * .5, lerp(.55, 1, lit) + pop * .35, 1 + pop * .5); halo.visible = halo2.visible = (lamp > .05 && lit > 0) || pop > .02; halo.scale.setScalar(k * (1 + pop * .7)); halo2.scale.setScalar(k * (1 + pop * .5));
    }
    function setLamp(on, show) { const v = on ? 1 : 0; if (v === litTo && !show) return; litTo = v; if (show) { lit = 0; litAt = -1; } else { lit = v; litAt = 0; burn(); } }

    // ---- size and camera
    let dockX = null;
    function aim() {
      cam.fov = VIEW.fov; cam.aspect = W / H; cam.position.set(0, EYE, DIST); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = -VIEW.shift; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
      viewH = Math.tan(cam.fov * Math.PI / 360) * DIST * 2; halfW = viewH / 2 * cam.aspect; edgeM.uniforms.uPx.value = viewH / H; skyM.uniforms.uY.value = (1 + VIEW.shift) / 2; const dx = dockX == null ? -halfW : dockX; dockG.position.x = dx; U.uLamp.value.x = dx + 1.3; U.uLamp.value.y = DY + 1.8; U.uLamp.value.z = -1.4;
    }
    /* o.dockX puts the left end of the dock somewhere other than the left edge of the view */
    function resize(w, h, o = {}) {
      W = w; H = h; dockX = o.dockX == null ? null : o.dockX; R.setSize(w, h, false); aim();
      nestG.position.set(-halfW + 2.35, bedY(-halfW + 2.35) + .05, -1.1); chestG.position.set(halfW * .8, bedY(halfW * .8) + .1, -.9); bubbles.vary.uMin.value.x = -halfW * 1.3; bubbles.vary.uMax.value.x = halfW * 1.3; layDecor(); tuned = ""; setTime(hour);
    }
    /* choose what is in view at z = 0, from one height to another. Cheap enough to animate. */
    function frame(top, bottom) { lens(top, bottom); aim(); }
    const ray = new T.Vector3(), pj = new T.Vector3();
    /* a point on the plane at depth z that shows up at the given fraction of the view */
    function at(fx_, fy, z, out) { ray.set(fx_ * 2 - 1, 1 - fy * 2, .5).unproject(cam).sub(cam.position); const k = (z - cam.position.z) / ray.z; return (out || new T.Vector3()).copy(cam.position).addScaledVector(ray, k); }
    function project(v) { pj.copy(v).project(cam); return [(pj.x + 1) / 2, (1 - pj.y) / 2]; }

    /* Big pieces stand in a row at the back, small ones in front, each row spread evenly from the dock to the right edge. The newest win
       when there are more than fit: ROOM() of them. Sorted by a fixed order, so things only move over when something new comes in. */
    let decor = []; const WIDE = { whale: 5.6, dino: 4, lantern: 3.5, organ: 3.4, ship: 3.6, castle: 2.8, arch: 2.9, lighthouse: 2.4, throne: 3, observatory: 3, grass: 2.2, clock: 2.4, music: 2.4, skull: 2.7, telescope: 2.2, globe: 1.9, lamp: 2.6 }, ORDER = "ship lighthouse dino arch throne lantern castle organ observatory whale coral globe cards music brain skull clock telescope lamp grass".split(" "), ROOM = () => (halfW > 9 ? 10 : halfW > 7 ? 8 : 5);
    function layDecor() {
      clear(decorG); decorTicks = []; const list = decor.slice(-ROOM()), big = DF.BIGDECOR || new Set(), base = .9 * Math.min(1, halfW / 9 + .1), slim = halfW < 7; // in a small window the dock takes the left half
      for (const [row, z, a, b, size] of [[list.filter((d) => big.has(d)), -5.2, slim ? -.04 : -.38, .97, 1], [list.filter((d) => !big.has(d)), -2.7, slim ? -.02 : -.33, .74, .84]]) {
        row.sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q)); const wide = halfW * (12 - z) / 12, from = a * wide, span = (b - a) * wide, sum = row.reduce((n, d) => n + (WIDE[d] || 2.3), 0) * base * size, k = size * clamp(span / sum, .74, 1), gap = (span - sum * k / size) / row.length; let x = from;
        row.forEach((id, i) => { const g = new T.Group(), wd = (WIDE[id] || 2.3) * base * k, X = x + gap / 2 + wd / 2, Z = z - (row.length > 3 && i % 2 ? .95 : 0); x += wd + gap; DECOR[id](g, decorTicks); g.position.set(X, bedY(X) + .04, Z); g.scale.setScalar(base * k); decorG.add(g); });
      }
    }

    // ---- motion
    const tipW = new T.Vector3(), endW = new T.Vector3();
    function pose(o, t) { clock = t; const u = (t - landAt) / .42; o.land = u >= 0 && u < 1 ? (1 - u * u) : u < 1.7 && u >= 1 ? Math.sin((u - 1) / .7 * Math.PI) * .07 : 0; const g = (t - getAt) / .5; o.get = g >= 0 && g < 1 ? 1 - g * g : 0; const h = (t - putAt) / .36; o.put = h >= 0 && h < 1 ? 1 - h * h : 0; ot.pose(o, t); lid.rotation.x = -(o.lid || 0) * 1.1; }
    function castLine(t, slack) { ot.tipWorld(tipW); endW.copy(bob.position); endW.y += float.top; const p = lineG.attributes.position.array; for (let i = 0; i <= N; i++) { const k = i / N; p[i * 3] = lerp(tipW.x, endW.x, k); p[i * 3 + 1] = lerp(tipW.y, endW.y, k) - Math.sin(k * Math.PI) * slack * (.75 + .5 * k) + Math.sin(t * 1.4 + k * 5) * .02 * slack; p[i * 3 + 2] = lerp(tipW.z, endW.z, k); } lineG.attributes.position.needsUpdate = true; }
    function draw(t) {
      U.uTime.value = t; float.pose(t); for (const f of ticks) f(t); for (const f of decorTicks) f(t); if (tide) tide.tick(t); if (lit < 1 || litAt) burn(t); U.uLamp.value.w = L.lamp * lit * (.95 + Math.sin(t * 7) * .02 + Math.sin(t * 3.1) * .03); lampG.rotation.z = Math.sin(t * .9) * .05;
      for (let i = 0; i < clouds.length; i++) clouds[i].position.x = ((i * 41 + 20 + t * (.35 + i * .1)) % 164) - 82; for (const m of rays) m.position.x = m.fx * halfW * 1.35 + 1.5 + Math.sin(t * .16 + m.i * 1.7) * .7;
      const u = t * .45 % 1; ripple.scale.setScalar(.55 + u * .9); ripple.visible = u < .82; motes.flush(t); R.render(scene, cam);
    }
    Object.defineProperties(this, { halfW: { get: () => halfW }, size: { get: () => [W, H] }, ot: { get: () => ot }, rod: { get: () => rodN }, rise: { get: () => U.uRise.value }, room: { get: ROOM }, hat: { get: () => hatN }, bobber: { get: () => float.want } });
    return Object.assign(this, api, { at, project, draw, resize, frame, setTime, pose, castLine, bob, ripple, swimG, fx, nestG, eggMs, chestG, chestLid, cool, tide, setLamp, setChar, setRod, setHat, setBob, dockG, bedY, waveY, swarm, L,
      setLoc(l) { if (l === loc) return; loc = l; place(l); tuned = ""; setTime(hour); }, setDecor(list) { const k = list.join(); if (k === decor.join()) return; decor = list.filter((d) => DECOR[d]); layDecor(); } });
  }
  DF.World = World;

  // ====================================================================== textures
  function paintTextures() {
    const cloud = (list, base) => tex(128, 52, (c) => { c.fillStyle = "#fff"; for (const [x, y, r] of list) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.clearRect(0, base, 128, 52); hard(c, 128, 52); });
    return {
      ring: tex(64, 64, (c) => { c.strokeStyle = "#fff"; c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 28, 0, TAU); c.stroke(); hard(c, 64, 64); }),
      bubble: tex(15, 15, (c) => { c.strokeStyle = HEX.cream; c.lineWidth = 1.2; c.beginPath(); c.arc(7.5, 7.5, 6.6, 0, TAU); c.stroke(); c.fillStyle = HEX.amber; c.beginPath(); c.arc(7.5, 7.5, 3.9, 0, TAU); c.fill(); hard(c, 15, 15); c.fillStyle = HEX.yellow; c.fillRect(6, 5, 2, 4); c.fillStyle = HEX.cream; c.fillRect(4, 3, 2, 1); c.fillRect(3, 4, 1, 2); }),
      heart: tex(9, 8, (c) => { c.fillStyle = HEX.red; for (const [x, y, w] of [[1, 0, 3], [5, 0, 3], [0, 1, 9], [0, 2, 9], [0, 3, 9], [1, 4, 7], [2, 5, 5], [3, 6, 3], [4, 7, 1]]) c.fillRect(x, y, w, 1); c.fillStyle = HEX.blush; c.fillRect(2, 1, 1, 2); }),
      star: tex(7, 7, (c) => { c.fillStyle = HEX.white; c.fillRect(3, 0, 1, 7); c.fillRect(0, 3, 7, 1); c.fillRect(2, 2, 3, 3); }),
      note: tex(160, 104, (c) => { c.fillStyle = HEX.white; c.fillRect(0, 0, 160, 104); c.fillStyle = HEX.red; c.fillRect(0, 17, 160, 9); c.fillStyle = HEX.ice; for (const y of [44, 64, 84]) c.fillRect(14, y, y === 84 ? 80 : 132, 8); }),
      quiz: tex(160, 104, (c) => { c.fillStyle = HEX.white; c.fillRect(0, 0, 160, 104); c.fillStyle = HEX.red; c.fillRect(0, 10, 160, 9); c.strokeStyle = HEX.navy; c.lineWidth = 12; c.beginPath(); c.moveTo(62, 46); c.bezierCurveTo(62, 22, 102, 24, 98, 46); c.bezierCurveTo(96, 58, 80, 58, 80, 72); c.stroke(); c.fillStyle = HEX.navy; c.fillRect(73, 82, 14, 13); }),
      maze: tex(256, 160, (c) => { c.fillStyle = "#d9808c"; c.fillRect(0, 0, 256, 160); c.strokeStyle = "#a8485f"; c.lineWidth = 11; c.lineCap = "round"; for (const p of [[128, -4, 128, 60], [128, 86, 128, 170]]) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); } for (const s of [-1, 1]) for (const [x, y, w, h] of [[34, 30, 30, 26], [38, 84, 26, 22], [40, 134, 34, 18], [92, 62, 22, 28], [96, 118, 22, 24]]) { c.beginPath(); c.moveTo(128 + s * (x - w * .5), y - h * .5); c.bezierCurveTo(128 + s * (x + w), y - h, 128 + s * (x + w), y + h * .3, 128 + s * x, y + h * .4); c.stroke(); } }),
      moon: tex(64, 64, (c) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(32, 32, 27, 0, TAU); c.fill(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(43, 25, 23, 0, TAU); c.fill(); c.globalCompositeOperation = "source-over"; hard(c, 64, 64); }),
      cloud: cloud([[24, 38, 14], [44, 28, 18], [70, 24, 22], [94, 34, 16], [110, 42, 11]], 46), cloud2: cloud([[18, 44, 10], [36, 36, 13], [60, 30, 16], [84, 38, 12], [104, 42, 13], [120, 46, 7]], 47),
    };
  }
  // ====================================================================== seabed decor
  function makeDecor({ mat, M, add, put, TX }) {
    const sea = { sea: 1, pop: .42 }, blade = (b, x, z, h, w, col, lean) => { const n = 5, o = [x, 0, z]; b.origin = o; const at = (i, s) => { const k = i / n; return [x + Math.sin(k * 2.6 + lean * 3) * .16 + lean * k * k * .6 + s * w * (1 - k * k) * .5, k * h, z]; }; for (let i = 0; i < n; i++) { const a = at(i, -1), c = at(i, 1), d = at(i + 1, 1), e = at(i + 1, -1); b.tri([a, c, d, a, d, e], col, { sway: 1 }); } b.origin = null; };
    return {
      grass(g) { const b = new Build(); [[-.95, 1.5, -1], [-.6, 2.5, -.5], [-.25, 1.9, .5], [.1, 3.1, -.15], [.42, 2.2, .7], [.72, 2.7, .35], [1.05, 1.6, 1]].forEach(([x, h, l], i) => blade(b, x, i % 2 ? .12 : -.12, h, .34, i % 2 ? "#5f9a56" : "#8fae4a", l * .8)); put(g, b, { ...sea, sway: .07 }); },
      coral(g) { const b = new Build(), c = "#dc6a5a", o = { dark: "#b84a4c", cut: -.15 }, tip = (p, r) => b.add(G.sph(r, 7, 5), "#f4b79a", p, ZERO, 1, { flat: true }); b.bone([[0, -.1, 0], [0, .6, 0], [-.08, 1.25, 0], [.02, 1.95, 0]], .27, .15, c, 7, o); b.bone([[-.02, .45, 0], [-.55, .75, .05], [-.72, 1.5, .05]], .18, .14, c, 7, o); b.bone([[.02, .65, 0], [.52, .95, -.05], [.7, 1.75, -.05]], .18, .14, c, 7, o); b.bone([[.5, .92, 0], [.98, 1.05, .1], [1.1, 1.35, .1]], .14, .12, c, 7, o); tip([.02, 2, 0], .19); tip([-.72, 1.54, .05], .18); tip([.7, 1.8, -.05], .18); tip([1.1, 1.4, .1], .16); put(g, b, sea); },
      cards(g) { const q = (map, x, y, z, ry, rz, rx) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); add(p, new T.PlaneGeometry(1.6, 1.04), mat("#ffffff", { map, ...sea, pop: .55 })); const b = new Build(); b.add(G.box(1.66, 1.1, .04), "silver", [.02, -.03, -.05], ZERO, 1, { flat: true }); put(p, b, sea); g.add(p); }; q(TX.note, -.62, .62, -.35, .12, .3, -.2); q(TX.quiz, .5, .5, .1, -.1, -.16, -.16); },
      lamp(g) { const b = new Build(); const c = "red"; b.add(G.cyl(.5, .58, .2, 9), c, [0, .1, 0]); b.bone([[0, .15, 0], [-.42, 1.15, 0]], .085, .085, "deep", 5, { flat: true }); b.bone([[-.42, 1.15, 0], [.3, 2, 0]], .085, .085, "deep", 5, { flat: true }); b.add(G.sph(.14, 7, 5), c, [-.42, 1.15, 0]); b.add(G.cyl(.16, .58, .66, 9, true), c, [.52, 1.92, 0], [0, 0, .62]); put(g, b, sea); add(g, G.sph(.24, 8, 6), M("#ffe08a", { glow: 1, nofog: 1 }), .68, 1.7, 0); const l = add(g, new T.BufferGeometry(), M("#ffe08a", { glow: 1, opacity: .2, nofog: 1 })), v = [.3, 1.5, .1, 1.1, 1.95, .1, 2.6, .02, .3, .3, 1.5, .1, 2.6, .02, .3, .5, .02, .3]; l.geometry.setAttribute("position", new T.Float32BufferAttribute(v, 3)); l.geometry.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(12), 2)); l.renderOrder = 4; },
      brain(g) { const geo = G.skin([[1.08, 0, .86], [1.2, .26, .96], [1.1, .7, .88], [.78, 1.04, .62], [.36, 1.2, .3], [.01, 1.24, .01]], 14), p = geo.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 2.5 + .5; uv[i * 2 + 1] = clamp((p.getY(i) + .06 - p.getZ(i) * .06) / 1.36, 0, 1); } geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); add(g, geo, mat("#ffffff", { map: TX.maze, ...sea })); const b = new Build(); b.add(G.cyl(1.0, 1.15, .16, 12), "#a8485f", [0, .02, 0], ZERO, [1, 1, .82], { flat: true }); put(g, b, sea); },
      castle(g) { const b = new Build(), S = "sand", o = { cut: .1, dark: "#cfa468" }, tower = (x, z, r, h) => { b.add(G.cyl(r * .94, r, h, 8), S, [x, h / 2, z], ZERO, 1, o); b.add(G.cyl(r * 1.18, r * 1.1, .2, 8), S, [x, h + .08, z], ZERO, 1, { flat: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; b.add(G.box(.23, .22, .2), S, [x + Math.sin(a) * r * .98, h + .27, z + Math.cos(a) * r * .98], [0, a, 0], 1, o); } }; b.add(G.cyl(1.35, 1.6, .24, 10), "tan", [0, .1, 0], ZERO, [1, 1, .7], { flat: true }); b.add(G.box(1.9, .95, .6), S, [0, .5, 0], ZERO, 1, o); tower(-.95, .05, .42, 1.25); tower(.95, .05, .42, 1.25); tower(0, -.3, .5, 2); const D = "#7a4a20"; b.add(G.box(.44, .46, .06), D, [0, .4, .32], ZERO, 1, { flat: true }); b.add(G.disc(.22, 8), D, [0, .63, .355], ZERO, 1, { flat: true }); for (const [x, y, z] of [[-.95, .95, .48], [.95, .95, .48], [0, 1.55, .22]]) b.add(G.box(.13, .26, .04), D, [x, y, z], ZERO, 1, { flat: true }); b.bone([[0, 2.2, -.3], [0, 3, -.3]], .045, .045, "deep", 4, { flat: true }); b.tri([[.02, 3, -.3], [.66, 2.8, -.3], [.02, 2.56, -.3]], "red"); put(g, b, sea); },
      ship(g) { const b = new Build(), a = "white", c = "#e3d3b6", d = "#c3ae8e", s = 1.18; b.base.makeRotationFromEuler(new T.Euler(.05, -.12, -.17)).setPosition(0, .1, 0); b.origin = [0, 0, 0]; const P = (x, y, z = 0) => [x * s, y * s, z]; // a folded paper boat, sunk and tipped over
        b.tri([P(-.72, .5, -.05), P(0, 1.72, -.05), P(0, .4, -.05)], a); b.tri([P(0, .4, -.05), P(0, 1.72, -.05), P(.72, .5, -.05)], d); b.tri([P(-1.62, 1.02), P(-.86, 0, .3), P(0, .62, .42)], a); b.tri([P(-.86, 0, .3), P(.86, 0, .3), P(0, .62, .42)], c); b.tri([P(.86, 0, .3), P(1.62, 1.02), P(0, .62, .42)], a); b.tri([P(-1.62, 1.02), P(0, .62, .42), P(-.72, .66, 0)], c); b.tri([P(1.62, 1.02), P(0, .62, .42), P(.72, .66, 0)], d); b.tri([P(-.02, 1.72, 0), P(.02, 1.72, 0), P(.3, 2.0, 0)], a); put(g, b, sea); b.base.identity(); },
      arch(g, tick) { const b = new Build(), n = 13; for (let i = 0; i < n; i++) { const a = i / n * TAU + .1; b.add(G.box(.52, .66, .5), i % 2 ? "#b9a6bd" : "#a48fb0", [Math.cos(a) * 1.28, 1.55 + Math.sin(a) * 1.28, 0], [0, 0, a], 1, { dark: i % 2 ? "#8b769a" : "#7a6590", cut: -.1 }); } for (const [x, w, y] of [[0, 2.3, .1], [0, 1.7, .28]]) b.add(G.box(w, .2, .9), "#8b769a", [x, y, .05], ZERO, 1, { dark: "#6e5a80" }); put(g, b, sea); add(g, G.disc(1.06, 18), M("#33305e", { sea: 1, pop: .75 }), 0, 1.55, -.05); const m = add(g, new T.PlaneGeometry(1.36, 1.36), mat("#ffe9ae", { map: TX.moon, glow: 1, nofog: 1 }), 0, 1.55, .02), sw = new Build(); for (const [x, y] of [[.42, .5], [-.62, .42], [.62, -.12], [.3, -.6]]) sw.add(G.box(.09, .09, .02), "#ffe9ae", [x, 1.55 + y, .02], ZERO, 1, { flat: true }); put(g, sw, { glow: 1, nofog: 1 }); if (tick) tick.push((t) => { m.position.y = 1.55 + Math.sin(t * .8) * .05; m.rotation.z = Math.sin(t * .5) * .08; }); },
    };
  }

  // ====================================================================== the six places
  function makeScenery({ Build, G, put, add, mat, M, TX, swarm, scene, L, U }) {
    // ---- pieces
    function canopy(b, x, y, z, w, h, col, dark, r) { const n = 9, a = r() * 6, k = Array.from({ length: n * 6 }, () => r()); b.add(G.skin([[.02, h, .02], [w * .5, h * .88, w * .5], [w * .86, h * .55, w * .82], [w, h * .12, w * .95], [w * .97, -h * .12, w * .92]], n, (j, i) => [1 + (k[i + (j > 2 ? 27 : j * n)] - .5) * .2, j === 4 ? (i % 2 ? -h * .2 : .04) * (.6 + k[i]) : (k[i + j * n] - .5) * h * .1]), (q, c, i) => (i % 9 === 4 && i > 40 ? dark : col), [x, y, z], [0, a, 0]); b.add(G.skin([[w * .93, -h * .02, w * .88], [.1, h * .12, .1]], n), dark, [x, y, z], [0, a, 0], 1, { flat: true, dark }); }
    function tree(b, x, z, s, col, seed, y, o = {}) { const r = rng(seed), bark = o.bark || (seed % 2 ? "bark" : "deep"), dk = shadeOf(col), h = o.h || 3.2; b.at(x, y, z, s, r() * 6); b.add(G.skin([[.85, -.1, .8], [.5, .3, .5], [.38, 1.2, .38, .05], [.32, h * .72, .32, -.06], [.5, h + .2, .5]], 7), bark, ZERO, ZERO, 1, { flat: true }); b.bone([[0, h * .5, 0], [.75, h * .82, .15], [1.15, h * 1.02, .2]], .2, .13, bark, 5, { flat: true }); canopy(b, 0, h, 0, 2.1, 1.75, col, dk, r); if (!o.one) canopy(b, 1.5, h - .25, .5, 1.15, .95, o.col2 || col, o.col2 ? shadeOf(o.col2) : dk, r); b.at(0, 0, 0); }
    function pine(b, x, z, s, y, col = "forest", dk) { b.at(x, y, z, s, x); b.add(G.cyl(.2, .3, 1.1, 5), "deep", [0, .4, 0], ZERO, 1, { flat: true }); for (let i = 0; i < 5; i++) { const w = 1.36 - i * .24, q = 1.05 + i * .72; b.add(G.skin([[w, 0, w], [w * .34, .98, w * .34]], 8, (j, k) => [1, j ? 0 : k % 2 ? -.2 : .04]), col, [0, q, 0], [0, i * .5, 0], 1, { flat: true }); b.add(G.skin([[w * .96, .02, w * .96], [.1, .2, .1]], 8), dk || shadeOf(col), [0, q, 0], [0, i * .5, 0], 1, { flat: true }); } b.add(G.cone(.42, .8, 7), col, [0, 4.98, 0], ZERO, 1, { flat: true }); b.at(0, 0, 0); }
    function rock(b, x, y, z, s, seed, col = "greyL", o) { b.origin = [x, y, z]; b.add(G.rough(G.ball(1, 0), .5, seed), col, [x, y, z], [seed, seed * 2, 0], [s * 1.25, s * .8, s], { cut: .25, ...o }); b.origin = null; }
    function bush(b, x, y, z, s, a = "moss", c = "lime", seed = 1) { const r = rng(seed), o = [x, y, z]; b.origin = o; for (let i = 0; i < 26; i++) { const k = i / 25, t = (k - .5) * 2.7 + (r() - .5) * .3, l = s * (.85 + r() * .4) * (1 - Math.abs(t) * .1), w = .17 * s, X = x + (k - .5) * s * .9, tx = X + Math.sin(t) * l * 1.05, ty = y + Math.cos(t) * l * .95, zz = z + (i % 3) * .1, px = Math.cos(t) * w, py = -Math.sin(t) * w; b.tri([[X - px * .7, y - .05, zz], [X + Math.sin(t) * l * .55 - px, y + Math.cos(t) * l * .55 - py, zz], [tx, ty, zz], [X - px * .7, y - .05, zz], [tx, ty, zz], [X + Math.sin(t) * l * .55 + px, y + Math.cos(t) * l * .55 + py, zz]], i % 3 === 1 ? c : a, { sway: 0 }); } b.origin = null; }
    function tuft(b, x, y, z, s, col = "olived") { b.origin = [x, y, z]; for (const [d, h] of [[-.3, .55], [-.08, .9], [.14, .75], [.36, .45]]) b.tri([[x + d * .3 * s - .05 * s, y, z], [x + d * .3 * s + .05 * s, y, z], [x + d * s, y + h * s, z]], col); b.origin = null; }
    function mushroom(b, x, y, z, s, col) { b.at(x, y, z, s); b.add(G.cyl(.13, .17, .5, 7), "cream", [0, .24, 0], ZERO, 1, { flat: true }); b.add(G.skin([[.46, 0, .46], [.42, .16, .42], [.24, .34, .24], [.01, .4, .01]], 9), col, [0, .46, 0], ZERO, 1, { flat: true }); for (const [a, c] of [[-.16, .2], [.14, .12], [.02, .3]]) b.add(G.disc(.065, 6), "cream", [a, .46 + c * .9, .44 - c * .5], ZERO, 1, { flat: true }); b.at(0, 0, 0); }
    /* an island: a flat top in two close greens, dirt sides with long jagged grass teeth, and a foam line */
    function bank(g, b, pts, top, o = {}) {
      const c = { top: "olive", fleck: "#7d820f", side: "bark", deep: "maroon", teeth: "olive", foam: "cream", ...o }, r = rng(pts.length * 31 + (pts[0][0] * 7 | 0)), sh = new T.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1]))); const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const near = Math.max(...pts.map((p) => p[1])); b.origin = [0, top, near - 1]; b.add(new T.ShapeGeometry(sh), c.top, [0, top, 0], [-Math.PI / 2, 0, 0], 1, { flat: true });
      const inside = (x, z) => { let k = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, d] = pts[i], [e, f] = pts[j]; if ((d > z) !== (f > z) && x < (e - a) * (z - d) / (f - d) + a) k = !k; } return k; }; for (let i = 0; i < 260; i++) { const x = cx + (r() - .5) * 60, z = near - r() * r() * 14, s = .3 + r() * .8; if (!inside(x, z) || !inside(x + s, z - .2) || !inside(x - s, z)) continue; b.tri([[x - s, top + .012, z], [x + s * .8, top + .012, z - s * .25], [x + s * .1, top + .012, z - s * .7]], c.fleck); }
      for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length], dx = B[0] - A[0], dz = B[1] - A[1], Ln = Math.hypot(dx, dz); let nx = -dz / Ln, nz = dx / Ln; if (nx * ((A[0] + B[0]) / 2 - cx) + nz * ((A[1] + B[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; } if (nz < -.75) continue; const at = (k, y, out) => [A[0] + dx * k + nx * out, y, A[1] + dz * k + nz * out]; b.origin = [(A[0] + B[0]) / 2, 0, Math.min(near, (A[1] + B[1]) / 2)];
        b.tri([at(0, top, 0), at(0, -.3, .08), at(1, -.3, .08), at(0, top, 0), at(1, -.3, .08), at(1, top, 0)], c.side); let u = 0; if (c.teeth) while (u < Ln) { const w = .34 + r() * .42, l = Math.min(top * .92, .22 + r() * .62), k0 = (u - .06) / Ln, k1 = Math.min(1, (u + w) / Ln); b.tri([at(k0, top + .01, .05), at((k0 + k1) / 2, top - l, .1), at(k1, top + .01, .05)], c.teeth); if (c.deep && r() < .3) { const q = (u + w * 1.02) / Ln, y = top * .34, s = .05; if (q < .98) b.tri([at(q - s / Ln, y, .09), at(q, y - .12, .09), at(q + s / Ln, y, .09), at(q - s / Ln, y, .09), at(q + s / Ln, y, .09), at(q, y + .12, .09)], c.deep); } u += w * .86; }
        if (c.foam) { u = 0; while (u < Ln) { const w = .5 + r() * 1.1, t = .16 + r() * .16, k1 = Math.min(1, (u + w) / Ln); b.tri([at(u / Ln, .035, 0), at(k1, .035, 0), at(k1, .035, t), at(u / Ln, .035, 0), at(k1, .035, t), at(u / Ln, .035, t)], c.foam); u += w; } } }
      b.origin = null; return inside;
    }
    const foamRing = (b, x, z, r) => { b.origin = [x, 0, z]; b.add(new T.RingGeometry(r * .8, r, 10), "cream", [x, .03, z], [-Math.PI / 2, 0, 0], [1.25, 1, 1], { flat: true }); b.origin = null; };
    const stone = (b, x, z, s, seed, col) => { foamRing(b, x, z, s * 1.25); rock(b, x, .1 * s, z, s, seed, col); };

    // ---- above the water
    const LANDS = {
      pond(g, b, r, ticks) {
        bank(g, b, [[-34, -4.6], [-6.4, -5], [-3.4, -7], [-1.6, -10.5], [-3.4, -17], [-34, -19]], .85); bank(g, b, [[6.4, -11.5], [9.4, -7.6], [14, -5.8], [40, -6], [40, -24], [9, -23], [5.6, -16]], .85); bank(g, b, [[-60, -34], [-8, -33], [2, -35], [20, -32], [60, -34], [60, -48], [-60, -48]], 1.3);
        tree(b, -14.6, -7.4, 1.75, "ochre", 4, .8, { col2: "ochre" }); tree(b, -8.2, -13.5, 1.15, "lime", 9, .8); tree(b, -21, -14, 1.3, "lime", 12, .8); tree(b, 14.6, -8.6, 1.7, "lime", 23, .8, { col2: "ochre" }); tree(b, 9.6, -15.5, 1.05, "ochre", 31, .8); tree(b, 21, -13, 1.5, "ochre", 8, .8); tree(b, 17.5, -19, 1.1, "moss", 14, .8);
        for (let i = 0; i < 17; i++) tree(b, -46 + i * 5.8 + r() * 2.4, -37 - r() * 8, 1.35 + r() * .55, ["moss", "ochre", "lime", "ochre"][i % 4], i + 40, 1.2, { one: i % 2 }); pine(b, 1.8, -38, 1.75, 1.2); pine(b, -16, -39, 1.5, 1.2); pine(b, 25, -37, 1.8, 1.2);
        bush(b, -5.2, .8, -7.2, .95, "moss", "lime", 3); bush(b, -11, .8, -5.8, 1.2, "moss", "lime", 5); bush(b, 11.6, .8, -8, 1.15, "moss", "lime", 6); bush(b, 18.4, .8, -7.2, 1.3, "moss", "lime", 7); rock(b, 9.2, .95, -9, .5, 9); rock(b, -3.6, .9, -8.8, .42, 5);
        mushroom(b, 12.9, .82, -7, 1.35, "crimson"); mushroom(b, 13.8, .82, -7.5, .95, "tealM"); mushroom(b, -4.3, .82, -6.4, .9, "crimson"); for (const [x, z] of [[-9, -5.4], [-6.8, -6.4], [10.3, -7.6], [16, -6.4], [-2.6, -10]]) tuft(b, x, .84, z, 1.1);
        // cattails and lily pads
        for (let i = 0; i < 8; i++) { const x = 7.1 + i * .34 + r() * .2, z = -9.6 + Math.abs(i - 3) * .3, h = 1.3 + r() * 1.1; b.origin = [x, 0, z]; b.tri([[x - .04, -.1, z], [x + .05, -.1, z], [x + .02, h, z]], "moss", { sway: .3 }); if (i % 2) b.add(G.cyl(.09, .09, .46, 5), "bark", [x + .02, h, z], ZERO, 1, { flat: true, sway: .3 }); } b.origin = null;
        for (const [x, z, s, a] of [[1.2, -4.2, .62, 1], [2.7, -5.2, .5, 3], [3.4, -3.6, .42, 5], [6.4, -4.4, .7, 2], [7.9, -3.4, .5, 4]]) { b.origin = [x, 0, z]; b.add(new T.CircleGeometry(s, 9, a, 5.5), "moss", [x, .05, z], [-Math.PI / 2, 0, 0], [1.25, 1, 1], { flat: true }); } b.add(G.sph(.2, 7, 4), "pink", [6.5, .2, -4.4], ZERO, [1.2, .8, 1], { flat: true }); b.add(G.cone(.16, .24, 5), "blush", [6.5, .38, -4.4], ZERO, 1, { flat: true }); b.origin = null;
        const leaves = swarm(12, { min: [-16, .4, -9], max: [18, 8, -3], vel: [-.35, -.5, 0], wob: .5, size: 2.6, color: "#b07736", color2: "#a49f2e", seed: 9 }); g.add(leaves);
      },
      river(g, b, r, ticks) {
        // grey mountains, a rust cliff with a waterfall, dark pines
        const mount = (x, z, w, h, c, s, snow) => { b.origin = [x, 0, z]; b.tri([[x - w, 0, z], [x + w * .25, 0, z], [x - w * .05, h, z]], c); b.tri([[x + w * .25, 0, z], [x + w, 0, z], [x - w * .05, h, z]], s); if (snow) { b.tri([[x - w * .05, h, z + .1], [x - w * .335, h * .7, z + .1], [x - w * .2, h * .76, z + .1], [x - w * .05, h, z + .1], [x - w * .2, h * .76, z + .1], [x - w * .1, h * .64, z + .1], [x - w * .05, h, z + .1], [x - w * .1, h * .64, z + .1], [x + w * .045, h * .7, z + .1]], "#f7f3e2"); b.tri([[x - w * .05, h, z + .1], [x + w * .045, h * .7, z + .1], [x + w * .12, h * .8, z + .1], [x - w * .05, h, z + .1], [x + w * .12, h * .8, z + .1], [x + w * .24, h * .72, z + .1]], "#cfd9d2"); } };
        const far = new Build(), bb = b; b = far; mount(-6, -86, 24, 17, "#9fb0a8", "#87a09c", 1); mount(26, -84, 22, 13, "#a9b8ae", "#92a8a2", 1); mount(-38, -85, 20, 11, "#a9b8ae", "#92a8a2"); mount(10, -80, 16, 8, "#8fa69c", "#7d978f"); put(g, far, { nofog: 1 }); b = bb;
        bank(g, b, [[-34, -5], [-6, -5.4], [-3.6, -7.6], [-2.2, -13], [-5, -20], [-34, -22]], 1, { top: "#5f6d1c", fleck: "#6a7820", teeth: "#5f6d1c" }); bank(g, b, [[8.4, -10.5], [11.5, -7.4], [16, -6.2], [40, -6.6], [40, -18], [9, -17]], 1, { top: "#5f6d1c", fleck: "#6a7820", teeth: "#5f6d1c" }); bank(g, b, [[-60, -31], [-1, -30], [1.6, -31], [7.4, -31], [10, -30], [60, -31], [60, -46], [-60, -46]], 4.4, { top: "#5f6d1c", fleck: "#6a7820", teeth: "#5f6d1c" });
        const fall = mat("#ffffff", { map: fallTex(), rx: 1, ry: 1 }), fm = add(g, new T.PlaneGeometry(5.2, 4.7), fall, 4.5, 2.2, -29.9); ticks.push((t) => { fall.uniforms.uUv.value.w = t * .45 % 1; }); for (let i = 0; i < 9; i++) { const x = 1.5 + i * .75; b.origin = [4.5, 0, -29]; b.add(G.ball(.55 + r() * .3, 1), "cream", [x, .15, -29.3 + r() * .4], ZERO, 1, { flat: true }); } b.origin = null;
        for (let i = 0; i < 13; i++) pine(b, -52 + i * 4 + r(), -34 - r() * 5, 1.25 + r() * .8, 4.3, i % 3 ? "forest" : "#54683a"); for (let i = 0; i < 9; i++) pine(b, 11 + i * 4 + r(), -34 - r() * 5, 1.25 + r() * .8, 4.3, i % 3 ? "forest" : "#54683a");
        pine(b, -14.8, -8, 1.95, .95, "forest"); pine(b, -10.2, -12, 1.35, .95, "#54683a"); pine(b, -19, -12, 1.8, .95, "#54683a"); pine(b, -5.4, -15, 1.1, .95); pine(b, 13.4, -9.6, 1.5, .95); pine(b, 17.6, -8.2, 2, .95, "#54683a"); pine(b, 22, -11, 1.7, .95); pine(b, 11, -14, 1.05, .95, "#54683a");
        stone(b, 5.4, -6.6, .85, 13); stone(b, 7.4, -9, .6, 4, "silver"); stone(b, .4, -9.5, .7, 8); stone(b, 2.6, -13.5, .9, 17, "silver"); rock(b, -4.6, 1.1, -7, .5, 3); rock(b, 12.4, 1.1, -7.9, .6, 9); bush(b, -11.4, .95, -6, 1, "#6a7820", "moss", 4); bush(b, 14.9, .95, -7, 1.05, "#6a7820", "moss", 8); for (const [x, z] of [[-7.6, -6], [-5.2, -6.4], [10.8, -8.6], [19, -7]]) tuft(b, x, .99, z, 1.1, "forest");
        // a fallen log over the stones
        b.origin = [15, 1, -6.5]; b.bone([[18.4, 1.25, -6.4], [21.5, 1.4, -6.5]], .36, .32, "bark", 7, { flat: true }); b.add(G.disc(.35, 8), "tan", [18.35, 1.25, -6.38], [0, -1.5, 0], 1, { flat: true }); b.origin = null;
      },
      reef(g, b, r, ticks) {
        const S = { top: "sand", fleck: "#e2c18c", side: "tan", teeth: null, deep: null }; bank(g, b, [[-34, -5], [-7.4, -5.6], [-4.6, -8], [-6, -12], [-14, -15], [-34, -16]], .5, S); bank(g, b, [[8, -15], [12, -11.8], [19, -11], [26, -12.6], [24, -18], [14, -19]], .55, S); bank(g, b, [[-24, -50], [-10, -49], [-4, -52], [-14, -56], [-26, -55]], .8, { ...S, top: "lime", fleck: "moss" });
        const palm = (x, z, s, lean, seed) => { b.at(x, .4, z, s, 0); const pt = (k) => [lean * k * k * 1.6, k * 4.3, 0]; for (let i = 0; i < 6; i++) { const p = pt(i / 6), q = pt((i + 1) / 6); b.bone([p, q], .27 - i * .022, .2 - i * .018, i % 2 ? "ochre" : "#9a6429", 6, { flat: true }); } const [tx, ty] = pt(1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + seed, cx = Math.cos(a), cz = Math.sin(a), col = i % 2 ? "moss" : cz > 0 ? "olive" : "olived", at = (k, w) => { const L = k * 2.7, y = ty + .1 + k * .75 - k * k * 2.1; return [tx + cx * L - cz * w, y - Math.abs(w) * .5, cz * L + cx * w]; }; for (let k = 0; k < 5; k++) { const k0 = k / 5, k1 = (k + 1) / 5, w0 = .5 * Math.sin((k0 * .85 + .12) * Math.PI), w1 = .5 * Math.sin(Math.min(1, k1 * .85 + .15) * Math.PI) * .7; for (const s2 of [-1, 1]) b.tri([at(k0, 0), at(k1, 0), at(k0 + .02, s2 * w0), at(k1, 0), at(k0 + .02, s2 * w0), at(k1 + .06, s2 * w1)], col); } } for (const k of [0, 2, 4]) b.add(G.sph(.22, 6, 5), "bark", [tx + Math.cos(k) * .24, ty - .16, Math.sin(k) * .24 + .1], ZERO, 1, { flat: true }); b.at(0, 0, 0); };
        palm(-14.2, -7.6, 1.35, .6, 1); palm(-9, -10.8, 1.05, .75, 2); palm(-19, -11, 1.3, -.5, 3); palm(14.4, -14, 1, -.6, 4); palm(-15, -52, 1.5, .5, 5); palm(-19, -52, 1.3, -.4, 6);
        // the lighthouse, low enough that its lamp stays clear of the buttons in the top right corner
        b.at(20.4, .5, -14.6, .72); for (let i = 0; i < 5; i++) b.add(G.cyl(.98 - i * .11, 1.08 - i * .11, 1.05, 10), i % 2 ? "cream" : "red", [0, .52 + i * 1.05, 0]); b.add(G.cyl(.86, .86, .16, 10), "navy", [0, 5.3, 0], ZERO, 1, { flat: true }); b.add(G.cone(.72, .7, 10), "crimson", [0, 6.4, 0], ZERO, 1, { flat: true }); for (const a of [-.4, .4]) b.add(G.box(.07, .76, .07), "navy", [a, 5.72, .3], ZERO, 1, { flat: true }); b.add(G.box(.44, .7, .1), "deep", [0, .42, 1.04], ZERO, 1, { flat: true }); b.at(0, 0, 0); add(g, G.cyl(.27, .27, .5, 8), M("#ffe08a", { glow: 1, nofog: 1 }), 20.4, 4.62, -14.6);
        const bm = mat("#ffe6a4", { glow: 1, nofog: 1, opacity: .2 }), beam = add(g, new T.CylinderGeometry(.2, 2, 17, 6, 1, true).translate(0, -8.5, 0), bm, 20.4, 4.62, -14.6); beam.rotation.order = "YXZ"; beam.rotation.z = -Math.PI / 2 + .04; const bt = (t) => { beam.rotation.y = t * .35; beam.visible = L.day < .7; }; ticks.push(bt);
        // a little sailboat
        
        const s = new Build(); s.add(G.skin([[.5, 0, .3], [1.05, .5, .45]], 8), "crimson", ZERO, ZERO, 1, { flat: true }); s.bone([[0, .4, 0], [0, 3, 0]], .05, .04, "deep", 4, { flat: true }); s.tri([[.1, .75, 0], [1.25, .75, 0], [.1, 2.95, 0]], "cream"); s.tri([[-.1, .75, 0], [-.8, .75, 0], [-.1, 2.6, 0]], "sand"); const boat = new T.Group(); put(boat, s); boat.position.set(5.6, 0, -27); boat.scale.setScalar(1.5); g.add(boat); ticks.push((t) => { boat.rotation.z = Math.sin(t * .8) * .05; boat.position.y = Math.sin(t * .9) * .08; }); stone(b, 6.8, -14.5, .7, 5, "greyL"); stone(b, 9, -21, 1, 8, "greyL"); stone(b, 27.5, -12, .8, 6, "greyL");
      },
      sea(g, b, r, ticks) {
        // tall clouds stand on the horizon
        const c = new Build(), puff = (x, y, w, h, col) => c.add(new T.CircleGeometry(1, 14), col, [x, y, -86], ZERO, [w, h, 1], { flat: true }); for (const [x, s, k] of [[24, 1, 0], [-34, .8, 1]]) for (const [a, d, w, h] of [[-9, 2, 8, 4], [-2, 5, 8, 6.5], [6, 8, 7.5, 7], [12, 4, 8, 5], [3, 2, 14, 5]]) puff(x + a * s, 1 + d * s, w * s, h * s, "#fbf3df"); for (const [x, s] of [[24, 1], [-34, .8]]) for (const [a, d, w, h] of [[-8, .5, 9, 3], [2, 2, 9, 4], [11, 1, 9, 3.4]]) puff(x + a * s, .6 + d * s, w * s, h * s, "#e6e2cc"); put(g, c, { nofog: 1 });
        const s = new Build(), bt = new T.Group(); s.add(G.skin([[1.5, -.2, .6], [2.3, .95, .85], [2.42, 1.15, .9]], 10), "crimson", ZERO, ZERO, 1, { flat: true }); s.add(G.skin([[2.44, .98, .92], [2.46, 1.2, .94]], 10), "cream", ZERO, ZERO, 1, { flat: true }); s.add(G.box(1.5, 1.15, 1), "cream", [-.7, 1.65, 0]); s.add(G.box(1.75, .18, 1.2), "blue", [-.7, 2.3, 0], ZERO, 1, { flat: true }); for (const x of [-1.08, -.42]) s.add(G.box(.38, .4, .06), "blue", [x, 1.75, .52], ZERO, 1, { flat: true }); s.add(G.cyl(.2, .2, .7, 7), "red", [-1, 2.7, 0], ZERO, 1, { flat: true }); s.bone([[1, 1.1, 0], [1, 4.4, 0]], .08, .06, "deep", 4, { flat: true }); s.bone([[1, 3.9, 0], [2.4, 2.6, 0]], .05, .05, "deep", 4, { flat: true }); put(bt, s); const flag = add(bt, new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 0, .6, 0, 1, .3, 0], 3)).setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(6), 2)), M("yellow"), 1, 3.8, 0); bt.position.set(8.4, 0, -16); bt.scale.setScalar(1.15); g.add(bt); ticks.push((t) => { bt.position.y = Math.sin(t * .9) * .12; bt.rotation.z = Math.sin(t * .7) * .04; flag.rotation.y = Math.sin(t * 2) * .3; });
        const q = new Build(), u = new T.Group(); q.add(G.skin([[.62, -.2, .62], [.6, .3, .6], [.24, .95, .24]], 8), "red", ZERO, ZERO, 1, { flat: true }); q.add(G.skin([[.5, .42, .5], [.36, .72, .36]], 8), "cream", ZERO, ZERO, [1.04, 1, 1.04], { flat: true }); q.bone([[0, .9, 0], [0, 1.5, 0]], .09, .09, "deep", 5, { flat: true }); put(u, q); add(u, G.sph(.2, 7, 5), M("#ffd76a", { glow: 1, nofog: 1 }), 0, 1.6, 0); add(u, new T.PlaneGeometry(2.1, 2.1), M("cream", { map: TX.ring }), 0, .03, 0, -Math.PI / 2); u.position.set(1.4, 0, -7.6); u.scale.setScalar(1.15); g.add(u); ticks.push((t) => { u.rotation.z = Math.sin(t * 1.2) * .1; u.position.y = Math.sin(t * 1.1) * .07; });
        for (const [x, z, k, sd] of [[-15, -44, 4.6, 12], [-10.6, -46, 3, 4], [31, -48, 4, 6]]) { foamRing(b, x, z, k * 1.3); rock(b, x, .3, z, k, sd, "greyL"); } stone(b, 14.6, -7.4, .95, 7); stone(b, 16.4, -6.8, .6, 3, "silver"); stone(b, -13.5, -8.6, 1.3, 9); stone(b, -11.2, -8, .7, 2, "silver");
        // gulls: always seen from the front, so the wings read as a V
        for (let i = 0; i < 3; i++) { const k = new T.Group(), wing = [-1, 1].map((q2) => { const w = new T.Group(), m = new Build(); m.tri([[0, -.08, 0], [0, .1, 0], [q2 * .62, .26, 0], [q2 * .62, .26, 0], [0, -.08, 0], [q2 * .56, .1, 0]], "#fffaf0"); m.tri([[q2 * .56, .1, 0], [q2 * .62, .26, 0], [q2 * 1.12, .12, 0]], "#6d7f86"); put(w, m, { nofog: 1 }); k.add(w); return w; }), m = new Build(); m.add(G.sph(.17, 7, 5), "#fffaf0", ZERO, ZERO, [.8, 1, 1.2], { flat: true }); m.add(G.box(.1, .08, .1), "amber", [0, -.02, .22], ZERO, 1, { flat: true }); put(k, m, { nofog: 1 }); k.scale.setScalar(1.25 - i * .2); g.add(k); ticks.push((t) => { const a = t * .11 + i * 2.1, f = Math.sin(t * 4.4 + i * 2) * (.35 + .35 * Math.sin(t * .5 + i)); k.position.set(5 + Math.cos(a) * 11, 6 + i * .5 + Math.sin(t * .7 + i) * .3, -15 + Math.sin(a) * 3); k.rotation.z = Math.sin(a) * .2; wing[0].rotation.z = -f; wing[1].rotation.z = f; }); }
      },
      trench(g, b, r, ticks) {
        const I = { top: "snow", fleck: "#eef4e8", side: "ice", teeth: "snow", deep: null }; bank(g, b, [[-34, -5], [-7, -5.4], [-4.2, -7.4], [-5, -12], [-12, -14], [-34, -15]], .8, I); bank(g, b, [[9.6, -9.4], [13, -7.6], [18, -7.4], [40, -8], [40, -14], [12, -13.4]], .7, I); for (const [x, z, s] of [[2, -7, .9], [4.6, -10.5, 1.3], [.4, -14, 1.1]]) bank(g, b, [[x - s, z], [x - s * .3, z + s * .5], [x + s, z + s * .3], [x + s * 1.1, z - s * .4], [x, z - s * .8]], .2, { ...I, teeth: null });
        // icebergs cut from big flat planes
        const berg = (x, z, s, k) => { b.origin = [x, 0, z]; const P = k ? [[-1.5, 0], [-1.05, 1.5], [-.55, 1.2], [-.1, 2.7], [.4, 1.75], [.75, 2], [1.5, 0]] : [[-1.4, 0], [-.9, 1.1], [-.35, 2.2], [.1, 1.9], [.5, 2.5], [1, .9], [1.5, 0]], mid = k ? 3 : 2; for (let i = 0; i < P.length - 1; i++) b.tri([[x + P[i][0] * s, P[i][1] * s, z], [x + P[i + 1][0] * s, P[i + 1][1] * s, z], [x + .12 * s, 0, z + .5]], i < mid ? "snow" : "ice"); b.tri([[x + P[mid][0] * s, P[mid][1] * s, z + .1], [x + (P[mid][0] - .18) * s, .7 * s, z + .4], [x + .12 * s, 0, z + .5]], "#c3d8d6"); b.tri([[x - 1.7 * s, .03, z + .4], [x + 1.7 * s, .03, z + .4], [x + 1.6 * s, .16, z + .4], [x - 1.7 * s, .03, z + .4], [x + 1.6 * s, .16, z + .4], [x - 1.6 * s, .16, z + .4]], "white"); b.origin = null; };
        berg(8.6, -24, 2.1, 1); berg(18.5, -19, 2.3, 0); berg(-15.5, -19, 2.6, 1); berg(-3.6, -40, 2.9, 0); berg(27, -36, 4, 1); berg(-31, -38, 4, 0);
        const curtains = [["#6fe0a8", 9, 9, 0], ["#5fc8cf", 14, 8, 2], ["#a880c8", 18, 8, 4]].map(([c, y, h, i]) => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime: U.uTime, uC: { value: vec(c) }, uK: { value: 1 }, uI: { value: i } }, vertexShader: `uniform float uTime, uI; varying float vX, vY; void main() { vX = position.x; vY = uv.y; vec3 p = position; p.y += sin(p.x * .07 + uTime * .22 + uI) * 2.6 + sin(p.x * .19 - uTime * .3 + uI * 2.) * 1.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: `varying float vX, vY; uniform vec3 uC; uniform float uTime, uK, uI; ${BAND} void main() { float s = .62 + .2 * sin(vX * .9 + uTime * .5 + uI) + .18 * sin(vX * 2.3 - uTime * .35), a = band((1. - vY) * s * smoothstep(0., .05, vY) * 1.15, 4.); if (a <= 0.) discard; gl_FragColor = vec4(uC, a * .62 * uK); }` }), q = add(g, new T.PlaneGeometry(300, h, 120, 1), m, i * 6 - 8, y + h / 2, -87 + i * .2); q.renderOrder = -7; m.own = true; return m; }), tk = () => {}; tk.time = (w) => curtains.forEach((m) => (m.uniforms.uK.value = .3 + .7 * w[2] + .3 * w[1])); ticks.push(tk);
        for (const [x, z, s, ph] of [[-5.4, -6.4, 1.25, 0], [-9.4, -5.9, 1.4, 2], [12.2, -8.6, 1.3, 1], [13.6, -8.9, 1.05, 3]]) { const q = new T.Group(), p = new Build(); p.add(G.skin([[.2, 0, .2], [.36, .16, .34], [.38, .5, .34], [.29, .85, .27], [.27, 1.05, .25], [.12, 1.24, .12], [.01, 1.26, .01]], 9), "#27324a", ZERO, ZERO, 1, { flat: true }); p.add(G.skin([[.13, .06, .1], [.27, .2, .2], [.28, .48, .2], [.17, .76, .14]], 9), "cream", [0, 0, .17], ZERO, 1, { flat: true }); for (const s2 of [-1, 1]) { p.add(G.disc(.15, 8), "cream", [s2 * .1, .96, .275], ZERO, 1, { flat: true }); p.add(G.disc(.05, 6), "black", [s2 * .12, 1, .3], ZERO, 1, { flat: true }); p.add(G.box(.2, .08, .24), "amber", [s2 * .14, .03, .22], ZERO, 1, { flat: true }); p.add(G.sph(.2, 6, 4), "#1c2438", [s2 * .38, .5, 0], [0, 0, s2 * .3], [.35, 1.35, .7], { flat: true }); } p.add(G.cone(.08, .2, 5), "amber", [0, .9, .38], [1.57, 0, 0], 1, { flat: true }); put(q, p, { pop: .15 }); q.position.set(x, .8, z); q.scale.setScalar(s); q.rotation.y = ph * .3 - .3; g.add(q); ticks.push((t) => { q.rotation.z = Math.sin(t * 1.5 + ph * 2) * .07; }); }
        g.add(swarm(46, { min: [-18, 0, -12], max: [18, 8, 3], vel: [-.25, -.55, 0], wob: .3, size: 2, color: "#feefd6", color2: "#b9cfd6", seed: 4 }));
      },
      sky(g, b, r, ticks) {
        // banks of cloud in three tones, floating islands with blossom trees
        const c = new Build(); const row = (z, y, n, w, col, sd) => { const q = rng(sd); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - .5) * w + (q() - .5) * 2, s = w / n * (.62 + q() * .4); c.origin = [x, y, z]; c.add(new T.CircleGeometry(1, 14), col, [x, y + (q() - .5) * s * .5, z], ZERO, [s, s * (.5 + q() * .22), 1], { flat: true }); } }; row(-74, 1.5, 12, 110, "#f7d9d0", 3); row(-52, 1, 12, 86, "#fbe8da", 5); row(-33, .5, 10, 64, "#fffaf0", 8); put(g, c, { nofog: 1 }); const low = new Build(); for (const [x, z, s] of [[-13, -9, 2.2], [-9.5, -8.4, 1.5], [12.5, -9, 1.9], [16, -8.6, 2.5], [20, -9, 1.8], [3.4, -14, 1.7], [6, -14.4, 1.2], [0, -20, 2]]) { low.origin = [x, 0, z]; low.add(new T.CircleGeometry(1, 14, 0, Math.PI), "#fffaf0", [x, 0, z], ZERO, [s, s * .62, 1], { flat: true }); low.add(new T.CircleGeometry(1, 14, 0, Math.PI), "#fffaf0", [x + s * .8, 0, z + .1], ZERO, [s * .7, s * .4, 1], { flat: true }); low.add(new T.CircleGeometry(1, 14, 0, Math.PI), "#f5d8d0", [x + s * .15, 0, z + .2], ZERO, [s * .9, s * .24, 1], { flat: true }); } put(g, low, { nofog: 1 });
        const isle = (x, y, z, s, sd, col) => { const q = new T.Group(), k = new Build(), n = 9, a = rng(sd); k.add(G.skin([[2.5, 0, 2.2], [2.15, -.7, 1.9], [1.3, -1.7, 1.2], [.6, -2.6, .5], [.02, -3.4, .02]], n, (j) => [1 + (a() - .5) * .16, j ? (a() - .5) * .3 : 0]), (m, p) => (p[0] > .5 ? "#7d3f34" : "#93503c")); k.add(G.skin([[.02, .42, .02], [1.7, .34, 1.5], [2.55, .06, 2.25], [2.5, -.12, 2.2]], n), "moss", ZERO, ZERO, 1, { flat: true }); for (let i = 0; i < 18; i++) { const t = i / 18 * TAU, u = (i + 1) / 18 * TAU, m = (t + u) / 2, l = .4 + a() * .6; k.tri([[Math.sin(t) * 2.54, -.06, Math.cos(t) * 2.24], [Math.sin(m) * 2.46, -.06 - l, Math.cos(m) * 2.16], [Math.sin(u) * 2.54, -.06, Math.cos(u) * 2.24]], "moss"); } tree(k, -.3, 0, .74, col, sd, .3, { col2: "blush", bark: "bark", h: 2.6 }); bush(k, 1.4, .25, .9, .6, "lime", "moss", sd); k.origin = null; put(q, k, { nofog: 1 }); q.position.set(x, y, z); q.scale.setScalar(s); q.rotation.y = sd; g.add(q); ticks.push((t) => { q.position.y = y + Math.sin(t * .5 + sd) * .22; }); }; isle(6.6, 3.7, -16, .82, 3, "pink"); isle(16.2, 4.3, -19, 1.15, 6, "#e39a92"); isle(-1.6, 5.8, -32, .95, 5, "#e39a92"); isle(17, 7.4, -40, 1, 12, "pink");
        g.add(swarm(26, { min: [-16, -.0, -12], max: [18, 9, -2], vel: [-.4, -.4, 0], wob: .5, size: 2.3, color: "#e8909a", color2: "#fffaf0", seed: 21 }));
      },
    };
    let fallT = null; function fallTex() { return fallT || (fallT = tex(128, 128, (c) => { const r = rng(5); c.fillStyle = "#3f9f90"; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? "#7cc9a6" : HEX.cream; const x = r() * 128 | 0, y = r() * 128, h = 20 + r() * 44, w = 5 + r() * 8; c.fillRect(x, y, w, h); c.fillRect(x, y - 128, w, h); } }, true)); }

    // ---- below the water, behind the fish
    function kelp(b, x, y, z, h, col, k = 1) { const n = Math.max(3, h / .5 | 0); b.origin = [x, y, z]; const X = (i) => x + Math.sin(i * 1.1 + x) * .13 * k; for (let i = 0; i < n; i++) { const y0 = y + h * i / n, y1 = y + h * (i + 1) / n, w = .07 * k; b.tri([[X(i) - w, y0, z], [X(i) + w, y0, z], [X(i + 1) + w, y1, z], [X(i) - w, y0, z], [X(i + 1) + w, y1, z], [X(i + 1) - w, y1, z]], col, { sway: 1 }); if (!i) continue; const s = i % 2 ? 1 : -1, l = (.62 - .2 * i / n) * k; for (const q of [s, -s * .7]) b.tri([[X(i), y0 - .1 * k, z], [X(i) + q * l, y0 + .26 * k, z], [X(i) + q * l * .4, y0 + .3 * k, z], [X(i), y0 - .1 * k, z], [X(i) + q * l * .4, y0 + .3 * k, z], [X(i), y0 + .16 * k, z]], col, { sway: 1 }); } b.tri([[X(n) - .07 * k, y + h, z], [X(n) + .07 * k, y + h, z], [X(n), y + h + .4 * k, z]], col, { sway: 1 }); b.origin = null; }
    function ridge(b, z, y, hts, col, w = 56) { const n = hts.length - 1; b.origin = [0, 0, z]; for (let i = 0; i < n; i++) { const x0 = (i / n - .5) * w, x1 = ((i + 1) / n - .5) * w; b.tri([[x0, y - 4, z], [x1, y - 4, z], [x1, y + hts[i + 1], z], [x0, y - 4, z], [x1, y + hts[i + 1], z], [x0, y + hts[i], z]], col); } b.origin = null; }
    const BEDS = {
      pond(b, r, S) { for (const [x, z, h] of [[-9.4, -6, 3.4], [-8.4, -6.4, 2.4], [-1.6, -7, 3.6], [-.5, -7.4, 2.6], [6.2, -6.6, 4.2], [7.3, -7, 3], [12.6, -6, 3.6]]) kelp(b, x, -5.6, z, h, S.plant[z % 1 ? 1 : 0]);
        b.origin = [2, -5.2, -6.5]; b.bone([[1.2, -5.1, -6.3], [4.8, -4.75, -7]], .62, .52, "#5a5a3c", 8, { flat: true }); b.add(G.disc(.58, 9), "#8a8a5c", [1.18, -5.1, -6.26], [0, -1.2, 0], 1, { flat: true }); b.add(G.disc(.34, 8), "#2a4a40", [1.14, -5.1, -6.2], [0, -1.2, 0], 1, { flat: true }); b.origin = null; for (const [x, z, s, i] of [[-12, -6, 1.1, 3], [-5.6, -7, .9, 5], [9.8, -6.6, 1.3, 7], [14.6, -5, 1, 9], [-3.4, -4.6, .35, 2], [10.8, -4.6, .4, 4]]) rock(b, x, -5.4, z, s, i, "#5f8474", { dark: "#467262" }); },
      river(b, r, S) { for (let i = 0; i < 15; i++) { const s = .35 + r() * r() * 1.5; rock(b, -13 + i * 1.95 + r(), -5.45, -5.2 - r() * 3, s, i + 3, i % 3 ? "#6b9096" : "#8aa3a0", { dark: i % 3 ? "#527a83" : "#6f8d8d" }); } for (const [x, z, h] of [[-7.6, -7, 2.4], [-.6, -6.4, 2], [.3, -7, 3], [8.3, -7, 2.7], [12.4, -6.5, 2.2]]) kelp(b, x, -5.6, z, h, S.plant[h > 2.3 ? 0 : 1]); for (const [x, z, h] of [[3.8, -7.2, 2.6], [4.6, -7, 1.9]]) kelp(b, x, -5.6, z, h, S.plant[1]); },
      reef(b, r, S) {
        const fan = (x, z, s, c) => { b.origin = [x, -5.5, z]; for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2, L = s * (2.1 - Math.abs(a) * .5); b.bone([[x, -5.6, z], [x + Math.sin(a) * L * .55, -5.6 + Math.cos(a) * L * .6, z], [x + Math.sin(a) * L, -5.6 + Math.cos(a) * L, z]], .11 * s, .15 * s, c, 5, { flat: true }); } b.origin = null; }, table = (x, z, s, c) => { b.origin = [x, -5.5, z]; b.add(G.cyl(.32 * s, .2 * s, 1.1 * s, 7), c, [x, -5.6 + .5 * s, z], ZERO, 1, { flat: true, dark: c }); b.add(G.cyl(1.35 * s, .5 * s, .4 * s, 10), c, [x, -5.6 + 1.15 * s, z], ZERO, 1); b.origin = null; }, tubes = (x, z, s, c) => { b.origin = [x, -5.5, z]; for (const [d, h] of [[-.55, 1.3], [0, 2.1], [.5, 1.6]]) { b.add(G.cyl(.27 * s, .2 * s, h * s, 7), c, [x + d * s, -5.6 + h * s / 2, z], ZERO, 1, { flat: true }); b.add(G.cyl(.18 * s, .18 * s, .02, 7), shadeOf(c), [x + d * s, -5.6 + h * s + .02, z + .04], [.3, 0, 0], 1, { flat: true }); } b.origin = null; };
        fan(-8.8, -6.4, 1.15, "#d9785c"); tubes(-5.6, -7, 1, "#e0a458"); table(-1.6, -7.2, 1.15, "#c96f80"); fan(2.6, -7, 1, "#a97aa8"); table(6.6, -7.4, 1.4, "#e08a5a"); tubes(10, -6.2, 1.1, "#d9808c"); fan(13.2, -6.6, 1.2, "#e0a458"); table(-12.6, -6.6, 1.2, "#d9808c"); for (const [x, z, s, i] of [[-3.6, -6, .7, 2], [4.6, -5.8, .55, 6], [8.6, -6.4, .8, 8]]) rock(b, x, -5.4, z, s, i, "#7fae9a", { dark: "#5f9a88" }); },
      sea(b, r, S) { for (let i = 0; i < 9; i++) kelp(b, [-12.4, -11.2, -9.9, -2.8, -1.7, 9.4, 10.6, 11.9, 13.4][i], -5.6, -6.6 - (i % 3) * .5, [4.6, 5.4, 3.8, 4.4, 3.2, 3.6, 5.2, 4.4, 5][i], S.plant[i % 2], 1.15);
        // the ribs of an old ship
        b.origin = [4, -4, -8.4]; b.bone([[-.2, -5.7, -8.4], [7.8, -5.2, -8.4]], .3, .22, "#35668a", 6, { flat: true }); for (let i = 0; i < 6; i++) { const x = .7 + i * 1.15, h = 2.6 - Math.abs(i - 2.4) * .42; for (const s of [1]) b.bone([[x, -5.5, -8.4], [x - .32, -5.5 + h * .55, -8.3], [x + .12, -5.5 + h, -8.2]], .17, .1, "#35668a", 5, { flat: true }); } b.bone([[3.6, -5.5, -8.6], [4.3, -1.7, -8.6]], .15, .1, "#35668a", 5, { flat: true }); b.bone([[3.2, -2.9, -8.6], [5, -2.5, -8.6]], .08, .08, "#35668a", 4, { flat: true }); b.origin = null; for (const [x, z, s, i] of [[-7.4, -6.6, 1.2, 3], [-5.6, -6, .6, 6], [12.6, -5.6, .9, 8]]) rock(b, x, -5.4, z, s, i, "#5c86a0", { dark: "#456f8f" }); },
      trench(b, r, S, G0) { const spire = (x, z, h, c, d) => { b.origin = [x, -5, z]; b.add(G.skin([[.9, 0, .7], [.55, h * .4, .5], [.36, h * .8, .3], [.42, h, .36]], 7, (j, i) => [1 + (i % 3 - 1) * .1, 0]), c, [x, -5.7, z], ZERO, 1, { dark: d, cut: .1 }); b.origin = null; }; spire(-9.6, -7, 3.4, "#2c3a66", "#212c52"); spire(-8.2, -6.4, 2.1, "#34436f", "#26325a"); spire(3.2, -7.6, 3.9, "#2c3a66", "#212c52"); spire(4.6, -7, 2.5, "#34436f", "#26325a"); spire(12.4, -6.8, 3.2, "#2c3a66", "#212c52"); for (const [x, z, s, i] of [[-3.2, -6.4, .9, 3], [8.6, -6.6, 1.1, 7], [-12.6, -5.6, 1.1, 5]]) rock(b, x, -5.4, z, s, i, "#3d3f70", { dark: "#2f3160" });
        const q = new Build(); const glow = (x, z, h, c) => { q.origin = [x, -5.6, z]; q.bone([[x, -5.6, z], [x + .1, -5.6 + h * .6, z], [x - .05, -5.6 + h, z]], .05, .04, "#2f6f86", 4, { flat: true, sway: 1 }); q.add(G.sph(.17, 7, 5), c, [x - .05, -5.6 + h, z], ZERO, 1, { flat: true, sway: 1 }); }; for (const [x, z, h] of [[-6.6, -6, 1.6], [-6.1, -6.3, 2.3], [-5.5, -6, 1.3], [0, -6.6, 2], [.6, -6.9, 1.4], [6.8, -6.2, 1.8], [7.4, -6.6, 2.6], [10.8, -5.8, 1.5]]) glow(x, z, h, h % 1 > .45 ? "#7fe6d2" : "#c79ae6"); return q; },
      sky(b, r, S) { const puff = (x, z, s, c, d) => { b.origin = [x, -5.5, z]; for (const [a, h, w] of [[-.9, .15, .7], [0, .45, 1], [.95, .2, .75]]) b.add(new T.CircleGeometry(1, 14), c, [x + a * s, -5.6 + h * s, z + h * .1], ZERO, [w * s, w * s * .82, 1], { flat: true }); b.add(new T.CircleGeometry(1, 14), d, [x + .1 * s, -5.62, z + .12], ZERO, [1.7 * s, .5 * s, 1], { flat: true }); b.origin = null; }; puff(-10.5, -6.4, 1.5, "#f6dcd6", "#eac3c8"); puff(-3.6, -7.4, 1.2, "#eccbd2", "#dfb3c6"); puff(4.2, -7, 1.6, "#f6dcd6", "#eac3c8"); puff(11.4, -6.2, 1.35, "#fbe8da", "#f2cfcc");
        const gem = (x, z, s, c, d, a) => { b.origin = [x, -5.5, z]; b.add(G.skin([[.24 * s, 0, .24 * s], [.32 * s, 1.1 * s, .32 * s], [.01, 1.75 * s, .01]], 6), (n) => (n.x > .1 ? d : c), [x, -5.6, z], [0, .3, a]); b.origin = null; }; for (const [x, z, s, a] of [[-7, -6.6, 1.3, .25], [-6.4, -6.4, 1.8, -.1], [-5.8, -6.6, 1.1, -.4], [.4, -6.8, 1.6, .15], [1, -6.7, 1.1, -.3], [8, -6.6, 1.9, .1], [8.7, -6.4, 1.3, -.28]]) gem(x, z, s, x > 5 ? "#b9e0d6" : "#f7c3c0", x > 5 ? "#8cc3c6" : "#e39aa8", a); },
    };
    const RIDGE = { pond: [[2.6, 3.1, 2.7, 3.4, 3.2, 2.5, 2.9, 3.6, 3.3, 2.6, 2.4, 3], [1.4, 1.9, 1.7, 1.1, 1.3, 2, 2.3, 1.6, 1.2, 1.8, 2, 1.3, 1.2]], river: [[3.6, 4.4, 4.1, 3, 2.4, 2.2, 2.6, 3.2, 4.2, 4.6, 4.3, 3.6], [2.6, 2.4, 1.6, 1.2, 1, 1.4, 1.3, 1, 1.7, 2.5, 2.8]], reef: [[2.4, 3, 2.9, 2.2, 1.9, 2.3, 2.9, 3.1, 2.4, 2], [1.7, 1.4, 1.9, 1.5, 1, 1.2, 1.8, 1.6, 1.1, 1.4]], sea: [[2, 2.3, 3, 2.8, 2.1, 1.7, 1.6, 2, 2.6, 2.4], [1, 1.3, 1.2, .8, .7, 1, 1.4, 1.1, .9]], trench: [[4.4, 3, 4.7, 4.2, 2.6, 3.4, 2.4, 4, 5, 3.6, 4.6, 3.8, 4.8], [2.4, 3.1, 1.5, 1.9, 1, 1.3, 2.2, 1.4, 2.6, 3.2, 2]], sky: [[2.6, 3.2, 3.4, 2.9, 2.3, 2.6, 3.3, 3.5, 3, 2.4], [1.6, 1.9, 1.6, 1.2, 1.5, 1.9, 1.7, 1.3]] };
    return {
      land(l, g, ticks) { const b = new Build(); LANDS[l](g, b, rng(l.length * 7 + 3), ticks); if (b.p.length) put(g, b); },
      bed(l, g, ticks, bedY) { const b = new Build(), S = PLACE[l].sea, r = rng(l.length * 5 + 1); ridge(b, -11.6, -7.2, RIDGE[l][0], S.ridge[0]); ridge(b, -10.4, -7.1, RIDGE[l][1], S.ridge[1]); put(g, b, { sea: 1, nofog: 1 }); const c = new Build(), extra = BEDS[l](c, r, S); put(g, c, { sea: 1 }); if (extra) put(g, extra, { sea: 1, pop: .8, nofog: 1 });
        // pebbles, shells and ripple marks on the sand
        const d = new Build(), q = rng(l.length * 3 + 2), dk = shadeOf(S.floor), lt = "#" + rgb(S.floor).map((v) => Math.round(Math.min(1, v * 1.09 + .02) * 255).toString(16).padStart(2, "0")).join(""); for (let i = 0; i < 34; i++) { const x = (q() - .5) * 28, z = .6 - q() * 6.4, w = .3 + q() * .9, y = bedY(x) + .02; d.origin = [x, y, z]; d.tri([[x - w, y, z], [x + w, y + (bedY(x + w) - bedY(x)), z - .05], [x + w * .2, y, z - .16 - q() * .12]], i % 3 ? lt : S.far, {}); } for (let i = 0; i < 16; i++) { const x = (q() - .5) * 24, z = .3 - q() * 4, y = bedY(x) + .05; d.origin = [x, y, z]; d.add(G.ball(.1 + q() * .12, 0), i % 2 ? S.far : dk, [x, y, z], [i, i, 0], [1.4, .7, 1], { flat: true }); } put(g, d, { sea: 1 }); },
    };
  }

  // ====================================================================== fish in 3D
  /* Blows a flat painting up into a solid: the body is round, fins stay thin, and the eyes stick out a little. */
  function puff(s) {
    const { cv, body, eyes, w: UW, h: UH } = s, nx = 46, ny = 34, W = body.width, H = body.height, bd = body.getContext("2d").getImageData(0, 0, W, H).data, D = new Float32Array(W * H), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : D[y * W + x]);
    for (let i = 0; i < D.length; i++) D[i] = bd[i * 4 + 3] > 120 ? 1e3 : 0; const q = 1.41; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y)) D[y * W + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + q, at(x + 1, y - 1) + q); for (let y = H; y--;) for (let x = W; x--;) if (at(x, y)) D[y * W + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + q, at(x - 1, y + 1) + q);
    let mx = 1; for (const v of D) if (v < 900 && v > mx) mx = v; const px = UW / W, R = mx * px, depth = R * s.fat, hgt = (x, y) => { const X = clamp((x / UW + .5) * W - .5, 0, W - 1.01), Y = clamp((.5 - y / UH) * H - .5, 0, H - 1.01), a = X | 0, b = Y | 0, u = X - a, v = Y - b, d = lerp(lerp(at(a, b), at(a + 1, b), u), lerp(at(a, b + 1), at(a + 1, b + 1), u), v) / mx; return d <= 0 ? .008 : depth * Math.sqrt(1 - (1 - Math.min(1, d)) ** 2) + .012; };
    const al = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, full = new Uint8Array(nx * ny); for (let y = 4; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (al[(y * cv.width + x) * 4 + 3]) full[(y / cv.height * ny | 0) * nx + (x / cv.width * nx | 0)] = 1; const pos = [], uv = [], ix = []; for (const f of [1, -1]) { const o = pos.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * UW, y = (.5 - j / ny) * UH; pos.push(x, y, hgt(x, y) * f); uv.push(i / nx, 1 - j / ny); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!full[j * nx + i]) continue; const a = o + j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    // eyes: a cream dome with a pupil that sits a little forward, on both sides, so the face still reads when the fish turns.
    // Their colors come from the swatches in the top corners of the painting.
    for (const e of eyes) for (const f of [1, -1]) { if (e.own) continue; const z0 = hgt(e.x, e.y), dome = (cx, r, base, tall, u, low = -9) => { const n = e.square ? 4 : 10, a0 = e.square ? Math.PI / 4 : 0, o = pos.length / 3, v = .996; if (e.square) r *= 1.3; for (const [k, h] of [[1, 0], [.78, .62], [0, 1]]) for (let m = 0; m < (k ? n : 1); m++) { const a = m / n * TAU + a0, x = cx + Math.cos(a) * r * k, y = Math.max(low, e.y + Math.sin(a) * r * k); pos.push(x, y, f * (base + (h ? tall * h : Math.min(0, hgt(x, y) - base)))); uv.push(u, v); } for (let m = 0; m < n; m++) { const q = (m + 1) % n; ix.push(o + m, o + q, o + n + m, o + q, o + n + q, o + n + m, o + n + m, o + n + q, o + 2 * n); } }; dome(e.x, e.r, z0 * .9, e.r * .7 + z0 * .1, .004); dome(e.x + e.r * .16 * (e.f || 1), e.r * e.p, z0 + e.r * .42, e.r * .42, .996); if (e.lid) dome(e.x, e.r * 1.1, z0 * .9, e.r * 1.05 + z0 * .1, 6 / cv.width, e.y + e.r * (1 - 2 * e.lid)); }
    rim(s, pos, uv, ix, at, hgt);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); if (s.x) grow(s, pos, uv, ix, hgt, g);
    if (s.swing) { const al = new Float32Array(pos.length / 3 * 4); for (let i = 0; i < pos.length / 3; i++) { const q = s.swing(pos[i * 3], pos[i * 3 + 1]); if (q) al.set(q, i * 4); } g.setAttribute("aL", new T.BufferAttribute(al, 4)); } return g;
  }
  /* The two halves of a fish stand apart at the outline, which shows as a slit when it faces you. This closes it:
     a wall along the edge of the body, in the color just inside that edge. */
  function rim(s, pos, uv, ix, at, hgt) {
    const { body, w: UW, h: UH } = s, q = 3, nx = body.width / q | 0, ny = body.height / q | 0, on = (i, j) => at(Math.min(body.width - 1, i * q), Math.min(body.height - 1, j * q)) > 0, X = (i) => ((i * q + .5) / body.width - .5) * UW, Y = (j) => (.5 - (j * q + .5) / body.height) * UH, d = .035;
    const wall = (ax, ay, bx, by, nx0, ny0) => { const o = pos.length / 3; for (const [x, y] of [[ax, ay], [bx, by]]) { const u = x + nx0 * d, v = y + ny0 * d, z = Math.max(.012, hgt(u, v) * .92); for (const f of [1, -1]) { pos.push(u, v, z * f); uv.push(u / UW + .5, .5 + v / UH); } } ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { // marching squares
      const c = [on(i, j), on(i + 1, j), on(i + 1, j + 1), on(i, j + 1)], n = c[0] + c[1] + c[2] + c[3]; if (!n || n === 4) continue; const P = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]], e = []; let gx = 0, gy = 0;
      for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4]; if (c[k] !== c[(k + 1) % 4]) e.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); if (c[k]) { gx += a[0]; gy += a[1]; } } gx = gx / n - (P[0][0] + P[1][0]) / 2; gy = gy / n - (P[0][1] + P[3][1]) / 2; const l = Math.hypot(gx, gy) || 1; if (e.length > 1) wall(...e[0], ...e[1], gx / l, gy / l);
    }
  }
  /* The parts of a mutant that are solid shapes of their own, and what every point needs to know to move. */
  function grow(s, pos, uv, ix, hgt, g) {
    const am = []; for (let i = 0; i < pos.length; i += 3) { const w = s.wt ? s.wt(pos[i], pos[i + 1]) : ZERO; am.push(w[0], w[1], w[2]); } const pt = (p, u, m) => { pos.push(p[0], p[1], p[2]); uv.push(u, .996); am.push(m[0], m[1], m[2]); return pos.length / 3 - 1; };
    if (s.ball) { const { p, r } = s.ball, deep = Math.max(r * .9, hgt(p[0], p[1]) + r * .42, hgt(p[0] - r * .6, p[1]) + r * .3), n = 16, m = 10, o = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, b = j / m * Math.PI, d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; pt([p[0] + d[0] * r, p[1] + d[1] * r, d[2] * deep], .004, d); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    for (const [i, q] of s.shards.entries()) { // six sided spikes, lit from the upper left
      const side = Math.abs(q.z) > 1 ? Math.sign(q.z) : 0, f = new T.Vector3(Math.cos(q.a), -Math.sin(q.a), q.z).normalize(), a = new T.Vector3(-f.y, f.x, 0).normalize(), b = new T.Vector3().crossVectors(f, a), c = new T.Vector3(q.p[0], q.p[1], side * hgt(q.p[0], q.p[1]) * .7), at = (d, w, k) => c.clone().addScaledVector(f, d).addScaledVector(a, Math.cos(k / 6 * TAU) * w).addScaledVector(b, Math.sin(k / 6 * TAU) * w), tip = at(q.l * 1.12, 0, 0), m = [1, i / 9, 0];
      for (let k = 0; k < 6; k++) { const A = at(-.03, q.w * .55, k), B = at(-.03, q.w * .55, k + 1), C = at(q.l * .55, q.w, k), D = at(q.l * .55, q.w, k + 1), n = new T.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)), lit = (n.y * .5 - n.x + n.z * .12) * Math.sign(n.dot(C.clone().sub(c)) || 1) > 0, u = s.ink(lit ? 1 : 0), v = s.ink(lit && k % 2 ? 2 : lit ? 1 : 0), t = (P, q0) => pt([P.x, P.y, P.z], q0, m); ix.push(t(A, u), t(B, u), t(C, u), t(B, u), t(D, u), t(C, u), t(C, v), t(D, v), t(tip, v)); }
    }
    if (s.ring) { const R = s.ring, n = 44, o = pos.length / 3, ct = Math.cos(R.t), st = Math.sin(R.t); for (let i = 0; i <= n; i++) for (const [e, k] of [[-1, 0], [1, 1]]) { const a = i / n * TAU, q = R.a + e * R.w, x = Math.cos(a) * q, y = -Math.sin(a) * q * R.k; pt([R.p[0] + x * ct - y * st, R.p[1] + x * st + y * ct, Math.sin(a) * q * .95], .004, [1, i / n, k]); } for (let i = 0; i < n; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("aM", new T.Float32BufferAttribute(am, 3)); g.setIndex(ix);
  }

  // ====================================================================== how mutants move
  const dice = (n) => { const v = Math.sin(n * 127.1 + 1.7) * 43758.5453; return v - Math.floor(v); }, bump = (u, a, b) => (u <= a || u >= b ? 0 : Math.sin((u - a) / (b - a) * Math.PI));
  /* t = seconds, s = 0..1 per fish. go: how fast it swims, ph: how fast it wags, d and roll: where it drifts, w and h: how it stretches, j: numbers for the shader */
  const MOVE = {
    slime(t, s, q) { const b = Math.sin(t * 3.4); q.w = 1 + b * .09; q.h = 1 - b * .09; q.y = Math.abs(Math.cos(t * 1.7)) * .05; q.go = .75 + b * .35; q.ph = .7; q.j.set(1, 0, 0, 0); },
    zombie(t, s, q) { const u = (t / 4.6 + s) % 1, l = bump(u, 0, .2), sag = clamp((u - .2) / .45, 0, 1) * (1 - clamp((u - .93) / .07, 0, 1)); q.go = l * 3.4 + .04; q.ph = l * 2.6 + .12; q.roll = l * .2 - ease(sag) * .5; q.y = l * .04 - ease(sag) * .07; q.x = u > .9 ? Math.sin(t * 60) * .012 : 0; q.j.set(ease(sag), 0, 0, 0); },
    cyclops(t, s, q) { const k = Math.floor(t / 3.1 + s * 9), u = t / 3.1 + s * 9 - k, twice = dice(k) > .6, shut = Math.max(bump(u, .5, .56), twice ? bump(u, .58, .64) : 0), stare = dice(k + 40) > .45 ? clamp(Math.min(u * 6, (1 - u) * 6), 0, 1) : 0; q.go = 1 - stare * .9; q.ph = 1 - stare * .55; q.j.set(lerp(.8 - stare * -.16, -1.02, shut), stare * .035 * (1 + Math.sin(t * 9) * .15), 0, 0); q.glance = stare ? 0 : dice(k + 7) * bump(u, .08, .42); },
    twohead(t, s, q) { const a = Math.sin(t * 1.15 + s * 9), b = Math.sin(t * 1.9 + s * 5), u = (t / 6.5 + s) % 1, bite = bump(u, .8, .84) + bump(u, .87, .91), pull = Math.sin(t * .9 + s * 7); q.go = .8 + pull * .55; q.y = pull * .06; q.roll = pull * .16; q.x = bite * .02; q.j.set(.02 + a * .13 - bite * .3, -.02 + b * .13 + bite * .3, a * .36, -b * .4); },
    crystal(t, s, q) { const u = (t / 3.8 + s) % 1; q.go = .55; q.ph = .35; q.y = Math.sin(t * .9 + s * 9) * .035; q.roll = Math.sin(t * .6 + s * 4) * .07; q.turn = Math.sin(t * .45 + s * 6) * .3; q.j.set(u * 3.2 - .2, 0, 0, 0); },
    storm(t, s, q) { const k = Math.floor(t / 2.3 + s * 9), u = t / 2.3 + s * 9 - k, on = u < .2 && dice(k) > .25 ? 1 : 0, f = Math.floor(t * 17); q.go = on ? 3.2 : .7; q.ph = on ? 2.6 : .8; if (on) { q.x = (dice(f) - .5) * .13; q.y = (dice(f + 50) - .5) * .11; q.roll = (dice(f + 9) - .5) * .3; } q.j.set(on, on && f % 3 === 0 ? 1 : 0, 1, 0); },
    magma(t, s, q) { const u = (t / 1.5 + s) % 1, b = bump(u, 0, .22) + bump(u, .26, .46) * .7; q.w = 1 + b * .05; q.h = 1 + b * .07; q.go = .6 + b * .5; q.ph = .65; q.y = Math.sin(t * .7 + s * 9) * .05 - .02; q.j.set(b, 0, 0, 0); },
    glitch(t, s, q) { const k = Math.floor(t / .62 + s * 9), u = t / .62 + s * 9 - k, r = dice(k), on = r > .5 && u < .55 ? 1 : 0; q.go = r > .82 ? 0 : 1.1; q.ph = r > .82 ? 0 : 1.2; if (on) { q.x = Math.round((dice(k + 5) - .5) * 5) * .11; q.y = Math.round((dice(k + 8) - .5) * 3) * .08; if (r > .84) { q.w = 1.2; q.h = .82; } if (r < .57) q.w = -1; } q.j.set(on, 0, 0, 0); },
    void(t, s, q) { const b = Math.sin(t * .8 + s * 9); q.go = .5; q.ph = .5; q.y = Math.sin(t * .6 + s * 5) * .06; q.roll = Math.sin(t * .43 + s * 3) * .14; q.w = 1 + b * .035; q.h = 1 - b * .035; q.j.set(Math.sin(t * .9 + s * 9) * .75, 1, 0, 0); },
  };
  /* Sets a mutant in motion after the caller has placed it, and feeds one shared cloud of square specks: one draw call however many there are. */
  function makeMutants({ T, vec, scene, cam, review, portrait }) {
    const MAX = portrait ? 90 : review ? 110 : 220, list = [], spare = [], inks = new Map(), ink = (h) => { let v = inks.get(h); if (!v) inks.set(h, (v = vec(h))); return v; }; let mesh = null, A, C, S, n = 0, was = 0;
    function make() {
      const g = new T.BufferGeometry(), f = (k, m) => { const a = new T.BufferAttribute(new Float32Array(MAX * m), m); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }; A = f("position", 3); C = f("aC", 3); S = f("aS", 2);
      mesh = new T.Points(g, new T.ShaderMaterial({ depthWrite: false, transparent: true, vertexShader: "attribute vec3 aC; attribute vec2 aS; varying vec3 vC; varying vec2 vS; void main() { vC = aC; vS = aS; gl_PointSize = aS.x; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec3 vC; varying vec2 vS; void main() { vec2 q = floor(gl_PointCoord * vS.x), m = q - floor(vS.x * .5); float e = vS.x - 1.; if (vS.y > .5 && vS.y < 1.5 && m.x != 0. && m.y != 0. && abs(m.x) + abs(m.y) > vS.x * .24) discard; if (vS.y > 1.5 && vS.y < 2.5) { bool h = q.x < .5 || q.x > e - .5, v = q.y < .5 || q.y > e - .5; if (h == v) discard; } if (vS.y > 2.5 && abs(q.x + q.y - e + (q.y > e * .5 ? -1. : 1.) * floor(vS.x * .25)) > 1.) discard; gl_FragColor = vec4(vC, 1.); }" })); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
    }
    const motes = {
      /* a speck for this frame only. shape: 0 square, 1 star, 2 bubble, 3 spark */
      put(x, y, z, col, size, shape = 0) { if (n >= MAX) return; if (!mesh) make(); const c = ink(col), i = n++; A.array[i * 3] = x; A.array[i * 3 + 1] = y; A.array[i * 3 + 2] = z; C.array[i * 3] = c.x; C.array[i * 3 + 1] = c.y; C.array[i * 3 + 2] = c.z; S.array[i * 2] = size; S.array[i * 2 + 1] = shape; },
      spawn(p, vx, vy, life, col, size, shape = 0, g = 0, col2 = col) { if (list.length >= MAX * .7) return; const q = spare.pop() || {}; q.x = p.x; q.y = p.y; q.z = p.z; q.vx = vx; q.vy = vy; q.a = q.life = life; q.col = col; q.col2 = col2; q.size = size; q.shape = shape; q.g = g; list.push(q); },
      flush(t) {
        const dt = clamp(t - was, 0, .1); was = t; for (let i = list.length; i--;) { const q = list[i]; q.a -= dt; if (q.a <= 0) { spare.push(q); list[i] = list[list.length - 1]; list.pop(); continue; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const k = q.a / q.life; motes.put(q.x, q.y, q.z, k > .5 ? q.col : q.col2, q.shape === 1 ? (k > .75 || k < .25 ? Math.max(1, q.size - 2) : q.size) : Math.max(1, Math.round(q.size * Math.min(1, k * 2.4))), q.shape === 1 && (k > .75 || k < .25) && q.size < 4 ? 0 : q.shape); }
        if (!mesh) return; mesh.visible = n > 0; if (n) { mesh.geometry.setDrawRange(0, n); A.needsUpdate = C.needsUpdate = S.needsUpdate = true; } n = 0;
      },
      clear() { spare.push(...list); list.length = 0; },
    };
    const q = { j: new T.Vector4() }, v = new T.Vector3(), look = new T.Vector3(), qi = new T.Quaternion(), M = DF.MUT;
    /* m sits where a normal fish would be, `size` is its scale. big = world pixels per speck, 1 in the lagoon */
    function mutant(m, t, size, o = {}) {
      if (!m.x) { // the fish of high tide leave light behind
        const a = m.aura; if (!a || o.calm || o.quiet || (t < m.due && t > m.due - 9)) return; m.due = t + a.gap * (.6 + Math.random() * .8); m.updateMatrixWorld(); const p = a.p[Math.random() * a.p.length | 0], r = () => Math.random() - .5, b = o.big || 1;
        motes.spawn(m.localToWorld(v.set(p[0] + r() * .06, p[1] + r() * .06, .08)), r() * (a.vx || 0), (a.vy || 0) * (.6 + Math.random() * .8), a.life * (.7 + Math.random() * .6), a.c, a.size * b, a.shape || 0, 0, a.d); return;
      }
      const u = m.material.uniforms, s = o.seed || 0, k = m.x, calm = o.calm, e = m.skin, big = o.big || 1; q.go = q.ph = q.w = q.h = 1; q.x = q.y = q.roll = q.turn = q.glance = 0; q.j.set(k === "cyclops" ? .8 : 0, 0, k === "storm" ? 1 : 0, 0); u.uMt.value = calm ? 2 : t + s * 20; if (!calm) MOVE[k](t, s, q); u.uJ.value.copy(q.j); m.mv.go = q.go; m.mv.ph = q.ph;
      m.scale.set(size * q.w, size * q.h, size); m.position.x += q.x * size; m.position.y += q.y * size; m.rotation.z += q.roll; m.rotation.y += q.turn;
      if (k === "cyclops") { qi.setFromEuler(m.rotation).invert(); look.copy(cam.position).sub(m.position).normalize(); look.x += q.glance * .9 * (s > .5 ? 1 : -1); look.normalize(); u.uShine.value.copy(look).add(v.set(-.36, .42, 0)).normalize().applyQuaternion(qi); u.uLook.value.copy(look).applyQuaternion(qi); return; }
      if (calm || o.quiet) return; const due = t > m.due || t < m.due - 9, at = (x, y, z = 0) => m.localToWorld(v.set(x, y, z)), R = Math.random, b = e.body3, any = () => at(lerp(b.x, b.x1, R()), lerp(b.y, b.y1, R()), .12); if (due || k === "zombie" || k === "void" || (k === "glitch" && q.j.x)) m.updateMatrixWorld();
      if (k === "slime" && due) { m.due = t + .4 + R() * .5; motes.spawn(at(lerp(b.x, b.x1, .15 + R() * .7), b.y - .16), 0, -.12, 1.5, M.slime.c, 3 * big, 0, .55, M.slime.d); }
      if (k === "zombie") { for (let i = 0; i < 2; i++) { const a = t * (3.1 + i) + i * 3 + s * 9, p = at(Math.cos(a) * .3 - .05, b.y1 + .14 + Math.sin(a * 1.7) * .07, Math.sin(a) * .2); motes.put(p.x, p.y, p.z, "#2a2320", 2 * big); } if (due) { m.due = t + .7 + R() * .7; motes.spawn(at(b.x + .1, b.y1 - .1, .1), (R() - .5) * .12, .42, 1.3, "#a9c063", 4 * big, 2, 0, "#7d9a4c"); } }
      if (k === "twohead" && due) { m.due = t + .05; const w = (t / 6.5 + s) % 1; if ((w > .815 && w < .83) || (w > .885 && w < .9)) { m.due = t + .3; for (let i = 0; i < 4; i++) motes.spawn(at(b.x1 - .06, 0, .15), .3 + R() * .6, (R() - .5) * 1.4, .35, i % 2 ? "#ffeed5" : "#f4b52e", 2 * big); } }
      if (k === "crystal" && due) { m.due = t + .22 + R() * .35; const h = e.shards[R() * e.shards.length | 0], l = h.l * (.5 + R() * .5); motes.spawn(at(h.p[0] + Math.cos(h.a) * l, h.p[1] - Math.sin(h.a) * l, .16), 0, 0, .55, "#fff6fb", 5 * big, 1, 0, "#fbdcee"); }
      if (k === "storm" && due) { m.due = t + (q.j.x ? .035 : .5 + R() * .7); const p = R() < .5 ? at(e.emit[0], e.emit[1], .05) : any(); motes.spawn(p, (R() - .5) * 2.2, (R() - .5) * 2.2, .16 + R() * .16, R() < .4 ? "#fffaf0" : "#ffe25e", (q.j.x ? 5 : 4) * big, R() < .6 ? 3 : 0, 0, "#f3a93a"); }
      if (k === "magma" && due) { m.due = t + (q.j.x > .4 ? .05 : .2) + R() * .12; const p = at(e.emit[0] + (R() - .5) * .08, e.emit[1], 0), hot = R() < .78; motes.spawn(p, (R() - .5) * (hot ? .7 : .2), hot ? .7 + R() * .9 : .5, hot ? .55 + R() * .4 : 1.2, hot ? "#ffd25e" : "#6b5a5e", (hot ? 2 + (R() * 2 | 0) : 4) * big, 0, hot ? 1.1 : -.1, hot ? "#ee5f22" : "#4a3d44"); }
      if (k === "glitch" && q.j.x) { const f = Math.floor(t * 12); for (let i = 0; i < 4; i++) { const p = at(lerp(b.x - .25, b.x1 + .2, dice(f + i * 7 + s)), lerp(b.y - .12, b.y1 + .12, dice(f * 1.3 + i * 5)), .15); motes.put(p.x, p.y, p.z, ["#62ddd4", "#e8508c", "#fffaf0", "#17131f"][i], (3 + i % 2 * 2) * big); } }
      if (k === "void") { const r = e.ring; for (let i = 0; i < 4; i++) { const a = t * (1.5 - i * .13) + i * 1.7 + s * 6, d = r.a + r.w * (i % 2 ? 2.6 : -.2), x = Math.cos(a) * d, y = -Math.sin(a) * d * r.k, c = Math.cos(r.t), z = Math.sin(r.t), p = at(r.p[0] + x * c - y * z, r.p[1] + x * z + y * c, Math.sin(a) * d); motes.put(p.x, p.y, p.z, i ? "#d9c6ff" : "#ffe2a0", (i ? 2 : 4) * big); } if (due) { m.due = t + .16; const a = R() * TAU, p = at(Math.cos(a) * .85, Math.sin(a) * .7, .1); motes.spawn(p, (m.position.x - p.x) * 1.35, (m.position.y - p.y) * 1.35, .62, "#b79cf0", 2 * big, 0, 0, "#6b46c8"); } }
    }
    return { mutant, motes };
  }


  // ====================================================================== one shared camera for portraits: fish on cards, decor in the shop
  let P = null;
  DF.portrait = function () {
    if (P) return P; const cv = document.createElement("canvas"); cv.className = "df-px"; const w = new World(cv, "portrait"); w.U.airR.value.set(500, 900); w.U.seaR.value.set(500, 900); let cur = null, home = new T.Vector3();
    const swap = (o) => { if (cur) { w.scene.remove(cur); if (cur.free) cur.free(); else cur.traverse((q) => { if (q.geometry && !q.geometry.keep) q.geometry.dispose(); if (q.material && q.material.own) q.material.dispose(); }); } cur = o; if (o) w.scene.add(o); };
    P = {
      cv, w, swap,
      show(sp, genes, W, H, color) { w.resize(W, H); w.scene.background = color ? new T.Color(...rgb(hexOf(color))) : null; swap(w.fishMesh(sp, genes, 72, { pop: 1 })); const b = DF.fishBox(sp, genes), vh = Math.max(b.h / .8, b.w / .86 / (W / H)), dist = 6; w.cam.fov = 2 * Math.atan(vh / 2 / dist) * 180 / Math.PI; w.motes.clear(); w.cam.position.set(0, 0, dist); w.cam.rotation.set(0, 0, 0); w.cam.updateProjectionMatrix(); home.set(-b.x, -b.y, 0); P.home = home; cur.position.copy(home); },
      tick(t) { if (!cur || !cur.material) return; cur.material.uniforms.uPhase.value = t * 4.5; cur.rotation.y = Math.sin(t * .8) * .6; cur.position.set(home.x * Math.cos(cur.rotation.y), home.y + Math.sin(t * 1.6) * .015, 0); if (cur.x) { cur.rotation.z = 0; cur.material.uniforms.uPhase.value = (cur.ph = (cur.ph || 0) + Math.min(.1, t - (cur.at || t)) * 4.5 * cur.mv.ph); cur.at = t; w.mutant(cur, t, 1, { calm: P.calm, big: 1 }); } else if (cur.aura) w.mutant(cur, t, 1, { calm: P.calm }); w.draw(t); },
      decor(id, W, H) { const g = new T.Group(); w.DECOR[id](g); swap(g); w.motes.clear(); w.resize(W, H); w.scene.background = null; const box = new T.Box3(); g.updateMatrixWorld(true); g.traverse((m) => { if (m.isMesh && m.visible && !(m.material.uniforms.uOpacity.value < 1)) box.expandByObject(m); }); const c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()); if (id === "lamp") { c.x -= .5; s.x -= .9; } const vh = Math.max(s.y / .84, s.x / .88 / (W / H)), dist = 9; w.cam.fov = 2 * Math.atan(vh / 2 / dist) * 180 / Math.PI; w.cam.position.set(c.x, c.y + 1.1, dist); w.cam.lookAt(c.x, c.y, 0); w.cam.updateProjectionMatrix(); w.draw(1); const o = document.createElement("canvas"); o.width = W; o.height = H; o.getContext("2d").drawImage(cv, 0, 0); return o; },
    };
    return P;
  };
})();
