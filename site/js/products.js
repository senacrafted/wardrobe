/* Reads a shop's product page through microlink.io and fetches its picture through images.weserv.nl.
   Many shops block this, so pasting the product picture is always offered as well. */
var Products = (function () {
  'use strict';
  // The first match wins, so the more exact names come first.
  var TYPES = [
    [/sports? bra|sport-bh/, 'sportsbra'], [/bralette/, 'bralette'], [/strapless bra/, 'straplessbra'], [/push[- ]?up|lace bra/, 'pushupbra'], [/\bbra\b|brassiere/, 'bra'], [/thong|\bbriefs?\b|panty|panties|underwear|boyshort/, 'panties'], [/shapewear|bodyshaper/, 'shapewear'], [/thermal|base ?layer|heattech/, 'thermals'], [/\bsocks?\b/, 'socks'], [/tights|pantyhose|stockings/, 'tights'],
    [/bikini/, 'bikini'], [/swimsuit|one[- ]piece swim|bathing suit/, 'swimsuit'], [/cover[- ]?up/, 'coverup'], [/pajama|pyjama|nightgown|sleepwear/, 'pajamas'], [/\brobe\b/, 'robe'], [/slippers?\b/, 'slippers'],
    [/unitard/, 'unitard'], [/romper|playsuit/, 'romper'], [/jumpsuit/, 'jumpsuit'], [/overalls|dungaree/, 'overalls'], [/body ?suit/, 'bodysuit'], [/turtle ?neck|mock ?neck|roll ?neck/, 'turtleneck'],
    [/(knit|sweater|jumper) dress/, 'knitdress'], [/slip ?dress/, 'slipdress'], [/shirt ?dress(?! shirt)/, 'shirtdress'], [/body ?con/, 'bodycon'], [/(evening|formal|ball) ?(dress|gown)|\bgown\b/, 'eveningdress'], [/maxi ?dress/, 'maxidress'], [/mini ?dress/, 'minidress'], [/(sun|summer|linen) ?dress/, 'summerdress'], [/\bdress(es)?\b(?! (shirt|pant|short|shoe|boot|trouser))/, 'dress'],
    [/puffer vest|down vest|gilet/, 'puffervest'], [/(sweater|knit|knitted) vest/, 'knitvest'], [/waistcoat|\bvest\b/, 'waistcoat'], [/trench/, 'trench'], [/rain ?(coat|jacket)/, 'raincoat'], [/windbreaker|wind jacket/, 'windbreaker'], [/ski (jacket|coat)/, 'skijacket'], [/\bparka\b/, 'parka'], [/puffer|down (jacket|coat)/, 'puffer'], [/teddy|shearling|sherpa (jacket|coat)/, 'teddy'], [/fur (coat|jacket)/, 'furcoat'],
    [/(denim|jean|trucker) jacket/, 'denimjacket'], [/(leather|biker|moto) jacket/, 'leatherjacket'], [/suede jacket/, 'suedejacket'], [/bomber/, 'bomber'], [/track ?(jacket|top)/, 'trackjacket'], [/fleece (jacket|pullover|top)|\bfleece$/, 'fleece'], [/blazer|suit jacket/, 'blazer'], [/shacket|overshirt|shirt jacket/, 'overshirt'], [/flannel(?! (pants|pajama|pyjama|trouser))/, 'flannel'], [/(denim|chambray|jean) (western )?(shirt|button|blouse)/, 'denimshirt'], [/linen (button|shirt|blouse)/, 'linenshirt'], [/button[- ]?(up|down)/, 'shirt'], [/cardigan/, 'cardigan'], [/zip[- ]?(up )?hoodie|zip hood/, 'ziphoodie'], [/hoodie/, 'hoodie'], [/sweatshirt|crewneck sweat/, 'sweatshirt'], [/kimono/, 'kimono'], [/shrug|bolero/, 'shrug'],
    [/long[- ]?sleeved? (tee|t-?shirt)/, 'longtee'], [/sleeveless/, 'sleeveless'], [/corset|bustier/, 'corset'], [/bandeau|tube top/, 'bandeau'], [/halter/, 'halter'], [/off[- ]?(the[- ])?shoulder/, 'offshoulder'], [/(mesh|sheer) .*top/, 'sheertop'], [/camisole|\bcami\b/, 'cami'], [/crop(ped)? (top|tee|t-shirt|tank)/, 'croptop'], [/(workout|training|running|gym|sports?) (top|tee|t-shirt|tank|shirt)/, 'sporttop'], [/\btank/, 'tank'], [/t-?shirt|\btees?\b/, 'tee'], [/\bpolo\b/, 'polo'], [/tunic/, 'tunic'],
    [/sweater|jumper|pullover/, 'jumper'], [/\bcoat\b/, 'woolcoat'],
    [/(denim|jean) shorts|jorts/, 'denimshorts'], [/(bike|biker|cycling) shorts/, 'bikeshorts'], [/(tailored|dress|linen) shorts/, 'dressshorts'], [/skort|tennis skirt|pleated mini/, 'skort'], [/denim .*skirt|jean skirt/, 'denimskirt'], [/pencil skirt/, 'pencilskirt'], [/maxi ?skirt|long skirt/, 'maxiskirt'], [/mini ?skirt|short skirt/, 'miniskirt'], [/skirt/, 'midiskirt'],
    [/\b(skinny)\b.*jeans?\b|\bjeans?\b.*\b(skinny)\b(?! jacket)/, 'skinnyjeans'], [/\b(slim|cigarette|tapered)\b.*jeans?\b|\bjeans?\b.*\b(slim|cigarette|tapered)\b(?! jacket)/, 'slimjeans'], [/\b(boot ?cut)\b.*jeans?\b|\bjeans?\b.*\b(boot ?cut)\b(?! jacket)/, 'bootcutjeans'], [/\b(flared?|bell[- ]?bottom)\b.*jeans?\b|\bjeans?\b.*\b(flared?|bell[- ]?bottom)\b(?! jacket)/, 'flarejeans'], [/\b(barrel|balloon|horseshoe)\b.*jeans?\b|\bjeans?\b.*\b(barrel|balloon|horseshoe)\b(?! jacket)/, 'barreljeans'], [/\b(baggy|loose|puddle|skater)\b.*jeans?\b|\bjeans?\b.*\b(baggy|loose|puddle|skater)\b(?! jacket)/, 'baggyjeans'], [/\b(wide|palazzo)\b.*jeans?\b|\bjeans?\b.*\b(wide|palazzo)\b(?! jacket)/, 'widejeans'], [/\b(mom)\b.*jeans?\b|\bjeans?\b.*\b(mom)\b(?! jacket)/, 'momjeans'], [/\b(boyfriend|girlfriend|relaxed)\b.*jeans?\b|\bjeans?\b.*\b(boyfriend|girlfriend|relaxed)\b(?! jacket)/, 'boyfriendjeans'], [/\b(cropped|ankle)\b.*jeans?\b|\bjeans?\b.*\b(cropped|ankle)\b(?! jacket)/, 'croppedjeans'], [/\bjeans?\b/, 'jeans'],
    [/(flare|flared) .*legging|yoga pants?/, 'yogapants'], [/capri/, 'capris'], [/legging/, 'leggings'], [/jogger|sweat ?pant|track ?pant/, 'joggers'], [/cargo/, 'cargo'], [/leather (pant|trouser|legging)/, 'leatherpants'], [/chino/, 'chinos'], [/linen (trouser|pant)|linen.* pants?\b/, 'linentrousers'], [/\bshorts\b/, 'shorts'], [/(wide|palazzo) .*(trouser|pant)/, 'widepants'], [/trouser|\bpants?\b|slacks/, 'trousers'],
    [/blouse/, 'blouse'], [/long[- ]sleeve/, 'longsleeve'],
    [/high[- ]?tops?\b/, 'hightops'], [/running shoe|\brunners?\b/, 'runners'], [/sneaker|trainer/, 'sneakers'], [/loafer|penny/, 'loafers'], [/oxfords\b|brogue|oxford shoe/, 'oxfords'], [/mary ?jane/, 'maryjanes'], [/ballet|\bflats\b|ballerina/, 'flats'], [/wedge/, 'wedges'], [/kitten/, 'kittenheels'], [/(heel|heeled|strappy) .*sandal/, 'heeledsandals'], [/flip[- ]?flops?|\bslides?\b/, 'slides'], [/\bmules?\b|\bclogs?\b|birkenstock boston/, 'mules'], [/sandal/, 'sandals'],
    [/rain ?boot|wellington|\bwellies/, 'rainboots'], [/snow ?boot|winter boot/, 'snowboots'], [/hiking (boot|shoe)/, 'hikingboots'], [/cowboy|western boot/, 'cowboyboots'], [/combat|military boot/, 'combatboots'], [/chelsea/, 'chelseaboots'], [/(knee|tall|high|riding) .*boot/, 'tallboots'], [/\bboots?\b(?! ?cut)/, 'ankleboots'], [/platform/, 'platforms'], [/heels?\b|\bpumps?\b|stiletto/, 'heels'],
    [/back ?pack/, 'backpack'], [/(belt|waist|bum) bag|fanny pack/, 'beltbag'], [/(gym|duffel|duffle|sports?) bag/, 'gymbag'], [/clutch/, 'clutch'], [/bucket bag/, 'bucketbag'], [/tote/, 'tote'], [/cross ?body/, 'crossbody'], [/shoulder bag/, 'shoulderbag'], [/\bbag\b|handbag|purse/, 'structuredbag'],
    [/\bbelt\b/, 'belt'], [/sunglasses/, 'sunglasses'], [/silk scarf/, 'silkscarf'], [/scarf/, 'scarf'], [/bucket hat/, 'buckethat'], [/(sun|straw) hat/, 'sunhat'], [/beanie/, 'hat'], [/\bcap\b(?! sleeve)/, 'cap'], [/gloves?\b|mittens?/, 'gloves'], [/ear ?rings?\b|hoops/, 'earrings'], [/necklace|pendant/, 'necklace'], [/bracelet|bangle/, 'bracelet'], [/\brings?\b/, 'ring'], [/\bwatch\b/, 'watch'], [/hair (clip|tie|band|bow)|headband|scrunchie/, 'hairpiece'], [/jewel/, 'jewellery'],
    [/shirt/, 'shirt'], [/knit/, 'fineknit']
  ];
  var COLORS = [[/off[- ]?white|cream|ivory|ecru/, 'cream'], [/light blue|sky blue/, 'lightblue'], [/navy/, 'navy'], [/teal|turquoise|petrol|aqua/, 'teal'], [/black/, 'black'], [/white/, 'white'], [/beige|sand|stone|oat/, 'beige'], [/camel|\btan\b/, 'camel'], [/burgundy|bordeaux/, 'burgundy'], [/brown|chocolate/, 'brown'], [/charcoal|dark gr[ae]y/, 'grey'], [/(light|pale|heather) gr[ae]y/, 'lightgrey'], [/gr[ae]y/, 'midgrey'], [/olive|khaki/, 'olive'], [/sage/, 'sage'], [/green/, 'green'], [/pink/, 'pink'], [/lilac|lavender/, 'lilac'], [/purple/, 'purple'], [/yellow/, 'yellow'], [/orange/, 'orange'], [/\bred\b/, 'red'], [/blue/, 'blue'], [/gold/, 'gold'], [/silver/, 'silver']];
  var RISES = [[/\b(super |ultra )?low[- ]?(rise|waist)/, 'low'], [/\b(super |ultra )?high[- ]?(rise|waist)/, 'high'], [/\bmid[- ]?(rise|waist)/, 'mid']];
  function first(list, s) { for (var i = 0; i < list.length; i++) if (list[i][0].test(s)) return list[i][1]; return null; }
  function guess(name) { var s = String(name || '').toLowerCase(); return { type: first(TYPES, s), color: first(COLORS, s), rise: first(RISES, s) || '' }; }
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
      var brand = String(d.publisher || '').slice(0, 60), g = guess(d.title), r = { brand: brand, name: tidy(d.title, brand), type: g.type, color: g.color, rise: g.rise, blob: null };
      if (!d.image || !d.image.url) return cb(null, r);
      picture(d.image.url, function (e2, b) { if (!e2) r.blob = b; cb(null, r); });
    });
  }
  return { guess: guess, link: link, tidy: tidy, lookup: lookup };
})();
