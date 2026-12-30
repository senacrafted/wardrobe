/* Backups. A normal file where the browser can save one, and pictures for old iPads that cannot:
   the data is written into the pixels of a PNG, which any iPad can save by touch and hold. */
var Backup = (function () {
  'use strict';
  var PART = 2200000;

  function ascii(s) { return s.replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); }); }
  // Extra holds everything besides clothes: looks, days, trips, body (your photo).
  function wrap(items, extra) { return ascii(JSON.stringify({ app: 'wardrobe', version: 2, items: items, looks: extra.looks || [], days: extra.days || [], trips: extra.trips || [], body: extra.body || null })); }
  // A file is written piece by piece, so a big wardrobe never has to be one huge text.
  function file(items, extra) {
    var head = wrap([], extra), cut = head.indexOf('"items":[') + 9, bits = [head.slice(0, cut)];
    items.forEach(function (it, i) { bits.push((i ? ',' : '') + ascii(JSON.stringify(it))); });
    bits.push(head.slice(cut)); return new Blob(bits, { type: 'application/json' });
  }

  // Every part is complete by itself, so parts can be restored in any order.
  function parts(items, extra) {
    var out = [], cur = [], size = 0;
    items.forEach(function (it) {
      var n = (it.photo || '').length + 600;
      if (cur.length && size + n > PART) { out.push(cur); cur = []; size = 0; }
      cur.push(it); size += n;
    });
    if (cur.length || !out.length) out.push(cur);
    return out.map(function (c, i) { return wrap(c, i ? {} : extra); });
  }

  function sum(n, get) { var a = 1, b = 0, i; for (i = 0; i < n; i++) { a = (a + get(i)) % 65521; b = (b + a) % 65521; } return b * 65536 + a; }

  function toPicture(text) {
    var n = text.length, side = Math.max(64, Math.ceil(Math.sqrt((n + 12) / 3))), c = document.createElement('canvas'), g, im, d, i, crc, head;
    c.width = c.height = side; g = c.getContext('2d'); im = g.createImageData(side, side); d = im.data;
    crc = sum(n, function (i) { return text.charCodeAt(i); });
    head = [87, 82, 66, 49, n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255, Math.floor(crc / 16777216), Math.floor(crc / 65536) % 256, Math.floor(crc / 256) % 256, crc % 256];
    function put(k, v) { d[Math.floor(k / 3) * 4 + k % 3] = v; }
    for (i = 3; i < d.length; i += 4) d[i] = 255;
    for (i = 0; i < 12; i++) put(i, head[i]);
    for (i = 0; i < n; i++) put(i + 12, text.charCodeAt(i));
    g.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }

  function fromPicture(img) {
    var c = document.createElement('canvas'), d, n, crc, i, out = [], chunk = [];
    c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    function at(k) { return d[Math.floor(k / 3) * 4 + k % 3]; }
    if (at(0) !== 87 || at(1) !== 82 || at(2) !== 66 || at(3) !== 49) throw new Error('That picture is not a wardrobe backup, or it was shrunk or converted on the way. Send it at its actual size.');
    n = at(4) * 16777216 + at(5) * 65536 + at(6) * 256 + at(7); crc = at(8) * 16777216 + at(9) * 65536 + at(10) * 256 + at(11);
    if (n > d.length || sum(n, function (i) { return at(i + 12); }) !== crc) throw new Error('That backup picture was changed on the way. Send it at its actual size, not as a smaller copy.');
    for (i = 0; i < n; i++) { chunk.push(at(i + 12)); if (chunk.length === 8000) { out.push(String.fromCharCode.apply(null, chunk)); chunk = []; } }
    out.push(String.fromCharCode.apply(null, chunk));
    return out.join('');
  }

  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
  function num(v, lo, hi, or) { return typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or; }
  function id(v) { return str(v, 60).replace(/[^\w-]/g, ''); }
  function hex(v) { return /^#[0-9a-f]{6}$/.test(v) ? v : ''; }
  function img(v) { return typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v) ? v : ''; }

  // Only keeps fields the app knows, in the shape it expects.
  function cleanItem(r) {
    var t = r && Engine.type(r.type), known = Engine.STYLES.map(function (s) { return s.id; });
    if (!t || !id(r.id)) return null;
    return {
      id: id(r.id), name: str(r.name, 80), brand: str(r.brand, 60), size: str(r.size, 30), notes: str(r.notes, 300), cat: t.cat, type: t.id,
      color: Engine.color(r.color).id, hex: hex(r.hex), accent: Engine.COLORS.some(function (c) { return c.id === r.accent; }) ? r.accent : '', ahex: hex(r.ahex), more: (Array.isArray(r.more) ? r.more : []).filter(function (m, n, l) { return Engine.COLORS.some(function (c) { return c.id === m; }) && l.indexOf(m) === n; }).slice(0, 2), mine: /^m?a?$/.test(r.mine || '') ? r.mine || '' : '', pattern: Engine.PATTERNS.some(function (p) { return p.id === r.pattern; }) ? r.pattern : 'solid',
      warmth: Math.round(num(r.warmth, 1, 5, t.warmth)), dressy: Math.round(num(r.dressy, 1, 3, t.dressy)), rain: !!r.rain, wash: false, fav: !!r.fav, sample: !!r.sample,
      rise: t.cat === 'bottom' && /^(low|mid|high)$/.test(r.rise) ? r.rise : '', sv: r.sv === 2 ? 2 : 0, lab: r.lab ? 1 : 0, styles: Array.isArray(r.styles) ? r.styles.filter(function (s) { return known.indexOf(s) >= 0; }) : [],
      photo: img(r.photo), ratio: num(r.ratio, 0.05, 20, 1), cut: !!r.cut, on: r.on ? { x: num(r.on.x, -50, 150, 50), y: num(r.on.y, -50, 150, 20), h: num(r.on.h, 2, 150, 30) } : null,
      price: num(r.price, 0, 1e7, 0), bought: Track.isKey(r.bought) ? r.bought : '', link: /^https?:\/\//.test(r.link || '') ? str(r.link, 1000) : '', since: num(r.since, 0, 1e5, 0), sheer: /^(no|semi|full)$/.test(r.sheer) ? r.sheer : '', back: num(r.back, 0, 1e14, 0), after: Math.round(num(r.after, 0, 99, Track.washAfter(t.id))),
      added: num(r.added, 0, 1e14, 0), worn: num(r.worn, 0, 1e6, 0), lastWorn: num(r.lastWorn, 0, 1e14, 0)
    };
  }
  function cleanLook(l) {
    if (!l || !id(l.id) || !Array.isArray(l.items)) return null;
    return { id: id(l.id), style: Engine.style(l.style) ? l.style : Engine.STYLES[0].id, items: l.items.map(id).filter(Boolean).slice(0, 10), at: num(l.at, 0, 1e14, 0) };
  }
  function ids(l) { return Array.isArray(l) ? l.map(id).filter(Boolean).slice(0, 12) : []; }
  function cleanDay(d) { return d && id(d.id) && Track.isKey(d.date) ? { id: id(d.id), date: d.date, items: ids(d.items), done: !!d.done } : null; }
  function cleanTrip(t) {
    if (!t || !id(t.id) || !Array.isArray(t.days)) return null;
    var packed = {}; Object.keys(t.packed || {}).forEach(function (k) { if (id(k) && t.packed[k]) packed[id(k)] = true; });
    var days = t.days.filter(function (d) { return d && Track.isKey(d.date); }).slice(0, 21).map(function (d) { var w = d.w && typeof d.w.feels === 'number' ? d.w : null; return { date: d.date, items: ids(d.items), wx: str(d.wx, 120), w: w ? { feels: num(w.feels, -40, 50, 16), lo: num(w.lo, -40, 50, 13), hi: num(w.hi, -40, 50, 19), rain: !!w.rain, snow: !!w.snow, sunny: !!w.sunny, windy: !!w.windy } : null }; });
    return days.length ? { id: id(t.id), name: str(t.name, 60), place: str(t.place, 80), days: days, packed: packed, style: Engine.style(t.style) ? t.style : Engine.STYLES[0].id } : null;
  }
  function cleanBody(m) { return m && img(m.photo) ? { photo: img(m.photo), ratio: num(m.ratio, 0.05, 20, 0.4), cut: !!m.cut } : null; }
  function list(l, fn) { return (Array.isArray(l) ? l : []).map(fn).filter(Boolean); }
  function parse(text) {
    var j; try { j = JSON.parse(text); } catch (e) { throw new Error('That file is not a wardrobe backup.'); }
    if (!j || j.app !== 'wardrobe' || !Array.isArray(j.items)) throw new Error('That file is not a wardrobe backup.');
    return { items: list(j.items, cleanItem), looks: list(j.looks, cleanLook), days: list(j.days, cleanDay), trips: list(j.trips, cleanTrip), body: cleanBody(j.body) };
  }

  function read(file, cb) {
    var r = new FileReader(), pic = /^image\//.test(file.type) || /\.(png|jpe?g)$/i.test(file.name || '');
    r.onerror = function () { cb(new Error('That file could not be read.')); };
    r.onload = function () {
      function go(fn) { var v; try { v = parse(fn()); } catch (e) { return cb(e); } cb(null, v); }
      if (!pic) return go(function () { return r.result; });
      var i = new Image();
      i.onload = function () { go(function () { return fromPicture(i); }); };
      i.onerror = function () { cb(new Error('That picture could not be opened.')); };
      i.src = r.result;
    };
    if (pic) r.readAsDataURL(file); else r.readAsText(file);
  }
  // Settings from another device.
  function cleanSet(s) {
    var p = s && s.place, m = s && s.manual; if (!s) return null;
    return { id: 'main', style: Engine.style(s.style) ? s.style : Engine.STYLES[0].id, unit: s.unit === 'f' ? 'f' : 'c', cur: str(s.cur, 4) || '$',
      place: p && typeof p.lat === 'number' && typeof p.lon === 'number' ? { name: str(p.name, 80), region: str(p.region, 120), lat: num(p.lat, -90, 90, 0), lon: num(p.lon, -180, 180, 0) } : null,
      manual: m && typeof m.t === 'number' ? { t: num(m.t, -25, 45, 18), rain: !!m.rain, sky: ['sun', 'cloud', 'rain', 'snow'].indexOf(m.sky) >= 0 ? m.sky : m.rain ? 'rain' : 'cloud' } : null, nope: (Array.isArray(s.nope) ? s.nope : []).filter(function (x) { return typeof x === 'string' && x.length < 600; }).slice(-300) };
  }
  function clean(kind, v) { return { item: cleanItem, look: cleanLook, day: cleanDay, trip: cleanTrip, set: cleanSet }[kind](v); }
  return { clean: clean, wrap: wrap, file: file, parts: parts, toPicture: toPicture, read: read, parse: parse };
})();
