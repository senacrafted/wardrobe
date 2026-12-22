/* Turns a camera photo into a small picture, cuts out a plain background, and guesses the color. */
var Photo = (function () {
  'use strict';
  var WORK = 1000, KEEP = 640;

  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Before iOS 13.4 Safari ignores the "which way is up" note in photos, so read it ourselves.
  function jpegInfo(buf) {
    var v = new DataView(buf), p = 2, len, m, o = 1, w = 0, i, t, le, n, base;
    try {
      if (v.getUint16(0) !== 0xFFD8) return { o: 1, w: 0 };
      while (p + 4 < v.byteLength) {
        m = v.getUint16(p); len = v.getUint16(p + 2);
        if (m === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) {
          t = p + 10; le = v.getUint16(t) === 0x4949; base = t + v.getUint32(t + 4, le); n = v.getUint16(base, le);
          for (i = 0; i < n; i++) if (v.getUint16(base + 2 + i * 12, le) === 0x0112) o = v.getUint16(base + 2 + i * 12 + 8, le);
        }
        if (m >= 0xFFC0 && m <= 0xFFC3) { w = v.getUint16(p + 7); break; }
        if (m === 0xFFDA || (m & 0xFF00) !== 0xFF00) break;
        p += 2 + len;
      }
    } catch (e) { /* damaged header: treat as upright */ }
    return { o: o >= 1 && o <= 8 ? o : 1, w: w };
  }

  function load(file, cb) {
    var r = new FileReader();
    r.onerror = function () { cb(new Error('That photo could not be read.')); };
    r.onload = function () {
      var info = jpegInfo(r.result), URL_ = window.URL || window.webkitURL, url = URL_.createObjectURL(file), img = new Image();
      img.onerror = function () { URL_.revokeObjectURL(url); cb(new Error('That file is not a photo this iPad can open.')); };
      img.onload = function () {
        var o = info.o, self = 'imageOrientation' in document.documentElement.style;
        if (o >= 5 && info.w && img.naturalWidth !== img.naturalHeight) self = img.naturalWidth !== info.w;
        if (self) o = 1;
        var k = Math.min(1, WORK / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        var c = o >= 5 ? canvas(h, w) : canvas(w, h), g = c.getContext('2d');
        if (o === 2) g.transform(-1, 0, 0, 1, w, 0); else if (o === 3) g.transform(-1, 0, 0, -1, w, h);
        else if (o === 4) g.transform(1, 0, 0, -1, 0, h); else if (o === 5) g.transform(0, 1, 1, 0, 0, 0);
        else if (o === 6) g.transform(0, 1, -1, 0, h, 0); else if (o === 7) g.transform(0, -1, -1, 0, h, w);
        else if (o === 8) g.transform(0, -1, 1, 0, 0, w);
        g.drawImage(img, 0, 0, w, h);
        URL_.revokeObjectURL(url);
        cb(null, c);
      };
      img.src = url;
    };
    r.readAsArrayBuffer(file);
  }

  function dist(d, i, r, g, b) { var x = d[i] - r, y = d[i + 1] - g, z = d[i + 2] - b; return Math.sqrt(2 * x * x + 4 * y * y + 3 * z * z) / 3; }

  // Crop to what is visible. Returns null if next to nothing is left.
  function trim(cv) {
    var w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0, x, y, o;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 12 || y1 - y0 < 12) return null;
    o = canvas(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(cv, -x0, -y0); return o;
  }
  // Newer phones and some shops deliver pictures that are already cut out.
  function isCut(cv) {
    var w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
    return [0, w - 1, (h - 1) * w, h * w - 1].filter(function (p) { return d[p * 4 + 3] < 20; }).length >= 2;
  }
  // A loose loop drawn by finger. The exact edge is found inside it; if that is unclear, the loop itself is the edge.
  function trace(cv, pts, strength) {
    if (!last || last.src !== cv || last.pts !== pts) { last = Cut.prepare(cv, pts); last.pts = pts; }
    var r = Cut.run(last, strength || 0) || Cut.run(last, -1); return r && trim(r.canvas);
  }
  function fromData(url, cb) { var i = new Image(); i.onload = function () { var c = canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); cb(c); }; i.src = url; }

  // Flood in from the edges over anything close to the edge color. Returns null if the background is too busy.
  // The tolerance follows how even the backdrop is, so a white shirt on a clean white backdrop is not eaten away.
  // With "careful", a result with a hole through the body of the piece is refused and the original is kept.
  function flood(src, careful) {
    var w = src.width, h = src.height, c = canvas(w, h), g = c.getContext('2d'), im, d, edge = [], i, x, y, p, q, k;
    g.drawImage(src, 0, 0); im = g.getImageData(0, 0, w, h); d = im.data;
    for (x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x);
    for (y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
    function mid(o) { var a = edge.map(function (e) { return d[e * 4 + o]; }).sort(function (m, n) { return m - n; }); return a[a.length >> 1]; }
    var R = mid(0), G = mid(1), B = mid(2), near = 0;
    for (i = 0; i < edge.length; i++) if (dist(d, edge[i] * 4, R, G, B) < 42) near++;
    if (near / edge.length < 0.6) return null;
    var spread = edge.map(function (e) { return dist(d, e * 4, R, G, B); }).sort(function (m, n) { return m - n; })[Math.floor(edge.length * 0.8)];
    var tol = Math.max(7, Math.min(26, 6 + spread * 2)), shadows = Math.min(R, G, B) < 236;

    var gone = new Uint8Array(w * h), stack = [], removed = 0;
    function visit(n, from) {
      if (gone[n]) return;
      var a = n * 4;
      // Close to the backdrop, or a soft shadow: a small step from its neighbour and not too far overall.
      if (dist(d, a, R, G, B) < tol || (shadows && from >= 0 && dist(d, a, R, G, B) < 60 && dist(d, a, d[from * 4], d[from * 4 + 1], d[from * 4 + 2]) < 5)) {
        gone[n] = 1; removed++; stack.push(n);
      }
    }
    for (i = 0; i < edge.length; i++) visit(edge[i], -1);
    while (stack.length) {
      p = stack.pop(); x = p % w; y = (p - x) / w;
      if (x > 0) visit(p - 1, p); if (x < w - 1) visit(p + 1, p);
      if (y > 0) visit(p - w, p); if (y < h - 1) visit(p + w, p);
    }
    if (removed / (w * h) > 0.95 || removed / (w * h) < 0.05) return null;

    var x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      p = y * w + x;
      if (gone[p]) { d[p * 4 + 3] = 0; continue; }
      k = 0;
      if (x > 0 && gone[p - 1]) k++; if (x < w - 1 && gone[p + 1]) k++;
      if (y > 0 && gone[p - w]) k++; if (y < h - 1 && gone[p + w]) k++;
      if (k >= 3) { d[p * 4 + 3] = 0; continue; }
      if (k) d[p * 4 + 3] = 130;
      else { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 - x0 < 12 || y1 - y0 < 12) return null;
    if (careful) {
      var bw = x1 - x0, bh = y1 - y0, all = 0, open = 0;
      for (y = Math.round(y0 + bh * 0.25); y < y0 + bh * 0.6; y += 3) for (x = Math.round(x0 + bw * 0.38); x < x0 + bw * 0.62; x += 3) { all++; if (gone[y * w + x]) open++; }
      if (open / all > 0.2) return null;
    }
    g.putImageData(im, 0, 0);
    var out = canvas(x1 - x0 + 1, y1 - y0 + 1);
    out.getContext('2d').drawImage(c, -x0, -y0);
    return out;
  }

  // strength comes from the slider. Without it, a result with a hole through the body of the piece is refused.
  var last = null;
  function cutout(src, careful, strength) {
    if (isCut(src)) return trim(src);
    if (!last || last.src !== src || last.pts) last = Cut.prepare(src);
    var r = Cut.run(last, strength || 0);
    if (r && careful && holed(r)) r = null;
    return r ? trim(r.canvas) : strength ? null : flood(src, careful);
  }
  function holed(r) {
    var x, y, x0 = r.w, y0 = r.h, x1 = 0, y1 = 0, all = 0, open = 0;
    for (y = 0; y < r.h; y++) for (x = 0; x < r.w; x++) if (r.mask[y * r.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (y = Math.round(y0 + (y1 - y0) * 0.25); y < y0 + (y1 - y0) * 0.6; y++) for (x = Math.round(x0 + (x1 - x0) * 0.38); x < x0 + (x1 - x0) * 0.62; x++) { all++; if (!r.mask[y * r.w + x]) open++; }
    return open / all > 0.2;
  }

  // Each visible pixel near the middle votes for the closest named color.
  function guessColor(cv, isCut) {
    var w = cv.width, h = cv.height, m = isCut ? 0.08 : 0.28, d = cv.getContext('2d').getImageData(0, 0, w, h).data, votes = {}, best = 'grey', x, y, i, j, c, e, bd, bid;
    var pal = Engine.COLORS.filter(function (q) { return q.id !== 'gold' && q.id !== 'silver'; }).map(function (q) {
      var n = parseInt(q.hex.slice(1), 16); return { id: q.id, r: n >> 16, g: n >> 8 & 255, b: n & 255 };
    });
    for (y = Math.floor(h * m); y < h * (1 - m); y += 6) for (x = Math.floor(w * m); x < w * (1 - m); x += 6) {
      i = (y * w + x) * 4; if (d[i + 3] < 200) continue;
      bd = 1e9;
      for (j = 0; j < pal.length; j++) { c = pal[j]; e = dist(d, i, c.r, c.g, c.b); if (e < bd) { bd = e; bid = c.id; } }
      votes[bid] = (votes[bid] || 0) + 1;
    }
    for (i in votes) if (votes[i] > (votes[best] || 0)) best = i;
    return best;
  }

  // Color changes, each from -100 to 100. Pure black and pure white stay put when only the brightness changes.
  function tune(d, a) {
    var g = Math.pow(2, -(a.bright || 0) / 100), c = 1 + (a.contrast || 0) / 100 * 0.7, s = 1 + (a.sat || 0) / 100, w = (a.warm || 0) / 100 * 0.16, i, v, lut = [[], [], []], r, q, b, l;
    for (i = 0; i < 256; i++) { v = (255 * Math.pow(i / 255, g) - 128) * c + 128; lut[0].push(v * (1 + w)); lut[1].push(v); lut[2].push(v * (1 - w)); }
    for (i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue; r = lut[0][d[i]]; q = lut[1][d[i + 1]]; b = lut[2][d[i + 2]]; l = 0.299 * r + 0.587 * q + 0.114 * b;
      d[i] = l + (r - l) * s; d[i + 1] = l + (q - l) * s; d[i + 2] = l + (b - l) * s;
    }
  }
  function crop(cv, r) { var o = canvas(Math.max(1, Math.round(cv.width * r.w)), Math.max(1, Math.round(cv.height * r.h))); o.getContext('2d').drawImage(cv, -Math.round(cv.width * r.x), -Math.round(cv.height * r.y)); return o; }

  function pack(cv, isCut, size, look) {
    var k = Math.min(1, (size || KEEP) / Math.max(cv.width, cv.height)), c = canvas(Math.max(1, Math.round(cv.width * k)), Math.max(1, Math.round(cv.height * k)));
    var g = c.getContext('2d'), im; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, c.width, c.height);
    if (look && (look.bright || look.contrast || look.sat || look.warm)) { im = g.getImageData(0, 0, c.width, c.height); tune(im.data, look); g.putImageData(im, 0, 0); }
    return { photo: isCut ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9), ratio: c.width / c.height, cut: !!isCut };
  }
  return { load: load, cutout: cutout, guessColor: guessColor, pack: pack, trace: trace, crop: crop, tune: tune, fromData: fromData };
})();
