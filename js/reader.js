/* Looks at a photo and says what the piece is. The heavy work happens in reader-worker.js. */
var Reader = (function () {
  'use strict';
  var SIDE = 224, worker = null, jobs = {}, count = 0, idle = 0, note = null;
  // Needs fast number support that arrived in Safari 16.4. Older devices get their labels through syncing.
  var able = (function () {
    try { return !!(window.Worker && window.Promise && window.WebAssembly && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))); } catch (e) { return false; }
  })();
  var RARE = { thermals: 0.02, unitard: 0.02, shapewear: 0.02, pajamas: 0.01, coverup: 0.01 }; // easily mistaken for everyday pieces

  function stop() { if (worker) worker.terminate(); worker = null; }
  function fail(msg) { var j = jobs; jobs = {}; stop(); Object.keys(j).forEach(function (k) { j[k](new Error(msg)); }); }
  function boot() {
    worker = new Worker('js/reader-worker.js');
    worker.onmessage = function (e) {
      var d = e.data, cb = jobs[d.id]; if (d.progress != null) { if (note) note(d.progress); return; }
      if (!cb) return; delete jobs[d.id]; rest();
      if (d.error) { cb(new Error('The photo could not be read. Check the connection and try again.')); return; }
      cb(null, judge(d));
    };
    worker.onerror = function () { fail('Photo reading did not start on this device.'); };
  }
  // The recognizer uses a lot of memory, so it is put away when nobody needs it.
  function rest() { clearTimeout(idle); idle = setTimeout(function () { if (!Object.keys(jobs).length) stop(); }, 45000); }

  function judge(d) {
    var by = function (a, b) { return b.p - a.p; }, t = d.types.map(function (x) { return { id: x.id, p: x.p - (RARE[x.id] || 0) }; }).sort(by), solid = 0, best, mean = 0, sd = 0, extra = {}, cat = Engine.type(t[0].id).cat;
    d.patterns.forEach(function (x) { if (x.id === 'solid') solid = x.p; else if (!best || x.p > best.p) best = x; });
    d.styles.forEach(function (x) { mean += x.p / d.styles.length; }); d.styles.forEach(function (x) { sd += (x.p - mean) * (x.p - mean) / d.styles.length; }); sd = Math.sqrt(sd) || 1;
    d.styles.forEach(function (x) { extra[x.id] = Math.max(-1.5, Math.min(1.5, (x.p - mean) / sd * 0.7)); });
    if (/^(shirt|overshirt)$/.test(t[0].id) && best.id === 'check' && best.p > solid) t.unshift({ id: 'flannel', p: t[0].p }); // the recognizer only knows shirts and overshirts
    return { types: t.slice(0, 4).filter(function (x, i) { return i < 3 || t[0].p - x.p < 0.035; }).map(function (x) { return x.id; }), pattern: best.p - solid > 0.03 && !/shoes|bag|extra/.test(cat) ? best.id : 'solid', extra: extra };
  }
  function pixels(cv) {
    var c = document.createElement('canvas'), g, k = SIDE / Math.max(cv.width, cv.height), w = cv.width * k, h = cv.height * k, d, f = new Float32Array(3 * SIDE * SIDE), n = SIDE * SIDE, i;
    c.width = c.height = SIDE; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE); g.imageSmoothingQuality = 'high'; g.drawImage(cv, (SIDE - w) / 2, (SIDE - h) / 2, w, h);
    d = g.getImageData(0, 0, SIDE, SIDE).data; for (i = 0; i < n; i++) { f[i] = d[i * 4] / 127.5 - 1; f[n + i] = d[i * 4 + 1] / 127.5 - 1; f[2 * n + i] = d[i * 4 + 2] / 127.5 - 1; }
    return f;
  }
  // progress is told how much of the one-time download has arrived.
  function read(cv, cb, progress) {
    if (!able) return cb(new Error('This device is too old to read photos.'));
    var id = 'r' + (++count), f; note = progress || null; clearTimeout(idle);
    try { if (!worker) boot(); f = pixels(cv); } catch (e) { return cb(new Error('Photo reading did not start on this device.')); }
    jobs[id] = cb; worker.postMessage({ id: id, pixels: f }, [f.buffer]);
  }
  return { able: able, read: read, judge: judge };
})();
