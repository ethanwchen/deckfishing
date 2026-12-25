/* The settings: a tackle box with four trays. Python (settings.py) checks and stores every option, here each one gets a handle.
   DF.makeSettings(kit) is called by home.js and answers { open }. Every control carries data-key, the name of its option:
   sync() writes the options into the controls and put() sends a change to Python. */
(function () {
  const DF = window.DF, MAC = /Mac/.test(navigator.platform);
  const ICONS = {
    cfg_radio: "............HH..|..........HH....|........HH......|.rrrrrrrrrrrrrr.|rrPrrrrrrrrrrrrr|rccccccccccccccr|rckkkkccyyyyyycr|rkkHkkkcyykyyycr|rkHkHkkcyyyyyycr|rkkHkkkccccccccr|rckkkkccaaccaacr|RRRRRRRRRRRRRRRR|.nn..........nn.",
    cfg_card: "..ooooooooooooo|..ottttttttttto|sssssssssssssto|snnnnnnnsssssto|sssssssssssssto|snnnnnsssssssto|sssssssssssssto|sFFFFFFFsssssto|sggOOgOgsssssto|sgOOOOOgsssssto|sggOOgOgsssssoo|sssssssssssss..",
    cfg_home: ".......rr.......|.....rrrrrr.....|...rrPrrrrrrr...|.rrrrrrrrrrrrrr.|...ssssssssss...|...syyssssBBs...|...syyssssBBs...|...ssssssoBBs...|...ssssssoBBs...|oooooooooooooooo|..n...n..n...n..|FFgFFFFgFFFFFgFF|gggggFggggggFggg",
    cfg_bottle: "......oo......|......oo......|.....FFFF.....|......FF......|.....FwFF.....|....FwFFFF....|...FwccccFF...|...FwcnncFF...|...FwccccFF...|...FwcnncFF...|...FwccccFF...|...FwFFFFFF...|....gggggg....",
    cfg_fish: ".....OOOOO....|O...OOOOOOOO..|OO.OOPOOOOkOO.|.OOOPPOOOOOOOO|OO.OOPPOOOccc.|O...OOOOcccc..|.....OOOO.....", cfg_button: "...rrrrrr...|..rPPrrrrr..|..rrrrrrrr..|..RRRRRRRR..|nnnnnnnnnnnn|nnnnnnnnnnnn|bbbbbbbbbbbb",
    cfg_wave: "....SSSS......|..SSSiiSS.....|.SSSS..iS.....|SSSSS.....SS..|SSSSSS..SSSSSS|BSSSSSSSSSSSSB|BBBBSSSSBBBBBB", cfg_rain: "....HHHHH.....|..HHHHHHHHH...|.HHHHHHHHHHHH.|GGGGGGGGGGGGGG|..............|.S...S...S...S|.S...S...S...S|...S...S...S..|...S...S...S..",
    cfg_note: "....nnnnnnn|....nnnnnnn|....n.....n|....n.....n|....n.....n|.nnnn..nnnn|nnnnn.nnnnn|.nnn...nnn.", cfg_bob: ".....n.....|.....n.....|....nnn....|...rrrrr...|..rPPrrrr..|.rPrrrrrrR.|.rrrrrrrRR.|.rrrrrrrRR.|.ccccccccc.|.cccccccee.|..ccccceee.|...cceee...|.....n.....|.....n.....",
    cfg_plus: "..ccc..|..ccc..|ccccccc|ccccccc|ccccccc|..ccc..|..ccc..", cfg_find: "..cccc....|.cc..cc...|cc....cc..|cc....cc..|.cc..cc...|..cccccc..|......ccc.|.......ccc|........cc",
    cfg_clock: "..nnnnn..|.ncccccn.|nccckcccn|nccckcccn|nccckkkcn|ncccccccn|ncccccccn|.ncccccn.|..nnnnn..", cfg_out: ".wwwwwwwwww.|wwowwwwwwoww|.cccccccccc.|..cnnnnnnc..|..cccccccc..|..cnnnnnnc..|..cccccccc..|..cnnnccrr..|..cccccrPrr.|.ccccccrrrr.|cctcccccrrcc|.cccccccccc.",
  };
  const TRAYS = [["sound", "Sound", "cfg_radio"], ["cards", "Beside the cards", "cfg_card"], ["home", "Home and looks", "cfg_home"], ["lagoon", "Your lagoon", "cfg_bottle"]];
  const RANGE = { review_width: [220, 520, 10], review_opacity: [30, 100, 5] }, SHOWN = { review_width: (v) => `${v} px` }, rangeOf = (k) => RANGE[k] || [0, 100, 5];
  const CORNERS = [["top-left", "Top left"], ["top-right", "Top right"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]], HOURS = { dawn: 6.5, day: 12, dusk: 18.6, night: 23 };
  /* which of its own sounds a slider plays when it is let go */
  const TRY = { volume: "effects", vol_effects: "effects", vol_ui: "ui", vol_world: "world", vol_music: "music", review_volume: "effects" };
  /* An option that changes nothing at the moment rests until it matters again. */
  const hush = (o) => !o.sound, still = (o) => !o.sound || !o.review_sound, alone = (o) => !o.review_scene, gone = (o) => !o.home_lagoon;
  const RESTS = {
    volume: hush, vol_effects: hush, vol_ui: hush, vol_world: (o) => !o.sound || o.ambience === "off", ambience: hush, music: hush, vol_music: (o) => !o.sound || !o.music, mute_away: hush,
    review_sound: hush, review_volume: still, review_sounds: still, review_ambience: still, duck: still,
    review_corner: alone, review_width: alone, review_opacity: alone, review_signs: alone, lucky_show: alone, hide_decks: alone, home_position: gone, home_size: gone, tide_offer: gone, show_streak: gone,
  };
  const keysNow = (o) => (o.hide_key ? `${keyNames(o.hide_key).join("+")} or ` : "");
  /* the small print under a name: always short, and it changes when an option is off */
  const NOTES = {
    sound: (o) => (o.sound ? "" : "Not a sound, here or beside the cards."),
    review_sound: (o) => (!o.sound ? "All sound is off." : !o.review_sound ? "Silent while you study." : o.review_scene ? "" : "The fishing scene is hidden, so nothing plays."),
    review_scene: (o) => (o.review_scene ? "It never needs a click." : `Hidden. ${keysNow(o)}Tools > Deckfishing brings it back.`),
    home_lagoon: (o) => (o.home_lagoon ? "Above or below your decks." : "Gone when you close this. Tools > Deckfishing brings it back."),
    tide_offer: () => "How many cards to the next level.", show_streak: () => "The lantern and its days.", mute_away: () => "Quiet while you use another window.", duck: () => "Quiet while a card plays its own audio.", review_ambience: () => "Water, weather and music.",
    review_signs: () => "For the streak, the tide and a roll.", lucky_show: (o) => (o.lucky_show === "full" ? "It takes over the little picture for three seconds." : "It hops in like any other fish."),
    motion: (o) => ({ auto: "The same as your computer.", calm: "Hardly anything moves.", full: "Everything moves, whatever your computer says." })[o.motion], power: (o) => (o.power === "saver" ? "A slower picture, for a longer battery." : "The picture runs at full speed."),
  };

  // ---- shortcuts. Qt calls the Command key Ctrl and the Control key Meta on a Mac
  const NAMES = { Ctrl: MAC ? "Cmd" : "Ctrl", Alt: MAC ? "Option" : "Alt", Shift: "Shift", Meta: MAC ? "Control" : "Win" }, keyNames = (k) => k.split("+").map((x) => NAMES[x] || x);
  /* Two actions on one shortcut block each other in Anki, so a key that is in use there would break grading, undo or editing. */
  const TAKEN = new Set(("A B D E F I M O R S T U V Y 1 2 3 4 5 6 7 F1 F5 Shift+A Shift+T Shift+V Shift+1 Shift+2 Shift+8 Ctrl+0 Ctrl+1 Ctrl+2 Ctrl+3 Ctrl+4 Ctrl+5 Ctrl+6 Ctrl+7 Ctrl+Q Ctrl+P Ctrl+Z Ctrl+E Ctrl+C Ctrl+V Ctrl+X Ctrl+A Ctrl+W Ctrl+H Ctrl+M " +
    "Ctrl+Shift+P Ctrl+Shift+I Ctrl+Shift+N Ctrl+Shift+A Ctrl+Shift+Z Ctrl+Shift+D Ctrl+Alt+N Ctrl+Alt+E Ctrl+Alt+I").split(" "));
  function readKey(e) { // {mods, key} in the words of settings.py, key is "" while only modifiers are down and null if it cannot be used
    const mods = [[MAC ? e.metaKey : e.ctrlKey, "Ctrl"], [e.altKey, "Alt"], [e.shiftKey, "Shift"], [MAC ? e.ctrlKey : e.metaKey, "Meta"]].filter((m) => m[0]).map((m) => m[1]);
    if (["Control", "Alt", "AltGraph", "Shift", "Meta", "OS", "Dead"].includes(e.key) && !/^(Key|Digit)/.test(e.code)) return { mods, key: "" };
    const key = /^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : /^F([1-9]|1[0-2])$/.test(e.key) ? e.key : (/^(?:Key|Digit)([A-Z0-9])$/.exec(e.code) || [0, null])[1]; return { mods, key: mods.length > 3 ? null : key };
  }

  // ====================================================================== a radio for the dock, cut from the same simple shapes as everything on it
  function makeRadio(v) {
    const { T, Build, G, put, mat } = v, g = new T.Group(), body = new T.Group(); g.add(body); const LIT = { lamp: 1, pop: .12 }, FLAT = { flat: true }, b = new Build(.2);
    b.add(G.box(1.9, 1.12, .62), "#c8412f", [0, .66, 0], [0, 0, 0], 1, { dark: "#8f2a26" }); b.add(G.box(1.96, .12, .68), "#e2614a", [0, 1.2, 0]); b.add(G.box(1.96, .1, .68), "#7d2323", [0, .12, 0]);
    b.add(G.box(1.7, .86, .04), "#ffeed5", [0, .66, .32], [0, 0, 0], 1, FLAT); for (const x of [-.72, .72]) b.add(G.box(.2, .12, .4), "#481f0f", [x, .04, 0]);
    b.add(G.box(.08, .4, .1), "#7a4a20", [-.62, 1.4, 0]); b.add(G.box(.08, .4, .1), "#7a4a20", [.62, 1.4, 0]); b.add(G.box(1.32, .1, .14), "#b07736", [0, 1.6, 0]);
    b.add(G.box(.035, 1.25, .035), "#cfc3b0", [1.02, 1.8, -.2], [0, 0, -.42]); b.add(G.box(.1, .1, .1), "#d13b2e", [1.28, 2.38, -.2]); put(body, b, LIT);
    const cone = new T.Group(); cone.position.set(-.42, .66, .35); { const c = new Build(0); c.add(G.disc(.35, 12), "#481f0f", [0, 0, 0], [0, 0, 0], 1, FLAT); c.add(G.disc(.24, 10), "#7a4a20", [0, 0, .015], [0, 0, 0], 1, FLAT); c.add(G.disc(.1, 8), "#d3a160", [0, 0, .03], [0, 0, 0], 1, FLAT); put(cone, c, LIT); } body.add(cone);
    const glass = new T.Mesh(G.box(.86, .34, .03), mat("#f7cf6a", { glow: 1, nofog: 1 })); glass.position.set(.38, .8, .345); body.add(glass); const pin = new T.Mesh(G.box(.07, .34, .02), mat("#c8302a", { glow: 1, nofog: 1 })); pin.position.set(0, .8, .37); body.add(pin);
    const knobs = [.16, .6].map((x) => { const k = new T.Group(), c = new Build(0); c.add(G.disc(.13, 8), "#7a4a20", [0, 0, 0], [0, 0, 0], 1, FLAT); c.add(G.box(.045, .12, .02), "#ffeed5", [0, .06, .01], [0, 0, 0], 1, FLAT); put(k, c, LIT); k.position.set(x, .43, .35); body.add(k); return k; });
    /* loud 0..1, on: the light in the dial, beat: how far the speaker jumps now */
    g.play = (loud, on, beat) => { cone.scale.setScalar(1 + beat * .16); body.scale.set(1 - beat * .03, 1 + beat * .05, 1); pin.position.x = .02 + loud * .72; knobs[0].rotation.z = 2.2 - loud * 4.4; glass.material.uniforms.uColor.value.copy(v.vec(on ? "#f7cf6a" : "#7a5a3a")); pin.visible = on; };
    return g;
  }

  DF.makeSettings = function (kit) {
    const { $, $$, pic, call, openModal, closeModal, clamp } = kit; Object.assign(kit.ART, ICONS); let tab = "sound", o = {}, waiting = 0, V = null, m = null, view = null, dark = false;

    // ====================================================================== the parts every page is made of
    const note = (k) => (NOTES[k] ? `<small id="cfg-n-${k}" data-note="${k}"></small>` : ""), said = (k) => (NOTES[k] ? ` aria-describedby="cfg-n-${k}"` : "");
    const flip = (k, name) => `<button class="cfg-flip" role="switch" data-key="${k}" aria-label="${name}"${said(k)}><i>${pic("check", 2, "#2f9080")}</i></button>`;
    const slide = (k, name) => { const [a, b] = rangeOf(k); return `<span class="cfg-slide"><input type="range" min="${a}" max="${b}" step="1" data-key="${k}" aria-label="${name}"></span><output data-out="${k}"></output>`; };
    const pick = (k, name, list, cls = "") => `<div class="cfg-pick ${cls}" role="radiogroup" aria-label="${name}" data-key="${k}">${list.map(([v, text, art]) => `<button role="radio" data-v="${v}" aria-label="${text}"${cls === "corners" ? ` title="${text}"` : ""}>${art || ""}${cls === "corners" ? "" : `<span>${text}</span>`}</button>`).join("")}</div>`;
    /* one line: icon, name with its small print, then whatever changes it */
    const line = (k, icon, name, body, cls = "") => `<div class="cfg-line ${cls}" data-row="${k}">${icon ? `<span class="ic">${pic(icon)}</span>` : ""}<div class="t"><b>${name}</b>${note(k)}</div>${body}</div>`;
    const block = (html, cls = "") => `<div class="cfg-block ${cls}">${html}</div>`, mix = (k, icon, name, say, sw = "") => line(k, icon, name, slide(k, say) + (sw || "<span></span>"), "mix");

    const PAGES = {
      sound: () => `<div class="cfg-dock" aria-hidden="true"><canvas></canvas></div>` + block(
        `<div class="cfg-line mix" data-row="volume"><span class="ic">${pic("sound", 2, "#5a2a14")}</span><div class="t"><b>All sound</b></div>${slide("volume", "Volume of all sound")}${flip("sound", "All sound")}</div>${note("sound")}`, "top") + block(
          mix("vol_effects", "cfg_fish", "Fish and catches", "Volume of fish and catches") + mix("vol_ui", "cfg_button", "Buttons", "Volume of buttons") + mix("vol_world", "cfg_wave", "Water and weather", "Volume of water and weather") + mix("vol_music", "cfg_note", "Music", "Volume of music", flip("music", "Music"))) + block(
          line("ambience", "", "In the background", pick("ambience", "In the background", [["place", "This water", pic("cfg_wave")], ["rain", "Rain", pic("cfg_rain")], ["off", "Nothing", pic("x", 2, "#a81c2c")]])) + line("mute_away", "", "Hush when you are away", flip("mute_away", "Hush when you are away"))) +
        `<h3>Beside the cards</h3>` + block(
          `<div class="cfg-line mix" data-row="review_volume"><span class="ic">${pic("cfg_card")}</span><div class="t"><b>While you study</b></div>${slide("review_volume", "Volume beside the cards")}${flip("review_sound", "Sound beside the cards")}</div>${note("review_sound")}`, "top") + block(
          line("review_sounds", "", "What you hear", pick("review_sounds", "What you hear beside the cards", [["all", "Everything"], ["catches", "Catches"], ["rare", "Rare news"]])) + line("review_ambience", "", "The background too", flip("review_ambience", "The background too")) + line("duck", "", "Let the card speak", flip("duck", "Let the card speak"))),
      cards: () => block(line("review_scene", "cfg_card", "Fishing scene beside the cards", flip("review_scene", "Fishing scene beside the cards")), "top") +
        `<div class="cfg-two"><div class="cfg-see">${mock("review")}<p class="hint" data-hint></p></div><div class="cfg-set">${set("review_corner", "Corner", pick("review_corner", "Corner of the scene", CORNERS.map(([v, n]) => [v, n, `<i class="${v}"></i>`]), "corners"))}${set("review_width", "Size", slide("review_width", "Size of the scene"))}${set("review_opacity", "Visibility", slide("review_opacity", "Visibility of the scene"))}</div></div>` +
        block(`<div data-row="hide_decks"><div class="cfg-line"><div class="t"><b>Not with these decks</b><small data-decks></small></div><button class="df-btn choose">Choose decks</button></div><div class="cfg-chips" role="group" aria-label="Decks without the scene" data-key="hide_decks"></div></div>`) + block(line("review_signs", "", "Small signs", flip("review_signs", "Small signs")) + line("lucky_show", "", "A lucky catch", pick("lucky_show", "A lucky catch", [["full", "Full show"], ["small", "Small show"]])) +
          `<div class="cfg-line" data-row="hide_key"><div class="t"><b>Hide and show it with</b><small role="status" data-said></small></div><span class="cfg-key" data-key="hide_key"><button class="keys"></button><input type="text" tabindex="-1" autocomplete="off" spellcheck="false" aria-label="Press the new shortcut"><button class="df-btn no">Clear</button></span></div>`),
      home: () => block(line("home_lagoon", "cfg_home", "Lagoon on the home screen", flip("home_lagoon", "Lagoon on the home screen")), "top") +
        `<div class="cfg-two"><div class="cfg-see">${mock("home")}</div><div class="cfg-set">${set("home_position", "Place", pick("home_position", "Place of the lagoon", [["top", "Above decks"], ["bottom", "Below decks"]]))}${set("home_size", "Size", pick("home_size", "Size of the lagoon", [["small", "Small"], ["medium", "Medium"], ["large", "Large"]]))}${line("tide_offer", "", "High tide offer", flip("tide_offer", "High tide offer"))}${line("show_streak", "", "Streak", flip("show_streak", "Streak"))}</div></div>` +
        block(`<b>Sky</b>` + pick("sky", "Sky", [["clock", "Real time"], ["dawn", "Dawn"], ["day", "Day"], ["dusk", "Dusk"], ["night", "Night"]].map(([v, n]) => [v, n, `<canvas></canvas>${v === "clock" ? `<em>${pic("cfg_clock")}</em>` : ""}`]), "skies"), "sky") +
        block(line("motion", "", "Movement", pick("motion", "Movement", [["auto", "Automatic"], ["calm", "Calm"], ["full", "Full"]])) + line("power", "", "Picture", pick("power", "Picture", [["smooth", "Smooth"], ["saver", "Save battery"]]))),
      lagoon: () => `<div class="cfg-post"><button class="save-out"><span class="df-pic">${pic("cfg_bottle", 3)}</span><span class="t"><b>Save a copy</b><small>One file, for safety or for another computer.</small></span></button><button class="save-in"><span class="df-pic">${pic("cfg_out", 3)}</span><span class="t"><b>Open a copy</b><small>Play on from a file you saved.</small></span></button></div>` +
        `<h3>Go back a few days</h3>${days().length ? `<p>One copy a day is kept for a week. Anki asks first, and shows what is in it.</p><div class="cfg-days">${days().map((d) => `<button data-day="${d.id}" aria-label="Go back to ${d.long}"><i>${d.week}</i><b>${d.n}</b><small>${d.month}</small></button>`).join("")}</div>` : `<p>No copies yet. One is kept for every day you open Anki.</p>`}<h3>Start again</h3>` +
        block(`<div class="cfg-line"><div class="t"><b>Settings as they came</b><small>Your fish stay. Only what you changed here goes back.</small></div><button class="df-btn defaults">Reset settings</button></div><div class="cfg-line"><div class="t"><b>A new lagoon</b><small>Every fish goes. Anki asks first and keeps the old save as a file.</small></div><button class="df-btn over">Start over</button></div>`) +
        (kit.S.friends && kit.friends ? block(`<div class="cfg-line"><div class="t"><b>What friends can see</b><small>That is on the Friends page.</small></div><button class="df-btn pals">Friends</button></div>`) : "") + `<p class="cfg-ver">Deckfishing ${kit.esc(kit.S.version || "")}</p>`,
    };
    const set = (k, name, body) => `<div class="cfg-part" data-row="${k}"><b>${name}</b>${body}</div>`;
    const days = () => (kit.S.backups || []).map((id) => { const d = new Date(id + "T12:00"), now = new Date(), ago = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) - d) / 864e5), f = (q) => d.toLocaleDateString("en-GB", q); return { id, n: d.getDate(), week: ago === 0 ? "Today" : ago === 1 ? "Yesterday" : f({ weekday: "short" }), month: f({ month: "short" }), long: f({ weekday: "long", day: "numeric", month: "long" }) }; });

    // ====================================================================== options in and out
    function sync() {
      if (!m) return; for (const e of $$("[data-key]", m)) {
        const k = e.dataset.key, v = o[k], rest = !!(RESTS[k] && RESTS[k](o));
        if (e.matches(".cfg-flip")) { e.setAttribute("aria-checked", !!v); e.disabled = rest; }
        else if (e.matches("input")) { const [a, b] = rangeOf(k); if (+e.value !== v) e.value = v; e.disabled = rest; e.style.setProperty("--k", (v - a) / (b - a)); const t = (SHOWN[k] || ((x) => x + "%"))(v); e.setAttribute("aria-valuetext", t); $(`[data-out="${k}"]`, m).textContent = t; }
        else if (e.matches(".cfg-pick")) { const there = k === "review_corner" && kit.S.spot ? null : v, all = $$("[data-v]", e); all.forEach((q, i) => { const on = q.dataset.v === there; q.setAttribute("aria-checked", on); q.disabled = rest; q.tabIndex = on || (there === null && !i) ? 0 : -1; }); }
        else if (e.matches(".cfg-chips")) chips(e, rest);
        else if (e.matches(".cfg-key")) { if (!e.rec) keys(e, v ? keyNames(v) : []); $(".no", e).disabled = !v; }
        const row = e.closest("[data-row]"), own = row && $(".cfg-flip", row); if (row && row.dataset.row === k) row.classList.toggle("rest", rest && !(own && !(RESTS[own.dataset.key] || (() => 0))(o))); // a row with a switch of its own keeps its name
      }
      for (const e of $$("[data-note]", m)) { const t = NOTES[e.dataset.note](o); if (e.textContent !== t) e.textContent = t; e.hidden = !t; }
      if (view && view.sync) view.sync(); if (picking) picking.sync();
    }
    function put(p) { // shown at once, stored right after. What Python answers wins
      Object.assign(o, p); if (DF.useOpts) DF.useOpts({ ...o }); sync(); waiting++;
      return call("set", p).then((r) => { waiting--; if (!waiting) { o = { ...kit.S.opts, ...live }; if (DF.useOpts) DF.useOpts({ ...o }); sync(); } return r; });
    }
    const loud = (p) => { if (DF.sfx.set) DF.sfx.set({ ...o, ...p }); };
    const asCards = () => ({ volume: o.volume * o.review_volume / 100 }); // beside the cards the two volumes multiply
    /* a slider: heard and seen while it moves, stored when it is let go. Holding an arrow key counts as one move */
    const late = {}, live = {}; function settle(k) { if (!late[k]) return; clearTimeout(late[k]); const v = live[k]; delete late[k]; delete live[k]; put({ [k]: v }).then((r) => { if (!r || !TRY[k] || !DF.sfx.try) return; if (k !== "review_volume") return DF.sfx.try(TRY[k]); loud(asCards()); DF.sfx.try("effects"); setTimeout(() => loud(), 1200); }); }
    const flush = () => Object.keys(late).forEach(settle);
    function wire() {
      for (const e of $$("input[type=range]", m)) {
        const k = e.dataset.key, [a, b, step] = rangeOf(k); e.oninput = () => { o[k] = live[k] = +e.value; DF.sfx.tick((e.value - a) / (b - a)); loud(k === "review_volume" ? asCards() : {}); sync(); }; e.onchange = () => { live[k] = o[k]; clearTimeout(late[k]); late[k] = setTimeout(settle, 140, k); };
        e.onkeydown = (q) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[q.key]; if (!d || q.metaKey || q.ctrlKey || q.altKey) return; q.preventDefault(); const v = clamp(d > 0 ? (Math.floor(o[k] / step) + 1) * step : (Math.ceil(o[k] / step) - 1) * step, a, b); if (v === o[k]) return; e.value = v; e.oninput(); e.onchange(); };
      }
      for (const e of $$(".cfg-flip", m)) e.onclick = () => { const k = e.dataset.key, on = !o[k]; if (k === "sound" && on) { DF.soundOn = true; loud({ sound: true }); } (DF.sfx.toggle || DF.sfx.tap)(on); put({ [k]: on }); };
      for (const e of $$(".cfg-pick", m)) {
        const all = $$("[data-v]", e), go = (q) => { DF.sfx.tap(); q.focus(); if (q.getAttribute("aria-checked") !== "true") put({ [e.dataset.key]: q.dataset.v }).then(() => e.dataset.key === "review_corner" && sync()); };
        all.forEach((q, i) => { q.onclick = () => go(q); q.onkeydown = (ev) => { const wide = e.matches(".corners") ? 2 : 1, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[ev.key]; if (!d) return; ev.preventDefault(); go(all[(i + d + all.length) % all.length]); }; });
      }
      const key = $(".cfg-key", m); if (key) recorder(key);
      if ($(".cfg-chips", m)) { $(".choose", m).onclick = pickDecks; const mine = m; call("decks").then((r) => { if (!r || m !== mine) return; learn(r); if (!waiting) o = { ...kit.S.opts, ...live }; sync(); }); }
      const on = (q, fn) => { const e = $(q, m); if (e) e.onclick = () => { DF.sfx.tap(); fn(e); }; };
      on(".save-out", () => call("save_out")); on(".save-in", () => call("save_in")); on(".over", () => call("over")); $$("[data-day]", m).forEach((e) => (e.onclick = () => { DF.sfx.tap(); call("save_back", { day: e.dataset.day }); })); on(".pals", () => kit.friends());
      on(".defaults", (e) => { if (!e.sure) { e.sure = 1; e.textContent = "Really reset?"; e.classList.add("pay"); e.back = setTimeout(() => calmDown(e), 4000); return; } clearTimeout(e.back); calmDown(e); call("set_defaults").then((r) => { if (!r) return; o = { ...kit.S.opts }; if (DF.useOpts) DF.useOpts(kit.S.opts); sync(); kit.toast("Everything here is back as it came."); }); });
    }
    // ---- decks without the scene. Python sends their names only when this page is open, and they are written as text
    const MOST = 500, last = (d) => d.parts[d.parts.length - 1], path = (parts) => parts.join(" > "); let D = null, picking = null; // D: every deck, in Anki's order
    function learn(r) { const names = new Map(r.list.map(([id, name]) => [name, id])), list = r.list.map(([id, name]) => { const parts = name.split("::"); return { id, name, parts, low: name.toLowerCase(), up: parts.slice(0, -1).map((_, i) => names.get(parts.slice(0, i + 1).join("::"))).filter(Boolean) }; }); D = { list, by: new Map(list.map((d) => [d.id, d])), here: r.here }; }
    const cover = (d, set = new Set(o.hide_decks)) => d.up.find((id) => set.has(id)), bare = () => { const set = new Set(o.hide_decks); return D.list.filter((d) => set.has(d.id) && !cover(d, set)); }; // chosen, and not only because of a deck above
    function choose(id, on) {
      const d = D.by.get(id), rest = o.hide_decks.filter((q) => q !== id && !(on && D.by.has(q) && D.by.get(q).up.includes(id))); if (!d || (on && cover(d))) return null; if (on && rest.length >= MOST) { DF.sfx.no(); kit.toast(`${MOST} decks is the most. Choose a deck above them instead.`); return null; }
      (DF.sfx.toggle || DF.sfx.tap)(!on); return put({ hide_decks: on ? [...rest, id] : rest });
    }
    function chips(e, rest) {
      const all = D ? bare() : [], some = all.length > 6 ? all.slice(0, 5) : all, h = D && D.by.get(D.here), more = h && !o.hide_decks.includes(h.id) && !cover(h) ? h : null, esc = kit.esc, b = $(".choose", m), said = $("[data-decks]", m); b.disabled = rest; said.textContent = !D ? "" : all.length ? "You still catch fish there. Only the picture is gone." : "The scene shows with every deck.";
      const key = JSON.stringify([rest, all.length, some.map((d) => d.id), more && more.id]); if (e.was === key) return; const at = e.contains(document.activeElement); e.was = key; e.hidden = !some.length && !more;
      e.innerHTML = some.map((d) => `<button data-off="${d.id}" title="${esc(path(d.parts))}" aria-label="Show it with ${esc(path(d.parts))} again"><span>${esc(last(d))}</span>${pic("x", 2, "#94602c")}</button>`).join("") + (all.length > some.length ? `<button class="all">${all.length - some.length} more</button>` : "") + (more ? `<button class="add" data-on="${more.id}" title="${esc(path(more.parts))}" aria-label="Hide it with ${esc(path(more.parts))}, the deck you used last">${pic("cfg_plus", 2, "#ffeed5")}<span>Hide with ${esc(last(more))}</span></button>` : "");
      for (const q of $$("button", e)) { q.disabled = rest; q.onclick = () => { if (q.dataset.off) choose(+q.dataset.off, false); else if (q.dataset.on) choose(+q.dataset.on, true); else pickDecks(); }; } if (at) b.focus();
    }
    /* the list of all decks takes the place of the page. Escape and Back return to it */
    function pickDecks() {
      if (!D) return; DF.sfx.tap(); flush(); view = null; const pg = $(".cfg-page", m), esc = kit.esc; pg.scrollTop = 0; pg.classList.add("pick");
      pg.innerHTML = `<div class="cfg-top"><button class="df-btn back" aria-label="Back to Beside the cards">${pic("left", 2, "#5a2a14")}Back</button><h3>Not with these decks</h3><button class="df-btn none">Clear</button></div><label class="cfg-find">${pic("cfg_find", 2, "#94602c")}<input type="text" placeholder="Find a deck" aria-label="Find a deck" autocomplete="off" spellcheck="false"></label><div class="cfg-list" role="listbox" aria-multiselectable="true" aria-label="Decks without the scene"></div><p class="cfg-sum" role="status"></p>`;
      const list = $(".cfg-list", pg), find = $("input", pg), sum = $(".cfg-sum", pg), rows = () => $$("[data-deck]", list); let at = null;
      const mark = (q, focus) => { if (at && at.isConnected) at.tabIndex = -1; at = q || null; if (at) { at.tabIndex = 0; if (focus) { at.focus({ preventScroll: true }); at.scrollIntoView({ block: "nearest" }); } } };
      const draw = () => {
        const words = find.value.toLowerCase().split(/[\s:>]+/).filter(Boolean), hit = words.length ? D.list.filter((d) => words.every((x) => d.low.includes(x))) : D.list; list.scrollTop = 0;
        list.innerHTML = hit.map((d) => `<button role="option" tabindex="-1" data-deck="${d.id}" style="--d:${words.length ? 0 : Math.min(5, d.parts.length - 1)}" title="${esc(path(d.parts))}"><i>${pic("check", 2, "#2f9080")}</i><span>${esc(last(d))}</span><small></small></button>`).join("") || `<p>No deck with that name.</p>`; list.flat = words.length > 0; mark(rows()[0]); picking.sync();
      };
      const leave = () => { window.removeEventListener("keydown", key, true); pg.classList.remove("pick"); picking = null; }, back = () => { DF.sfx.tap(); show("cards"); const b = $(".choose", m); b.scrollIntoView({ block: "center" }); b.focus({ preventScroll: true }); };
      const key = (e) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopImmediatePropagation(); if (find.value) { find.value = ""; draw(); find.focus(); } else back(); }; window.addEventListener("keydown", key, true);
      picking = { leave, sync() {
        const set = new Set(o.hide_decks); for (const q of rows()) { const d = D.by.get(+q.dataset.deck), up = cover(d, set), on = set.has(d.id) || !!up, t = up ? `with ${last(D.by.get(up))}` : list.flat && d.parts.length > 1 ? path(d.parts.slice(0, -1)) : "", s = q.lastChild; q.setAttribute("aria-selected", on); q.setAttribute("aria-disabled", !!up); if (s.textContent !== t) s.textContent = t; }
        const n = bare().length; sum.textContent = n ? `Hidden with ${n} ${n === 1 ? "deck" : "decks"} and everything below. You still catch fish there.` : "A deck covers everything below it. You still catch fish there."; $(".none", pg).disabled = !n;
      } };
      list.onclick = (e) => { const q = e.target.closest("[data-deck]"); if (!q) return; mark(q, true); if (q.getAttribute("aria-disabled") === "true") return DF.sfx.no(); choose(+q.dataset.deck, q.getAttribute("aria-selected") !== "true"); };
      list.onkeydown = (e) => { const all = rows(), i = all.indexOf(at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1, PageDown: i + 8, PageUp: i - 8 }[e.key]; if (to == null || i < 0) return; e.preventDefault(); if (e.key === "ArrowUp" && !i) return find.focus(); mark(all[clamp(to, 0, all.length - 1)], true); };
      find.oninput = draw; find.onkeydown = (e) => { if ((e.key === "ArrowDown" || e.key === "Enter") && at) { e.preventDefault(); mark(at, true); } }; $(".back", pg).onclick = back; $(".none", pg).onclick = () => { (DF.sfx.toggle || DF.sfx.tap)(true); put({ hide_decks: o.hide_decks.filter((id) => !D.by.has(id)) }); find.focus(); }; // a strange id may be a deck of another profile
      draw(); find.focus();
    }
    const calmDown = (e) => { e.sure = 0; e.textContent = "Reset settings"; e.classList.remove("pay"); };

    // ---- press the keys you want
    const keys = (e, list) => { const b = $(".keys", e), h = list.length ? list.map((k) => `<kbd>${k}</kbd>`).join("") : "<em>No shortcut</em>"; if (b.innerHTML !== h) b.innerHTML = h; b.setAttribute("aria-label", `Shortcut: ${list.join(" ") || "none"}. Press to change it`); };
    function recorder(e) {
      const inp = $("input", e), words = $("[data-said]", m), say = (t) => (words.textContent = t), usual = "A new one works from your next round of cards."; say(usual);
      const stop = (t = usual) => { if (!e.rec) return; window.removeEventListener("keydown", e.rec, true); window.removeEventListener("keyup", e.up, true); e.rec = e.up = null; e.classList.remove("on"); keys(e, o.hide_key ? keyNames(o.hide_key) : []); say(t); };
      const start = () => {
        if (e.rec) return; e.classList.add("on"); $(".keys", e).innerHTML = "<em>Press the keys</em>"; say("Escape leaves it as it is.");
        e.up = (q) => { if (e.rec && !readKey(q).mods.length) $(".keys", e).innerHTML = "<em>Press the keys</em>"; };
        e.rec = (q) => { // before anything else on the page hears it
          if (q.key === "Tab") { stop(); $(".keys", e).focus(); return; } q.preventDefault(); q.stopImmediatePropagation(); if (q.repeat) return;
          if (q.key === "Escape") { stop(); $(".keys", e).focus(); return; }
          const { mods, key } = readKey(q), all = [...mods, key || ""].filter(Boolean); $(".keys", e).innerHTML = all.length ? keyNames(all.join("+")).map((k) => `<kbd>${k}</kbd>`).join("") + (key ? "" : "<em>...</em>") : "<em>Press the keys</em>"; if (key === "") return;
          if (key === null) { DF.sfx.no(); $(".keys", e).innerHTML = "<em>Press the keys</em>"; return say("Letters, numbers and F1 to F12 work."); } const k = all.join("+");
          if (TAKEN.has(k)) { DF.sfx.no(); return say(`Anki uses ${keyNames(k).join("+")} itself. Try another.`); } o.hide_key = k; stop("Saved. It works from your next round of cards."); $(".keys", e).focus(); DF.sfx.pop(4); put({ hide_key: k });
        };
        window.addEventListener("keydown", e.rec, true); window.addEventListener("keyup", e.up, true); inp.focus(); // a text field, or Anki's own one-letter shortcuts would run instead
      };
      inp.onblur = () => stop(); inp.oninput = () => (inp.value = ""); $(".keys", e).onclick = () => { DF.sfx.tap(); start(); }; $(".no", e).onclick = () => { stop(); DF.sfx.tap(); put({ hide_key: "" }).then(() => say("No shortcut. The switch above still works.")); $(".keys", e).focus(); };
    }

    // ====================================================================== pictures
    /* One more small world, made the first time it is needed and kept: the dock with the radio, the scene beside the cards, the four skies. */
    const world = () => { if (V || !kit.w) return V; try { V = new DF.World(document.createElement("canvas"), "review"); V.radio = makeRadio(V); V.radio.position.set(1.3, .86, .1); V.radio.scale.setScalar(1.2); V.dockG.add(V.radio); } catch (e) { V = null; console.warn("Deckfishing could not draw the settings:", e); } return V; };
    const hour = (sky = o.sky) => { const n = new Date(); return HOURS[sky] || n.getHours() + n.getMinutes() / 60; };
    function shoot(t, w, h, p) { // one picture of it, on V's own canvas
      const S = kit.S; V.setLoc(S.loc); V.setChar(S.char); V.setRod(S.up.rod); V.setHat(S.wear.hat || ""); V.setBob(S.wear.bob || ""); V.setLamp(S.studied); V.radio.visible = !!p.radio; V.cool.visible = !p.radio; V.dockG.visible = V.bob.visible = !p.empty; V.scene.children.forEach((q) => { if (q.isLine) q.visible = !p.empty; });
      if (shoot.w !== w || shoot.h !== h || shoot.top !== p.top || shoot.low !== p.low) { V.frame(p.top, p.low); V.resize(w, h, p.in ? { dockX: (p.low - p.top) / 2 * w / h + p.in } : {}); Object.assign(shoot, { w, h, top: p.top, low: p.low }); } V.setTime(hour(p.sky)); V.pose({ tug: 0, cheer: p.cheer || 0, lid: 0, hi: 0 }, t); const bx = Math.min(V.halfW - 1.9, -V.halfW + 7.5 + (p.in || 0)); V.bob.position.set(bx, V.waveY(bx, t) + Math.sin(t * 1.7) * .03, -.7); V.scene.updateMatrixWorld(); V.castLine(t, .55); V.draw(t); return V.R.domElement;
    }
    const paper = (cv, w, h, k = 2) => { cv.width = w; cv.height = h; cv.style.width = w * k + "px"; cv.style.height = h * k + "px"; const x = cv.getContext("2d"); x.imageSmoothingEnabled = false; return x; };

    /* Sound: the radio on your dock. It plays what you hear, and it goes dark when the sound is off */
    function dock(host) {
      const cv = $("canvas", host), cw = Math.ceil(host.clientWidth / 2), ch = Math.ceil(host.clientHeight / 2); if (!ch) return null; const x = paper(cv, cw, ch), bits = Array.from({ length: 60 }, (_, i) => [(i * 73 + 17) % cw, (i * 41 + 9) % ch, i % 3]), NOTE = ["..nnn", "..n.n", "..n.n", "nnn.n", "nn.nn"].map((r) => [...r]);
      return (t0) => {
        const t = DF.calm ? 20.3 : t0, on = o.sound, loudness = on ? o.volume / 100 : 0, beat = on && !DF.calm ? Math.pow(Math.max(0, Math.sin(t * (o.music ? 7 : 4.4))), 6) * loudness : 0; if (!world()) { x.fillStyle = "#2f9080"; x.fillRect(0, 0, cw, ch); return; }
        V.radio.play(o.volume / 100, on, beat); V.radio.rotation.y = .16; x.drawImage(shoot(t, cw, ch, { top: 4.15, low: -.55, radio: 1, in: 1.2 }), 0, 0);
        if (on && o.ambience === "rain") { x.fillStyle = "#cfe0dc"; for (const [a, b, k] of bits) { const y = (b + t * (90 + k * 20)) % ch, q = (a - y * .3 + cw * 2) % cw; x.fillRect(q | 0, y | 0, 1, 3 + k); } }
        const p = V.project(V.radio.localToWorld(new V.T.Vector3(.1, 1.75, .3))), px = p[0] * cw, py = p[1] * ch; if (on && loudness > .02) for (let i = 0; i < 3; i++) { // notes with music, plain rings of sound without
          const u = (t * .5 + i / 3) % 1; if (u > .25 + loudness * .7) continue; const qx = Math.round(px + (i - 1) * 9 + Math.sin(t * 2 + i * 2) * 3), qy = Math.round(py - 1 - u * 20); x.fillStyle = i % 2 ? "#fbe08a" : "#ffeed5"; if (o.music) NOTE.forEach((r, j) => r.forEach((c, k) => c === "n" && x.fillRect(qx + k, qy + j, 1, 1))); else { x.fillRect(qx, qy, 3, 1); x.fillRect(qx - 1, qy + 1, 1, 1); x.fillRect(qx + 3, qy + 1, 1, 1); }
        }
      };
    }

    /* A little Anki, in the shape of your own window. The review picture and the home picture are both drawn to scale */
    const TOP = 22, FOOT = 26;
    const mock = (kind) => `<div class="cfg-win ${kind} ${dark ? "dark" : ""}" aria-hidden="true"><div class="bar"><span>Decks</span><span>Add</span><span>Browse</span><span>Stats</span><span>Sync</span></div><div class="room">${kind === "review" ? `<div class="qa"><p>Why do otters hold hands?</p><hr><p>So nobody drifts away.</p></div><div class="mini"><canvas></canvas><s></s></div>` : `<div class="lag"><canvas></canvas><u><i></i></u><s></s></div><div class="decks">${[["Anatomy", 12, 40], ["Physiology", 20, 8], ["Biochemistry", 5, 31]].map((d) => `<p><span>${d[0]}</span><i>${d[1]}</i><em>${d[2]}</em></p>`).join("")}</div>`}</div>${kind === "review" ? '<div class="foot"><span>Again</span><span>Hard</span><span>Good</span><span>Easy</span></div>' : ""}</div>`;
    function room(win, foot) { // how large the window is drawn, and how much smaller than the real one
      const all = win.closest(".cfg-two"), max = all.clientWidth - 48 - (all.clientWidth < 520 ? 200 : 260), tall = innerHeight < 640 ? 190 : !foot ? 236 : innerHeight < 860 ? 260 : 330, k = Math.min(max / innerWidth, tall / innerHeight), w = Math.floor(innerWidth * k / 2) * 2, h = Math.floor(innerHeight * k / 2) * 2, r = $(".room", win); win.style.width = w + "px"; win.classList.toggle("tiny", w < 240); r.style.height = h + "px"; return { k: w / innerWidth, w, h };
    }
    function beside(win) {
      let R = room(win, 1); const box = $(".mini", win), cv = $("canvas", box); let x = null, held = null, at = [0, 0], last = 0, cw = 0, ch = 0;
      const place = () => { const w = Math.round(o.review_width * R.k / 2) * 2, h = Math.round(w * .54 / 2) * 2, g = Math.max(4, Math.round(12 * R.k / 2) * 2), room = [R.w - w - 2 * g, R.h - h - 2 * g]; return { w, h, g, room }; };
      const own = { sync() {
        const { w, h, g, room } = place(), s = kit.S.spot, c = o.review_corner; if (cw !== w >> 1 || ch !== h >> 1) { cw = w >> 1; ch = h >> 1; x = paper(cv, cw, ch); box.style.width = w + "px"; box.style.height = h + "px"; last = 0; }
        if (!held) { at = s ? [g + s[0] * room[0], g + s[1] * room[1]] : [g + (/left/.test(c) ? 0 : room[0]), g + (/top/.test(c) ? 0 : room[1])]; box.style.left = Math.round(at[0]) + "px"; box.style.top = Math.round(at[1]) + "px"; }
        const fits = innerWidth >= o.review_width * 1.6 && innerHeight >= o.review_width * .54 * 2.2; box.style.opacity = o.review_scene ? o.review_opacity / 100 * (fits ? 1 : .35) : 0; box.classList.toggle("signs", o.review_signs); $("[data-hint]", m).textContent = !o.review_scene ? "Just you and the cards." : !fits ? "Too large for this window, so it stays hidden." : s ? "You put it here yourself. A corner puts it back." : "Drag it to another corner.";
        win.classList.toggle("off", !o.review_scene);
      }, tick(t) { if (!x || !o.review_scene || (last && t - last < .12)) return; last = t; if (world()) { const k = 3; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(shoot(DF.calm ? 20.3 : t, cw * k, ch * k, { top: 4, low: -1.9 }), 0, 0, cw, ch); } else { x.fillStyle = "#2f9080"; x.fillRect(0, 0, cw, ch); } }, resize() { R = room(win, 1); own.sync(); } };
      box.onpointerdown = (e) => { if (e.button || !o.review_scene) return; held = { x: e.clientX, y: e.clientY, at: [...at] }; box.setPointerCapture(e.pointerId); box.classList.add("held"); };
      box.onpointermove = (e) => { if (!held) return; const { g, room } = place(); at = [0, 1].map((i) => clamp(held.at[i] + (i ? e.clientY - held.y : e.clientX - held.x), g, g + room[i])); box.style.left = Math.round(at[0]) + "px"; box.style.top = Math.round(at[1]) + "px"; };
      box.onpointerup = box.onpointercancel = () => { if (!held) return; const { g, room } = place(), c = (at[1] - g < room[1] / 2 ? "top-" : "bottom-") + (at[0] - g < room[0] / 2 ? "left" : "right"), moved = Math.hypot(at[0] - held.at[0], at[1] - held.at[1]) > 3; held = null; box.classList.remove("held"); if (moved) { DF.sfx.pop(2); kit.S.spot = null; put({ review_corner: c }); } else own.sync(); };
      return own;
    }
    /* Home: your real lagoon, copied from the page behind, so the sky and everybody in it are right */
    function homeView(win) {
      let R = room(win, 0), x = null, last = 0, cw = 0, ch = 0; const lag = $(".lag", win), cv = $("canvas", lag), real = () => $("#df-root .df-stage > canvas"), S = () => (DF.SIZES || { medium: [960, 460] })[o.home_size] || [960, 460], skies = $$(".cfg-pick.skies canvas", m); let todo = [];
      const paint = (c, sky) => { const W = Math.ceil(c.parentNode.clientWidth / 2), H = 36, q = paper(c, W, H); if (world()) { q.drawImage(shoot(20.3, W, H, { top: 6.4, low: -.3, empty: 1, sky }), 0, 0); return; } const [a, b] = { dawn: ["#e98a5c", "#fbd09a"], dusk: ["#e98a5c", "#fbd09a"], night: ["#182140", "#33566a"] }[sky] || ["#feefd6", "#bfe0c8"]; q.fillStyle = a; q.fillRect(0, 0, W, H); q.fillStyle = b; q.fillRect(0, H * .5, W, H); q.fillStyle = "#22715f"; q.fillRect(0, H * .75, W, H); };
      const own = { sync() {
        const [sw, sh] = S(), w = Math.round(Math.min(sw, innerWidth - 32) * R.k / 2) * 2, h = Math.round(sh * R.k / 2) * 2; if (cw !== w >> 1 || ch !== h >> 1) { cw = w >> 1; ch = h >> 1; x = paper(cv, cw, ch); lag.style.width = w + "px"; last = 0; } win.classList.toggle("below", o.home_position === "bottom"); win.classList.toggle("off", !o.home_lagoon); lag.classList.toggle("offer", o.tide_offer); lag.classList.toggle("streak", o.show_streak);
      }, tick(t) { const s = todo.shift(); if (s) paint(...s); if (!x || !kit.w || (last && t - last < .12)) return; last = t; const c = real(); if (!c) return; if (DF.hour !== undefined || own.h !== DF.hour) own.h = DF.hour; kit.w.draw(t); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; const k = Math.max(cw / c.width, ch / c.height), w = cw / k, h = ch / k; x.drawImage(c, 0, (c.height - h) / 2, w, h, 0, 0, cw, ch); }, resize() { R = room(win, 0); own.sync(); own.skies(); }, skies() { todo = skies.map((c, i) => [c, ["clock", "dawn", "day", "dusk", "night"][i]]); while (todo.length) paint(...todo.shift()); } };
      own.skies(); return own;
    }
    function scenery() { // the picture of this page
      const box = $(".cfg-dock", m), win = $(".cfg-win", m); view = null; if (box) { let f = dock(box); view = { tick: (t) => f && f(t), resize: () => (f = dock(box)) }; } else if (win) view = win.classList.contains("review") ? beside(win) : homeView(win);
    }

    // ====================================================================== the box
    function show(id, focus) {
      if (picking) picking.leave(); if (id !== tab) flush(); tab = id; const body = $(".cfg-page", m); body.innerHTML = PAGES[id](); body.setAttribute("aria-labelledby", "cfg-t-" + id); body.scrollTop = 0; $$(".cfg-tray button", m).forEach((b) => { const on = b.dataset.t === id; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
      scenery(); wire(); sync(); if (view && view.tick) view.tick(performance.now() / 1000);
    }
    function open(id) {
      if (kit.modal) closeModal(); const from = document.activeElement, bg = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]; dark = document.documentElement.classList.contains("night-mode") || (+bg[3] !== 0 && +bg[0] + +bg[1] + +bg[2] < 380); o = { ...kit.S.opts }; const first = { ...o };
      m = openModal(`<div class="cfg-box" role="dialog" aria-modal="true" aria-label="Settings"><div class="df-head"><h2 class="df-tab">${pic("gear")}Settings</h2><span class="sp"></span><i class="cfg-grip"></i><span class="sp"></span><button class="df-x" aria-label="Close">${pic("x")}</button></div><div class="cfg-case"><div class="cfg-tray" role="tablist" aria-label="Settings" aria-orientation="vertical">${TRAYS.map(([k, n, i]) => `<button role="tab" id="cfg-t-${k}" data-t="${k}" aria-controls="cfg-page">${pic(i, 4)}<span>${n}</span></button>`).join("")}</div><div class="cfg-in"><div class="cfg-page" id="cfg-page" role="tabpanel" tabindex="-1"></div></div></div></div>`, "cfg");
      { pic("cfg_bob"); pic("cfg_bob", 2, "#f4b52e"); const a = kit.pics.cfg_bob.cv, y = kit.pics["cfg_bob#f4b52e"].cv, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = a.width; c.height = a.height; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) x.drawImage(y, i, j); x.drawImage(a, 0, 0); m.style.setProperty("--bob", `url(${a.toDataURL()})`); m.style.setProperty("--bobf", `url(${c.toDataURL()})`); }
      const mine = m; $(".df-x", m).onclick = () => { DF.sfx.tap(); closeModal(); };
      $$(".cfg-tray button", m).forEach((b, i, all) => { b.onclick = () => { DF.sfx.tap(); if (b.dataset.t !== tab || picking) show(b.dataset.t, 1); }; b.onkeydown = (e) => { const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (to == null) return; e.preventDefault(); DF.sfx.tap(); show(all[(to + all.length) % all.length].dataset.t, 1); }; });
      m.key = (e) => { // Tab goes round inside the box
        if (e.key !== "Tab") return; const all = $$("button, input", mine).filter((q) => !q.disabled && q.tabIndex >= 0 && q.offsetWidth), i = all.indexOf(document.activeElement), to = e.shiftKey ? (i <= 0 ? all.length - 1 : -1) : i < 0 || i === all.length - 1 ? 0 : -1; if (to >= 0) { e.preventDefault(); all[to].focus(); }
      };
      const fit = () => view && view.resize && view.resize(); let wait = 0; const resized = () => { clearTimeout(wait); wait = setTimeout(fit, 80); }; window.addEventListener("resize", resized); m.tick = (t) => view && view.tick(t);
      m.gone = () => { // closed in any way: store what is still moving, and draw Anki's page again if something on it has to move
        if (picking) picking.leave(); m = null; flush(); clearTimeout(wait); window.removeEventListener("resize", resized); view = null; if (from && from.isConnected && from.focus) from.focus({ preventScroll: true });
        if (["home_lagoon", "home_position", "motion"].some((k) => first[k] !== o[k])) call("reload");
      };
      show(TRAYS.some((t) => t[0] === id) ? id : tab, 1);
    }
    if (window.DF_OPEN) { const id = window.DF_OPEN; window.DF_OPEN = null; (function soon(n) { if (kit.S) open(id); else if (n) setTimeout(soon, 60, n - 1); })(200); } // "Settings..." in the menu of the scene
    return { open, get debug() { return { V, o, tab }; } };
  };
})();
