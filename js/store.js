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

  function all(cb) {
    var out = [], req = db.transaction('kv', 'readonly').objectStore('kv').openCursor();
    req.onsuccess = function () {
      var c = req.result;
      if (c) { out.push(c.value); c['continue'](); } else cb(null, out);
    };
    req.onerror = function () { cb(req.error || new Error('read failed')); };
  }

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
        if (ops[i][0] === 'put') st.put({ k: ops[i][1], v: ops[i][2] }); else st['delete'](ops[i][1]);
      }
    } catch (e) { end(e); }
  }
  return { open: open, all: all, write: write };
})();
