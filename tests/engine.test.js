/* Run with macOS's built-in JavaScript engine, see README. */
load('site/js/engine.js'); load('site/js/track.js'); load('site/js/weather.js'); load('site/js/products.js'); load('site/js/backup.js'); load('tests/samples.js');
var fails = 0, runs = 0;
function ok(c, m) { runs++; if (!c) { fails++; print('FAIL ' + m); } }
function cx(f, o) { var c = { feels: f, lo: f - 3, hi: f + 3, rain: false, snow: false }; for (var k in o || {}) c[k] = o[k]; return c; }
function cats(o) { var k = Object.keys(Engine.slots(o.items)); return k.length === o.items.length ? k : k.concat(k); } // the place each piece takes; a button-up can be the layer
function types(o) { return o.items.map(function (i) { return i.type; }); }
function any(a, l) { return a.some(function (x) { return l.indexOf(x) >= 0; }); }

Engine.STYLES.forEach(function (s) {
  s.types.forEach(function (t) { ok(Engine.type(t), s.id + ' unknown type ' + t); });
  s.colors.forEach(function (c) { ok(Engine.color(c).id === c, s.id + ' unknown color ' + c); });
  [-10, 0, 5, 12, 18, 24, 33].forEach(function (f) {
    for (var seed = 1; seed <= 15; seed++) {
      var r = Engine.suggest(Samples, cx(f), s.id, { seed: seed * 7919 }), tag = s.id + ' ' + f + 'C seed ' + seed;
      ok(r.outfits.length === 3, tag + ' gives three');
      r.outfits.forEach(function (o) {
        var c = cats(o), t = types(o), u = {};
        ok(any(c, ['dress']) ? !any(c, ['top', 'bottom']) : any(c, ['top']) && any(c, ['bottom']), tag + ' complete: ' + t);
        ok(any(c, ['shoes']), tag + ' has shoes');
        c.forEach(function (x) { ok(!u[x], tag + ' one per category'); u[x] = 1; });
        if (f <= 5) { ok(any(c, ['coat']), tag + ' coat: ' + t); ok(!any(t, ['sandals', 'shorts']), tag + ' no summer: ' + t); }
        if (f >= 24) ok(!any(c, ['coat']) && !any(t, ['jumper', 'scarf', 'ankleboots', 'turtleneck']), tag + ' no winter: ' + t);
      });
      ok(r.outfits[0].items.map(function (i) { return i.id; }).join() !== r.outfits[1].items.map(function (i) { return i.id; }).join(), tag + ' differ');
    }
  });
});
var wet = Engine.suggest(Samples, cx(12, { rain: true }), 'oldmoney', { seed: 5 });
wet.outfits.forEach(function (o) { ok(any(types(o), ['trench']), 'rain picks trench: ' + types(o)); });
Samples.forEach(function (it) {
  Engine.suggest(Samples, cx(14), 'minimal', { seed: 3, mustId: it.id }).outfits.forEach(function (o) {
    ok(o.items.indexOf(it) >= 0, 'keeps chosen piece ' + it.name);
  });
});
var laundry = {}; Samples.forEach(function (i) { if (i.type === 'jeans') laundry[i.id] = 1; });
Engine.suggest(Samples, cx(14), 'cleangirl', { seed: 2, rest: laundry }).outfits.forEach(function (o) { ok(!any(types(o), ['jeans']), 'skips laundry'); });
ok(Engine.suggest([], cx(14), 'minimal').missing.length === 3, 'empty wardrobe explains itself');
ok(Engine.suggest([Samples[0]], cx(14), 'minimal').outfits.length === 0, 'one top is not an outfit');
ok(Engine.colorScore([{ color: 'red' }, { color: 'green' }, { color: 'hotpink' }]).score < Engine.colorScore([{ color: 'red' }, { color: 'black' }]).score, 'clash scores lower');
// thumbs-down, bonus, wash and statistics
var a0 = Engine.suggest(Samples, cx(14), 'minimal', { seed: 4 }).outfits[0], bad = Engine.mixKey(a0.items);
Engine.suggest(Samples, cx(14), 'minimal', { seed: 4, avoid: [bad] }).outfits.forEach(function (o) { ok(Engine.mixKey(o.items) !== bad, 'disliked mix stays away'); });
var it = { id: 'j', cat: 'bottom', type: 'jeans', color: 'denim', after: 2, price: 90, brand: 'X' };
Track.worn(it, '2026-12-20'); ok(!it.wash && it.worn === 1, 'one wear'); Track.worn(it, '2026-12-22'); ok(!it.wash && it.since === 2, 'nothing asks for washing');
ok(Track.resting(it, '2026-12-22') && Track.restLeft(it, '2026-12-25') === 4 && Track.resting(it, '2026-12-28') && !Track.resting(it, '2026-12-29') && !Track.resting(it, '2026-12-21'), 'a worn piece rests for seven days'); it.back = Track.date('2026-12-23').getTime(); ok(!Track.resting(it, '2026-12-24'), 'unless it is made available sooner'); it.back = 0; ok(!Track.resting({ cat: 'coat', lastWorn: it.lastWorn }, '2026-12-23'), 'a coat does not rest');
Track.worn(it, '2026-12-22', true, [{ date: '2026-12-20', items: ['j'], done: true }]); ok(!it.wash && it.worn === 1 && Track.key(new Date(it.lastWorn)) === '2026-12-20', 'undo restores');
var st = Track.stats([it, { id: 'k', cat: 'top', type: 'tee', color: 'white', price: 10 }], [{ date: '2026-12-20', items: ['j'], done: true }, { date: '2026-12-29', items: ['j'], done: false }], '2026-12-22');
ok(st.value === 100 && st.outfits === 1 && st.perWear.length === 1 && st.perWear[0].cost === 90 && st.never.length === 1, 'stats add up');
ok(Track.add('2026-12-31', 1) === '2027-01-01' && Track.add('2028-02-28', 1) === '2028-02-29', 'date steps'); ok(Track.month(2026, 11).length === 35 && Track.month(2026, 11)[2] === '2026-12-01', 'month grid'); ok(!Track.isKey('2026-02-30'), 'bad date');
[['Unisex Crew Neck T-Shirt | UNIQLO US', 'tee'], ['Oversized Wool Blazer', 'blazer'], ['Straight High Jeans', 'jeans'], ['Oxford Dress Shirt', 'shirt'], ['Ribbed Knit Dress', 'knitdress'], ['Cashmere Sweater', 'jumper'], ['Knee High Leather Boots', 'tallboots'], ['Pleated Midi Skirt', 'midiskirt'], ['Trench Coat', 'trench'], ['Gift card', null]].forEach(function (q) { ok(Products.guess(q[0]).type === q[1], q[0] + ' -> ' + Products.guess(q[0]).type); });
ok(Products.tidy('Unisex Crew Neck T-Shirt | UNIQLO US', 'UNIQLO') === 'Unisex Crew Neck T-Shirt', 'title tidy'); ok(Products.link('see https://a.com/x?y=1 ok') === 'https://a.com/x?y=1', 'finds link');
var rt = Backup.parse(Backup.wrap([it], { looks: [], days: [{ id: 'd1', date: '2026-12-20', items: ['j'], done: true }], trips: [{ id: 't1', name: 'Paris', days: [{ date: '2027-01-02', items: ['j'] }], packed: { j: true } }] }));
ok(rt.items[0].price === 90 && rt.items[0].after === 2 && rt.days.length === 1 && rt.trips[0].packed.j, 'backup keeps tracking'); ok(Backup.parse('{"app":"wardrobe","items":[{"id":"a","type":"tee","link":"javascript:x"}]}').items[0].link === '', 'unsafe link dropped');
[['1.234,50', 1234.5], ['1,234.50', 1234.5], ['1,234', 1234], ['$45', 45], ['19,9', 19.9], ['0.99', 0.99], ['', 0], [45.5, 45.5]].forEach(function (q) { ok(Track.price(q[0]) === q[1], 'price ' + q[0] + ' -> ' + Track.price(q[0])); });
// syncing decisions
var location = { hostname: 'x.github.io' }; load('site/js/sync.js');
function pl(l, r, b, c) { var p = Sync.plan(l, r, b, c); return Object.keys(p).filter(function (k) { return p[k].length; }).map(function (k) { return k + ':' + p[k].join(); }).join(' '); }
[[{ a: 1 }, {}, {}, {}, 'up:a', 'new here'], [{}, { a: 's' }, {}, {}, 'down:a', 'new there'], [{ a: 1 }, { a: 's' }, { a: 's' }, {}, '', 'same'], [{ a: 1 }, { a: 's' }, { a: 's' }, { a: 5 }, 'up:a', 'edited here'], [{ a: 1 }, { a: 't' }, { a: 's' }, {}, 'down:a', 'edited there'],
 [{}, { a: 's' }, { a: 's' }, { a: 5 }, 'del:a', 'deleted here'], [{ a: 1 }, {}, { a: 's' }, {}, 'drop:a', 'deleted there'], [{ a: 1 }, { a: 't' }, { a: 's' }, { a: 5 }, 'both:a', 'edited on both'], [{ a: 1 }, {}, { a: 's' }, { a: 5 }, 'up:a', 'edited here, deleted there'], [{}, { a: 't' }, { a: 's' }, { a: 5 }, 'down:a', 'deleted here, edited there'], [{}, {}, { a: 's' }, { a: 5 }, 'clear:a', 'deleted on both'], [{ a: 1 }, { a: 's' }, {}, {}, 'both:a', 'on both before first sync']
].forEach(function (q) { ok(pl(q[0], q[1], q[2], q[3]) === q[4], 'sync ' + q[5] + ' -> ' + pl(q[0], q[1], q[2], q[3])); });
var ms = Sync.mergeSet({ style: 'a', place: { name: 'X' }, nope: ['1'] }, { style: 'b', place: null, nope: ['2'] }, false, true);
ok(ms.style === 'b' && ms.place.name === 'X' && ms.nope.length === 2, 'settings merge keeps a location'); ok(Sync.mergeSet({ style: 'a', place: null, nope: [] }, { style: 'b', place: { name: 'Y' }, nope: ['2'] }, true, false).place.name === 'Y', 'location filled from the other device');
ok(Backup.clean('set', { style: 'x', place: { lat: 'bad' }, nope: [1, 'q'] }).nope.length === 1, 'settings are checked');
ok(Sync.hash('abc') !== Sync.hash('abd') && /^\w+$/.test(Sync.hash('')), 'photo hash');
load('site/js/photo.js');
function tn(p, a) { var d = Uint8ClampedArray.from(p.concat(255)); Photo.tune(d, a); return Array.prototype.slice.call(d, 0, 3); }
ok(tn([10, 120, 200], {}).join() === '10,120,200', 'no change leaves colors alone'); ok(tn([0, 0, 0], { bright: 100 }).join() === '0,0,0' && tn([255, 255, 255], { bright: -100 }).join() === '255,255,255', 'black and white hold'); ok(tn([90, 90, 90], { bright: 40 })[0] > 90 && tn([90, 90, 90], { bright: -40 })[0] < 90, 'brightness');
ok(new Set(tn([200, 60, 60], { sat: -100 })).size === 1, 'saturation off is grey'); ok(tn([200, 200, 200], { contrast: 50 })[0] > 200 && tn([60, 60, 60], { contrast: 50 })[0] < 60, 'contrast'); ok(tn([120, 120, 120], { warm: 50 })[0] > tn([120, 120, 120], { warm: 50 })[2], 'warmth');
var big = []; for (var i = 0; i < 12; i++) Samples.forEach(function (s) { var c = JSON.parse(JSON.stringify(s)); c.id += '-' + i; big.push(c); });
var t0 = Date.now(); Engine.suggest(big, cx(12), 'minimal', { seed: 1 }); print(big.length + ' items: ' + (Date.now() - t0) + ' ms on this Mac');
[[2, {}, 'tailored'], [14, { rain: true }, 'oldmoney'], [27, { sunny: true }, 'cleangirl'], [19, {}, 'minimal']].forEach(function (q) {
  print('\n' + q[2] + ' ' + q[0] + 'C'); Engine.suggest(Samples, cx(q[0], q[1]), q[2], { seed: 11 }).outfits.forEach(function (o) {
    print('  ' + o.items.map(function (i) { return i.name; }).join(' + ') + '\n     ' + o.reasons.text.join(' ')); });
});
[['Seamless Sports Bra', 'sportsbra'], ['High Neck Longline Bralette', 'bralette'], ['Wide Leg Jeans', 'widejeans'], ['Mid Rise Bootcut Jeans', 'bootcutjeans'], ['Low Rise Baggy Jeans', 'baggyjeans'], ['90s Straight Jeans', 'jeans'], ['Mom High Waist Jeans', 'momjeans'], ['Barrel Leg Jeans', 'barreljeans'], ['Jeans, Slim Fit', 'slimjeans'], ['Bell Bottom Jeans', 'flarejeans'], ['Baggy Jean Jacket', 'denimjacket'], ['Flared Leggings', 'yogapants'], ['Pleated Dress Shorts', 'dressshorts'], ['Zip-Up Hoodie', 'ziphoodie'], ['Chelsea Boots', 'chelseaboots'], ['Kitten Heel Pumps', 'kittenheels'], ['Hoop Earrings', 'earrings'], ['Satin Slip Dress', 'slipdress'], ['Cap Sleeve Blouse', 'blouse'], ['Dress Pants', 'trousers'], ['Platform Sneakers', 'sneakers'], ['Cropped Tank Top', 'croptop'], ['Leather Belt', 'belt'], ['Spring Floral Dress', 'dress']].forEach(function (q) { ok(Products.guess(q[0]).type === q[1], q[0] + ' -> ' + Products.guess(q[0]).type); });
ok(Products.guess('Super Low Rise Baggy Jeans').rise === 'low' && Products.guess('High-Waisted Jeans').rise === 'high' && Products.guess('Straight Jeans').rise === '', 'rise from the name');
ok(Backup.clean('item', { id: 'a', type: 'baggyjeans', rise: 'low' }).rise === 'low' && Backup.clean('item', { id: 'a', type: 'tee', rise: 'low' }).rise === '', 'rise is kept for bottoms');
Engine.TYPES.forEach(function (t) { ok(t.cat === 'other' || Engine.STYLES.some(function (s) { return s.types.indexOf(t.id) >= 0; }), t.id + ' belongs to no style'); ok(t.cat === 'other' || Engine.suggestStyles({ type: t.id, color: 'black', dressy: t.dressy }).length, t.id + ' gets no style'); });
[-5, 12, 27].forEach(function (f) { for (var s = 1; s < 20; s++) { var r = Engine.suggest(Samples, cx(f), 'auto', { seed: s }); ok(r.outfits.length > 1 && r.outfits.every(function (o) { return Engine.style(o.style) && o.items.length > 1; }), 'decide for me ' + f + ' ' + s); } });
var odd = Samples.concat([{ id: 'u1', cat: 'other', type: 'bra', color: 'black' }]); Engine.STYLES.forEach(function (s) { Engine.suggest(odd, cx(20), s.id, { seed: 3 }).outfits.forEach(function (o) { ok(!any(cats(o), ['other']), 'underwear stays out of outfits'); }); });
var oldIt = Engine.upgrade({ type: 'tee', color: 'white', styles: ['minimal'] }); ok(oldIt.styles[0] === 'minimal' && oldIt.styles.length > 1 && oldIt.sv === 2 && Engine.upgrade(oldIt).styles.length === oldIt.styles.length, 'older pieces join the new styles once');
ok(pl({}, { 'item:a': 1 }, { 'item:a': 1 }, {}) === 'down:item:a', 'a piece this device skipped is fetched'); ok(pl({}, { 'item:a': 1 }, { 'item:a': 1 }, { 'item:a': 5 }) === 'del:item:a', 'a deleted piece stays deleted');
t0 = Date.now(); Engine.suggest(big, cx(12), 'auto', { seed: 1 }); print(big.length + ' items, decide for me: ' + (Date.now() - t0) + ' ms');
// Colors read from pictures. px draws a piece with folds and noise; spots are [x, y, w, h, color].
function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function px(base, spots, back) {
  var w = 120, h = 120, d = [], r = 7, x, y, c, k; function rnd() { r = r * 16807 % 2147483647; return r / 2147483647; }
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    var on = x > 9 && x < 110 && y > 9 && y < 110; c = rgb(on ? base : back || '#ffffff'); if (on) (spots || []).forEach(function (s) { if (x >= s[0] && x < s[0] + s[2] && y >= s[1] && y < s[1] + s[3]) c = rgb(s[4]); });
    k = on ? 0.86 + 0.14 * Math.sin(x / 9 + y / 23) + (rnd() - 0.5) * 0.06 : 1; d.push(c[0] * k, c[1] * k, c[2] * k, on || back ? 255 : 0);
  }
  return Engine.readColors(d.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))); }), w, h, !back);
}
[['#8a8d90', 'midgrey'], ['#838b94', 'midgrey'], ['#2e6b45', 'green'], ['#9caf88', 'sage'], ['#5b5b3a', 'olive'], ['#22304f', 'navy'], ['#2a5bd7', 'blue'], ['#a9c7e8', 'lightblue'], ['#17181a', 'black'], ['#f7f7f7', 'white'], ['#0f6e76', 'teal'], ['#b22222', 'red'], ['#64432e', 'brown']].forEach(function (q) { var c = px(q[0]); ok(c.color === q[1] && !c.accent, 'one color ' + q + ' got ' + c.color + ' and ' + c.accent); });
[['white shoe, red laces', '#f4f4f2', [[50, 30, 20, 3, '#c8202a'], [50, 40, 20, 3, '#c8202a'], [50, 50, 20, 3, '#c8202a']], 'white', 'red'], ['black tee, red logo', '#1b1b1d', [[52, 35, 14, 12, '#c8202a']], 'black', 'red'], ['navy with yellow', '#212d4a', [[40, 40, 20, 8, '#f0c93a']], 'navy', 'yellow'],
  ['black and white', '#1b1b1d', [[10, 60, 100, 30, '#f4f4f2']], 'black', 'white'], ['grey with a tiny red speck', '#8a8d90', [[50, 50, 3, 3, '#c8202a']], 'midgrey', ''], ['green with dark folds', '#2e6b45', [[30, 10, 12, 100, '#173a25']], 'green', '']].forEach(function (q) { var c = px(q[1], q[2]); ok(c.color === q[3] && c.accent === q[4], q[0] + ' got ' + c.color + ' and ' + c.accent); });
ok(px('#2e6b45', [], '#d9c9a8').color === 'green', 'backdrop is not the color');
var redTee = { id: 'rt', cat: 'top', type: 'tee', color: 'white', accent: 'red', warmth: 1, dressy: 1, styles: [] }, laces = { id: 'rl', cat: 'shoes', type: 'sneakers', color: 'white', accent: 'red', warmth: 2, dressy: 1, styles: [] };
ok(Engine.echoes([redTee, laces]).length === 1 && Engine.echoes([redTee, { type: 'jeans', color: 'red' }]).length === 1 && !Engine.echoes([redTee, { type: 'jeans', color: 'denim' }]).length, 'accents find each other');
ok(Engine.colorScore([redTee, laces]).score > Engine.colorScore([redTee, { id: 'x', type: 'sneakers', color: 'white' }]).score, 'a matching accent scores higher');
var echoed = 0; for (var es = 1; es < 21; es++) Engine.suggest(Samples.concat([redTee, laces]), cx(22), 'casual', { seed: es, mustId: 'rt' }).outfits.slice(0, 1).forEach(function (o) { if (o.items.indexOf(laces) >= 0 && /picks up the red/.test(o.reasons.text.join(' '))) echoed++; }); ok(echoed > 9, 'outfits pick the matching shoes ' + echoed);
ok(Backup.clean('item', { id: 'a', type: 'tee', color: 'teal', hex: '#112233', accent: 'red', ahex: 'x"', mine: 'm' }).hex === '#112233' && Backup.clean('item', { id: 'a', type: 'tee', accent: 'zz', ahex: 'x"', mine: 'q' }).accent === '', 'colors survive a backup, junk does not');
ok(pl({ 'item:a': 1 }, { 'item:a': 'x' }, { 'item:a': 'old' }, {}) === 'down:item:a', 'a new version fetches pieces again'); ok(pl({ 'item:a': 1 }, {}, { 'item:a': 'old' }, {}) === 'drop:item:a', 'and still drops deleted ones');
var bagG = { id: 'bg', cat: 'bag', type: 'structuredbag', color: 'black', accent: 'gold' }, hoopG = { id: 'hg', type: 'earrings', color: 'gold' }, hoopS = { id: 'hs', type: 'earrings', color: 'silver' };
ok(Engine.echoes([bagG, hoopG]).length === 1 && !Engine.echoes([bagG, hoopS]).length && Engine.colorScore([bagG, hoopG]).score > Engine.colorScore([bagG, hoopS]).score + 1, 'gold goes with gold, not with silver');
ok(Engine.clash('black', 'blue') === 0 && Engine.clash('black', 'lightblue') === 0 && Engine.clash('black', 'navy', { navy: 0.42 }) === 1 && Engine.clash('denim', 'black', { denim: 0.3 }) === 1 && Engine.clash('green', 'blue') === 2 && Engine.clash('navy', 'black') === 2 && Engine.clash('white', 'green') === 0 && Engine.clash('black', 'denim') === 0 && Engine.clash('pink', 'red') === 0, 'color pairs');
function pc(id, type, color) { var t = Engine.type(type); return { id: id, cat: t.cat, type: type, color: color, pattern: 'solid', warmth: t.warmth, dressy: t.dressy, rain: t.rain, styles: [] }; }
var few = [pc('1', 'tee', 'blue'), pc('2', 'tee', 'white'), pc('3', 'tee', 'black'), pc('4', 'trousers', 'black'), pc('5', 'jeans', 'denim'), pc('6', 'trousers', 'beige'), pc('7', 'overshirt', 'green'), pc('8', 'blazer', 'beige'), pc('9', 'cardigan', 'lightgrey'), pc('10', 'sneakers', 'white'), pc('11', 'loafers', 'brown')];
Engine.STYLES.concat([Engine.AUTO]).forEach(function (s) { for (var q = 1; q < 12; q++) { var r = Engine.suggest(few, cx(15), s.id, { seed: q * 31 }); ok(r.outfits.length, s.id + ' still finds an outfit'); r.outfits.forEach(function (o) { ok(!Engine.colorScore(o.items).bad, s.id + ' clashing colors: ' + o.items.map(function (i) { return i.color; })); }); } });
var only = Engine.suggest([pc('1', 'tee', 'brown'), pc('4', 'trousers', 'black')], cx(20), 'auto', {}); ok(only.outfits.length === 1 && /not a great match/.test(only.outfits[0].reasons.text.join(' ')), 'says so when there is nothing better');
Object.keys(Engine.MISFIT).forEach(function (k) { ok(Engine.type(k), k + ' is a shoe'); Engine.MISFIT[k].forEach(function (t) { ok(Engine.type(t), 'misfit names an unknown type ' + t); }); });
Engine.TYPES.forEach(function (t) { if (/jeans$/.test(t.id)) ok(Engine.misfit({ type: 'tallboots' }, { type: t.id }), 'no knee-high boots with ' + t.id); }); ok(!Engine.misfit({ type: 'tallboots' }, { type: 'miniskirt' }), 'knee-high boots with a skirt');
var boots = [pc('b1', 'tallboots', 'black'), pc('b2', 'sneakers', 'white'), pc('b3', 'jumper', 'cream'), pc('b4', 'jeans', 'denim'), pc('b5', 'baggyjeans', 'denim'), pc('b6', 'miniskirt', 'black'), pc('b7', 'turtleneck', 'white'), pc('b8', 'woolcoat', 'beige'), pc('b9', 'knitdress', 'beige')];
function legs(o) { return o.items.filter(function (i) { return /bottom|dress/.test(i.cat); })[0]; } function feet(o) { return o.items.filter(function (i) { return i.cat === 'shoes'; })[0]; }
Engine.STYLES.concat([Engine.AUTO]).forEach(function (s) { [2, 9, 16].forEach(function (f) { for (var q = 1; q < 8; q++) { ['', 'b1'].forEach(function (m) { Engine.suggest(boots, cx(f), s.id, { seed: q * 31, mustId: m || null }).outfits.forEach(function (o) { ok(feet(o) && !Engine.misfit(feet(o), legs(o)), s.id + ' ' + f + ' boots with ' + legs(o).type); }); }); } }); });
var bare = Engine.suggest([boots[0], boots[6], boots[3]], cx(9), 'casual', {}); ok(bare.outfits.length === 1 && !feet(bare.outfits[0]) && /shoes are left out/.test(bare.outfits[0].reasons.text.join(' ')), 'only knee-high boots and jeans: no shoes shown');
ok(Engine.family('#101925', 'woolcoat') === 'navy' && Engine.family('#1b1b1d', 'woolcoat') === 'black' && Engine.family('#483f36', 'bomber') === 'brown' && Engine.family('#48546c', 'croptop') === 'navy' && Engine.family('#4b6072', 'jeans') === 'denim', 'near-black colors');
ok(Engine.upgrade({ type: 'woolcoat', color: 'black', hex: '#101925', sv: 2, mine: '' }).color === 'navy' && Engine.upgrade({ type: 'woolcoat', color: 'black', hex: '#101925', sv: 2, mine: 'm' }).color === 'black', 'better reading, but never over the owner');
function sc(o) { for (var k in o) o[k] = pc(k, o[k][0], o[k][1]); return Engine.shapeScore(o, cx(14)); }
ok(sc({ bottom: ['baggyjeans', 'denim'], top: ['tank', 'white'] }) > sc({ bottom: ['baggyjeans', 'denim'], top: ['tunic', 'white'] }) + 1, 'loose jeans want a closer top');
ok(sc({ bottom: ['trousers', 'black'], top: ['shirt', 'white'], shoes: ['loafers', 'black'] }) > sc({ bottom: ['trousers', 'black'], top: ['shirt', 'white'], shoes: ['hightops', 'black'] }) + 2, 'dress pants want smarter shoes');
ok(sc({ bottom: ['jeans', 'denim'], top: ['tank', 'white'], layer: ['blazer', 'grey'], coat: ['puffer', 'black'] }) < -5, 'no blazer under a short jacket');
var tagged = [pc('n1', 'bodysuit', 'black'), pc('n2', 'cami', 'white'), pc('n3', 'trousers', 'black'), pc('n4', 'heeledsandals', 'black'), pc('n5', 'ankleboots', 'black'), pc('n6', 'blazer', 'midgrey'), pc('n7', 'woolcoat', 'midgrey')], daily = [pc('d1', 'tee', 'white'), pc('d2', 'baggyjeans', 'denim'), pc('d3', 'hightops', 'white'), pc('d4', 'overshirt', 'green'), pc('d5', 'jumper', 'cream'), pc('d6', 'puffer', 'black'), pc('d7', 'cargo', 'olive')];
tagged.forEach(function (i) { i.styles = ['nightout']; }); daily.forEach(function (i) { i.styles = ['casual', 'streetwear']; });
[4, 12, 20].forEach(function (f) { for (var q = 1; q < 15; q++) { var o = Engine.suggest(tagged.concat(daily), cx(f), 'nightout', { seed: q * 31 }).outfits[0]; ok(o.items.every(function (i) { return i.styles[0] === 'nightout'; }), 'night out ' + f + ' uses ' + types(o)); } });
var week = [], seen = {}, tops = {}; ['tee', 'shirt', 'blouse', 'tank', 'polo', 'longsleeve', 'fineknit', 'tee'].forEach(function (x, n) { week.push(pc('t' + n, x, ['white', 'black', 'cream', 'grey'][n % 4])); });
['jeans', 'trousers', 'chinos', 'widepants', 'jeans'].forEach(function (x, n) { week.push(pc('p' + n, x, ['denim', 'black', 'beige', 'grey', 'white'][n])); }); week.push(pc('s1', 'sneakers', 'white'), pc('s2', 'loafers', 'black'), pc('s3', 'ankleboots', 'black'));
week.forEach(function (i) { i.styles = ['casual']; });
for (var dn = 0, dk = '2026-12-22', o7; dn < 14; dn++, dk = Track.add(dk, 1)) {
  o7 = Engine.suggest(week, cx(17), 'casual', { seed: Track.seed(dk, 0), bonus: Track.rest(week, [], seen, dk) }).outfits[0]; seen[dk] = { i: o7.items.map(function (i) { return i.id; }), n: 0 };
  var tp = o7.items.filter(function (i) { return i.cat === 'top'; })[0].id; ok(tops[tp] == null || dn - tops[tp] >= 5, 'top ' + tp + ' is back after ' + (dn - tops[tp]) + ' days'); tops[tp] = dn;
}
ok(Track.seed('2026-12-22', 0) === Track.seed('2026-12-22', 0) && Track.seed('2026-12-22', 0) !== Track.seed('2026-12-23', 0) && Track.seed('2026-12-22', 0) !== Track.seed('2026-12-22', 1), 'each day has its own look');
var rs = Track.rest([{ id: 'a', cat: 'top' }, { id: 'b', cat: 'top' }], [{ date: '2026-12-20', items: ['a'], done: true }], { '2026-12-20': { i: ['b'], n: 0 }, '2026-12-23': { i: ['b'], n: 0 } }, '2026-12-22'); ok(rs.a < -10 && !rs.b, 'what was worn counts instead of what was shown');
var bu = [pc('f1', 'flannel', 'red'), pc('f2', 'shirt', 'white'), pc('u1', 'tee', 'white'), pc('u2', 'tank', 'black'), pc('u3', 'blouse', 'cream'), pc('j1', 'jeans', 'denim'), pc('j2', 'trousers', 'black'), pc('k1', 'sneakers', 'white'), pc('k2', 'loafers', 'black')], how = { top: 0, layer: 0 };
bu.forEach(function (i) { i.styles = ['casual']; });
[8, 13, 18].forEach(function (f) { for (var q = 1; q < 12; q++) { Engine.suggest(bu, cx(f), 'casual', { seed: q * 31, mustId: 'f1' }).outfits.forEach(function (o) {
  var at = Engine.slots(o.items), ids = o.items.map(function (i) { return i.id; }); ok(ids.indexOf('f1') >= 0, 'flannel stays in'); ok(ids.filter(function (x, n) { return ids.indexOf(x) !== n; }).length === 0, 'nothing twice');
  if (at.top && at.top.id === 'f1') how.top++; else { how.layer++; ok(at.layer.id === 'f1' && /tee|tank/.test(at.top.type), 'flannel open over ' + at.top.type); }
}); } });
ok(how.top > 5 && how.layer > 5, 'flannel both ways ' + JSON.stringify(how));
ok(Engine.slots([bu[0]]).top === bu[0] && Engine.slots([bu[0], bu[2]]).layer === bu[0] && Engine.slots([bu[2], bu[0]]).layer === bu[0] && Engine.slots([pc('z', 'blazer', 'grey'), bu[1]]).top === bu[1], 'places in a look');
ok(Products.guess('Plaid flannel shirt').type === 'flannel' && Products.guess('Denim shirt').type === 'denimshirt' && Products.guess('Linen shirt').type === 'linenshirt' && Products.guess('Oxford button-down').type === 'shirt' && Products.guess('Shirt dress').type === 'shirtdress', 'names of button-ups');
// Weather: the sky now, what is coming, and when.
function wx(now, codes, o) { // codes: hour -> code for 24 hours
  o = o || {}; var h = { time: [], temperature_2m: [], apparent_temperature: [], precipitation_probability: [], precipitation: [], weather_code: [], wind_speed_10m: [], is_day: [] }, i, d;
  for (i = 0; i < 48; i++) { d = i % 24; h.time.push((i < 24 ? '2026-06-01' : '2026-06-02') + 'T' + (d < 10 ? '0' : '') + d + ':00'); h.temperature_2m.push(15); h.apparent_temperature.push(14); h.weather_code.push(codes(d)); h.precipitation.push(codes((i + 23) % 24) > 50 ? 1 : 0); h.precipitation_probability.push(codes((i + 23) % 24) > 50 ? 80 : 5); h.wind_speed_10m.push(o.wind || 5); h.is_day.push(d >= 7 && d < 20 ? 1 : 0); }
  return { at: Date.now(), current: { time: '2026-06-01T' + (now < 10 ? '0' : '') + now + ':15', weather_code: codes(now), is_day: h.is_day[now], temperature_2m: 15, apparent_temperature: 14 }, hourly: h };
}
function hour(h) { return h + 'h'; }
function said(d, day) { return Weather.say(Weather.day(d, day || '2026-06-01'), hour); }
[[9, function () { return 0; }, 'Sunny'], [9, function () { return 3; }, 'Cloudy'], [9, function () { return 45; }, 'Foggy'], [9, function () { return 61; }, 'Rain all day'], [9, function () { return 73; }, 'Snow all day'],
  [9, function (h) { return h >= 15 ? 61 : 3; }, 'Cloudy now, rain from 15h'], [9, function (h) { return h < 12 ? 61 : 3; }, 'Rain until 12h'], [9, function (h) { return h >= 14 && h < 17 ? 95 : 1; }, 'Sunny now, storms from 14h to 17h'],
  [9, function (h) { return h === 14 ? 80 : 2; }, 'Partly cloudy now, rain around 14h'], [9, function (h) { return h % 4 === 1 ? 61 : 3; }, 'Rain on and off'], [9, function (h) { return h < 10 ? 0 : 3; }, 'Sunny now, cloudy later'], [21, function () { return 0; }, 'Clear'], [6, function () { return 0; }, 'Clear now, sunny later']
].forEach(function (q) { var s = said(wx(q[0], q[1])); ok(s === q[2] || q[2] === 'Rain on and off' && /rain on and off/i.test(s), 'weather says "' + s + '" instead of "' + q[2] + '"'); });
ok(said(wx(9, function (h) { return h >= 15 ? 61 : 3; }), '2026-06-02') === 'Rain from 15h', 'tomorrow has no now');
var w1 = Weather.day(wx(9, function () { return 0; }, { wind: 45 }), '2026-06-01'), w2 = Weather.day(wx(21, function () { return 0; }), '2026-06-01'), w3 = wx(9, function () { return 0; });
var w4 = wx(18, function () { return 0; }); w4.hourly.temperature_2m[13] = 22.4; w4.hourly.temperature_2m[37] = 30; ok(Weather.day(w4, '2026-06-01').high === 22.4 && Weather.day(w4, '2026-06-02').high === 30, 'high of the whole day, also in the evening');
ok(w1.sunny && w1.windy && !w1.rain && !w1.wet, 'sunny and windy'); ok(!w2.sunny && w2.night, 'no sunglasses at night');
delete w3.hourly.is_day; delete w3.current.is_day; ok(Weather.day(w3, '2026-06-01').words === 'Sunny', 'a forecast saved by the older version still reads');
[['rain', {}], ['snow', {}], ['sun', {}], ['cloud', {}]].forEach(function (q) { ok(Backup.clean('set', { manual: { t: 5, rain: q[0] === 'rain', sky: q[0] } }).manual.sky === q[0], 'sky set by hand syncs'); });
ok(Backup.clean('set', { manual: { t: 5, rain: true } }).manual.sky === 'rain', 'older hand-set rain is kept');
// A tank or cami underneath.
var tk = pc('tk', 'tank', 'white'), te = pc('te', 'tee', 'black'), fl = pc('fl', 'flannel', 'red'), cd = pc('cd', 'cardigan', 'cream'), sr = pc('sr', 'shirt', 'white'), cm = pc('cm', 'cami', 'black'), sl;
sl = Engine.slots([te, tk]); ok(sl.top === te && sl.under === tk, 'tank under a tee'); sl = Engine.slots([tk, fl]); ok(sl.top === tk && sl.layer === fl && !sl.under, 'flannel still open over a tank');
sl = Engine.slots([cd, sr, tk]); ok(sl.layer === cd && sl.top === sr && sl.under === tk, 'tank under a buttoned shirt and a cardigan'); sl = Engine.slots([fl, te, tk]); ok(sl.layer === fl && sl.top === te && sl.under === tk, 'three on top');
sl = Engine.slots([cm, tk]); ok(sl.top === cm && sl.under === tk, 'tank under a cami'); ok(!Engine.slots([te, pc('t2', 'longsleeve', 'grey')]).under, 'two ordinary tops: nothing underneath');
var sheer = [pc('sh1', 'sheertop', 'black'), tk, cm, pc('tr', 'trousers', 'black'), pc('je', 'jeans', 'denim'), pc('an', 'ankleboots', 'black'), pc('bg', 'structuredbag', 'black')], seen1 = 0;
[5, 15, 25].forEach(function (f) { Engine.suggest(sheer, cx(f), 'nightout', { seed: 4, mustId: 'sh1' }).outfits.forEach(function (o) { var a = Engine.slots(o.items); seen1++; ok(a.top.id === 'sh1' && a.under && a.under.id === 'cm', 'something under the sheer top: ' + types(o)); ok(/goes underneath/.test(o.reasons.text.join(' ')), 'and says so'); }); }); ok(seen1 > 2, 'sheer looks made');
Engine.suggest(Samples, cx(24), 'casual', { seed: 2 }).outfits.forEach(function (o) { ok(!Engine.slots(o.items).under, 'nothing extra underneath in the heat'); });
var ex = Engine.explain([te, pc('je', 'jeans', 'denim'), tk], cx(15), 'casual'); ok(ex.text.length > 1 && /underneath/.test(ex.text.join(' ')) && Engine.explain([te], cx(15), 'casual').text.length === 0, 'words for a look that already exists');
// A top that is there to be seen is not hidden under a knit, and a night out takes no fleece or off-occasion sweater.
var ngt = [pc('g1', 'sheertop', 'grey'), pc('g2', 'bodysuit', 'black'), pc('g3', 'trousers', 'black'), pc('g4', 'ankleboots', 'black'), pc('g5', 'woolcoat', 'midgrey'), pc('g6', 'structuredbag', 'black'), pc('g7', 'jumper', 'purple'), pc('g8', 'fleece', 'black'), pc('g9', 'cardigan', 'cream'), pc('g10', 'cami', 'black')];
ngt.forEach(function (i, n) { i.styles = n < 6 || n === 9 ? ['nightout'] : ['casual', 'scandi']; });
[-2, 4, 10].forEach(function (f) { for (var q = 1; q < 8; q++) Engine.suggest(ngt, cx(f), 'nightout', { seed: q * 7 }).outfits.forEach(function (o) { ok(!Engine.slots(o.items).layer, 'night out at ' + f + ' with ' + types(o)); }); });
ngt.forEach(function (i) { i.styles = ['casual']; }); [-2, 4].forEach(function (f) { for (var q = 1; q < 8; q++) Engine.suggest(ngt, cx(f), 'casual', { seed: q * 7 }).outfits.forEach(function (o) { var s = Engine.slots(o.items); ok(!(s.top.type === 'sheertop' && s.layer), 'sheer top covered by ' + (s.layer || {}).type); }); });
ok(Engine.clash('purple', 'grey') === 0 && Engine.clash('purple', 'midgrey') === 0 && Engine.clash('purple', 'black') === 1 && Engine.clash('purple', 'white') === 0, 'purple goes with grey, less with black');
ok(Engine.clash('brown', 'burgundy') === 0 && Engine.clash('black', 'camel') === 0 && Engine.clash('lightblue', 'red') === 0, 'pairs from the color charts');
ok(Engine.colorScore([{ color: 'brown' }, { color: 'blue' }]).score > Engine.colorScore([{ color: 'lightgrey' }, { color: 'blue' }]).score, 'brown with blue gets a plus');
// A button-up cardigan does not go over a button-up shirt.
var btn = [pc('u1', 'shirt', 'white'), pc('u2', 'flannel', 'cream'), pc('u3', 'tee', 'white'), pc('u4', 'cardigan', 'cream'), pc('u5', 'jeans', 'denim'), pc('u6', 'sneakers', 'white'), pc('u7', 'woolcoat', 'black'), pc('u8', 'tote', 'black')];
btn.forEach(function (i) { i.styles = ['casual']; }); var cardi = 0;
[2, 8, 14].forEach(function (f) { for (var q = 1; q < 10; q++) Engine.suggest(btn, cx(f), 'casual', { seed: q * 5 }).outfits.forEach(function (o) { var s = Engine.slots(o.items); if (s.layer && s.layer.type === 'cardigan') { cardi++; ok(s.top.type === 'tee', 'cardigan over ' + s.top.type); } }); });
ok(cardi > 0, 'the cardigan is still worn, over the tee');
// Researched pairings: shoes per cut, lengths, textures, tonal looks.
function shp(parts) { var o = {}; parts.forEach(function (p) { o[p.cat === 'layer' ? 'layer' : p.cat] = p; }); return Engine.shapeScore(o, cx(12)); }
ok(shp([pc('r1', 'tee', 'white'), pc('r2', 'widejeans', 'denim'), pc('r3', 'ankleboots', 'black')]) > shp([pc('r1', 'tee', 'white'), pc('r2', 'widejeans', 'denim'), pc('r3', 'combatboots', 'black')]) + 1, 'a wide leg takes a sleek boot, not a heavy one');
ok(shp([pc('r1', 'tee', 'white'), pc('r2', 'maxiskirt', 'black'), pc('r3', 'sneakers', 'white'), pc('r4', 'leatherjacket', 'black')]) > shp([pc('r1', 'tee', 'white'), pc('r2', 'maxiskirt', 'black'), pc('r3', 'sneakers', 'white'), pc('r4', 'parka', 'black')]), 'a short jacket over a long skirt');
ok(shp([pc('r1', 'tee', 'white'), pc('r2', 'leatherpants', 'black'), pc('r3', 'ankleboots', 'black'), pc('r4', 'leatherjacket', 'black')]) < shp([pc('r1', 'tee', 'white'), pc('r2', 'trousers', 'black'), pc('r3', 'ankleboots', 'black'), pc('r4', 'leatherjacket', 'black')]) - 2, 'no leather on leather');
ok(Engine.colorScore([{ color: 'cream' }, { color: 'beige' }, { color: 'brown' }]).score > Engine.colorScore([{ color: 'cream' }, { color: 'beige' }, { color: 'midgrey' }]).score, 'tonal neutrals score higher');
// Sheer is what the owner says it is. A semi sheer top gets a light piece under it, not a dark one.
var shr = [pc('h1', 'blouse', 'white'), pc('h2', 'cami', 'black'), pc('h3', 'cami', 'cream'), pc('h4', 'jeans', 'denim'), pc('h5', 'sneakers', 'white'), pc('h6', 'tote', 'black')];
shr.forEach(function (i) { i.styles = ['casual']; });
ok(Engine.sheer(shr[0]) === '' && Engine.sheer(pc('x', 'sheertop', 'black')) === 'full' && Engine.sheer({ type: 'sheertop', sheer: 'no' }) === '', 'nothing is sheer unless said so');
Engine.suggest(shr, cx(22), 'casual', { seed: 3, mustId: 'h1' }).outfits.forEach(function (o) { ok(!Engine.slots(o.items).under, 'a plain blouse gets nothing under it'); });
shr[0].sheer = 'semi'; var und = 0; for (var q2 = 1; q2 < 6; q2++) Engine.suggest(shr, cx(22), 'casual', { seed: q2, mustId: 'h1' }).outfits.forEach(function (o) { var s = Engine.slots(o.items); if (s.top.id === 'h1') { und++; ok(s.under && s.under.id === 'h3', 'semi sheer white blouse over ' + (s.under ? s.under.color : 'nothing')); } }); ok(und > 0, 'the semi sheer blouse is suggested');
ok(Engine.type('longtee').name === 'Long sleeve T-shirt' && Engine.type('sleeveless').cat === 'top' && !Engine.base({ type: 'sleeveless' }), 'long sleeve T-shirt and sleeveless top are top types');
ok(Engine.suggest([pc('n1', 'longtee', 'white'), pc('n2', 'sleeveless', 'black'), pc('n3', 'jeans', 'denim'), pc('n4', 'sneakers', 'white')], cx(18), 'casual', { seed: 2 }).outfits.length > 0, 'the new top types make outfits');
// A piece can carry more than one accent, and any of them can be picked up by another piece.
var sn = { id: 's1', type: 'sneakers', color: 'white', accent: 'red', more: ['gold', 'red', 'white'] }, bg = { id: 's2', type: 'tote', color: 'black', accent: 'gold' };
ok(Engine.accs(sn).join() === 'red,gold' && Engine.echoes([sn, bg]).length === 1 && Engine.echoes([sn, bg])[0].id === 'gold' && Engine.echoes([sn, { id: 's3', type: 'tee', color: 'red' }])[0].id === 'red', 'a second accent is matched too');
ok(Engine.colorScore([sn, bg]).score > Engine.colorScore([{ id: 's1', type: 'sneakers', color: 'white', accent: 'red' }, bg]).score + 1, 'and it scores');
// What the owner turned down or saved moves the pairs.
var pr = {}, first = Engine.suggest(Samples, cx(15), 'minimal', { seed: 9 }).outfits[0], a1 = Engine.slots(first.items); pr[[a1.top.id, a1.bottom.id].sort().join('|')] = -6;
Engine.suggest(Samples, cx(15), 'minimal', { seed: 9, pairs: pr }).outfits.forEach(function (o) { var s = Engine.slots(o.items); ok(!(s.top && s.bottom && s.top.id === a1.top.id && s.bottom.id === a1.bottom.id), 'a turned-down pair stays away'); });
// Two weeks away: a new top every day, no outfit twice, no bottom two days running.
var trp = [], tdays = [], tcat = {}; 'tee shirt blouse tank polo longsleeve fineknit tee turtleneck tee longsleeve shirt blouse tee tank fineknit'.split(' ').forEach(function (x, n) { trp.push(pc('tt' + n, x, ['white', 'black', 'cream', 'grey', 'lightgrey'][n % 5])); });
['jeans', 'trousers', 'chinos', 'widepants', 'jeans'].forEach(function (x, n) { trp.push(pc('tp' + n, x, ['denim', 'black', 'beige', 'grey', 'white'][n])); }); trp.push(pc('ts1', 'sneakers', 'white'), pc('ts2', 'loafers', 'black'), pc('ts3', 'ankleboots', 'black'), pc('tc', 'trench', 'beige'), pc('tb', 'tote', 'black'), pc('tl', 'cardigan', 'grey'));
trp.forEach(function (i) { tcat[i.id] = i.cat; }); for (var dn2 = 0; dn2 < 14; dn2++) tdays.push({ items: [] });
tdays.forEach(function (d, n) { var o = Engine.suggest(trp, cx(15), 'casual', { seed: 1000 + n * 37, bonus: Track.trip(tdays, n, tcat), ignoreWash: true, count: 1, avoid: tdays.filter(function (x) { return x.items.length; }).map(function (x) { return Engine.mixKey(x.items.map(function (id) { return trp.filter(function (i) { return i.id === id; })[0]; })); }) }).outfits[0]; d.items = o.items.map(function (i) { return i.id; }); });
var ttops = {}, tmix = {}; tdays.forEach(function (d, n) {
  var tp = d.items.filter(function (id) { return tcat[id] === 'top'; }), bt = d.items.filter(function (id) { return tcat[id] === 'bottom'; })[0], k = d.items.filter(function (id) { return /top|bottom|layer/.test(tcat[id]); }).sort().join();
  tp.forEach(function (id) { ok(ttops[id] == null, 'trip top ' + id + ' again on day ' + n + ' after day ' + ttops[id]); ttops[id] = n; }); ok(!tmix[k], 'trip outfit twice on day ' + n); tmix[k] = 1;
  if (n) ok(tdays[n - 1].items.indexOf(bt) < 0, 'same bottom two days running on day ' + n);
});
// Every outfit has a bag, and one that belongs to the occasion when there is one that goes.
var bags = Samples.map(function (i) { var c = {}, k; for (k in i) c[k] = i[k]; c.styles = c.cat === 'bag' ? ['casual'] : ['casual', 'nightout', 'sporty']; return c; });
bags.push(pc('bg1', 'clutch', 'black')); bags[bags.length - 1].styles = ['nightout'];
['auto', 'casual', 'nightout', 'sporty', 'minimal'].forEach(function (st) { if (st !== 'auto' && !Engine.style(st)) return; [-3, 12, 27].forEach(function (f) { for (var q = 1; q < 9; q++) Engine.suggest(bags, cx(f, { rain: q % 3 === 0 }), st, { seed: q * 17 }).outfits.forEach(function (o) {
  var b = o.items.filter(function (i) { return i.cat === 'bag'; }); ok(b.length === 1, st + ' at ' + f + ' has ' + b.length + ' bags'); if (st === 'nightout') ok(b[0].id === 'bg1' || o.items.some(function (i) { return i.color === 'navy'; }), 'night out with ' + b[0].type + ': ' + o.items.map(function (i) { return i.color + ' ' + i.type; }).join(', ')); }); }); });
// The whole closet takes turns: looks that were only on screen count, shoes change from day to day and within a day.
var rt = Track.rest([{ id: 'a', cat: 'shoes' }, { id: 'b', cat: 'top' }, { id: 'c', cat: 'top' }], [], { '2026-12-20': { i: ['c'], n: 0, sets: { x: { n: 0, l: [{ i: ['c'] }, { i: ['a', 'b'] }] } } }, '2026-12-22': { i: [], n: 1, sets: { x: { n: 0, l: [{ i: ['b'] }] }, y: { n: 1, l: [{ i: ['a'] }] } } } }, '2026-12-22');
ok(rt.a < 0 && rt.a > -4 && rt.b < rt.a && rt.c < -10, 'pieces that were on screen step back, worn or first ones more');
var turn = [], shoeN = {}, seenT = {}, sameDay = 0, looksT = 0;
['tee', 'shirt', 'blouse', 'longsleeve', 'fineknit', 'tee', 'polo', 'turtleneck', 'longtee', 'tee'].forEach(function (x, n) { turn.push(pc('tt' + n, x, ['white', 'black', 'cream', 'grey', 'beige'][n % 5])); });
['jeans', 'trousers', 'chinos', 'widepants', 'jeans', 'baggyjeans'].forEach(function (x, n) { turn.push(pc('tb' + n, x, ['denim', 'black', 'beige', 'grey', 'white', 'denim'][n])); });
['sneakers', 'loafers', 'ankleboots', 'sneakers', 'hightops', 'chelseaboots', 'maryjanes', 'sneakers'].forEach(function (x, n) { turn.push(pc('ts' + n, x, ['white', 'black', 'black', 'cream', 'white', 'brown', 'black', 'beige'][n])); });
turn.push(pc('ts8', 'sandals', 'black'));
turn.forEach(function (i) { i.styles = ['casual']; });
['auto', 'casual'].forEach(function (st) { shoeN = {}; seenT = {}; looksT = 0;
  for (var tn = 0, tk = '2026-12-01', rr; tn < 14; tn++, tk = Track.add(tk, 1)) {
    rr = Engine.suggest(turn, cx(9), st, { seed: Track.seed(tk, 0), bonus: Track.rest(turn, [], seenT, tk) }).outfits;
    seenT[tk] = { i: rr[0].items.map(function (i) { return i.id; }), n: 0, sets: { x: { n: 0, l: rr.map(function (o) { return { i: o.items.map(function (i) { return i.id; }) }; }) } } };
    var dayS = {}; rr.forEach(function (o) { looksT++; o.items.forEach(function (i) { if (i.cat === 'shoes') { shoeN[i.id] = (shoeN[i.id] || 0) + 1; if (dayS[i.id]) sameDay++; dayS[i.id] = 1; } }); });
  }
  ok(Object.keys(shoeN).length >= 7, st + ': ' + Object.keys(shoeN).length + ' of 8 pairs of shoes had a turn in two weeks');
  ok(Math.max.apply(null, Object.keys(shoeN).map(function (k) { return shoeN[k]; })) <= looksT / 4, st + ': no pair of shoes is in more than a quarter of the looks');
  ok(!shoeN.ts8, st + ': sandals stay home at 9 degrees, turn or not');
});
ok(sameDay <= 4, 'the looks of one day nearly always get their own shoes, ' + sameDay + ' repeats in 84 looks');
print('\n' + (runs - fails) + '/' + runs + ' checks passed');
