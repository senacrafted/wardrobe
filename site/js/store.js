/* Small ready-made copies of every photo, so a page never has to unpack the full pictures.
   The photo inside the piece stays the original. These copies can be thrown away and made again at any time. */
var Pics = (function () {
  'use strict';
  var SMALL = 400, PAGE = '#f7f7f5', have = {}, busy = false;

  // Tells whether a copy still belongs to the photo, without reading all of it.
  function sig(s) { var n = s.length, r = n + ':', i; for (i = 1; i < 9; i++) r += s.substr(Math.floor(n * i / 9), 12); return r; }
  function take(id, v) { if (v && v.sig && v.s && v.b) { drop(id); have[id] = { sig: v.sig, s: v.s, b: v.b, us: '', ub: '' }; } }
  function drop(id) { var h = have[id]; if (!h) return; delete have[id]; setTimeout(function () { if (h.us) URL.revokeObjectURL(h.us); if (h.ub) URL.revokeObjectURL(h.ub); }, 20000); }
  function fresh(i) { var h = have[i.id]; return h && h.sig === (i.photo ? sig(i.photo) : i.sig) ? h : null; }
  function url(i, big) { var h = fresh(i); if (!h) return ''; if (big) return h.ub || (h.ub = URL.createObjectURL(h.b)); return h.us || (h.us = URL.createObjectURL(h.s)); }

  function blob(data) { var p = data.split(','), b = atob(p[1]), n = b.length, a = new Uint8Array(n); while (n--) a[n] = b.charCodeAt(n); return new Blob([a], { type: /:(.*?);/.exec(p[0])[1] }); }
  function make(i, cb) {
    var im = new Image(), photo = i.photo;
    im.onerror = function () { cb(null); };
    im.onload = function () {
      try {
        var k = Math.min(1, SMALL / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'), g;
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
        // A white shop backdrop is melted into the page once here, instead of on every scroll.
        if (!i.cut) { g.fillStyle = PAGE; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'multiply'; }
        g.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(function (s) { c.width = c.height = 0; cb(s ? { sig: sig(photo), s: s, b: blob(photo) } : null); }, i.cut ? 'image/png' : 'image/jpeg', 0.9);
      } catch (e) { cb(null); }
    };
    im.src = photo;
  }
  // Makes the missing copies one at a time, with pauses, so the app stays responsive meanwhile.
  function fill(list, wait, save, done) {
    if (busy) return; busy = true; var tried = {}, made = 0;
    (function next() {
      if (wait()) return setTimeout(next, 1500);
      var i = list().filter(function (x) { return x.photo && !tried[x.id] && !fresh(x); })[0]; if (!i) { busy = false; return done(made); }
      tried[i.id] = 1; make(i, function (v) { if (v) { take(i.id, v); made++; save(i.id, v); } setTimeout(next, 60); });
    })();
  }
  return { sig: sig, take: take, drop: drop, url: url, fill: fill };
})();

/* Everything is kept on the iPad in IndexedDB. One simple store of {k, v} records:
   the first iOS versions with IndexedDB are only reliable with simple use. */
var Store = (function () {
  'use strict';
  var db = null;

  function open(cb) {
    var idb = window.indexedDB, done = false, req, timer;
    function end(err) { if (done) return; done = true; clearTimeout(timer); cb(err); }
    if (!idb) return cb(new Error('This browser cannot store data. If Private Browsing is on, turn it off.'));
    timer = setTimeout(function () { end(new Error('The wardrobe is taking too long to open. Close the app fully and open it again.')); }, 8000);
    try { req = idb.open('wardrobe', 1); } catch (e) { return end(e); }
    req.onupgradeneeded = function () { req.result.createObjectStore('kv', { keyPath: 'k' }); };
    req.onsuccess = function () { db = req.result; end(null); };
    req.onerror = function () { end(new Error('The wardrobe could not be opened. If Private Browsing is on, turn it off.')); };
  }

  // Everything except the photos, which are most of the data. Each piece also has a light record without its photo ('lite:'), saved together with it.
  function light(cb) {
    var tx = db.transaction('kv', 'readonly'), s = tx.objectStore('kv'), K = window.IDBKeyRange, a, b, c;
    a = s.getAllKeys(K.bound('item:', 'item;', false, true)); b = s.getAll(K.upperBound('item:', true)); c = s.getAll(K.lowerBound('item;'));
    tx.oncomplete = function () { cb(null, b.result.concat(c.result), a.result); };
    tx.onerror = tx.onabort = function () { cb(tx.error || new Error('read failed')); };
  }
  // The full pieces, a few at a time so the screen keeps responding.
  function full(keys, each, cb) {
    var n = 0;
    (function next() {
      if (n >= keys.length) return cb(null);
      var req = db.transaction('kv', 'readonly').objectStore('kv').getAll(window.IDBKeyRange.bound(keys[n], keys[Math.min(n + 5, keys.length - 1)])); n += 6;
      req.onsuccess = function () { req.result.forEach(each); setTimeout(next, 0); };
      req.onerror = function () { cb(req.error || new Error('read failed')); };
    })();
  }
  function lite(v) { var r = {}, k; for (k in v) if (k !== 'photo') r[k] = v[k]; r.photo = ''; r.sig = v.photo ? Pics.sig(v.photo) : ''; return r; }

  // ops: [['put', key, value] | ['del', key]]. All of them are saved, or none.
  // Changes are also marked for syncing, unless they came from syncing.
  function write(ops, cb, quiet) {
    if (!quiet) ops = ops.concat(Sync.mark(ops));
    var tx, st, i, done = false;
    function end(err) { if (!done) { done = true; if (cb) cb(err); } }
    try {
      tx = db.transaction('kv', 'readwrite'); st = tx.objectStore('kv');
      tx.oncomplete = function () { end(null); };
      tx.onerror = tx.onabort = function () { end(tx.error || new Error('write failed')); };
      for (i = 0; i < ops.length; i++) {
        var k = ops[i][1], id = k.indexOf('item:') === 0 ? k.slice(5) : '';
        if (ops[i][0] === 'put') { st.put({ k: k, v: ops[i][2] }); if (id) st.put({ k: 'lite:' + id, v: lite(ops[i][2]) }); }
        else { st['delete'](k); if (id) { st['delete']('lite:' + id); st['delete']('thumb:' + id); Pics.drop(id); } }
      }
    } catch (e) { end(e); }
  }
  return { open: open, light: light, full: full, lite: lite, write: write };
})();
