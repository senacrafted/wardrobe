/* Screens and taps. ES5 only: iPad 2 stops at iOS 9. */
(function () {
  'use strict';
  var S = {
    tab: 'today', items: [], looks: [], me: { skin: 1, hair: 1, cut: 'long', build: 'average' },
    set: { style: 'minimal', place: null, unit: 'c', view: 'me', manual: null, lastBackup: 0 }, wx: null, wxErr: '', wxBusy: false, day: 0,
    seed: Date.now() % 1e6, pick: 0, result: null, must: null, noCoat: false, noLayer: false,
    filter: 'all', q: '', draft: null, isNew: false, places: null, pics: null, lookId: null, room: {}, roomCat: 'top'
  };
  var main = document.getElementById('main'), nav = document.getElementById('nav'), toastEl = document.getElementById('toast'), toastT;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function byId(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function toast(m) { toastEl.textContent = m; toastEl.className = 'on'; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.className = ''; }, 3600); }
  function deg(c) { return Math.round(S.set.unit === 'f' ? c * 9 / 5 + 32 : c) + '°'; }
  function btn(act, label, cls, arg) { return '<button type="button" class="' + (cls || 'btn') + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + label + '</button>'; }
  function chip(act, arg, label, on) { return '<button type="button" class="chip' + (on ? ' on' : '') + '" aria-pressed="' + !!on + '" data-act="' + act + '" data-arg="' + esc(arg) + '">' + label + '</button>'; }
  function title(i) { return i.name || (Engine.color(i.color).name + ' ' + Engine.type(i.type).name.toLowerCase()); }
  function pic(i) { return i.photo ? '<img src="' + i.photo + '" alt="">' : Figure.icon(i); }
  function saveFail(e) { toast(e && e.name === 'QuotaExceededError' ? 'Not saved: this device is out of storage space.' : 'Not saved. Please try again.'); }
  function saveSet(cb) { Store.write([['put', 'set', S.set]], function (e) { if (e) saveFail(e); if (cb) cb(e); }); }

  // ---------- weather ----------
  function context() {
    var m = S.set.manual;
    if (m) return { feels: m.t, temp: m.t, lo: m.t, hi: m.t, rain: m.rain, snow: false, sunny: false, chance: m.rain ? 100 : 0, words: m.rain ? 'Rainy' : 'Dry', manual: true };
    return S.wx ? Weather.day(S.wx, S.day) : null;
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

  function weatherBox(c) {
    var h = '<section class="wx">';
    if (c) {
      h += '<div class="wx-t">' + deg(c.temp) + '</div><div class="wx-d"><strong>' + esc(c.words) + '</strong>' +
        (c.manual ? '<span>Set by hand</span>' : '<span>Feels like ' + deg(c.feels) + ', from ' + deg(c.lo) + ' to ' + deg(c.hi) + '. ' + Math.round(c.chance) + '% chance of rain</span><span class="soft">' + esc(S.set.place.name) + (c.stale || S.wxErr ? ' · saved forecast, not updated' : '') + '</span>') + '</div><div class="wx-b">' +
        (c.manual ? '' : chip('day', 0, 'Today', S.day === 0) + chip('day', 1, 'Tomorrow', S.day === 1)) + btn('tab', 'Change', 'link', 'settings') + '</div>';
    } else if (S.wxBusy) h += '<div class="wx-d"><strong>Getting the weather</strong></div>';
    else {
      h += '<div class="wx-d"><strong>' + (S.set.place ? 'No forecast right now' : 'What is the weather where you are?') + '</strong><span>' + esc(S.set.place ? (S.wxErr || 'The saved forecast is out of date.') : 'Outfits are matched to it.') + '</span></div><div class="wx-b">' +
        (S.set.place ? btn('wx-retry', 'Try again') : btn('locate', 'Use my location')) + btn('manual', 'Set it by hand', 'btn ghost') + (S.set.place ? '' : btn('tab', 'Search city', 'link', 'settings')) + '</div>';
    }
    return h + '</section>';
  }

  // ---------- today ----------
  function make(c) {
    if (S.must && !byId(S.must)) S.must = null;
    S.result = Engine.suggest(S.items, c, S.set.style, { seed: S.seed, mustId: S.must }); S.pick = 0;
  }
  function peel(items) { return items.filter(function (i) { return !(S.noCoat && i.cat === 'coat') && !(S.noLayer && i.cat === 'layer' && i.type !== 'x'); }); }
  function tiles(items) {
    return '<div class="tiles">' + items.map(function (i) {
      return '<button type="button" class="tile" data-act="edit" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + esc(title(i)) + '</b><small>' + esc([i.brand, i.size].filter(Boolean).join(', ') || Engine.type(i.type).name) + '</small></button>';
    }).join('') + '</div>';
  }
  // The outfit laid out flat, like clothes on a bed. Positions are percentages: left, top, width, height.
  function flat(items) {
    var by = {}; items.forEach(function (i) { by[i.cat] = i; });
    var pos = {
      top: [27, 1, 48, 38], bottom: [27, 33, 48, 66], dress: [23, 1, 56, 84], coat: [-3, 0, 52, 60],
      layer: by.coat ? [56, 0, 46, 34] : [-3, 3, 48, 40], bag: [64, 36, 38, 30], shoes: [64, 69, 38, 30], extra: by.coat || by.layer ? [0, 66, 30, 28] : [0, 12, 28, 26]
    };
    return '<span class="flat">' + ['coat', 'layer', 'bottom', 'dress', 'top', 'shoes', 'bag', 'extra'].map(function (k) {
      var q = pos[k]; return by[k] ? '<span style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + q[2] + '%;height:' + q[3] + '%">' + pic(by[k]) + '</span>' : '';
    }).join('') + '</span>';
  }
  function views() { return '<div class="row mid">' + chip('view', 'me', 'On me', S.set.view !== 'flat') + chip('view', 'flat', 'Flat lay', S.set.view === 'flat') + '</div>'; }
  function stage(items) {
    if (S.set.view === 'flat' && items.length) return '<div class="stage">' + flat(items) + views() + '</div>';
    var coat = items.some(function (i) { return i.cat === 'coat'; }), layer = items.some(function (i) { return i.cat === 'layer'; });
    return '<div class="stage">' + Figure.person(S.me, peel(items)) + '<div class="row mid">' + (coat ? chip('nocoat', '', 'Coat', !S.noCoat) : '') + (layer ? chip('nolayer', '', 'Layer', !S.noLayer) : '') + '</div>' + views() + '</div>';
  }
  function today() {
    var c = context(), h = '<header class="top"><h1>Today</h1></header>' + weatherBox(c), r, o, must;
    if (!S.items.length) return h + '<section class="empty"><h2>Start with your clothes</h2><p>Add a top, a bottom and a pair of shoes, and the first outfit appears here.</p>' + btn('add', 'Add a piece') + btn('samples', 'Try with example clothes', 'btn ghost') + '</section>';
    h += '<div class="chips styles">' + Engine.STYLES.map(function (s) { return chip('style', s.id, s.name, s.id === S.set.style); }).join('') + '</div><p class="soft blurb">' + esc(Engine.style(S.set.style).blurb) + '</p>';
    if (!c) return h;
    if (!S.result) make(c);
    r = S.result; must = S.must && byId(S.must);
    if (must) h += '<p class="note">Built around: <strong>' + esc(title(must)) + '</strong> ' + btn('unmust', 'Clear', 'link') + '</p>';
    r.missing.forEach(function (m) { h += '<p class="note">' + esc(m) + '</p>'; });
    if (!r.outfits.length) return h + '<section class="empty"><h2>No full outfit yet</h2><p>Check that you have a top and a bottom, or a dress, that are not in the wash.</p>' + btn('add', 'Add a piece') + '</section>';
    o = r.outfits[Math.min(S.pick, r.outfits.length - 1)];
    h += '<section class="look">' + stage(o.items) + '<div class="info"><div class="row"><div class="seg">' + r.outfits.map(function (x, i) { return chip('pick', i, 'Look ' + (i + 1), i === S.pick); }).join('') + '</div>' + btn('shuffle', 'New ideas', 'link') + '</div>' +
      tiles(o.items) + '<p class="why">' + o.reasons.text.map(esc).join(' ') + '</p><div class="row">' + btn('wear', 'Wear this') + btn('save-look', 'Save look', 'btn ghost') + btn('swap', 'Swap pieces', 'btn ghost') + '</div></div></section>';
    return h;
  }

  // ---------- dressing room ----------
  function worn() { return ['coat', 'layer', 'top', 'dress', 'bottom', 'shoes', 'bag', 'extra'].map(function (k) { return S.room[k] && byId(S.room[k]); }).filter(Boolean); }
  function fill(items) { S.room = {}; items.forEach(function (i) { S.room[i.cat] = i.id; }); }
  function room() {
    var on = worn(), l = S.items.filter(function (i) { return i.cat === S.roomCat; }).sort(function (a, b) { return b.added - a.added; });
    var h = '<header class="top"><h1>Dressing room</h1>' + (on.length ? btn('room-clear', 'Take everything off', 'link') : '') + '</header><section class="look"><div class="stick">' + stage(on) + '</div><div class="info">';
    h += '<div class="chips">' + Engine.CATS.map(function (c) { return chip('room-cat', c.id, c.name, S.roomCat === c.id); }).join('') + '</div>';
    h += l.length ? '<div class="tiles">' + l.map(function (i) {
      var is = S.room[i.cat] === i.id;
      return '<button type="button" class="tile' + (is ? ' sel' : '') + (i.wash ? ' washing' : '') + '" aria-pressed="' + is + '" data-act="try" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + esc(title(i)) + '</b><small>' + esc(i.wash ? 'In the wash' : [i.brand, i.size].filter(Boolean).join(', ') || Engine.type(i.type).name) + '</small></button>';
    }).join('') + '</div>' : '<p class="soft pad">Nothing in this category yet.</p>' + btn('add', 'Add a piece');
    if (on.length) h += '<h2 class="new">Your look</h2><p>' + on.map(function (i) { return esc(title(i)); }).join(', ') + '</p><div class="row">' + btn('room-wear', 'Wear this') + btn('room-save', 'Save look', 'btn ghost') + '</div>';
    else if (l.length) h += '<p class="soft">Tap a piece to put it on. Tap it again to take it off.</p>';
    return h + '</div></section>';
  }

  // ---------- wardrobe ----------
  function match(i) {
    if (S.filter === 'wash' ? !i.wash : S.filter !== 'all' && i.cat !== S.filter) return false;
    return !S.q || [title(i), i.brand, i.size, i.notes, Engine.type(i.type).name, Engine.color(i.color).name].join(' ').toLowerCase().indexOf(S.q.toLowerCase()) >= 0;
  }
  function grid() {
    var l = S.items.filter(match).sort(function (a, b) { return b.added - a.added; });
    if (!l.length) return '<p class="soft pad">' + (S.items.length ? 'Nothing here matches.' : 'Your wardrobe is empty. Add your first piece.') + '</p>';
    return '<div class="grid">' + l.map(function (i) {
      return '<button type="button" class="card' + (i.wash ? ' washing' : '') + '" data-act="edit" data-arg="' + esc(i.id) + '"><span class="ph">' + pic(i) + '</span><b>' + esc(title(i)) + '</b><small>' + esc(i.wash ? 'In the wash' : [i.brand, i.size].filter(Boolean).join(', ') || Engine.type(i.type).name) + '</small></button>';
    }).join('') + '</div>';
  }
  function wardrobe() {
    var sample = S.items.some(function (i) { return i.sample; });
    return '<header class="top"><h1>Wardrobe</h1>' + btn('add', 'Add a piece') + '</header>' +
      '<input class="search" id="q" type="text" autocorrect="off" placeholder="Search name, brand, size or color" aria-label="Search" value="' + esc(S.q) + '">' +
      '<div class="chips">' + chip('filter', 'all', 'All ' + S.items.length, S.filter === 'all') + Engine.CATS.map(function (c) { return chip('filter', c.id, c.name, S.filter === c.id); }).join('') + chip('filter', 'wash', 'In the wash', S.filter === 'wash') + '</div>' +
      (sample ? '<p class="note">These include example clothes. ' + btn('unsample', 'Remove examples', 'link') + '</p>' : '') + '<div id="grid">' + grid() + '</div>';
  }

  // ---------- saved ----------
  function saved() {
    var h = '<header class="top"><h1>Saved looks</h1></header>', open = null;
    if (!S.looks.length) return h + '<p class="soft pad">When you like an outfit on the Today page, tap Save look and it is kept here.</p>';
    function live(l) { return l.items.map(byId).filter(Boolean); }
    S.looks.forEach(function (l) { if (l.id === S.lookId) open = l; });
    if (open) h += '<section class="look">' + stage(live(open)) + '<div class="info">' + tiles(live(open)) + '<div class="row">' + btn('wear-look', 'Wear this', 'btn', open.id) + btn('swap-look', 'Swap pieces', 'btn ghost', open.id) + btn('del-look', 'Remove look', 'btn ghost', open.id) + '</div></div></section>';
    return h + '<div class="grid looks">' + S.looks.slice().sort(function (a, b) { return b.at - a.at; }).map(function (l) {
      return '<button type="button" class="card' + (l.id === S.lookId ? ' sel' : '') + '" data-act="open-look" data-arg="' + esc(l.id) + '"><span class="ph tall">' + flat(live(l)) + '</span><b>' + esc(Engine.style(l.style).name) + '</b><small>' + live(l).length + ' pieces</small></button>';
    }).join('') + '</div>';
  }

  // ---------- settings ----------
  function swatches(act, list, cur) { return '<div class="chips">' + list.map(function (c, i) { return '<button type="button" class="sw' + (i === cur ? ' on' : '') + '" style="background:' + c + '" aria-label="Option ' + (i + 1) + '" data-act="' + act + '" data-arg="' + i + '"></button>'; }).join('') + '</div>'; }
  function canFile() { return 'download' in document.createElement('a') || !!navigator.canShare; }
  function settings() {
    var m = S.set.manual, h = '<header class="top"><h1>Settings</h1></header>';
    h += '<section class="panel"><h2>You</h2><div class="you"><div class="mini">' + Figure.person(S.me, []) + '</div><div class="f"><label>Shape</label><div class="chips">' + Figure.BUILDS.map(function (b) { return chip('me-build', b[0], b[1], S.me.build === b[0]); }).join('') +
      '</div><label>Skin</label>' + swatches('me-skin', Figure.SKIN, S.me.skin) + '<label>Hair</label><div class="chips">' + Figure.CUTS.map(function (b) { return chip('me-cut', b[0], b[1], S.me.cut === b[0]); }).join('') + '</div><label>' + (S.me.cut === 'scarf' ? 'Headscarf color' : 'Hair color') + '</label>' + swatches('me-hair', Figure.HAIR, S.me.hair) +
      '<p class="soft">The figure shows how pieces look together. It cannot show how a size fits you.</p></div></div></section>';
    h += '<section class="panel"><h2>Weather</h2><p>' + (m ? 'Set by hand' : S.set.place ? 'Using ' + esc(S.set.place.name) + (S.set.place.region ? ', ' + esc(S.set.place.region) : '') : 'No place chosen yet') + '</p><div class="row"><input id="city" type="text" autocorrect="off" placeholder="City" aria-label="City">' + btn('city', 'Search') + btn('locate', 'Use my location', 'btn ghost') + '</div>';
    if (S.places) h += S.places.length ? '<div class="list">' + S.places.map(function (p, i) { return btn('place', '<b>' + esc(p.name) + '</b> ' + esc(p.region), 'li', i); }).join('') + '</div>' : '<p class="soft">No city found with that name.</p>';
    h += '<div class="row">' + chip('manual', '', 'Set by hand', !!m) + (m ? btn('t-', 'Colder', 'btn ghost') + '<strong class="big">' + deg(m.t) + '</strong>' + btn('t+', 'Warmer', 'btn ghost') + chip('t-rain', '', 'Rain', m.rain) : '') + '</div><div class="row">' + chip('unit', 'c', 'Celsius', S.set.unit === 'c') + chip('unit', 'f', 'Fahrenheit', S.set.unit === 'f') + '</div></section>';
    h += '<section class="panel"><h2>Backup and moving to another device</h2><p>Your clothes are stored only on this device. A backup holds everything, photos included, and opens in this app on any iPad, phone, computer or screen.</p><p class="soft">' + (S.set.lastBackup ? 'Last backup made ' + new Date(S.set.lastBackup).toLocaleDateString() : 'No backup made on this device yet') + '</p><div class="row">' +
      (canFile() ? btn('backup-file', 'Save backup file') : '') + btn('backup-pics', 'Make backup pictures', canFile() ? 'btn ghost' : 'btn') + '<label class="btn ghost file">Restore a backup<input id="restore" type="file" multiple></label></div>' +
      (canFile() ? '' : '<p class="soft">This iPad is too old to save files from a web app, so it uses backup pictures.</p>');
    if (S.pics) h += '<div class="note"><p><strong>Touch and hold each picture, then tap Save Image.</strong> They look like colored static; that is your wardrobe. Move them by AirDrop or email at actual size. A smaller copy will not work.</p>' + S.pics.map(function (p, i) { return '<figure class="bk"><img src="' + p + '" alt="Backup picture ' + (i + 1) + '"><figcaption>' + (i + 1) + ' of ' + S.pics.length + '</figcaption></figure>'; }).join('') + '<div>' + btn('pics-done', 'I saved them all') + '</div></div>';
    return h + '</section><p class="soft pad">Weather by Open-Meteo.com. Only the place, rounded to about 10 km, is sent. Photos never leave this device unless you move a backup.</p>';
  }

  // ---------- add and edit ----------
  function blank(type) { var t = Engine.type(type || 'tee'); return { id: 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), name: '', brand: '', size: '', notes: '', cat: t.cat, type: t.id, color: 'white', pattern: 'solid', warmth: t.warmth, dressy: t.dressy, rain: t.rain, styles: [], wash: false, fav: false, photo: '', ratio: 1, cut: false, fit: { s: 1, y: 0 }, added: Date.now(), worn: 0, lastWorn: 0 }; }
  function setType(id) { var t = Engine.type(id), d = S.draft; d.type = t.id; d.cat = t.cat; d.warmth = t.warmth; d.dressy = t.dressy; d.rain = t.rain; auto(); }
  function auto() { if (!S.touched) S.draft.styles = Engine.suggestStyles(S.draft); }
  function edit() {
    var d = S.draft, w = ['Very light', 'Light', 'Medium', 'Warm', 'Very warm'];
    var h = '<header class="top"><h1>' + (S.isNew ? 'Add a piece' : esc(title(d))) + '</h1>' + btn('cancel', 'Close', 'link') + '</header><div class="edit"><div class="shot"><div class="ph big' + (d.cut ? '' : ' full') + '">' + pic(d) + '</div>' +
      '<label class="btn file">' + (d.photo ? 'Change photo' : 'Take or choose a photo') + '<input id="photo" type="file" accept="image/*"></label>' +
      (S.raw ? '<div class="row mid">' + chip('cut', '', 'Remove background', d.cut) + '</div>' : '') +
      '<p class="soft">Lay it flat on a plain surface in a different color, in good light. A product picture from the shop works too.</p>';
    if (d.photo && d.cut && Figure.canWear(d)) h += '<div class="fit"><div class="mini">' + Figure.person(S.me, [d]) + '</div><div><label>Place it on you</label><div class="row">' + btn('fit', 'Bigger', 'btn ghost', 's1') + btn('fit', 'Smaller', 'btn ghost', 's-1') + '</div><div class="row">' + btn('fit', 'Up', 'btn ghost', 'y-1') + btn('fit', 'Down', 'btn ghost', 'y1') + '</div></div></div>';
    h += '</div><div class="f"><label>What is it?</label><div class="chips">' + Engine.CATS.map(function (c) { return chip('cat', c.id, c.name, d.cat === c.id); }).join('') + '</div><div class="chips sub">' +
      Engine.TYPES.filter(function (t) { return t.cat === d.cat; }).map(function (t) { return chip('type', t.id, t.name, d.type === t.id); }).join('') + '</div>' +
      '<div class="two"><div><label for="f-brand">Brand</label><input id="f-brand" data-f="brand" type="text" autocorrect="off" maxlength="60" value="' + esc(d.brand) + '"></div><div><label for="f-size">Size</label><input id="f-size" data-f="size" type="text" autocorrect="off" maxlength="30" value="' + esc(d.size) + '"></div></div>' +
      '<label for="f-name">Name</label><input id="f-name" data-f="name" type="text" maxlength="80" placeholder="' + esc(title({ color: d.color, type: d.type })) + '" value="' + esc(d.name) + '">' +
      '<label>Main color: ' + Engine.color(d.color).name + (S.guessed ? ' (from the photo, check it)' : '') + '</label><div class="chips">' + Engine.COLORS.map(function (c) { return '<button type="button" class="sw' + (c.id === d.color ? ' on' : '') + '" style="background:' + c.hex + '" aria-label="' + c.name + '" data-act="color" data-arg="' + c.id + '"></button>'; }).join('') + '</div>' +
      '<label>Pattern</label><div class="chips">' + Engine.PATTERNS.map(function (p) { return chip('pattern', p.id, p.name, d.pattern === p.id); }).join('') + '</div>' +
      '<label>Warmth</label><div class="chips">' + w.map(function (n, i) { return chip('warmth', i + 1, n, d.warmth === i + 1); }).join('') + '</div>' +
      '<label>How dressy</label><div class="chips">' + ['Relaxed', 'Smart casual', 'Dressy'].map(function (n, i) { return chip('dressy', i + 1, n, d.dressy === i + 1); }).join('') + '</div>' +
      (d.cat === 'coat' || d.cat === 'shoes' ? '<label>Weather</label><div class="chips">' + chip('rain', '', 'Fine in the rain', d.rain) + '</div>' : '') +
      '<label>Works for these styles</label><div class="chips">' + Engine.STYLES.map(function (s) { return chip('tag', s.id, s.name, d.styles.indexOf(s.id) >= 0); }).join('') + '</div>' +
      '<label for="f-notes">Notes</label><input id="f-notes" data-f="notes" type="text" maxlength="300" placeholder="Fabric, fit, care" value="' + esc(d.notes) + '">' +
      '<div class="chips">' + chip('wash', '', 'In the wash', d.wash) + chip('fav', '', 'Favorite', d.fav) + '</div>' +
      (S.isNew ? '' : '<p class="soft">' + (d.worn ? 'Worn ' + d.worn + (d.worn === 1 ? ' time' : ' times') + ', last on ' + new Date(d.lastWorn).toLocaleDateString() : 'Not worn yet') + '</p>') +
      '<div class="row">' + btn('save', S.isNew ? 'Add to wardrobe' : 'Save changes') + (S.isNew ? '' : btn('around', 'Build an outfit around this', 'btn ghost') + btn('delete', 'Delete', 'link danger')) + '</div></div></div>';
    return h;
  }

  function render(keep) {
    var y = window.pageYOffset, a = document.activeElement, typing = a && a.tagName === 'INPUT' && a.type === 'text' ? { id: a.id, v: a.value } : null, el;
    main.innerHTML = S.draft ? edit() : S.tab === 'today' ? today() : S.tab === 'room' ? room() : S.tab === 'wardrobe' ? wardrobe() : S.tab === 'saved' ? saved() : settings();
    nav.style.display = S.draft ? 'none' : ''; document.body.className = S.draft ? 'editing' : '';
    nav.innerHTML = [['today', 'Today'], ['room', 'Dress up'], ['wardrobe', 'Wardrobe'], ['saved', 'Saved'], ['settings', 'Settings']].map(function (t) { return '<button type="button" data-act="tab" data-arg="' + t[0] + '"' + (S.tab === t[0] ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('');
    if (keep && typing && typing.id && (el = document.getElementById(typing.id))) { el.value = typing.v; el.focus(); }
    window.scrollTo(0, keep ? y : 0);
  }

  function open(item, isNew) { S.draft = item; S.isNew = isNew; S.raw = null; S.guessed = false; S.touched = !isNew; S.back = window.pageYOffset; if (isNew) auto(); render(); }
  function close() { S.draft = null; S.raw = null; render(); window.scrollTo(0, S.back || 0); }

  function usePhoto(cv, cut) {
    var c = cut ? Photo.cutout(cv) : null, p = Photo.pack(c || cv, !!c), d = S.draft;
    d.photo = p.photo; d.ratio = p.ratio; d.cut = p.cut;
    if (cut && !c) toast('The background is too busy to remove. The photo is kept as it is.');
    return c || cv;
  }
  function wear(items) {
    var now = Date.now(), upd = items.map(function (i) { var c = copy(i); c.worn = (c.worn || 0) + 1; c.lastWorn = now; return c; });
    Store.write(upd.map(function (i) { return ['put', 'item:' + i.id, i]; }), function (e) {
      if (e) return saveFail(e);
      upd.forEach(function (u) { var o = byId(u.id); if (o) { o.worn = u.worn; o.lastWorn = u.lastWorn; } });
      toast('Noted. Enjoy the outfit.');
    });
  }
  function keep(items) {
    var l = { id: 'l' + Date.now().toString(36), style: S.set.style, items: items.map(function (i) { return i.id; }), at: Date.now() }, key = l.items.slice().sort().join();
    if (S.looks.some(function (x) { return x.items.slice().sort().join() === key; })) return toast('This look is already saved.');
    Store.write([['put', 'look:' + l.id, l]], function (e) { if (e) return saveFail(e); S.looks.push(l); toast('Look saved.'); });
  }
  function lookItems(id) { var r = []; S.looks.forEach(function (l) { if (l.id === id) r = l.items.map(byId).filter(Boolean); }); return r; }
  function toggleManual() { var c = !S.set.manual && context(); S.set.manual = S.set.manual ? null : { t: c ? Math.round(c.feels) : 18, rain: false }; S.result = null; saveSet(); refreshWeather(); }
  function mark() { S.set.lastBackup = Date.now(); saveSet(); }
  function meSet(k, v) { S.me[k] = v; Store.write([['put', 'me', S.me]], function (e) { if (e) saveFail(e); }); }

  var A = {
    tab: function (a) { S.tab = a; S.places = null; if (a !== 'settings') S.pics = null; S.lookId = null; if (a === 'today') refreshWeather(); render(); },
    day: function (a) { S.day = +a; S.result = null; render(true); },
    style: function (a) { S.set.style = a; S.result = null; saveSet(); render(true); },
    pick: function (a) { S.pick = +a; render(true); },
    shuffle: function () { S.seed += 97; S.result = null; render(true); },
    nocoat: function () { S.noCoat = !S.noCoat; render(true); }, nolayer: function () { S.noLayer = !S.noLayer; render(true); },
    unmust: function () { S.must = null; S.result = null; render(true); },
    wear: function () { wear(S.result.outfits[S.pick].items); },
    'save-look': function () { keep(S.result.outfits[S.pick].items); },
    view: function (a) { S.set.view = a; saveSet(); render(true); },
    swap: function () { fill(S.result.outfits[S.pick].items); S.tab = 'room'; render(); },
    'swap-look': function (a) { fill(lookItems(a)); S.tab = 'room'; render(); },
    'room-cat': function (a) { S.roomCat = a; render(true); },
    'try': function (a) {
      var i = byId(a); if (!i) return;
      if (S.room[i.cat] === a) delete S.room[i.cat];
      else {
        S.room[i.cat] = a;
        if (i.cat === 'dress') { delete S.room.top; delete S.room.bottom; } else if (i.cat === 'top' || i.cat === 'bottom') delete S.room.dress;
        if (i.cat === 'coat') S.noCoat = false; if (i.cat === 'layer') S.noLayer = false;
      }
      render(true);
    },
    'room-clear': function () { S.room = {}; render(true); }, 'room-wear': function () { wear(worn()); }, 'room-save': function () { keep(worn()); },
    'open-look': function (a) { S.lookId = a; render(); }, 'wear-look': function (a) { wear(lookItems(a)); },
    'del-look': function (a) { Store.write([['del', 'look:' + a]], function (e) { if (e) return saveFail(e); S.looks = S.looks.filter(function (l) { return l.id !== a; }); render(); }); },
    'wx-retry': function () { refreshWeather(true); render(true); }, locate: locate,
    manual: function () { toggleManual(); render(true); },
    't-': function () { S.set.manual.t = Math.max(-25, S.set.manual.t - 1); S.result = null; saveSet(); render(true); },
    't+': function () { S.set.manual.t = Math.min(45, S.set.manual.t + 1); S.result = null; saveSet(); render(true); },
    't-rain': function () { S.set.manual.rain = !S.set.manual.rain; S.result = null; saveSet(); render(true); },
    unit: function (a) { S.set.unit = a; saveSet(); render(true); },
    city: function () {
      var v = document.getElementById('city').value.trim(); if (!v) return;
      Weather.search(v, function (e, l) { if (e) return toast(e.message); S.places = l; if (S.tab === 'settings') render(true); });
    },
    place: function (a) { setPlace(S.places[+a]); },
    'me-build': function (a) { meSet('build', a); render(true); }, 'me-cut': function (a) { meSet('cut', a); render(true); },
    'me-skin': function (a) { meSet('skin', +a); render(true); }, 'me-hair': function (a) { meSet('hair', +a); render(true); },
    filter: function (a) { S.filter = a; render(true); },
    samples: function () { var l = Samples.map(copy); Store.write(l.map(function (i) { return ['put', 'item:' + i.id, i]; }), function (e) { if (e) return saveFail(e); S.items = S.items.concat(l); S.result = null; render(); }); },
    unsample: function () {
      var l = S.items.filter(function (i) { return i.sample; });
      Store.write(l.map(function (i) { return ['del', 'item:' + i.id]; }), function (e) { if (e) return saveFail(e); S.items = S.items.filter(function (i) { return !i.sample; }); S.result = null; render(); });
    },
    add: function () { open(blank(), true); }, edit: function (a) { var i = byId(a); if (i) { i = copy(i); i.fit = i.fit || { s: 1, y: 0 }; open(i, false); } }, cancel: close,
    cat: function (a) { setType(Engine.TYPES.filter(function (t) { return t.cat === a; })[0].id); render(true); },
    type: function (a) { setType(a); render(true); },
    color: function (a) { S.draft.color = a; S.guessed = false; auto(); render(true); }, pattern: function (a) { S.draft.pattern = a; auto(); render(true); },
    warmth: function (a) { S.draft.warmth = +a; render(true); }, dressy: function (a) { S.draft.dressy = +a; auto(); render(true); },
    rain: function () { S.draft.rain = !S.draft.rain; render(true); }, wash: function () { S.draft.wash = !S.draft.wash; render(true); }, fav: function () { S.draft.fav = !S.draft.fav; render(true); },
    tag: function (a) { var l = S.draft.styles, i = l.indexOf(a); S.touched = true; if (i < 0) l.push(a); else l.splice(i, 1); render(true); },
    cut: function () { if (S.raw) usePhoto(S.raw, !S.draft.cut); render(true); },
    fit: function (a) { var f = S.draft.fit, n = a.charAt(1) === '-' ? -1 : 1; if (a.charAt(0) === 's') f.s = Math.min(2, Math.max(0.5, f.s + n * 0.05)); else f.y = Math.min(80, Math.max(-80, f.y + n * 4)); render(true); },
    save: function () {
      var d = S.draft; delete d.sample;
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
      var name = 'wardrobe-backup-' + new Date().toISOString().slice(0, 10) + '.json', b = new Blob([Backup.wrap(S.items, S.looks, S.me)], { type: 'application/json' }), f = null, a, u;
      try { f = new File([b], name, { type: 'application/json' }); } catch (e) { f = null; }
      if (f && /iPad|iPhone|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document && navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f] }).then(function () { mark(); render(true); }, function () { toast('Backup not saved.'); }); return;
      }
      u = URL.createObjectURL(b); a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000); mark(); render(true); toast('Backup file created. Check it arrived in your downloads.');
    },
    'backup-pics': function () { toast('Making the backup'); setTimeout(function () { try { S.pics = Backup.parts(S.items, S.looks, S.me).map(Backup.toPicture); } catch (e) { return toast('The backup could not be made.'); } render(true); }, 60); },
    'pics-done': function () { S.pics = null; mark(); render(true); }
  };

  function restore(files) {
    var all = { items: [], looks: [], me: null }, i = 0;
    (function next() {
      if (i < files.length) return Backup.read(files[i++], function (e, b) {
        if (e) return toast(e.message);
        all.items = all.items.concat(b.items); all.looks = all.looks.concat(b.looks); all.me = b.me || all.me; next();
      });
      if (!window.confirm('Restore ' + all.items.length + ' pieces and ' + all.looks.length + ' saved looks? Pieces already here are kept, and matching ones are replaced by the backup.')) return;
      var ops = all.items.map(function (x) { return ['put', 'item:' + x.id, x]; }).concat(all.looks.map(function (x) { return ['put', 'look:' + x.id, x]; }));
      if (all.me) ops.push(['put', 'me', all.me]);
      Store.write(ops, function (e) {
        if (e) return saveFail(e);
        function merge(old, add) { var m = {}; add.forEach(function (x) { m[x.id] = x; }); return old.filter(function (x) { return !m[x.id]; }).concat(Object.keys(m).map(function (k) { return m[k]; })); }
        S.items = merge(S.items, all.items); S.looks = merge(S.looks, all.looks); if (all.me) S.me = all.me; S.result = null; render(true); toast('Restored ' + all.items.length + ' pieces.');
      });
    })();
  }

  document.addEventListener('click', function (e) {
    var n = e.target; while (n && n !== document && !(n.getAttribute && n.getAttribute('data-act'))) n = n.parentNode;
    if (n && n !== document && A[n.getAttribute('data-act')]) A[n.getAttribute('data-act')](n.getAttribute('data-arg'));
  });
  document.addEventListener('input', function (e) {
    var f = e.target.getAttribute('data-f');
    if (f && S.draft) S.draft[f] = e.target.value;
    if (e.target.id === 'q') { S.q = e.target.value; document.getElementById('grid').innerHTML = grid(); }
  });
  document.addEventListener('keydown', function (e) { if (e.keyCode === 13 && e.target.id === 'city') A.city(); });
  document.addEventListener('change', function (e) {
    var t = e.target, d = S.draft;
    if (t.id === 'restore' && t.files.length) return restore(Array.prototype.slice.call(t.files));
    if (t.id !== 'photo' || !t.files[0]) return;
    toast('Preparing the photo');
    Photo.load(t.files[0], function (err, cv) {
      if (S.draft !== d || !d) return;
      if (err) return toast(err.message);
      S.raw = cv; var used = usePhoto(cv, true); d.color = Photo.guessColor(used, d.cut); S.guessed = true; auto(); render(true);
      if (toastEl.textContent === 'Preparing the photo') toastEl.className = '';
    });
  });

  // Mounted screens stay open for days, so keep the forecast current.
  setInterval(function () { if (!document.hidden) refreshWeather(); }, 10 * 6e4);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshWeather(); });

  Store.open(function (err) {
    function fail(e) { main.innerHTML = '<section class="empty"><h2>The wardrobe did not open</h2><p>' + esc(e.message) + '</p></section>'; }
    if (err) return fail(err);
    Store.all(function (e, rows) {
      if (e) return fail(e);
      rows.forEach(function (r) {
        if (r.k.indexOf('item:') === 0) S.items.push(r.v); else if (r.k.indexOf('look:') === 0) S.looks.push(r.v);
        else if (r.k === 'me') S.me = r.v; else if (r.k === 'wx') S.wx = r.v; else if (r.k === 'set') for (var k in r.v) S.set[k] = r.v[k];
      });
      if (!Engine.style(S.set.style)) S.set.style = Engine.STYLES[0].id;
      refreshWeather(); render();
    });
  });

  // Remove the offline copy that earlier versions saved. The wardrobe itself is in IndexedDB and is not touched.
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(function (l) { var here = location.href.replace(/[^\/]*([?#].*)?$/, ''); l.forEach(function (r) { if (r.scope === here) r.unregister(); }); })['catch'](function () { /* nothing to remove */ });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
})();
