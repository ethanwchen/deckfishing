/* The player's options, before anything is drawn. Python (settings.py) owns them: the home page gets them as DF_OPTS, the
   review box gets `motion` in its address and the rest with every state. DF.opts is always the newest set. */
(function () {
  const DF = window.DF = window.DF || {}, HOURS = { dawn: 6.5, day: 12, dusk: 18.6, night: 23 };
  DF.opts = window.DF_OPTS || { motion: new URLSearchParams(location.search).get("motion") || "auto" };
  /* Little movement: the player's choice, or else the computer's. Read once per page, so changing it loads the page again. */
  DF.calm = DF.opts.motion === "calm" || (DF.opts.motion !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  document.documentElement.classList.toggle("df-calm", DF.calm);
  /* Milliseconds between frames. */
  DF.pace = () => (DF.opts.power === "saver" ? 62 : 30);
  let sky = "clock";
  DF.useOpts = function (o) { if (!o) return; DF.opts = o; if (o.sky !== sky) DF.hour = HOURS[sky = o.sky]; if (DF.sfx && DF.sfx.set) DF.sfx.set(o); };
  if (window.DF_OPTS) DF.useOpts(DF.opts);
})();
