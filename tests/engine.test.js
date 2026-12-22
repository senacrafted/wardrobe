/* Run with macOS's built-in JavaScript engine, see README. */
load('site/js/engine.js'); load('site/js/samples.js');
var fails = 0, runs = 0;
function ok(c, m) { runs++; if (!c) { fails++; print('FAIL ' + m); } }
function cx(f, o) { var c = { feels: f, lo: f - 3, hi: f + 3, rain: false, snow: false }; for (var k in o || {}) c[k] = o[k]; return c; }
function cats(o) { return o.items.map(function (i) { return i.cat; }); }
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
var laundry = Samples.map(function (i) { var c = JSON.parse(JSON.stringify(i)); c.wash = c.type === 'jeans'; return c; });
Engine.suggest(laundry, cx(14), 'cleangirl', { seed: 2 }).outfits.forEach(function (o) { ok(!any(types(o), ['jeans']), 'skips laundry'); });
ok(Engine.suggest([], cx(14), 'minimal').missing.length === 3, 'empty wardrobe explains itself');
ok(Engine.suggest([Samples[0]], cx(14), 'minimal').outfits.length === 0, 'one top is not an outfit');
ok(Engine.colorScore([{ color: 'red' }, { color: 'green' }, { color: 'hotpink' }]).score < Engine.colorScore([{ color: 'red' }, { color: 'black' }]).score, 'clash scores lower');
var big = []; for (var i = 0; i < 12; i++) Samples.forEach(function (s) { var c = JSON.parse(JSON.stringify(s)); c.id += '-' + i; big.push(c); });
var t0 = Date.now(); Engine.suggest(big, cx(12), 'minimal', { seed: 1 }); print(big.length + ' items: ' + (Date.now() - t0) + ' ms on this Mac');
[[2, {}, 'tailored'], [14, { rain: true }, 'oldmoney'], [27, { sunny: true }, 'cleangirl'], [19, {}, 'minimal']].forEach(function (q) {
  print('\n' + q[2] + ' ' + q[0] + 'C'); Engine.suggest(Samples, cx(q[0], q[1]), q[2], { seed: 11 }).outfits.forEach(function (o) {
    print('  ' + o.items.map(function (i) { return i.name; }).join(' + ') + '\n     ' + o.reasons.text.join(' ')); });
});
print('\n' + (runs - fails) + '/' + runs + ' checks passed');
