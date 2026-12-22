/* Background removal. Learns the colors of the backdrop from the picture's edges and the colors of the piece from
   the middle, then finds the cleanest outline between them (a convex version of "GrabCut"). Runs on the device.
   strength goes from -1 (remove less) to 1 (remove more, shadows and in-between colors included). */
var Cut = (function () {
  'use strict';
  var SIZE = 220;
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function lin(v) { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }
  var LIN = []; for (var q = 0; q < 256; q++) LIN.push(lin(q));
  function f(t) { return t > 0.008856 ? Math.pow(t, 1 / 3) : 7.787 * t + 16 / 116; }
  function toLab(d, n) {
    var o = new Float32Array(n * 3), i, r, g, b, x, y, z;
    for (i = 0; i < n; i++) {
      r = LIN[d[i * 4]]; g = LIN[d[i * 4 + 1]]; b = LIN[d[i * 4 + 2]];
      x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505); y = f(0.2126 * r + 0.7152 * g + 0.0722 * b); z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
      o[i * 3] = 116 * y - 16; o[i * 3 + 1] = 500 * (x - y); o[i * 3 + 2] = 200 * (y - z);
    }
    return o;
  }
  // k-means with a spread per cluster. Always starts the same way, so the same photo gives the same result.
  function model(lab, idx, k) {
    var c = [], i, j, n, p, best, bd, e, it, s, far, step = Math.max(1, Math.floor(idx.length / 3000)), pts = [];
    for (i = 0; i < idx.length; i += step) pts.push(idx[i] * 3);
    if (!pts.length) return [];
    function d2(a, m) { var x = lab[a] - m[0], y = lab[a + 1] - m[1], z = lab[a + 2] - m[2]; return x * x + y * y + z * z; }
    c.push([lab[pts[0]], lab[pts[0] + 1], lab[pts[0] + 2]]);
    while (c.length < k) {
      // The next start is a far point, but not the very farthest, which is often a speck.
      far = pts.map(function (a) { return [Math.min.apply(null, c.map(function (m) { return d2(a, m); })), a]; }).sort(function (a, b) { return b[0] - a[0]; })[Math.floor(pts.length * 0.03)];
      if (far[0] < 9) break; c.push([lab[far[1]], lab[far[1] + 1], lab[far[1] + 2]]);
    }
    for (it = 0; it < 8; it++) {
      s = c.map(function () { return [0, 0, 0, 0, 0, 0, 0]; });
      for (i = 0; i < pts.length; i++) {
        p = pts[i]; bd = 1e9; for (j = 0; j < c.length; j++) { e = d2(p, c[j]); if (e < bd) { bd = e; best = j; } }
        n = s[best]; n[0]++; for (j = 0; j < 3; j++) { n[1 + j] += lab[p + j]; n[4 + j] += lab[p + j] * lab[p + j]; }
      }
      c = c.map(function (m, a) { return s[a][0] ? [s[a][1] / s[a][0], s[a][2] / s[a][0], s[a][3] / s[a][0]] : m; });
    }
    return c.map(function (m, a) {
      var w = s[a][0] / pts.length, v = [0, 1, 2].map(function (j) { return s[a][0] ? Math.max(j ? 2.5 : 4, s[a][4 + j] / s[a][0] - m[j] * m[j]) : 4; });
      return { m: m, v: v, w: w };
    }).filter(function (g) { return g.w > 0.004; });
  }
  function ready(gs) { return gs.map(function (g) { return [g.m[0], g.m[1], g.m[2], 0.5 / g.v[0], 0.5 / g.v[1], 0.5 / g.v[2], Math.log(g.w) - 0.5 * Math.log(g.v[0] * g.v[1] * g.v[2])]; }); }
  function score(lab, i, gs) {
    var b = -1e9, j, g, x, y, z, e;
    for (j = 0; j < gs.length; j++) { g = gs[j]; x = lab[i] - g[0]; y = lab[i + 1] - g[1]; z = lab[i + 2] - g[2]; e = g[6] - x * x * g[3] - y * y * g[4] - z * z * g[5]; if (e > b) b = e; }
    return Math.max(b, -40);
  }

  // A piece that runs off the picture puts its own color on the edge. Colors much more common in the middle are not backdrop.
  function onlyBackdrop(p, gs) {
    var gs2 = ready(gs), n = gs.map(function () { return 0; }), all = 0, x, y, i, j, b, e, left = 1, out = gs.slice();
    for (y = Math.round(p.h * 0.25); y < p.h * 0.75; y += 2) for (x = Math.round(p.w * 0.25); x < p.w * 0.75; x += 2) { b = -1e9; for (i = 0; i < gs2.length; i++) { e = score(p.lab, (y * p.w + x) * 3, [gs2[i]]); if (e > b) { b = e; j = i; } } all++; if (b > -14) n[j]++; }
    gs.map(function (g, a) { return { g: g, r: n[a] / all / g.w }; }).sort(function (a, c) { return c.r - a.r; }).forEach(function (o) { if (o.r > 1.4 && left - o.g.w >= 0.4) { left -= o.g.w; out.splice(out.indexOf(o.g), 1); } });
    return out;
  }

  // Everything that does not depend on the slider is prepared once per photo.
  // outline: a loop drawn by finger, as fractions. Everything outside it is certainly backdrop.
  function prepare(src, outline) {
    var k = Math.min(1, SIZE / Math.max(src.width, src.height)), w = Math.max(8, Math.round(src.width * k)), h = Math.max(8, Math.round(src.height * k)), c = canvas(w, h), g = c.getContext('2d'), n = w * h, x, y, i, d;
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); d = g.getImageData(0, 0, w, h).data;
    var p = { src: src, w: w, h: h, rgb: d, lab: toLab(d, n), x: null }, rim = [], b = Math.max(2, Math.round(Math.min(w, h) * 0.035)), sum = 0, cnt = 0, e;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (x < b || y < b || x >= w - b || y >= h - b) rim.push(y * w + x);
    if (outline) {
      var oc = canvas(w, h), og = oc.getContext('2d'), od; og.beginPath(); outline.forEach(function (q, a) { og[a ? 'lineTo' : 'moveTo'](q[0] * w, q[1] * h); }); og.closePath(); og.fill(); od = og.getImageData(0, 0, w, h).data;
      p.inside = new Uint8Array(n); rim = []; p.area = 0; for (i = 0; i < n; i++) if (od[i * 4 + 3] > 127) { p.inside[i] = 1; p.area++; }
      // Learn from a band just outside the loop, which looks most like what is left inside it.
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (!p.inside[i]) { for (e = 2; e < 15; e += 4) if ((x >= e && p.inside[i - e]) || (x + e < w && p.inside[i + e]) || (y >= e && p.inside[i - e * w]) || (y + e < h && p.inside[i + e * w])) { rim.push(i); break; } } }
    }
    p.bg = model(p.lab, rim, 6); if (!outline) p.bg = onlyBackdrop(p, p.bg);
    p.wx = new Float32Array(n); p.wy = new Float32Array(n);
    function gap(a, z) { a *= 3; z *= 3; var l = p.lab, r = l[a] - l[z], s = l[a + 1] - l[z + 1], t = l[a + 2] - l[z + 2]; return r * r + s * s + t * t; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; if (x < w - 1) { e = p.wx[i] = gap(i, i + 1); sum += e; cnt++; } if (y < h - 1) { e = p.wy[i] = gap(i, i + w); sum += e; cnt++; } }
    var beta = 1 / (2 * sum / cnt + 2);
    for (i = 0; i < n; i++) { p.wx[i] = 0.4 + 5 * Math.exp(-beta * p.wx[i]); p.wy[i] = 0.4 + 5 * Math.exp(-beta * p.wy[i]); }
    return p;
  }

  // Smallest outline that fits the color evidence. c below zero pulls towards the piece.
  function solve(p, c, rounds) {
    var w = p.w, h = p.h, n = w * h, x = p.x || new Float32Array(n), xb = new Float32Array(x), px = new Float32Array(n), py = new Float32Array(n), t = 0.35, it, i, a, b, v, o;
    for (it = 0; it < rounds; it++) {
      for (b = 0, i = 0; b < h; b++) for (a = 0; a < w; a++, i++) {
        if (a < w - 1) { v = px[i] + t * (xb[i + 1] - xb[i]) * 6; o = p.wx[i]; px[i] = v > o ? o : v < -o ? -o : v; }
        if (b < h - 1) { v = py[i] + t * (xb[i + w] - xb[i]) * 6; o = p.wy[i]; py[i] = v > o ? o : v < -o ? -o : v; }
      }
      for (b = 0, i = 0; b < h; b++) for (a = 0; a < w; a++, i++) {
        v = -px[i] - py[i]; if (a) v += px[i - 1]; if (b) v += py[i - w];
        o = x[i]; v = o - t / 6 * (v + c[i]); v = v < 0 ? 0 : v > 1 ? 1 : v; x[i] = v; xb[i] = 2 * v - o;
      }
    }
    p.x = x; return x;
  }

  function mask(p, strength) {
    var n = p.w * p.h, w = p.w, h = p.h, i, r, x, y, far = new Float32Array(n), fg = [], bgIdx, c = new Float32Array(n), m = new Uint8Array(n), bg, fm, s = strength || 0, sorted, cut, dx, dy;
    // Shadows: the backdrop's own colors, but darker. How freely they count as backdrop follows the slider.
    function withShadow(gs) {
      var z = 0.03 * Math.pow(20, s);
      return ready(gs.concat(gs.filter(function (g) { return g.w > 0.05; }).map(function (g) { var l = 9 + 6 * Math.max(0, s); return { m: [Math.max(4, g.m[0] - l), g.m[1], g.m[2]], v: [l * l * 0.6, g.v[1] + 4, g.v[2] + 4], w: g.w * z }; })));
    }
    bg = withShadow(p.bg);
    for (y = 0, i = 0; y < h; y++) for (x = 0; x < w; x++, i++) { dx = (x / w - 0.5) * 2; dy = (y / h - 0.5) * 2; far[i] = -score(p.lab, i * 3, bg) * Math.max(0.15, 1.15 - 0.75 * (dx * dx + dy * dy)); }
    if (p.inside) for (i = 0; i < n; i++) if (!p.inside[i]) far[i] = -1;
    sorted = Array.prototype.slice.call(far).filter(function (v, a) { return a % 5 === 0 && v >= 0; }).sort(function (a, b) { return a - b; });
    cut = Math.max(sorted[Math.floor(sorted.length * (p.inside ? 0.4 : 0.6))], Math.min(9, sorted[Math.floor(sorted.length * 0.93)]));
    for (i = 0; i < n; i++) if (far[i] >= cut) fg.push(i);
    p.x = null;
    for (r = 0; r < 3; r++) {
      if (fg.length < n * 0.01) return null;
      fm = ready(model(p.lab, fg, 5));
      for (i = 0; i < n; i++) { x = score(p.lab, i * 3, bg) - score(p.lab, i * 3, fm); c[i] = (x > 7 ? 7 : x < -7 ? -7 : x) + s * 2.4 - (p.inside ? 0.8 : 0); }
      // The outermost rim is backdrop unless the color clearly says otherwise.
      if (p.inside) { for (i = 0; i < n; i++) if (!p.inside[i]) c[i] = 60; }
      else for (x = 0; x < w; x++) { c[x] += 3; c[n - 1 - x] += 1.5; } if (!p.inside) for (y = 0; y < h; y++) { c[y * w] += 3; c[y * w + w - 1] += 3; }
      solve(p, c, r < 2 ? 70 : 160);
      fg = []; bgIdx = []; for (i = 0; i < n; i++) if (p.x[i] > 0.5) fg.push(i); else bgIdx.push(i);
      if (r < 2 && !p.inside && bgIdx.length > n * 0.05) bg = withShadow(model(p.lab, bgIdx, 7));
    }
    for (i = 0; i < n; i++) m[i] = p.x[i] > 0.5 ? 1 : 0;
    tidy(m, w, h, s > 0.7 ? 0.01 : 0.045);
    return m;
  }
  // Drops loose specks and closes pinholes. Pairs of shoes and bag handles survive.
  function tidy(m, w, h, hole) {
    var n = w * h, id = new Int32Array(n), list = [null], i, a, st, size, v, rim, x, big = 0;
    for (i = 0; i < n; i++) if (!id[i]) {
      v = m[i]; st = [i]; id[i] = list.length; size = 0; rim = false;
      while (st.length) {
        a = st.pop(); size++; x = a % w; if (!x || x === w - 1 || a < w || a >= n - w) rim = true;
        if (x && !id[a - 1] && m[a - 1] === v) { id[a - 1] = id[i]; st.push(a - 1); } if (x < w - 1 && !id[a + 1] && m[a + 1] === v) { id[a + 1] = id[i]; st.push(a + 1); }
        if (a >= w && !id[a - w] && m[a - w] === v) { id[a - w] = id[i]; st.push(a - w); } if (a < n - w && !id[a + w] && m[a + w] === v) { id[a + w] = id[i]; st.push(a + w); }
      }
      list.push({ v: v, size: size, rim: rim }); if (v && size > big) big = size;
    }
    for (i = 0; i < n; i++) { a = list[id[i]]; if (a.v && a.size < big * (a.rim ? 0.25 : 0.06)) m[i] = 0; if (!a.v && !a.rim && a.size < big * hole) m[i] = 1; }
  }

  // Carries the small outline over to the full photo, with soft edges and without a rim of backdrop color.
  function apply(p, m) {
    var w = p.w, h = p.h, n = w * h, W = p.src.width, H = p.src.height, o = canvas(W, H), g = o.getContext('2d'), im, d, soft = new Float32Array(n), F = new Float32Array(n * 3), B = new Float32Array(n * 3), x, y, i, a, b, j, k, s, cnt, fs, bs, X, Y, u, v, x0, y0, t, l, al, col;
    g.drawImage(p.src, 0, 0); im = g.getImageData(0, 0, W, H); d = im.data;
    for (y = 0, i = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
      s = 0; cnt = 0; for (b = -1; b < 2; b++) for (a = -1; a < 2; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) { s += m[i + b * w + a]; cnt++; }
      soft[i] = s / cnt;
    }
    for (y = 0, i = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
      s = false; for (b = -2; b < 3 && !s; b += 2) for (a = -2; a < 3; a += 2) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && soft[i + b * w + a] > 0 && soft[i + b * w + a] < 1) s = true;
      if (!s) continue; fs = bs = 0;
      for (b = -4; b < 5; b++) for (a = -4; a < 5; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) {
        j = i + b * w + a; if (soft[j] === 1) { fs++; for (k = 0; k < 3; k++) F[i * 3 + k] += p.rgb[j * 4 + k]; } else if (!soft[j]) { bs++; for (k = 0; k < 3; k++) B[i * 3 + k] += p.rgb[j * 4 + k]; }
      }
      for (k = 0; k < 3; k++) { F[i * 3 + k] = fs ? F[i * 3 + k] / fs : -1; B[i * 3 + k] = bs ? B[i * 3 + k] / bs : -1; }
    }
    for (Y = 0; Y < H; Y++) for (X = 0; X < W; X++) {
      u = Math.min(w - 1.001, Math.max(0, (X + 0.5) * w / W - 0.5)); v = Math.min(h - 1.001, Math.max(0, (Y + 0.5) * h / H - 0.5)); x0 = u | 0; y0 = v | 0; i = y0 * w + x0; u -= x0; v -= y0;
      s = (soft[i] * (1 - u) + soft[i + 1] * u) * (1 - v) + (soft[i + w] * (1 - u) + soft[i + w + 1] * u) * v; k = (Y * W + X) * 4;
      if (s >= 0.985) continue; if (s <= 0.015) { d[k + 3] = 0; continue; }
      j = ((v > 0.5 ? i + w : i) + (u > 0.5 ? 1 : 0)) * 3; al = (s - 0.5) * 3 + 0.5;
      if (F[j] >= 0 && B[j] >= 0) {
        l = 0; t = 0; for (a = 0; a < 3; a++) { b = F[j + a] - B[j + a]; l += b * b; t += (d[k + a] - B[j + a]) * b; }
        if (l > 700) al = 0.7 * (t / l) + 0.3 * al; al = (al - 0.5) * 1.5 + 0.45;
      }
      al = al < 0 ? 0 : al > 1 ? 1 : al;
      if (al < 0.98 && F[j] >= 0) for (a = 0; a < 3; a++) { col = d[k + a] * al + F[j + a] * (1 - al); d[k + a] = col; }
      d[k + 3] = Math.round(d[k + 3] * al);
    }
    g.putImageData(im, 0, 0); return o;
  }
  function run(p, strength) {
    var m = p.inside && strength <= -0.95 ? p.inside : mask(p, strength), i, s = 0; if (!m) return null;
    for (i = 0; i < m.length; i++) s += m[i]; if (p.inside && s < p.area * 0.35) return null; s /= m.length;
    return s < 0.015 || s > 0.94 ? null : { canvas: apply(p, m), mask: m, w: p.w, h: p.h };
  }
  return { prepare: prepare, run: run };
})();
