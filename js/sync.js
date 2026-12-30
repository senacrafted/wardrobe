/* Keeps devices the same through a private GitHub project called wardrobe-data in the account that hosts the app.
   Each record is one small file. Photos are separate files, so wearing something never uploads its photo again.
   The key stays in this device's storage and is only ever sent to api.github.com. */
var Sync = (function () {
  'use strict';
  var API = 'https://api.github.com/repos/', BRANCH = 'main', KINDS = /^(item|look|day|trip):[\w-]+$/, SET = 'set:main'; // all settings are one record, kept as 'set' on the device
  var owner = location.hostname.split('.')[0], repo = owner + '/wardrobe-data';
  var st = null, dirty = {}, hooks = null, busy = false, again = false, timer = 0, status = { error: '', busy: false };

  function path(k) { return 'data/' + k.replace(':', '/') + '.json'; }
  function unpath(p) { var m = /^data\/(item|look|day|trip|set)\/([\w-]+)\.json$/.exec(p); return m ? m[1] + ':' + m[2] : null; }
  function hash(s) { // 53 bits, only used to notice that a photo changed
    var a = 0xdeadbeef, b = 0x41c6ce57, i, c;
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  // What to do for each record. local and remote and base are maps of key to anything true; base is what both sides last agreed on.
  function plan(local, remote, base, changed) {
    var out = { down: [], drop: [], up: [], del: [], both: [], clear: [] }, seen = {};
    [local, remote, base, changed].forEach(function (m) { Object.keys(m).forEach(function (k) { seen[k] = 1; }); });
    Object.keys(seen).forEach(function (k) {
      var here = !!local[k], there = remote[k], mine = !!changed[k] || (here && !base[k]), theirs = (there || '') !== (base[k] || '');
      // There but not here, and not deleted here: this device was too old to understand it at the time.
      if (!mine && there && !here) return out.down.push(k);
      if (!mine && !theirs) return;
      if (mine && !theirs) out[here ? 'up' : there ? 'del' : 'clear'].push(k);
      else if (!mine) out[there ? 'down' : here ? 'drop' : 'clear'].push(k);
      else out[!there ? (here ? 'up' : 'clear') : here ? 'both' : 'down'].push(k);
    });
    return out;
  }

  function fail(msg, code) { var e = new Error(msg); e.code = code; return e; }
  function call(method, url, body, raw) {
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
    return fetch(API + repo + url, { method: method, cache: 'no-store', signal: ctl ? ctl.signal : undefined, body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: 'Bearer ' + st.key, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } }).then(function (r) {
      if (r.ok) return raw ? r.text() : r.json();
      if (r.status === 401) throw fail('GitHub did not accept the key. Make a new one and connect again.', 401);
      if (r.status === 404) throw fail('This key cannot open wardrobe-data. Make one that has access to that project.', 404);
      if (r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' && !r.headers.get('retry-after') && method !== 'GET') throw fail('This key can only read. Contents must be set to Read and write.', 403);
      if (r.status === 403 || r.status === 429) throw fail('GitHub asked the app to slow down. It will try again by itself.', 429);
      throw fail('Syncing did not work (' + r.status + '). It will try again by itself.', r.status);
    }, function () { throw fail('No connection. It will sync when you are back online.', 0); }).then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
  }
  function save(ops) { return new Promise(function (ok, no) { Store.write(ops.concat([['put', 'sync', st]]), function (e) { if (e) no(e); else ok(); }, true); }); }
  function tree(sha) {
    return call('GET', '/git/trees/' + sha + '?recursive=1').then(function (t) {
      if (t.truncated) throw fail('The wardrobe is too large to sync.', 1);
      var r = { rec: {}, photo: {}, sha: t.sha }; t.tree.forEach(function (n) { var k = unpath(n.path); if (k) r.rec[k] = n.sha; else if (n.path.indexOf('photo/') === 0) r.photo[n.path] = n.sha; }); return r;
    });
  }
  function pool(list, size, fn) { var i = 0; function next() { if (i >= list.length) return Promise.resolve(); return fn(list[i++]).then(next); } var a = []; while (a.length < size) a.push(next()); return Promise.all(a); }

  function fetchRec(k, t) {
    return call('GET', '/git/blobs/' + t.rec[k], null, true).then(function (s) {
      var j = JSON.parse(s), v = j.v, m = /^#(\w+)$/.exec(v.photo || ''), cur, p;
      if (!m) return { mod: j.mod || 0, v: v };
      cur = hooks.get(k); if (cur && cur.photo && hash(cur.photo) === m[1]) { v.photo = cur.photo; return { mod: j.mod || 0, v: v }; }
      p = t.photo['photo/' + k.slice(5) + '-' + m[1]]; if (!p) throw fail('A photo has not finished uploading from the other device.', 2);
      return call('GET', '/git/blobs/' + p, null, true).then(function (data) { v.photo = data; return { mod: j.mod || 0, v: v }; });
    });
  }
  // Both devices have settings: the newest choices win, but a location is never replaced by an empty one.
  function mergeSet(mine, theirs, mineWins, first) {
    var a = mineWins ? mine : theirs, b = mineWins ? theirs : mine, r = JSON.parse(JSON.stringify(a)); r.place = a.place || b.place;
    if (first) (b.nope || []).forEach(function (x) { if (r.nope.indexOf(x) < 0) r.nope.push(x); }); return r;
  }
  function bothSet(got, t) {
    var v = Backup.clean('set', got.v), first = !st.base[SET]; if (!v) return Promise.resolve();
    v = mergeSet(hooks.get(SET), v, (dirty[SET] || 0) > got.mod, first); if (!dirty[SET]) dirty[SET] = got.mod || 1;
    return save([['put', 'set', v]]).then(function () { hooks.apply(SET, v); });
  }
  // Remote records are checked like a restored backup before they are used.
  function takeIn(k, got, t) {
    var v = Backup.clean(k.split(':')[0], got.v); if (!v || k.slice(k.indexOf(':') + 1) !== v.id) { st.base[k] = t.rec[k]; return save([]); }
    var sha = t.rec[k], ops = [['put', k === SET ? 'set' : k, v], ['del', '~' + k]]; delete dirty[k]; st.base[k] = sha;
    return save(ops).then(function () { hooks.apply(k, v); });
  }
  function once(tries) {
    var head, t, p, stamp = {}, i;
    return call('GET', '/git/ref/heads/' + BRANCH).then(function (r) {
      head = r.object.sha; if (head === st.head && !Object.keys(dirty).length && !Object.keys(hooks.keys()).some(function (k) { return !st.base[k]; })) return;
      return tree(head).then(function (x) {
        t = x; if (!Object.keys(t.rec).length && Object.keys(st.base).length > 3) st.base = {}; // storage was emptied or remade: fill it again, never empty the device
        p = plan(hooks.keys(), t.rec, st.base, dirty); for (i in dirty) stamp[i] = dirty[i];
        return pool(p.down.concat(p.both), 4, function (k) {
          return fetchRec(k, t).then(function (got) {
            if (dirty[k] !== stamp[k]) { again = true; return; } // changed here while downloading
            if (k === SET && p.both.indexOf(k) >= 0) return bothSet(got, t).then(function () { stamp[SET] = dirty[SET]; p.up.push(SET); });
            if (p.both.indexOf(k) >= 0 && (dirty[k] || 0) > got.mod) { p.up.push(k); return; }
            var cur = hooks.get(k); if (p.both.indexOf(k) >= 0 && cur && got.v.worn != null) { got.v.worn = Math.max(got.v.worn, cur.worn || 0); got.v.lastWorn = Math.max(got.v.lastWorn || 0, cur.lastWorn || 0); }
            return takeIn(k, got, t);
          });
        });
      }).then(function () {
        var gone = p.drop.filter(function (k) { return dirty[k] === stamp[k]; }), ops = [];
        gone.forEach(function (k) { delete st.base[k]; ops.push(['del', k]); });
        p.clear.forEach(function (k) { delete st.base[k]; if (dirty[k] === stamp[k]) { delete dirty[k]; ops.push(['del', '~' + k]); } });
        return save(ops).then(function () { gone.forEach(function (k) { hooks.apply(k, null); }); });
      }).then(function () { return upload(p.up, p.del, stamp, head, t); }).then(function (h) { st.head = h; });
    }).then(function () { st.at = Date.now(); return save([]); }, function (e) {
      if (e.code === 422 && tries > 0) return once(tries - 1); // the other device saved at the same moment
      throw e;
    });
  }
  function upload(ups, dels, stamp, head, t) {
    var entries = [], keys = [], size = 0, k, v, h, p, full;
    function file(name, text) { entries.push({ path: name, mode: '100644', type: 'blob', content: text }); size += text.length; }
    function gone(name) { entries.push({ path: name, mode: '100644', type: 'blob', sha: null }); }
    function oldPhotos(id, keep) { Object.keys(t.photo).forEach(function (n) { if (n.replace(/-[^-]*$/, '') === 'photo/' + id && n !== keep) { gone(n); delete t.photo[n]; } }); }
    while ((ups.length || dels.length) && size < 2500000 && keys.length < 200) {
      if (dels.length) { k = dels.shift(); gone(path(k)); if (k.indexOf('item:') === 0) oldPhotos(k.slice(5), ''); keys.push(k); continue; }
      k = ups.shift(); v = hooks.get(k); if (!v) { again = true; continue; }
      full = v; v = JSON.parse(JSON.stringify(v)); p = '';
      if (full.photo) { h = hash(full.photo); v.photo = '#' + h; p = 'photo/' + v.id + '-' + h; if (!t.photo[p]) { file(p, full.photo); t.photo[p] = 'new'; } }
      if (k.indexOf('item:') === 0) oldPhotos(v.id, p);
      file(path(k), JSON.stringify({ mod: stamp[k] || 1, v: v })); keys.push(k);
    }
    if (!keys.length) return Promise.resolve(head);
    var next, made;
    return call('POST', '/git/trees', { base_tree: t.sha, tree: entries }).then(function (r) { made = r.sha; return call('POST', '/git/commits', { message: 'Sync', tree: made, parents: [head] }); })
      .then(function (r) { next = r.sha; return call('PATCH', '/git/refs/heads/' + BRANCH, { sha: next, force: false }); })
      .then(function () { return tree(next); }).then(function (t2) {
        var ops = []; keys.forEach(function (k) { if (t2.rec[k]) st.base[k] = t2.rec[k]; else delete st.base[k]; if (dirty[k] === stamp[k]) { delete dirty[k]; ops.push(['del', '~' + k]); } else again = true; });
        return save(ops).then(function () { hooks.status(); return upload(ups, dels, stamp, next, t2); });
      });
  }
  function run() {
    if (!st || !st.key) return Promise.resolve(); if (busy) { again = true; return Promise.resolve(); }
    var mine = st; busy = true; again = false; status.busy = true; hooks.status();
    return once(3).then(function () { status.error = ''; }, function (e) { if (st === mine) status.error = e.message; again = false; }).then(function () { busy = false; status.busy = false; hooks.status(); if (again) soon(1500); });
  }
  function soon(ms) { clearTimeout(timer); timer = setTimeout(run, ms || 3000); }
  // Called for every change made in the app. The change marks are saved in the same step as the change itself.
  function mark(ops) {
    var out = [], now = Date.now();
    ops.forEach(function (o) { if (o[1] === 'set') { now++; dirty[SET] = now; out.push(['put', '~' + SET, now]); } });
    ops.forEach(function (o) { if (KINDS.test(o[1]) && !(o[2] && o[2].sample)) { now++; dirty[o[1]] = now; out.push(['put', '~' + o[1], now]); } });
    if (out.length && st && st.key) soon(); return out;
  }
  function start(rows, h) {
    hooks = h; rows.forEach(function (r) { if (r.k === 'sync') st = r.v; else if (r.k.charAt(0) === '~') dirty[r.k.slice(1)] = Math.max(r.v, dirty[r.k.slice(1)] || 0); }); // something may have changed while the app was opening
    st = st || { key: '', base: {}, head: '', at: 0 }; var ver = 't' + Engine.TYPES.length + 'c' + Engine.COLORS.length;
    // An older app version may have dropped details it did not know, so a new one fetches every piece once more. Changes waiting here stay.
    if (st.ver !== ver) { st.ver = ver; st.head = ''; Object.keys(st.base).forEach(function (k) { if (k.indexOf('item:') === 0 && !dirty[k]) st.base[k] = 'old'; }); }
    run();
    window.addEventListener('online', function () { run(); }); document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); });
    setInterval(function () { if (!document.hidden) run(); }, 15 * 60000); // changes made here are sent right away; this only fetches what other devices changed
  }
  function connect(key, cb) {
    var old = st; st = { key: key, base: {}, head: '', at: 0 };
    call('GET', '').then(function (r) { if (!r['private']) throw fail('wardrobe-data is not private, so nothing was uploaded.', 3); return save([]); }).then(function () { cb(null); return run(); }, function (e) { st = old; cb(e); });
  }
  function disconnect(cb) { st = { key: '', base: {}, head: '', at: 0 }; status.error = ''; save([]).then(function () { cb(null); }, cb); }
  function info() { return { on: !!(st && st.key), at: st ? st.at : 0, busy: status.busy, error: status.error, left: Object.keys(dirty).length }; }
  function keyPage() { return 'https://github.com/settings/personal-access-tokens/new?name=Wardrobe+sync&description=Lets+the+wardrobe+app+save+to+wardrobe-data&target_name=' + encodeURIComponent(owner) + '&expires_in=none&contents=write'; }
  return { mergeSet: mergeSet, plan: plan, hash: hash, mark: mark, start: start, run: run, connect: connect, disconnect: disconnect, info: info, keyPage: keyPage };
})();
