/* Reads a shop's product page through microlink.io and fetches its picture through images.weserv.nl.
   Many shops block this, so pasting the product picture is always offered as well. */
var Products = (function () {
  'use strict';
  var TYPES = [
    [/turtle ?neck|mock ?neck|roll ?neck/, 'turtleneck'], [/t-?shirt|\btees?\b/, 'tee'], [/\bpolo\b/, 'polo'], [/\btank|camisole|\bcami\b/, 'tank'],
    [/jumpsuit|playsuit/, 'jumpsuit'], [/(knit|sweater|jumper) dress/, 'knitdress'], [/(sun|slip|summer|linen) ?dress/, 'summerdress'], [/shirt ?dress|\bdress(es)?\b(?! (shirt|pant|shoe|trouser))/, 'dress'],
    [/trench/, 'trench'], [/rain ?(coat|jacket)/, 'raincoat'], [/puffer|down (jacket|coat)|\bparka\b/, 'puffer'], [/denim jacket|trucker jacket/, 'denimjacket'], [/leather jacket|biker jacket/, 'leatherjacket'],
    [/blazer|suit jacket/, 'blazer'], [/waistcoat|\bvest\b/, 'waistcoat'], [/cardigan/, 'cardigan'], [/hoodie|sweatshirt/, 'hoodie'], [/sweater|jumper|pullover/, 'jumper'], [/\bcoat\b/, 'woolcoat'],
    [/\bjeans?\b/, 'jeans'], [/legging/, 'leggings'], [/jogger|sweatpant/, 'joggers'], [/chino/, 'chinos'], [/linen (trouser|pant)/, 'linentrousers'], [/\bshorts\b/, 'shorts'], [/trouser|\bpants?\b/, 'trousers'],
    [/mini ?skirt|short skirt/, 'miniskirt'], [/skirt/, 'midiskirt'], [/blouse/, 'blouse'], [/long[- ]sleeve/, 'longsleeve'],
    [/sneaker|trainer|running shoe/, 'sneakers'], [/loafer/, 'loafers'], [/ballet|\bflats\b/, 'flats'], [/sandal/, 'sandals'], [/heels?\b|\bpumps?\b/, 'heels'], [/rain ?boot|wellington/, 'rainboots'], [/(knee|tall|high) .*boot/, 'tallboots'], [/\bboots?\b/, 'ankleboots'],
    [/backpack/, 'backpack'], [/tote/, 'tote'], [/shoulder bag|crossbody/, 'shoulderbag'], [/\bbag\b|handbag|purse/, 'structuredbag'],
    [/\bbelt\b/, 'belt'], [/sunglasses/, 'sunglasses'], [/silk scarf/, 'silkscarf'], [/scarf/, 'scarf'], [/beanie/, 'hat'], [/\bcap\b/, 'cap'], [/earring|necklace|bracelet|\bring\b|hoops/, 'jewellery'],
    [/shirt/, 'shirt'], [/knit/, 'fineknit']
  ];
  var COLORS = [[/off[- ]?white|cream|ivory|ecru/, 'cream'], [/light blue|sky blue/, 'lightblue'], [/navy/, 'navy'], [/black/, 'black'], [/white/, 'white'], [/beige|sand|stone|oat/, 'beige'], [/camel|\btan\b/, 'camel'], [/burgundy|bordeaux/, 'burgundy'], [/brown|chocolate/, 'brown'], [/charcoal|dark gr[ae]y/, 'grey'], [/gr[ae]y/, 'lightgrey'], [/olive|khaki/, 'olive'], [/sage/, 'sage'], [/green/, 'green'], [/pink/, 'pink'], [/lilac|lavender/, 'lilac'], [/purple/, 'purple'], [/yellow/, 'yellow'], [/orange/, 'orange'], [/\bred\b/, 'red'], [/blue/, 'blue'], [/gold/, 'gold'], [/silver/, 'silver']];
  function first(list, s) { for (var i = 0; i < list.length; i++) if (list[i][0].test(s)) return list[i][1]; return null; }
  function guess(name) { var s = String(name || '').toLowerCase(); return { type: first(TYPES, s), color: first(COLORS, s) }; }
  function link(s) { var m = /https?:\/\/[^\s<>"']+/i.exec(String(s || '')); return m ? m[0].slice(0, 1000) : ''; }
  function tidy(title, brand) {
    var t = String(title || '').split(/\s[|–—]\s|\s-\s(?=[^-]*$)/)[0].replace(/\s+/g, ' ').trim();
    if (brand && t.toLowerCase().indexOf(brand.toLowerCase() + ' ') === 0) t = t.slice(brand.length + 1);
    return t.slice(0, 80);
  }

  function get(url, type, cb) {
    var x = new XMLHttpRequest(); x.open('GET', url, true); x.timeout = 40000; if (type) x.responseType = type;
    x.onload = function () { cb(null, x); }; x.onerror = x.ontimeout = function () { cb(new Error('No connection to the lookup service.')); }; x.send();
  }
  function picture(url, cb) {
    get('https://images.weserv.nl/?w=1000&we&url=' + encodeURIComponent(url), 'blob', function (e, x) { cb(e || (x.status === 200 && /^image\//.test(x.response.type) ? null : new Error('The picture could not be fetched.')), x && x.response); });
  }
  function lookup(url, cb) {
    var help = ' Copy the product picture in Safari and tap Paste instead.';
    get('https://api.microlink.io/?url=' + encodeURIComponent(url), '', function (e, x) {
      var j, d; if (e) return cb(e);
      if (x.status === 429) return cb(new Error('The free lookup has reached its limit for now.' + help));
      try { j = JSON.parse(x.responseText); } catch (err) { j = {}; }
      d = j.data || {};
      if (j.status !== 'success' || !d.title || /not found|\b404\b|access denied|captcha|robot/i.test(d.title)) return cb(new Error('This shop does not let the app read that page.' + help));
      var brand = String(d.publisher || '').slice(0, 60), g = guess(d.title), r = { brand: brand, name: tidy(d.title, brand), type: g.type, color: g.color, blob: null };
      if (!d.image || !d.image.url) return cb(null, r);
      picture(d.image.url, function (e2, b) { if (!e2) r.blob = b; cb(null, r); });
    });
  }
  return { guess: guess, link: link, tidy: tidy, lookup: lookup };
})();
