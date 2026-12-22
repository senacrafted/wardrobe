/* Runs the clothing recognizer (Marqo FashionSigLIP, Apache 2.0) away from the screen, so nothing freezes. Photos never leave the device. */
var DIST = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
var MODEL = 'https://huggingface.co/Marqo/marqo-fashionSigLIP/resolve/c56244cc94f92419e8369fa71efdaf403b124ce8/onnx/vision_model_q4.onnx', SIZE = 61181030;
var ready = null;

// The download is kept, so it happens once per device.
function model() {
  function fresh(store) {
    return fetch(MODEL).then(function (r) {
      if (!r.ok || !r.body) throw new Error('download');
      var rd = r.body.getReader(), buf = new Uint8Array(SIZE), at = 0, last = -1;
      return (function next() {
        return rd.read().then(function (c) {
          if (c.done) { if (at !== SIZE) throw new Error('download'); return buf.buffer; }
          if (at + c.value.length > SIZE) throw new Error('download');
          buf.set(c.value, at); at += c.value.length; var p = Math.floor(at / SIZE * 100); if (p !== last) { last = p; postMessage({ progress: p }); }
          return next();
        });
      })();
    }).then(function (b) { return store ? store.put(MODEL, new Response(b.slice(0))).then(function () { return b; }, function () { return b; }) : b; });
  }
  if (!self.caches) return fresh(null);
  return caches.open('reader-1').then(function (store) {
    return store.match(MODEL).then(function (r) { return r ? r.arrayBuffer() : null; }).then(function (b) { return b && b.byteLength === SIZE ? b : fresh(store); });
  }, function () { return fresh(null); });
}
function start() {
  if (!ready) {
    ready = Promise.all([fetch('../data/labels.json').then(function (r) { if (!r.ok) throw new Error('labels'); return r.json(); }), model()]).then(function (a) {
      importScripts(DIST + 'ort.wasm.min.js'); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = DIST;
      var L = a[0], s = atob(L.v), v = new Int8Array(s.length), i; for (i = 0; i < s.length; i++) v[i] = s.charCodeAt(i);
      return ort.InferenceSession.create(a[1], { executionProviders: ['wasm'] }).then(function (m) { return { L: L, v: v, m: m }; });
    });
    ready['catch'](function () { ready = null; });
  }
  return ready;
}
onmessage = function (e) {
  start().then(function (x) {
    return x.m.run({ pixel_values: new ort.Tensor('float32', e.data.pixels, [1, 3, 224, 224]) }).then(function (o) {
      var f = o[x.m.outputNames[0]].data, D = x.L.dim, row = 0, n = 0, i; for (i = 0; i < D; i++) n += f[i] * f[i]; n = Math.sqrt(n);
      function score(ids) {
        return ids.map(function (id) { var a = 0, b = 0, j, q; for (j = 0; j < D; j++) { q = x.v[row * D + j]; a += q * f[j]; b += q * q; } row++; return { id: id, p: a / Math.sqrt(b) / n }; });
      }
      postMessage({ id: e.data.id, types: score(x.L.types), styles: score(x.L.styles), patterns: score(x.L.patterns) });
    });
  })['catch'](function (err) { postMessage({ id: e.data.id, error: String(err && err.message || err) }); });
};
