/* Dates, wash rules and wardrobe statistics. No screen code here, so it can be tested alone. */
var Track = (function () {
  'use strict';
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function date(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2], 12); }
  function add(k, n) { var d = date(k); d.setDate(d.getDate() + n); return key(d); }
  function isKey(k) { return typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && key(date(k)) === k; }
  function range(from, to, max) { var r = []; while (from <= to && r.length < max) { r.push(from); from = add(from, 1); } return r; }
  // Weeks start on Sunday. Empty cells are null.
  function month(y, m) {
    var n = new Date(y, m + 1, 0).getDate(), r = [], i;
    for (i = 0; i < new Date(y, m, 1).getDay(); i++) r.push(null);
    for (i = 1; i <= n; i++) r.push(y + '-' + p2(m + 1) + '-' + p2(i));
    while (r.length % 7) r.push(null);
    return r;
  }

  var WASH = { fineknit: 3, turtleneck: 3, jeans: 6, trousers: 4, chinos: 3, linentrousers: 2, joggers: 2, leggings: 1, shorts: 2, miniskirt: 4, midiskirt: 4, summerdress: 1, dress: 2, knitdress: 3, jumpsuit: 2, cardigan: 5, jumper: 5, hoodie: 3,
    corset: 3, skinnyjeans: 6, widejeans: 6, flarejeans: 6, slimjeans: 6, baggyjeans: 6, barreljeans: 6, momjeans: 6, boyfriendjeans: 6, bootcutjeans: 6, croppedjeans: 6, widepants: 4, cargo: 4, leatherpants: 10, yogapants: 1, capris: 2, denimshorts: 4, bikeshorts: 1, dressshorts: 3, skort: 1, denimskirt: 5, pencilskirt: 4, maxiskirt: 3,
    minidress: 1, maxidress: 1, slipdress: 2, bodycon: 1, shirtdress: 1, eveningdress: 1, romper: 1, overalls: 5, unitard: 1,
    sweatshirt: 3, ziphoodie: 3, fleece: 5, trackjacket: 3, knitvest: 5, overshirt: 4, flannel: 3, denimshirt: 3, linenshirt: 1, shrug: 5, kimono: 4,
    bra: 3, straplessbra: 3, pushupbra: 3, panties: 1, shapewear: 1, thermals: 1, socks: 1, tights: 1, bikini: 1, swimsuit: 1, coverup: 2, pajamas: 3, robe: 5 };
  // A piece that was worn rests for a week and then comes back by itself. Nothing is asked about washing.
  // back: when the owner said it can be worn again sooner. Coats, shoes and bags are worn day after day, so they do not rest.
  var RESTDAYS = 7;
  function restLeft(i, k) { var t = date(k).getTime(), d; if (!/^(top|bottom|dress|layer)$/.test(i.cat) || !i.lastWorn || i.lastWorn <= (i.back || 0) || t < i.lastWorn) return 0; d = RESTDAYS - Math.round((t - i.lastWorn) / 864e5); return d > 0 ? d : 0; }
  function resting(i, k) { return restLeft(i, k) > 0; }
  function washAfter(type) { var t = Engine.type(type); return WASH[type] || (t && t.cat === 'top' ? 1 : 0); }

  // Changes one piece for one wear, or takes one wear back. 0 in "after" means it never needs washing by count.
  function worn(i, k, back, days) {
    var last = 0;
    if (!back) {
      i.worn = (i.worn || 0) + 1; i.since = (i.since || 0) + 1; i.lastWorn = Math.max(i.lastWorn || 0, date(k).getTime());
    } else {
      i.worn = Math.max(0, (i.worn || 0) - 1); i.since = Math.max(0, (i.since || 0) - 1);
      (days || []).forEach(function (d) { if (d.done && d.items.indexOf(i.id) >= 0) last = Math.max(last, date(d.date).getTime()); });
      i.lastWorn = last;
    }
    return i;
  }

  // Clothes rest after a day out, longest for what sits on the skin. Returns how much each piece should be held back on day k.
  // A day counts with what was worn or planned. If nothing was noted, the look that was on screen that day counts.
  var REST = { top: [7, 24], dress: [7, 24], bottom: [4, 13], layer: [3, 5], shoes: [2, 4], coat: [2, 2] };
  var SEENDAYS = 9, SEEN = { top: 4, dress: 4, bottom: 3, layer: 3, shoes: 3, coat: 1.2, bag: 1.5, extra: 1 };
  function rest(items, days, shown, k) {
    var out = {}, noted = {}, cat = {};
    items.forEach(function (i) { cat[i.id] = i.cat; });
    function hold(ids, d) {
      var gap = Math.abs(Math.round((date(k) - date(d)) / 864e5)); if (!gap) return;
      ids.forEach(function (id) { var r = REST[cat[id]]; if (r && gap <= r[0]) out[id] = Math.min(out[id] || 0, -r[1] * (1 - (gap - 1) / r[0])); });
    }
    days.forEach(function (d) { noted[d.date] = 1; hold(d.items, d.date); });
    Object.keys(shown).forEach(function (d) { if (d < k && !noted[d]) hold(shown[d].i, d); });
    // The whole closet gets its turn: every piece that was on screen in the last days, in any of the looks, steps back a little
    // for each time, so the ones that have not been seen come forward. Looks that New ideas replaced today count as well.
    Object.keys(shown).forEach(function (d) {
      var gap = Math.round((date(k) - date(d)) / 864e5), sets = shown[d].sets || {}, once = {}, w; if (gap < 0 || gap > SEENDAYS || gap && noted[d]) return;
      w = 1 - gap / (SEENDAYS + 1);
      Object.keys(sets).forEach(function (s) { if (!gap && sets[s].n === (shown[d].n || 0)) return; (sets[s].l || []).forEach(function (l) { l.i.forEach(function (id) { once[id] = 1; }); }); });
      if (gap) (shown[d].i || []).forEach(function (id) { once[id] = 1; });
      Object.keys(once).forEach(function (id) { if (SEEN[cat[id]]) out[id] = (out[id] || 0) - SEEN[cat[id]] * w; });
    });
    return out;
  }
  // For day n of a trip: how much each piece is held back or brought along, going by the other days. A top gets one day and only comes
  // back after a break when it has to. Bottoms, layers and shoes come along for a few days, but not two days running.
  function trip(days, n, cat) {
    var out = {}, uses = {}, near = {};
    days.forEach(function (d, i) { if (i !== n) d.items.forEach(function (id) { uses[id] = (uses[id] || 0) + 1; near[id] = Math.min(near[id] || 99, Math.abs(i - n)); }); });
    Object.keys(uses).forEach(function (id) {
      var c = cat[id], u = uses[id], g = near[id];
      out[id] = c === 'top' || c === 'dress' ? -(g <= 4 ? 26 : 12) * u
        : c === 'bottom' ? (g === 1 ? -9 : 0) + (u < 3 ? 1 : -4 * (u - 2))
        : c === 'layer' ? (g === 1 ? -6 : 0) + (u < 3 ? 0.5 : -3 * (u - 2))
        : c === 'shoes' ? (g === 1 ? -1.5 : 0) + (u < 5 ? 1.2 : -2 * (u - 4))
        : c === 'coat' ? 4 : c === 'bag' ? (u < 5 ? 0.8 : -1.5) : -1.5 * u;
    });
    return out;
  }
  // Every day has its own starting point, the same one each time the app opens. n counts the taps on New ideas.
  function seed(k, n) { var x = Math.round(date(k) / 864e5) * 1000 + (n || 0); x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917); return ((x ^ (x >>> 16)) >>> 0) % 2147483646 + 1; }

  // Reads 1,234.50 and 1.234,50 alike: only a last separator followed by one or two digits is a decimal point.
  function price(v) {
    if (typeof v === 'number') return v > 0 ? v : 0;
    var t = String(v || '').replace(/[^\d.,]/g, ''), m = /^(.*)[.,](\d{1,2})$/.exec(t);
    return parseFloat(m ? (m[1].replace(/[.,]/g, '') || '0') + '.' + m[2] : t.replace(/[.,]/g, '')) || 0;
  }

  function count(list, fn) {
    var m = {}; list.forEach(function (x) { var k = fn(x); if (k) m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return { id: k, n: m[k] }; }).sort(function (a, b) { return b.n - a.n; });
  }
  function stats(items, days, today) {
    var priced = items.filter(function (i) { return i.price > 0; }), done = days.filter(function (d) { return d.done; }), brands = {};
    priced.forEach(function (i) { var b = i.brand || 'No brand'; brands[b] = (brands[b] || 0) + i.price; });
    return {
      items: items.length, outfits: done.length, month: done.filter(function (d) { return d.date.slice(0, 7) === today.slice(0, 7); }).length,
      value: priced.reduce(function (s, i) { return s + i.price; }, 0), unpriced: items.length - priced.length,
      perWear: priced.filter(function (i) { return i.worn > 0; }).map(function (i) { return { item: i, cost: i.price / i.worn }; }).sort(function (a, b) { return a.cost - b.cost; }),
      most: items.filter(function (i) { return i.worn > 0; }).sort(function (a, b) { return b.worn - a.worn; }),
      never: items.filter(function (i) { return !i.worn; }).sort(function (a, b) { return (a.added || 0) - (b.added || 0); }),
      cats: count(items, function (i) { return i.cat; }), colors: count(items, function (i) { return i.color; }),
      brands: Object.keys(brands).map(function (b) { return { id: b, n: brands[b] }; }).sort(function (a, b) { return b.n - a.n; })
    };
  }
  return { price: price, key: key, date: date, add: add, isKey: isKey, range: range, month: month, washAfter: washAfter, resting: resting, restLeft: restLeft, worn: worn, rest: rest, trip: trip, seed: seed, stats: stats };
})();
