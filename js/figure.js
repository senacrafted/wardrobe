/* Drawings: small garment pictures for pieces without a photo, and the dressed figure. */
var Figure = (function () {
  'use strict';
  var SKIN = ['#f6dcc8', '#ecc4a2', '#d9a47c', '#b97e55', '#8c5a3a', '#5a3826'];
  var HAIR = ['#1d1a1a', '#3f2a20', '#6d4428', '#a2683a', '#d9b06c', '#8e3b22', '#a9a9ab'];
  var CUTS = [['short', 'Short'], ['bob', 'Bob'], ['long', 'Long'], ['bun', 'Tied up'], ['scarf', 'Headscarf'], ['none', 'None']];
  // half widths: shoulders, waist, hips
  var BUILDS = [['slim', 'Slim', 33, 22, 30], ['average', 'Average', 36, 26, 35], ['curvy', 'Curvy', 36, 27, 42], ['broad', 'Broad shoulders', 43, 31, 35], ['full', 'Full', 42, 39, 46]];

  function line(hex) { return parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16) < 170 ? 'rgba(255,255,255,.35)' : 'rgba(20,28,40,.32)'; }
  function P(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + (fill === 'none' ? 'currentColor' : line(fill)) + '" stroke-width="1.2" stroke-linejoin="round" ' + (extra || '') + '/>'; }

  var ICON = {
    tee: 'M36 18 L18 28 L10 46 L25 52 L28 46 L28 84 L72 84 L72 46 L75 52 L90 46 L82 28 L64 18 Q50 30 36 18 Z',
    tank: 'M37 16 L40 16 Q50 40 60 16 L63 16 Q64 36 73 42 L71 84 L29 84 L27 42 Q36 36 37 16 Z',
    shirt: 'M38 15 L20 24 L9 74 L22 78 L28 48 L28 86 L72 86 L72 48 L78 78 L91 74 L80 24 L62 15 L50 27 Z M50 27 L50 86',
    sweater: 'M37 17 L20 25 L9 74 L22 78 L29 50 L29 83 L71 83 L71 50 L78 78 L91 74 L80 25 L63 17 Q50 25 37 17 Z M29 77 L71 77',
    jacket: 'M38 15 L20 24 L10 74 L23 78 L28 48 L27 84 L49 84 L50 46 L51 84 L73 84 L72 48 L77 78 L90 74 L80 24 L62 15 L50 46 Z',
    coat: 'M38 8 L22 16 L13 60 L25 63 L29 42 L24 93 L49 93 L50 40 L51 93 L76 93 L71 42 L75 63 L87 60 L78 16 L62 8 L50 40 Z',
    trousers: 'M31 8 L69 8 L76 92 L56 92 L50 36 L44 92 L24 92 Z', shorts: 'M29 24 L71 24 L79 72 L54 72 L50 48 L46 72 L21 72 Z',
    skirt: 'M35 16 L65 16 L82 84 Q50 92 18 84 Z', dress: 'M39 8 L42 8 Q50 24 58 8 L61 8 Q62 24 69 30 L63 48 L80 92 L20 92 L37 48 L31 30 Q38 24 39 8 Z',
    shoe: 'M10 42 L28 40 Q42 58 66 60 Q90 62 90 74 L10 74 Z M10 68 L90 68', heel: 'M12 34 L24 36 Q48 64 88 68 L88 74 L58 74 Q32 68 22 52 L20 78 L15 78 Z',
    boot: 'M28 10 L56 10 L56 56 Q84 62 86 82 L28 82 Z M28 76 L85 76', bag: 'M20 40 L80 40 L86 86 L14 86 Z M34 40 Q34 14 50 14 Q66 14 66 40',
    belt: 'M6 44 L94 44 L94 58 L6 58 Z M40 38 L60 38 L60 64 L40 64 Z', scarf: 'M28 16 Q50 38 72 16 L76 28 Q66 40 58 42 L62 88 L42 88 L44 42 Q30 38 24 28 Z',
    hat: 'M20 62 Q20 20 50 20 Q80 20 80 62 L84 62 L84 78 L16 78 L16 62 Z', ring: 'M50 22 A28 28 0 1 0 50.1 22 Z M50 32 A18 18 0 1 1 49.9 32 Z',
    glasses: 'M8 42 L44 42 Q46 66 27 66 Q10 66 8 42 Z M56 42 L92 42 Q90 66 73 66 Q54 66 56 42 Z M44 45 Q50 40 56 45'
  };
  function icon(item) {
    var t = Engine.type(item.type) || { shape: 'tee' }, hex = Engine.color(item.color).hex;
    return '<svg class="ico" viewBox="6 6 88 88">' + P(ICON[t.shape], hex, 'fill-rule="evenodd"') + '</svg>';
  }

  var clips = 0;
  function build(me) { for (var i = 0; i < BUILDS.length; i++) if (BUILDS[i][0] === me.build) return BUILDS[i]; return BUILDS[1]; }

  // y position and length on the 200 x 470 figure for photos of each kind of piece
  function slot(item) {
    var t = item.type, c = item.cat;
    if (c === 'top') return { y: 76, h: 136 };
    if (c === 'layer') return { y: 74, h: t === 'waistcoat' ? 128 : 146 };
    if (c === 'coat') return t === 'trench' || t === 'woolcoat' || t === 'raincoat' ? { y: 73, h: 262 } : { y: 73, h: 148 };
    if (c === 'dress') return t === 'jumpsuit' ? { y: 76, h: 352 } : t === 'summerdress' ? { y: 76, h: 222 } : { y: 76, h: 262 };
    if (c === 'bottom') return t === 'shorts' ? { y: 160, h: 98 } : t === 'miniskirt' ? { y: 160, h: 100 } : t === 'midiskirt' ? { y: 160, h: 190 } : { y: 158, h: 276 };
    if (c === 'shoes') return t === 'tallboots' ? { y: 340, h: 112 } : t === 'ankleboots' || t === 'rainboots' ? { y: 394, h: 58 } : { y: 418, h: 34 };
    if (c === 'bag') return { y: 222, h: 74, x: 158 };
    if (t === 'scarf' || t === 'silkscarf') return { y: 66, h: 92 };
    if (t === 'hat' || t === 'cap') return { y: 10, h: 30 };
    if (t === 'sunglasses') return { y: 35, h: 11 };
    if (t === 'belt') return { y: 162, h: 10 };
    return null;
  }

  function photoPiece(item, b) {
    var s = slot(item), f = item.fit || {}, k = f.s || 1, r = item.ratio || 1, h, w, maxW;
    if (!item.photo || !item.cut || !s) return null;
    h = s.h * k; w = h * r;
    if (/top|layer|coat|dress|bottom/.test(item.cat)) w *= 1 + (((b[2] + b[4]) / 71) - 1) * 0.7;
    maxW = (item.cat === 'shoes' ? 84 : item.cat === 'bag' ? 78 : 196) * k;
    if (w > maxW) { if (item.cat === 'shoes' || item.cat === 'bag' || item.cat === 'extra') h *= maxW / w; w = maxW; }
    var y = s.y + (f.y || 0) + (item.cat === 'shoes' ? s.h * k - h : 0);
    return '<image xlink:href="' + item.photo + '" x="' + ((s.x || 100) - w / 2) + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>';
  }

  function pair(fn) { return fn(-1) + fn(1); }
  function drawn(item, b) {
    var c = Engine.color(item.color).hex, t = item.type, S = b[2], W = b[3], H = b[4], out = '', e = item.cat === 'coat' ? 6 : item.cat === 'layer' ? 4 : 2;
    function x(s, v) { return (100 + s * v).toFixed(1); }
    function sleeves(to, wide) {
      return pair(function (s) {
        var ex = S + 9, ey = 160, wx = S + 13, wy = 226, k = Math.min(1, to), px = k <= 0.5 ? S + 9 * k * 2 : ex + (wx - ex) * (k - 0.5) * 2, py = k <= 0.5 ? 86 + (ey - 86) * k * 2 : ey + (wy - ey) * (k - 0.5) * 2;
        var a = 'M' + x(s, S - 3) + ' 90 L' + x(s, k <= 0.5 ? px : ex) + ' ' + (k <= 0.5 ? py : ey) + (k > 0.5 ? ' L' + x(s, px) + ' ' + py : '');
        return '<path d="' + a + '" fill="none" stroke="' + line(c) + '" stroke-width="' + (wide + 2) + '" stroke-linecap="butt" stroke-linejoin="round"/><path d="' + a + '" fill="none" stroke="' + c + '" stroke-width="' + wide + '" stroke-linejoin="round"/>';
      });
    }
    function torso(hem, flare, neck, strap) {
      var hw = hem > 190 ? H + e : W + e + 4;
      return P('M' + x(-1, neck) + ' 77 L' + x(-1, S + e - (strap || 0)) + ' ' + (strap ? 80 : 85) + ' L' + x(-1, S + e - 3) + ' 118 L' + x(-1, W + e + 2) + ' 163 L' + x(-1, hw + (flare || 0)) + ' ' + hem +
        ' L' + x(1, hw + (flare || 0)) + ' ' + hem + ' L' + x(1, W + e + 2) + ' 163 L' + x(1, S + e - 3) + ' 118 L' + x(1, S + e - (strap || 0)) + ' ' + (strap ? 80 : 85) + ' L' + x(1, neck) + ' 77 Q100 ' + (neck > 12 ? 104 : 86) + ' ' + x(-1, neck) + ' 77 Z', c);
    }
    function open(hem) {
      return pair(function (s) {
        return P('M' + x(s, 11) + ' 75 L' + x(s, S + e) + ' 85 L' + x(s, S + e - 2) + ' 120 L' + x(s, W + e + 4) + ' 163 L' + x(s, H + e + 1) + ' 208 L' + x(s, H + e + (hem > 240 ? 5 : 1)) + ' ' + hem + ' L' + x(s, 8) + ' ' + hem + ' L' + x(s, 5) + ' 140 Z', c);
      });
    }
    function legs(to, wide) {
      return P('M' + x(-1, W + 3) + ' 160 L' + x(1, W + 3) + ' 160 L' + x(1, H + 3) + ' 208 L' + x(1, 20 + wide) + ' ' + to + ' L' + x(1, 6) + ' ' + to + ' L100 236 L' + x(-1, 6) + ' ' + to + ' L' + x(-1, 20 + wide) + ' ' + to + ' L' + x(-1, H + 3) + ' 208 Z', c);
    }
    function skirt(to, fl) { return P('M' + x(-1, W + 3) + ' 160 L' + x(1, W + 3) + ' 160 L' + x(1, H + 3) + ' 206 L' + x(1, H + fl) + ' ' + to + ' Q100 ' + (to + 8) + ' ' + x(-1, H + fl) + ' ' + to + ' L' + x(-1, H + 3) + ' 206 Z', c); }

    switch (item.cat) {
      case 'top':
        if (t === 'tank') return torso(200, 0, 17, 13);
        out = sleeves(t === 'tee' || t === 'polo' ? 0.36 : 1, 17) + torso(204, 0, t === 'turtleneck' ? 9 : 14);
        if (t === 'turtleneck') out += P('M91 64 L109 64 L111 82 L89 82 Z', c);
        if (t === 'shirt' || t === 'blouse' || t === 'polo') out += P('M88 75 L100 92 L112 75 L118 82 L103 100 L100 94 L97 100 L82 82 Z', c);
        return out;
      case 'layer':
        if (t === 'waistcoat') return open(206);
        if (t === 'jumper' || t === 'hoodie') return sleeves(1, 21) + torso(208, 1, 15);
        return sleeves(1, 20) + open(t === 'blazer' ? 226 : 214);
      case 'coat': return sleeves(1, 23) + open(t === 'trench' || t === 'woolcoat' || t === 'raincoat' ? 332 : 214);
      case 'dress':
        if (t === 'jumpsuit') return legs(426, 4) + torso(168, 0, 16, 10);
        out = t === 'dress' || t === 'knitdress' ? sleeves(t === 'dress' ? 0.36 : 1, 17) : '';
        return out + skirt(t === 'summerdress' ? 298 : 338, t === 'knitdress' ? 1 : 14) + torso(166, 0, 16, out ? 0 : 12);
      case 'bottom':
        return t === 'shorts' ? legs(258, 18) : t === 'miniskirt' ? skirt(262, 8) : t === 'midiskirt' ? skirt(350, 12) : legs(428, t === 'leggings' ? -3 : t === 'jeans' || t === 'joggers' ? 1 : 6);
      case 'shoes':
        return pair(function (s) {
          var up = t === 'tallboots' ? 345 : t === 'ankleboots' || t === 'rainboots' ? 412 : 432, a = up < 432 ? 11 : 8;
          return P('M' + x(s, 13 - a) + ' ' + up + ' L' + x(s, 13 + a) + ' ' + up + ' L' + x(s, 23) + ' 436 Q' + x(s, 34) + ' 446 ' + x(s, 31) + ' 452 L' + x(s, 4) + ' 452 L' + x(s, 5) + ' 436 Z', c);
        });
      case 'bag': return P('M144 236 Q158 196 172 236', 'none', 'style="color:' + c + '"') + P('M138 236 L178 236 L182 284 L134 284 Z', c);
      default:
        if (t === 'belt') return P('M' + x(-1, W + 4) + ' 161 L' + x(1, W + 4) + ' 161 L' + x(1, W + 5) + ' 169 L' + x(-1, W + 5) + ' 169 Z', c);
        if (t === 'scarf' || t === 'silkscarf') return P('M84 70 Q100 86 116 70 L118 84 Q112 92 107 93 L110 ' + (t === 'scarf' ? 150 : 112) + ' L96 ' + (t === 'scarf' ? 150 : 112) + ' L97 94 Q86 92 82 84 Z', c);
        if (t === 'hat' || t === 'cap') return P('M80 34 Q80 11 100 11 Q120 11 120 34 L' + (t === 'cap' ? '132 36 L80 38' : '122 38 L78 38') + ' Z', c);
        if (t === 'sunglasses') return P('M84 38 L98 38 Q97 48 91 48 Q85 48 84 38 Z M102 38 L116 38 Q115 48 109 48 Q103 48 102 38 Z', '#1b1b1d');
        if (t === 'jewellery') return '<circle cx="81" cy="54" r="3" fill="none" stroke="' + c + '" stroke-width="1.6"/><circle cx="119" cy="54" r="3" fill="none" stroke="' + c + '" stroke-width="1.6"/><path d="M90 80 Q100 98 110 80" fill="none" stroke="' + c + '" stroke-width="1.4"/>';
        return '';
    }
  }

  function person(me, items) {
    var b = build(me), S = b[2], W = b[3], H = b[4], sk = SKIN[me.skin] || SKIN[1], hr = HAIR[me.hair] || HAIR[1], cut = me.cut || 'long', s = '', by = {}, order;
    items.forEach(function (i) { by[i.type === 'belt' ? 'belt' : i.cat] = i; });
    // Sleeves of a photographed piece must not stick out from under what is worn over it.
    var clip = 'body' + (++clips);
    s += '<defs><clipPath id="' + clip + '"><rect x="' + (100 - S - 3) + '" y="0" width="' + (S * 2 + 6) + '" height="470"/></clipPath></defs>';
    function put(k) {
      if (!by[k]) return;
      var p = photoPiece(by[k], b), over = by.coat || (by.layer && by.layer.type !== 'waistcoat');
      if (p && ((k === 'top' && over) || (k === 'dress' && over) || (k === 'layer' && by.coat))) p = '<g clip-path="url(#' + clip + ')">' + p + '</g>';
      s += p || drawn(by[k], b);
    }
    s += '<ellipse cx="100" cy="455" rx="50" ry="5" fill="rgba(20,28,40,.08)"/>';
    if (cut === 'long') s += '<path d="M78 40 Q76 14 100 14 Q124 14 122 40 L128 122 Q100 132 72 122 Z" fill="' + hr + '"/>';
    if (cut === 'bob') s += '<path d="M78 40 Q76 14 100 14 Q124 14 122 40 L125 70 L75 70 Z" fill="' + hr + '"/>';
    // body
    s += '<g fill="' + sk + '">' + pair(function (d) {
      function x(v) { return 100 + d * v; }
      return '<path d="M' + x(S - 4) + ' 90 L' + x(S + 8) + ' 160 L' + x(S + 13) + ' 236" fill="none" stroke="' + sk + '" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M100 215 L' + x(H) + ' 204 L' + x(26) + ' 325 L' + x(20) + ' 440 Q' + x(28) + ' 450 ' + x(25) + ' 451 L' + x(6) + ' 451 L' + x(7) + ' 325 L' + x(2) + ' 235 Z"/>';
    }) + '<path d="M92 58 L108 58 L109 76 L' + (100 + S) + ' 86 L' + (100 + S - 5) + ' 122 L' + (100 + W) + ' 163 L' + (100 + H) + ' 206 L100 238 L' + (100 - H) + ' 206 L' + (100 - W) + ' 163 L' + (100 - S + 5) + ' 122 L' + (100 - S) + ' 86 L91 76 Z"/></g>';
    if (!by.dress && !by.top) s += drawn({ cat: 'top', type: 'tank', color: 'lightgrey' }, b);
    if (!by.dress && !by.bottom) s += drawn({ cat: 'bottom', type: 'shorts', color: 'lightgrey' }, b);
    order = by.shoes && by.shoes.type === 'tallboots' ? ['bottom', 'shoes'] : ['shoes', 'bottom'];
    order.concat(['top', 'dress', 'belt', 'layer', 'coat']).forEach(put);
    // head
    s += '<path d="M92 56 L108 56 L108.5 70 L91.5 70 Z" fill="' + (by.top && by.top.type === 'turtleneck' ? 'none' : sk) + '"/><ellipse cx="100" cy="41" rx="17.5" ry="22" fill="' + sk + '"/>' +
      '<g fill="#2a2321"><circle cx="93" cy="42" r="1.4"/><circle cx="107" cy="42" r="1.4"/></g><path d="M95.5 52.5 Q100 55.5 104.5 52.5" fill="none" stroke="#9c4a46" stroke-width="1.5" stroke-linecap="round"/>';
    if (cut === 'bun') s += '<circle cx="100" cy="12" r="8" fill="' + hr + '"/>';
    if (cut === 'scarf') s += '<path fill-rule="evenodd" d="M100 14 Q126 14 124 46 Q124 70 134 88 Q100 108 66 88 Q76 70 76 46 Q74 14 100 14 Z M100 25 Q86 26 85 42 Q86 60 100 62 Q114 60 115 42 Q114 26 100 25 Z" fill="' + hr + '"/>';
    else if (cut !== 'none') s += '<path d="M81 42 Q78 16 100 16 Q122 16 119 42 Q118 28 106 25 Q92 32 84 30 Q82 34 81 42 Z" fill="' + hr + '"/>';
    put('extra'); put('bag');
    return '<svg class="person" viewBox="0 0 200 462" xmlns:xlink="http://www.w3.org/1999/xlink">' + s + '</svg>';
  }
  return { SKIN: SKIN, HAIR: HAIR, CUTS: CUTS, BUILDS: BUILDS, icon: icon, person: person, canWear: function (i) { return !!slot(i); } };
})();
