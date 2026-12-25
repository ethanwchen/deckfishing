/* The mixing desk. The sounds are drawn in audio_sounds.js and audio_place.js with the instruments of audio_synth.js;
   here they are recorded once, kept, and played: DF.sfx.tap(), DF.sfx.reveal(3), ...
     sounds -> ui | effects | world | music -> master -> limiter -> ear      (each bus also has a way into one small room)
   Nothing here may ever throw: a game without sound is still a game. */
(function () {
  const DF = window.DF, A = DF.audio, S = { ...A.sounds, ...A.nature }, { SR, RATE, Clip, dice } = A, BUS = ["ui", "effects", "world", "music"], KEEP = 14e6, MOST = 14;
  const O = { sound: true, volume: 70, vol_effects: 100, vol_ui: 70, vol_world: 50, vol_music: 40, ambience: "off", music: false, mute_away: true, review_volume: 60, review_sounds: "all", review_ambience: false, duck: true };
  /* Half the slider sounds half as loud (10 dB). */
  const curve = (v) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.66), clock = () => performance.now(), night = (h) => h < 5.6 || h > 19.4;
  let ac = null, G = null, on = true, front = true, talk = false, away = document.hidden, where = { loc: "pond", tide: 0, hour: null }, voices = [], sleepT = 0, seed = (Math.random() * 1e9) | 0;

  // ---- the desk
  /* A small room by the water: early reflections off wood, then a tail that gets darker. */
  function room(a) { const r = dice(7), rate = a.sampleRate, n = Math.floor(rate * 1.15), b = a.createBuffer(2, n, rate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / rate, k = .5 * Math.exp(-t * 3.2) + .07; y += ((r() * 2 - 1) - y) * k; z += (y - z) * k; d[i] = z * Math.exp(-t * 5.4) * Math.min(1, t / .018); } for (const [t, g] of [[.0083, .5], [.0131, -.4], [.0197, .36], [.0279, .28], [.0371, -.2]]) d[Math.floor((t + ch * .0017) * rate)] += g * .35; A.biquad(d, "low", 3400, rate); A.biquad(d, "high", 170, rate); } return b; }
  /* Straight up to 0.5, then it bends, and it never passes 0.86 (-1.3 dBFS) whatever goes in. The curve covers -3 to 3. */
  function bend() { const n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 3, a = Math.abs(x); c[i] = Math.sign(x) * (a < .5 ? a : .5 + .36 * Math.tanh((a - .5) / .36)); } return c; }
  function graph(a) {
    const g = { ac: a, dry: {}, wet: {}, master: a.createGain(), room: a.createConvolver(), glue: a.createDynamicsCompressor(), fit: a.createGain(), top: a.createWaveShaper(), out: a.createGain() };
    g.room.buffer = room(a); for (const b of BUS) { g.dry[b] = a.createGain(); g.wet[b] = a.createGain(); g.dry[b].connect(g.master); g.wet[b].connect(g.room); } g.room.connect(g.master);
    const q = g.glue; q.threshold.value = -15; q.knee.value = 12; q.ratio.value = 5; q.attack.value = .004; q.release.value = .18; g.fit.gain.value = A.MAKEUP / 3; g.top.curve = bend(); g.lift = a.createGain(); g.lift.gain.value = A.LIFT; g.master.connect(g.lift).connect(q).connect(g.fit).connect(g.top).connect(g.out).connect(a.destination); return g;
  }
  /* The browser's compressor turns everything up by itself; this takes it back (tests/sound_check.mjs checks the sum).
     LIFT is 3 dB for everybody, ROOM how much the room answers. */
  A.MAKEUP = .592; A.LIFT = 1.41; A.ROOM = .35;

  // ---- who may be heard
  const cards = () => !!DF.autoplay, allowed = () => on && O.sound && O.volume > 0 && (!cards() || (O.review_sound !== false && O.review_volume > 0)), awake = () => !away && (front || !O.mute_away), beds = () => allowed() && (!cards() || O.review_ambience), wantBed = () => beds() && O.ambience !== "off" && O.vol_world > 0, wantMusic = () => beds() && O.music && O.vol_music > 0;
  const fits = (size) => !cards() || O.review_sounds === "all" || size >= (O.review_sounds === "rare" ? 2 : 1);
  function desk(a) { // the volume of everything, as it should be now
    const v = { master: a !== false && allowed() && awake() ? curve(O.volume) * (cards() ? curve(O.review_volume) : 1) : 0 }; for (const b of BUS) v[b] = curve(O["vol_" + b]) * (talk && O.duck ? .05 : 1); if (!wantMusic() && !trying) v.music = 0; return v;
  }
  let trying = 0;
  const turn = (p, v, tau) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
  function mix(tau = .04, slow) { if (!G) return; const v = desk(); turn(G.master.gain, v.master, tau); for (const b of BUS) { const k = slow ? (b === "world" || b === "music" ? slow * 2.4 : slow) : tau; turn(G.dry[b].gain, v[b], k); turn(G.wet[b].gain, v[b], k); } }

  function ctx() {
    if (!allowed() || !awake() || (!cards() && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return null;
    try {
      if (!ac || ac.state === "closed") { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; G = null; voices = []; bed = null; const a = new C({ latencyHint: "balanced" }); G = graph(a); ac = a; const v = desk(); G.master.gain.value = v.master; for (const b of BUS) G.dry[b].gain.value = G.wet[b].gain.value = v[b]; warm(); }
      if (ac.state !== "running") { const p = ac.resume(); if (p && p.catch) p.catch(() => { }); } clearTimeout(sleepT); sleepT = 0; return ac;
    } catch (e) { return null; }
  }
  /* Nothing to hear for a while: give the sound card back. */
  function sleep(ms = 4000) { if (!ac) return; clearTimeout(sleepT); sleepT = setTimeout(() => { sleepT = 0; if (!ac || ac.state !== "running") return; if (awake() && allowed() && (voices.length || bed || busyMusic())) return; try { ac.suspend().catch(() => { }); } catch (e) { } }, ms); }

  // ---- recordings. Several takes of each, made one at a time while nothing else happens
  const shelf = new Map(), jobs = []; let jobT = 0, size = 0;
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 40);
  function later(f) { jobs.push(f); if (!jobT) jobT = idle(function go() { const t = clock(); jobT = 0; while (jobs.length && clock() - t < 5) { try { jobs.shift()(); } catch (e) { } } if (jobs.length) jobT = idle(go); }); }
  const val = (v, k) => (typeof v === "function" ? v(k) : v);
  /* One take, from nothing. sketch() lists the steps, draw() does them at once (the tests use it too). */
  function sketch(id, args = [], n = 0, soft = false, sd = 1) { const d = S[id], k = d.key ? d.key(...args) : [], c = new Clip(val(d.dur, k[0]), dice(sd * 31 + n * 7919 + 5), SR, true); c.take = n; d.make(c, c.r, ...k); return { c, steps: [...c.ops, () => { c.ops = null; }, ...c.finish({ lu: val(d.lu, k[0]), lp: d.lp, soft })] }; }
  function draw(...a) { const { c, steps } = sketch(...a); for (const f of steps) f(); return c; }
  const toBuffer = (a, c) => { const b = a.createBuffer(2, Math.max(1, c.n), c.rate); b.copyToChannel(c.L, 0); b.copyToChannel(c.R, 1); return b; };
  function box(id, args) { const d = S[id], key = id + ":" + (d.key ? d.key(...args) : "") + (cards() ? "~" : ""); let e = shelf.get(key); if (!e) e = { id, args, takes: [], last: -1, bytes: 0, max: val(d.takes, 0) || 3 }; else shelf.delete(key); shelf.set(key, e); return e; }
  function store(e, c) { const b = toBuffer(ac, c), n = b.length * 8; e.takes.push(b); e.bytes += n; size += n; for (const [k, o] of shelf) { if (size < KEEP) break; if (o === e) continue; size -= o.bytes; o.bytes = 0; o.takes = []; shelf.delete(k); } }
  function record(e) { if (ac && e.takes.length < e.max) store(e, draw(e.id, e.args, e.takes.length, cards(), seed)); }
  /* The same, a little at a time while nothing else happens. */
  function recordLater(e) { if (e.wait) return; e.wait = 1; later(() => { const n = e.takes.length, a = ac; if (!a || n >= e.max) { e.wait = 0; return; } const { c, steps } = sketch(e.id, e.args, n, cards(), seed); jobs.unshift(...steps, () => { e.wait = 0; if (a === ac && e.takes.length === n) store(e, c); }); }); }
  function choose(e) { const n = e.takes.length; if (!n) { record(e); e.last = 0; } else if (n === 1 && e.max > 1 && e.last === 0 && e.takes[0].duration < .9) { record(e); e.last = 1; } else { let i = Math.floor(Math.random() * n); if (i === e.last && n > 1) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; e.last = i; } if (e.takes.length < e.max) recordLater(e); return e.takes[e.last]; }
  const warmUp = (L) => L.forEach(([id, ...args]) => { const e = box(id, args); if (!e.takes.length) recordLater(e); });
  function warm() { warmUp(cards() ? [["splash"], ["land", 0], ["land", 1], ["luckySmall"]] : [["tap"], ["flip"], ["open"], ["close"], ["coin"], ["pop", 8], ["reveal", 0], ["reveal", 1], ["reveal", 2], ["splash"]]); }
  const NEXT = { letter: [["lucky"]], rumble: [["reveal", 3], ["reveal", 4]], bell: [["gulp"], ["honk"]] };

  // ---- playing
  const last = {};
  function voice(buf, bus, o = {}) {
    const s = ac.createBufferSource(), g = ac.createGain(), t = Math.max(ac.currentTime, o.at || 0); s.buffer = buf; s.playbackRate.value = o.rate || 1; g.gain.value = o.gain == null ? 1 : o.gain; s.connect(g); let end = g; if (o.pan) { end = ac.createStereoPanner(); end.pan.value = o.pan; g.connect(end); } end.connect(G.dry[bus]); if (o.rev) { const w = ac.createGain(); w.gain.value = o.rev * A.ROOM; end.connect(w).connect(G.wet[bus]); }
    const v = { s, g, id: o.id, size: o.size || 0, t: clock(), bus, stop(sec = .03) { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, sec / 3); try { s.stop(n + sec * 2.5); } catch (e) { } } }; voices.push(v); s.onended = () => { voices = voices.filter((q) => q !== v); if (!voices.length) sleep(); }; s.start(t); return v;
  }
  function play(id, args = [], o = {}) {
    try {
      const d = S[id]; if (!d || !allowed() || !awake() || !(O["vol_" + d.bus] > 0)) return false; const k = d.key ? d.key(...args) : [], sz = val(d.size, k[0]) || 0; if (!o.any && !fits(sz)) return false;
      const now = clock(); if (now - (last[id] == null ? -1e9 : last[id]) < (d.gap || 18)) return false; if (!ctx()) return false; last[id] = now;
      const same = voices.filter((v) => v.id === id && !v.gone); if (same.length > (sz ? 3 : 2)) { same[0].gone = 1; same[0].stop(); } const heard = voices.filter((v) => !v.gone && v.bus !== "music"); if (heard.length >= MOST) { const v = heard.sort((a, b) => a.size - b.size || a.t - b.t)[0]; if (v.size > sz) return false; v.gone = 1; v.stop(); }
      voice(choose(box(id, args)), d.bus, { id, size: sz, rate: 1 + (Math.random() - .5) * .009, gain: (o.gain || 1) * (.93 + Math.random() * .12) * (cards() && !o.any ? .8 : 1), pan: o.pan || 0, rev: d.rev || 0, at: o.at }); if (NEXT[id]) warmUp(NEXT[id]); return true;
    } catch (e) { return false; }
  }

  // ---- the place you are in
  let bed = null, bedT = 0, making = "";
  const hour = () => (where.hour != null ? where.hour : DF.hour != null ? DF.hour : new Date().getHours() + new Date().getMinutes() / 60), spot = () => (O.ambience === "rain" ? "rain" : A.PLACES[where.loc] ? where.loc : "pond");
  function dropBed(sec = 1.6) { if (!bed) return; const b = bed; bed = null; clearTimeout(bedT); try { turn(b.g.gain, 0, sec / 4); b.src.forEach((s) => s.stop(ac.currentTime + sec * 1.6)); setTimeout(() => b.g.disconnect(), sec * 2000); } catch (e) { } }
  const warmth = () => (O.ambience === "rain" ? 0 : [0, .3, .45, .6, .8, 1][Math.max(0, Math.min(5, where.tide | 0))]);
  function ambient() {
    if (!wantBed()) { making = ""; return dropBed(); } const P = A.PLACES[spot()], dark = night(hour()), names = [...P.beds, ...(dark && P.night || []), ...(warmth() ? ["warm"] : [])], key = names.join("+"); if (bed && bed.key === key) { ctx(); if (bed.warm) turn(bed.warm.gain, warmth(), 1.2); return; } if (making === key || !ctx()) return; making = key;
    const sd = seed + 77; names.forEach((n) => { if (bedShelf[n] && bedShelf[n].ac === ac) return; let w = null; later(() => { if (making !== key) return; w = A.layers[n].steps(sd, cards()); w.L.forEach((f, i) => jobs.splice(i, 0, () => making === key && f())); }); later(() => { if (making === key && ac && w) bedShelf[n] = { ac, b: toBuffer(ac, w.c) }; }); });
    later(() => { if (making !== key) return; making = ""; if (!wantBed() || !ac) return; if (names.some((n) => !bedShelf[n] || bedShelf[n].ac !== ac)) return; dropBed(2.4); const g = ac.createGain(), src = [], b = { key, g, src, warm: null }; g.gain.value = 0; g.connect(G.dry.world); names.forEach((n) => { const s = ac.createBufferSource(); s.buffer = bedShelf[n].b; s.loop = true; s.playbackRate.value = .97 + Math.random() * .06; if (n === "warm") { b.warm = ac.createGain(); b.warm.gain.value = warmth(); s.connect(b.warm).connect(g); s.playbackRate.value = 1; } else s.connect(g); s.start(0, Math.random() * s.buffer.duration); src.push(s); }); bed = b; turn(g.gain, 1, 1.1); for (const n in bedShelf) if (!names.includes(n)) delete bedShelf[n]; guests(); });
  }
  const bedShelf = {};
  /* Somebody calls, or something drips. Mostly alone, sometimes two close together. */
  function guests() { clearTimeout(bedT); if (!bed) return; const P = A.PLACES[spot()], dark = night(hour()), pause = P.every * (.35 + 1.5 * Math.random() ** 1.6); bedT = setTimeout(() => { if (!bed || !awake()) return; ambient(); const L = P.who.map(([n, d, k]) => [n, dark ? k : d]).concat(where.tide > 2 ? [["glint", 1.2]] : []); let u = Math.random() * L.reduce((a, q) => a + q[1], 0), id = L[0][0]; for (const [n, w] of L) { u -= w; if (u <= 0) { id = n; break; } } play(id, [], { any: 1, pan: Math.random() * 1.6 - .8, gain: .55 + Math.random() * .45 }); guests(); }, pause * 1000); }

  // ---- music
  const tones = new Map(); let song = null, songT = 0;
  const busyMusic = () => !!(song && song.list), baseOf = (n) => (n.i === "brush" ? 0 : Math.round(n.s / 3) * 3);
  function tone(n) { const s = baseOf(n), k = n.i + s; let b = tones.get(k); if (!b || b.ac !== ac) { const I = A.band[n.i], c = new Clip(I.d, dice(seed + s + 50), RATE); I.make(c, 293.665 * 2 ** (s / 12)); c.done({ lu: -18, lp: Math.min(I.lp, cards() ? 3000 : 1e9), fade: .2, ease: .003, hp: 45 }); b = { ac, b: toBuffer(ac, c) }; tones.set(k, b); } return b.b; }
  function strike(n, at) { voice(tone(n), "music", { id: "music", at, rate: 2 ** ((n.i === "brush" ? 0 : n.s - baseOf(n)) / 12) * (1 + (Math.random() - .5) * .003), gain: n.v * .53, pan: n.p, rev: n.i === "bass" ? 0 : n.i === "keys" ? .3 : .45 }); }
  function music() {
    clearTimeout(songT); if (!wantMusic()) { if (song) { song = null; voices.forEach((v) => v.bus === "music" && !v.trial && v.stop(1.6)); } return; } if (!awake()) return; const now = clock(); if (song && song.next) { if (now < song.next) { songT = setTimeout(music, song.next - now + 20); return; } song = null; } if (!ctx()) return;
    if (!song) { const s = song = A.tune(dice(++seed), night(hour())); s.k = 0; s.base = null; const need = new Map(); s.list.forEach((n) => need.set(n.i + baseOf(n), n)); need.forEach((n) => later(() => song === s && ac && tone(n))); later(() => { if (song === s && ac) { s.base = ac.currentTime + .4; music(); } }); return; }
    if (song.base == null) return; const t = ac.currentTime - song.base; while (song.k < song.list.length && song.list[song.k].t < t + 7) { const n = song.list[song.k++]; strike(n, song.base + n.t); } if (song.k >= song.list.length) { const left = Math.max(0, song.len - t) + song.rest; song = { next: now + left * 1000 }; songT = setTimeout(music, left * 1000 + 20); } else songT = setTimeout(music, 3500);
  }

  // ---- what the rest of the game may ask for
  let was = "";
  function life(tau, slow) { try { mix(tau, slow); const full = awake() && allowed(); if (full) { ambient(); music(); } else { clearTimeout(songT); clearTimeout(bedT); making = ""; if (!allowed()) { dropBed(.4); if (song) { song = null; voices.forEach((v) => v.stop(.3)); } } voices.forEach((v) => v.bus !== "music" && v.stop(.35)); sleep(900); } if (full && bed && was !== "full") guests(); was = full ? "full" : ""; if (full && !voices.length && !bed) sleep(); } catch (e) { } }
  const sfx = DF.sfx = {
    set(o) { if (!o) return; for (const k in O) if (o[k] !== undefined) O[k] = o[k]; if (o.review_sound !== undefined) O.review_sound = o.review_sound; life(.035); },
    front(v) { if (front === !!v) return; front = !!v; life(front ? .25 : .12); },
    talking(v) { if (talk === !!v) return; talk = !!v; try { talk ? mix(.04) : mix(.04, .3); } catch (e) { } },
    place(loc, o = {}) { const n = { loc, tide: o.tide || 0, hour: o.hour == null ? null : o.hour }, same = n.loc === where.loc && n.tide === where.tide && (n.hour == null) === (where.hour == null) && night(n.hour == null ? 0 : n.hour) === night(where.hour == null ? 0 : where.hour); where = n; if (!same && awake()) try { ambient(); } catch (e) { } },
    try(bus) { try { if (bus === "ui") return void play("toggle", [true], { any: 1 }); if (bus === "world") return void play("wash", [], { any: 1 }); if (bus !== "music") return void play("land", [2], { any: 1 }); if (!(O.vol_music > 0) || !ctx() || voices.some((v) => v.bus === "music" && !v.trial && v.t > clock() - 9000)) return; voices.forEach((v) => v.trial && v.stop(.2)); trying++; mix(.02); const t = ac.currentTime + .05; for (const n of A.phrase) { strike(n, t + n.t); voices[voices.length - 1].trial = 1; } setTimeout(() => { trying--; mix(.5); }, 4600); } catch (e) { } },
  };
  for (const id in A.sounds) sfx[id] = (...args) => { play(id, args); };

  /* home.js and review.js switch the sound with DF.soundOn = true or false. */
  on = DF.soundOn !== false; Object.defineProperty(DF, "soundOn", { configurable: true, get: () => on, set(v) { v = !!v; if (v === on) return; on = v; life(.05); } });
  document.addEventListener("visibilitychange", () => { away = document.hidden; life(away ? .09 : .3); }); addEventListener("pagehide", () => { try { if (G) turn(G.master.gain, 0, .008); } catch (e) { } }); addEventListener("pageshow", (e) => e.persisted && life(.2));
  /* The page may make no sound before the first click or key, so the water starts with it. */
  const first = () => setTimeout(() => { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; for (const k of ["pointerup", "keyup"]) removeEventListener(k, first, true); if (wantBed() || wantMusic()) life(.04); else if (allowed() && awake()) ctx() && sleep(); }, 0);
  for (const k of ["pointerup", "keyup"]) addEventListener(k, first, true);
  if (DF.opts) sfx.set(DF.opts);
  /* For the tests and the curious: DF.audio.voices and so on are always the newest. */
  Object.assign(A, { graph, draw, toBuffer, curve, options: O, desk }); for (const [k, get] of Object.entries({ ac: () => ac, G: () => G, voices: () => voices, bed: () => bed, song: () => song, bytes: () => size, jobs: () => jobs.length })) Object.defineProperty(A, k, { configurable: true, get });
})();
