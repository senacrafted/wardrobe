/* Outfit engine. Plain ES5 on purpose: it must run in Safari on iOS 9. No DOM here. */
var Engine = (function () {
  'use strict';

  var COLORS = [
    // id, name, hex, family (n = neutral, otherwise hue in degrees)
    ['white', 'White', '#f7f7f5', 'n'], ['cream', 'Cream', '#efe6d2', 'n'],
    ['beige', 'Beige', '#d3c0a1', 'n'], ['camel', 'Camel', '#b98a55', 'n'],
    ['brown', 'Brown', '#64432e', 'n'], ['lightgrey', 'Light grey', '#c4c6c8', 'n'],
    ['grey', 'Charcoal', '#56595e', 'n'], ['black', 'Black', '#1b1b1d', 'n'],
    ['navy', 'Navy', '#212d4a', 'n'], ['denim', 'Denim blue', '#5b7ba0', 'n'],
    ['lightblue', 'Light blue', '#aec8e0', 210], ['blue', 'Blue', '#2f5fb3', 220],
    ['green', 'Forest green', '#2c4f3c', 150], ['sage', 'Sage', '#9fae93', 100],
    ['olive', 'Olive', '#6b6a3a', 60], ['yellow', 'Yellow', '#e9c24c', 45],
    ['orange', 'Orange', '#d9743a', 22], ['red', 'Red', '#b92b30', 0],
    ['burgundy', 'Burgundy', '#672434', 345], ['pink', 'Soft pink', '#ecc3c9', 350],
    ['hotpink', 'Bright pink', '#d9508a', 330], ['lilac', 'Lilac', '#bda9d3', 270],
    ['purple', 'Purple', '#5e3b7c', 275], ['gold', 'Gold', '#c9a54e', 'n'],
    ['silver', 'Silver', '#b4b8bd', 'n']
  ].map(function (c) { return { id: c[0], name: c[1], hex: c[2], neutral: c[3] === 'n', hue: c[3] === 'n' ? null : c[3] }; });

  var CATS = [
    { id: 'top', name: 'Tops' }, { id: 'bottom', name: 'Bottoms' }, { id: 'dress', name: 'Dresses' },
    { id: 'layer', name: 'Layers' }, { id: 'coat', name: 'Coats' }, { id: 'shoes', name: 'Shoes' },
    { id: 'bag', name: 'Bags' }, { id: 'extra', name: 'Accessories' }
  ];

  // id, name, category, warmth 1-5, dressiness 1-3, (unused), rain-ready
  var TYPES = [
    ['tee', 'T-shirt', 'top', 1, 1, 'tee'], ['tank', 'Tank or cami', 'top', 1, 1, 'tank'],
    ['longsleeve', 'Long sleeve top', 'top', 2, 1, 'sweater'], ['shirt', 'Shirt', 'top', 2, 3, 'shirt'],
    ['blouse', 'Blouse', 'top', 2, 3, 'shirt'], ['polo', 'Polo', 'top', 1, 2, 'tee'],
    ['fineknit', 'Fine knit', 'top', 3, 2, 'sweater'], ['turtleneck', 'Turtleneck', 'top', 3, 2, 'sweater'],
    ['jeans', 'Jeans', 'bottom', 3, 1, 'trousers'], ['trousers', 'Tailored trousers', 'bottom', 3, 3, 'trousers'],
    ['linentrousers', 'Linen trousers', 'bottom', 2, 2, 'trousers'], ['chinos', 'Chinos', 'bottom', 3, 2, 'trousers'],
    ['leggings', 'Leggings', 'bottom', 2, 1, 'trousers'], ['joggers', 'Joggers', 'bottom', 3, 1, 'trousers'],
    ['shorts', 'Shorts', 'bottom', 1, 1, 'shorts'], ['miniskirt', 'Short skirt', 'bottom', 1, 2, 'skirt'],
    ['midiskirt', 'Midi skirt', 'bottom', 2, 3, 'skirt'],
    ['summerdress', 'Light dress', 'dress', 1, 2, 'dress'], ['dress', 'Smart dress', 'dress', 2, 3, 'dress'],
    ['knitdress', 'Knit dress', 'dress', 4, 2, 'dress'], ['jumpsuit', 'Jumpsuit', 'dress', 2, 2, 'dress'],
    ['cardigan', 'Cardigan', 'layer', 3, 2, 'jacket'], ['jumper', 'Jumper', 'layer', 4, 2, 'sweater'],
    ['blazer', 'Blazer', 'layer', 3, 3, 'jacket'], ['waistcoat', 'Waistcoat', 'layer', 2, 3, 'tank'],
    ['hoodie', 'Hoodie', 'layer', 3, 1, 'sweater'],
    ['trench', 'Trench coat', 'coat', 3, 3, 'coat', 1], ['woolcoat', 'Wool coat', 'coat', 5, 3, 'coat'],
    ['puffer', 'Puffer', 'coat', 5, 1, 'jacket'], ['raincoat', 'Raincoat', 'coat', 2, 1, 'coat', 1],
    ['denimjacket', 'Denim jacket', 'coat', 3, 1, 'jacket'], ['leatherjacket', 'Leather jacket', 'coat', 3, 2, 'jacket'],
    ['sneakers', 'Sneakers', 'shoes', 2, 1, 'shoe'], ['loafers', 'Loafers', 'shoes', 2, 3, 'shoe'],
    ['flats', 'Ballet flats', 'shoes', 1, 2, 'shoe'], ['heels', 'Heels', 'shoes', 1, 3, 'heel'],
    ['sandals', 'Sandals', 'shoes', 1, 1, 'heel'], ['ankleboots', 'Ankle boots', 'shoes', 4, 2, 'boot'],
    ['tallboots', 'Tall boots', 'shoes', 4, 3, 'boot'], ['rainboots', 'Rain boots', 'shoes', 3, 1, 'boot', 1],
    ['tote', 'Tote', 'bag', 1, 2, 'bag'], ['shoulderbag', 'Shoulder bag', 'bag', 1, 2, 'bag'],
    ['structuredbag', 'Structured bag', 'bag', 1, 3, 'bag'], ['backpack', 'Backpack', 'bag', 1, 1, 'bag'],
    ['belt', 'Belt', 'extra', 1, 2, 'belt'], ['jewellery', 'Jewellery', 'extra', 1, 2, 'ring'],
    ['sunglasses', 'Sunglasses', 'extra', 1, 2, 'glasses'], ['scarf', 'Warm scarf', 'extra', 4, 2, 'scarf'],
    ['silkscarf', 'Silk scarf', 'extra', 1, 3, 'scarf'], ['hat', 'Warm hat', 'extra', 4, 1, 'hat'],
    ['cap', 'Cap', 'extra', 1, 1, 'hat']
  ].map(function (t) { return { id: t[0], name: t[1], cat: t[2], warmth: t[3], dressy: t[4], rain: !!t[6] }; });

  var PATTERNS = [
    { id: 'solid', name: 'Plain' }, { id: 'stripe', name: 'Stripes' }, { id: 'check', name: 'Check' },
    { id: 'floral', name: 'Floral' }, { id: 'print', name: 'Print or logo' }
  ];

  // Add an aesthetic by adding an entry here; the whole app reads from this list.
  var STYLES = [
    { id: 'minimal', name: 'Minimal', blurb: 'Clean lines, few colors, nothing extra', dressy: 2, accents: 0,
      colors: ['black', 'white', 'lightgrey', 'grey', 'cream', 'beige', 'navy'], patterns: ['solid'],
      types: ['tee', 'shirt', 'turtleneck', 'fineknit', 'trousers', 'jeans', 'midiskirt', 'dress', 'knitdress', 'blazer', 'jumper', 'woolcoat', 'trench', 'loafers', 'sneakers', 'ankleboots', 'tote', 'structuredbag'] },
    { id: 'cleangirl', name: 'Clean girl', blurb: 'Fresh, polished basics in soft tones', dressy: 1.6, accents: 1,
      colors: ['white', 'cream', 'beige', 'lightgrey', 'lightblue', 'pink', 'denim', 'brown', 'gold', 'sage'], patterns: ['solid', 'stripe'],
      types: ['tank', 'tee', 'longsleeve', 'fineknit', 'jeans', 'leggings', 'linentrousers', 'trousers', 'summerdress', 'cardigan', 'blazer', 'hoodie', 'trench', 'sneakers', 'flats', 'sandals', 'shoulderbag', 'tote', 'jewellery', 'sunglasses'] },
    { id: 'oldmoney', name: 'Old money', blurb: 'Knitwear, loafers and heritage colors', dressy: 2.5, accents: 1,
      colors: ['navy', 'cream', 'white', 'camel', 'beige', 'brown', 'green', 'burgundy', 'grey', 'lightblue', 'gold'], patterns: ['solid', 'stripe', 'check'],
      types: ['shirt', 'polo', 'fineknit', 'turtleneck', 'blouse', 'trousers', 'chinos', 'linentrousers', 'midiskirt', 'dress', 'jumper', 'cardigan', 'blazer', 'waistcoat', 'woolcoat', 'trench', 'loafers', 'flats', 'tallboots', 'structuredbag', 'belt', 'silkscarf', 'jewellery'] },
    { id: 'tailored', name: 'Modern classic', blurb: 'Sharp tailoring for work and evenings', dressy: 3, accents: 1,
      colors: ['black', 'navy', 'grey', 'white', 'cream', 'camel', 'lightblue', 'burgundy', 'silver', 'gold'], patterns: ['solid', 'stripe', 'check'],
      types: ['shirt', 'blouse', 'turtleneck', 'fineknit', 'trousers', 'midiskirt', 'dress', 'blazer', 'waistcoat', 'woolcoat', 'trench', 'heels', 'loafers', 'ankleboots', 'structuredbag', 'belt', 'jewellery'] }
  ];

  function index(list) { var m = {}, i; for (i = 0; i < list.length; i++) m[list[i].id] = list[i]; return m; }
  var colorById = index(COLORS), typeById = index(TYPES), styleById = index(STYLES);
  function has(list, x) { return !!list && list.indexOf(x) >= 0; }
  function color(id) { return colorById[id] || colorById.grey; }

  // How well one piece suits a style. Roughly -5 to +7.
  function styleScore(item, style) {
    var t = typeById[item.type] || {}, s = 0;
    if (has(style.colors, item.color)) s += 1.5;
    else s -= color(item.color).neutral ? 0.5 : 2;
    s += has(style.types, item.type) ? 1.5 : -0.5;
    if (!has(style.patterns, item.pattern || 'solid')) s -= 1.5;
    s -= Math.abs((item.dressy || t.dressy || 2) - style.dressy) * 0.8;
    // What the owner says beats what the rules guess.
    if (item.styles && item.styles.length) s += has(item.styles, style.id) ? 3 : -1.5;
    return s;
  }

  function suggestStyles(item) {
    var bare = { type: item.type, color: item.color, pattern: item.pattern, dressy: item.dressy };
    return STYLES.filter(function (s) { return styleScore(bare, s) >= 1.6; }).map(function (s) { return s.id; });
  }

  // Warmth wanted on the upper body (all layers added up) and on the legs.
  function warmthTarget(feels) {
    var pts = [[-8, 13], [0, 11], [5, 9.5], [10, 7.5], [15, 5.5], [19, 3.8], [23, 2], [28, 1]], i, a, b;
    if (feels <= pts[0][0]) return pts[0][1];
    for (i = 1; i < pts.length; i++) {
      if (feels <= pts[i][0]) { a = pts[i - 1]; b = pts[i]; return a[1] + (b[1] - a[1]) * (feels - a[0]) / (b[0] - a[0]); }
    }
    return 1;
  }
  function legTarget(feels) { return feels >= 26 ? 1 : feels >= 20 ? 1.7 : feels >= 13 ? 2.5 : feels >= 5 ? 3 : 3.5; }

  function legScore(warmth, feels) {
    var d = warmth - legTarget(feels);
    return -(d < 0 ? 1.8 : 1.3) * Math.abs(d);
  }

  function shoeScore(shoe, ctx) {
    var s = 0, open = shoe.type === 'sandals';
    if (ctx.feels < 16 && open) s -= 7;
    if (ctx.feels < 8) s += (shoe.warmth - 3) * 1.2;
    if (ctx.feels > 22) s -= shoe.warmth >= 3 ? 9 : (shoe.warmth - 1.5) * 1.3;
    if (ctx.rain || ctx.snow) {
      if (shoe.rain) s += 3;
      else if (open || shoe.type === 'flats' || shoe.type === 'heels') s -= 4;
      else if (shoe.warmth >= 4) s += 1;
    } else if (shoe.type === 'rainboots') s -= 5;
    return s;
  }

  function colorScore(items) {
    var accents = [], patterned = 0, ids = {}, count = 0, s = 0, i, j, d, c, worst = 0;
    for (i = 0; i < items.length; i++) {
      c = color(items[i].color);
      if (!ids[c.id]) { ids[c.id] = 1; count++; if (!c.neutral) accents.push(c); }
      if (items[i].pattern && items[i].pattern !== 'solid') patterned++;
    }
    if (accents.length === 0) s += 1;
    else if (accents.length === 1) s += 1.4;
    else {
      for (i = 0; i < accents.length; i++) for (j = i + 1; j < accents.length; j++) {
        d = Math.abs(accents[i].hue - accents[j].hue); if (d > 180) d = 360 - d;
        worst = Math.max(worst, d);
      }
      s += worst <= 40 ? 0.6 : worst >= 150 ? -1.2 : -2.2;
      if (accents.length > 2) s -= 2.5;
    }
    if (count > 4) s -= (count - 4) * 0.8;
    if (count === 1 && items.length > 2) s -= 0.4;
    if (ids.black && ids.navy) s -= 0.6;
    if (ids.black && ids.brown) s -= 0.6;
    if (patterned > 1) s -= (patterned - 1) * 2.2;
    return { score: s, accents: accents, patterned: patterned, count: count, ids: ids };
  }

  function rng(seed) {
    var x = (seed || 1) % 2147483647; if (x <= 0) x += 2147483646;
    return function () { x = x * 16807 % 2147483647; return (x - 1) / 2147483646; };
  }

  function byScore(a, b) { return b.score - a.score; }
  function hot(ctx) { return ctx.feels >= 24; }

  function upperWarmth(o) {
    return ((o.top || o.dress).warmth) + (o.layer ? o.layer.warmth : 0) + (o.coat ? o.coat.warmth : 0);
  }

  function scoreCore(o, ctx, style) {
    var list = pieces(o), s = 0, d, c, i, dress;
    for (i = 0; i < list.length; i++) s += list[i]._s;
    s = s / list.length * 2; // average, so extra layers are not rewarded for existing
    d = upperWarmth(o) - warmthTarget(ctx.feels);
    if (Math.abs(d) > 0.7) s -= (Math.abs(d) - 0.7) * (d < 0 ? 1.5 : 1.7);
    if (ctx.feels > 22) s -= Math.max(0, (o.top || o.dress).warmth - 2) * 5;
    s += legScore(o.dress ? o.dress.warmth : o.bottom.warmth, ctx.feels);
    if (ctx.rain || ctx.snow) s += o.coat ? (o.coat.rain ? 3.5 : -1) : -1.5;
    if (o.coat && o.coat.type === 'raincoat' && !ctx.rain && !ctx.snow) s -= 2;
    // A coat outdoors and one layer indoors beats two heavy layers with no coat.
    if (ctx.feels < 9 && !o.coat) s -= 3;
    c = colorScore(list);
    s += c.score * 1.3;
    if (c.accents.length > style.accents) s -= (c.accents.length - style.accents) * 0.8;
    dress = list.map(function (p) { return p.dressy; });
    s -= Math.max(0, Math.max.apply(null, dress) - Math.min.apply(null, dress) - 1) * 1.4;
    return s;
  }

  function pieces(o) {
    return ['coat', 'layer', 'top', 'dress', 'bottom', 'shoes', 'bag', 'extra']
      .map(function (k) { return o[k]; }).filter(function (x) { return !!x; });
  }

  // Returns { outfits: [{ items, score, reasons }], missing: [text] }
  function suggest(items, ctx, styleId, opts) {
    opts = opts || {};
    var style = styleById[styleId] || STYLES[0], rand = rng(opts.seed || 1), jitter = opts.jitter == null ? 1.2 : opts.jitter;
    var now = opts.now || Date.now(), n = opts.count || 3, by = {}, must = null, bases = [], cores = [], full = [], out = [], used = {};
    CATS.forEach(function (c) { by[c.id] = []; });
    items.forEach(function (raw) {
      if ((raw.wash && !opts.ignoreWash && raw.id !== opts.mustId) || !by[raw.cat]) return;
      var t = typeById[raw.type] || {}, p = {
        id: raw.id, cat: raw.cat, type: raw.type, color: raw.color, pattern: raw.pattern,
        warmth: raw.warmth || t.warmth || 2, dressy: raw.dressy || t.dressy || 2, rain: !!raw.rain, raw: raw
      };
      p._s = styleScore(raw, style) + (rand() - 0.5) * jitter * 2;
      if (raw.fav) p._s += 0.5;
      if (opts.bonus && opts.bonus[raw.id]) p._s += opts.bonus[raw.id];
      if (raw.lastWorn && now - raw.lastWorn < 4 * 864e5 && (p.cat === 'top' || p.cat === 'dress')) p._s -= 2;
      by[p.cat].push(p);
      if (raw.id === opts.mustId) must = p;
    });
    if (must) {
      by[must.cat] = [must];
      if (must.cat === 'dress') { by.top = []; by.bottom = []; }
      if (must.cat === 'top' || must.cat === 'bottom') by.dress = [];
    }

    var missing = gaps(by, ctx, must);
    function addBase(o) {
      var list = pieces(o), s = 0;
      list.forEach(function (p) { s += p._s; });
      s = s / list.length * 2 + colorScore(list).score + legScore((o.dress || o.bottom).warmth, ctx.feels);
      if (hot(ctx)) s -= Math.max(0, (o.top || o.dress).warmth - 2) * 1.8;
      bases.push({ o: o, score: s });
    }
    by.top.forEach(function (t) { by.bottom.forEach(function (b) { addBase({ top: t, bottom: b }); }); });
    by.dress.forEach(function (d) { addBase({ dress: d }); });
    bases.sort(byScore);
    bases = bases.slice(0, 30);

    function best(list, k) { return list.slice().sort(function (a, b) { return b._s - a._s; }).slice(0, k); }
    // Always keep rain-ready coats in play when it is wet, even if they are off-style.
    var coats = best(by.coat, 6), layers = best(by.layer, 8);
    if (ctx.rain || ctx.snow) by.coat.forEach(function (c) { if (c.rain && coats.indexOf(c) < 0) coats.push(c); });
    if (!must || must.cat !== 'layer') layers.push(null);
    if (!must || must.cat !== 'coat') coats.push(null);

    bases.forEach(function (b) {
      layers.forEach(function (l) {
        coats.forEach(function (c) {
          var o = { top: b.o.top, bottom: b.o.bottom, dress: b.o.dress, layer: l, coat: c };
          cores.push({ o: o, score: scoreCore(o, ctx, style) });
        });
      });
    });
    cores.sort(byScore);

    // Keep variety: at most a few versions of the same base go forward.
    var perBase = {};
    cores = cores.filter(function (c) {
      var k = (c.o.dress || c.o.top).id + '|' + (c.o.bottom ? c.o.bottom.id : '');
      perBase[k] = (perBase[k] || 0) + 1; return perBase[k] <= 3;
    }).slice(0, 60);

    cores.forEach(function (c) {
      var shoes = by.shoes.length ? by.shoes : [null], top = null;
      shoes.forEach(function (sh) {
        var o = { top: c.o.top, bottom: c.o.bottom, dress: c.o.dress, layer: c.o.layer, coat: c.o.coat, shoes: sh };
        var s = scoreCore(o, ctx, style) + (sh ? shoeScore(sh, ctx) : 0);
        if (!top || s > top.score) top = { o: o, score: s };
      });
      full.push(top);
    });

    if (opts.avoid) full = full.filter(function (f) { return opts.avoid.indexOf(mixKey(pieces(f.o))) < 0; });
    while (out.length < n && full.length) {
      full.forEach(function (f) {
        f.adj = f.score;
        pieces(f.o).forEach(function (p) {
          if (used[p.id] && p !== must) f.adj -= used[p.id] * (p.cat === 'shoes' || p.cat === 'coat' ? 0.8 : p.cat === 'dress' ? 6 : 3);
        });
      });
      full.sort(function (a, b) { return b.adj - a.adj; });
      var pick = full.shift();
      pieces(pick.o).forEach(function (p) { used[p.id] = (used[p.id] || 0) + 1; });
      finish(pick.o, by, ctx, must);
      out.push({ items: pieces(pick.o).map(function (p) { return p.raw; }), score: pick.score, reasons: reasons(pick.o, ctx, style) });
    }
    return { outfits: out, missing: missing };
  }

  // The part of an outfit that a thumbs-down is about: clothes, not shoes or bag.
  function mixKey(list) { return list.filter(function (p) { return /top|bottom|dress|layer/.test(p.cat); }).map(function (p) { return p.id; }).sort().join(); }

  // Bag and accessory are chosen last, to go with what is already there.
  function finish(o, by, ctx, must) {
    ['bag', 'extra'].forEach(function (cat) {
      var base = pieces(o), top = null;
      by[cat].forEach(function (p) {
        var s = p._s + colorScore(base.concat([p])).score * 1.2, cosy = p.type === 'scarf' || p.type === 'hat';
        if (cosy) s += ctx.feels < 7 ? 4 : ctx.feels > 13 ? -8 : 0;
        else if (cat === 'extra' && ctx.feels < 4) s -= 1;
        if (p.type === 'sunglasses') s += ctx.sunny ? 2 : -4;
        if (!top || s > top.s) top = { p: p, s: s };
      });
      if (top && (top.p === must || top.s > 0)) o[cat] = top.p;
    });
  }

  function gaps(by, ctx, must) {
    var m = [];
    if (!by.dress.length || (must && must.cat !== 'dress')) {
      if (!by.top.length && !by.dress.length) m.push('Add at least one top so there is something to combine.');
      if (!by.bottom.length && !by.dress.length) m.push('Add at least one bottom, like jeans, trousers or a skirt.');
    }
    if (!by.shoes.length) m.push('Add a pair of shoes to finish the outfits.');
    if (ctx.feels < 11 && !by.coat.length) m.push('It is cold and there is no coat available in your wardrobe.');
    else if (ctx.rain && !by.coat.some(function (c) { return c.rain; })) m.push('Rain is likely and none of your available coats is marked rain-ready. Take an umbrella.');
    return m;
  }

  function lower(id) { return color(id).name.toLowerCase(); }

  function reasons(o, ctx, style) {
    var r = [], c = colorScore(pieces(o)), d = upperWarmth(o) - warmthTarget(ctx.feels), t = Math.round(ctx.feels), names, warm;
    if (c.accents.length === 0) {
      names = Object.keys(c.ids).slice(0, 3).map(lower);
      r.push(names.length > 1 ? 'Calm neutrals: ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '.' : 'One color head to toe, ' + names[0] + '.');
    } else if (c.accents.length === 1) r.push(cap(lower(c.accents[0].id)) + ' is the one color, with neutrals around it.');
    else r.push(cap(lower(c.accents[0].id)) + ' and ' + lower(c.accents[1].id) + ' together, a bolder mix.');
    if (c.patterned === 1) r.push('One pattern, so everything else stays plain.');
    if (d < -2.2) { warm = 'light'; r.push('A little light for this weather, so add something warm underneath.'); }
    else if (d > 2.2) { warm = 'warm'; r.push('This may feel warm, so be ready to take a layer off.'); }
    else r.push(ctx.feels < 12 ? 'Layered for the cold.' : ctx.feels < 20 ? 'Right for mild weather.' : 'Light enough for the heat.');
    if (!warm && ctx.hi - ctx.lo >= 8 && (o.layer || o.coat)) r.push('It warms up during the day, and the outer layer comes off easily.');
    if ((ctx.rain || ctx.snow) && o.coat && o.coat.rain) r.push('The coat handles rain.');
    return { text: r, feels: t, style: style.name };
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  return {
    COLORS: COLORS, CATS: CATS, TYPES: TYPES, PATTERNS: PATTERNS, STYLES: STYLES,
    color: color, type: function (id) { return typeById[id]; }, style: function (id) { return styleById[id]; },
    styleScore: styleScore, suggestStyles: suggestStyles, warmthTarget: warmthTarget, colorScore: colorScore, suggest: suggest, mixKey: mixKey
  };
})();
