/* Screens and taps. ES5 only: iPad 2 stops at iOS 9. */
(function () {
  'use strict';
  var S = {
    tab: 'today', items: [], looks: [], days: [], trips: [], body: null,
    set: { style: 'minimal', place: null, unit: 'c', cur: '$', nope: [], manual: null, lastBackup: 0 }, wx: null, wxErr: '', wxBusy: false,
    date: Track.key(new Date()), shown: {}, pick: 0, result: null, must: null,
    filter: 'all', q: '', draft: null, isNew: false, places: null, pics: null, lookId: null, room: {}, roomCat: 'top',
    moreStyles: false, fold: {}, seen: null, reading: '', batch: null, month: null, calDay: null, tripId: null, trip: null, trace: null, cropping: null, look: {}, busy: ''
  };
  var main = document.getElementById('main'), nav = document.getElementById('nav'), toastEl = document.getElementById('toast'), toastT;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function byId(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function toast(m) { toastEl.textContent = m; toastEl.className = 'on'; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.className = ''; }, 3600); }
  function deg(c) { return Math.round(S.set.unit === 'f' ? c * 9 / 5 + 32 : c) + '°'; }
  function btn(act, label, cls, arg) { return '<button type="button" class="' + (cls || 'btn') + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + label + '</button>'; }
  function chip(act, arg, label, on) { return '<button type="button" class="chip' + (on ? ' on' : '') + '" aria-pressed="' + !!on + '" data-act="' + act + '" data-arg="' + esc(arg) + '">' + label + '</button>'; }
  function head(a, b) { return '<h1>' + a + (b ? '<br><i>' + b + '.</i>' : '') + '</h1>'; }
  function title(i) { return i.name || (Engine.color(i.color).name + ' ' + (i.rise ? i.rise + ' rise ' : '') + Engine.type(i.type).name.toLowerCase()); }
  // Only real pictures. A piece without one is a plain color card, never a drawing.
  function pic(i, big) {
    var u = Pics.url(i, big);
    if (u) return '<img class="' + (i.cut ? 'cut' : big ? '' : 'melt') + '" data-pic="' + esc(i.id) + '" src="' + u + '"' + (big ? '' : ' loading="lazy" decoding="async"') + ' alt="">';
    if (i.sig) return '<span class="soon"></span>'; // the photo itself is still being read
    if (i.photo) return '<img' + (i.cut ? ' class="cut"' : '') + ' src="' + i.photo + '" alt="">';
    return '<span class="nopic"><i style="background:' + (i.hex || Engine.color(i.color).hex) + '"></i><small>No photo yet</small></span>';
  }
  function money(n) { return esc(S.set.cur) + (n >= 1000 ? Math.round(n) : Math.round(n * 100) / 100 % 1 ? n.toFixed(2) : Math.round(n)); }
  function shelfOf(t) { return Engine.shelf({ type: t.id, cat: t.cat }); }
  function wearable(c) { return c.id !== 'other'; }
  function today0() { return Track.key(new Date()); }
  function dayName(k, long) { var t = today0(); return k === t ? 'Today' : k === Track.add(t, 1) ? 'Tomorrow' : Track.date(k).toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', day: 'numeric' }); }
  function rest(i) { return Track.resting(i, today0()); }
  function restMap(k) { var m = {}; S.items.forEach(function (i) { if (Track.resting(i, k)) m[i.id] = 1; }); return m; }
  function under(i, r) { var n = r ? Track.restLeft(i, today0()) : 0; return esc(n ? 'Worn, back in ' + n + (n === 1 ? ' day' : ' days') : [i.brand, i.size].filter(Boolean).join(', ') || Engine.type(i.type).name); }
  function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function saveFail(e) { toast(e && e.name === 'QuotaExceededError' ? 'Not saved: this device is out of storage space.' : 'Not saved. Please try again.'); }
  function saveSet(cb) { Store.write([['put', 'set', S.set]], function (e) { if (e) saveFail(e); if (cb) cb(e); }); }

  // ---------- weather ----------
  var CLOUD = 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.1 3.5 3.5 0 0 0 7 18z', HIGH = 'M7 14.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 7.6 3.5 3.5 0 0 0 7 14.5z', MOON = 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
    SKY = {
      sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M19.2 4.8l-1.8 1.8M6.6 17.4l-1.8 1.8', moon: MOON,
      partly: 'M8.5 20h8.7a3.4 3.4 0 0 0 .5-6.76A5.1 5.1 0 0 0 7.9 14.2 2.95 2.95 0 0 0 8.5 20zM5.3 13.2a4.2 4.2 0 1 1 7.6-3.3M9 1.8v2M1.8 9h2M3.9 3.9l1.4 1.4M14.1 3.9l-1.4 1.4', cloud: CLOUD,
      fog: 'M7 13.5h10a3.6 3.6 0 0 0 .5-7.15A5.5 5.5 0 0 0 6.7 7.4 3.1 3.1 0 0 0 7 13.5zM4 17h16M7 20.5h10', drizzle: HIGH + 'M9 18v1.5M15 18v1.5', rain: HIGH + 'M8.5 17.5l-1.3 4M12.7 17.5l-1.3 4M16.9 17.5l-1.3 4',
      storm: HIGH + 'M12.8 16l-2.6 3.4h3.4L11 22.8', snow: HIGH + 'M8 18v.01M12 18v.01M16 18v.01M10 21.4v.01M14 21.4v.01'
    };
  function sky(kind, night) { return '<svg class="sky ' + kind + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (SKY[night && kind === 'sun' ? 'moon' : night && kind === 'partly' ? 'cloud' : kind] || CLOUD) + '"/></svg>'; }
  // An hour the way this device writes it: 3 PM or 15:00.
  function clock(h) { return new Date(2020, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/:00(?=\s?[ap])/i, '').replace(/\s/g, '\u00a0'); }
  function context() {
    var m = S.set.manual;
    if (m) { var k = m.sky || (m.rain ? 'rain' : 'cloud'); return { feels: m.t, temp: m.t, lo: m.t, hi: m.t, rain: k === 'rain', snow: k === 'snow', sunny: k === 'sun', kind: k, chance: k === 'rain' ? 100 : 0, words: Weather.name(k), manual: true }; }
    return S.wx ? Weather.day(S.wx, S.date) : null;
  }
  function refreshWeather(force) {
    if (S.set.manual || !S.set.place || S.wxBusy) return;
    if (!force && S.wx && Date.now() - S.wx.at < 45 * 6e4) return;
    var place = S.set.place; S.wxBusy = true; S.wxErr = '';
    Weather.fetchFor(place, function (err, d) {
      S.wxBusy = false;
      if (place !== S.set.place) return refreshWeather(true);
      if (err) S.wxErr = err.message; else { S.wx = d; Store.write([['put', 'wx', d]]); }
      if (S.tab === 'today' && !S.draft) { if (!err) S.result = null; render(true); }
    });
  }
  function setPlace(p) { S.set.place = p; S.set.manual = null; S.places = null; S.wx = null; S.result = null; saveSet(); refreshWeather(true); render(); }
  function locate() {
    if (!navigator.geolocation) return toast('This device cannot share its location. Search for your city instead.');
    toast('Finding your location');
    navigator.geolocation.getCurrentPosition(function (p) {
      setPlace({ name: 'Your location', lat: Math.round(p.coords.latitude * 10) / 10, lon: Math.round(p.coords.longitude * 10) / 10 });
    }, function () { toast('Location is not available. Search for your city instead.'); }, { timeout: 15000, maximumAge: 36e5 });
  }

  function weatherBox() {
    var h = '<section class="wx">';
    if (S.wxBusy) h += '<div class="wx-d"><strong>Getting the weather</strong></div>';
    else {
      h += '<div class="wx-d"><strong>' + (S.set.place ? 'No forecast right now' : 'What is the weather where you are?') + '</strong><span>' + esc(S.set.place ? (S.wxErr || 'The saved forecast is out of date.') : 'Outfits are matched to it.') + '</span></div><div class="wx-b">' +
        (S.set.place ? btn('wx-retry', 'Try again') : btn('locate', 'Use my location')) + btn('manual', 'Set it by hand', 'btn ghost') + (S.set.place ? '' : btn('tab', 'Search city', 'link', 'settings')) + '</div>';
    }
    return h + '</section>';
  }

  // ---------- today ----------
  function make(c) {
    if (S.must && !byId(S.must)) S.must = null;
    // The looks of a day stay as they are, also when the app is opened again or the forecast moves a little. New ideas, Not for me,
    // another style, a piece that went to the wash or a real change in the weather bring new ones.
    var sh = S.shown[S.date], key = S.set.style + '|' + (S.must || ''), st = sh && sh.sets && sh.sets[key], on = {};
    dayEntries(S.date).forEach(function (d) { d.items.forEach(function (id) { on[id] = 1; }); });
    if (st && st.n === (sh.n || 0) && Math.abs(st.f - c.feels) < 7 && st.l.length && st.l.every(function (l) { return l.i.every(function (id) { var i = byId(id); return i && (!Track.resting(i, S.date) || on[id]); }) && S.set.nope.indexOf(Engine.mixKey(l.i.map(byId))) < 0; })) {
      S.result = { outfits: st.l.map(function (l) { var items = l.i.map(byId); return { items: items, style: l.s || undefined, reasons: Engine.explain(items, c, l.s || S.set.style) }; }), missing: st.m || [] };
      S.pick = Math.min(st.p || 0, st.l.length - 1); return;
    }
    S.result = Engine.suggest(S.items, c, S.set.style, { seed: Track.seed(S.date, (S.shown[S.date] || {}).n), bonus: Track.rest(S.items, S.days, S.shown, S.date), mustId: S.must, avoid: S.set.nope, pairs: taste(), rest: restMap(S.date) }); S.pick = 0;
    if (S.date < today0() || !S.result.outfits.length) return;
    sh = S.shown[S.date] || (S.shown[S.date] = { i: [], n: 0 }); if (!sh.sets || Object.keys(sh.sets).length > 7) sh.sets = {};
    sh.sets[key] = { n: sh.n || 0, f: c.feels, p: 0, m: S.result.missing, l: S.result.outfits.map(function (o) { return { i: o.items.map(function (i) { return i.id; }), s: o.style || '' }; }) };
    Store.write([['put', 'shown', S.shown]], null, true);
  }
  // What the owner has shown to like: pairs from saved and worn looks count for a look, pairs from turned-down looks against it.
  function taste() {
    var m = {};
    function add(ids, v) { var i, j, k; ids = ids.filter(byId).sort(); for (i = 0; i < ids.length; i++) for (j = i + 1; j < ids.length; j++) { k = ids[i] + '|' + ids[j]; m[k] = Math.max(-6, Math.min(2, (m[k] || 0) + v)); } }
    S.looks.forEach(function (l) { add(l.items, 1.2); }); S.days.forEach(function (d) { if (d.done) add(d.items, 0.6); }); S.set.nope.forEach(function (k) { add(k.split(','), -2); });
    return m;
  }
  function tiles(items) {
    var at = Engine.slots(items), over = at.layer, below = at.under; if (over && !Engine.opens(over)) over = null;
    return '<ol class="key">' + items.map(function (i, n) {
      var how = i === over ? 'worn open' : i === below ? 'underneath' : '';
      return '<li><button type="button" data-act="edit" data-arg="' + esc(i.id) + '"><b>' + (n + 1) + '.</b><span><i>' + esc(title(i)) + '</i>' + (i.brand || i.size || how ? ' <small>' + [i.brand || i.size ? under(i) : '', how].filter(Boolean).join(', ') + '</small>' : '') + '</span></button></li>';
    }).join('') + '</ol>';
  }
  // The outfit laid out side by side on paper. Positions are percentages: left, top, width, height. Nothing overlaps.
  // Two columns for a tall space: coat and layer on the left, top and bottom on the right, small things wherever there is room.
  function tallPos(by) {
    var side = ['extra', 'bag', 'shoes'].filter(function (k) { return by[k]; }), n = side.length, two = by.coat && by.layer, one = by.coat || by.layer, p, rows;
    p = { top: [50, 2, 48, two ? 29 : 34], bottom: [50, two ? 32 : 37, 48, two ? 46 : 61], dress: [50, 2, 48, two ? 76 : 94], coat: [1, 2, 48, two ? 36 : 38], layer: two ? [1, 40, 48, 36] : [1, 2, 48, 38] };
    if (two) { rows = n === 1 ? [[30, 40]] : n === 2 ? [[8, 38], [54, 38]] : [[1, 30], [35, 30], [69, 30]]; side.forEach(function (k, i) { p[k] = [rows[i][0], 80, rows[i][1], 18]; }); }
    else { rows = one ? [[[52, 36]], [[43, 26], [71, 27]], [[42, 17], [61, 18], [81, 17]]][n - 1] : [[[34, 40]], [[10, 36], [54, 38]], [[4, 28], [36, 28], [68, 28]]][n - 1]; side.forEach(function (k, i) { p[k] = [4, rows[i][0], 42, rows[i][1]]; }); }
    return p;
  }
  function flat(items, numbers, tall) {
    var by = {}, at = Engine.slots(items); Object.keys(at).forEach(function (k) { by[k] = { i: at[k], n: items.indexOf(at[k]) + 1 }; });
    var pos = by.coat || by.layer ? { top: [38, 4, 34, 33], bottom: [38, 40, 34, 56], dress: [37, 4, 36, 86], coat: [3, 4, 34, by.layer ? 50 : 64], layer: by.coat ? [3, 58, 34, 37] : [3, 4, 34, 46], extra: [74, 5, 23, 20], bag: [74, 31, 23, 27], shoes: [74, 66, 23, 27] }
      : { top: [6, 3, 50, 37], bottom: [8, 42, 46, 56], dress: [6, 4, 50, 88], extra: [65, 6, 28, 22], bag: [64, 34, 30, 28], shoes: [64, 68, 30, 26] };
    // Shoes, bag and accessory share the right side. The fewer there are, the bigger they get.
    if (tall) pos = tallPos(by);
    var side = tall ? [] : ['extra', 'bag', 'shoes'].filter(function (k) { return by[k]; }), rows = side.length === 1 ? [[48, 44]] : side.length === 2 ? [[8, 38], [54, 40]] : null;
    if (rows) side.forEach(function (k, n) { pos[k] = [pos[k][0], rows[n][0], pos[k][2] + 1, rows[n][1]]; });
    // The piece worn underneath lies just below the top, smaller.
    if (by.under && pos.top) { var q0 = pos.top; pos.top = [q0[0], q0[1], q0[2], q0[3] * 0.62]; pos.under = [q0[0] + q0[2] * 0.2, q0[1] + q0[3] * 0.66, q0[2] * 0.6, q0[3] * 0.34]; }
    return '<span class="flat">' + ['coat', 'layer', 'bottom', 'dress', 'top', 'under', 'shoes', 'bag', 'extra'].map(function (k) {
      var q = pos[k]; return by[k] ? '<span style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + q[2] + '%;height:' + q[3] + '%">' + (numbers ? '<em>' + by[k].n + '.</em>' : '') + pic(by[k].i, numbers) + '</span>' : '';
    }).join('') + '</span>';
  }
  function stage(items, tall) { return '<div class="stage">' + flat(items, true, tall) + '</div>'; }
  function dayEntries(k) { return S.days.filter(function (d) { return d.date === k; }); }
  function live(l) { return l.items.map(byId).filter(Boolean); }
  function wearLabel() { return S.date > today0() ? 'Plan for ' + dayName(S.date) : S.date === today0() ? 'Wear this' : 'I wore this'; }
  // The weather in one line. Tap it to change the place or set it by hand.
  function glance(c) {
    var n = c.now || c;
    return '<button type="button" class="glance" data-act="tab" data-arg="settings">' + sky(c.wet && Weather.isWet(n.kind) ? c.kind : n.kind, n.night) + '<span class="deg"><b>' + deg(n.temp) + '</b>' + (c.manual ? '' : '<em>High ' + deg(c.high) + '</em>') + '</span><span>' + esc(Weather.say(c, clock)) + (c.manual ? ', set by hand' : '') +
      (c.manual ? '' : '<small>Feels ' + deg(c.lo) + (deg(c.lo) === deg(c.hi) ? '' : ' to ' + deg(c.hi)) + ', ' + Math.round(c.chance) + '% ' + (c.snow ? 'snow' : 'rain') + (c.windy ? ', windy' : '') + (c.stale || S.wxErr ? ', not updated' : '') + '</small>') + '</span></button>';
  }
  // Remembers which look was on screen each day, on this device only, so the next days bring something else.
  function note(items, more) {
    var old = S.shown[S.date] || { i: [], n: 0 }, ids = items ? items.map(function (i) { return i.id; }) : old.i, n = old.n + (more ? 1 : 0), first = Track.add(today0(), -10), k;
    if (S.date < today0() || n === old.n && ids.join() === old.i.join()) return;
    old = S.shown[S.date] || {}; old.i = ids; old.n = n; S.shown[S.date] = old; for (k in S.shown) if (k < first) delete S.shown[k];
    Store.write([['put', 'shown', S.shown]], null, true);
  }
  function today() {
    var c = context(), t = today0(), h = '<header class="top slimtop">' + head('What to wear', S.date === today0() ? 'today' : S.date === Track.add(today0(), 1) ? 'tomorrow' : dayName(S.date, true).split(',')[0]) + (c ? glance(c) : '') + '</header><div class="chips tabs" data-tabs="days">', r, o, must, i, k, w, plan;
    for (i = 0; i < 7; i++) { k = Track.add(t, i); w = !S.set.manual && S.wx && Weather.day(S.wx, k); h += chip('date', k, (w ? sky(w.kind, w.night) + '<span class="sr">' + esc(w.words) + ' </span>' : '') + dayName(k), S.date === k); }
    if (S.date > Track.add(t, 6)) h += chip('date', S.date, dayName(S.date), true);
    h += '</div>' + (c ? '' : weatherBox());
    plan = dayEntries(S.date).filter(function (d) { return !d.done; })[0];
    if (plan && live(plan).length) h += '<section class="panel plan"><div class="thumb">' + flat(live(plan)) + '</div><div><h2>Planned for ' + dayName(S.date) + '</h2><p>' + live(plan).map(function (x) { return esc(title(x)); }).join(', ') + '</p><div class="row">' + (S.date <= t ? btn('did', 'I wore this', 'btn', plan.id) : '') + btn('undo', 'Remove', 'btn ghost', plan.id) + '</div></div></section>';
    var did = dayEntries(S.date).filter(function (d) { return d.done && live(d).length; }), w0;
    if (did.length && S.more !== S.date && !S.must) {
      w0 = did[S.wornPick == null ? did.length - 1 : Math.min(S.wornPick, did.length - 1)]; o = live(w0);
      return h + '<section class="look front">' + stage(o, true) + '<div class="info"><div class="row"><div class="seg">' + did.map(function (x, n) { return chip('worn-pick', n, did.length > 1 ? 'Worn ' + (n + 1) : S.date === t ? 'Wearing today' : 'Worn', x === w0); }).join('') + '</div><div class="alt">' + btn('more', 'Other ideas', 'link') + '</div></div>' +
        '<div class="row acts">' + btn('save-worn', 'Save look', 'btn ghost', w0.id) + btn('swap-worn', 'Swap pieces', 'btn ghost', w0.id) + btn('undo', 'Remove', 'btn ghost', w0.id) + '</div>' + tiles(o) + (c ? '<p class="why">' + Engine.explain(o, c, S.set.style).text.map(esc).join(' ') + '</p>' : '') + '</div></section>';
    }
    if (!S.items.length) return h + '<section class="empty"><h2>Start with your clothes</h2><p>Add a top, a bottom and a pair of shoes, and the first outfit appears here.</p>' + btn('add', 'Add a piece') + '</section>';
    h += '<div class="chips tabs' + (S.moreStyles ? ' all' : '') + '" data-tabs="styles">' + [Engine.AUTO].concat(Engine.STYLES).filter(function (s, i) { return S.moreStyles || i < 6 || s.id === S.set.style; }).map(function (s) { return chip('style', s.id, s.name, s.id === S.set.style); }).join('') + btn('more-styles', S.moreStyles ? 'Fewer styles' : 'All ' + Engine.STYLES.length + ' styles', 'link') + '</div>';
    if (!c) return h;
    if (!S.result) make(c);
    r = S.result; must = S.must && byId(S.must);
    if (must) h += '<p class="note">Built around: <strong>' + esc(title(must)) + '</strong> ' + btn('unmust', 'Clear', 'link') + '</p>';
    r.missing.forEach(function (m) { h += '<p class="note">' + esc(m) + '</p>'; });
    if (!r.outfits.length) return h + '<section class="empty"><h2>No outfit to show</h2><p>You need a top and a bottom, or a dress, that are clean and that you have not turned down.</p>' + btn('add', 'Add a piece') + (S.set.nope.length ? btn('nope-clear', 'Bring back turned-down outfits', 'btn ghost') : '') + '</section>';
    o = r.outfits[Math.min(S.pick, r.outfits.length - 1)]; note(o.items);
    return h + '<section class="look front">' + stage(o.items, true) + '<div class="info"><div class="row"><div class="seg">' + r.outfits.map(function (x, i) { return chip('pick', i, 'Look ' + (i + 1), i === S.pick); }).join('') + '</div>' + '<div class="alt">' + btn('shuffle', 'New ideas', 'link') + btn('nope', 'Not for me', 'link') + '</div></div>' +
      '<div class="row acts">' + btn('wear', wearLabel()) + btn('save-look', 'Save look', 'btn ghost') + btn('swap', 'Swap pieces', 'btn ghost') + '</div>' +
      tiles(o.items) + '<p class="why">' + (S.set.style === 'auto' ? '<b>' + esc(o.reasons.style) + '.</b> ' : '') + o.reasons.text.map(esc).join(' ') + '</p></div></section>';
  }

  // ---------- dressing room ----------
  function worn() { return ['coat', 'layer', 'top', 'under', 'dress', 'bottom', 'shoes', 'bag', 'extra'].map(function (k) { return S.room[k] && byId(S.room[k]); }).filter(Boolean); }
  function fill(items) { var o = Engine.slots(items), k; S.room = {}; for (k in o) S.room[k] = o[k].id; }
  function wearing(i) { return Object.keys(S.room).filter(function (k) { return S.room[k] === i.id; })[0]; }
  // Puts a piece on or takes it off. A button-up goes open over the top that is there, or slips under nothing and is the top itself.
  // A tank or cami goes underneath a top that is there, and stays underneath when a top is put on over it.
  function tryOn(i) {
    var r = S.room, at = wearing(i), t = r.top && byId(r.top), l;
    if (at) { delete r[at]; if (at === 'top' && r.under) { r.top = r.under; delete r.under; } }
    else if (Engine.opens(i) && !(t && Engine.base(t) && r.layer)) r[t && !Engine.opens(t) || r.dress ? 'layer' : 'top'] = i.id;
    else if (i.cat === 'top' && Engine.base(i) && t && !Engine.base(t) && !(Engine.opens(t) && !r.layer)) r.under = i.id;
    else {
      if (/top|dress/.test(i.cat) && t && Engine.opens(t) && !r.layer) { r.layer = t.id; delete r.top; }
      else if (i.cat === 'top' && t && Engine.base(t) && !Engine.base(i)) r.under = t.id;
      r[i.cat] = i.id; if (i.cat === 'dress') { delete r.top; delete r.bottom; delete r.under; } else if (/top|bottom/.test(i.cat)) delete r.dress;
    }
    l = r.layer && byId(r.layer); if (l && Engine.opens(l) && !r.top && !r.dress) { r.top = l.id; delete r.layer; }
  }
  // Something in the look so far that this piece picks up, like a red logo for red laces.
  function hit(i, on) { var id = ''; on.forEach(function (x) { var e = x.cat !== i.cat && Engine.echoes([x, i])[0]; if (e && !id) id = e.id; }); return id; }
  function room() {
    var on = worn(), l = S.items.filter(function (i) { return Engine.shelf(i) === S.roomCat; }), hits = {}; l.forEach(function (i) { hits[i.id] = hit(i, on); }); l.sort(function (a, b) { return !!hits[b.id] - !!hits[a.id] || b.added - a.added; });
    var h = '<header class="top">' + head('Dressing', 'room') + (on.length ? btn('room-clear', 'Take everything off', 'link') : '') + '</header><section class="look"><div class="stick">' + (on.length ? stage(on) : '<div class="stage"><p class="soft pad">Tap pieces to build a look. They appear here.</p></div>') + '</div><div class="info">';
    h += '<div class="chips tabs" data-tabs="room">' + Engine.SHELVES.filter(wearable).map(function (c) { return chip('room-cat', c.id, c.name, S.roomCat === c.id); }).join('') + '</div>';
    h += l.length ? '<div class="tiles">' + l.map(function (i) {
      var is = !!wearing(i);
      return '<button type="button" class="tile' + (is ? ' sel' : '') + (rest(i) ? ' washing' : '') + '" aria-pressed="' + is + '" data-act="try" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + esc(title(i)) + '</b><small>' + (hits[i.id] ? '<span class="hit">Matches the ' + Engine.color(hits[i.id]).name.toLowerCase() + '</span>' : under(i, true)) + '</small></button>';
    }).join('') + '</div>' : '<p class="soft pad">Nothing in this category yet.</p>' + btn('add', 'Add a piece');
    if (on.length) h += '<h2 class="new">Your look</h2><p>' + on.map(function (i) { return esc(title(i)); }).join(', ') + '</p><div class="row">' + btn('room-wear', wearLabel()) + btn('room-save', 'Save look', 'btn ghost') + '</div>';
    else if (l.length) h += '<p class="soft">Tap a piece to put it on. Tap it again to take it off.</p>';
    return h + '</div></section>';
  }

  // ---------- wardrobe ----------
  function match(i) {
    if (S.filter === 'wash' ? !rest(i) : S.filter !== 'all' && Engine.shelf(i) !== S.filter) return false;
    return !S.q || [title(i), i.rise ? i.rise + ' rise' : '', i.brand, i.size, i.notes, Engine.type(i.type).name, Engine.color(i.color).name, Engine.accs(i).map(function (a) { return Engine.color(a).name; }).join(' ')].join(' ').toLowerCase().indexOf(S.q.toLowerCase()) >= 0;
  }
  function grid() {
    var l = S.items.filter(match).sort(function (a, b) { return b.added - a.added; });
    if (!l.length) return '<p class="soft pad">' + (S.items.length ? 'Nothing here matches.' : 'Your wardrobe is empty. Add your first piece.') + '</p>';
    return '<div class="grid">' + l.map(function (i) {
      return '<button type="button" class="card' + (rest(i) ? ' washing' : '') + '" data-act="edit" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + esc(title(i)) + '</b><small>' + under(i, true) + '</small></button>';
    }).join('') + '</div>';
  }
  // Pieces saved with a photo while everything was left on the starting choice.
  function unread() { return S.items.filter(function (i) { return i.photo && !i.sample && !i.lab && i.type === 'tee'; }); }
  function batchBox() {
    if (S.batch) return '<p class="note">Labeling ' + Math.min(S.batch.done + 1, S.batch.all) + ' of ' + S.batch.all + (S.batch.load != null && S.batch.load < 100 ? '. Getting the photo reader ready, ' + S.batch.load + '%' : '') + '. Keep the app open.</p>';
    var n = unread().length; if (!n) return '';
    return '<p class="note">' + (n === 1 ? 'One photo has' : n + ' photos have') + ' no label yet. ' + (Reader.able ? btn('label-all', 'Label ' + (n === 1 ? 'it' : 'them') + ' for me', 'link') : 'Open the app on your phone to label ' + (n === 1 ? 'it' : 'them') + '. This device is too old to read photos.') + '</p>';
  }
  // Pieces saved before the app could read real colors.
  function dull() { return S.items.filter(function (i) { return i.photo && !i.sample && !i.hex; }); }
  function colorBox() {
    if (S.coloring) return '<p class="note">Reading the colors. Keep the app open.</p>'; var n = dull().length; if (!n) return '';
    return '<p class="note">The app can now pick colors straight from your photos. ' + btn('color-all', 'Fix ' + (n === 1 ? 'the color of 1 piece' : 'the colors of ' + n + ' pieces'), 'link') + ' ' + btn('color-keep', 'Keep mine', 'link') + '</p>';
  }
  function colorAll(keep) {
    if (S.coloring) return; var l = dull().map(function (i) { return i.id; }), done = 0; S.coloring = true; keep = keep === true; render(true);
    function end(msg) { S.coloring = false; S.result = null; if (!S.draft) render(true); toast(msg); }
    (function next() {
      if (!l.length) return end(keep ? 'Your colors stay as they are.' : done + (done === 1 ? ' piece' : ' pieces') + ' done. Tap one to check it.');
      var id = l.shift(), i = byId(id); if (!i || i.hex) return next();
      function put(r) {
        var n = byId(id); if (!n || n.hex || S.draft && S.draft.id === id) return next(); n = copy(n);
        if (keep || !r) { n.hex = Engine.color(n.color).hex; n.mine = 'ma'; } else paint(n, r);
        Store.write([['put', 'item:' + id, n]], function (e) { if (e) return end('Not saved. Please try again.'); S.items = S.items.map(function (x) { return x.id === id ? n : x; }); done++; setTimeout(next, 0); });
      }
      if (keep) put(); else Photo.fromData(i.photo, function (cv) { put(Photo.colors(cv, i.cut, null, i.type)); });
    })();
  }
  function drawBatch() { var n = document.getElementById('batch'); if (n) n.innerHTML = batchBox(); }
  function labelAll() {
    if (S.batch) return; var l = unread().map(function (i) { return i.id; }), found = 0; S.batch = { done: 0, all: l.length, load: null }; drawBatch();
    function end(msg) { S.batch = null; S.result = null; if (S.tab === 'wardrobe' && !S.draft) render(true); toast(msg); }
    (function next() {
      if (!l.length) return end(found + (found === 1 ? ' piece' : ' pieces') + ' labeled. Tap one to check it.');
      var id = l.shift(), i = byId(id); if (!i || i.lab || S.draft && S.draft.id === id) { S.batch.done++; return next(); }
      Photo.fromData(i.photo, function (cv) {
        Reader.read(cv, function (e, r) {
          if (e) return end(e.message); var n = byId(id); if (!n || n.lab || S.draft && S.draft.id === id) { S.batch.done++; return next(); }
          n = copy(n); label(n, Products.guess(n.name).type || r.types[0], r);
          Store.write([['put', 'item:' + id, n]], function (e2) {
            if (e2) return end('Not saved. Please try again.'); S.items = S.items.map(function (x) { return x.id === id ? n : x; }); found++; S.batch.done++; drawBatch(); var g = document.getElementById('grid'); if (g) fillIn(g, grid()); next();
          });
        }, function (p) { if (S.batch) { S.batch.load = p; drawBatch(); } });
      });
    })();
  }
  function wardrobe() {
    var sample = S.items.some(function (i) { return i.sample; });
    return '<header class="top">' + head('Your', 'wardrobe') + btn('add', 'Add a piece') + '</header>' +
      '<input class="search" id="q" type="text" autocorrect="off" placeholder="Search name, brand, size or color" aria-label="Search" value="' + esc(S.q) + '">' +
      '<div class="chips tabs" data-tabs="filter">' + chip('filter', 'all', 'All ' + S.items.length, S.filter === 'all') + Engine.SHELVES.map(function (c) { return chip('filter', c.id, c.name, S.filter === c.id); }).join('') + chip('filter', 'wash', 'Worn this week ' + S.items.filter(rest).length, S.filter === 'wash') + '</div>' +
      (S.filter === 'wash' && S.items.some(rest) ? '<p class="soft">These come back by themselves a week after you wore them.</p><p>' + btn('washed', 'Make all available now') + '</p>' : '') +
      (sample ? '<p class="note">These include example clothes. ' + btn('unsample', 'Remove examples', 'link') + '</p>' : '') + colorBox() + '<div id="batch">' + batchBox() + '</div><div id="grid">' + grid() + '</div>';
  }

  // ---------- saved ----------
  function saved() {
    var h = '<header class="top">' + head('Saved', 'looks') + '</header>', open = null;
    if (!S.looks.length) return h + '<p class="soft pad">When you like an outfit on the Today page, tap Save look and it is kept here.</p>';
    S.looks.forEach(function (l) { if (l.id === S.lookId) open = l; });
    if (open) h += '<section class="look">' + stage(live(open)) + '<div class="info">' + tiles(live(open)) + '<div class="row">' + btn('wear-look', wearLabel(), 'btn', open.id) + btn('swap-look', 'Swap pieces', 'btn ghost', open.id) + btn('del-look', 'Remove look', 'btn ghost', open.id) + '</div></div></section>';
    return h + '<div class="grid looks">' + S.looks.slice().sort(function (a, b) { return b.at - a.at; }).map(function (l) {
      return '<button type="button" class="card' + (l.id === S.lookId ? ' sel' : '') + '" data-act="open-look" data-arg="' + esc(l.id) + '"><span class="ph tall">' + flat(live(l)) + '</span><b>' + esc(Engine.style(l.style).name) + '</b><small>' + live(l).length + ' pieces</small></button>';
    }).join('') + '</div>';
  }

  // ---------- calendar and trips ----------
  function tripDay(k) { var r = null; S.trips.forEach(function (t) { t.days.forEach(function (d) { if (d.date === k) r = { trip: t, day: d }; }); }); return r; }
  function calendar() {
    if (S.trip) return tripForm(); if (S.tripId) { var t = tripBy(S.tripId); if (t) return tripView(t); }
    var m = S.month || (S.month = today0().slice(0, 7)), y = +m.slice(0, 4), mo = +m.slice(5) - 1, sel = S.calDay || (S.calDay = today0()), t0 = today0(), td = tripDay(sel), list = dayEntries(sel);
    var h = '<header class="top">' + head(new Date(y, mo, 1).toLocaleDateString('en-US', { month: 'long' }), y) + '<div>' + btn('month', 'Earlier', 'link', -1) + btn('month', 'Later', 'link', 1) + '</div></header><div class="cal">';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(function (d) { h += '<span class="wd">' + d + '</span>'; });
    Track.month(y, mo).forEach(function (k) {
      if (!k) { h += '<span class="cell off"></span>'; return; }
      var e = dayEntries(k), tr = tripDay(k), items = e.length ? live(e[0]) : tr ? live(tr.day) : [];
      h += '<button type="button" class="cell' + (k === sel ? ' sel' : '') + (k === t0 ? ' now' : '') + '" data-act="cal-day" data-arg="' + k + '" aria-label="' + dayName(k, true) + (items.length ? ', has an outfit' : '') + '"><i>' + (+k.slice(8)) + '</i>' + (items.length ? '<span class="mini' + (e.length && e[0].done ? '' : ' planned') + '">' + flat(items) + '</span>' : '') + (tr ? '<em>' + esc(tr.trip.name) + '</em>' : '') + '</button>';
    });
    h += '</div><p class="soft">Faded outfits are planned. Solid ones were worn. Tap a day to see its outfit.</p><section class="panel" id="day"><h2>' + dayName(sel, true) + '</h2>';
    list.forEach(function (d) { var it = live(d); h += '<section class="look">' + stage(it) + '<div class="info"><div class="row">' + (d.done ? '<strong>Worn</strong>' : '<strong>Planned</strong>' + (sel <= t0 ? btn('did', 'I wore this', 'btn', d.id) : '')) + '</div>' + tiles(it) + '<div class="row">' + btn('swap-worn', 'Swap pieces', 'btn ghost', d.id) + btn('save-worn', 'Save look', 'btn ghost', d.id) + btn('undo', 'Remove', 'btn ghost', d.id) + '</div></div></section>'; });
    if (td) h += '<p>Trip: <strong>' + esc(td.trip.name) + '</strong> ' + btn('trip-open', 'Open trip', 'link', td.trip.id) + '</p>';
    if (!list.length && !td) h += '<p class="soft">Nothing here yet.</p>';
    h += '<div class="row">' + (sel >= t0 ? btn('ideas', 'Get outfit ideas', 'btn', sel) : '') + btn('dress-day', 'Pick pieces myself', 'btn ghost', sel) + '</div>';
    if (S.looks.length) h += '<h3>' + (sel > t0 ? 'Plan' : 'Log') + ' a saved look</h3><div class="strip">' + S.looks.map(function (l) { return '<button type="button" data-act="cal-look" data-arg="' + esc(l.id) + '" aria-label="Saved look">' + flat(live(l)) + '</button>'; }).join('') + '</div>';
    h += '</section><section class="panel"><h2>Trips</h2>';
    S.trips.slice().sort(function (a, b) { return a.days[0].date < b.days[0].date ? -1 : 1; }).forEach(function (t) { h += btn('trip-open', '<b>' + esc(t.name) + '</b> ' + esc(t.place) + ', ' + dayName(t.days[0].date) + ', ' + t.days.length + (t.days.length === 1 ? ' day' : ' days'), 'li', t.id); });
    return h + '<div class="row">' + btn('trip-new', 'Plan a trip') + '</div></section>';
  }
  function tripBy(id) { return S.trips.filter(function (t) { return t.id === id; })[0]; }
  function tripForm() {
    var t = S.trip;
    return '<header class="top">' + head('Plan', 'a trip') + btn('trip-cancel', 'Close', 'link') + '</header><section class="panel f"><label for="t-place">Where to?</label><div class="row"><input id="t-place" data-t="q" type="text" autocorrect="off" placeholder="City" value="' + esc(t.q) + '">' + btn('trip-city', 'Search') + '</div>' +
      (t.place ? '<p>Going to <strong>' + esc(t.place.name) + '</strong>' + (t.place.region ? ', ' + esc(t.place.region) : '') + '</p>' : '') + (t.found ? (t.found.length ? '<div class="list">' + t.found.map(function (p, i) { return btn('trip-place', '<b>' + esc(p.name) + '</b> ' + esc(p.region), 'li', i); }).join('') + '</div>' : '<p class="soft">No city found with that name.</p>') : '') +
      '<div class="two even"><div><label for="t-from">First day</label><input id="t-from" data-t="from" type="date" value="' + esc(t.from) + '"></div><div><label for="t-to">Last day</label><input id="t-to" data-t="to" type="date" value="' + esc(t.to) + '"></div></div><label>Style</label><div class="chips">' +
      Engine.STYLES.map(function (s) { return chip('trip-style', s.id, s.name, t.style === s.id); }).join('') + '</div><div class="row">' + (S.busy ? '<strong>' + esc(S.busy) + '</strong>' : btn('trip-make', 'Plan outfits')) + '</div><p class="soft">Up to 21 days. Uses the forecast where there is one, and last year\'s weather for days further ahead.</p></section>';
  }
  function tripItems(t) { var seen = {}, r = []; t.days.forEach(function (d) { live(d).forEach(function (i) { if (!seen[i.id]) { seen[i.id] = 1; r.push(i); } }); }); return r; }
  function tripView(t) {
    var all = tripItems(t), left = all.filter(function (i) { return !t.packed[i.id]; }).length;
    var h = '<header class="top"><h1>' + esc(t.name) + '</h1>' + btn('trip-close', 'Back to calendar', 'link') + '</header><section class="panel"><h2>Packing list</h2><p>' + (all.length ? (left ? left + ' of ' + all.length + ' pieces left to pack' : 'Everything is packed') : 'No outfits yet') + '</p><div class="tiles">' + all.map(function (i) {
      var on = !!t.packed[i.id]; return '<button type="button" class="tile pack' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="pack" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + (on ? '✓ ' : '') + esc(title(i)) + '</b><small>' + (i.wash ? 'Wash before packing' : on ? 'Packed' : 'To pack') + '</small></button>';
    }).join('') + '</div></section>';
    t.days.forEach(function (d, n) { h += '<section class="panel plan"><div class="thumb">' + flat(live(d)) + '</div><div><h2>Day ' + (n + 1) + ', ' + dayName(d.date) + '</h2><p class="soft">' + esc(d.wx) + '</p><p>' + (live(d).map(function (i) { return esc(title(i)); }).join(', ') || 'Not enough clothes for an outfit.') + '</p><div class="row">' + btn('trip-again', 'Another idea', 'btn ghost', n) + (d.date <= today0() && live(d).length ? btn('trip-wore', 'I wore this', 'btn', n) : '') + '</div></div></section>'; });
    return h + '<p>' + btn('trip-redo', 'Plan all days again', 'link') + ' ' + btn('trip-del', 'Delete trip', 'link danger', t.id) + '</p>';
  }
  function wxText(c) { return c ? (c.history ? 'Last year: ' : '') + c.words + ', ' + deg(c.lo) + ' to ' + deg(c.hi) : 'No weather, planned for mild'; }
  // Rewears bottoms, shoes, coats and bags so the suitcase stays small, but not two days running, and brings a fresh top each day. No two days are the same outfit.
  function tripPick(t, n, seed) {
    var d = t.days[n], w = d.w || { feels: 16, lo: 13, hi: 19 }, cat = {}, same = [];
    S.items.forEach(function (i) { cat[i.id] = i.cat; }); t.days.forEach(function (o, i) { if (i !== n && live(o).length) same.push(Engine.mixKey(live(o))); });
    var r = Engine.suggest(S.items, w, t.style, { seed: seed, bonus: Track.trip(t.days.map(function (o) { return { items: live(o).map(function (x) { return x.id; }) }; }), n, cat), ignoreWash: true, avoid: S.set.nope.concat(same), count: 1, pairs: taste() }).outfits[0];
    d.items = r ? r.items.map(function (i) { return i.id; }) : [];
  }
  function tripMake() {
    var f = S.trip, t0 = today0(), last = Track.add(t0, 15), days, fc = null, old = null;
    if (!f.place) return toast('Search for the city and pick it from the list.');
    if (!Track.isKey(f.from) || !Track.isKey(f.to) || f.to < f.from) return toast('Choose the first and last day.');
    days = Track.range(f.from, f.to, 21); S.busy = 'Checking the weather'; render(true);
    function finish() {
      var t = { id: uid('t'), name: f.place.name, place: f.place.region || '', style: f.style, packed: {}, days: days.map(function (k) { var w = (fc && Weather.day(fc, k)) || (old && Weather.day(old, k)); return { date: k, items: [], wx: wxText(w), w: w }; }) };
      t.days.forEach(function (d, n) { tripPick(t, n, 1000 + n * 37); });
      Store.write([['put', 'trip:' + t.id, t]], function (e) { S.busy = ''; if (e) return saveFail(e); S.trips.push(t); S.trip = null; S.tripId = t.id; if (S.tab === 'calendar') render(); });
    }
    function history() { var a = f.from > last ? f.from : Track.add(last, 1), b = days[days.length - 1]; if (b <= last) return finish(); Weather.lastYear(f.place, a, b, function (e, d) { old = e ? null : d; finish(); }); }
    if (f.from <= last && days[days.length - 1] >= t0) Weather.fetchFor(f.place, function (e, d) { fc = e ? null : d; history(); }); else history();
  }

  // ---------- statistics ----------
  function bars(rows, label, val, swatch) {
    var top = rows.length ? rows[0].n : 1, sum = rows.reduce(function (s, r) { return s + r.n; }, 0), cap = rows.length > 8 ? 7 : 8, shown = rows.slice(0, cap), rest = rows.slice(cap).reduce(function (s, r) { return s + r.n; }, 0);
    if (rest) shown = shown.concat([{ id: '', n: rest }]);
    return '<div class="bars">' + shown.map(function (r) {
      return '<div class="bar"><span class="bl">' + (swatch && r.id ? '<i class="dot" style="background:' + Engine.color(r.id).hex + '"></i>' : '') + esc(r.id ? label(r.id) : 'Other') + '</span><span class="track"><span style="width:' + Math.max(1, Math.min(100, r.n / Math.max(top, rest) * 100)) + '%"></span></span><span class="bv">' + val(r.n) + ' <small>' + Math.round(r.n / sum * 100) + '%</small></span></div>';
    }).join('') + '</div>';
  }
  function rank(list, line) { return '<ol class="rank">' + list.map(function (x) { return '<li><button type="button" data-act="edit" data-arg="' + esc(x.item.id) + '"><span class="ph">' + pic(x.item) + '</span><span><b>' + esc(title(x.item)) + '</b>' + line(x) + '</span></button></li>'; }).join('') + '</ol>'; }
  function times(n) { return n + (n === 1 ? ' wear' : ' wears'); }
  function wrapItem(i) { return { item: i }; }
  function stats() {
    var s = Track.stats(S.items, S.days, today0()), cat = {}; Engine.CATS.forEach(function (c) { cat[c.id] = c.name; });
    var h = '<header class="top">' + head('Your closet', 'in numbers') + '</header>'; if (!s.items) return h + '<p class="soft pad">Add clothes and mark outfits as worn, and your numbers appear here.</p>';
    function box(n, l) { return '<div class="num"><b>' + n + '</b><span>' + l + '</span></div>'; }
    h += '<div class="nums">' + box(s.items, 'pieces') + box(s.outfits, 'outfits worn') + box(s.month, 'worn this month') + box(money(s.value), 'closet value') + '</div>';
    if (s.unpriced) h += '<p class="soft">' + s.unpriced + (s.unpriced === 1 ? ' piece has' : ' pieces have') + ' no price, so closet value and cost per wear leave ' + (s.unpriced === 1 ? 'it' : 'them') + ' out.</p>';
    h += '<section class="panel"><h2>Best cost per wear</h2>' + (s.perWear.length ? rank(s.perWear.slice(0, 5), function (x) { return '<span>' + money(x.cost) + ' per wear</span><small>' + money(x.item.price) + ', ' + times(x.item.worn) + '</small>'; }) : '<p class="soft">Add prices and mark outfits as worn to see this.</p>') + '</section>';
    if (s.perWear.length > 5) h += '<section class="panel"><h2>Still earning their keep</h2>' + rank(s.perWear.slice(5).reverse().slice(0, 5), function (x) { return '<span>' + money(x.cost) + ' per wear</span><small>' + money(x.item.price) + ', ' + times(x.item.worn) + '</small>'; }) + '</section>';
    h += '<div class="pairs"><section class="panel"><h2>Most worn</h2>' + (s.most.length ? rank(s.most.slice(0, 5).map(wrapItem), function (x) { return '<span>' + times(x.item.worn) + '</span>'; }) : '<p class="soft">Nothing worn yet.</p>') + '</section><section class="panel"><h2>Never worn' + (s.never.length ? ', ' + s.never.length : '') + '</h2>' + (s.never.length ? rank(s.never.slice(0, 5).map(wrapItem), function (x) { return '<span>' + (x.item.price ? money(x.item.price) : 'No price') + '</span>'; }) : '<p class="soft">You have worn everything.</p>') + '</section></div>';
    h += '<div class="pairs"><section class="panel"><h2>What you own</h2>' + bars(s.cats, function (k) { return cat[k]; }, String) + '</section><section class="panel"><h2>Colors</h2>' + bars(s.colors, function (k) { return Engine.color(k).name; }, String, true) + '</section></div>';
    if (s.brands.length) h += '<section class="panel"><h2>Where your money went</h2>' + bars(s.brands, String, money) + '</section>';
    return h;
  }

  // ---------- settings ----------
  function canFile() { return 'download' in document.createElement('a') || !!navigator.canShare; }
  function syncLine() {
    var i = Sync.info(); if (i.busy) return 'Syncing' + (i.left ? ', ' + i.left + ' left' : ''); if (i.error) return i.error;
    return i.at ? 'Up to date. Last checked at ' + new Date(i.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Connected';
  }
  function syncBox() {
    var h = '<section class="panel"><h2>Sync with your other devices</h2>';
    if (Sync.info().on) return h + '<p id="sync-line">' + esc(syncLine()) + '</p><p class="soft">Clothes, saved looks, calendar, trips and all your settings, location included, sync by themselves.</p><div class="row">' + btn('sync-now', 'Sync now') + btn('sync-off', 'Disconnect this device', 'btn ghost') + '</div></section>';
    return h + '<p>Keeps your phone and iPad the same through your private GitHub storage. Do this once on each device.</p><div class="row tight"><input id="sync-key" type="text" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" aria-label="Sync key" placeholder="Sync key">' + btn('sync-paste', 'Paste', 'btn ghost') + btn('sync-on', 'Connect') + '</div><p class="soft">No key yet? <a class="link" href="' + esc(Sync.keyPage()) + '" target="_blank" rel="noopener">Make one on GitHub</a>. Under Repository access choose Only select repositories, then wardrobe-data.</p></section>';
  }
  function syncStatus() { var n = document.getElementById('sync-line'); if (n) n.textContent = syncLine(); }
  // Puts a change from another device on screen, without disturbing anything being typed.
  var LISTS = { item: 'items', look: 'looks', day: 'days', trip: 'trips' }, drawT = 0;
  function fromSync(k, v) {
    if (k === 'set:main') {
      if (!v) return; var was = JSON.stringify(S.set.place), f; for (f in v) if (f !== 'id' && f !== 'style') S.set[f] = v[f]; S.result = null; // the style picked on another device stays there
      if (JSON.stringify(S.set.place) !== was) S.wx = null; refreshWeather(!S.wx); return redraw();
    }
    var n = LISTS[k.split(':')[0]], id = k.slice(k.indexOf(':') + 1); S[n] = S[n].filter(function (x) { return x.id !== id; }); if (v) S[n].push(n === 'items' ? Engine.upgrade(v) : v);
    S.result = null; redraw();
  }
  function redraw() { clearTimeout(drawT); drawT = setTimeout(function () { var a = document.activeElement; if (!S.draft && !S.trip && !(a && a.tagName === 'INPUT')) render(true); }, 800); }
  function records() { var m = { 'set:main': 1 }; Object.keys(LISTS).forEach(function (t) { S[LISTS[t]].forEach(function (x) { if (!x.sample) m[t + ':' + x.id] = 1; }); }); return m; }
  function record(k) { if (k === 'set:main') { var c = copy(S.set); delete c.lastBackup; c.id = 'main'; return c; } var id = k.slice(k.indexOf(':') + 1); return S[LISTS[k.split(':')[0]]].filter(function (x) { return x.id === id; })[0]; }
  function connect(key) {
    key = String(key || '').trim(); if (!/^(github_pat_|ghp_)\w{20,}$/.test(key)) return toast('That is not a GitHub key. It starts with github_pat_.');
    toast('Connecting'); Sync.connect(key, function (e) { if (e) return toast(e.message); render(true); toast('Connected.'); });
  }
  function settings() {
    var m = S.set.manual, h = '<header class="top">' + head('App', 'settings') + '</header>';
    h += '<section class="panel"><h2>Weather</h2><p>' + (m ? 'Set by hand' : S.set.place ? 'Using ' + esc(S.set.place.name) + (S.set.place.region ? ', ' + esc(S.set.place.region) : '') : 'No place chosen yet') + '</p><div class="row"><input id="city" type="text" autocorrect="off" placeholder="City" aria-label="City">' + btn('city', 'Search') + btn('locate', 'Use my location', 'btn ghost') + '</div>';
    if (S.places) h += S.places.length ? '<div class="list">' + S.places.map(function (p, i) { return btn('place', '<b>' + esc(p.name) + '</b> ' + esc(p.region), 'li', i); }).join('') + '</div>' : '<p class="soft">No city found with that name.</p>';
    h += '<div class="row">' + chip('manual', '', 'Set by hand', !!m) + (m ? btn('t-', 'Colder', 'btn ghost') + '<strong class="big">' + deg(m.t) + '</strong>' + btn('t+', 'Warmer', 'btn ghost') + '</div><div class="row">' + ['sun', 'cloud', 'rain', 'snow'].map(function (k) { return chip('t-sky', k, sky(k) + Weather.name(k), (m.sky || (m.rain ? 'rain' : 'cloud')) === k); }).join('') : '') + '</div><div class="row">' + chip('unit', 'c', 'Celsius', S.set.unit === 'c') + chip('unit', 'f', 'Fahrenheit', S.set.unit === 'f') + '</div></section>';
    h += '<section class="panel"><h2>Currency</h2><div class="chips">' + ['$', '€', '£', '₺', 'CA$', 'A$'].map(function (c) { return chip('cur', c, c, S.set.cur === c); }).join('') + '</div></section>';
    h += syncBox() + '<section class="panel"><h2>Backup and moving to another device</h2><p>' + (Sync.info().on ? 'Your clothes are on this device and in your private GitHub storage.' : 'Your clothes are stored only on this device.') + ' A backup holds everything, photos and history included, and opens in this app on any iPad, phone, computer or screen.</p><p class="soft">' + (S.set.lastBackup ? 'Last backup made ' + new Date(S.set.lastBackup).toLocaleDateString() : 'No backup made on this device yet') + '</p><div class="row">' +
      (canFile() ? btn('backup-file', 'Save backup file') : btn('backup-pics', 'Make backup pictures')) + '<label class="btn ghost file">Restore a backup<input id="restore" type="file" multiple></label></div>';
    if (S.pics) h += '<div class="note"><p><strong>Touch and hold each picture, then tap Save Image.</strong> They look like colored static; that is your wardrobe. Move them at actual size. A smaller copy will not work.</p>' + S.pics.map(function (p, i) { return '<figure class="bk"><img src="' + p + '" alt="Backup picture ' + (i + 1) + '"><figcaption>' + (i + 1) + ' of ' + S.pics.length + '</figcaption></figure>'; }).join('') + '<div>' + btn('pics-done', 'I saved them all') + '</div></div>';
    return h + '</section><p class="soft pad">Weather by Open-Meteo.com; only the place is sent, rounded to about 10 km. Looking up a product link sends that link to microlink.io and its picture address to images.weserv.nl. The photo reader is downloaded once from huggingface.co and jsdelivr.net and runs on this device, so photos are not sent to it. Your own photos stay on this device unless you turn on syncing or move a backup.</p>';
  }

  // ---------- add and edit ----------
  function blank(type) { var t = Engine.type(type || 'tee'); return { id: uid('i'), name: '', brand: '', size: '', notes: '', link: '', price: 0, bought: '', cat: t.cat, type: t.id, color: 'white', hex: '', accent: '', ahex: '', mine: '', pattern: 'solid', warmth: t.warmth, dressy: t.dressy, rain: t.rain, rise: '', sv: 2, lab: 0, styles: [], wash: false, fav: false, photo: '', ratio: 1, cut: false, on: null, added: Date.now(), worn: 0, lastWorn: 0, since: 0, after: Track.washAfter(t.id) }; }
  function shape(d, id) { var t = Engine.type(id); if (d.cat !== t.cat) { d.on = null; d.rise = ''; } d.type = t.id; d.cat = t.cat; d.warmth = t.warmth; d.dressy = t.dressy; d.rain = t.rain; d.after = Track.washAfter(t.id); }
  function setType(id) { shape(S.draft, id); auto(); }
  function auto() { if (!S.touched) S.draft.styles = Engine.suggestStyles(S.draft, S.seen && S.seen.extra); }
  // Puts the colors read from a photo on a piece. What the owner chose stays: mine has m for the main color, a for the accent.
  function paint(d, r) {
    if (!r) return; d.mine = d.mine || '';
    if (d.mine.indexOf('m') < 0) { d.color = r.color; d.hex = r.hex; }
    if (d.mine.indexOf('a') < 0) { var same = r.accent === d.color; d.accent = same ? '' : r.accent; d.ahex = same ? '' : r.ahex; }
  }
  function pick() { if (S.draft && S.base) { paint(S.draft, Photo.colors(S.base.cv, S.base.cut, S.look, S.draft.type)); auto(); } }
  function own(k) { var d = S.draft, m = d.mine || ''; d.mine = (k === 'm' || m.indexOf('m') >= 0 ? 'm' : '') + (k === 'a' || m.indexOf('a') >= 0 ? 'a' : ''); }
  function swatches(act, on) { return '<div class="chips">' + Engine.COLORS.map(function (c) { return '<button type="button" class="sw' + ((Array.isArray(on) ? on.indexOf(c.id) >= 0 : c.id === on) ? ' on' : '') + '" style="background:' + c.hex + '" aria-label="' + c.name + '" data-act="' + act + '" data-arg="' + c.id + '"></button>'; }).join('') + '</div>'; }
  // ---------- color wheel ----------
  // Around the wheel is the hue, towards the middle it fades to grey or white. The slider goes from dark to light.
  function mixer(k) {
    return '<div class="mixer">' + (S.draft.photo ? '<div><canvas id="dip-' + k + '"></canvas><small>Tap the color in your photo</small></div>' : '') + '<div><canvas id="wheel-' + k + '" width="220" height="220"></canvas><small>' + (S.draft.photo ? 'Or drag the dot' : 'Drag the dot') + '</small></div></div>' +
      '<div class="slide"><label for="shade-' + k + '">Dark to light</label><input id="shade-' + k + '" data-shade="' + k + '" type="range" min="0" max="100" value="100"></div>';
  }
  function toHsv(hex) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, x = Math.max(r, g, b), d = x - Math.min(r, g, b);
    return { h: !d ? 0 : ((x === r ? (g - b) / d : x === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, s: x ? d / x : 0, v: x };
  }
  function hsv(h, s, v) { function f(n) { var k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; } return [f(5), f(3), f(1)]; }
  function hexOf(c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); }
  function setHue(k, hex, end) {
    var d = S.draft, id = Engine.family(hex, d.type), box = document.getElementById('hue-' + k), sm;
    if (k === 'm') { d.color = id; d.hex = hex; } else { d.accent = id; d.ahex = hex; } own(k);
    if (end) { auto(); return render(true); }
    box.querySelector('i').style.background = hex; box.querySelector('b').textContent = Engine.color(id).name; sm = box.querySelector('small'); if (sm) sm.textContent = 'Your color';
  }
  function drag(c, fn) {
    var on = false; function at(e, end) { var b = c.getBoundingClientRect(); fn((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, end); }
    c.onpointerdown = function (e) { on = true; try { c.setPointerCapture(e.pointerId); } catch (x) { /* mouse */ } e.preventDefault(); at(e); };
    c.onpointermove = function (e) { if (on) at(e); }; c.onpointerup = function (e) { if (on) { on = false; at(e, true); } }; c.onpointercancel = function () { if (on) { on = false; render(true); } };
  }
  var turn = {}; // where the dot is, so the hue is not lost when a color fades to grey or black
  function startMixer(k) {
    var c = document.getElementById('wheel-' + k); if (!c) return;
    var d = S.draft, id = k === 'm' ? d.color : d.accent, hex = (k === 'm' ? d.hex : d.ahex) || (id ? Engine.color(id).hex : '#ffffff'), w = turn[k];
    if (!w || w.hex !== hex) { w = turn[k] = toHsv(hex); w.hex = hex; }
    var g = c.getContext('2d'), N = c.width, R = N / 2, im = g.createImageData(N, N), full = [], bar = document.getElementById('shade-' + k), x, y, r, p;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { r = Math.sqrt((x - R) * (x - R) + (y - R) * (y - R)) / (R - 2); p = hsv((Math.atan2(y - R, x - R) * 180 / Math.PI + 360) % 360, Math.min(1, r), 1); full.push(p[0], p[1], p[2]); im.data[(y * N + x) * 4 + 3] = Math.max(0, Math.min(255, (1 - r) * (R - 2) * 255 + 255)); }
    function draw() {
      var v = Math.max(0.22, w.v), i, j, a = w.h * Math.PI / 180, q = w.s * (R - 14), m = im.data; // never fully black, so the hues stay visible
      for (i = j = 0; j < m.length; i += 3, j += 4) { m[j] = full[i] * v; m[j + 1] = full[i + 1] * v; m[j + 2] = full[i + 2] * v; }
      g.putImageData(im, 0, 0); g.beginPath(); g.arc(R + Math.cos(a) * q, R + Math.sin(a) * q, 11, 0, 7); g.fillStyle = hexOf(hsv(w.h, w.s, w.v)); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(R + Math.cos(a) * q, R + Math.sin(a) * q, 13.5, 0, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    }
    function put(end) { w.hex = hexOf(hsv(w.h, w.s, w.v)); draw(); setHue(k, w.hex, end); }
    bar.value = Math.round(w.v * 100); bar._go = function (v, end) { w.v = v / 100; w.set = true; put(end); };
    drag(c, function (px, py, end) { var dx = px * N - R, dy = py * N - R, q = Math.sqrt(dx * dx + dy * dy); if (w.v < 0.35 && !w.set) { w.v = 0.65; bar.value = 65; } if (q > 3) w.h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360; w.s = q < 5 ? 0 : Math.min(1, q / (R - 14)); put(end); });
    draw(); var dip = document.getElementById('dip-' + k);
    if (dip) Photo.fromData(d.photo, function (src) {
      var o = dip.getContext('2d'); dip.width = src.width; dip.height = src.height; o.drawImage(src, 0, 0); var data = o.getImageData(0, 0, src.width, src.height).data, W = src.width, H = src.height, ring = Math.max(W, H) / 16;
      drag(dip, function (px, py, end) {
        var cx = Math.round(px * W), cy = Math.round(py * H), s = [0, 0, 0], n = 0, rad = Math.max(2, Math.round(W / 130)), x, y, i;
        for (y = Math.max(0, cy - rad); y <= Math.min(H - 1, cy + rad); y++) for (x = Math.max(0, cx - rad); x <= Math.min(W - 1, cx + rad); x++) { i = (y * W + x) * 4; if (data[i + 3] > 200) { n++; s[0] += data[i]; s[1] += data[i + 1]; s[2] += data[i + 2]; } }
        if (!n) { if (end) render(true); return; } var hx = hexOf(s.map(function (v) { return v / n; })), t = toHsv(hx); w.h = t.h; w.s = t.s; w.v = t.v; w.hex = hx; bar.value = Math.round(w.v * 100); draw();
        o.clearRect(0, 0, W, H); o.drawImage(src, 0, 0); o.beginPath(); o.arc(cx, cy, ring, 0, 7); o.lineWidth = ring / 2.5; o.strokeStyle = hx; o.stroke(); o.beginPath(); o.arc(cx, cy, ring * 1.25, 0, 7); o.lineWidth = Math.max(1, W / 200); o.strokeStyle = '#fff'; o.stroke();
        setHue(k, hx, end);
      });
    });
  }
  function hues() {
    var d = S.draft, m = d.mine || '';
    function row(k, act, name, id, hex, fold) {
      var auto = d.photo && id && hex && m.indexOf(k) < 0, open = S.fold[fold] || !d.photo && k === 'm';
      return '<label>' + name + '</label><div class="hue" id="hue-' + k + '">' + (id || open ? '<i style="background:' + (id ? hex || Engine.color(id).hex : 'none') + '"></i>' : '') + '<span><b>' + (id ? Engine.color(id).name : 'None') + '</b>' + (auto ? '<small>From the photo</small>' : '') + '</span>' +
        (d.photo || k === 'a' ? btn('fold', open ? 'Done' : id ? 'Change' : 'Add one', 'link', fold) : '') + (k === 'a' && id ? btn('accent', 'Remove', 'link', '') : '') + (d.photo && S.base && (m.indexOf(k) >= 0 || k === 'm' && !hex) ? btn('repick', 'Use the photo', 'link', k) : '') + '</div>' + (open ? (k === 'a' ? '<div class="chips metal">' + chip('accent', 'gold', 'Gold', id === 'gold') + chip('accent', 'silver', 'Silver', id === 'silver') + '<small>For buckles, zippers and buttons</small></div>' : '') + mixer(k) + swatches(act, id) : '');
    }
    var more = (d.more || []).filter(function (x) { return x && x !== d.color && x !== d.accent; }), open2 = S.fold.acc2;
    return row('m', 'color', 'Main color', d.color, d.hex, 'main') + row('a', 'accent', 'Accent color, like laces or a logo', d.accent, d.ahex, 'acc') +
      (d.accent || more.length ? '<label>More accents</label><div class="hue">' + (more.length ? more.map(function (x) { return '<i style="background:' + Engine.color(x).hex + '"></i>'; }).join('') + '<span><b>' + more.map(function (x) { return Engine.color(x).name; }).join(', ') + '</b></span>' : '<span><b>None</b></span>') +
        btn('fold', open2 ? 'Done' : more.length ? 'Change' : 'Add one', 'link', 'acc2') + '</div>' + (open2 ? '<p class="soft">Tap up to two. Tap one again to remove it.</p><div class="chips metal">' + chip('accent2', 'gold', 'Gold', more.indexOf('gold') >= 0) + chip('accent2', 'silver', 'Silver', more.indexOf('silver') >= 0) + '</div>' + swatches('accent2', more) : '') : '');
  }
  // Everything the photo reader can tell about a piece.
  function label(d, type, r) { if (type !== d.type) shape(d, type); d.pattern = r.pattern; d.styles = Engine.suggestStyles(d, r.extra); d.sv = 2; d.lab = 1; }
  // force: the owner asked for it, so it may replace what is there. A product name is trusted more than the photo.
  function look(force) {
    var d = S.draft, cv = S.base && S.base.cv; if (!d || !cv || !Reader.able) return;
    var job = S.job = {}; S.reading = 'Looking at the photo'; if (force) { S.typed = S.patted = S.touched = false; } render(true);
    Reader.read(cv, function (e, r) {
      if (S.draft !== d || S.job !== job) return; S.reading = '';
      if (e) { render(true); return toast(e.message); }
      S.seen = r; if (!S.typed) { var t = Products.guess(d.name).type || r.types[0]; if (t !== d.type) shape(d, t); } if (!S.patted) d.pattern = r.pattern; d.lab = 1; if (d.hex || force) pick(); auto(); render(true);
    }, function (p) {
      if (S.draft !== d || S.job !== job) return; S.reading = p < 100 ? 'Getting the photo reader ready, ' + p + '%. This happens once.' : 'Looking at the photo'; var n = document.getElementById('reading'); if (n) n.textContent = S.reading;
    });
  }
  function readBox() {
    var d = S.draft; if (S.reading) return '<p class="note" id="reading">' + esc(S.reading) + '</p>';
    if (S.seen) return '<div class="note"><p>The photo looks like this. Tap another if it is wrong.</p><div class="chips">' + S.seen.types.map(function (t) { return chip('type', t, Engine.type(t).name, d.type === t); }).join('') + '</div></div>';
    return d.photo && Reader.able ? '<p>' + btn('look', 'Label it for me', 'btn ghost') + '</p>' : '';
  }
  function field(k, label, ph, extra) { var v = S.draft[k]; return '<div><label for="f-' + k + '">' + label + '</label><input id="f-' + k + '" data-f="' + k + '" ' + (extra || 'type="text" autocorrect="off"') + ' placeholder="' + esc(ph || '') + '" value="' + esc(v || '') + '"></div>'; }
  function edit() {
    var d = S.draft, w = ['Very light', 'Light', 'Medium', 'Warm', 'Very warm'];
    if (S.cropping) return '<header class="top"><h1>Crop</h1></header><p>Drag the corners or edges. Drag inside the box to move it.</p><canvas id="crop"></canvas><div class="row">' + btn('crop-ok', 'Done') + btn('crop-all', 'Whole photo', 'btn ghost') + btn('crop-off', 'Cancel', 'btn ghost') + '</div>';
    if (S.trace) return '<header class="top"><h1>Circle the piece</h1></header><p>Draw a loose loop around the piece with your finger, in one go. The app finds the exact edge inside it.</p><canvas id="trace"></canvas><div class="row">' + btn('trace-off', 'Cancel', 'btn ghost') + '</div>';
    if (S.photoEdit) return photoEditor();
    var h = '<header class="top">' + (S.isNew ? head('Add', 'a piece') : head(esc(title(d)))) + btn('cancel', 'Close', 'link') + '</header><div class="edit"><div class="shot"><div class="ph big">' + (d.photo ? pic(d, true) : '<span class="nopic plain">Add a photo<small>or paste the shop\'s picture</small></span>') + '</div>' + (S.busy ? '<p><strong>' + esc(S.busy) + '</strong></p>' : '') +
      '<label class="btn file">' + (d.photo ? 'Change photo' : 'Take or choose a photo') + '<input id="photo" type="file" accept="image/*"></label>' + btn('paste', 'Paste picture or link', 'btn ghost wide') +
      (d.photo ? btn('photo-edit', 'Edit photo', 'btn ghost') : '') +
      '<p class="soft"><b>From a shop:</b> touch and hold the product picture in Safari, tap Copy, then tap Paste here. Pick the picture without a model.</p><p class="soft"><b>From an iPhone:</b> touch and hold the piece in your photo, tap Copy Subject, then send it to this iPad.</p></div>' +
      '<div class="f"><label for="f-link">Product link</label><div class="row tight"><input id="f-link" data-f="link" type="text" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://" value="' + esc(d.link) + '">' + btn('lookup', 'Look up') + '</div>' +
      '<div class="two even">' + field('brand', 'Brand', 'Uniqlo') + field('name', 'Exact product', title({ color: d.color, type: d.type, rise: d.rise })) + '</div><div class="two three">' + field('size', 'Size', 'M') + field('price', 'Price, ' + S.set.cur, '0', 'type="text" inputmode="decimal"') + field('bought', 'Bought on', '', 'type="date"') + '</div>' +
      readBox() + '<label>What is it?</label><div class="chips">' + Engine.SHELVES.map(function (c) { return chip('cat', c.id, c.name, Engine.shelf(d) === c.id); }).join('') + '</div><div class="chips sub">' + Engine.TYPES.filter(function (t) { return shelfOf(t) === Engine.shelf(d); }).map(function (t) { return chip('type', t.id, t.name, d.type === t.id); }).join('') + '</div>' +
      (/^(top|layer|dress|bottom)$/.test(d.cat) ? '<label>See-through</label><div class="chips">' + [['no', 'Not sheer'], ['semi', 'Semi sheer'], ['full', 'Sheer']].map(function (x) { return chip('sheer', x[0], x[1], (Engine.sheer(d) || 'no') === x[0]); }).join('') + '</div>' : '') +
      (d.cat === 'bottom' ? '<label>Rise</label><div class="chips">' + Engine.RISES.map(function (x) { return chip('rise', x.id, x.name, d.rise === x.id); }).join('') + '</div>' : '') +
      hues() + '<label>Pattern</label><div class="chips">' + Engine.PATTERNS.map(function (p) { return chip('pattern', p.id, p.name, d.pattern === p.id); }).join('') + '</div>' +
      '<label>Works for these styles</label><div class="chips">' + Engine.STYLES.map(function (s) { return chip('tag', s.id, s.name, d.styles.indexOf(s.id) >= 0); }).join('') + '</div>' +
      fold('more', 'More details') + (!S.fold.more ? '' : '<label>Warmth</label><div class="chips">' + w.map(function (n, i) { return chip('warmth', i + 1, n, d.warmth === i + 1); }).join('') + '</div>' +
      '<label>How dressy</label><div class="chips">' + ['Relaxed', 'Smart casual', 'Dressy'].map(function (n, i) { return chip('dressy', i + 1, n, d.dressy === i + 1); }).join('') + '</div>' +
      (d.cat === 'coat' || d.cat === 'shoes' ? '<label>Weather</label><div class="chips">' + chip('rain', '', 'Fine in the rain', d.rain) + '</div>' : '') +
      '<div class="chips">' + chip('fav', '', 'Favorite', d.fav) + '</div>' +
      '<div class="two even">' + field('notes', 'Notes', 'Fabric, fit, care') + '</div>') +
      (S.isNew ? '' : '<p class="soft">' + (d.worn ? times(d.worn) + ', last on ' + new Date(d.lastWorn).toLocaleDateString() + (d.price ? '. ' + money(d.price / d.worn) + ' per wear' : '') + (Track.resting(d, today0()) ? '. Back in ' + Track.restLeft(d, today0()) + ' days' : '') : 'Not worn yet') + '</p>' + (Track.resting(d, today0()) ? '<p>' + btn('wash', 'Available again now', 'btn ghost') + '</p>' : '')) +
      '<div class="row">' + btn('save', S.isNew ? 'Add to wardrobe' : 'Save changes') + (S.isNew ? '' : (d.cat === 'other' ? '' : btn('around', 'Build an outfit around this', 'btn ghost')) + btn('delete', 'Delete', 'link danger')) + '</div></div></div>';
    return h;
  }

  // Puts new content on the page, but keeps the pictures that are already on it, so they are not unpacked again.
  function fillIn(el, h) {
    var old = {}, t = document.createElement('template');
    Array.prototype.forEach.call(el.querySelectorAll('img[data-pic]'), function (n) { (old[n.src] = old[n.src] || []).push(n); });
    t.innerHTML = h;
    Array.prototype.forEach.call(t.content.querySelectorAll('img[data-pic]'), function (n) { var o = (old[n.getAttribute('src')] || []).pop(); if (o) { o.className = n.className; n.parentNode.replaceChild(o, n); } });
    el.textContent = ''; el.appendChild(t.content);
  }
  // Gets the pictures of the other looks ready, so switching looks is instant.
  var warm = [], warmT = 0;
  function warmUp() {
    clearTimeout(warmT); warmT = setTimeout(function () {
      if (!S.result) return; warm = [];
      S.result.outfits.forEach(function (o, n) { if (n !== S.pick) o.items.forEach(function (i) { var u = Pics.url(byId(i.id) || i, true), m; if (u) { m = new Image(); m.src = u; if (m.decode) m.decode()['catch'](function () { /* shown the normal way */ }); warm.push(m); } }); });
    }, 350);
  }
  function render(keep) {
    var y = window.pageYOffset, a = document.activeElement, typing = a && a.tagName === 'INPUT' && a.id ? { id: a.id, v: a.value } : null, el;
    var slid = {}; each('.tabs', function (n) { slid[n.getAttribute('data-tabs')] = n.scrollLeft; }); var navX = nav.scrollLeft;
    fillIn(main, S.draft ? edit() : S.tab === 'today' ? today() : S.tab === 'room' ? room() : S.tab === 'wardrobe' ? wardrobe() : S.tab === 'saved' ? saved() : S.tab === 'calendar' ? calendar() : S.tab === 'stats' ? stats() : settings()); if (S.tab === 'today' && !S.draft) warmUp();
    if (S.trace) startTrace(); if (S.cropping) startCrop(); if (S.draft) { startMixer('m'); startMixer('a'); }
    nav.style.display = S.draft ? 'none' : ''; document.body.className = S.draft ? 'editing' : main.querySelector('.front') ? 'onfront' : '';
    nav.innerHTML = [['today', 'Today'], ['room', 'Dress up'], ['wardrobe', 'Wardrobe'], ['saved', 'Saved'], ['calendar', 'Calendar'], ['stats', 'Stats'], ['settings', 'Settings']].map(function (t) { return '<button type="button" data-act="tab" data-arg="' + t[0] + '"' + (S.tab === t[0] ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('');
    if (keep && typing && typing.id && (el = document.getElementById(typing.id))) { el.value = typing.v; el.focus(); }
    each('.tabs', function (n) { n.scrollLeft = slid[n.getAttribute('data-tabs')] || 0; show(n); }); nav.scrollLeft = navX; show(nav);
    fitFront(); window.scrollTo(0, keep ? y : 0);
  }
  // The outfit ends exactly at the bottom of the screen. Measured, because the status bar is counted differently from device to device.
  function fitFront() {
    var f = main.querySelector('.front .flat'), h; if (!f) return; f.style.height = ''; if (window.innerWidth < 621) return;
    h = window.innerHeight - (f.getBoundingClientRect().top + window.pageYOffset) - 14; if (h > 440) f.style.height = Math.floor(h) + 'px';
  }
  window.addEventListener('resize', fitFront);
  function each(q, fn) { Array.prototype.forEach.call(document.querySelectorAll(q), fn); }
  function show(n) { var o = n.querySelector('.on'), a, b; if (!o || n.scrollWidth <= n.clientWidth) return; a = o.getBoundingClientRect(); b = n.getBoundingClientRect(); if (a.left < b.left) n.scrollLeft += a.left - b.left - 16; else if (a.right > b.right) n.scrollLeft += a.right - b.right + 40; }

  function open(item, isNew) {
    noPhoto(); S.seen = S.job = null; S.reading = ''; S.typed = S.patted = false; S.draft = item; S.isNew = isNew; S.trace = null; S.busy = ''; S.fold.main = S.fold.acc = false; S.touched = !isNew; S.back = window.pageYOffset; if (isNew) auto(); render();
    // A saved photo can be edited too. It is only saved again if something is changed.
    if (item.photo) Photo.fromData(item.photo, function (c) { if (S.draft !== item || S.full) return; S.full = S.raw = c; S.precut = item.cut; S.base = { cv: c, cut: item.cut }; render(true); });
  }
  function close() { noPhoto(); S.seen = S.job = null; S.reading = ''; S.draft = null; S.trace = null; S.busy = ''; render(); window.scrollTo(0, S.back || 0); }

  function usePhoto(cv, cut, careful) {
    var c = cut ? Photo.cutout(cv, careful && /top|layer|coat|dress/.test(S.draft.cat), S.strength || 0) : null;
    take(c || cv, !!c); if (cut && !c) toast('Kept your photo as it is, because the background could not be removed cleanly. Tap Edit photo to fix it.');
    return c || cv;
  }
  // The photo follows the slider. Only the picture changes, so the slider is never interrupted.
  var slideT = 0;
  function slide(v, end) {
    S.strength = v / 100; clearTimeout(slideT);
    slideT = setTimeout(function () {
      if (!S.draft || !S.raw) return; var c = S.loop ? Photo.trace(S.raw, S.loop, S.strength) : Photo.cutout(S.raw, false, S.strength || 0.001), chipEl = document.querySelector('.shot [data-act="cut"]');
      if (!c) return toast('Nothing would be left. Slide back a little.');
      take(c, true); if (chipEl) { chipEl.className = 'chip on'; chipEl.setAttribute('aria-pressed', 'true'); }
    }, end ? 0 : 60);
  }
  // ---------- photo editing ----------
  // full: the whole photo. rect: the part kept by cropping. raw: that part. base: raw with its background removed or not.
  // Color changes are always made from base, so moving a slider back and forth never wears the photo out.
  var LOOKS = [['bright', 'Brightness'], ['contrast', 'Contrast'], ['sat', 'Saturation'], ['warm', 'Cooler or warmer']], lookT = 0;
  function noPhoto() { S.photoEdit = false; S.kept = null; clearTimeout(slideT); clearTimeout(lookT); S.full = S.raw = S.base = S.loop = S.cropping = null; S.precut = S.low = false; S.strength = 0; S.look = {}; S.rect = { x: 0, y: 0, w: 1, h: 1 }; }
  function bake(size) {
    if (!S.base) return; var p = Photo.pack(S.base.cv, S.base.cut, size, S.look), d = S.draft, im = document.querySelector('.shot .ph img');
    d.photo = p.photo; d.ratio = p.ratio; d.cut = p.cut; S.low = !!size; if (im) im.src = p.photo;
  }
  function take(cv, cut) { S.base = { cv: cv, cut: cut }; S.draft.on = null; bake(); }
  function lookSlide(k, v, end) {
    S.look[k] = v; var n = document.getElementById('v-' + k); if (n) n.textContent = (v > 0 ? '+' : '') + v;
    clearTimeout(lookT); if (end) bake(); else lookT = setTimeout(function () { if (S.draft) bake(320); }, 30);
  }
  function fold(k, name) { return '<button type="button" class="fold' + (S.fold[k] ? ' open' : '') + '" aria-expanded="' + !!S.fold[k] + '" data-act="fold" data-arg="' + k + '">' + name + '</button>'; }
  function photoEditor() {
    var d = S.draft, own = S.raw && !S.precut;
    return '<header class="top">' + head('Edit', 'photo') + '<div class="row">' + btn('photo-cancel', 'Cancel', 'link') + btn('photo-done', 'Done') + '</div></header><div class="edit retouch"><div class="shot"><div class="ph big">' + pic(d, true) + '</div></div><div class="f">' +
      (S.raw ? '<h2>Crop</h2><div class="row">' + btn('crop', 'Crop photo', 'btn ghost') + '</div>' : '<p class="soft">Opening the photo</p>') +
      (own ? '<h2>Background</h2><div class="row">' + chip('cut', '', 'Remove background', d.cut) + btn('trace', 'Circle it by finger', 'link') + '</div><div class="slide"><label for="strength">How much to remove</label><input id="strength" type="range" min="-100" max="100" step="5" value="' + Math.round((S.strength || 0) * 100) + '"><div class="ends"><span>Less</span><span>More, shadows too</span></div></div>'
        : S.raw && d.cut ? '<h2>Background</h2><p class="soft">Already removed. To do it again, go back and choose the original photo.</p>' : '') +
      (S.raw ? '<h2>Color</h2><div class="slide">' + LOOKS.map(function (l) { var v = S.look[l[0]] || 0; return '<label for="l-' + l[0] + '">' + l[1] + '<span id="v-' + l[0] + '">' + (v > 0 ? '+' : '') + v + '</span></label><input id="l-' + l[0] + '" data-look="' + l[0] + '" type="range" min="-100" max="100" step="2" value="' + v + '">'; }).join('') + btn('look-reset', 'Reset colors', 'link') + '</div>' : '') + '</div></div>';
  }
  // Cancel puts back exactly what was there when the editor was opened.
  var PHOTO = ['full', 'raw', 'base', 'loop', 'precut', 'strength', 'rect'], PIECE = ['photo', 'ratio', 'cut', 'on', 'color', 'hex', 'accent', 'ahex', 'mine'];
  function openPhoto() {
    var k = S.kept = { s: {}, d: {}, look: copy(S.look) }; PHOTO.forEach(function (n) { k.s[n] = S[n]; }); PIECE.forEach(function (n) { k.d[n] = S.draft[n]; });
    S.formY = window.pageYOffset; S.photoEdit = true; render();
  }
  function donePhoto(undo) {
    var k = S.kept; clearTimeout(slideT); clearTimeout(lookT);
    if (undo && k) { if (k.s.raw) PHOTO.forEach(function (n) { S[n] = k.s[n]; }); PIECE.forEach(function (n) { S.draft[n] = k.d[n]; }); S.look = k.look; S.low = false; auto(); }
    else { if (S.low) bake(); if (S.draft.hex) pick(); }
    S.photoEdit = false; S.kept = null; render(); window.scrollTo(0, S.formY || 0);
  }
  function setCrop(r) {
    var o = S.rect; S.loop = S.loop && S.loop.map(function (p) { return [(o.x + p[0] * o.w - r.x) / r.w, (o.y + p[1] * o.h - r.y) / r.h]; });
    S.rect = r; S.raw = r.w === 1 && r.h === 1 ? S.full : Photo.crop(S.full, r); S.cropping = null;
    if (S.precut || !S.draft.cut) take(S.raw, S.precut);
    else { var c = S.loop ? Photo.trace(S.raw, S.loop, S.strength) : Photo.cutout(S.raw, false, S.strength); take(c || S.raw, !!c); if (!c) toast('Cropped. The background could not be removed from this part.'); }
    render();
  }
  function startCrop() {
    var src = S.full, c = document.getElementById('crop'), g = c.getContext('2d'), r = S.cropping, k = Math.min((main.clientWidth - 48) / src.width, window.innerHeight * 0.66 / src.height), grab = null;
    c.width = src.width; c.height = src.height; c.style.width = Math.round(src.width * k) + 'px';
    function draw() {
      var W = c.width, H = c.height, x = r.x * W, y = r.y * H, w = r.w * W, h = r.h * H, t = 5 / k, l = Math.min(34 / k, w / 3, h / 3);
      g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(src, 0, 0); g.fillStyle = 'rgba(20,28,40,.55)'; g.fillRect(0, 0, W, y); g.fillRect(0, y + h, W, H - y - h); g.fillRect(0, y, x, h); g.fillRect(x + w, y, W - x - w, h);
      g.strokeStyle = '#fff'; g.lineWidth = 1.5 / k; g.strokeRect(x, y, w, h); g.fillStyle = '#1f4a3a';
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(function (q) { g.fillRect(q[0], q[1], q[2] * l, q[3] * t); g.fillRect(q[0], q[1], q[2] * t, q[3] * l); });
    }
    function at(e) { var b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, b]; }
    c.onpointerdown = function (e) {
      var p = at(e), tx = 32 / p[2].width, ty = 32 / p[2].height, L = Math.abs(p[0] - r.x), R = Math.abs(p[0] - r.x - r.w), T = Math.abs(p[1] - r.y), B = Math.abs(p[1] - r.y - r.h);
      grab = { x: p[0], y: p[1], r: copy(r), h: L < tx && L <= R ? -1 : R < tx ? 1 : 0, v: T < ty && T <= B ? -1 : B < ty ? 1 : 0 }; try { c.setPointerCapture(e.pointerId); } catch (x) { /* mouse */ } e.preventDefault();
    };
    c.onpointermove = function (e) {
      if (!grab) return; var p = at(e), a = grab.r, x0 = a.x, y0 = a.y, x1 = a.x + a.w, y1 = a.y + a.h, dx = p[0] - grab.x, dy = p[1] - grab.y, m = 0.06;
      if (!grab.h && !grab.v) { dx = Math.max(-x0, Math.min(1 - x1, dx)); dy = Math.max(-y0, Math.min(1 - y1, dy)); x0 += dx; x1 += dx; y0 += dy; y1 += dy; }
      if (grab.h < 0) x0 = Math.max(0, Math.min(x1 - m, x0 + dx)); if (grab.h > 0) x1 = Math.min(1, Math.max(x0 + m, x1 + dx)); if (grab.v < 0) y0 = Math.max(0, Math.min(y1 - m, y0 + dy)); if (grab.v > 0) y1 = Math.min(1, Math.max(y0 + m, y1 + dy));
      r.x = x0; r.y = y0; r.w = x1 - x0; r.h = y1 - y0; draw();
    };
    c.onpointerup = c.onpointercancel = function () { grab = null; }; draw();
  }
  function loadPhoto(file, keepColor) {
    var d = S.draft; S.busy = 'Preparing the photo'; render(true);
    setTimeout(function () { Photo.load(file, function (err, cv) {
      if (S.draft !== d || !d) return; S.busy = '';
      if (err) { render(true); return toast(err.message); }
      noPhoto(); S.full = S.raw = cv; usePhoto(cv, true, true); if (!keepColor) d.mine = ''; pick(); S.seen = null; auto(); render(true); look();
    }); }, 30);
  }
  function lookup(url) {
    var d = S.draft; url = Products.link(url); if (!url) return toast('Paste the full product link first, starting with https.');
    d.link = url; S.busy = 'Looking up the product'; render(true);
    Products.lookup(url, function (e, p) {
      if (S.draft !== d) return; S.busy = '';
      if (e) { render(true); return toast(e.message); }
      if (p.type) { setType(p.type); S.typed = true; } if (p.rise && S.draft.cat === 'bottom') S.draft.rise = p.rise; if (p.brand) d.brand = p.brand; if (p.name) d.name = p.name; if (p.color) { d.color = p.color; d.hex = Engine.color(p.color).hex; own('m'); } auto();
      if (p.blob) loadPhoto(p.blob, !!p.color); else { render(true); toast('Details filled in, but there was no picture. Copy it from the shop and tap Paste.'); }
    });
  }
  function paste() {
    var c = navigator.clipboard, d = S.draft; if (!c || !c.read) return toast('This browser cannot paste pictures. Save the picture, then use Choose a photo.');
    c.read().then(function (list) {
      var i, t, it = list[0]; if (S.draft !== d) return; if (!it) return toast('Nothing is copied yet.');
      for (i = 0; i < it.types.length; i++) if (/^image\//.test(it.types[i])) return it.getType(it.types[i]).then(function (b) { if (S.draft === d) loadPhoto(b); });
      t = it.types.indexOf('text/plain') >= 0 ? 'text/plain' : it.types.indexOf('text/uri-list') >= 0 ? 'text/uri-list' : null;
      if (!t) return toast('Copy a picture or a product link first.');
      return it.getType(t).then(function (b) { return new Response(b).text(); }).then(function (s) { if (S.draft === d) lookup(s); });
    })['catch'](function () { toast('Nothing was pasted. Copy the picture, then tap Paste again.'); });
  }
  function startTrace() {
    var src = S.trace, c = document.getElementById('trace'), g = c.getContext('2d'), pts = [], on = false, k = Math.min((main.clientWidth - 48) / src.width, window.innerHeight * 0.68 / src.height);
    c.width = src.width; c.height = src.height; c.style.width = Math.round(src.width * k) + 'px'; g.drawImage(src, 0, 0); g.lineWidth = Math.max(3, 4 / k); g.strokeStyle = '#d6247a'; g.lineJoin = 'round';
    function at(e) { var b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }
    c.onpointerdown = function (e) { on = true; pts = [at(e)]; try { c.setPointerCapture(e.pointerId); } catch (x) { /* mouse */ } g.drawImage(src, 0, 0); e.preventDefault(); };
    c.onpointermove = function (e) { if (!on) return; var a = pts[pts.length - 1], b = at(e); pts.push(b); g.beginPath(); g.moveTo(a[0] * c.width, a[1] * c.height); g.lineTo(b[0] * c.width, b[1] * c.height); g.stroke(); };
    c.onpointercancel = function () { on = false; g.drawImage(src, 0, 0); };
    c.onpointerup = function () {
      if (!on) return; on = false; S.strength = 0; var o = pts.length > 8 ? Photo.trace(src, pts, 0) : null;
      if (!o) { g.drawImage(src, 0, 0); return toast('Draw all the way around the piece.'); }
      S.trace = null; S.loop = pts; take(o, true); render(); toast('Cut out. Use the slider to fine-tune it.');
    };
  }

  // One place where wearing something is recorded, so counts, history and washing always agree.
  function logDay(items, k, done) {
    var same = items.map(function (i) { return i.id; }).sort().join(), d = { id: uid('d'), date: k, items: items.map(function (i) { return i.id; }), done: done };
    if (!items.length) return;
    if (dayEntries(k).some(function (x) { return x.done === done && x.items.slice().sort().join() === same; })) return toast(done ? 'Already noted for ' + dayName(k) + '.' : 'Already planned for ' + dayName(k) + '.');
    var gone = done ? dayEntries(k).filter(function (x) { return !x.done && x.items.slice().sort().join() === same; }) : [];
    commit(d, items, false, gone.map(function (x) { return x.id; }), done ? 'Noted. Enjoy the outfit.' : 'Planned for ' + dayName(k) + '.');
  }
  function commit(d, items, back, drop, msg) {
    var left = S.days.filter(function (x) { return drop.indexOf(x.id) < 0; }), upd = d && d.done || back ? items.map(function (i) { return Track.worn(copy(i), (d || back).date, !!back, left); }) : [];
    var ops = upd.map(function (i) { return ['put', 'item:' + i.id, i]; }).concat(drop.map(function (x) { return ['del', 'day:' + x]; })); if (d) ops.push(['put', 'day:' + d.id, d]);
    Store.write(ops, function (e) {
      if (e) return saveFail(e);
      S.days = d ? left.filter(function (x) { return x.id !== d.id; }).concat([d]) : left;
      upd.forEach(function (u) { S.items = S.items.map(function (i) { return i.id === u.id ? u : i; }); });
      if (S.result) S.result.outfits.forEach(function (o) { o.items = o.items.map(function (i) { return byId(i.id) || i; }); });
      render(true); toast(msg);
    });
  }
  function wear(items) { S.more = null; S.wornPick = null; logDay(items, S.date, S.date <= today0()); }
  function entry(id) { return S.days.filter(function (d) { return d.id === id; })[0]; }
  function keep(items, style) {
    var l = { id: 'l' + Date.now().toString(36), style: style || S.set.style, items: items.map(function (i) { return i.id; }), at: Date.now() }, key = l.items.slice().sort().join();
    if (S.looks.some(function (x) { return x.items.slice().sort().join() === key; })) return toast('This look is already saved.');
    Store.write([['put', 'look:' + l.id, l]], function (e) { if (e) return saveFail(e); S.looks.push(l); toast('Look saved.'); });
  }
  function lookItems(id) { var r = []; S.looks.forEach(function (l) { if (l.id === id) r = l.items.map(byId).filter(Boolean); }); return r; }
  function toggleManual() { var c = !S.set.manual && context(); S.set.manual = S.set.manual ? null : { t: c ? Math.round(c.feels) : 18, rain: !!(c && c.rain), sky: !c ? 'cloud' : c.snow ? 'snow' : c.rain ? 'rain' : c.sunny ? 'sun' : 'cloud' }; S.result = null; saveSet(); refreshWeather(); }
  function saveTrip(t) { Store.write([['put', 'trip:' + t.id, t]], function (e) { if (e) saveFail(e); render(true); }); }
  function mark() { S.set.lastBackup = Date.now(); saveSet(); }
  var A = {
    tab: function (a) { S.tab = a; S.more = null; S.places = null; if (a !== 'settings') S.pics = null; S.lookId = null; S.trip = null; S.tripId = null; if (a === 'today') { if (S.date < today0()) S.date = today0(); refreshWeather(); } render(); },
    date: function (a) { S.date = a; S.result = null; S.wornPick = null; render(true); },
    'photo-edit': openPhoto, 'photo-done': function () { donePhoto(false); }, 'photo-cancel': function () { donePhoto(true); },
    fold: function (a) { S.fold[a] = !S.fold[a]; ['main', 'acc', 'acc2'].forEach(function (f) { if (f !== a) S.fold[f] = false; }); render(true); },
    accent2: function (a) { var d = S.draft, m = (d.more || []).filter(function (x) { return x !== d.color && x !== d.accent; }), n = m.indexOf(a); if (n >= 0) m.splice(n, 1); else if (a !== d.color && a !== d.accent) { if (m.length >= 2) m.shift(); m.push(a); } d.more = m; render(true); },
    'more-styles': function () { S.moreStyles = !S.moreStyles; render(true); },
    style: function (a) { S.set.style = a; S.moreStyles = false; S.result = null; saveSet(); render(true); },
    pick: function (a) { S.pick = +a; var st = ((S.shown[S.date] || {}).sets || {})[S.set.style + '|' + (S.must || '')]; if (st) st.p = S.pick; render(true); },
    more: function () { S.more = S.date; render(); }, 'worn-pick': function (a) { S.wornPick = +a; render(true); },
    'save-worn': function (a) { var d = entry(a); if (d) keep(live(d)); }, 'swap-worn': function (a) { var d = entry(a); if (!d) return; S.date = d.date; fill(live(d)); S.tab = 'room'; render(); },
    shuffle: function () { note(null, true); S.result = null; render(true); },
    unmust: function () { S.must = null; S.result = null; render(true); },
    wear: function () { wear(S.result.outfits[S.pick].items); },
    'save-look': function () { keep(S.result.outfits[S.pick].items, S.result.outfits[S.pick].style); },
    nope: function () { S.set.nope = S.set.nope.concat([Engine.mixKey(S.result.outfits[S.pick].items)]).slice(-300); S.result = null; saveSet(); render(true); toast('You will not see that combination again.'); },
    'nope-clear': function () { S.set.nope = []; S.result = null; saveSet(); render(true); },
    did: function (a) { var p = S.days.filter(function (d) { return d.id === a; })[0], n; if (!p) return; n = copy(p); n.done = true; commit(n, live(p), false, [], 'Noted.'); },
    undo: function (a) { var p = S.days.filter(function (d) { return d.id === a; })[0]; if (p) commit(null, live(p), p.done ? p : false, [a], 'Removed.'); },
    washed: function () {
      var l = S.items.filter(rest).map(function (i) { i = copy(i); i.wash = false; i.since = 0; i.back = Math.max(Date.now(), i.lastWorn || 0); return i; });
      Store.write(l.map(function (i) { return ['put', 'item:' + i.id, i]; }), function (e) { if (e) return saveFail(e); l.forEach(function (u) { S.items = S.items.map(function (i) { return i.id === u.id ? u : i; }); }); S.result = null; S.filter = 'all'; render(); toast('All available again.'); });
    },
    month: function (a) { var d = new Date(+S.month.slice(0, 4), +S.month.slice(5) - 1 + +a, 1); S.month = Track.key(d).slice(0, 7); S.calDay = S.month === today0().slice(0, 7) ? today0() : S.month + '-01'; render(true); },
    'cal-day': function (a) { S.calDay = a; render(true); var n = document.getElementById('day'); if (n && dayEntries(a).length) window.scrollTo(0, Math.max(0, n.getBoundingClientRect().top + window.pageYOffset - 64)); },
    'cal-look': function (a) { logDay(lookItems(a), S.calDay, S.calDay <= today0()); },
    ideas: function (a) { S.date = a; S.result = null; S.tab = 'today'; refreshWeather(); render(); },
    'dress-day': function (a) { S.date = a; S.tab = 'room'; render(); },
    'trip-new': function () { S.trip = { q: '', place: null, found: null, from: '', to: '', style: S.set.style }; render(); }, 'trip-cancel': function () { S.trip = null; S.busy = ''; render(); },
    'trip-city': function () { var t = S.trip; if (!t.q.trim()) return; Weather.search(t.q.trim(), function (e, l) { if (e) return toast(e.message); if (S.trip === t) { t.found = l; render(true); } }); },
    'trip-place': function (a) { S.trip.place = S.trip.found[+a]; S.trip.found = null; render(true); }, 'trip-style': function (a) { S.trip.style = a; render(true); }, 'trip-make': tripMake,
    'trip-open': function (a) { S.tripId = a; S.tab = 'calendar'; render(); }, 'trip-close': function () { S.tripId = null; render(); },
    'trip-redo': function () { var t = tripBy(S.tripId), s = Date.now() % 1e6; t.days.forEach(function (d) { d.items = []; }); t.days.forEach(function (d, n) { tripPick(t, n, s + n * 37); }); saveTrip(t); toast('New outfits for every day.'); },
    'trip-again': function (a) { var t = tripBy(S.tripId); tripPick(t, +a, Date.now() % 1e6); saveTrip(t); }, 'trip-wore': function (a) { var d = tripBy(S.tripId).days[+a]; logDay(live(d), d.date, true); },
    pack: function (a) { var t = tripBy(S.tripId); if (t.packed[a]) delete t.packed[a]; else t.packed[a] = true; saveTrip(t); },
    'trip-del': function (a) { if (window.confirm('Delete this trip and its packing list?')) Store.write([['del', 'trip:' + a]], function (e) { if (e) return saveFail(e); S.trips = S.trips.filter(function (t) { return t.id !== a; }); S.tripId = null; render(); }); },
    cur: function (a) { S.set.cur = a; saveSet(); render(true); },
    'sync-now': function () { Sync.run(); }, 'sync-on': function () { connect(document.getElementById('sync-key').value); },
    'sync-paste': function () { if (!navigator.clipboard || !navigator.clipboard.readText) return toast('Touch and hold the box, then tap Paste.'); navigator.clipboard.readText().then(connect, function () { toast('Touch and hold the box, then tap Paste.'); }); },
    'sync-off': function () { if (window.confirm('Stop syncing this device? Clothes already here stay here.')) Sync.disconnect(function (e) { if (e) return saveFail(e); render(true); }); },
    paste: paste, lookup: function () { lookup(S.draft.link); }, after: function (a) { S.draft.after = +a; render(true); },
    trace: function () { if (S.raw) { S.trace = S.raw; render(); } },
    crop: function () { S.cropping = copy(S.rect); render(); }, 'crop-ok': function () { setCrop(S.cropping); }, 'crop-all': function () { setCrop({ x: 0, y: 0, w: 1, h: 1 }); }, 'crop-off': function () { S.cropping = null; render(); },
    'look-reset': function () { S.look = {}; bake(); render(true); }, 'trace-off': function () { S.trace = null; render(); },
    swap: function () { fill(S.result.outfits[S.pick].items); S.tab = 'room'; render(); },
    'swap-look': function (a) { fill(lookItems(a)); S.tab = 'room'; render(); },
    'room-cat': function (a) { S.roomCat = a; render(true); },
    'try': function (a) {
      var i = byId(a); if (!i) return;
      tryOn(i); render(true);
    },
    'room-clear': function () { S.room = {}; render(true); }, 'room-wear': function () { wear(worn()); }, 'room-save': function () { keep(worn()); },
    'open-look': function (a) { S.lookId = a; render(); }, 'wear-look': function (a) { wear(lookItems(a)); },
    'del-look': function (a) { Store.write([['del', 'look:' + a]], function (e) { if (e) return saveFail(e); S.looks = S.looks.filter(function (l) { return l.id !== a; }); render(); }); },
    'wx-retry': function () { refreshWeather(true); render(true); }, locate: locate,
    manual: function () { toggleManual(); render(true); },
    't-': function () { S.set.manual.t = Math.max(-25, S.set.manual.t - 1); S.result = null; saveSet(); render(true); },
    't+': function () { S.set.manual.t = Math.min(45, S.set.manual.t + 1); S.result = null; saveSet(); render(true); },
    't-sky': function (a) { S.set.manual.sky = a; S.set.manual.rain = a === 'rain'; S.result = null; saveSet(); render(true); },
    unit: function (a) { S.set.unit = a; saveSet(); render(true); },
    city: function () {
      var v = document.getElementById('city').value.trim(); if (!v) return;
      Weather.search(v, function (e, l) { if (e) return toast(e.message); S.places = l; if (S.tab === 'settings') render(true); });
    },
    place: function (a) { setPlace(S.places[+a]); },
    filter: function (a) { S.filter = a; render(true); },
    unsample: function () {
      var l = S.items.filter(function (i) { return i.sample; });
      Store.write(l.map(function (i) { return ['del', 'item:' + i.id]; }), function (e) { if (e) return saveFail(e); S.items = S.items.filter(function (i) { return !i.sample; }); S.result = null; render(); });
    },
    add: function () { open(blank(), true); }, edit: function (a) { var i = byId(a); if (i) { i = copy(i); if (i.after == null) i.after = Track.washAfter(i.type); open(i, false); } }, cancel: close,
    cat: function (a) { S.typed = true; S.draft.lab = 1; setType(Engine.TYPES.filter(function (t) { return shelfOf(t) === a; })[0].id); render(true); },
    look: function () { look(true); }, 'label-all': labelAll,
    type: function (a) { S.typed = true; S.draft.lab = 1; setType(a); render(true); },
    color: function (a) { var d = S.draft; d.color = a; d.hex = Engine.color(a).hex; own('m'); if (d.accent === a) d.accent = d.ahex = ''; S.fold.main = false; auto(); render(true); },
    accent: function (a) { var d = S.draft; d.accent = a === d.color ? '' : a; d.ahex = d.accent ? Engine.color(a).hex : ''; own('a'); S.fold.acc = false; render(true); },
    repick: function (k) { S.draft.mine = (S.draft.mine || '').replace(k, ''); S.fold.main = S.fold.acc = false; pick(); render(true); }, 'color-all': colorAll, 'color-keep': function () { colorAll(true); }, pattern: function (a) { S.patted = true; S.draft.pattern = a; auto(); render(true); },
    sheer: function (a) { S.draft.sheer = a; render(true); },
    rise: function (a) { S.draft.rise = S.draft.rise === a ? '' : a; render(true); },
    warmth: function (a) { S.draft.warmth = +a; render(true); }, dressy: function (a) { S.draft.dressy = +a; auto(); render(true); },
    rain: function () { S.draft.rain = !S.draft.rain; render(true); }, wash: function () {
      // Saved at once, without Save changes. The wear is stamped at noon of its day, so "now" alone can be earlier than it.
      var d = S.draft, at = Math.max(Date.now(), d.lastWorn || 0), u = byId(d.id); d.wash = false; d.since = 0; d.back = at;
      if (S.isNew || !u) return render(true); u = copy(u); u.wash = false; u.since = 0; u.back = at;
      Store.write([['put', 'item:' + u.id, u]], function (e) { if (e) return saveFail(e); S.items = S.items.map(function (i) { return i.id === u.id ? u : i; }); S.result = null; render(true); toast('Available again.'); });
    }, fav: function () { S.draft.fav = !S.draft.fav; render(true); },
    tag: function (a) { var l = S.draft.styles, i = l.indexOf(a); S.touched = true; if (i < 0) l.push(a); else l.splice(i, 1); render(true); },
    cut: function () { S.loop = null; if (S.raw) usePhoto(S.raw, !S.draft.cut); render(true); },
    save: function () {
      var d = S.draft; if (S.low) bake(); delete d.sample; d.price = Track.price(d.price); d.link = Products.link(d.link);
      Store.write([['put', 'item:' + d.id, d]], function (e) {
        if (e) return saveFail(e);
        S.items = S.items.filter(function (i) { return i.id !== d.id; }).concat([d]); S.result = null;
        if (S.isNew) S.tab = 'wardrobe';
        close(); toast('Saved.');
      });
    },
    around: function () { S.must = S.draft.id; S.result = null; S.draft = null; S.tab = 'today'; refreshWeather(); render(); },
    'delete': function () {
      var id = S.draft.id; if (!window.confirm('Delete this piece from your wardrobe?')) return;
      Store.write([['del', 'item:' + id]], function (e) { if (e) return saveFail(e); S.items = S.items.filter(function (i) { return i.id !== id; }); S.result = null; close(); });
    },
    'backup-file': function () {
      var name = 'wardrobe-backup-' + new Date().toISOString().slice(0, 10) + '.json', b = Backup.file(S.items, S), f = null, a, u;
      try { f = new File([b], name, { type: 'application/json' }); } catch (e) { f = null; }
      if (f && /iPad|iPhone|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document && navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f] }).then(function () { mark(); render(true); }, function () { toast('Backup not saved.'); }); return;
      }
      u = URL.createObjectURL(b); a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000); mark(); render(true); toast('Backup file created. Check it arrived in your downloads.');
    },
    'backup-pics': function () { toast('Making the backup'); setTimeout(function () { try { S.pics = Backup.parts(S.items, S).map(Backup.toPicture); } catch (e) { return toast('The backup could not be made.'); } render(true); }, 60); },
    'pics-done': function () { S.pics = null; mark(); render(true); }
  };

  function restore(files) {
    var all = { items: [], looks: [], days: [], trips: [], body: null }, kinds = { items: 'item:', looks: 'look:', days: 'day:', trips: 'trip:' }, i = 0;
    (function next() {
      if (i < files.length) return Backup.read(files[i++], function (e, b) {
        if (e) return toast(e.message);
        Object.keys(kinds).forEach(function (k) { all[k] = all[k].concat(b[k]); }); all.body = b.body || all.body; next();
      });
      if (!window.confirm('Restore ' + all.items.length + ' pieces, ' + all.looks.length + ' saved looks and ' + all.days.length + ' calendar days? What is already here is kept, and matching pieces are replaced by the backup.')) return;
      var ops = []; Object.keys(kinds).forEach(function (k) { all[k].forEach(function (x) { ops.push(['put', kinds[k] + x.id, x]); }); });
      if (all.body) ops.push(['put', 'body', all.body]);
      Store.write(ops, function (e) {
        if (e) return saveFail(e);
        function merge(old, add) { var m = {}; add.forEach(function (x) { m[x.id] = x; }); return old.filter(function (x) { return !m[x.id]; }).concat(Object.keys(m).map(function (k) { return m[k]; })); }
        Object.keys(kinds).forEach(function (k) { S[k] = merge(S[k], k === 'items' ? all[k].map(Engine.upgrade) : all[k]); }); if (all.body) S.body = all.body; S.result = null; render(true); toast('Restored ' + all.items.length + ' pieces.');
      });
    })();
  }

  document.addEventListener('click', function (e) {
    var n = e.target; while (n && n !== document && !(n.getAttribute && n.getAttribute('data-act'))) n = n.parentNode;
    if (n && n !== document && A[n.getAttribute('data-act')]) act(n.getAttribute('data-act'), n.getAttribute('data-arg'));
  });
  // While the photos are still being read, looking around works. Anything that changes a piece waits for them, usually under a second.
  var EARLY = /^(tab|date|more-styles|style|pick|shuffle|unmust|filter|month|cal-day|ideas|dress-day|room-cat|try|room-clear|open-look|nope|nope-clear|save-look)$/, waiting = null;
  function act(a, arg) { if (!S.ready && (!EARLY.test(a) || arg === 'settings')) waiting = [a, arg]; else { waiting = null; A[a](arg); } }
  document.addEventListener('touchstart', function () { /* lets buttons react the moment they are touched */ }, { passive: true });
  document.addEventListener('error', function (e) { var n = e.target, i = n && n.getAttribute && n.getAttribute('data-pic'); i = i && byId(i); if (i && i.photo) { n.removeAttribute('data-pic'); n.src = i.photo; } }, true);
  document.addEventListener('input', function (e) {
    var f = e.target.getAttribute('data-f');
    if (e.target.id === 'strength') slide(+e.target.value); if (e.target._go) e.target._go(+e.target.value);
    if (e.target.getAttribute('data-look')) lookSlide(e.target.getAttribute('data-look'), +e.target.value);
    if (f && S.draft) S.draft[f] = e.target.value;
    if (S.trip && e.target.getAttribute('data-t')) S.trip[e.target.getAttribute('data-t')] = e.target.value;
    if (e.target.id === 'q') { S.q = e.target.value; fillIn(document.getElementById('grid'), grid()); }
  });
  document.addEventListener('keydown', function (e) { if (e.keyCode !== 13) return; if (e.target.id === 'city') A.city(); if (e.target.id === 't-place') A['trip-city'](); if (e.target.id === 'f-link') A.lookup(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'restore' && !S.ready) return toast('Still opening. Try again in a moment.');
    if (t.id === 'restore' && t.files.length) return restore(Array.prototype.slice.call(t.files));
    if (t.id === 'photo' && t.files[0]) return loadPhoto(t.files[0]);
    // A typed product name also says what the piece is.
    if (t.id === 'f-name' && S.draft && S.isNew && !S.typed) { var g = Products.guess(t.value); if (g.type && (g.type !== S.draft.type || g.rise)) setTimeout(function () { if (S.draft && !S.typed) { if (g.type !== S.draft.type) setType(g.type); if (g.rise && S.draft.cat === 'bottom') S.draft.rise = g.rise; render(true); } }, 250); }
    if (t.id === 'strength' && S.draft) slide(+t.value, true); if (t._go && S.draft) t._go(+t.value, true);
    if (t.getAttribute('data-look') && S.draft) lookSlide(t.getAttribute('data-look'), +t.value, true);
  });

  // Mounted screens stay open for days, so keep the forecast current.
  var lastDay = today0(), midnight, due = false, away = 0;
  // Moves everything to the new day: at midnight sharp, and first thing when the app is opened again after a night.
  function newDay() {
    var t = today0(), d = new Date(); clearTimeout(midnight); midnight = setTimeout(newDay, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d + 200);
    if (t === lastDay) return; var old = lastDay; lastDay = t; due = true; S.set.style = 'auto'; // a new day: Decide for me again, and the one look for a newer app version
    if (S.tab === 'today' || S.date < t) S.date = t;
    if (S.calDay === old) { S.calDay = t; S.month = t.slice(0, 7); }
    S.result = null; if (!S.ready) return;
    refreshWeather(true); if (!S.draft && !S.trip && S.tab !== 'settings') render(true);
  }
  function awake() {
    if (document.hidden) { away = away || Date.now(); return; }
    if (away && Date.now() - away > 30 * 6e4 && S.ready && S.set.style !== 'auto' && !S.draft && !S.trip) { S.set.style = 'auto'; S.result = null; if (S.tab === 'today') render(true); } away = 0; // opened again after a while
    newDay(); refreshWeather(); if (due && idle()) { due = false; newer(); }
  }
  newDay(); setInterval(awake, 6e4); document.addEventListener('visibilitychange', awake); window.addEventListener('pageshow', awake); window.addEventListener('focus', awake);

  Store.open(function (err) {
    function fail(e) { main.innerHTML = '<section class="empty"><h2>The wardrobe did not open</h2><p>' + esc(e.message) + '</p></section>'; }
    if (err) return fail(err);
    function prep(v) { if (v.after == null) v.after = Track.washAfter(v.type); return Engine.upgrade(v); }
    Store.light(function (e, rows, keys) {
      if (e) return fail(e); var lites = {}, quick;
      rows.forEach(function (r) {
        if (r.k.indexOf('lite:') === 0) lites['item:' + r.k.slice(5)] = r.v; else if (r.k.indexOf('thumb:') === 0) Pics.take(r.k.slice(6), r.v); else if (r.k.indexOf('look:') === 0) S.looks.push(r.v);
        else if (r.k.indexOf('day:') === 0) S.days.push(r.v); else if (r.k.indexOf('trip:') === 0) S.trips.push(r.v); else if (r.k === 'body') S.body = r.v; else if (r.k === 'wx') S.wx = r.v; else if (r.k === 'shown') S.shown = r.v || {}; else if (r.k === 'set') for (var k in r.v) S.set[k] = r.v[k];
      });
      S.set.style = 'auto'; // every opening starts on Decide for me
      // The first screen comes from the light records. The full pieces follow right after.
      quick = keys.every(function (k) { return lites[k]; });
      if (quick) { S.items = keys.map(function (k) { return prep(copy(lites[k])); }); refreshWeather(); render(); }
      var fix = [], gap = false;
      Store.full(keys, function (r) {
        var l = Store.lite(r.v), same = lites[r.k] && JSON.stringify(l) === JSON.stringify(lites[r.k]), here = quick && byId(r.v.id), v;
        if (!same) fix.push(['put', 'lite:' + r.v.id, l]);
        if (here && same) { if (here.sig && !Pics.url(here)) gap = true; here.photo = r.v.photo; delete here.sig; return; }
        v = prep(r.v); S.items = S.items.filter(function (x) { return x.id !== v.id; }).concat([v]); gap = true;
      }, function (e2) {
        if (e2) return fail(e2); S.ready = true;
        if (fix.length) { S.result = null; Store.write(fix, null, true); }
        if (!quick) { refreshWeather(); render(); } else if (gap || S.tab === 'wardrobe') redraw();
        Sync.start(rows, { keys: records, get: record, apply: fromSync, status: syncStatus });
        if (waiting) act(waiting[0], waiting[1]);
        copies();
      });
    });
  });
  function copies() { if (S.ready) Pics.fill(function () { return S.items; }, function () { return !!S.draft || document.hidden; }, function (id, v) { Store.write([['put', 'thumb:' + id, v]], null, true); }, function (n) { if (n) redraw(); }); }
  setInterval(copies, 60000);

  // A Home Screen app can stay open for days, so once a day, after midnight, it looks for a newer version itself and switches to it while nobody is using it. The new files are fetched first, so the switch itself is quick.
  var touched = 0, looked = 0, mine = version(document.documentElement.innerHTML);
  function version(t) { return (/js\/app\.js\?v=([0-9a-f]+)/.exec(t) || [])[1]; }
  function idle() { return S.ready && !S.draft && !S.trip && !S.busy && !S.places && S.tab !== 'room' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName) && Date.now() - touched > 2e4; }
  function newer() {
    if (document.hidden || !window.fetch || !mine || !idle() || Date.now() - looked < 3e4) return; looked = Date.now();
    // "reload" also replaces the copy this device kept, so the restart gets the new page.
    fetch(location.href.split('#')[0], { cache: 'reload' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var v = version(t), tried; if (!v || v === mine || !idle()) return;
      try { tried = sessionStorage.getItem('tried'); } catch (e) { return; } if (tried === v) return;
      return Promise.all((t.match(/(js|css)\/[a-z-]+\.(js|css)\?v=[0-9a-f]+/g) || []).map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.text(); }); })).then(function () {
        if (!idle() || document.hidden) { looked = 0; return; }
        sessionStorage.setItem('tried', v); location.reload();
      });
    })['catch'](function () {});
  }
  ['touchstart', 'mousedown', 'keydown'].forEach(function (n) { document.addEventListener(n, function () { touched = Date.now(); }, true); });
  // Being opened counts as being used.
  function opened() { if (!document.hidden) touched = Date.now(); }
  // The page keeps its own size: no pinch zoom, and it is put back to full size whenever the app comes to the front.
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (e) { document.addEventListener(e, function (ev) { ev.preventDefault(); }, { passive: false }); });
  function unzoom() { var m = document.querySelector('meta[name=viewport]'), c; if (!m || document.hidden) return; c = m.getAttribute('content'); m.setAttribute('content', c + ' '); setTimeout(function () { m.setAttribute('content', c); }, 50); }
  document.addEventListener('visibilitychange', unzoom); window.addEventListener('pageshow', unzoom); window.addEventListener('orientationchange', unzoom);
  document.addEventListener('visibilitychange', opened); window.addEventListener('pageshow', opened);
  opened(); // the look for a newer version happens once a day, after midnight (see newDay), to spare the battery

  // Remove the offline copy that earlier versions saved. The wardrobe itself is in IndexedDB and is not touched.
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(function (l) { var here = location.href.replace(/[^\/]*([?#].*)?$/, ''); l.forEach(function (r) { if (r.scope === here) r.unregister(); }); })['catch'](function () { /* nothing to remove */ });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
})();
