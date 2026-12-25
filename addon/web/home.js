/* The lagoon on Anki's home screen. All rules live in Python (engine.py); this file draws and asks.
   world.js owns the 3D art, fish.js the fish. Here: life in the water, the menus, and the flashcard you flip. */
(function () {
  const DF = window.DF, TAU = Math.PI * 2, $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const base = document.currentScript.src.replace(/[^/]*$/, ""), ver = (document.currentScript.src.match(/\?.*$/) || [""])[0];
  const calm = DF.calm; // opts.js: the player's choice, or else the computer's
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, wait = (ms) => new Promise((r) => setTimeout(r, ms)), rand = (a = 1, b = 0) => b + Math.random() * (a - b);
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  let CAT, SP, S, root, stage, cv, modal = null, unsee = 0, cheerUntil = 0;
  let w = null, W = 2, H = 2, WL = 200, px = 2, unit = 20; // the world, its size in CSS pixels, the waterline, CSS pixels per world pixel, world pixels per unit at depth 0

  // ---- pixel icons, one letter per color
  const INKS = { k: "#3a1712", b: "#5a2a14", n: "#7a4a20", o: "#b57a34", t: "#d2a060", s: "#f3d29c", c: "#ffeed5", w: "#fffaf0", y: "#f4c542", a: "#e6980f", O: "#e6722e", r: "#d13b2e", R: "#a81c2c", p: "#d98a9a", P: "#f2c0b4", l: "#b8b24a", M: "#8f962a", v: "#6e7a14", f: "#3f5a30", F: "#6fbfa0", g: "#2f9080", T: "#1b7060", D: "#0f4a48", S: "#4f84b8", B: "#2f4a86", N: "#161e2c", i: "#94bccc", V: "#6e3f82", L: "#a880b4", G: "#6c6864", H: "#a49a90", q: "#7df0b0", e: "#cfc6b8", 1: "#93c247", 2: "#5a8a2c", 3: "#d8ec94", 4: "#fbdcee", 5: "#e08fc4", 6: "#a8508f", 7: "#f7d23e", 8: "#ee6a2a", 9: "#f9a94a", 0: "#e8508c", Z: "#62ddd4", Y: "#ffe2a0", X: "#6e4fc0" };
  const ART = {
    coin: "..yyyyy..|.ywwyyya.|ywyaaayya|ywyayyyya|yyyayyyya|yyyaaayya|yyyyyyyaa|.yyyyyaa.|..aaaaa..",
    star: "...y...|...y...|yyyyyya|.yyyya.|..yya..|.yy.aa.|.y...a.",
    cooler: ".cccccccccccccc.|cccccccccccccccc|eeeeeeeeeeeeeeee|.SSSSSSSSSSSSSB.|.SSSSSSSSSSSSSB.|.SSSccccccccSSB.|.SSSccccccccSSB.|.SSSccccccccSSB.|.SSSSSSSSSSSSSB.|.SSSSSSSSSSSSSB.|.SSSSSSSSSSSSBB.|.BBBBBBBBBBBBBB.",
    nest: "......PPP.......|..iiiPwPPPlll...|.iwiiPwPPPlwll..|.iwiiPPPPPlwlll.|.iiiiPPPPPlllll.|toiiiPPPPPllllot|otottottoottotto|.ottottootottoo.|.oottotottoottn.|..nootoootoonn..|....nnnnnnnn....",
    shop: "rrrcccrrrcccrrr|rrrcccrrrcccrrr|rrrcccrrrcccrrr|RRReeeRRReeeRRR|.R...e.R.e...R.|.t...........t.|.t..yy..SSS..t.|.t.yyyy.SSS..t.|.ttttttttttttt.|.ooooooooooooo.|.ooooooooooooo.|.o...........o.|.o...........o.",
    journal: "Dgggggggggggg|Dgggggggggggg|Dgggcccgggcgg|Dggcccccgccgg|DgcNcccccccgg|Dgcccccccccgg|Dggcccccgccgg|Dgggcccgggcgg|Dgggggggggggg|Dgggggggggggg|Deccccccccccc|Deeeeeeeeeeec|.TTTTTTTTTTTT",
    map: "sssss.....sssss|sssssttttttssss|slllstttttssSSs|slllltttttsSSSs|sslllttttrsrSSs|sssssttttttrsss|ssOssttOttrsrss|ssssOtOttttssss|sSSssttttttslls|SSSSstttttsllls|sSSssttttttslss|sssssttttttssss|.....ttttt.....",
    today: "..R.......R..|rrRrrrrrrrRrr|rrRrrrrrrrRrr|RRRRRRRRRRRRR|ccccccccccccc|cccccccccTTcc|ccccccccTTTcc|ccTTcccTTTccc|ccTTTcTTTcccc|cccTTTTTccccc|ccccTTTcccccc|ccccccccccccc|eeeeeeeeeeeee",
    lock: "..HHHHH..|.HH...HH.|.HH...HH.|yyyyyyyya|yyyyyyyya|yyyykyyya|yyyykyyya|yyyyyyyya|aaaaaaaaa",
    check: ".......cc|......ccc|cc...ccc.|ccc.ccc..|.ccccc...|..ccc....|...c.....",
    x: "cc...cc|ccc.ccc|.ccccc.|..ccc..|.ccccc.|ccc.ccc|cc...cc",
    left: "...cc|..ccc|.ccc.|ccc..|.ccc.|..ccc|...cc", right: "cc...|ccc..|.ccc.|..ccc|.ccc.|ccc..|cc...",
    gear: "....yy....|.yy.yy.yy.|.yyyyyyyy.|..yy..yy..|yyy....yyy|yyy....yyy|..aa..aa..|.aaaaaaaa.|.aa.aa.aa.|....aa....",
    sound: "....cc.....|...ccc..c..|cccccc...c.|cccccc.c.c.|cccccc.c.c.|cccccc.c.c.|cccccc...c.|...ccc..c..|....cc.....", mute: "....cc.....|...ccc.....|cccccc.c.c.|cccccc.c.c.|cccccc..c..|cccccc.c.c.|cccccc.c.c.|...ccc.....|....cc.....",
    chest: "...ooooooooooo..|..ooooooooooooo.|.oyyoooooooooyyn|.oyyoooooooooyyn|.oyyoooooooooyyn|.kkkkkkyyykkkkkk|.nyynnnykynnnyyb|.nyynnnyyynnnyyb|.nyynnnnnnnnnyyb|.nyynnnnnnnnnyyb|.bbbbbbbbbbbbbbb",
    heart: ".rr.rr.|rPrrrrr|rPrrrrR|rrrrrrR|.rrrrR.|..rrR..|...R...",
    pin: "..rrrrr..|.rPrrrrR.|rPrcccrrR|rrrcccrrR|rrrcccrrR|.rrrrrrR.|..rrrRR..|...rrR...|....R....",
    worm: "....pppp.......|..ppPPPpp......|.ppPppppRp...pp|.pPp...ppp..pPp|pPp.....pRppPpp|ppp......ppppR.|.p........ppp..",
    cricket: "l..........f....|.l........fff...|..l..MMM.ff.f...|..lMMMMMMff..f..|.NMMllllMMMM.f..|.MMMMMMMMMMMM.f.|..vMvvvvvvMMv.f.|...v..v..f.....f|..v..v..f.....ff",
    shrimp: "i...OOOOO.....|.i.OPPOPPOO...|..iOPPOPPOPO..|.NOOOOOOOPPOO.|.OOOOOOOOOPPO.|..PP.P.P.OOPO.|..P..P.P..OOO.|..........OPO.|.......r.OOO..|......rrrOO...|.......rrr....|......rr......",
    squidlet: ".....LL.....|....LPLL....|...LPLLLV...|..LLPLLLLV..|.VLPLLLLLVV.|.VVLLLLLLVV.|...LLLLLV...|...LcNLcN...|...LLLLLV...|...LLLLLV...|..L.LL.LV...|..L.L.L..V..|.L..L.V..V..|.L.L...V.V..",
    glowworm: "...q........q..|.q..qqqqq......|...qqwwwqqq..q.|..qqwqqqgqq..yy|..qwq...qqq.yyw|.qwq.....qqyyyy|.qqq...q..qqyy.|..q....q...qq..|.....q........q",
    rod: "............oo|...........oo.|..........oo.c|.........Oo..c|........OO...c|.......OO....c|......OO.....c|.....OO......c|..HHOO......rr|.HeHO......rrr|.HHHb.......cc|..HbO.........|..bb..........|.bb...........|bb............",
    reel: "....HHHHH.....|..HHeeeeeHH...|.HeescscseeH..|.HesSSSSSseH..|HecSSyyySSceH.|HesSyyyyySseH.|HecSyykkkkkkkr|HesSyyyyySseRr|HecSSyyySSceH.|.HesSSSSSseH..|.HeescscseeH..|..HHeeeeeHH...|....HHHHH.....", up: "...c...|..ccc..|.ccccc.|ccccccc|..ccc..|..ccc..", school: "d..xxx.|ddxxxkx|.dxxxxx|dddddxd|d..ddd.",
    lagoon: ".cc...ccc...cc..|cggcccgggcccggcc|gggggggggggggggg|ggggggOOOggggOgg|ggggOOOyOOOgOOgg|gggONOOOyOOOOOgg|gggOOOOyyOOOOOgg|ggggOOOOOOOgOOgg|ggFgggOOOggggOgg|FFgggFggggggFggg|sFsssFssssFFFsss|tttttttttttttttt",
    egg: "......pppp......|.....PPPPpp.....|....PPPPPppp....|...PPPPPppppp...|..PPPPPPPpPPpp..|..PPpppPPPPPpp..|.PPPpppPPPPPPpp.|.PPPpppPPPPpPpp.|.PPPwwPPPPppppp.|.PPPwwPPPpppppp.|PPPPPPPPPPpppppp|PPPPPPPPPPPpPppp|PPPPppPPPPPPPppp|.PPppppPPPPPPpp.|.PPPppPPPPPPppp.|.PPPPPPPPppPppp.|..PPPPPPpppppp..|..PPPPPPPppppp..|...PPPPPPpppp...|.....pppppp.....",
    ch_otter: "....yyyy|...yyyyy|..yyyyyy|..aaaaaa|.aaaaaaa|.nnnnnnn|.nnNwnnn|..nNNnnN|..sNNssN|..sPsssN|..sssNss|...sssNN|....ssss",
    ch_duck: ".......g|....gggg|...rrrgg|..rriirr|..grrrgg|..gggggg|..gwNggg|..gNNgaa|..ggaaaa|..gaaaaa|..ggoooo|...ggggg|....wwww",
    ch_frog: "..MMM...|.McccM.P|.McNNMPp|.McNNMMy|.MMMMMMM|MMMMMMMM|MPPMMMvM|MkMMMMMM|llkkkMMM|lllllkkk|.lllllll|..llllll|...lllll",
    ch_cat: ".O......|.OO.....|.OPO....|.OPPOOno|.OOOOOno|.OOOOOOO|.OyNNOOO|nOyNNOOO|.OOyyOcp|nccccccN|..Occckc|...cccck|....cccc",
    ch_capybara: ".......v|......OO|.....OOO|.tt..OOO|.tnttttt|..tttttt|..tNwttt|..tNNtoo|..tttoko|..ttoooo|..tokook|...ookko|...ooooo",
    ch_raccoon: ".NN.....|NccN....|NccGGGGN|.GGGGGGN|.GGccccN|.GcNNNNc|.cNwNNNc|.NNNNNNc|cNNNNNcN|.ccccccN|..ccccck|...ccckc|....cccc",
    ch_axolotl: "rp......|.rp.....|..pPPPPP|.PPPPPPP|rPPNwPPP|.pPNNPPP|rPPNNPPP|.rppPPPP|r.PkkPPP|..PPPkkk|...PPPPP",
    ch_penguin: "......NN|...NNNNN|NNNNNNNN|..NNNNNN|..BBBBBB|..BwwwBB|..BwNNww|..BwNNwa|..BPPwaa|..Bwwwwo|...Bwwww|....Bwww",
    slime: "..11111..|.1331111.|133111111|111111111|111111112|112111122|12.211.2.|2..21..2.|...2.....", zombie: "..ccccc..|.ccccccc.|cckkckkcc|cckkckkcc|ccccNcccc|.ccccccc.|..cNcNc..|..cNcNc..|..e.e.e..",
    cyclops: "...ccc...|.ccccccc.|ccOOOOOcc|cOOwkkOOc|cOOkkkOOc|ccOOOOOcc|.ccccccc.|...ccc...", twohead: "....OOO..|...OOOkO.|O..OOOOOO|OO.OOOO..|.OOOO....|OO.aaaa..|O..aaaaaa|...aaaka.|....aaa..",
    crystal: "...4.....|..454..4.|..455.454|.4455.455|.4456.456|.4456.456|.4566456.|..56656..|...666...", storm: "...7777..|..7777...|.7777....|.777777..|...777...|..777....|..77.....|.77......|.7.......",
    magma: "....8....|...88..8.|.8.898...|.889988..|.899y988.|.89yyy98.|.89ywy98.|..89y98..|...888...", glitch: "Z.ZZZZ...|.ZZZZZZ..|...0000.Z|00000000.|..kwwkkk.|kkkww..k.|..0000000|.ZZZZ.0..", void: "...NNN..Y|..NNNNNYY|.NNwNNYY.|.NNNNYYN.|.NNYYYNN.|.YYYNNwN.|YYYNNNNN.|YY.NNNN..|...NNN...",
    lamp1: "....sss....|...s...s...|..nnnnnnn..|.nnnnnnnnn.|..nyyyyyn..|..nywwwyn..|..nywwwyn..|..nywOwyn..|..nyOrOyn..|..nyyOyyn..|.nnnnnnnnn.|..nnnnnnn..", lamp0: "....sss....|...s...s...|..nnnnnnn..|.nnnnnnnnn.|..nBBBBBn..|..nBSBBBn..|..nBSBBBn..|..nBBBBBn..|..nBBHBBn..|..nBBHBBn..|.nnnnnnnnn.|..nnnnnnn..", um: "...r...|.rrcrr.|rrcccrr|rrcccrr|...s...|...s.s.|...ss..",
    pearl: "..wwwwi..|.wwwwPPi.|wwwwPPPiL|wwwPPPiiL|wwPPPPiLL|PPPPiiLLL|iPiiiLLLV|.iLLLLLV.|..LLLVV..",
    crumb: "to|oo", drop: ".w|ww", dot: "w", tw0: ".......|.......|.......|...w...|.......|.......|.......", tw1: ".......|.......|...w...|..www..|...w...|.......|.......", tw2: "...w...|...w...|..www..|wwwwwww|..www..|...w...|...w...",
  };
  for (const k in ART) if (k.startsWith("ch_")) ART[k] = ART[k].split("|").map((r) => r + [...r].reverse().join("")).join("|"); // faces are drawn as one half
  const pics = {};
  function pic(name, k = 2, tint) { // an <img> of a pixel icon at a whole-number scale
    const key = name + (tint || ""); let p = pics[key];
    if (!p) { const R = ART[name].split("|"), v = document.createElement("canvas"); v.width = Math.max(...R.map((r) => r.length)); v.height = R.length; const x = v.getContext("2d"); R.forEach((r, j) => [...r].forEach((q, i) => { if (q !== ".") { x.fillStyle = tint || INKS[q]; x.fillRect(i, j, 1, 1); } })); p = pics[key] = { cv: v, w: v.width, h: v.height, url: v.toDataURL() }; }
    return `<img class="df-i" alt="" draggable="false" src="${p.url}" style="width:${p.w * k}px;height:${p.h * k}px">`;
  }

  const coins = (n) => `<span class="df-coins">${pic("coin")}${fmt(n)}</span>`;
  // the three flat tones behind a fish, by rarity
  const TONE = [["#7cc4a8", "#55ab95", "#3a9484"], ["#c9c878", "#a9b354", "#8c9a40"], ["#7fb0dc", "#5a90c6", "#4274ae"], ["#bd97d0", "#9468b0", "#744a94"], ["#ffe08a", "#f7bf42", "#e89a24"]];

  // legends that are gold themselves would vanish on gold
  const WINE = { on: new Set(["syllabus", "recall", "thesis", "valedictorian", "summer", "extracredit"]), c: ["#8f3a4c", "#702842", "#551d37"] };

  // behind a mutant: rays in a tone that sets it off. A lucky catch always stands in gold.
  const GOLD = ["#ffe08a", "#f4b52e", "#dc941e"], TONEX = { slime: ["#b9a2d2", "#9076b6", "#705798"], zombie: ["#c07a66", "#9a5047", "#743434"], cyclops: ["#86bfc4", "#5e9aa8", "#437a8a"], twohead: ["#f3c888", "#dfa25c", "#c0803e"], crystal: ["#828bca", "#6069ab", "#474e88"], storm: ["#eebc88", "#cf9274", "#a86e66"], magma: ["#7fa9b8", "#578198", "#3d6078"], glitch: ["#474a72", "#33355a", "#23243f"], void: ["#f0bcd0", "#d597c0", "#ad74ac"] };
  const MU = (x) => CAT.mutants.find((m) => m.id === x), mtag = (x, more = "") => `<span class="df-mut" style="--mc:${DF.MUT[x].d}">${pic(x)}${MU(x).name}${more}</span>`, toneOf = (f) => (f.lucky ? GOLD : f.x ? TONEX[f.x] : WINE.on.has(f.sp || f.id) ? WINE.c : TONE[SP[f.sp || f.id].r]);

  // ---- bridge: Anki's pycmd, or fetch when running in the dev page
  function raw(a, p) {
    if (window.DF_DEV) return fetch("/api", { method: "POST", body: JSON.stringify({ a, p }) }).then((r) => r.json());
    return new Promise((ok) => window.pycmd("deckfish:" + JSON.stringify({ a, p }), ok));
  }
  let chain = Promise.resolve();
  function call(a, p) { // one at a time, in order, so quick clicks never race
    const run = chain.then(() => raw(a, p)).then((r) => {
      if (!r) throw new Error("no answer");
      if (r.state) apply(r.state);
      if (!r.ok) { DF.sfx.no(); toast(r.msg || "That did not work."); return null; }
      return r.res || {};
    });
    chain = run.catch(() => null); return chain;
  }
  DF.call = call;

  /* What the lagoon shows. Usually that is your own state. While you visit a friend, `guest` holds theirs in the same shape,
     and everything that draws the lagoon reads here(). Menus and actions always use S, so nothing of a friend can be touched. */
  let guest = null, kept = null, pals = null, mart = null, sea = null, barge = null; const here = () => guest || { tank: S.tank, loc: S.loc, char: S.char, rod: S.up.rod, wear: S.wear, decor: S.decor.filter((d) => !S.hidden.includes(d)), eggs: S.eggs, chest: S.today.chest, boss: S.boss, fed: S.fed };

  function apply(s) { S = s; DF.useOpts(s.opts); DF.soundOn = s.sound; dress(); syncFish(); hud(); }
  /* The options that change the lagoon itself. settings.css has the rules for the attributes. */
  DF.SIZES = { small: [760, 360], medium: [960, 460], large: [1240, 600] };
  function dress() { const o = DF.opts, d = root.dataset; if (d.size !== o.home_size) { d.size = o.home_size; size(); } root.classList.toggle("no-tide", !o.tide_offer); root.classList.toggle("no-streak", !o.show_streak); }
  function say(cls, html, tag) { const d = document.createElement("div"); d.className = "df-say " + cls + (tag ? " tagged" : ""); d.innerHTML = `<p>${html}</p>${tag ? `<span class="df-tab">${tag}</span>` : ""}`; return d; }
  function toast(msg, ms = 2600) { $$(".df-toast").forEach((e) => e.remove()); const d = say("df-toast", ""); $("p", d).textContent = msg; d.setAttribute("role", "status"); (modal || (mart && mart.on && $(".df-market", root)) || stage).appendChild(d); setTimeout(() => d.remove(), ms); }

  // ---- heads-up display
  const running = new WeakMap(); // weak, or every closed sheet would stay in memory
  const small = matchMedia("(max-width: 720px)"), brief = (n) => !small.matches || n < 1e5 ? fmt(n) : n < 1e6 ? Math.floor(n / 1e3) + "k" : (Math.floor(n / 1e5) / 10) + "m"; // the small plank has room for five figures
  function count(el, to, fmt = brief) { // numbers roll up to their new value
    const from = running.has(el) ? running.get(el) : to; running.set(el, to); if (from === to) { el.textContent = fmt(to); return; }
    if (to > from) { const p = el.parentElement; p.classList.remove("bump"); void p.offsetWidth; p.classList.add("bump"); } const t0 = performance.now();
    (function step(t) { if (running.get(el) !== to || !el.isConnected) return; const k = clamp((t - t0) / 420, 0, 1); el.textContent = fmt(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); })(t0);
  }
  /* One plank with everything on it. Two places on it belong to other files: tide.js fills slot("tide"), and gives slot("streak") its onclick */
  DF.hud = { slot: (name) => $("#df-" + name, root), refresh: () => { if (S) hud(); } };
  function hud() {
    count($("#df-coins b"), S.coins); count($("#df-pearls b"), S.pearls); const p = $(".df-modal:not(.bye) .df-purse b"); if (p) count(p, S.coins, fmt);
    unsee = S.cooler.filter((f) => !f.seen).length; const T = S.today, ready = T.goals.filter((g) => !g.done && g.now >= g.n).length, eggs = S.eggs.filter((e) => e.p >= e.need).length;
    const lit = !!S.studied, run = sea ? sea.days() : S.streak, days = `${run} ${run === 1 ? "day" : "days"}`, set = (e, html) => { if (e.was !== html) e.innerHTML = e.was = html; }, L = $("#df-streak"); set(L, `<span class="lamp">${pic(lit ? "lamp1" : "lamp0", 3)}</span><b>${run}</b>${S.shields ? `<span class="um">${pic("um").repeat(S.shields)}</span>` : ""}`); L.classList.toggle("lit", lit);
    L.title = (lit ? `${days} in a row. Today is done.` : run ? `${days} in a row. Study a card today to light the lantern.` : "Study a card to light the lantern.") + (S.shields ? ` ${S.shields} rain ${S.shields > 1 ? "checks" : "check"} in the drawer.` : ""); L.setAttribute("aria-label", L.title);
    set($("#df-today"), `${pic("today", 2)}<span class="nm">Today</span><span class="pips">${T.goals.map((g) => `<i class="${g.done ? "on" : g.now >= g.n ? "go" : ""}"></i>`).join("")}</span>${ready ? `<span class="df-badge">${ready}</span>` : ""}`); $("#df-today").setAttribute("aria-label", `Today, ${T.goals.filter((g) => g.done).length} of 3 done`);
    // red only when something waits for you; a quiet number just counts
    const badge = (id, n, quiet, text) => { const e = $(`#df-b-${id} .df-badge`); e.style.display = n ? "" : "none"; e.classList.toggle("quiet", !!quiet); set(e, text || String(n)); }; badge("cooler", unsee || S.cooler.length, !unsee); badge("nest", eggs); badge("crew", waiting().length);
    badge("shop", stallNew() || canRod(), 1, stallNew() ? "New" : pic("up", 2)); { const e = $("#df-b-crew"); if (e.who !== S.char) { e.who = S.char; $("img", e).outerHTML = pic("ch_" + S.char, 3); } }
    const c = $(".df-call", stage); c.style.display = unsee ? "" : "none"; c.textContent = `${unsee} to flip`;
    if (pals) pals.hud(); if (mart) mart.hud(); if (sea) sea.hud(); hint();
  }
  const dayKey = () => String(S.dayEnds || new Date().toDateString()), stallNew = () => { if (!S.market.length) return false; try { return localStorage.getItem("df-stall") !== dayKey(); } catch (e) { return false; } }, sawStall = () => { try { localStorage.setItem("df-stall", dayKey()); } catch (e) { } hud(); }; // a word on the shop button until you have looked at today's goods
  const rodCost = () => CAT.upgrades.rod.costs[S.up.rod], canRod = () => rodCost() != null && S.coins >= rodCost();
  const who = (id = S.char) => (CAT.chars.find((c) => c.id === id) || CAT.chars[0]).name.toLowerCase(), waiting = () => S.chars.filter((c, i) => !c.have && CAT.chars[i].stat && c.now >= CAT.chars[i].n); let met = false; // earned, but not on the crew yet
  function hint() { // one line of help, only while it is true
    const [tag, txt] = !S.stats.caught ? ["The " + who(), "Study a few cards. I do the rest."] : S.fed <= 0 ? ["Hungry", "The fish are hungry. Study a few cards to feed them."] : sea && sea.hint() ? sea.hint() : !met && waiting().length ? ["Crew", `The ${who(waiting()[0].id)} wants to fish with you.`] : []; let e = $(".df-hint", stage);
    if (!txt) { if (e) e.remove(); return; } if (e && e.dataset.t === txt) return; if (e) e.remove(); e = say("df-hint", txt, tag); e.dataset.t = txt; stage.appendChild(e);
  }

  // ---- lagoon life. A fish is at x (share of the view), y (0 surface, 1 seabed) and a depth z, and keeps near a home of its own
  let swimmers = new Map(); const SIZES = [20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 84, 96];
  let bubbles = [], specks = [], crumbs = [], mouse = null, hover = null, crowd = 1, swapAt = 0;
  const bare = (f) => 26 + 14 * Math.log2(Math.max(2, f.size) / 2), widthOf = (f) => bare(f) * crowd; // CSS pixels per 100 units of fish
  const pxAt = (z) => unit * w.cam.position.z / (w.cam.position.z - z); // world pixels per unit at depth z
  function syncFish() {
    const tank = here().tank, ids = new Set(tank.map((f) => f.id)); for (const [k, o] of swimmers) if (!ids.has(k)) { dropFish(o); swimmers.delete(k); }
    let saved = {}; if (!guest) try { saved = JSON.parse(sessionStorage.getItem("df-pos") || "{}"); } catch (e) { }
    let fresh = swimmers.size !== tank.length; for (const f of tank) {
      const o = swimmers.get(f.id); if (o) { o.f = f; continue; } fresh = true; const p = saved[f.id] || [], dir = Math.random() < .5 ? -1 : 1, base = dir > 0 ? 0 : -Math.PI, sp = SP[f.sp], b = DF.bounds(DF.pixelFish(sp, DF.genes(f), 40));
      const go = DF.gait(sp.body); swimmers.set(f.id, { f, go, low: !!go.low, aw: b[2] / 40, ah: b[3] / 40, x: p[0], y: p[1], z: p[2], hx: p[0] != null ? p[0] : rand(), hy: p[1] != null ? p[1] : rand(), vx: 0, vy: 0, vz: 0, dir, base, yaw: base, yv: 0, ph: rand(9), tx: 0, ty: 0, tz: -2, next: 0, sp: 0, love: 0, tw: [], hit: [0, 0, 0, 0] });
    }
    if (fresh || settle.W !== W) settle();
  }
  /* Give every fish a home. Big fish go to the back, small ones to the front, and homes push each other apart until nobody
     covers a neighbor. Works in screen pixels. The whole school shrinks a little when the water gets full. */
  function settle(rounds = 240) {
    settle.W = W; const all = [...swimmers.values()], n = all.length; if (!n || !w) return; const line = (y, z) => css(v3().set(0, y, z))[1];
    const dock = css(v3().set(w.dockG.position.x + 6.7, 0, -1.2))[0], [den0, den1] = [.8, 3.6].map((d) => css(v3().set(w.dockG.position.x + d, 0, -1.2))[0]), x0 = Math.min(dock, W * .5), wide = W - x0, deep = H - WL - 30;
    crowd = clamp(Math.sqrt(.5 * wide * deep / all.reduce((a, o) => a + bare(o.f) ** 2 * o.aw * o.ah, 0)), .42, 1.2);
    const swim = all.filter((o) => !o.low).sort((a, b) => bare(b.f) * b.aw - bare(a.f) * a.aw), under = wide < 380 ? Math.min(4, Math.round(n * .22)) : n >= 12 ? 1 : 0; // a few small ones live between the posts
    swim.forEach((o, i) => { o.lane = n < 3 ? -1.8 : lerp(-4.7, -1.1, swim.length < 2 ? .5 : i / (swim.length - 1)); o.den = i >= swim.length - under; }); all.filter((o) => o.low).sort((a, b) => bare(a.f) * a.aw - bare(b.f) * b.aw).forEach((o, i) => { o.lane = -1.3 - Math.min(4, i) * .65; o.den = false; }); // walkers: small in front, big at the back
    for (const o of all) { const k = pxAt(o.lane) / pxAt(-1.6), s = widthOf(o.f) * k; o.rx = o.aw * s / 2; o.ry = o.ah * s / 2; o.y0 = line(roof(o.lane), o.lane) + o.ry; o.y1 = Math.max(o.y0 + 1, line(w.bedY(0) + .15, o.lane) - o.ry); const a = (o.den ? den0 : x0 + 10) + o.rx, b = (o.den ? den1 : W - 12) - o.rx; o.x0 = Math.min(a, (a + b) / 2); o.x1 = Math.max(b, (a + b) / 2); if (o.low) o.y0 = lerp(o.y0, o.y1, .92); else o.y1 = lerp(o.y0, o.y1, o.reach = o.lane < -1.9 ? .78 : .95); o.px = lerp(o.x0, o.x1, o.hx); o.py = lerp(o.y0, o.y1, o.hy); }
    const want = clamp(1.15 * Math.sqrt(wide * deep / all.reduce((a, o) => a + 4 * o.rx * o.ry, 0)), 1.25, 5); // few fish spread far apart, many just clear each other
    for (let k = 0; k < rounds; k++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = all[i], b = all[j], sx = a.rx + b.rx + 14, sy = a.ry + b.ry + 6; let dx = (a.px - b.px) / sx, dy = (a.py - b.py) / sy; const e = Math.hypot(dx, dy) || .01; if (e >= want) continue; const f = Math.min(.3, want - e) * .22 / e; dx = dx * f * sx; dy = dy * f * sy;
      a.px = clamp(a.px + dx, a.x0, a.x1); b.px = clamp(b.px - dx, b.x0, b.x1); a.py = clamp(a.py + dy, a.y0, a.y1); b.py = clamp(b.py - dy, b.y0, b.y1);
    }
    const cols = Math.max(1, Math.round(Math.sqrt(n * wide / deep / 1.7))), rows = Math.ceil(n / cols); for (const o of all) {
      o.hx = (o.px - o.x0) / Math.max(1, o.x1 - o.x0); o.hy = (o.py - o.y0) / Math.max(1, o.y1 - o.y0); o.roamX = o.go.sit ? 3 : o.den ? 14 : clamp((wide / cols - o.rx * 2) / 2 + 14, 18, wide); o.roamY = clamp((deep / rows - o.ry * 2) / 2 + 6, 6, 60); o.next = 0; const span = (o.y1 - o.y0) || 1; o.fy = (py) => (o.low ? .92 + .08 * (py - o.y0) / span : (py - o.y0) / span * o.reach);
      if (o.x == null) { o.x = o.px / W; o.y = o.fy(o.py); } if (o.z == null) o.z = o.lane; scaleFish(o);
    }
  }
  function trade(t) { // now and then two fish of a size swap homes, which sends them across the lagoon
    if (t < swapAt) return; swapAt = t + rand(9, 4); const L = [...swimmers.values()].filter((o) => !o.den && !o.low); if (L.length < 2) return; const a = L[Math.random() * L.length | 0], near = L.filter((o) => o !== a && Math.abs(o.rx - a.rx) < a.rx * .5), b = near[Math.random() * near.length | 0]; if (!b) return; [a.hx, b.hx] = [b.hx, a.hx]; [a.hy, b.hy] = [b.hy, a.hy]; const was = new Map(L.map((o) => [o, o.next])); settle(40); for (const o of L) if (o !== a && o !== b) o.next = was.get(o);
  }
  function savePos() { if (guest) return; const o = {}; for (const [k, s] of swimmers) if (s.x != null && s.y != null && s.z != null) o[k] = [+s.x.toFixed(3), +s.y.toFixed(3), +s.z.toFixed(2)]; try { sessionStorage.setItem("df-pos", JSON.stringify(o)); } catch (e) { } }
  function makeFish(o) {
    const f = o.f, sp = SP[f.sp], g = DF.genes(f), want = widthOf(f) / px, u = SIZES.find((n) => n >= want * .94) || 96, cv = DF.pixelFish(sp, g, u), b = DF.bounds(cv), k = 1.8 / cv.width;
    o.m = w.fishMesh(sp, g, u, { sea: 1 }); o.m.rotation.order = "YXZ"; o.box = [b[2] * k / 2, (cv.height / 2 - b[1]) * k, (b[1] + b[3] - cv.height / 2) * k]; scaleFish(o); w.swimG.add(o.m);
  }
  function scaleFish(o) { if (o.m) o.m.scale.setScalar(o.s = widthOf(o.f) / px / pxAt(-1.6)); }
  function dropFish(o) {
    for (const s of o.tw) kill(s); o.tw = []; if (o.heart) { kill(o.heart); o.heart = null; } if (!o.m || !w) return; w.swimG.remove(o.m); const g = o.m.geometry; // world.js keeps shapes it may reuse; anything else is ours to free
    if (!g.keep && ![...swimmers.values()].some((q) => q !== o && q.m && q.m.geometry === g)) { g.dispose(); const t = o.m.material.uniforms.uMap.value; if (t) t.dispose(); } o.m.material.dispose(); o.m = null;
  }

  /* The way into a friend's lagoon and back. Your fish, their hearts and sparkles, the coin bubbles and the crumbs move into a group
     outside the scene, and into `kept`, untouched; a friend's fish then live in a map of their own. visit(null) throws those away and
     puts yours back where they were. Call it behind the curtain. */
  const stowed = (o) => [o.heart, ...o.tw].filter(Boolean);
  function visit(g) {
    for (const p of specks) kill(p.m); specks = []; hover = null;
    if (g && !guest) { const hold = new w.T.Group(); for (const o of swimmers.values()) { if (o.m) hold.add(o.m); for (const m of stowed(o)) hold.add(m); } for (const b of [...bubbles, ...crumbs]) hold.add(b.m); kept = { hold, swimmers, bubbles, crumbs, crowd, W, H }; }
    else { for (const o of swimmers.values()) dropFish(o); for (const q of crumbs) kill(q.m); }
    swimmers = new Map(); bubbles = []; crumbs = []; guest = g ? { eggs: [], chest: 0, boss: null, fed: 1, ...g } : null;
    if (!g && kept) { const k = kept; kept = null; ({ swimmers, bubbles, crumbs, crowd } = k); for (const o of swimmers.values()) { if (o.m) w.swimG.add(o.m); for (const m of stowed(o)) w.fx.add(m); } for (const b of [...bubbles, ...crumbs]) w.fx.add(b.m); if (k.W !== W || k.H !== H) { settle(); while (bubbles.length) kill(bubbles.pop().m); } }
    const v = here(); view = v.loc; w.setLoc(v.loc); w.setChar(v.char); w.setRod(v.rod); w.setHat((v.wear || {}).hat || ""); w.setBob((v.wear || {}).bob || ""); clockAt = 0; cheerUntil = 0; hiUntil = g ? performance.now() / 1000 + 3 : 0; syncFish(); syncBubbles(); hud();
  }

  // small sprites, always a whole number of world pixels
  const tex = {}, texOf = (name, tint) => { const k = name + (tint || ""); if (!tex[k]) { pic(name, 1, tint); const t = tex[k] = new w.T.CanvasTexture(pics[k].cv); t.magFilter = t.minFilter = w.T.NearestFilter; t.generateMipmaps = false; t.n = [pics[k].w, pics[k].h]; } return tex[k]; };
  function spr(name, x, y, z, o = {}) { const t = texOf(name, o.tint), k = (o.k || 1) / pxAt(z), m = w.sprite(t, t.n[0] * k, t.n[1] * k, { to: w.fx, order: o.order || 6 }); m.position.set(x, y, z); return m; }
  function kill(m) { w.fx.remove(m); m.geometry.dispose(); m.material.dispose(); }
  const v3 = () => new w.T.Vector3(), topY = -.3, roof = (z) => Math.min(topY, w.at(.5, (WL + 9) / H, z).y), botY = (x) => w.bedY(x) + .15;
  const css = (p) => { const [a, b] = w.project(p); return [a * W, b * H]; };
  function burst(x, y, z, n, names, v = 2.4, g = 0) { if (!calm) for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(.5), s = v * rand(1.15, .6); specks.push({ m: spr(names[i % names.length][0], x, y, z, { tint: names[i % names.length][1] }), vx: Math.cos(a) * s, vy: Math.sin(a) * s, g, a: rand(.55, .32) }); } }

  function syncBubbles() {
    if (!w || guest) return; const want = S.purse < 1 ? 0 : Math.min(10, Math.max(1, Math.min(S.purse, Math.ceil(S.purse / Math.max(1, S.rate) * 1.1))));
    while (bubbles.length < want) { const m = w.sprite(w.TX.bubble, 15 / pxAt(-.2), 15 / pxAt(-.2), { to: w.fx, order: 7 }); m.visible = false; bubbles.push({ m, x: .3 + .64 * ((bubbles.length * .382 + rand(.12)) % 1), y: 1.1, ty: rand(.8, .16), ph: rand(9), px: -99, py: -99 }); }
    while (bubbles.length > want) kill(bubbles.pop().m);
  }
  function popBubble(i) {
    const b = bubbles[i], n = bubbles.length, p = b.m.position; bubbles.splice(i, 1); DF.sfx.pop(10 - n); burst(p.x, p.y, p.z, 8, [["drop", "#f4c542"], ["dot", "#ffeed5"]]); const x = b.px, y = b.py; kill(b.m);
    call("collect", { part: 1 / n }).then((r) => { if (r && r.coins) { float(x, y, "+" + fmt(r.coins)); DF.sfx.coin(); } });
  }
  function float(x, y, s) { const d = document.createElement("div"); d.className = "df-float"; d.innerHTML = pic("coin") + s; d.style.left = clamp(x, 40, W - 40) + "px"; d.style.top = y + "px"; stage.appendChild(d); setTimeout(() => d.remove(), 1250); }

  function stepFish(o, dt, t, crumb) {
    const f = o.f, front = o.go.front, low = o.low;
    if (t > o.next) { o.tx = clamp(o.px + rand(o.roamX, -o.roamX), o.x0, o.x1) / W; o.ty = o.fy(clamp(o.py + rand(o.roamY, -o.roamY), o.y0, o.y1)); o.tz = o.lane + rand(.3, -.3); o.next = t + 4 + rand(7); }
    let tx = o.tx, ty = o.ty, tz = o.tz, k = low ? .4 : 1; if (crumb) { tx = crumb.x; ty = crumb.y; tz = crumb.z; k = 2.4; }
    const dx = tx - o.x, dy = ty - o.y, dz = tz - o.z, d = Math.hypot(dx, dy * .5) || .001;
    if (Math.abs(dx) > .016) { const dir = dx > 0 ? 1 : -1; if (dir !== o.dir) { o.dir = dir; o.base = dir > 0 ? 0 : -Math.PI; } } // both ways round pass through facing you
    // fish glide between kicks, and slow down while they turn
    const kick = calm ? 1 : .86 + .3 * Math.sin(t * .8 + f.id * 1.7), want = Math.min(1, d * 8) * .055 * k * (here().fed > 0 ? 1 : .55) * kick * (o.m.mv ? o.m.mv.go : 1); o.sp += (want - o.sp) * Math.min(1, dt * 2.2);
    const facing = front ? 1 : clamp(Math.cos(o.yaw) * o.dir * 1.3, 0, 1); let ax = dx / d * o.sp * facing, ay = dy / d * o.sp * .8; const az = clamp(dz, -1, 1) * (.12 + Math.min(1, o.sp * 20) * .6);
    if (!crumb) for (const q of swimmers.values()) if (q !== o && q.m) { // keep clear of each other's faces, mostly by going over or under
      const ex = (o.hit[0] - q.hit[0]) / (o.rx + q.rx + 8), ey = (o.hit[1] - q.hit[1]) / (o.ry + q.ry + 4), e = Math.hypot(ex, ey); if (e < 1 && e > 0) { const g = (1 - e) / e; ay += (ey || (f.id > q.f.id ? .1 : -.1)) * g * (low ? .05 : .3); ax += ex * g * .1; } }
    if (!crumb) ax += clamp(o.x0 / W - o.x, 0, .03) - clamp(o.x - o.x1 / W, 0, .03); // drift back inside the glass and out from behind the posts
    const ease = Math.min(1, dt * 3.4); o.vx += (ax - o.vx) * ease; o.vy += (clamp(ay, -.16, .16) - o.vy) * ease; o.vz += (az - o.vz) * ease; o.x = clamp(o.x + o.vx * dt, o.rx * .95 / W, 1 - o.rx * .95 / W); o.y = clamp(o.y + o.vy * dt, 0, 1); o.z = clamp(o.z + o.vz * dt, -5, -.8);
    // heading: a damped spring about the vertical axis, never a mirrored flip. At rest the nose leans a little toward you
    const lean = clamp(.2 + o.vz * .5, 0, .5), goal = front ? o.dir * .35 * Math.min(1, o.sp * 30) : o.base + (o.dir > 0 ? -lean : lean); o.yv += ((goal - o.yaw) * 13 - o.yv * 6.6) * dt; o.yaw += o.yv * dt;
    const v = Math.hypot(o.vx, o.vy * .6); o.ph += dt * (o.go.walk ? .5 + v * 260 + Math.abs(o.yv) * 2 : 2.6 + v * 100 + Math.abs(o.yv) * 1.6) * (o.m.mv ? o.m.mv.ph : 1); o.love = Math.max(0, o.love - dt);
    const p = o.m.position, X = w.at(o.x, .5, o.z).x, top = roof(o.z) - o.box[1] * o.s, bot = botY(X) + o.box[2] * o.s, u = o.m.material.uniforms; p.set(X, top > bot ? lerp(top, bot, o.y) + Math.sin(t * .9 + f.id) * (low ? .02 : .07) : (top + bot) / 2, o.z);
    o.m.rotation.set(clamp(o.yv * .12, -.25, .25), o.yaw, front ? 0 : clamp(-o.vy * 4.5, -.32, .32)); u.uPhase.value = o.ph; u.uAmp.value = calm ? .3 : .6 + Math.min(.9, v * 13) + Math.min(.5, Math.abs(o.yv) * .3); if (o.m.x || o.m.aura) w.mutant(o.m, t, o.s, { seed: f.id * .377 % 1, calm });
    const [sx, sy] = css(p), pk = pxAt(o.z) * px * o.s; o.hit = [sx, sy + (o.box[2] - o.box[1]) / 2 * pk, Math.max(16, o.box[0] * pk * Math.max(.4, Math.abs(Math.cos(o.yaw)))), Math.max(13, (o.box[1] + o.box[2]) / 2 * pk)];
  }
  const TWINK = ["tw0", "tw1", "tw2", "tw1", "tw0"], SHINE = ["#fffaf0", "#7df0b0", "#f7e39a", "#f2c0b4"];
  function twinkle(o, t) { // good quality shows as slow sparkles
    const n = o.f.q - 1; while (o.tw.length < n) o.tw.push(spr("tw0", 0, 0, -1, { tint: o.f.q >= 5 ? SHINE[o.tw.length % 4] : "#fffaf0" }));
    o.tw.forEach((m, i) => { const u = (t * .45 + i * .37 + o.f.id * .17) % 1, on = u < .5, a = i * 2.4 + Math.floor(t * .45 + i * .37 + o.f.id * .17) * 1.7, name = TWINK[Math.min(4, u * 10 | 0)]; m.visible = on; if (!on) return; m.material.uniforms.uMap.value = texOf(name, o.f.q >= 5 ? SHINE[i % 4] : "#fffaf0"); const p = o.m.position; m.position.set(p.x + Math.cos(a) * o.box[0] * o.s * .85, p.y + Math.sin(a * 1.7) * o.box[1] * o.s * .8, p.z + .5); });
  }

  // things you can click, in CSS pixels: center and half size
  const spots = {
    chest: () => S.today.chest === 1 && at3(w.chestG, .45, 38, 32), nest: () => S.eggs.length && at3(w.nestG, .25, 46, 28), cooler: () => S.cooler.length && at3(w.cool, .35, 36, 24), crew: () => at3(w.ot.g, 1.45, unit * px * 1.1, unit * px * 1.5), shop: () => barge && at3(barge, 1.2, unit * px * 1.05, unit * px * .85),
  };
  function at3(g, up, hw, hh) { const p = g.getWorldPosition(v3()); p.y += up; const [x, y] = css(p); return { x, y, hw, hh }; }
  const SPOTS = { chest: "Tide chest", nest: "Nest", cooler: "Cooler", shop: "To the market", get crew() { return waiting().length ? `The ${who(waiting()[0].id)} is waiting` : "Change who fishes"; } };
  const spotAt = (m) => { const all = pals ? { ...pals.spots, ...(guest ? {} : spots) } : spots; return Object.keys(all).find((k) => { const s = all[k](); return s && Math.abs(m.x - s.x) < s.hw && Math.abs(m.y - s.y) < s.hh; }); };

  function landed() { if (!w || dead) return; const p = w.ot.g.getWorldPosition(v3()); burst(p.x, p.y + .1, p.z + 1, 14, [["crumb", ""], ["dot", "#ffeed5"], ["drop", "#d2a060"]], 2.6, 3); DF.sfx.tap(); }
  function caughtRod() { if (!w || dead) return; const p = w.ot.tipWorld(v3()), c = DF.RODTONE[S.up.rod]; burst(p.x - .9, p.y - 1, p.z + .6, 22, [["tw1", "#ffe08a"], ["dot", "#ffeed5"], ["dot", c[0]], ["tw1", "#fffaf0"]], 3.4, 2); DF.sfx.cast(); }
  let hiUntil = 0, view = null, curtain = false, clockAt = 0, lidNow = 0, chestOpen = 0; const pose = { tug: 0, cheer: 0, lid: 0, hi: 0 }; let spotNow = "";
  function drawWorld(t, dt) {
    const V = here(); if (w.ot.id !== V.char && !modal) { w.setChar(V.char, !calm); cheerUntil = t + 1.9; setTimeout(landed, calm ? 0 : 380); }
    if (w.rod !== V.rod && !modal) { w.setRod(V.rod, !calm); cheerUntil = t + 2.4; setTimeout(caughtRod, calm ? 0 : 470); }
    { const hat = V.wear && V.wear.hat || "", bob = V.wear && V.wear.bob || ""; if (w.hat !== hat && !modal) { w.setHat(hat, !calm); if (hat) cheerUntil = Math.max(cheerUntil, t + 1.4); } if (w.bobber !== bob && !modal) w.setBob(bob); }
    if (!curtain) view = V.loc; w.setLoc(view); if (t > clockAt || DF.hour !== drawWorld.h) { clockAt = t + 20; DF.sfx.place(view, { tide: guest || !sea ? 0 : sea.level, hour: DF.hour }); drawWorld.h = DF.hour; const n = new Date(); w.setTime(DF.hour != null ? DF.hour : n.getHours() + n.getMinutes() / 60); }
    w.setDecor(V.decor); if (w.tide) w.tide.set(guest || !sea ? 0 : sea.level, !drawn || curtain); if (sea) { const on = guest ? 1 : sea.lamp; if (on !== drawWorld.lamp) { w.setLamp(on, on === 2 && drawWorld.lamp === 0 && !calm); drawWorld.lamp = on; } }
    w.nestG.visible = !!V.eggs.length; w.eggMs.forEach((m, i) => { const e = V.eggs[i]; m.visible = !!e; m.rotation.z = e && e.p >= e.need && !calm ? Math.sin(t * 16) * .22 * Math.max(0, Math.sin(t * 2.2 + i)) : 0; });
    w.chestG.visible = V.chest === 1 || chestOpen > 0; chestOpen = Math.max(0, chestOpen - dt); w.chestLid.rotation.x = chestOpen > 0 ? -Math.min(1.3, (1 - chestOpen) * 5) : calm ? 0 : -Math.max(0, Math.sin(t * 2.4)) * .16;
    for (const q of crumbs) { q.y += dt * .055; const x = w.at(q.x, .5, q.z).x + Math.sin(t * 2.4 + q.ph) * .08; q.m.position.set(x, lerp(topY, botY(x), q.y), q.z); }
    for (const q of crumbs) if (q.y > .97) { kill(q.m); q.gone = 1; } crumbs = crumbs.filter((q) => !q.gone);
    trade(t); let made = 0; hover = null; for (const o of swimmers.values()) {
      if (!o.m) { if (made++ > 1) continue; makeFish(o); } let near = null, nd = .42; for (const q of crumbs) { const d = Math.hypot(q.x - o.x, (q.y - o.y) * .6); if (d < nd) { nd = d; near = q; } }
      stepFish(o, dt, t, near); if (near && nd < .035) { kill(near.m); crumbs.splice(crumbs.indexOf(near), 1); if (o.love < .3) { if (o.heart) kill(o.heart); o.heart = spr("heart", 0, 0, o.z + .6); } o.love = 1.3; DF.sfx.bubbles(); }
      if (o.heart) { const p = o.m.position; o.heart.position.set(p.x + o.dir * o.box[0] * o.s * .7, p.y + o.box[1] * o.s + .15 + (1.3 - o.love) * .5, p.z + .6); if (o.love <= 0) { kill(o.heart); o.heart = null; } }
      if (o.f.q >= 3 && !calm) twinkle(o, t);
      if (mouse && Math.abs(mouse.x - o.hit[0]) < o.hit[2] && Math.abs(mouse.y - o.hit[1]) < o.hit[3] && (!hover || o.z > hover.z)) hover = o;
    }
    for (const b of bubbles) { b.y += (b.ty - b.y) * Math.min(1, dt * .9); b.px = b.x * W + Math.sin(t * .8 + b.ph) * 7; b.py = lerp(WL + 14, H - 14, b.y) + Math.sin(t * 1.3 + b.ph) * 5; w.at(b.px / W, b.py / H, -.2, b.m.position); b.m.visible = true; }
    for (const p of specks) { p.vy -= p.g * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.vx *= .93; p.vy *= .93; p.a -= dt; if (p.a <= 0) kill(p.m); } specks = specks.filter((p) => p.a > 0);
    // whoever fishes, the line and the float
    pose.hi += (((spotNow === "crew" && !modal) || t < hiUntil ? 1 : 0) - pose.hi) * Math.min(1, dt * 9);     pose.cheer += ((t < cheerUntil ? 1 : 0) - pose.cheer) * Math.min(1, dt * 9); pose.tug += ((V.boss ? .75 + Math.sin(t * 7) * .2 : 0) - pose.tug) * Math.min(1, dt * 4); pose.lid += ((unsee && !guest ? .3 + (calm ? 0 : Math.sin(t * 4.4) * .07) : 0) - pose.lid) * Math.min(1, dt * 6); w.pose(pose, t);
    if (!barge && DF.makeBarge) { barge = DF.makeBarge(w); barge.position.z = -9; w.scene.add(barge); } if (barge) { barge.position.x = small.matches ? 4.1 : 3.1; barge.visible = !guest; barge.tick(t, spotNow === "shop" && !modal, calm); }
    if (pals) pals.tick(t, dt); const half = -w.at(0, .5, 0).x, bx = Math.min(-half + 7, half * .24); w.bob.position.set(bx, w.rise + Math.sin(t * 1.7) * .05 - (V.boss ? .22 + Math.sin(t * 9) * .1 : 0), -.9); w.scene.updateMatrixWorld(); w.castLine(t, .5 * (1 - pose.tug)); w.draw(t);
    over();
  }
  function over() { // DOM on top of the picture
    // a tip names what a click would open, so the chest and cooler win over a fish passing in front
    const c = $(".df-call", stage); if (unsee) { const s = at3(w.cool, -.42, 0, 0); c.style.left = Math.round(Math.max(c.offsetWidth / 2 + 8, s.x)) + "px"; c.style.top = Math.round(s.y) + "px"; }
    let spot = mouse && spotAt(mouse); if (spot && (spot === "chest" || spot === "cooler" || !spots[spot])) hover = null; else if (hover) spot = null; spotNow = spot; cv.style.cursor = hover || spot ? "pointer" : "default"; let tip = $(".df-tip", stage), txt = "", x, y;
    if (!modal && hover) { txt = hover.f.name || label(hover.f); x = hover.hit[0]; y = hover.hit[1] - hover.hit[3] - 6; } else if (!modal && spot) { const s = (spots[spot] || pals.spots[spot])(); txt = spots[spot] ? SPOTS[spot] : pals.spotName(spot); x = s.x; y = s.y - s.hh; if (spot === "cooler" && unsee) txt = ""; }
    if (!txt) { if (tip) tip.remove(); return; } if (!tip) { tip = document.createElement("div"); tip.className = "df-tip"; stage.appendChild(tip); } if (tip.textContent !== txt) { tip.textContent = txt; tip.half = tip.offsetWidth / 2 + 6; }
    tip.style.left = Math.round(clamp(x, tip.half, W - tip.half)) + "px"; tip.style.top = Math.round(Math.max(34, y)) + "px";
  }
  const label = (f) => { const n = SP[f.sp].name, a = (f.x ? MU(f.x).name + " " : "") + (f.morph ? CAT.morphs[f.morph].name + " " : ""); return a && n.startsWith("The ") ? "The " + a + n.slice(4) : a + n; };

  let last = 0, on = true, raf = 0, dead = false, drawn = false;
  function noWorld(why) { // no picture, but the menus still work
    w = null; cv.remove(); cv = document.createElement("canvas"); $(".df-call", stage).style.cssText = "left:90px;top:90px"; stage.insertAdjacentHTML("afterbegin", `<div class="df-nogl"><p>${why} Everything else works: use the buttons below.</p></div>`);
  }
  function loop(ms) {
    raf = requestAnimationFrame(loop); if (document.hidden || !S || ms - last < DF.pace()) return; const dt = Math.min(.08, (ms - last) / 1000), t = ms / 1000; last = ms;
    if (pals && pals.sailing) pals.sailing.tick(t); else if (mart && mart.on) { if (!modal) try { mart.tick(t, dt); } catch (e) { if (!mart.hurt) console.warn("Deckfishing could not draw the market:", e); mart.hurt = 1; } } else if (w && on && !dead) try { drawWorld(t, dt); drawn = true; } catch (e) { dead = true; if (!drawn) noWorld("The lagoon could not be drawn on this computer."); console.warn("Deckfishing stopped drawing:", e); }
    if (modal && modal.tick) try { modal.tick(t, dt); } catch (e) { modal.tick = null; console.warn("Deckfishing stopped a picture:", e); }
  }
  function size() { // whole device pixels per world pixel, so the grid stays even on every screen
    const dpr = window.devicePixelRatio || 1; px = Math.max(1, Math.round(2 * dpr)) / dpr; const room = Math.min((!root.classList.contains("market") && DF.SIZES[DF.opts.home_size] || DF.SIZES.medium)[0], document.documentElement.clientWidth - 32); root.style.width = Math.floor(room / px / 2) * 2 * px + "px";
    const a = Math.max(60, Math.floor(stage.clientWidth / px + .01)), b = Math.floor(stage.clientHeight / px + .01); if (cv.width === a && cv.height === b && size.px === px) return; size.px = px;
    if (S) count($("#df-coins b"), S.coins); W = a * px; H = b * px; cv.style.width = W + "px"; cv.style.height = H + "px"; WL = H * .46; if (!w) return;
    w.resize(a, b); const p = v3().set(0, 0, 0); WL = w.project(p)[1] * H; unit = (w.project(p)[1] - w.project(p.set(0, 1, 0))[1]) * b; if (S) settle(); while (bubbles.length) kill(bubbles.pop().m); if (S) syncBubbles(); last = 0;
  }
  function wipe(mid, to = stage) { // a dithered curtain between two places
    if (calm || !w) return mid(); const c = document.createElement("canvas"), K = 8, a = c.width = Math.ceil(to.clientWidth / K), b = c.height = Math.ceil(to.clientHeight / K), x = c.getContext("2d"); c.className = "df-wipe"; to.appendChild(c); c.style.width = a * K + "px"; c.style.height = b * K + "px"; const t0 = performance.now(); let done = false; x.fillStyle = "#0f4a48";
    (function step(now) { const k = (now - t0) / 380, back = k > 1.25, p = back ? 1 - (k - 1.25) : k; if (k >= 1 && !done) { done = true; mid(); } x.clearRect(0, 0, a, b); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const s = back ? 1 - i / a : i / a; if (p * 1.7 - s * .7 > BAYER[(j & 3) * 4 + (i & 3)]) x.fillRect(i, j, 1, 1); } if (k < 2.3) requestAnimationFrame(step); else c.remove(); })(t0);
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);

  // ---- pixel effects over the menus: chunky squares and coins on one low-res canvas, there only while something moves
  const fx = (() => {
    const K = 2; let c = null, x, parts = [], going = false, t0 = 0;
    function ready() { if (!c) { c = document.createElement("canvas"); c.style.cssText = "position:fixed;left:0;top:0;z-index:10001;pointer-events:none;image-rendering:pixelated"; x = c.getContext("2d"); } const a = Math.ceil(innerWidth / K), b = Math.ceil(innerHeight / K); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; c.style.width = a * K + "px"; c.style.height = b * K + "px"; } if (!c.isConnected) document.body.appendChild(c); if (!going) { going = true; t0 = performance.now(); requestAnimationFrame(step); } }
    function step(now) {
      const dt = Math.min(.05, (now - t0) / 1000); t0 = now; x.clearRect(0, 0, c.width, c.height);
      for (const p of parts) {
        if ((p.wait -= dt) > 0) continue; p.a -= dt; if (p.a <= 0) { if (p.end) p.end(); continue; }
        if (p.to) { const u = 1 - p.a / p.life, e = u * u * (3 - 2 * u); p.x = lerp(p.from[0], p.to[0], e) + Math.sin(u * Math.PI) * p.arc[0]; p.y = lerp(p.from[1], p.to[1], u * u) + Math.sin(u * Math.PI) * p.arc[1]; }
        else { p.vy += p.g * dt; const f = Math.pow(p.drag, dt * 60); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; }
        if (p.img) { const q = pics[p.img], sq = p.img === "coin" ? Math.abs(Math.cos(p.a * 9 + p.r)) : 1, wd = Math.max(2, Math.round(q.w * sq)); x.drawImage(q.cv, Math.round(p.x - wd / 2), Math.round(p.y - q.h / 2), wd, q.h); continue; }
        const s = Math.max(1, Math.round(p.s * Math.min(1, p.a / p.life * 2))); x.fillStyle = p.col; const sw = p.flat ? Math.max(1, Math.round(s * Math.abs(Math.cos(p.a * 8 + p.r)))) : s; x.fillRect(Math.round(p.x - sw / 2), Math.round(p.y - s / 2), sw, s);
      }
      parts = parts.filter((p) => p.a > 0); if (parts.length) requestAnimationFrame(step); else { going = false; c.remove(); }
    }
    const mid = (el) => { const r = el.getBoundingClientRect(); return [(r.left + r.width / 2) / K, (r.top + r.height / 2) / K]; };
    return {
      burst(px0, py0, n, cols, o = {}) { if (calm) return; ready(); for (let i = 0; i < n; i++) { const a = o.up ? -Math.PI / 2 + rand(o.up, -o.up) : i / n * TAU + rand(.4), v = (o.v || 260) * rand(1, .35), life = (o.life || .8) * rand(1.1, .6); parts.push({ x: px0 / K + Math.cos(a) * (o.r || 0) / K, y: py0 / K + Math.sin(a) * (o.r || 0) * (o.ry || 1) / K, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g == null ? 420 : o.g, drag: o.drag || .95, a: life, life, s: rand((o.s || 4) + .9, 2), col: cols[i % cols.length], flat: o.flat, r: rand(6), wait: rand(o.spread || 0) }); } },
      coins(from, to, n = 8, img = "coin") { if (calm || !from || !to) return; ready(); pic(img); const a = mid(from), b = mid(to); b[0] -= to.offsetWidth / 4 - 8; for (let i = 0; i < n; i++) { const life = rand(.62, .46); parts.push({ img, from: [a[0] + rand(26, -26), a[1] + rand(8, -8)], to: b, arc: [rand(30, -60), rand(-10, -70)], x: a[0], y: a[1], a: life, life, r: rand(6), wait: i * .035 }); } },
      stop() { parts = []; },
    };
  })();

  const bits = (h) => { const v = parseInt(h.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; }; // a color as one canvas pixel

  /* Light behind the card: turning rays and shock rings, computed cell by cell so the edges are real pixels. */
  function halo(m, cy = .5) { // cy: where the light comes from, as a part of the height
    const K = 4, c = document.createElement("canvas"), x = c.getContext("2d"), cw = c.width = Math.ceil(innerWidth / K), ch = c.height = Math.ceil(innerHeight / K), im = x.createImageData(cw, ch), out = new Uint32Array(im.data.buffer), n = cw * ch, ang = new Float32Array(n), rad = new Float32Array(n); c.className = "df-halo"; c.style.width = cw * K + "px"; c.style.height = ch * K + "px"; m.prepend(c);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const a = i - cw / 2 + .5, b = j - ch * cy + .5; ang[j * cw + i] = Math.atan2(b, a); rad[j * cw + i] = Math.hypot(a, b); }
    let power = 0, rings = [], blank = true; const far = Math.hypot(cw, ch) / 2;
    return {
      goal: 0, arms: 9, a: 0, b: 0, tone(p) { this.a = bits(p[0]); this.b = bits(p[1]); }, ring(col, v = 170, th = 9) { if (!calm) rings.push({ col: bits(col), r: 40, v, th }); },
      tick(t, dt) {
        power += (this.goal - power) * Math.min(1, dt * 5); for (const r of rings) r.r += r.v * dt; rings = rings.filter((r) => r.r < far); if (power < .02 && !rings.length) { if (!blank) { x.clearRect(0, 0, cw, ch); blank = true; } return; } blank = false;
        const reach = far * (.35 + power * .5), rot = t * .22; for (let k = 0; k < n; k++) {
          const y = k / cw | 0, bay = BAYER[(y & 3) * 4 + (k - y * cw & 3)]; let v = 0; if (rad[k] < reach) { const f = 1 - rad[k] / reach; if (Math.sin((ang[k] + rot) * this.arms) > 0) { const s = f * 2.6 * Math.min(1, power * 1.6); if (s > bay) v = s > bay + 1.1 ? this.a : this.b; } }
          for (const r of rings) { const d = Math.abs(rad[k] - r.r); if (d < r.th && 1 - d / r.th * .8 - r.r / far * .7 > bay) v = r.col; } out[k] = v;
        } x.putImageData(im, 0, 0);
      },
    };
  }

  /* One fish up close: a small colored window with bubbles, and the fish turning in 3D. Falls back to a flat fish. */
  function tank3d(host, f, o = {}) {
    const sp = SP[f.sp || f.id], g = DF.genes(f), K = o.k || 3, cw = Math.round((host.clientWidth || 390) / K), ch = Math.round((host.clientHeight || 234) / K), bg = document.createElement("canvas"), x = bg.getContext("2d"); bg.width = cw; bg.height = ch; host.innerHTML = ""; host.appendChild(bg);
    const im = x.createImageData(cw, ch), out = new Uint32Array(im.data.buffer), [A, B, C] = toneOf({ ...f, sp: sp.id }).map(bits), rays = sp.r >= 2 || !!f.x, arms = f.lucky ? 12 : f.x ? 8 : sp.r === 4 ? 9 : 7;
    const back = (t) => { // flat bands of color for common fish, turning rays for rare ones
      for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k++) {
        if (rays) { const a = i - cw / 2, b = (j - ch / 2) * 1.15, r = Math.hypot(a, b) / cw; out[k] = Math.sin((Math.atan2(b, a) + t * .25) * arms) > 0 ? (r < .3 ? A : B) : (r < .3 ? B : C); }
        else { const y = j + Math.round(Math.sin(i * .09 + t * .8) * 1.4) + (BAYER[(j & 3) * 4 + (i & 3)] - .5) * 5; out[k] = y < ch * .3 ? A : y < ch * .72 ? B : C; }
      } x.putImageData(im, 0, 0); x.fillStyle = "#ffeed5"; for (let i = 0; i < 7; i++) { const u = (t * (.1 + i % 3 * .03) + i * .37) % 1, bx = Math.round(cw * ((i * .29 + .08) % 1) + Math.sin(t * 2 + i) * 2), by = Math.round(ch * (1.05 - u * 1.1)), q = 2 + i % 3; x.fillRect(bx + 1, by, q, 1); x.fillRect(bx + 1, by + q + 1, q, 1); x.fillRect(bx, by + 1, 1, q); x.fillRect(bx + q + 1, by + 1, 1, q); } };
    back(0); let P = null; if (w && !dead) try { P = DF.portrait(); P.calm = calm; const old = P.w.scene.children.find((m) => m.isMesh); P.show(sp, g, cw, ch, null); if (old && old.material.dispose) old.material.dispose(); host.appendChild(P.cv); P.tick(0); } catch (e) { P = null; }
    let flat = null; if (!P) { const c = flat = document.createElement("canvas"); c.width = cw; c.height = ch; host.appendChild(c); const u = [72, 64, 56, 48, 40, 32, 24].find((u) => { const b = DF.bounds(DF.pixelFish(sp, g, u)); return b[2] < cw * .84 && b[3] < ch * .84; }) || 20; flat = { x: c.getContext("2d"), s: DF.pixelFish(sp, g, u) }; }
    return (t) => { back(t); if (P) P.tick(calm ? 0 : t); else wave(flat.x, flat.s, cw, ch, t); };
  }
  /* A flat pixel fish, bent column by column. */
  function wave(x, s, cw, ch, t, zoom = 1) { const b = DF.bounds(s), soft = false; x.clearRect(0, 0, cw, ch); if (zoom > 1.004) { x.save(); x.translate(cw / 2, ch / 2); x.scale(zoom, zoom); x.translate(-cw / 2, -ch / 2); x.imageSmoothingEnabled = false; } const ox = Math.round((cw - b[2]) / 2), oy = Math.round((ch - b[3]) / 2 + Math.sin(t * 1.7) * 1.5); for (let i = 0; i < b[2]; i++) { const k = 1 - i / b[2], dy = calm || soft ? 0 : Math.round(Math.sin(t * 4.4 + i * .09) * k * k * 3); x.drawImage(s, b[0] + i, b[1], 1, b[3], ox + i, oy + dy, 1, b[3]); } if (zoom > 1.004) x.restore(); }

  // ---- sheets
  function openModal(html, cls = "") {
    const again = !!modal; if (again) { const was = modal; modal = null; was.remove(); if (was.gone) was.gone(); } modal = document.createElement("div"); modal.className = "df-modal " + cls + (again ? " still" : ""); // no second fade when one sheet replaces another
    modal.innerHTML = html; document.body.appendChild(modal); const m = modal; m.addEventListener("mousedown", (e) => { if (e.target === m) { DF.sfx.close(); closeModal(); } }); return m;
  }
  function closeModal() { if (!modal) return; const m = modal; modal = null; m.classList.add("bye"); m.inert = true; if (m.gone) m.gone(); setTimeout(() => m.remove(), calm ? 0 : 130); }
  function sheet(title, icon, body) {
    const same = modal && modal.dataset.title === title, top = same ? $(".df-body", modal).scrollTop : 0;
    const m = openModal(`<div class="df-sheet ${same ? "still" : ""}" role="dialog" aria-modal="true" aria-label="${title}"><div class="df-head"><h2 class="df-tab">${icon ? pic(icon) : ""}${title}</h2><span class="sp"></span><span class="df-purse">${pic("coin")}<b>${fmt(S.coins)}</b></span><button class="df-x" aria-label="Close">${pic("x")}</button></div><div class="df-paper"><div class="df-body">${body}</div></div></div>`);
    m.dataset.title = title; running.set($(".df-purse b", m), S.coins); $(".df-x", m).onclick = () => { DF.sfx.close(); closeModal(); }; $(".df-body", m).scrollTop = top; return m;
  }
  document.addEventListener("keydown", (e) => { if (!modal) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); DF.sfx.close(); closeModal(); } else if (modal.key) modal.key(e); }, true);
  const starRow = (q) => (q ? `<span class="df-stars" title="${CAT.quality[q]}">${pic("star").repeat(q)}</span>` : ""), stars = (q) => (q ? `${starRow(q)}<span>${CAT.quality[q]}</span>` : `<span>${CAT.quality[0]}</span>`);
  const rar = (r) => `<span class="df-rar r${r}">${CAT.rarity[r]}</span>`;
  const cm = (n) => n >= 100 ? (n / 100).toFixed(n >= 1000 ? 1 : 2) + " m" : (+n).toFixed(1) + " cm";
  function thumb(el, f, bw = 128, bh = 76, shade, like = f) { // a fish at two CSS pixels per pixel, as large as fits
    const cw = bw >> 1, ch = bh >> 1, sp = SP[f.sp || f.id], g = DF.genes(f); el.width = cw; el.height = ch; el.style.width = cw * 2 + "px"; el.style.height = ch * 2 + "px"; let u = 20;
    for (u of [60, 54, 48, 44, 40, 36, 32, 28, 24, 20]) { const b = DF.bounds(DF.pixelFish(sp, DF.genes(like), u)); if (b[2] <= cw && b[3] <= ch) break; } const s = DF.pixelFish(sp, g, u), b = DF.bounds(s); // `like` sets the size, so a row of fish stays comparable
    el.getContext("2d").drawImage(shade ? DF.pixelShade(s, shade) : s, b[0], b[1], b[2], b[3], (cw - b[2]) >> 1, (ch - b[3]) >> 1, b[2], b[3]);
  }
  const tile = (f, o = {}) => `<button class="df-tile ${o.on ? "on" : ""}" data-id="${f.id}"><canvas></canvas>${f.x ? `<span class="mx" style="--mc:${DF.MUT[f.x].d}" title="${MU(f.x).name}">${pic(f.x)}</span>` : ""}<span class="nm">${esc(f.name || label(f))}</span><small>${o.sub != null ? o.sub : coins(f.value)}</small><span class="ck">${pic("check")}</span></button>`;
  const thumbs = (m, list) => $$(".df-tile[data-id]", m).forEach((el) => thumb($("canvas", el), list.find((f) => String(f.id) === el.dataset.id)));
  const genesText = (f) => { const [a, b] = f.m, N = (x) => CAT.morphs[x].name; return a && a === b ? N(a) : a || b ? "Plain, carries " + [...new Set([a, b].filter(Boolean))].map(N).join(" and ") : "Plain"; };
  const finText = (f) => ["Short", "Medium", "Long"][f.f[0] + f.f[1]];
  const later = (fn) => requestAnimationFrame(() => setTimeout(fn, 0)), pause = (on = 1) => wait(calm ? 0 : on);

  // ---- the catch: a flashcard you flip
  function reveal(after, first) { // first: the id of the one to flip before the others
    const q = S.cooler.filter((f) => !f.seen).sort((a, b) => (b.id === first) - (a.id === first)); if (!q.length) { closeModal(); return after ? after() : S.cooler.length && cooler(); }
    const f = q[0], sp = SP[f.sp], X = f.x && DF.MUT[f.x], odd = f.x ? { x: f.x } : {}, dealt = modal && modal.classList.contains("catch");
    const m = openModal(`<div class="df-purse">${pic("coin")}<b>${fmt(S.coins)}</b></div><button class="df-x" aria-label="Close">${pic("x")}</button><div class="df-flip" role="dialog" aria-modal="true" aria-label="Your catch">${q.length > 2 ? '<div class="df-stack two"></div>' : ""}${q.length > 1 ? '<div class="df-stack"></div>' : ""}<div class="df-lift"><div class="df-inner"><div class="df-face a"><span class="df-tab ${f.lucky ? "lucky" : ""}">${f.from ? "A present!" : f.gen ? "Hatched!" : f.lucky ? "Wait..." : "Catch!"}</span>${q.length > 1 ? `<span class="df-left">${q.length} left</span>` : ""}<div class="df-card"><div class="df-art"><canvas></canvas><canvas></canvas></div><div class="df-clue"><small>${f.lucky ? "The water went quiet for this one." : X ? "Something is off about this one." : "Who is this?"}</small>${f.from ? '<small class="from"></small>' : ""}${esc(sp.clue || "You bred this one. Nobody has seen it before.")}</div><div class="df-rule"></div><button class="df-btn go2 show">Show answer</button></div><div class="df-flash"></div></div><div class="df-face b"></div></div></div>${q.length > 2 ? '<div class="df-all"><button class="all">Flip them all</button></div>' : ""}</div>`, "catch");
    const flip = $(".df-flip", m), lift = $(".df-lift", m), inner = $(".df-inner", m), glow = halo(m), [sea, art] = $$(".df-art canvas", m), cw = sea.width = art.width = 130, ch = sea.height = art.height = 78; running.set($(".df-purse b", m), S.coins); $(".df-x", m).onclick = () => { DF.sfx.close(); closeModal(); }; if (f.from) $(".from", m).textContent = "From " + f.from;
    const u = [64, 56, 48, 40, 32, 24].find((n) => { const b = DF.bounds(DF.pixelFish(sp, odd, n)); return b[2] < 104 && b[3] < 62; }) || 20, shape = DF.pixelShade(DF.pixelFish(sp, odd, u), "#0b0c12"); DF.bounds(shape); let flipped = false, busy = false, hurry = null, tick2 = null, water = f.lucky ? ["#3a2f78", "#2a2158", "#1b163c"] : ["#1b7060", "#165f58", "#0f4a48"], swell = 0; if (f.lucky) { glow.tone([GOLD[1], GOLD[2]]); glow.goal = calm ? 0 : .2; }
    const sx = sea.getContext("2d"), ax = art.getContext("2d"); let painted = ""; const paintSea = () => { if (painted === water.join()) return; painted = water.join(); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const y = j + (BAYER[(j & 3) * 4 + (i & 3)] - .5) * 5; sx.fillStyle = water[y < ch * .3 ? 0 : y < ch * .72 ? 1 : 2]; sx.fillRect(i, j, 1, 1); } };
    m.tick = (t, dt) => { glow.tick(t, dt); if (tick2) return tick2(t); paintSea(); swell = Math.max(0, swell - dt * 3.2); const thump = X && !calm ? Math.pow(Math.max(0, Math.sin(t * 2.6)), 12) * .05 + swell * .2 : 0; wave(ax, shape, cw, ch, t, 1 + thump); if (f.lucky) for (let i = 0; i < 9; i++) { const v = (t * .5 + i * .37) % 1, tx = cw * ((i * .618 + Math.floor(t * .5 + i * .37) * .27) % 1) | 0, ty = ch * ((i * .381 + .1) % 1) | 0, a = v < .5 ? (v > .15 && v < .35 ? 2 : 1) : 0; if (a && !calm || i < 4) { ax.fillStyle = i % 3 ? "#ffe08a" : "#fffaf0"; ax.fillRect(tx - a, ty, a * 2 + 1, 1); ax.fillRect(tx, ty - a, 1, a * 2 + 1); } } ax.fillStyle = "#94bccc"; for (let i = 0; i < 5; i++) { const v = (t * .16 + i * .23) % 1; ax.fillRect(Math.round(cw * (.72 + Math.sin(i * 4) * .06)), Math.round(ch * (.5 - v * .5)), 1 + i % 2, 1 + i % 2); } }; m.tick(last / 1000, 0);
    if (!calm) inner.animate(dealt ? [{ transform: "translate(6px,6px) scale(.98)" }, { transform: "none" }] : [{ transform: "translateY(60px) rotate(-3deg)", opacity: 0 }, { transform: "translateY(-6px) rotate(.6deg)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: dealt ? 140 : 300, easing: "cubic-bezier(.2,.8,.3,1)" });
    // warm up the 3D camera before it is needed, so the flip never stutters
    later(() => { if (modal === m && w && !dead) try { const P = DF.portrait(); P.calm = calm; P.show(sp, odd, cw, ch, null); P.tick(0); } catch (e) { } });

    const done = async (what) => {
      if (busy) return; busy = true; const from = $(".df-b2", m) || $(".b", m), r = await call(what, what === "sell" ? { ids: [f.id] } : { id: f.id }); if (!r) { busy = false; return; } if (modal !== m) return;
      const at = flip.getBoundingClientRect(), cx = at.left + at.width / 2, cy = at.top + at.height * .3; glow.goal = 0;
      if (what === "sell") { DF.sfx.sell(r.coins); fx.coins($(".sell", m) || from, $(".df-purse", m), Math.min(16, 5 + Math.log2(r.coins || 2) | 0)); if (!calm) inner.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(180deg) scale(.9)", opacity: 1, offset: .4 }, { transform: "rotateY(180deg) translateX(-60px) scale(.7) rotate(6deg)", opacity: 0 }], { duration: 230, easing: "ease-in", fill: "forwards" }); }
      else { DF.sfx.splash(); cheerUntil = performance.now() / 1000 + 1.4; if (!calm) { inner.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(180deg) translateY(-22px)", offset: .35 }, { transform: "rotateY(180deg) translateY(300px) scale(.9)", opacity: 0 }], { duration: 270, easing: "ease-in", fill: "forwards" }); setTimeout(() => fx.burst(cx, at.bottom - 40, 34, ["#6fbfa0", "#bfe0c0", "#fffaf0", "#2f9080"], { up: .9, v: 430, g: 900, life: .7, drag: .985, s: 5 }), 170); } }
      await pause(250); if (modal === m) reveal(after);
    };
    /* what comes before the flip for a mutant: a heartbeat, in the way that mutant moves. A lucky one spells it out. */
    const omen = async (rush) => {
      const hold = (ms) => Promise.race([wait(ms).then(() => 0), rush.then(() => 1)]), beats = f.lucky ? 4 : 3, W1 = TONEX[f.x]; m.classList.add("dark");
      for (let i = 0; i < beats; i++) { DF.sfx.beat(i); swell = .6 + i * .3; if (i) { water = [W1[1], W1[2], X.d]; glow.tone([X.c, X.d]); glow.goal = .2 + i * .1; } glow.ring(i % 2 ? X.l : X.c, 170 + i * 50, 7 + i * 2); inner.animate(OMEN[f.x].map((s, j, L) => ({ transform: s, offset: j / (L.length - 1), easing: ["storm", "glitch", "crystal"].includes(f.x) ? "steps(1)" : "ease-out" })), { duration: 330 }); if (await hold(430 - i * 50)) return 1; }
    }, spell = async (rush) => {
      const hold = (ms) => Promise.race([wait(ms).then(() => 0), rush.then(() => 1)]), d = document.createElement("div"); d.className = "df-lucky"; d.innerHTML = [..."LUCKY"].map((c) => `<b>${c}</b>`).join(""); d.setAttribute("aria-hidden", "true"); m.appendChild(d); glow.goal = 0; flip.style.opacity = "0"; if (!(await hold(420))) for (const [i, e] of $$("b", d).entries()) { if (modal !== m) return; e.classList.add("in"); DF.sfx.letter(i); glow.goal = .25 + i * .15; glow.tone([GOLD[1], i % 2 ? X.c : GOLD[2]]); glow.ring(i % 2 ? X.c : GOLD[1], 260, 9); const b = e.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height / 2, 16, [GOLD[0], "#fffaf0", X.c], { v: 260, life: .5, g: 200, s: 5 }); if (await hold(150)) break; }
      $$("b", d).forEach((e) => e.classList.add("in")); await hold(380); flip.style.opacity = ""; d.classList.add("out"); setTimeout(() => d.remove(), 400);
    };
    const show = async () => {
      if (flipped) { if (hurry) hurry(); return; } flipped = true; const more = $(".df-all", m); if (more) more.style.visibility = "hidden"; $(".show", m).disabled = true; const got = call("reveal", { id: f.id }), rare = sp.r, rush = new Promise((r) => (hurry = r));
      const early = X && !calm && await omen(rush); if (modal !== m) return;
      if (rare >= 2 && !calm && !early && !f.lucky) { // the light climbs one rarity at a time and stops where this fish belongs
        DF.sfx.rumble(); if (rare === 4) m.classList.add("dark");
        for (let i = 1; i <= rare; i++) { water = TONE[i]; glow.tone(TONE[i]); glow.goal = .16 + i * .13; glow.ring(TONE[i][0], 210, 5 + i); DF.sfx.pop(i * 2 - 1); const a = 2 + i * 2; inner.animate([0, 1, 2, 3, 4, 5].map((k) => ({ transform: `translate(${k % 2 ? a : -a}px, ${k % 3 ? -2 : 2}px)`, easing: "steps(1)" })).concat({ transform: "none" }), { duration: 200 }); if (await Promise.race([wait(170 + i * 45).then(() => 0), rush.then(() => 1)])) break; }
        if (rare === 4) await Promise.race([wait(260), rush]);
      }
      if (f.lucky && !calm && !early) { await spell(rush); if (modal !== m) return; }
      const r = await got; if (modal !== m) return; if (!r) { flipped = false; $(".show", m).disabled = false; if (more) more.style.visibility = ""; return; }
      const g = S.cooler.find((z) => z.id === f.id), full = S.tank.length >= S.slots, bits = [], name = label(g);
      if (g.morph) bits.push(CAT.morphs[g.morph].name + (r.newMorph ? ", first one" : "")); else if (g.m[0] || g.m[1]) bits.push("Carries " + CAT.morphs[g.m[0] || g.m[1]].name); if (g.f[0] + g.f[1] === 2) bits.push("Long fins"); if (r.record) bits.push("Your biggest yet");
      $(".b", m).innerHTML = `<span class="df-tab ${f.lucky ? "lucky" : ""}" ${X && !f.lucky ? `style="background:${X.d}"` : ""}>${f.lucky ? "Lucky catch!" : X ? (f.gen ? "Hatched a mutant!" : "Mutant!") : f.gen ? "Hatched!" : "Catch!"}</span>${r.newMutant ? `<span class="df-stamp mut" style="background:${X.d}">New mutant!</span>` : ""}${r.new ? '<span class="df-stamp">New!</span>' : ""}<div class="df-card"><div class="df-art"></div><div class="df-name ${name.length > 27 ? "vlong" : name.length > 18 ? "long" : ""}">${esc(name)}</div><div class="df-meta">${X ? mtag(g.x) : ""}${rar(sp.r)}${X ? starRow(g.q) : stars(g.q)}<span class="cm">${cm(g.size)}</span></div>${bits.length ? `<div class="df-bits">${bits.map((b) => `<span class="df-note2">${b}</span>`).join("")}</div>` : ""}<div class="df-note">${esc(X ? MU(g.x).note : sp.note)}</div><div class="df-ans"><div><small>+${fmt(g.value)}</small><button class="df-btn pay sell">Sell</button></div><div><small>${full ? "lagoon full" : `${S.tank.length} of ${S.slots}`}</small><button class="df-btn go2 keep">${full ? "Save it" : "Keep"}</button></div></div></div><div class="df-flash"></div>`;
      $$(".df-stars img", m).forEach((e, i) => (e.style.animationDelay = .42 + i * .09 + "s")); const pic3 = tank3d($(".b .df-art", m), g); $(".sell", m).onclick = () => done("sell"); $(".keep", m).onclick = () => (full ? (DF.sfx.tap(), reveal(after)) : done("keep"));
      tick2 = pic3; inner.classList.add("back"); DF.sfx.flip(); glow.tone(f.lucky ? [X.c, GOLD[1]] : X ? [X.c, X.d] : TONE[rare]); glow.goal = calm ? .3 : f.lucky ? 1 : Math.max(X ? .6 : 0, [0, .22, .5, .72, 1][rare]); glow.arms = f.lucky ? 14 : rare === 4 ? 12 : X ? 7 : 9;
      if (!calm) lift.animate([{ transform: "none" }, { transform: `translateY(${-18 - rare * 7}px) scale(${1.03 + rare * .02})`, offset: .45, easing: "ease-in" }, { transform: "translateY(4px) scale(.985)", offset: .82 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.7,.4,1)" });
      setTimeout(() => { if (modal === m) party(m, flip, glow, rare, g); }, calm ? 0 : 230); setTimeout(() => { if (f.lucky) return DF.sfx.lucky(); if (X) DF.sfx.mutant(f.x); setTimeout(() => DF.sfx.reveal(rare), X ? 420 : 0); }, 190);
      $$(".df-stamp", m).forEach((st, i) => setTimeout(() => { st.classList.add("in"); if (calm || modal !== m) return; const b = st.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height / 2, 14, st.classList.contains("mut") ? [X.c, X.l, "#ffeed5"] : ["#d13b2e", "#ffeed5", "#f0a070"], { v: 200, life: .4, g: 0, r: 40, ry: .5, s: 4 }); DF.sfx.stamp(); }, calm ? 0 : 560 + i * 260));
    };
    $(".df-face.a", m).onclick = show; // the button sits on this face, so one listener covers both
    const all = $(".all", m);
    const held = q.filter((z) => z.x); // mutants and lucky ones are never flipped in a heap, that would waste them
    if (all && held.length) all.onclick = async () => { all.disabled = true; let n = 0; for (const z of q) if (!z.x) { const r = await call("reveal", { id: z.id }); if (r && r.new) n++; } if (modal !== m) return; DF.sfx.reveal(1); reveal(after); toast(`${held.length === 1 ? "One of them is moving. Flip it" : held.length + " of them are moving. Flip those"} yourself.${n ? ` ${n} new species.` : ""}`, 3600); };
    else if (all) all.onclick = () => call("reveal_all").then((r) => { if (!r) return; DF.sfx[r.new ? "entry" : "reveal"](1); cooler(); if (r.new) toast(r.new === 1 ? "1 new species for your journal" : `${r.new} new species for your journal`); });
    m.key = (e) => { const back = inner.classList.contains("back"); if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) back ? $(".keep", m).click() : show(); } else if (back && (e.key === "1" || e.key === "2")) { e.preventDefault(); $(e.key === "1" ? ".sell" : ".keep", m).click(); } };
  }
  const OMEN = {
    slime: ["none", "scale(1.05,.93) translateY(12px)", "scale(.96,1.05)", "none"], zombie: ["none", "rotate(-5deg) translateX(-8px)", "rotate(3deg)", "none"], cyclops: ["none", "scale(1.06)", "scale(1.06)", "none"], twohead: ["none", "rotate(4deg) translateX(10px)", "rotate(-4deg) translateX(-10px)", "none"], crystal: ["none", "translate(3px,-3px) rotate(1deg)", "translate(-3px,3px) rotate(-1deg)", "none"],
    storm: ["none", "translate(-9px,4px)", "translate(8px,-5px)", "translate(-6px,-4px)", "translate(9px,3px)", "none"], magma: ["none", "scale(1.05) translateY(-6px)", "none", "scale(1.03)", "none"], glitch: ["none", "translateX(22px) scaleX(1.08)", "translateX(-26px)", "scaleY(.86)", "translateX(12px)", "none"], void: ["none", "scale(.9) rotate(-2deg)", "scale(.94) rotate(2deg)", "none"],
  };
  function party(m, flip, glow, r, g) { // what the rarity is worth, in pixels
    if (calm) return; const at = flip.getBoundingClientRect(), x = at.left + at.width / 2, y = at.top + at.height * .42, [a, b] = TONE[r]; $(".b .df-flash", m).animate([{ opacity: [.0, .3, .6, .8, 1][r] }, { opacity: 0 }], { duration: 150 + r * 36, easing: "steps(5)" });
    const edge = { r: 190, ry: 1.3 }, X = g.x && DF.MUT[g.x];
    if (g.lucky) { // the best moment in the game
      const gold = [...GOLD, "#fffaf0", X.c, X.l]; $(".b .df-flash", m).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "steps(6)" }); for (let i = 0; i < 6; i++) setTimeout(() => modal === m && glow.ring(gold[i], 240 + i * 14, 13 - i), i * 120); fx.burst(x, y, 150, gold, { ...edge, v: 560, life: 1.4, g: 260, s: 8 }); setTimeout(() => modal === m && fx.burst(x, y, 90, gold, { ...edge, v: 330, life: 1.5, g: 120, s: 6 }), 260);
      for (let i = 0; i < 9; i++) setTimeout(() => modal === m && fx.burst(innerWidth * ((i * .382 + .12) % 1), -10, 34, gold, { up: 3.1, v: 120, g: 210, drag: .985, life: 3.6, s: 6, flat: true, spread: .7 }), 260 + i * 210); flip.animate([[0, 0], [-12, 6], [12, -6], [-9, -6], [8, 6], [-4, 2], [0, 0]].map(([i, j]) => ({ translate: `${i}px ${j}px`, easing: "steps(1)" })), { duration: 380, delay: 180 }); return;
    }
    if (X) { glow.ring(X.c, 230, 12); setTimeout(() => glow.ring(X.l, 270, 7), 120); setTimeout(() => glow.ring(X.d, 210, 10), 260); fx.burst(x, y, 60 + r * 14, [X.c, X.d, X.l, "#ffeed5"], { ...edge, v: 300 + r * 40, life: .9 + r * .12, g: g.x === "magma" ? -120 : g.x === "slime" ? 620 : 260, s: 6 }); if (r < 3) return; }
    if (r === 0) return fx.burst(x, y, 16, ["#6fbfa0", "#ffeed5", "#bfe0c0"], { ...edge, v: 130, life: .5, g: 260, s: 4 }); glow.ring(a, 230, 6 + r * 2);
    fx.burst(x, y, [0, 26, 44, 70, 110][r], [a, b, "#ffeed5"], { ...edge, v: 220 + r * 70, life: .6 + r * .16, g: 320, s: 4 + r * .7 }); if (r >= 3) { setTimeout(() => glow.ring("#ffeed5", 260, 6), 130); setTimeout(() => glow.ring(b, 200, 10), 280); }
    if (r === 4) { const rain = ["#f4b52e", "#ffeed5", "#d13b2e", "#2f9080", "#f7e39a"]; for (let i = 0; i < 3; i++) setTimeout(() => modal === m && fx.burst(innerWidth * (.2 + i * .3), -10, 46, rain, { up: 3.1, v: 130, g: 240, drag: .985, life: 3, s: 5, flat: true, spread: .9 }), 250 + i * 160); flip.animate([[0, 0], [-8, 4], [8, -4], [-6, -4], [4, 4], [0, 0]].map(([i, j]) => ({ translate: `${i}px ${j}px`, easing: "steps(1)" })), { duration: 260, delay: 220 }); }
    else if (g.morph || g.q >= 4) setTimeout(() => modal === m && fx.burst(x, y - 60, 40, SHINE, { ...edge, v: 180, life: 1, g: 60, s: 4 }), 420);
  }

  // ---- cooler
  function cooler() {
    if (S.cooler.some((f) => !f.seen)) return reveal(); const L = [...S.cooler].sort((a, b) => b.value - a.value), room = S.slots - S.tank.length, sel = new Set(L.slice(room > 0 ? room : 0).map((f) => f.id));
    if (!L.length) { sheet("Cooler", "cooler", `<p style="margin:0">Empty. The ${who()} fishes while you study, and everything it lands ends up here.</p>`); return; }
    const m = sheet("Cooler", "cooler", `<p>Pick fish to sell, or to move to the lagoon. ${S.tank.length} of ${S.slots} spots are taken.</p><div class="df-grid">${L.map((f) => tile(f, { on: sel.has(f.id), sub: coins(f.value) + starRow(f.q) })).join("")}</div><div class="df-acts"><button class="df-btn pay sell"></button><button class="df-btn go2 keep"></button></div>`); thumbs(m, L);
    const upd = () => { const pick = L.filter((f) => sel.has(f.id)), n = pick.length; $(".sell", m).innerHTML = n ? `Sell ${n} for ${coins(pick.reduce((a, f) => a + f.value, 0))}` : "Sell"; $(".keep", m).textContent = n > room ? (room > 0 ? `Room for ${room} more` : "The lagoon is full") : n ? `Move ${n} to the lagoon` : "Move to the lagoon"; $(".sell", m).disabled = !n; $(".keep", m).disabled = !n || n > room; }; upd();
    $$(".df-tile", m).forEach((el) => (el.onclick = () => { const id = +el.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id); el.classList.toggle("on"); DF.sfx.tap(); upd(); }));
    $(".sell", m).onclick = (e) => { fx.coins(e.currentTarget, $(".df-purse", m), 12); call("sell", { ids: [...sel] }).then((r) => { if (r) { DF.sfx.sell(r.coins); S.cooler.length ? cooler() : later(() => setTimeout(closeModal, calm ? 0 : 500)); toast(`Sold for ${fmt(r.coins)} coins`); } else fx.stop(); }); };
    $(".keep", m).onclick = async () => { for (const id of sel) await call("keep", { id }); DF.sfx.splash(); S.cooler.length ? cooler() : closeModal(); };
  }

  // ---- one fish up close
  function fishCard(f) {
    const sp = SP[f.sp], from = f.gen ? "Your nest, generation " + f.gen : sp.loc === "hybrid" ? "Your nest" : sp.loc === "tide" ? "High tide" : CAT.locs.find((l) => l.id === sp.loc).name;
    const m = sheet(esc(f.name || label(f)), "", `<div class="df-detail"><div class="df-art"></div><div><div class="df-meta">${f.lucky ? '<span class="df-rar gold">Lucky catch</span>' : ""}${f.x ? mtag(f.x) : ""}${rar(sp.r)}${stars(f.q)}</div><div class="df-dl"><span>Species</span><div>${sp.name}</div><span>Length</span><div>${cm(f.size)}</div><span>Color</span><div>${genesText(f)}</div><span>Fins</span><div>${finText(f)}</div><span>From</span><div>${from}</div></div>${f.x ? `<p style="margin:0 0 6px;color:${DF.MUT[f.x].d}">${esc(MU(f.x).note)}</p>` : ""}<p style="margin:0">${esc(sp.note)}</p></div></div><div class="df-acts"><button class="df-btn go2 nm">${f.name ? "Rename" : "Name it"}</button>${sp.r < 4 ? '<button class="df-btn br">Find a mate</button>' : ""}<button class="df-btn pay sl">Sell for ${coins(f.value)}</button></div>`);
    m.tick = tank3d($(".df-art", m), f); $(".nm", m).onclick = () => { const p = { id: f.id, name: f.name }; if (!window.DF_DEV) return void call("rename", p); p.name = prompt("Name", f.name) || ""; call("rename", p).then(() => { const g = S.tank.find((z) => z.id === f.id); if (g) fishCard(g); }); }; const br = $(".br", m); if (br) br.onclick = () => { DF.sfx.tap(); nest(f.id); };
    let sure = false; $(".sl", m).onclick = (e) => { if (!sure && (f.value > 150 || f.name)) { sure = true; DF.sfx.tap(); e.currentTarget.textContent = "Really sell?"; return; } fx.coins(e.currentTarget, $(".df-purse", m), 10); call("sell", { ids: [f.id] }).then((r) => { if (r) { DF.sfx.sell(r.coins); setTimeout(() => modal === m && closeModal(), calm ? 0 : 650); } else fx.stop(); }); };
  }

  // ---- shop
  /* The shop is a place of its own, see shop.js. The page about rods opens over it */
  const shop = (tab) => mart && mart.open(tab);
  function rods() { rodArt(sheet("Rods", "rod", rodPage())); }

  // ---- the rod: the star of the shop. What you hold, what comes next, and what that does to the next hundred fish
  const TWICE = 5, rodPics = {}, rodName = (n) => CAT.upgrades.rod.tiers[n], RW2 = 44, RH2 = 78; // each reel level adds this many percent
  const ODDS = [["Uncommon", 1, "r1"], ["Rare", 2, "r2"], ["Epic", 3, "r3"], ["Mutant", "x", "mu"]], oddOf = (o, k) => (k === "x" ? o.x : o.r[k]), pct = (v) => +v.toFixed(1) + "%";
  function rodPage() {
    const lv = S.up.rod, cost = rodCost(), o = S.odds, a = o.now, b = o.next, more = (x, y) => (b ? `<span>${x}</span>${pic("right", 2, "#b57a34")}<b>${y}</b>` : `<b>${x}</b>`), short = b && S.coins < cost;
    return `<div class="df-rods"><div class="pic"><span class="l">${b ? `<small>In your hands</small>${rodName(lv)}` : ""}</span><span class="r"><small>${b ? "Next" : "In your hands"}</small>${rodName(b ? lv + 1 : lv)}</span></div>
      <div class="say"><div class="t"><h3>${rodName(b ? lv + 1 : lv)}</h3><p>${DF.RODNOTE[b ? lv + 1 : lv]}</p></div>${b ? `<div class="due">${short ? `<small>You have ${fmt(S.coins)} coins</small><span class="df-meter"><i style="width:${S.coins / cost * 100}%"></i></span>` : ""}<button class="df-btn pay buy rod" ${short ? "disabled" : ""}>Buy for ${coins(cost)}</button></div>` : '<span class="df-note2 on">As good as it gets</span>'}</div>
      <div class="odds"><div class="cap">Out of 100 fish you land</div>${ODDS.map(([n, k, c]) => `<div class="o" data-k="${k}"><span class="df-rar ${c}">${n}</span><canvas></canvas><span class="n">${more(pct(oddOf(a, k)), b && pct(oddOf(b, k)))}</span></div>`).join("")}<div class="o" data-k="sooner"><span class="df-rar so">Bites sooner</span><canvas></canvas><span class="n">${more(a.sooner + "%", b && b.sooner + "%")}</span></div></div>
      <div class="rack">${CAT.upgrades.rod.tiers.map((n, i) => `<div class="slot ${i === lv ? "on" : i < lv ? "had" : i === lv + 1 ? "next" : "unk"}" data-n="${i}" title="${n}"><span class="v"></span><span class="nm">${n.replace(/ Rod$|^The /, "")}</span><small>${i === lv ? "In hand" : i < lv ? "Yours" : coins(CAT.upgrades.rod.costs[i - 1])}</small></div>`).join("")}</div></div>`;
  }
  function rodArt(m) {
    const lv = S.up.rod, b = S.odds.next, host = $(".df-rods .pic", m), hero = rodHero(host, b ? [lv, lv + 1] : [lv]), bars = $$(".odds .o", m).map((e) => oddsBar($("canvas", e), e.dataset.k)); m.tick = (t) => { hero(t); for (const f of bars) f(t); }; m.tick(last / 1000);
    const L = $$(".slot", m); (function next(i) { while (modal === m && L[i]) { const e = L[i], n = +e.dataset.n, dark = n > lv + 1 ? 1 : 0, key = n + "|" + dark, had = rodPics[key]; if (!had && w && !dead) try { rodPics[key] = DF.rodSprite(n, RW2, RH2, dark); } catch (x) { } if (rodPics[key]) { const o = document.createElement("canvas"); o.width = RW2; o.height = RH2; o.style.cssText = `width:${RW2 * 2}px;height:${RH2 * 2}px`; o.getContext("2d").drawImage(rodPics[key], 0, 0); $(".v", e).append(o); } else $(".v", e).innerHTML = pic("rod", 4, dark ? "#1b5a58" : ""); i++; if (!had) return void requestAnimationFrame(() => next(i)); } })(0);
    const go = $(".buy.rod", m); if (go) go.onclick = () => { if (go.disabled) return; go.disabled = true; const was = S.odds.now; fx.coins($(".df-purse", m), go, 14); call("upgrade", { id: "rod" }).then((r) => { if (!r) return rods(); DF.sfx.coin(); setTimeout(() => modal === m && rodParty(S.up.rod, was, S.odds.now), calm ? 0 : 420); }); };
  }
  /* The picture: the old rod in front of still water, the new one in front of turning rays. */
  function rodHero(host, list) {
    const K = 2, cw = Math.round(host.clientWidth / K), ch = Math.round(host.clientHeight / K), bg = document.createElement("canvas"), x = bg.getContext("2d"), im = x.createImageData(cw, ch), out = new Uint32Array(im.data.buffer), two = list.length > 1, [A, B] = [list[0], list[list.length - 1]].map((n) => DF.RODTONE[n].map(bits)), cut = bits("#ffeed5"); bg.width = cw; bg.height = ch; host.prepend(bg);
    const vh = Math.max(3.15, (two ? 7.5 : 4) * ch / cw), qx = vh / ch * cw / 4; let live = null; if (w && !dead) try { live = DF.rodLive(list, cw, ch, vh); bg.after(live.cv); } catch (e) { live = null; } if (!live) host.insertAdjacentHTML("beforeend", `<span class="mid">${list.map(() => pic("rod", 7)).join("")}</span>`);
    return (t) => {
      const T0 = calm ? 0 : t, mx = cw * (two ? .75 : .5), my = ch * .5; for (let j = 0, k = 0; j < ch; j++) { const e = two ? cw * .5 + (ch * .5 - j) * .42 : -9; for (let i = 0; i < cw; i++, k++) { const d = i - e; if (d < 0) { const y = j + Math.round(Math.sin(i * .07 + T0 * .8) * 1.4) + (BAYER[(j & 3) * 4 + (i & 3)] - .5) * 6; out[k] = y < ch * .34 ? A[0] : y < ch * .76 ? A[1] : A[2]; } else if (d < 3) out[k] = cut; else { const a = i - mx, b = (j - my) * 1.1, r = Math.hypot(a, b) / ch; out[k] = Math.sin((Math.atan2(b, a) + T0 * .22) * 9) > 0 ? (r < .42 ? B[0] : B[1]) : (r < .42 ? B[1] : B[2]); } } } x.putImageData(im, 0, 0);
      if (live) live.draw((p, i, g) => { p.position.set(two ? (i ? qx * .94 : -qx * .94) : 0, .06 + Math.sin(T0 * 1.3 + i * 2) * .035 - .02, 0); g.rotation.y = Math.sin(T0 * .75 + i) * .32; }, calm ? 20.3 : t, { big: 2, lamp: .9 });
    };
  }
  /* One row of the odds, drawn as fish: the ones you land now, and the extra ones the next rod brings, which hop. */
  const FISHC = { 1: ["#7c942e", "#5c7020"], 2: ["#4f84c4", "#2f5f9a"], 3: ["#9a62b4", "#7a4690"], x: ["#e0508c", "#a81c5c"] };
  function oddsBar(c, k) {
    const cw = c.width = Math.max(40, Math.floor(c.clientWidth / 2)), ch = c.height = 12, x = c.getContext("2d"), o = S.odds; c.style.height = "24px"; c.style.width = cw * 2 + "px";
    if (k === "sooner") { const a = o.now.sooner, b = o.next ? o.next.sooner : a, W1 = (v) => Math.round(cw * Math.min(1, v / 60)); return (t) => { x.clearRect(0, 0, cw, ch); x.fillStyle = "#dfb87c"; x.fillRect(0, 3, cw, 6); x.fillStyle = "#47705f"; x.fillRect(0, 3, W1(a), 6); if (b > a) { x.fillStyle = calm || t * 1.4 % 1 < .6 ? "#f4b52e" : "#ffd77a"; x.fillRect(W1(a), 3, W1(b) - W1(a), 6); } }; }
    const a = oddOf(o.now, k), b = o.next ? oddOf(o.next, k) : a, R = ART.school.split("|"), n = Math.ceil(b - .05), rows = n * 8 > cw ? 2 : 1, step = Math.min(9, (cw - 7) / Math.max(1, Math.ceil(n / rows) - 1)), [col, dk] = FISHC[k];
    return (t) => { x.clearRect(0, 0, cw, ch); for (let i = 0; i < n; i++) { const X = Math.round((i / rows | 0) * step), Y = rows > 1 ? 1 + i % 2 * 6 : 4, hop = i + 1 > a && !calm ? Math.max(0, Math.sin(t * 5 - i * .9)) * (rows > 1 ? 2 : 3) | 0 : 0; R.forEach((r, j) => [...r].forEach((q, u) => { if (q === ".") return; const v = i + (u + .5) / 7; x.fillStyle = v < a ? (q === "k" ? "#fffaf0" : q === "d" ? dk : col) : v < b ? (q === "k" ? "#5a2a14" : q === "d" ? "#d98a12" : "#f9bf3c") : "#e3c08c"; x.fillRect(X + u, Y + j - hop, 1, 1); })); } };
  }
  /* Buying one: a dark shape in the light, the colors break out, then what it does for you. The dock comes after. */
  function rodParty(n, was, now) {
    const T3 = DF.RODTONE[n], top = n === CAT.upgrades.rod.tiers.length - 1, gains = ODDS.slice(1).map(([name, k, c]) => [name, c, oddOf(was, k), oddOf(now, k)]).concat([["Bites sooner", "so", was.sooner, now.sooner]]);
    const m = openModal(`<div class="df-purse">${pic("coin")}<b>${fmt(S.coins)}</b></div><div class="df-new" role="dialog" aria-modal="true" aria-label="${rodName(n)}"><div class="pic"></div><span class="df-tab lucky">${top ? "The last one" : "New rod"}</span><h2>${rodName(n)}</h2><p>${DF.RODNOTE[n]}</p><div class="got">${gains.map(([name, c, a, b]) => `<div><span class="df-rar ${c}">${name}</span><span>${pct(a)}</span>${pic("right", 2, "#d2a060")}<b>${pct(b)}</b></div>`).join("")}</div><button class="df-btn go2 dock">Take it to the dock</button></div>`, "catch dark rod");
    const box = $(".df-new", m), host = $(".pic", m), K = 2, cw = Math.round(host.clientWidth / K), ch = Math.round(host.clientHeight / K), R0 = host.getBoundingClientRect(), glow = halo(m, (R0.top + R0.height / 2) / innerHeight), t0 = performance.now() / 1000, OUT = calm ? 0 : .95, mid = () => { const b = host.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }; let live = null, open = false;
    if (w && !dead) try { live = DF.rodLive([n], cw, ch, 3.05, 1); host.appendChild(live.cv); } catch (e) { live = null; } if (!live) host.innerHTML = pic("rod", 14);
    glow.tone([T3[0], T3[1]]); glow.goal = calm ? .4 : .22; glow.arms = top ? 14 : 9; if (!calm) { DF.sfx.rumble(); DF.sfx.beat(1); setTimeout(() => modal === m && !open && DF.sfx.beat(3), 480); }
    const burstOut = () => {
      open = true; box.classList.add("in"); glow.goal = calm ? .4 : top ? 1 : .62 + n * .04; const [x, y] = mid(), cols = [T3[0], "#ffeed5", "#ffe08a", "#f4b52e"]; for (let i = 0; i < 2 + (n >> 1); i++) setTimeout(() => modal === m && glow.ring(i % 2 ? "#ffeed5" : T3[0], 240 + i * 20, 11 - i), i * 110);
      fx.burst(x, y, 60 + n * 14, cols, { r: 120, ry: .5, v: 380 + n * 24, life: 1 + n * .05, g: 300, s: 5 + n * .3 }); DF.sfx.rod(n); if (top) { for (let i = 0; i < 9; i++) setTimeout(() => modal === m && fx.burst(innerWidth * ((i * .382 + .12) % 1), -10, 34, [...GOLD, "#fffaf0", "#d13b2e"], { up: 3.1, v: 120, g: 210, drag: .985, life: 3.6, s: 6, flat: true, spread: .7 }), 200 + i * 210); }
      $$(".got > div", m).forEach((e, i) => setTimeout(() => { e.classList.add("in"); if (modal === m && !calm) DF.sfx.pop(i * 2 + 1); }, calm ? 0 : 560 + i * 150)); setTimeout(() => $(".dock", m).classList.add("in"), calm ? 0 : 1150);
    };
    const tick3 = (t) => { const a = t - t0, u = a - OUT; if (!open && u >= 0) burstOut(); if (!live) return; const k = calm ? 1 : clamp(u / .8, 0, 1), e = 1 - Math.pow(1 - k, 3), shake = u < 0 && !calm ? Math.sin(a * 55) * .03 * clamp(a / OUT, 0, 1) : 0, s = u < 0 ? .72 + a * .1 : (.82 + .18 * e) * (1 + Math.sin(k * Math.PI) * .16); live.draw((p, i, g) => { p.position.set(shake, Math.sin(t * 1.4) * .04 * e, 0); p.scale.setScalar(s); g.rotation.y = u < 0 ? -.5 : (1 - e) * -12.6 + Math.sin((t - t0) * .8) * .4 * e; }, calm ? 20.3 : t, { shade: u < 0 && !calm ? 1 : 0, big: 2, lamp: 1 }); };
    m.tick = (t, dt) => { glow.tick(t, dt); tick3(t); }; tick3(t0); const out = () => { DF.sfx.tap(); closeModal(); }; $(".dock", m).onclick = out; m.key = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (e.repeat) return; if (open) out(); } };
  }

  // ---- journal
  const SHORT = { pond: "Pond", river: "River", reef: "Reef", sea: "Sea", trench: "Trench", sky: "Sky", tide: "High tide", hybrid: "Hybrids" };
  /* told until a kind has been found once */
  const HINT = { slime: "Something green is dripping on the nest.", zombie: "It should have gone to bed. It did not.", cyclops: "You feel watched, but only by half.", twohead: "Two opinions, one tail.", crystal: "A glint in the deep, sharp at the edges.", storm: "The water tingles before it bites.", magma: "Look for bubbles where nothing breathes.", glitch: "In no water at all. Only a lucky card brings it up.", void: "In no water at all. Only a lucky card brings it up." };
  const kinds = () => CAT.mutants.map((k) => ({ ...k, on: CAT.fish.filter((f) => S.dex[f.id] && (S.dex[f.id].x || []).includes(k.id)) }));
  function journal(tab, first) {
    if (tab === "mutants") return mutants(); tab = tab || S.loc; const tabs = [...CAT.locs, { id: "tide", name: "High tide" }, { id: "hybrid", name: "Hybrids" }], list = CAT.fish.filter((f) => f.loc === tab), open = tab === "hybrid" || tab === "tide" || S.locs.includes(tab), got = CAT.fish.filter((f) => S.dex[f.id]).length, met = list.filter((f) => S.dex[f.id]).length;
    // four legends on a shelf of their own, everyone else in full rows: common, uncommon, then rare and epic
    const kings = list.filter((f) => f.r === 4), rest = list.filter((f) => f.r < 4), rows = tab === "hybrid" ? [rest.slice(0, 3), rest.slice(3)] : tab === "tide" ? [rest] : [0, 1, 2].map((i) => rest.filter((f) => Math.min(2, f.r) === i));
    const card = (f, span) => { const d = S.dex[f.id]; return `<button class="df-tile r${f.r} ${d ? "" : "unk"}" ${f.r < 4 ? `style="grid-column:span ${span}" ` : ""}data-id="${f.id}"><canvas></canvas><span class="nm">${d ? f.name : "Not met"}</span><i class="pip"></i></button>`; };
    const m = sheet("Journal", "journal", `<div class="df-tabs">${tabs.map((l) => `<button data-t="${l.id}" class="${l.id === tab ? "on" : ""}">${SHORT[l.id] || l.name}</button>`).join("")}<button data-t="mutants" class="mt">Mutants</button></div><div class="df-line"><h3>${tabs.find((l) => l.id === tab).name}</h3><span class="df-note2">${met} of ${list.length}</span><span class="df-meter" style="flex:1"><i style="width:${Math.max(got ? 1.5 : 0, got / CAT.fish.length * 100)}%"></i></span><span>${got} of ${CAT.fish.length} met in all</span></div><div class="df-page"></div>${kings.length ? `<div class="df-grid df-kings ${kings.length < 2 ? "one" : ""}">${kings.map(card).join("")}</div>` : ""}<div class="df-grid df-rows">${rows.map((r) => r.map((f) => card(f, 60 / r.length)).join("")).join("")}</div>`);
    $$("[data-t]", m).forEach((e) => (e.onclick = () => { DF.sfx.page(); journal(e.dataset.t); }));
    const pick = (e) => {
      const f = SP[e.dataset.id], d = S.dex[f.id], pg = $(".df-page", m); $$(".df-tile", m).forEach((x) => x.classList.toggle("on", x === e)); m.tick = null;
      pg.innerHTML = d ? `<div class="df-art"></div><div class="t"><h3>${f.name}</h3><div class="df-meta">${rar(f.r)}</div><p>${esc(f.note)}</p></div><div class="df-dl"><span>Met</span><div>${fmt(d.n)}</div><span>Biggest</span><div>${cm(d.best)}</div><span>Best</span><div>${CAT.quality[d.q]}</div>${d.m.length ? `<span>Colors</span><div>${d.m.map((x) => CAT.morphs[x].name).join(", ")}</div>` : ""}</div>` : `<div class="df-art"><canvas></canvas></div><div class="t"><h3>Not met yet</h3><div class="df-meta">${rar(f.r)}${open ? "" : `<span class="df-note2">You have not opened this water yet</span>`}</div><p>${esc(f.clue || "Two species that already like each other. Try the nest.")}</p></div>`;
      if (d) { const have = d.x || [], look = (x) => { m.tick = tank3d($(".df-art", pg), { id: f.id, x }, { k: 2 }); $$(".df-kinds button", pg).forEach((b) => b.classList.toggle("on", b.dataset.x === (x || ""))); }, next = CAT.mutants.find((k) => !have.includes(k.id));
        pg.insertAdjacentHTML("beforeend", `<div class="df-kinds"><span class="df-note2">${have.length} of ${CAT.mutants.length} mutants</span>${CAT.mutants.map((k) => (have.includes(k.id) ? `<button data-x="${k.id}" title="${k.name}" style="--mc:${DF.MUT[k.id].d}">${pic(k.id)}</button>` : `<i data-h="${k.id}">${pic(k.id, 2, "#d9b27c")}</i>`)).join("")}<small></small></div>`);
        const line = $(".df-kinds small", pg), tell = (x) => (line.textContent = x ? (have.includes(x) ? MU(x).name + ". " + MU(x).note : HINT[x]) : have.length ? "Pick one to look at it." : "None yet. About one catch in 25 is a mutant."); tell(); $$(".df-kinds [data-x], .df-kinds [data-h]", pg).forEach((b) => { const x = b.dataset.x || b.dataset.h; b.onmouseenter = () => tell(x); b.onmouseleave = () => tell(); if (b.dataset.x) b.onclick = () => { DF.sfx.tap(); look(b.classList.contains("on") ? null : x); }; }); look(null); } else { const c = $("canvas", pg); thumb(c, { id: f.id }, 210, 130, "#0c2c3c"); c.style.left = "50%"; c.style.top = "50%"; c.style.transform = "translate(-50%,-50%)"; }
    };
    $$(".df-tile", m).forEach((e) => { const f = SP[e.dataset.id]; const king = f.r === 4; thumb($("canvas", e), { id: f.id }, king ? 172 : 142, king ? 112 : 78, S.dex[f.id] ? null : king ? "#0c2c3c" : "#d2a060"); e.onclick = () => { DF.sfx.tap(); pick(e); }; }); pick((first && $(`.df-tile[data-id="${first}"]`, m)) || $(".df-tile:not(.unk)", m) || $(".df-rows .df-tile", m));
  }

  function mutants() { // the nine kinds, and how many species each was found on
    const L = kinds(), got = L.filter((k) => k.on.length).length, all = L.reduce((a, k) => a + k.on.length, 0), most = CAT.fish.length * L.length, tabs = [...CAT.locs, { id: "tide" }, { id: "hybrid" }];
    const m = sheet("Journal", "journal", `<div class="df-tabs">${tabs.map((l) => `<button data-t="${l.id}">${SHORT[l.id]}</button>`).join("")}<button data-t="mutants" class="mt on">Mutants</button></div><div class="df-line"><h3>Mutants</h3><span class="df-note2">${got} of ${L.length} kinds</span><span class="df-meter" style="flex:1"><i style="width:${Math.max(all ? 1.5 : 0, all / most * 100)}%"></i></span><span>${all} of ${most} found in all</span></div><div class="df-page"></div><div class="df-grid" style="grid-template-columns:repeat(5,1fr)">${L.map((k) => `<button class="df-tile kind ${k.on.length ? "" : "unk"}" data-id="${k.id}" style="--rc:${DF.MUT[k.id].c}"><canvas></canvas><span class="nm">${k.on.length ? k.name : "Not met"}</span><small>${k.on.length ? `${k.on.length} species` : k.w ? "" : "Lucky cards only"}</small><i class="pip"></i></button>`).join("")}</div>`);
    $$("[data-t]", m).forEach((e) => (e.onclick = () => { DF.sfx.page(); journal(e.dataset.t); }));
    const pick = (e) => {
      const k = L.find((q) => q.id === e.dataset.id), pg = $(".df-page", m), n = k.on.length; $$(".df-tile", m).forEach((x) => x.classList.toggle("on", x === e)); m.tick = null; let i = 0;
      pg.innerHTML = n ? `<div class="df-art"></div><div class="t"><h3>${k.name}</h3><div class="df-meta">${mtag(k.id)}</div><p>${esc(k.note)}</p></div><div class="df-dl"><span>Found on</span><div>${n} of ${CAT.fish.length} species</div><span>Worth</span><div>${k.mult} times as much</div><span>Seen here</span><div class="who"></div></div>` : `<div class="df-art dark">${pic(k.id, 9, "#0c2c3c")}</div><div class="t"><h3>Not met yet</h3><p>${HINT[k.id]}</p></div>`;
      if (n) { const look = () => { const f = k.on[i % n]; $(".who", pg).innerHTML = n > 1 ? `<button class="df-btn">${f.name}${pic("right", 2, "#5a2a14")}</button>` : f.name; const b = $(".who button", pg); if (b) b.onclick = () => { DF.sfx.tap(); i++; look(); }; m.tick = tank3d($(".df-art", pg), { id: f.id, x: k.id }, { k: 2 }); }; look(); }
    };
    $$(".df-tile", m).forEach((e) => { const k = L.find((q) => q.id === e.dataset.id), c = $("canvas", e); if (k.on.length) thumb(c, { id: k.on[0].id, x: k.id }, 140, 78); else { pic(k.id, 1, "#d2a060"); const s = pics[k.id + "#d2a060"].cv; c.width = s.width; c.height = s.height; c.style.cssText = `width:${s.width * 6}px;height:${s.height * 6}px;margin:${(78 - s.height * 6) / 2}px 0`; c.getContext("2d").drawImage(s, 0, 0); } e.onclick = () => { DF.sfx.tap(); pick(e); }; }); pick($(".df-tile:not(.unk)", m) || $(".df-tile", m));
  }

  // ---- nest
  let pair = [null, null];
  function nest(first) {
    if (first) pair = [first, null]; const by = (id) => S.tank.find((f) => f.id === id), able = (f) => SP[f.sp].r < 4; pair = pair.map((id) => (id && by(id) && able(by(id)) ? id : null)); const [a, b] = pair.map((id) => id && by(id)), full = S.eggs.length >= S.nests; let h = "";
    if (S.eggs.length) h += `<h3>${S.eggs.length > 1 ? "Eggs" : "Egg"}</h3>` + S.eggs.map((e) => { const r = Math.min(1, e.p / e.need), left = Math.max(1, Math.ceil((e.need - e.p) / 13)); return `<div class="df-row" data-egg="${e.id}"><span class="df-pic"><span class="${r >= 1 ? "wob" : ""}">${pic("egg")}</span></span><div class="t"><b>${SP[e.pa[0]].name} and ${SP[e.pa[1]].name}</b><span class="df-meter ${r >= 1 ? "full" : ""}" style="margin:4px 0 4px;max-width:420px"><i style="width:${r * 100}%"></i></span><small>${r >= 1 ? "It is moving." : `About ${left} more ${left === 1 ? "card" : "cards"} to keep it warm`}</small></div>${r >= 1 ? '<button class="df-btn go2 hatch">Hatch</button>' : ""}</div>`; }).join("");
    if (full) h += `<p style="margin:14px 0 0">The nest is full. Hatch an egg, or build a bigger nest in the shop.</p>`; else {
      const slot = (f) => (f ? tile(f, { on: true, sub: genesText(f) }) : `<div class="df-tile unk empty">Pick a fish below</div>`); const cost = a && b ? Math.max(20, Math.round(.4 * (a.value + b.value))) : 0; h += `<h3>${S.eggs.length ? "Another pair" : "Pick a pair"}</h3><div class="df-mate"><div class="df-pair">${slot(a)}${pic("heart", 4, a && b ? "" : "#efca92")}${slot(b)}</div>${cost ? `<button class="df-btn pay lay" ${S.coins < cost ? "disabled" : ""}>Lay an egg for ${coins(cost)}</button>` : ""}</div>`;
      if (a && b) { h += `<div class="df-odds">${punnett("Color", "m", a, b, (x) => (x ? CAT.morphs[x].name : "Plain"), (x, y) => (x && x === y ? CAT.morphs[x].name : x || y ? "Carrier" : "Plain"), (x, y) => x && x === y, (x, y) => ({ morph: x && x === y ? x : null }))}${punnett("Fins", "f", a, b, (x) => (x ? "Long" : "Short"), (x, y) => ["Short", "Medium", "Long"][x + y], (x, y) => x + y === 2, (x, y) => ({ f: [x, y] }))}</div><p>A color only shows when both parents pass it on. ${a.sp !== b.sp ? "Different species usually take after one parent. Some pairs make something new." : ""}</p>${heirs(a, b)}`; }
      const L = S.tank.filter(able); h += `<h3>In the lagoon</h3>${L.length > 1 ? "" : "<p>You need at least two fish in the lagoon. Legends do not count.</p>"}<div class="df-grid pick">${L.map((f) => tile(f, { on: pair.includes(f.id), sub: genesText(f) })).join("")}</div>`; }
    const m = sheet("Nest", "nest", h); thumbs(m, S.tank); $$(".df-heirs canvas", m).forEach((c) => { const [sp, x] = c.dataset.h.split("|"); thumb(c, { sp, x: x || null }, 100, 60, null, { sp, x: x || xsOf(sp, m) }); }); $$(".df-pun canvas", m).forEach((c) => { const [side, sp, x] = c.dataset.g.split("|"); thumb(c, side === "m" ? { sp, morph: x || null } : { sp, f: [+x, 0] }, 100, 56, null, { sp, f: [1, 1] }); });
    $$(".pick .df-tile", m).forEach((e) => (e.onclick = () => { const id = +e.dataset.id, i = pair.indexOf(id); DF.sfx.tap(); if (i >= 0) pair[i] = null; else if (!pair[0]) pair[0] = id; else pair[1] = id; nest(); })); $$(".df-pair .df-tile[data-id]", m).forEach((e) => (e.onclick = () => { DF.sfx.tap(); pair[pair.indexOf(+e.dataset.id)] = null; nest(); }));
    const go = $(".lay", m); if (go) go.onclick = () => call("breed", { a: a.id, b: b.id }).then((r) => { if (r) { DF.sfx.lay(); pair = [null, null]; nest(); $(".df-body", modal).scrollTop = 0; toast("An egg! Studying keeps it warm."); } }); $$(".hatch", m).forEach((e) => (e.onclick = () => call("hatch", { id: +e.closest("[data-egg]").dataset.egg }).then((r) => { if (r) { DF.sfx.hatch(); reveal(); } })));
  }
  /* a mutant parent passes it on now and then: the odds as a bar, with the fish they lead to */
  const HEIR = 35, xsOf = (sp, m) => { const c = $(".df-heirs .on canvas", m); return c ? c.dataset.h.split("|")[1] : null; };
  function heirs(a, b) {
    const xs = [a, b].filter((f) => f.x); if (!xs.length) return ""; const same = xs.length < 2 || a.x === b.x, one = same ? HEIR : HEIR / 2, list = same ? [xs[0]] : xs, names = [...new Set(xs.map((f) => MU(f.x).name))].join(" or ");
    return `<div class="df-heirs ${same ? "" : "two"}"><b>Mutant</b><div class="bar">${list.map((f) => `<div class="on" style="flex:${one};--mc:${DF.MUT[f.x].d}"><canvas data-h="${f.sp}|${f.x}"></canvas><span>${MU(f.x).name}<br>${one}%</span></div>`).join("")}<div style="flex:${100 - HEIR}"><canvas data-h="${a.sp}|"></canvas><span>Not a mutant<br>${100 - HEIR}%</span></div></div><p>${xs.length > 1 ? "Both parents are mutants" : `The ${esc(xs[0].name || SP[xs[0].sp].name)} is a mutant`}. There is a ${HEIR}% chance that this egg comes out ${names}.</p></div>`;
  }
  function punnett(title, side, a, b, al, out, show, look) { // each square shows the fish it would make
    const A = a[side], B = b[side]; return `<div><b>${title}</b><div class="df-pun"><div class="h"></div>${B.map((y) => `<div class="h">${al(y)}</div>`).join("")}${A.map((x) => `<div class="h">${al(x)}</div>${B.map((y) => { const g = look(x, y); return `<div class="c ${show(x, y) ? "show" : ""}"><canvas data-g="${side}|${a.sp}|${side === "m" ? g.morph || "" : x + y}"></canvas>${out(x, y)}</div>`; }).join("")}`).join("")}</div></div>`;
  }

  // ---- waters. Each picture is a real frame of that place, taken once with the lagoon's own camera
  const snaps = {}, SW = 136, SH = 64, RW = 176, RH = 128;
  function snap(id) {
    if (snaps[id] || !w || dead) return snaps[id]; const hide = [w.swimG, w.fx, w.dockG, w.nestG, w.chestG, w.bob, w.scene.children.find((q) => q.isLine)].filter(Boolean), was = hide.map((g) => g.visible), v = document.createElement("canvas"), W0 = cv.width, H0 = cv.height; v.width = SW; v.height = SH;
    try { hide.forEach((g) => (g.visible = false)); w.setDecor([]); w.setLoc(id); w.resize(RW, RH); w.setTime(id === "trench" ? 22 : 14); w.draw(9); v.getContext("2d").drawImage(cv, RW - SW, Math.max(0, Math.round(RH * WL / H) - SH + 9), SW, SH, 0, 0, SW, SH); snaps[id] = v; } catch (e) { return null; }
    hide.forEach((g, i) => (g.visible = was[i])); clockAt = 0; w.setLoc(view || S.loc); w.resize(W0, H0); try { drawWorld(last / 1000, 0); } catch (e) { } return v;
  }
  function map() {
    const m = sheet("Waters", "map", `<div class="df-map">${CAT.locs.map((l, i) => { const own = S.locs.includes(l.id), next = i === S.locs.length, met = CAT.fish.filter((f) => f.loc === l.id && S.dex[f.id]).length, here = S.loc === l.id; return `<div class="df-place ${here ? "on" : own ? "" : "locked"}" data-id="${l.id}"><div class="v"></div><div class="d"><b>${l.name}</b><small>${own ? `${met} of ${CAT.fish.filter((f) => f.loc === l.id).length} species met` : l.note}</small>${here ? `<div class="now">${pic("pin")}You are here</div>` : own ? '<button class="df-btn go2">Fish here</button>' : `<button class="df-btn pay" ${next && S.coins >= l.cost ? "" : "disabled"}>${next ? `Open for ${coins(l.cost)}` : "Further out"}</button>`}</div></div>`; }).join("")}</div>`);
    const L = $$(".df-place", m); (function next(i) { if (modal !== m || !L[i]) return; const s = snap(L[i].dataset.id); if (s) { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = SW; c.height = SH; c.style.cssText = `width:${SW * 2}px;height:${SH * 2}px;margin-left:${-SW}px`; x.drawImage(s, 0, 0); const locked = L[i].classList.contains("locked"); if (locked) { const im = x.getImageData(0, 0, SW, SH), d = im.data, T3 = [[12, 44, 60], [15, 74, 72], [27, 90, 88], [58, 128, 118]]; for (let k = 0; k < d.length; k += 4) { const v = (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255, c3 = T3[Math.min(3, v * 3.99 | 0)]; d[k] = c3[0]; d[k + 1] = c3[1]; d[k + 2] = c3[2]; } x.putImageData(im, 0, 0); } $(".v", L[i]).prepend(c); if (locked) $(".v", L[i]).insertAdjacentHTML("beforeend", pic("lock", 4)); } snaps[(L[i + 1] || L[i]).dataset.id] ? next(i + 1) : requestAnimationFrame(() => next(i + 1)); })(0);
    L.forEach((e) => { const go = $("button", e); if (go) go.onclick = () => { const id = e.dataset.id, was = S.locs.includes(id); curtain = true; call("travel", { id }).catch(() => null).then((r) => { if (!r) { curtain = false; return; } was ? DF.sfx.row() : DF.sfx.water(id); closeModal(); const l = CAT.locs.find((q) => q.id === S.loc); wipe(() => { curtain = false; view = S.loc; clockAt = 0; for (const q of [...crumbs]) kill(q.m); crumbs = []; $$(".df-where").forEach((q) => q.remove()); const d = say("df-where", l.name, was ? "Now fishing at" : "New water"); d.setAttribute("role", "status"); stage.appendChild(d); setTimeout(() => d.remove(), 2700); }); }); }; });
  }

  // ---- crew: who sits on the dock. Anyone you have not met yet is a dark figure in front of the moon
  const faces = {}, CW = 92, CH = 63;
  function crew(look, fresh) {
    met = true; const L = CAT.chars.map((c, i) => ({ ...c, ...S.chars[i], ready: !S.chars[i].have && c.stat && S.chars[i].now >= c.n })); look = look || (L.find((c) => c.ready) || L.find((c) => c.id === S.char)).id; const c = L.find((x) => x.id === look), mine = c.id === S.char, noun = c.name.toLowerCase();
    const meter = (now, n) => `<span class="df-meter ${now >= n ? "full" : ""}"><i style="width:${Math.min(1, now / n) * 100}%"></i></span>`, state = (x) => (x.id === S.char ? "On the dock" : x.have ? "On the crew" : x.ready ? "Ready to join" : x.cost ? coins(x.cost) : `${meter(x.now, x.n)}`);
    const side = mine ? `<span class="df-note2 on">On the dock</span>` : c.have ? `<button class="df-btn go2 go">Let it fish</button>` : c.ready ? `<small>${c.how}. Done.</small>${meter(1, 1)}<button class="df-btn go2 go">Welcome the ${noun}</button>` : c.cost ? `<small>${S.coins < c.cost ? `You have ${fmt(S.coins)} of ${fmt(c.cost)} coins` : "Pay once, and it stays for good."}</small>${S.coins < c.cost ? meter(S.coins, c.cost) : ""}<button class="df-btn pay go" ${S.coins < c.cost ? "disabled" : ""}>Invite for ${coins(c.cost)}</button>` : `<small>${c.how}</small>${meter(c.now, c.n)}<small>${fmt(c.now)} of ${fmt(c.n)}</small>`;
    const m = sheet("Crew", "ch_" + S.char, `<div class="df-crew"><div class="df-art"></div><div class="t"><h3>${c.name}</h3><p>${esc(c.note)}</p>${side}</div></div><div class="df-grid df-cast">${L.map((x) => `<button class="df-tile ${x.id === S.char ? "on" : ""} ${x.have ? "" : x.ready ? "ready" : "unk"} ${x.id === look ? "look" : ""}" data-id="${x.id}" aria-label="${x.name}"><span class="v"></span><span class="nm">${x.name}</span><small>${state(x)}</small><span class="ck">${pic("check")}</span></button>`).join("")}</div>`);
    $(".df-body", m).scrollTop = 0; m.tick = dock3d($(".df-art", m), c, !c.have, fresh);
    const hatOf = (x) => (x.id === S.char ? S.wear.hat : ""), keyOf = (x) => [x.id, x.have, S.up.rod, hatOf(x)].join(), art = (e, x) => { const k = keyOf(x), v = $(".v", e); if (!faces[k] && w && !dead) try { faces[k] = DF.charSprite(x.id, CW, CH, x.have ? 0 : 1, S.up.rod, hatOf(x), 7); } catch (err) { } if (!faces[k]) { v.innerHTML = pic("ch_" + x.id, 5, x.have ? "" : "#1b5a58"); return; } const o = document.createElement("canvas"); o.width = CW; o.height = CH; o.style.cssText = `width:${CW * 2}px;height:${CH * 2}px`; o.getContext("2d").drawImage(faces[k], 0, 0); v.append(o); };
    const T = $$(".df-tile", m); (function next(i) { while (modal === m && T[i]) { const x = L[i], had = faces[keyOf(x)]; art(T[i++], x); if (!had) return void requestAnimationFrame(() => next(i)); } })(0); // one new picture a frame
    const pick = (id) => { const x = L.find((q) => q.id === id), was = $(".df-art", m); call("char", { id }).then((r) => { if (!r || modal !== m) return; if (!r.new) { DF.sfx.pop(4); return crew(id, 1); } if (x.cost) DF.sfx.coin(); DF.sfx.reveal(3); crew(id, 2); }); };
    T.forEach((e, i) => (e.onclick = () => { const x = L[i]; if (x.id === look && !x.ready) return; if (x.id === look || x.have) return pick(x.id); DF.sfx.tap(); crew(x.id); })); const go = $(".go", m); if (go) go.onclick = () => pick(c.id);
  }
  /* The big picture: day for the crew, night for a stranger. fresh 1 waves hello, 2 is the moment somebody joins: the sun comes up. */
  function dock3d(host, c, dark, fresh) {
    const K = 2, cw = Math.round(host.clientWidth / K), ch = Math.round(host.clientHeight / K), bg = document.createElement("canvas"), x = bg.getContext("2d"); bg.width = cw; bg.height = ch; host.appendChild(bg); const im = x.createImageData(cw, ch), out = new Uint32Array(im.data.buffer), t0 = performance.now() / 1000;
    const DAY = ["#bfe0c8", "#dfe9dc", "#feefd6", "#2c9179", "#1f7060", "#f7cf6a"].map(bits), NIGHT = ["#181d38", "#232a4e", "#2f4a7c", "#164f5e", "#0f4a48", "#fbeccb"].map(bits), sea = Math.round(ch * .8), stars = Array.from({ length: 26 }, (_, i) => [(i * 73 + 11) % cw, (i * 37 + 5) % Math.round(ch * .6), i % 3]);
    let live = null; if (w && !dead) try { live = DF.charLive(c.id, cw, ch, S.up.rod, dark ? "" : S.wear.hat); host.appendChild(live.cv); } catch (e) { live = null; } if (!live) host.insertAdjacentHTML("beforeend", `<span class="mid">${pic("ch_" + c.id, 10, dark ? "#0b1430" : "")}</span>`);
    const back = (t, sun) => { // sun 0 is night with the moon behind the head, 1 is day
      const mx = cw * .5, my = ch * .4, R = ch * .4, line = ch * (1.25 - sun * 1.5); for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k++) {
        const d = (BAYER[(j & 3) * 4 + (i & 3)] - .5), P = j + d * 14 > line ? DAY : NIGHT; let v; if (j >= sea) { const dash = (i + ((j * 53) % 41) + (t * 3 | 0) * (j & 1 ? 1 : -1)) % 47; v = j % 4 === 1 && dash >= 0 && dash < 7 ? P[2] : j + d * 8 > sea + (ch - sea) * .5 ? P[4] : P[3]; } else { const y = (j + d * 9) / sea; v = y < .34 ? P[0] : y < .7 ? P[1] : P[2]; const r = Math.hypot(i - mx, j - my); if (r < R) v = P === DAY ? (r + d * 7 < R * .8 ? DAY[2] : bitsW) : P[5]; else if (P === NIGHT && r < R + 5 + d * 5) v = P[2]; }
        out[k] = v;
      } x.putImageData(im, 0, 0); if (sun < .5) { x.fillStyle = "#dfe9dc"; for (const [a, b, s] of stars) if (Math.hypot(a - mx, b - my) > R + 6 && Math.sin(t * 1.5 + a) > -.7) x.fillRect(a, b, s ? 1 : 2, s ? 1 : 2); } };
    const bitsW = bits("#fffaf0"); if (fresh === 2) { const st = document.createElement("div"); st.className = "df-stamp"; st.textContent = "Joined!"; host.parentNode.appendChild(st); setTimeout(() => { if (!st.isConnected) return; st.classList.add("in"); const b = host.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height * .45, 46, ["#f4b52e", "#ffeed5", "#d13b2e", "#6fbfa0"], { r: 90, ry: .8, v: 300, life: .9, g: 380, s: 5, flat: true }); }, calm ? 0 : 620); }
    const o = { hi: 0, cheer: 0 }, tick = (t) => { const a = t - t0, sun = dark ? 0 : fresh === 2 && !calm ? clamp((a - .25) / .55, 0, 1) : 1; back(calm ? 0 : t, sun); if (!live) return; o.cheer = fresh === 2 ? clamp((a - .5) * 6, 0, 1) * clamp((3.1 - a) * 5, 0, 1) : 0; o.hi = (dark || calm ? 0 : clamp(a * 5, 0, 1) * clamp((1.9 - a) * 4, 0, 1)) * (fresh === 2 ? 0 : 1); live.draw(o, calm ? 20.3 : t, 1 - clamp(sun * 1.6 - .6, 0, 1)); };
    tick(t0); return tick;
  }

  // ---- today
  function today() {
    const T = S.today, goal = (k) => T.goals.find((g) => g.id === k).n, name = { cards: `Answer ${goal("cards")} cards`, min: `Study for ${goal("min")} minutes`, caught: `Land ${goal("caught")} fish` }, icon = { cards: "journal", min: "today", caught: "rod" }, hrs = S.fed / 3600, chest = T.chest === 2 ? "You cleared every due card today and opened the chest." : T.chest === 1 ? "Every due card is done. A chest washed up on the sand." : "Finish every due card and a chest washes up, with a rare fish inside.";
    const m = sheet("Today", "today", T.goals.map((g) => `<div class="df-row" data-id="${g.id}"><span class="df-pic">${pic(icon[g.id])}</span><div class="t"><b>${name[g.id]}</b><span class="df-meter ${g.now >= g.n ? "full" : ""}" style="margin:4px 0;max-width:420px"><i style="width:${g.now / g.n * 100}%"></i></span><small>${g.now} of ${g.n}</small></div>${g.done ? '<span class="df-note2 on">Done</span>' : `<button class="df-btn pay" ${g.now < g.n ? "disabled" : ""}>${coins(g.pay)}</button>`}</div>`).join("") + `<p>Finish all three for a handful of good bait.</p><h3>High tide</h3><div class="df-row"><span class="df-pic">${pic("chest")}</span><div class="t">${chest}</div>${T.chest === 1 ? '<button class="df-btn go2 chest">Open the chest</button>' : ""}</div><div class="df-line"><h3>So far</h3><span class="sp"></span>${DF.settings ? "" : `<button class="df-btn snd">${pic(S.sound ? "sound" : "mute", 2, "#5a2a14")}Sound is ${S.sound ? "on" : "off"}</button>`}</div><div class="df-facts"><div><b>${S.streak} ${S.streak === 1 ? "day" : "days"}</b><small>Streak</small></div><div><b>${hrs >= 1 ? hrs.toFixed(hrs < 10 ? 1 : 0) + " hours" : Math.round(hrs * 60) + " min"}</b><small>Fish are fed for</small></div><div><b>${coins(S.rate)}</b><small>Earned an hour</small></div><div><b>${fmt(S.stats.caught)}</b><small>Fish landed</small></div></div>`);
    $$("[data-id] .df-btn", m).forEach((e) => (e.onclick = () => { fx.coins(e, $(".df-purse", m), 12); call("goal", { id: e.closest("[data-id]").dataset.id }).then((r) => { if (r) { r.bonus ? DF.sfx.gift() : DF.sfx.sell(r.coins); today(); toast(r.bonus ? "All three done. Five good baits are in your tackle box." : `+${fmt(r.coins)} coins`); } else fx.stop(); }); })); const snd = $(".snd", m); if (snd) snd.onclick = () => call("sound", { on: !S.sound }).then(() => { DF.sfx.tap(); today(); }); const ch = $(".chest", m); if (ch) ch.onclick = openChest;
  }
  let opening = false;
  function openChest() { if (opening) return; opening = true; call("chest").then(async (r) => { if (r) { if (!modal && w && !dead) { chestOpen = 1; const p = w.chestG.position; burst(p.x, p.y + .8, p.z + .6, 18, [["tw1", "#f7e39a"], ["drop", "#f4c542"], ["dot", "#ffeed5"]], 3.4, 2); DF.sfx.chest(); await pause(650); } DF.sfx.reveal(3); reveal(); toast(`+${fmt(r.coins)} coins, and something in the chest`); } }).finally(() => (opening = false)); }

  // ---- start
  function start(cat, res) {
    CAT = cat; SP = Object.fromEntries(cat.fish.map((f) => [f.id, f])); root = $("#df-root"); if (!root) return;
    root.innerHTML = `<div class="df-stage"><canvas aria-label="Your lagoon"></canvas><div class="df-hud"><button class="hd" id="df-streak"></button><button class="hd" id="df-tide"></button><button class="hd" id="df-today"></button><button class="hd" id="df-purse" title="To the market"><span class="in"><span id="df-coins">${pic("coin")}<b></b></span><span id="df-pearls">${pic("pearl")}<b></b></span></span></button></div><button id="df-gear" aria-label="Settings" title="Settings">${pic("gear", 2)}</button><button class="df-call"></button></div><div class="df-bar">${[["cooler", "Cooler"], ["nest", "Nest"], ["shop", "Shop"], ["journal", "Journal"], ["map", "Waters"], ["crew", "Crew"]].map(([i, n]) => `<button id="df-b-${i}"><span class="ic">${pic(ART[i] ? i : "ch_otter", 3)}<span class="df-badge" style="display:none"></span></span><span>${n}</span></button>`).join("")}</div>`;
    stage = $(".df-stage"); cv = $("canvas", stage);
    S = res.state; try { w = new DF.World(cv, "home"); w.setLoc(S.loc); w.setChar(S.char); w.setRod(S.up.rod); w.setHat(S.wear.hat || ""); w.setBob(S.wear.bob || ""); cv.addEventListener("webglcontextlost", (e) => e.preventDefault()); } catch (e) { noWorld("The lagoon needs WebGL to draw, and it is off on this computer."); }
    pals = DF.makeFriends && DF.makeFriends({ $, $$, fmt, pic, pics, ART, call, apply, toast, openModal, closeModal, sheet, thumb, thumbs, tile, label, coins, fx, halo, calm, BAYER, bits, clamp, lerp, say, stage, root, wipe, css, at3, visit, reveal: (after, id) => reveal(after, id), tank3d, rar, stars, mtag, cm, SP, CAT, get S() { return S; }, get w() { return dead ? null : w; }, get W() { return W; }, get modal() { return modal; } });
    mart = DF.makeShop && DF.makeShop({ $, $$, fmt, esc, pic, pics, ART, call, count, toast, openModal, closeModal, label, coins, fx, halo, calm, BAYER, clamp, lerp, root, wipe, rar, stars, mtag, cm, toneOf, rods, rodParty, SP, CAT, sawStall, busy: () => !!guest || curtain || !!(pals && pals.sailing), home() { clockAt = 0; last = 0; hud(); }, get S() { return S; }, get w() { return dead ? null : w; }, get modal() { return modal; } });
    sea = DF.makeTide && DF.makeTide({ $, $$, fmt, pic, pics, ART, call, toast, openModal, closeModal, sheet, thumb, fx, halo, calm, BAYER, bits, clamp, lerp, say, stage, root, rar, SP, CAT, journal, cheer: (s) => (cheerUntil = performance.now() / 1000 + s), get S() { return S; }, get w() { return dead ? null : w; }, get modal() { return modal; } });
    DF.settings = DF.makeSettings && DF.makeSettings({ $, $$, esc, pic, pics, ART, call, toast, openModal, closeModal, clamp, friends: () => pals && pals.open(), get S() { return S; }, get w() { return dead ? null : w; }, get modal() { return modal; } });
    size(); new ResizeObserver(size).observe(stage); window.addEventListener("resize", size); apply(res.state); syncBubbles();
    new IntersectionObserver((e) => (on = e[e.length - 1].isIntersecting)).observe(stage); const open = { cooler, nest: () => nest(), shop: () => shop(), journal: () => journal(), map, crew: () => crew() }; for (const k in open) $("#df-b-" + k).onclick = () => { k === "shop" ? DF.sfx.tap() : DF.sfx.open(); open[k](); }; $("#df-today").onclick = () => { DF.sfx.tap(); today(); }; $("#df-gear").onclick = () => { DF.sfx.tap(); DF.settings?.open(); }; $("#df-streak").onclick = () => { DF.sfx.tap(); sea ? sea.streak() : today(); }; $("#df-purse").onclick = () => { DF.sfx.tap(); shop(); }; $(".df-call", stage).onclick = () => reveal();
    stage.addEventListener("mousemove", (e) => { const r = stage.getBoundingClientRect(); to = { x: e.clientX - r.left, y: e.clientY - r.top }, from = mouse || to, dx = to.x - from.x, dy = to.y - from.y, len = dx * dx + dy * dy || 1; mouse = to;
      for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i], k = clamp(((b.px - from.x) * dx + (b.py - from.y) * dy) / len, 0, 1); if (Math.hypot(from.x + dx * k - b.px, from.y + dy * k - b.py) < 21) popBubble(i); } }); // the whole path counts, so a quick swipe pops too
    stage.addEventListener("mouseleave", () => (mouse = null));
    cv.addEventListener("click", () => {
      if (!mouse || !w || dead) return; const spot = spotAt(mouse); if (spot && !spots[spot]) return pals.click(spot); if (guest && hover) return DF.sfx.tap(), pals.look(hover.f); if (spot === "chest") return openChest(); if (spot === "cooler") return DF.sfx.tap(), cooler(); if (hover) return DF.sfx.tap(), fishCard(hover.f); if (spot === "nest") return DF.sfx.tap(), nest(); if (spot === "crew") return DF.sfx.tap(), crew(); if (spot === "shop") return DF.sfx.tap(), shop();
      if (mouse.y > WL + 6) { for (let i = 0; i < 5; i++) { const z = rand(-1.4, -3), x = clamp(mouse.x / W + rand(.03, -.03), .02, .98), p = w.at(x, clamp(mouse.y / H + rand(.02, -.02), 0, .96), z), y = clamp((topY - p.y) / (topY - botY(p.x)), .02, .9); crumbs.push({ m: spr("crumb", p.x, p.y, z), x, y, z, ph: rand(9) }); } DF.sfx.feed(); }
    });
    window.addEventListener("pagehide", savePos); setInterval(savePos, 3000); setInterval(() => { if (!document.hidden && !modal && !(pals && pals.sailing)) call("sync").then(syncBubbles); }, 60000); if (!raf) raf = requestAnimationFrame(loop); if (unsee) cheerUntil = performance.now() / 1000 + 1.8;
  }
  // Python pushes a new state after its own dialogs (naming a fish)
  DF.pushed = (s, id) => { apply(s); const f = S.tank.find((z) => z.id === id); if (f) fishCard(f); };
  DF.friends = (m) => pals && pals.message(m); // answers from the friends server, see docs/FRIENDS.md
  DF.debug = { get S() { return S; }, get world() { return w; }, get pals() { return pals; }, get mart() { return mart; }, get sea() { return sea; }, rods, get swimmers() { return swimmers; }, reveal, shop, journal, nest, map, crew, today, cooler, fishCard, close: closeModal, apply, spot: (n) => w && (spots[n] || pals.spots[n])(), bubbles: () => bubbles.map((b) => [b.px, b.py]) };
  const ready = () => Promise.all([fetch(base + "catalog.json" + ver).then((r) => r.json()), raw("sync"), document.fonts.load('27px "Jersey 15"').catch(() => 0)]).then(([cat, res]) => res && res.state && start(cat, res)).catch((e) => console.warn("Deckfishing could not start:", e));
  (function wait(n) { if (window.DF_DEV || window.pycmd) document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ready) : ready(); else if (n < 100) setTimeout(() => wait(n + 1), 50); })(0);
})();
