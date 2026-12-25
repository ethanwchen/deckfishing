/* The instruments of Deckfishing. Every sound is computed here, sample by sample, and nothing is downloaded.
   This file knows nothing about speakers: it fills a Clip (two lists of numbers), and sfx.js plays it.
   One key for the whole game: D major pentatonic (D E F# A B), so sounds that overlap always fit together. */
(function () {
  const DF = window.DF = window.DF || {}, SR = 32000, TAU = Math.PI * 2, STEP = [0, 2, 4, 7, 9], { sin, cos, exp, pow, min, max, sqrt, floor, ceil, abs, tan, tanh, PI } = Math;
  /* note(0) is D4, five notes to an octave: note(5) is D5, note(-5) is D3. */
  const note = (i) => 293.665 * pow(2, floor(i / 5) + STEP[((i % 5) + 5) % 5] / 12), db = (d) => pow(10, d / 20);

  /* Chance with a seed, so the same take can be made again in a test. r() is 0 to 1. */
  function dice(seed) {
    let a = (seed * 2654435761) | 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.of = (lo, hi) => lo + (hi - lo) * r(); r.off = (k) => (r() * 2 - 1) * k; r.pick = (L) => L[floor(r() * L.length)]; r.near = (v, k) => v * (1 + (r() * 2 - 1) * k); return r;
  }

  class Clip {
    constructor(sec, r, rate = SR, slow = false) { this.ops = slow ? [] : null; this.rate = rate; this.n = ceil(sec * rate); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.r = r; this.seed = floor(r() * 2e9) | 1; this.tune = 1 + r.off(.0026); }
    pan(p) { const a = (max(-1, min(1, p)) + 1) * PI / 4; return [cos(a) * 1.4142, sin(a) * 1.4142]; }

    /* One mode of something that was struck: a sine that dies away. d is the time until it is gone (60 dB), at the softness of the start. */
    mode(t, f, a, d, p = 0, at = .0012) {
      const { L, R, rate } = this, i0 = max(0, floor(t * rate)), i1 = min(this.n, i0 + ceil(d * 1.15 * rate)); f *= this.tune; if (f > rate * .45 || a === 0) return this; const [gl, gr] = this.pan(p), w = TAU * f / rate, cw = cos(w), sw = sin(w), k1 = exp(-6.91 / (d * rate)), k2 = exp(-1 / (at * rate)); let s = 0, c = 1, e = a, q = a;
      for (let i = i0; i < i1; i++) { const y = s * (e - q), z = s * cw + c * sw; c = c * cw - s * sw; s = z; e *= k1; q *= k2; L[i] += y * gl; R[i] += y * gr; } return this;
    }
    /* Never struck in quite the same spot: each mode comes out a little stronger or weaker. */
    modes(t, f, a, d, list, p = 0, at) { const r = this.r; for (const [k, v, u] of list) this.mode(t, f * k, a * v * r.near(1, k > 1.01 ? .3 : .08), d * u * r.near(1, .1), p, at); return this; }

    /* A tone whose pitch moves. path is [[time, hertz], ...], env [[time, level], ...], harm the strength of each harmonic.
       part = [from, to] and mem draw it in pieces, for the long ones. */
    glide(t, path, env, o = {}) {
      const { L, R, rate } = this, dur = env[env.length - 1][0], i0 = max(0, floor(t * rate)), n = min(this.n - i0, ceil(dur * rate)), [gl, gr] = this.pan(o.p || 0), H = o.harm || [1], K = H.length, g = Float64Array.from(H), P = walk(path, 1), E = walk(env, 0), vib = o.vib || 0, vf = o.vf || 5, va = o.va || .15, M = o.mem || { ph: 0, e: E(0) }, w0 = TAU * this.tune / rate; let { ph, e } = M, w = 0, de = 0;
      const j0 = o.part ? min(n, o.part[0]) : 0, j1 = o.part ? min(n, o.part[1]) : n; for (let j = j0; j < j1; j++) {
        if (!(j & 31)) { const u = j / rate; let f = P(u); de = (E(u + 32 / rate) - e) / 32; if (vib) f *= 1 + vib * min(1, u / va) * sin(TAU * vf * u); w = f * w0; if (o.dull) { const b = sqrt(max(0, e / o.dull)); for (let h = 1, q = b; h < K; h++, q *= b) g[h] = H[h] * q; } }
        ph += w; if (ph > TAU) ph -= TAU; let s1 = sin(ph), y = g[0] * s1; if (K > 1) { const c2 = 2 * cos(ph); let s0 = 0; for (let h = 1; h < K; h++) { const s2 = c2 * s1 - s0; s0 = s1; s1 = s2; y += g[h] * s2; } } y *= e; e += de; L[i0 + j] += y * gl; R[i0 + j] += y * gr;
      } M.ph = ph; M.e = e; return this;
    }

    /* Noise through a moving filter: air, water, paper. rough makes it crackle, wide spreads it. */
    air(t, path, env, o = {}) {
      const { L, R, rate } = this, dur = env[env.length - 1][0], i0 = max(0, floor(t * rate)), n = min(this.n - i0, ceil(dur * rate)), [gl, gr] = this.pan(o.p || 0), P = walk(path, 1), E = walk(env, 0), k = 1 / (o.q || .7), kind = o.kind || "band", wide = o.wide == null ? .6 : o.wide, m = sqrt(1 - wide), v = sqrt(wide), rough = o.rough || 0, gn = o.grain || .003, M = o.mem || {};
      if (!M.x) Object.assign(M, { x: (this.seed ^ (i0 * 7919 + n * 31 + 1)) | 1, l1: 0, l2: 0, r1: 0, r2: 0, e: E(0), g0: 1, g1: 1, gi: 0 }); let { x, l1, l2, r1, r2, e, g0, g1, gi } = M, a1 = 0, a2 = 0, a3 = 0, de = 0; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x / 2147483648; };
      const j0 = o.part ? min(n, o.part[0]) : 0, j1 = o.part ? min(n, o.part[1]) : n; for (let j = j0; j < j1; j++) {
        if (!(j & 31)) { const u = j / rate, g = tan(PI * min(rate * .45, P(u)) / rate); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; de = (E(u + 32 / rate) - e) / 32; }
        if (rough && gi-- <= 0) { gi = floor(gn * rate * (.4 + abs(rnd()) * 1.4)); g1 = 1 - rough + rough * pow(abs(rnd()), 2.2) * 2.6; } g0 += (g1 - g0) * .06;
        const c = rnd() * m, nl = c + rnd() * v, nr = c + rnd() * v, v3 = nl - l2, y1 = a1 * l1 + a2 * v3, y2 = l2 + a2 * l1 + a3 * v3, w3 = nr - r2, z1 = a1 * r1 + a2 * w3, z2 = r2 + a2 * r1 + a3 * w3; l1 = 2 * y1 - l1; l2 = 2 * y2 - l2; r1 = 2 * z1 - r1; r2 = 2 * z2 - r2;
        const s = e * (rough ? g0 : 1); e += de; L[i0 + j] += (kind === "band" ? y1 * k : kind === "low" ? y2 : nl - k * y1 - y2) * s * gl; R[i0 + j] += (kind === "band" ? z1 * k : kind === "low" ? z2 : nr - k * z1 - z2) * s * gr;
      } Object.assign(M, { x, l1, l2, r1, r2, e, g0, g1, gi }); return this;
    }

    /* A plucked string (Karplus and Strong): a burst of noise going round and round, a little duller each time. */
    pluck(t, f, a, d = 1.4, p = 0, o = {}) {
      const { L, R, rate } = this, i0 = max(0, floor(t * rate)), i1 = min(this.n, i0 + ceil(d * rate)), [gl, gr] = this.pan(p), T = rate / (f * this.tune), S = o.dull == null ? .5 : o.dull, N = floor(T - S - .1), fr = T - S - N, ap = (1 - fr) / (1 + fr), rho = pow(.001, 1 / (f * d)), buf = new Float32Array(N), nz = dice(this.seed + f * 13 + t * 7001), q = o.soft == null ? .55 : o.soft; let lp = 0, lq = 0, mean = 0;
      for (let i = 0; i < N; i++) { lp += ((nz() * 2 - 1) - lp) * (1 - q); lq += (lp - lq) * (1 - q * .6); buf[i] = lq; mean += lq; } mean /= N; let big = 1e-6; for (let i = 0; i < N; i++) { buf[i] -= mean; big = max(big, abs(buf[i])); } const pos = floor(N * .23); for (let i = N - 1; i >= pos; i--) buf[i] -= buf[i - pos] * .6; for (let i = 0; i < N; i++) buf[i] /= big;
      let k = 0, was = 0, xa = 0, ya = 0; for (let i = i0; i < i1; i++) { const x = buf[k], y0 = (1 - S) * x + S * was; was = x; const y = ap * (y0 - ya) + xa; xa = y0; ya = y; buf[k] = y * rho; if (++k === N) k = 0; const s = x * a * min(1, (i - i0) / 40); L[i] += s * gl; R[i] += s * gr; } return this;
    }

    // ---- wood
    /* A knock on a plank or a box: three short modes and the touch itself. */
    wood(t, f, a, p = 0, hard = .5) { this.modes(t, f, a, .11, [[1, 1, 1], [2.57, .42, .62], [4.2, .2 * hard + .05, .4]], p, .0009); return this.air(t, [[0, 900 + 2600 * hard]], [[0, a * .5 * hard], [.004, a * .22 * hard], [.016, 0]], { p, wide: .2 }); }
    /* Something soft and heavy put down. The upper parts are there for small laptop speakers. */
    thud(t, f, a, d = .2, p = 0) { return this.glide(t, [[0, f * 1.7], [.03, f * 1.08], [d, f * .92]], [[0, 0], [.004, a], [.03, a * .72], [d, 0]], { p, harm: [1, .38, .16, .05] }); }
    marimba(t, f, a, p = 0, d = 1) { const k = pow(440 / f, .35) * d; this.modes(t, f, a, .55 * k, [[1, 1, 1], [3.93, .24, .3], [9.2, .06, .12]], p, .0016); return this.air(t, [[0, 1300]], [[0, a * .12], [.012, 0]], { p, wide: .2 }); }
    /* The thumb piano is the voice of the game: a metal tongue on a wooden box. */
    kalimba(t, f, a, p = 0, d = 1) { const k = pow(440 / f, .3) * d; this.modes(t, f, a, 1.25 * k, [[1, 1, 1], [1.0023, .22, 1.2], [2.0, .13, .5], [5.42, .13, .12], [8.9, .035, .06]], p, .0018); this.mode(t, 236, a * .2, .07, p); return this.air(t, [[0, 1500]], [[0, a * .1], [.009, 0]], { p, wide: .2 }); }

    // ---- brass
    coin(t, f, a, p = 0, d = 1) { this.modes(t, f, a, .34 * d, [[1, 1, 1], [1.006, .5, .9], [1.71, .34, .6], [2.43, .2, .4], [3.2, .07, .25]], p, .0011); this.mode(t, f * .31, a * .22, .06, p); return this.air(t, [[0, 3000]], [[0, a * .16], [.006, 0]], { p, wide: .3 }); }
    bell(t, f, a, d = 1.6, p = 0, at = .002) { return this.modes(t, f, a, d, [[.5, .3, 1.15], [1, 1, 1], [1.0035, .45, .95], [2.004, .34, .6], [2.76, .16, .42], [4.07, .07, .24]], p, at); }
    /* Glass and pearls: a round start, hardly any body. */
    glass(t, f, a, d = .7, p = 0, at = .003) { return this.modes(t, f, a, d, [[1, 1, 1], [1.004, .4, 1.1], [2.32, .16, .45], [3.86, .05, .25]], p, at); }
    /* Soft brass far away: the louder it gets the brighter it gets. */
    horn(t, f, a, d, p = 0, o = {}) { const up = o.up || d * .3; for (const k of [-1, 1]) this.glide(t, [[0, f * (o.from || .985) * (1 + k * .0016)], [up * .6, f * (1 + k * .0016)], [d, f * (1 + k * .0016)]], [[0, 0], [up * .5, a * .3], [up, a * .5], [d * .7, a * .36], [d, 0]], { p: p + k * .25, harm: [1, .55, .36, .2, .11, .05], dull: a * .5, vib: .003, vf: 4.6, va: d * .5 }); return this; }

    // ---- soft keys, a voice, a pad
    keys(t, f, a, d = 2.4, p = 0, o = {}) {
      const { L, R, rate } = this, i0 = max(0, floor(t * rate)), i1 = min(this.n, i0 + ceil(d * rate)), [gl, gr] = this.pan(p), k = exp(-(o.fall || 5.2) / (d * rate)), hit = o.hit == null ? 1 : o.hit, ea = o.ease || .004, km = exp(-1 / (.22 * rate)), kt = exp(-1 / (.05 * rate)), w = TAU * f * this.tune / rate; let e = a, m = 1.1 * hit, tn = .16 * hit, ph = 0;
      for (let i = i0, j = 0; i < i1; i++, j++) { ph += w; const tr = 1 + .1 * sin(TAU * 4.1 * j / rate), up = 1 - exp(-j / (ea * rate)), out = min(1, (i1 - i) / (rate * (o.out || .08))), y = e * up * out * tr * (sin(ph + (.18 + m) * sin(ph)) * .9 + .16 * sin(ph * 2.001) + tn * sin(ph * 7)); e *= k; m *= km; tn *= kt; L[i] += y * gl; R[i] += y * gr; } return this;
    }
    /* Somebody hums with a closed mouth. */
    hum(t, f, a, d, p = 0) { this.glide(t, [[0, f * .955], [.07, f * 1.004], [d * .8, f], [d, f * .985]], [[0, 0], [.05, a * .8], [.13, a], [d * .7, a * .75], [d, 0]], { p, harm: [1, .5, .2, .1, .035, .02], vib: .007, vf: 5.1, va: .3 }); return this.air(t, [[0, 520]], [[0, 0], [.04, a * .1], [d, 0]], { p, q: 1.4, wide: .3 }); }
    pad(t, f, a, d, p = 0, up = .4) { for (const k of [-1, 1]) this.glide(t, [[0, f * (1 + k * .0018)]], [[0, 0], [d * up, a * .5], [d * .6, a * .42], [d, 0]], { p: p + k * .5, harm: [1, .22, .1, .03] }); return this; }

    // ---- water
    /* One bubble. Small bubbles are high and short, and the pitch climbs as it nears the surface. */
    bubble(t, f, a, p = 0, rise = .9) { const d = min(.22, 34 / f + .018); return this.glide(t, [[0, f], [d, f * (1 + rise)]], [[0, 0], [.0025, a], [d * .35, a * .34], [d, 0]], { p }); }
    /* Many bubbles: n of them between t and t + d, low ones first. */
    bubbles(t, d, n, a, lo = 380, hi = 1900, o = {}) { const r = this.r; for (let i = 0; i < n; i++) { const u = pow(r(), o.lean || 1.5), f = lo * pow(hi / lo, min(1, r() * .8 + u * .25)); this.bubble(t + u * d, f, a * pow(lo / f, .45) * r.of(.35, 1) * (1 - u * .55), r.off(o.wide || .7), r.of(.35, 1.1)); } return this; }
    /* Something falls in: the slap, the hollow under it, spray, then bubbles and a few drops coming back. */
    splash(t, a, size = 1, o = {}) {
      const r = this.r, d = .2 + size * .26, top = r.near(2300, .14) / pow(size, .3); this.thud(t, r.near(130 / sqrt(size), .08), a * .62, .13 + size * .09); this.air(t, [[0, top], [.05, top * .72], [d, 420]], [[0, 0], [.007, a * .8], [.045, a * .5], [d * .45, a * .2], [d, 0]], { q: .6, wide: .8, rough: .35, grain: .006 }); this.air(t + .012, [[0, 520], [d, 240]], [[0, 0], [.02, a * .5], [d * .8, 0]], { q: .8, wide: .5 });
      this.bubbles(t + .035, d * 1.15, floor(9 + size * 15), a * .4, 330 / sqrt(size), 1700, { wide: .8 }); if (!o.dry) for (let i = 0, k = floor(2 + size * 4); i < k; i++) this.bubble(t + d * .7 + r() * d * 1.2, r.of(800, 1900), a * .12 * r.of(.4, 1), r.off(.8), 1.2); return this;
    }

    // ---- paper and rope
    paper(t, d, a, o = {}) { const r = this.r, f = r.near(o.f || 2300, .1); this.air(t, [[0, f * .75], [d * .45, f * 1.25], [d, f * .8]], [[0, 0], [d * .22, a * .7], [d * .5, a], [d * .8, a * .4], [d, 0]], { q: .75, wide: .55, rough: .72, grain: .0035, p: o.p }); return this.air(t, [[0, 700], [d, 460]], [[0, 0], [d * .4, a * .55], [d, 0]], { q: .8, wide: .4, p: o.p }); }
    /* A rope under load: it sticks and slips, and the wood around it answers. */
    creak(t, d, f0, f1, a, p = 0) { let u = 0, k = 0; const r = this.r; while (u < d && k++ < 90) { const q = u / d, f = f0 * pow(f1 / f0, q), v = a * sin(PI * min(1, q * .96 + .03)) * r.of(.6, 1); this.mode(t + u, r.near(415, .02), v, .035, p); this.mode(t + u, r.near(890, .03), v * .5, .022, p); this.mode(t + u, 205, v * .45, .04, p); u += 1 / f * r.of(.86, 1.14); } return this; }

    /* The last steps for every clip: no rumble, tape softness, gentle saturation, clean edges and the right loudness.
       lu is the loudness of its loudest tenth of a second. soft is for beside the cards: rounder, duller, and it eases in. */
    finish(o = {}) {
      const { rate, n } = this, soft = o.soft, lp = min(o.lp || 8500, soft ? 3000 : 1e9), at = max(o.ease || .0012, soft ? .01 : 0), both = (f) => ["L", "R"].map((x) => () => f(x)); let top = 0, pk = 0, g = 1;
      return [...both((x) => biquad(this[x], "high", o.hp || 55, rate)), ...both((x) => { biquad(this[x], "low", lp, rate); if (soft) biquad(this[x], "low", lp * 1.5, rate); for (const v of this[x]) top = max(top, abs(v)); }),
        ...both((x) => { const X = this[x], d = o.drive || .9, k = d / (top || 1), m = 1 / tanh(d); for (let i = 0; i < n; i++) X[i] = tanh(X[i] * k) * m; }),
        () => { const { L, R } = this; let end = n; while (end > 64 && abs(L[end - 1]) < .0006 && abs(R[end - 1]) < .0006) end--; end = min(n, end + 64); const fade = min(floor(end / 3), floor(rate * (o.fade || .03))), a1 = floor(rate * at); for (const X of [L, R]) { for (let i = 0; i < a1 && i < end; i++) X[i] *= .5 - .5 * cos(PI * i / a1); for (let i = 0; i < fade; i++) X[end - 1 - i] *= .5 - .5 * cos(PI * i / fade); } this.L = L.slice(0, end); this.R = R.slice(0, end); this.n = end; },
        () => { if (top) g = db((o.lu == null ? -20 : o.lu) - loud(this.L, this.R, rate)); }, ...both((x) => { for (const v of this[x]) pk = max(pk, abs(v)); }), () => { if (pk * g > .82) g = .82 / pk; }, ...both((x) => { const X = this[x]; for (let i = 0; i < X.length; i++) X[i] *= g; })];
    }
    done(o) { for (const f of this.finish(o)) f(); return this; }
  }
  /* A slow clip only writes down what it was asked to draw, so sfx.js can do it a little at a time. */
  for (const k of ["mode", "glide", "air", "pluck", "keys"]) { const f = Clip.prototype[k]; Clip.prototype[k] = function (...a) { if (!this.ops) return f.apply(this, a); this.ops.push(() => f.apply(this, a)); return this; }; }

  /* A line through points, read at time u. geo is for pitch, the other for loudness (bent, so that fades sound even). */
  function walk(P, geo) { let i = 0; if (P.length === 1) return () => P[0][1]; const v = geo ? P.map((p) => Math.log(p[1])) : P.map((p) => sqrt(max(0, p[1]))); return (u) => { while (i < P.length - 2 && u > P[i + 1][0]) i++; while (i > 0 && u < P[i][0]) i--; const k = max(0, min(1, (u - P[i][0]) / (P[i + 1][0] - P[i][0] || 1e-9))), y = v[i] + (v[i + 1] - v[i]) * k; return geo ? exp(y) : y * y; }; }
  function biquad(X, kind, f, rate, q = .7071, gain = 0) {
    const w = TAU * min(f, rate * .45) / rate, c = cos(w), al = sin(w) / (2 * q); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (kind === "low") { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (kind === "high") { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); } else { const A = pow(10, gain / 40), s = 2 * sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s); a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < X.length; i++) { const x = X[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; X[i] = y; } return X;
  }
  /* Loudness of the loudest 100 ms, weighted like the ear does it (after ITU-R BS.1770, without its gates). */
  function loud(L, R, rate) { const W = max(1, floor(rate * .1)), H = floor(W / 4), n = L.length, E = new Float64Array(ceil(n / H) + 1); for (const X of [L, R]) { const Y = Float32Array.from(X); biquad(Y, "high", 60, rate, .5); biquad(Y, "shelf", 1500, rate, .7071, 4); for (let i = 0; i < n; i++) E[floor(i / H)] += Y[i] * Y[i]; } let best = 1e-12; for (let i = 0; i < E.length; i++) best = max(best, (E[i] + (E[i + 1] || 0) + (E[i + 2] || 0) + (E[i + 3] || 0)) / W); return -.691 + 10 * Math.log10(best); }

  DF.audio = Object.assign(DF.audio || {}, { SR, Clip, dice, note, db, walk, biquad, loud });
})();
