/* The look: one small palette for the whole game, and helpers for the pixel sprites made from it. */
(function () {
  const DF = window.DF;
  const PAL = DF.PAL = ("feefd6 ecd0a0 d3a160 b07736 7a4a20 612811 481f0f 591114 a81224 c8302a dc6426 e6980f f3bf3a fbe08a 565a0c 72750f 8c8f1c a49f2e 8fa070 5c8760 44562e 31452a " +
    "0f4a48 1f7060 2c9179 7cc9a6 bfe0c8 161e2c 232a4e 2f4a7c 4a7f9c 9cc3c8 dfe9dc 40243f 6e3f82 a880b4 d9808c f2c0b4 b84a78 3a3a40 6c6864 a4988c cfc3b0 fffaf0 10131c " +
    "7fe6d2 70c8d0 0c2c3c 4a57b0 7f8ad8 c86a62 f0986a f8c39a 164f5e 3f7f96 8a3a1c").split(" ").map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const memo = new Map();
  /* The palette color closest to this one. */
  DF.snap = function (r, g, b) {
    const k = (r >> 2) << 12 | (g >> 2) << 6 | b >> 2; let v = memo.get(k); if (v) return v; let best = 1e9;
    for (const p of PAL) { const dr = r - p[0], dg = g - p[1], db = b - p[2], m = (r + p[0]) / 512, d = (2 + m) * dr * dr + 4 * dg * dg + (3 - m) * db * db; if (d < best) { best = d; v = p; } } memo.set(k, v); return v;
  };
  DF.pixelShade = function (cv, col) { const o = document.createElement("canvas"); o.width = cv.width; o.height = cv.height; const c = o.getContext("2d"); c.drawImage(cv, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = col; c.fillRect(0, 0, o.width, o.height); o.unit = cv.unit; return o; };
  /* The part of a sprite that has pixels in it: [x, y, width, height]. */
  DF.bounds = function (cv) { if (cv.bb) return cv.bb; const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let a = cv.width, b = cv.height, x1 = 0, y1 = 0; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]) { if (x < a) a = x; if (x > x1) x1 = x; if (y < b) b = y; if (y > y1) y1 = y; } return (cv.bb = [a, b, x1 - a + 1, y1 - b + 1]); };
})();
