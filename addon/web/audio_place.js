/* Where you are, and the music. A bed is two or three recordings of different length that turn over each other, made once
   and then only played, which costs next to nothing. Frogs, birds and drips come by themselves, now and then. */
(function () {
  const DF = window.DF, A = DF.audio, { note: N, Clip, biquad, db } = A, { min, max, floor, round, sin, cos, PI, sqrt } = Math, st = (n) => 293.665 * 2 ** (n / 12), RATE = 24000;

  /* A bed layer is a list of small steps, so making it never holds up a frame. LAP seconds at the end melt into the start. */
  const LAP = 1.6;
  function layer(sec, lu, draw, o = {}) {
    return { sec, lu, steps(seed, soft) {
      const r = A.dice(seed), c = new Clip(sec + LAP, r, RATE), all = sec + LAP, L = draw(c, r, all), n = floor(sec * RATE), k = floor(LAP * RATE), side = (f) => { for (const x of ["L", "R"]) L.push(() => f(x)); }; let e = 0, p = 0, g = 1; c.tune = 1;
      side((x) => biquad(c[x], "high", o.hp || 60, RATE)); side((x) => biquad(c[x], "low", min(o.lp || 5000, soft ? 3000 : 1e9), RATE)); side((x) => { const X = c[x]; for (let i = 0; i < k; i++) { const u = i / k * PI / 2; X[i] = X[i] * sin(u) + X[n + i] * cos(u); } c[x] = X.slice(0, n); c.n = n; });
      side((x) => { const Y = biquad(biquad(Float32Array.from(c[x]), "high", 60, RATE, .5), "shelf", 1500, RATE, .7071, 4); for (let i = 0; i < n; i++) { e += Y[i] * Y[i]; p = max(p, Math.abs(c[x][i])); } }); L.push(() => { g = min(db(lu + .691) / sqrt(e / n + 1e-12), .6 / p); }); side((x) => { const X = c[x]; for (let i = 0; i < n; i++) X[i] *= g; }); return { c, L }; } };
  }
  /* A long drawing in pieces of two seconds. */
  const pieces = (c, all, f) => { const mem = {}, n = Math.ceil(all * RATE), W = 1536 * 32, L = []; for (let i = 0; i < n; i += W) L.push(() => f({ part: [i, i + W], mem })); return L; };
  /* Something that swells and sinks for the whole length: points at random distances. */
  const swell = (r, all, lo, hi, a, b) => { const P = []; let t = 0, up = r() < .5; while (t < all) { P.push([t, up ? r.of(b * .7, b) : r.of(a, a * 1.4)]); t += r.of(lo, hi); up = !up; } P.push([all, a]); return P; };
  const flow = (c, r, all, f0, f1, a, b, o = {}) => { const P = swell(r, all, o.lo || 2, o.hi || 5, f0, f1), E = swell(r, all, o.lo || 1.6, o.hi || 4.5, a, b); return pieces(c, all, (q) => c.air(0, P, E, { q: .5, wide: .9, ...o, ...q })); };
  const tone = (c, r, all, f, lo, hi, a, b, o) => { const E = swell(r, all, lo, hi, a, b), mem = { ph: r() * 6, e: E[0][1] }; return pieces(c, all, (q) => c.glide(0, [[0, f]], E, { ...o, ...q, mem })); };
  /* n small things, spread over the length. */
  const dots = (all, n, f) => { const L = []; for (let k = 0; k < n; k += 40) L.push(() => { for (let i = k; i < min(n, k + 40); i++) f(all * (i + .5) / n); }); return L; };

  const LAYERS = {
    pond: layer(19.3, -29, (c, r, all) => [...flow(c, r, all, 260, 620, .1, .5), ...flow(c, r, all, 900, 1500, .01, .09), ...dots(all, 34, (t) => c.bubble(t + r.off(.4), r.of(330, 820), r.of(.04, .2), r.off(.8), r.of(.3, .8)))]),
    reeds: layer(13.1, -36, (c, r, all) => [...flow(c, r, all, 700, 1500, .04, .3, { lo: 2.2, hi: 4.4, rough: .2, grain: .02 })]),
    river: layer(17.9, -26, (c, r, all) => [...flow(c, r, all, 480, 900, .3, .5), ...flow(c, r, all, 1300, 2300, .07, .15), ...dots(all, 420, (t) => c.bubble(t + r.off(.2), 380 * 4 ** (r() * r()), .05 + .22 * r() ** 3, r.off(.9), r.of(.3, 1)))]),
    brook: layer(11.7, -32, (c, r, all) => dots(all, 260, (t) => c.bubble(t + r.off(.15), 620 * 2.6 ** r(), .04 + .2 * r() ** 2, r.off(1), r.of(.4, 1.1)))),
    reef: layer(18.7, -28, (c, r, all) => [...flow(c, r, all, 240, 700, .1, .6, { lo: 2.6, hi: 4.6 }), ...flow(c, r, all, 600, 1300, .02, .16, { lo: 2, hi: 4 })]),
    /* A reef crackles, very quietly: that is shrimp. */
    shrimp: layer(12.3, -41, (c, r, all) => dots(all, 190, (t) => c.mode(t + r.off(.2), r.of(1600, 3100), .1 + .5 * r() ** 4, .014, r.off(1)))),
    sea: layer(31.1, -26, (c, r, all) => { const L = []; let t = -2; while (t < all) { const d = r.of(6.5, 9), a = r.of(.6, 1), at = max(0, t), p = r.off(.3); L.push(...pieces(c, d, (q) => c.air(at, [[0, 260], [d * .45, 760], [d, 280]], [[0, 0], [d * .42, a * .8], [d * .56, a * .55], [d, 0]], { q: .5, wide: .95, p, ...q })), () => c.air(max(0, at + d * .36), [[0, 1500], [d * .4, 700]], [[0, 0], [d * .1, a * .13], [d * .5, 0]], { q: .5, wide: 1, rough: .2, grain: .01 })); t += d * r.of(.72, .9); } return [...L, ...flow(c, r, all, 130, 210, .2, .36, { kind: "low" })]; }),
    trench: layer(23.3, -27, (c, r, all) => [...[[-24, .5, 0], [-23.93, .4, .3], [-17, .34, -.4], [-16.95, .24, .5], [-12, .16, .2], [-5, .07, -.6]].flatMap(([s, a, p]) => tone(c, r, all, st(s), 4, 7, a * .4, a, { p, harm: [1, .3, .12] })), ...flow(c, r, all, 110, 210, .2, .5, { kind: "low", lo: 4, hi: 7 })]),
    sky: layer(21.7, -29, (c, r, all) => [...flow(c, r, all, 280, 900, .05, .5, { lo: 2.6, hi: 5, q: 1.1 }), ...flow(c, r, all, 500, 1500, .02, .2, { lo: 2, hi: 5, q: 1.6 })]),
    rain: layer(17.3, -27, (c, r, all) => [...flow(c, r, all, 900, 1300, .3, .42, { q: .4 }), ...flow(c, r, all, 190, 300, .3, .5, { q: .6 })]),
    roof: layer(11.9, -31, (c, r, all) => dots(all, 620, (t) => { const f = r.pick([420, 510, 640, 780, 980, 1250]) * r.of(.93, 1.07), a = .06 + .5 * r() ** 5, p = r.off(.9); c.mode(t + r.off(.03), f, a, .035, p).mode(t, f * 2.6, a * .25, .016, p); })),
    crickets: layer(14.9, -40, (c, r, all) => [[3450, .62, -.7, .8], [3720, .74, .6, .55], [3260, 1.13, .1, .35]].map(([f, g, p, a]) => () => { let t = r() * g, on = 1; while (t < all - .2) { if (r() < .06) on = !on; if (on) for (let k = 0; k < 3; k++) c.glide(t + k * .034, [[0, f], [.022, f * .985]], [[0, 0], [.007, a], [.022, 0]], { p }); t += g * r.of(.96, 1.05); } }), { lp: 4200 }),
    /* High tide warms every place a little. */
    warm: layer(26.3, -31, (c, r, all) => [-12, -5, 0, 2, 4].flatMap((s, i) => tone(c, r, all, st(s) * (1 + r.off(.0015)), 3, 6, .03, .4, { p: (i / 4 - .5) * 1.4, harm: [1, .2, .08] })), { lp: 1800 }),
  };

  const sound = (o) => ({ bus: "world", size: 0, rev: .4, takes: 5, lu: -28, ...o });
  const NATURE = A.nature = {
    drip: sound({ dur: .5, lu: -30, make(c, r) { c.bubble(0, r.near(620, .3), 1, 0, 1).bubble(r.of(.05, .1), r.near(900, .2), .25, 0, 1); } }),
    frog: sound({ dur: 1, lu: -31, rev: .3, make(c, r) { const f = r.of(150, 200), n = 1 + floor(r() * 3); for (let i = 0; i < n; i++) c.glide(i * .24 + r.off(.01), [[0, f * .9], [.05, f * 1.12], [.13, f]], [[0, 0], [.02, .8], [.09, .6], [.14, 0]], { harm: [.6, 1, .5, .3, .12], vib: .09, vf: 38, va: .001 }); } }),
    bird: sound({ dur: 1.3, lu: -34, rev: .55, takes: 7, make(c, r) { const f = r.of(1300, 1950); let t = 0; for (let i = 0, n = 2 + floor(r() * 4); i < n; i++) { const d = r.of(.06, .14), a = f * r.pick([1, 1.12, 1.26, 1.5, .84]); c.glide(t, [[0, a * r.of(.86, 1.1)], [d * .5, a], [d, a * r.of(.8, 1.05)]], [[0, 0], [d * .3, .6], [d * .7, .4], [d, 0]], { harm: [1, .06] }); t += d + r.of(.03, .12); } } }),
    owl: sound({ dur: 1.5, lu: -34, rev: .6, make(c, r) { const f = r.of(300, 340); [[0, .16], [.3, .13], [.46, .55]].forEach(([t, d]) => c.glide(t, [[0, f * .94], [d * .3, f], [d, f * .93]], [[0, 0], [d * .3, .7], [d * .7, .5], [d, 0]], { harm: [1, .1, .04], vib: .006 })); } }),
    gull: sound({ dur: 1.7, lu: -36, rev: .6, make(c, r) { const f = r.of(820, 980); for (let i = 0, n = 1 + floor(r() * 3); i < n; i++) c.glide(i * .42 + r.off(.03), [[0, f * .9], [.07, f * 1.3], [.34, f * .82]], [[0, 0], [.05, .6], [.2, .4], [.36, 0]], { harm: [1, .5, .3, .12], vib: .012, vf: 17, va: .01 }); } }),
    boards: sound({ dur: .9, lu: -33, rev: .25, make(c, r) { c.creak(0, r.of(.35, .6), r.of(12, 18), r.of(20, 32), .6, r.off(.5)); if (r() < .5) c.thud(.5, 110, .5, .15); } }),
    whale: sound({ dur: 4.4, lu: -32, rev: .8, takes: 3, make(c, r) { const f = st(r.pick([-12, -10, -8, -5])); c.glide(0, [[0, f], [1.2, f * r.of(1.2, 1.5)], [2.4, f * r.of(.9, 1.2)], [3.9, f * .75]], [[0, 0], [.9, .5], [2.2, .4], [4, 0]], { harm: [1, .28, .12, .05], vib: .012, vf: 3.1, va: 1 }); } }),
    ping: sound({ dur: 2.2, lu: -33, rev: .8, make(c, r) { c.glass(0, N(r.pick([3, 5, 7])), .5, 1.9, 0, .012).glass(.34, N(r.pick([3, 5])), .12, 1.4, .5, .012); } }),
    chime: sound({ dur: 3, lu: -35, rev: .6, takes: 6, make(c, r) { let t = 0; for (let i = 0, n = 2 + floor(r() * 4); i < n; i++) { c.glass(t, N(r.pick([8, 10, 11, 12, 13])), r.of(.25, .6), 1.5, r.off(.7), .004); t += r.of(.08, .42); } } }),
    gust: sound({ dur: 4.2, lu: -33, rev: .2, takes: 3, make(c, r) { c.air(0, [[0, 320], [1.8, r.of(900, 1300)], [4, 340]], [[0, 0], [1.7, .6], [4, 0]], { q: 1.3, wide: 1 }); } }),
    jump: sound({ dur: .9, lu: -32, rev: .4, make(c, r) { c.splash(0, .5, .3); } }),
    glint: sound({ dur: 1.5, lu: -34, rev: .6, make(c, r) { c.kalimba(0, N(r.pick([3, 5, 7, 8])), .5).kalimba(r.of(.2, .4), N(r.pick([5, 8, 10])), .3, .4); } }),
    /* What the slider for the water plays when you let go. */
    wash: sound({ dur: 2.2, lu: -20, takes: 3, make(c, r) { c.air(0, [[0, 280], [.7, 950], [2, 320]], [[0, 0], [.6, .8], [1.1, .4], [2.1, 0]], { wide: 1, rough: .15, grain: .01 }).bubbles(.5, 1, 9, .3, 380, 1200, { wide: 1 }); } }),
  };

  /* layers by day and by night, and how often what is heard: [name, weight by day, weight by night]. every is the mean pause in seconds. */
  A.PLACES = {
    pond: { beds: ["pond", "reeds"], night: ["crickets"], every: 13, who: [["drip", 4, 4], ["jump", 2, 1], ["bird", 3, 0], ["frog", .4, 3], ["owl", 0, .7]] },
    river: { beds: ["river", "brook"], night: ["crickets"], every: 15, who: [["bird", 4, 0], ["jump", 2, 2], ["owl", 0, 1.5], ["boards", 1, 1]] },
    reef: { beds: ["reef", "shrimp"], every: 12, who: [["drip", 3, 3], ["jump", 2, 1], ["gull", .8, 0], ["ping", .5, 1]] },
    sea: { beds: ["sea"], every: 18, who: [["gull", 2, 0], ["boards", 3, 3], ["jump", 1, 1], ["whale", .2, .7]] },
    trench: { beds: ["trench"], every: 17, who: [["ping", 4, 4], ["whale", 1.5, 1.5], ["drip", 2, 2]] },
    sky: { beds: ["sky"], every: 11, who: [["chime", 5, 5], ["gust", 2, 2], ["bird", .6, 0]] },
    rain: { beds: ["rain", "roof"], every: 9, who: [["drip", 5, 5], ["boards", .5, .5]] },
  };
  A.layers = LAYERS;

  // ---- the music: soft keys, a bass and a thumb piano that make it up as they go
  const CH = { D: [-24, [-8, -5, -1, 2]], G: [-19, [-8, -3, 0, 7]], Em: [-22, [-7, -3, 0, 4]], Bm: [-15, [-8, -5, 0, 4]], A: [-17, [-7, -3, 0, 2]], Fm: [-20, [-10, -5, -1, 2]], D6: [-24, [-5, -3, 0, 4]] };
  const WAYS = [["D", "G"], ["D", "Bm", "G", "A"], ["Em", "A", "D", "G"], ["G", "Fm", "Em", "A"], ["Bm", "G", "D", "A"], ["G", "D6", "Em", "D"], ["D6", "Em", "G", "D"]], BEATS = [[0, 1, 1.5, 3], [0, .5, 1.5], [.5, 1, 2, 2.5], [0, 1.5, 2], [1, 1.5, 2, 3], [0, 2]];
  /* One piece of about a minute: { len, rest, list: [{ t, i: instrument, s: semitones from D4, v, p }] }. The pause after it is part of the music. */
  A.tune = function (r, night) {
    const way = r.pick(WAYS), beat = 60 / (night ? r.of(52, 58) : r.of(57, 65)), long = way.length === 2 ? 2 : r() < .3 ? 2 : 1, bars = max(8, round((night ? 46 : 54) / (beat * 4) / (way.length * long)) * way.length * long), list = [], lead = r() < .68 ? "kalimba" : "pluck", brush = !night && r() < .4, add = (t, i, s, v, p = 0) => list.push({ t: max(0, t + r.off(.012)), i, s, v, p });
    /* A short idea, and small changes to it, so the ear has something to come back to. */
    const idea = (from) => { let i = from; return r.pick(BEATS).map((b) => { i = max(2, min(11, i + r.pick([-2, -1, -1, 1, 1, 2, 3]))); return [b, i]; }); }, ONE = idea(5 + floor(r() * 3)), TWO = idea(6 + floor(r() * 3)), semi = (i) => floor(i / 5) * 12 + [0, 2, 4, 7, 9][((i % 5) + 5) % 5];
    for (let b = 0; b < bars; b++) {
      const t = b * beat * 4, [bass, top] = CH[way[floor(b / long) % way.length]], fresh = b % long === 0, last = b >= bars - 2, fade = b === 0 ? .8 : last ? .72 : 1;
      /* a chord rolls in, or opens slowly over the bar */
      if (fresh) { const g = r.of(.03, .09), slow = b > 0 && !last && r() < .45, when = [0, g, beat * (long > 1 ? 1 : .5), beat * (long > 1 ? 2 : 1)]; top.forEach((s, k) => add(t + (slow ? when[k] : k * g), "keys", s, r.of(.3, .4) * fade, (k / 3 - .5) * .7)); if (b) add(t + r.of(0, .02), "bass", bass, .42 * fade); } if (!last && r() < .34) { const q = top.slice(2); q.forEach((s, k) => add(t + beat * r.pick([2, 2.5, 3]) + k * .03, "keys", s, .24, k - .5)); } if (!last && b && r() < .3) add(t + beat * 2.5, "bass", bass + (r() < .5 ? 12 : 7), .3);
      const part = b % 8, sing = b > 0 && !last && ([1, 2, 5].includes(part) || (part === 6 && r() < .5)); if (sing) (part === 5 ? TWO : ONE).forEach(([q, i], k, L) => { if (part === 2 && k === 0) return; const j = part === 2 && k === L.length - 1 ? i + r.pick([-1, 1]) : i; add(t + q * beat + (q % 1 ? beat * .05 : 0), lead, semi(j), r.of(.42, .6) * (k ? .9 : 1), r.off(.35)); });
      if (brush && b > 1 && !last) [1, 3].forEach((q) => r() < .85 && add(t + q * beat, "brush", 0, r.of(.1, .16), .15));
    }
    add(bars * beat * 4, "bass", -24, .3); add(bars * beat * 4 + .06, "keys", -5, .3); add(bars * beat * 4 + .2, "keys", 4, .26); list.sort((a, b) => a.t - b.t); return { len: bars * beat * 4 + 4, rest: r.of(18, 48) * (night ? 1.4 : 1), list };
  };
  /* What the music slider plays when you let go. */
  A.phrase = [[0, "keys", -8, .5, -.3], [.03, "keys", -5, .5, -.1], [.06, "keys", 0, .5, .1], [.09, "keys", 2, .45, .3], [0, "bass", -24, .6, 0], [.5, "kalimba", 7, .45, .2], [.86, "kalimba", 12, .45, -.2], [1.4, "kalimba", 9, .4, .1]].map(([t, i, s, v, p]) => ({ t, i, s, v, p }));
  /* Each instrument is recorded at every third semitone, and the notes between are played a little faster or slower. */
  A.band = {
    keys: { d: 5.6, make: (c, f) => c.keys(0, f, 1, 5.5, 0, { fall: 3.4, hit: .5, ease: .014, out: 1.6 }), lp: 2400 }, bass: { d: 2.6, make: (c, f) => c.glide(0, [[0, f * 1.01], [.05, f]], [[0, 0], [.02, .9], [.5, .6], [2.5, 0]], { harm: [1, .45, .16, .05] }), lp: 900 },
    kalimba: { d: 2.1, make: (c, f) => c.kalimba(0, f, 1, 0, 1.3), lp: 4200 }, pluck: { d: 2.2, make: (c, f) => c.pluck(0, f, 1, 2.1, 0, { soft: .75 }), lp: 3200 }, brush: { d: .3, make: (c) => c.air(0, [[0, 1700], [.2, 2600]], [[0, 0], [.03, .8], [.09, .4], [.28, 0]], { wide: .2, rough: .3 }), lp: 4500 },
  };
  A.RATE = RATE;
})();
