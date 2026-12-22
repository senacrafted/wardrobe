/* Turns a camera photo into a small picture, cuts out a plain background, and guesses the color. */
var Photo = (function () {
  'use strict';
  var WORK = 480;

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

  // Flood in from the edges over anything close to the edge color. Returns null if the background is too busy.
  function cutout(src) {
    var w = src.width, h = src.height, c = canvas(w, h), g = c.getContext('2d'), im, d, edge = [], i, x, y, p, q, k;
    g.drawImage(src, 0, 0); im = g.getImageData(0, 0, w, h); d = im.data;
    for (x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x);
    for (y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
    function mid(o) { var a = edge.map(function (e) { return d[e * 4 + o]; }).sort(function (m, n) { return m - n; }); return a[a.length >> 1]; }
    var R = mid(0), G = mid(1), B = mid(2), near = 0;
    for (i = 0; i < edge.length; i++) if (dist(d, edge[i] * 4, R, G, B) < 42) near++;
    if (near / edge.length < 0.6) return null;

    var gone = new Uint8Array(w * h), stack = [], removed = 0;
    function visit(n, from) {
      if (gone[n]) return;
      var a = n * 4;
      // Close to the backdrop, or a soft shadow: a small step from its neighbour and not too far overall.
      if (dist(d, a, R, G, B) < 26 || (from >= 0 && dist(d, a, R, G, B) < 60 && dist(d, a, d[from * 4], d[from * 4 + 1], d[from * 4 + 2]) < 5)) {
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
    g.putImageData(im, 0, 0);
    var out = canvas(x1 - x0 + 1, y1 - y0 + 1);
    out.getContext('2d').drawImage(c, -x0, -y0);
    return out;
  }

  // Each visible pixel near the middle votes for the closest named color.
  function guessColor(cv, isCut) {
    var w = cv.width, h = cv.height, m = isCut ? 0.08 : 0.28, d = cv.getContext('2d').getImageData(0, 0, w, h).data, votes = {}, best = 'grey', x, y, i, j, c, e, bd, bid;
    var pal = Engine.COLORS.filter(function (q) { return q.id !== 'gold' && q.id !== 'silver'; }).map(function (q) {
      var n = parseInt(q.hex.slice(1), 16); return { id: q.id, r: n >> 16, g: n >> 8 & 255, b: n & 255 };
    });
    for (y = Math.floor(h * m); y < h * (1 - m); y += 4) for (x = Math.floor(w * m); x < w * (1 - m); x += 4) {
      i = (y * w + x) * 4; if (d[i + 3] < 200) continue;
      bd = 1e9;
      for (j = 0; j < pal.length; j++) { c = pal[j]; e = dist(d, i, c.r, c.g, c.b); if (e < bd) { bd = e; bid = c.id; } }
      votes[bid] = (votes[bid] || 0) + 1;
    }
    for (i in votes) if (votes[i] > (votes[best] || 0)) best = i;
    return best;
  }

  function pack(cv, isCut) {
    var k = Math.min(1, 420 / Math.max(cv.width, cv.height)), c = canvas(Math.max(1, Math.round(cv.width * k)), Math.max(1, Math.round(cv.height * k)));
    c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    return { photo: isCut ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82), ratio: c.width / c.height, cut: !!isCut };
  }
  return { load: load, cutout: cutout, guessColor: guessColor, pack: pack };
})();
