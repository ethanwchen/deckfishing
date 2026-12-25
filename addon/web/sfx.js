/* Small synthesised sounds: nothing to download, nothing to license. */
(function () {
  const DF = window.DF; let ac = null; DF.soundOn = true;
  function ctx() { if (!DF.soundOn || (!DF.autoplay && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; } catch (e) { return null; } }
  function tone(f, at, dur, vol, type, to) { const a = ctx(); if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type || "triangle"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02); }
  function noise(at, dur, vol, f0, f1) { const a = ctx(); if (!a) return; const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at; s.buffer = b; f.type = "bandpass"; f.Q.value = .8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(a.destination); s.start(t); }
  const S = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760];
  DF.sfx = {
    tap: () => tone(420, 0, .06, .06, "triangle", 300),
    flip: () => { noise(0, .13, .12, 900, 3200); tone(260, .05, .09, .05, "triangle", 420); },
    pop: (i = 0) => tone(S[i % S.length] * .9, 0, .11, .09, "sine", S[i % S.length] * 1.5),
    coin: () => { tone(987, 0, .07, .06, "square"); tone(1318, .06, .2, .05, "square"); },
    splash: () => noise(0, .32, .16, 1600, 320),
    rumble: () => tone(70, 0, .5, .16, "sine", 44),
    no: () => { tone(200, 0, .1, .07, "triangle", 160); tone(160, .1, .14, .07, "triangle", 120); },
    // ---- mutants: a heartbeat before the flip, then a short phrase that sounds like the mutant
    beat: (i = 0) => { const v = .13 + i * .025; tone(74 + i * 7, 0, .16, v, "sine", 42); tone(62 + i * 7, .15, .2, v * .75, "sine", 38); if (i > 1) tone(196 * 1.06 ** i, .02, .26, .02, "triangle", 185 * 1.06 ** i); },
    mutant(x) {
      ({
        slime() { [220, 330, 262].forEach((f, i) => tone(f, i * .1, .16, .1, "sine", f * (i % 2 ? .55 : 1.9))); noise(.05, .3, .06, 500, 220); },
        zombie() { tone(98, 0, .7, .09, "sawtooth", 73); tone(103, .03, .72, .06, "sawtooth", 78); tone(147, .5, .3, .05, "triangle", 98); },
        cyclops() { tone(330, 0, .12, .09, "triangle", 660); tone(660, .13, .34, .09, "triangle", 494); tone(664, .13, .34, .04, "sine", 498); },
        twohead() { [[392, 0], [415, .06], [523, .16], [494, .22]].forEach(([f, t], i) => tone(f, t, .16, .07, i % 2 ? "square" : "triangle")); },
        crystal() { [1568, 2093, 2637, 3136, 2349].forEach((f, i) => { tone(f, i * .055, .5, .045, "sine"); tone(f * 1.505, i * .055, .2, .014, "sine"); }); },
        storm() { noise(0, .09, .22, 6000, 1800); tone(1400, .03, .07, .05, "square", 180); noise(.12, .7, .12, 420, 70); tone(900, .16, .05, .035, "square", 220); },
        magma() { tone(58, 0, .8, .17, "sine", 36); noise(0, .8, .13, 140, 480); [0, .16, .3].forEach((t, i) => tone(130 - i * 14, .1 + t, .1, .09, "sine", 260)); },
        glitch() { [880, 220, 1760, 440, 110, 1320, 660].forEach((f, i) => tone(f, i * .042, .036, .05, "square")); noise(.13, .05, .1, 7000, 7000); tone(1760, .34, .14, .04, "square", 110); },
        void() { tone(392, 0, .9, .09, "sine", 49); tone(588, .05, .85, .05, "triangle", 73); noise(0, .8, .07, 3000, 120); tone(1175, .7, .7, .03, "sine"); },
      })[x]?.();
    },
    letter: (i = 0) => { const f = [392, 440, 523.25, 587.33, 783.99][i]; tone(f, 0, .2, .08, "square"); tone(f * 2, 0, .24, .05); tone(90, 0, .12, .14, "sine", 48); },
    lucky() {
      noise(0, .5, .16, 900, 9000); tone(65.4, 0, 1.2, .17, "sine", 49); [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => { tone(f, i * .06, .4, .08); tone(f * 1.5, i * .06 + .02, .3, .022, "sine"); });
      [[261.6, 329.6, 392], [349.2, 440, 523.2], [392, 493.9, 587.3], [523.2, 659.2, 784, 1046.5]].forEach((c, i) => c.forEach((f) => tone(f, .5 + i * .24, i === 3 ? 1.9 : .3, i === 3 ? .06 : .05))); for (let i = 0; i < 9; i++) tone(S[4 + i * 5 % 6] * 2, 1.3 + i * .09, .22, .024, "sine"); noise(1.2, 1, .04, 5000, 10000);
    },
    /* the same news beside the cards, short and quiet enough to study through */
    luckySmall() { noise(0, .3, .07, 700, 5000); [523.25, 659.25, 783.99, 1046.5, 1568].forEach((f, i) => tone(f, .6 + i * .075, .34, .06)); [523.25, 783.99, 1046.5].forEach((f) => tone(f, 1.05, .9, .035)); },
    reveal(r) { const n = [2, 3, 5, 7, 10][r]; for (let i = 0; i < n; i++) { tone(S[i], i * .065, .34, .08); if (r > 2) tone(S[i] * 2, i * .065 + .02, .28, .025, "sine"); } if (r > 1) noise(n * .065, .5, .05, 4000, 9000); if (r === 4) [261.6, 329.6, 392, 523.2].forEach((f) => tone(f, n * .065, 1.3, .06)); },
  };
})();
