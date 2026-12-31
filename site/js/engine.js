/* Outfit engine. Plain ES5 on purpose: it must run in Safari on iOS 9. No DOM here. */
var Engine = (function () {
  'use strict';

  var COLORS = [
    // id, name, hex, family (n = neutral, otherwise hue in degrees)
    ['white', 'White', '#f7f7f5', 'n'], ['cream', 'Cream', '#efe6d2', 'n'],
    ['beige', 'Beige', '#d3c0a1', 'n'], ['camel', 'Camel', '#b98a55', 'n'],
    ['brown', 'Brown', '#64432e', 'n'], ['lightgrey', 'Light grey', '#c4c6c8', 'n'],
    ['midgrey', 'Grey', '#8c8e91', 'n'], ['grey', 'Charcoal', '#56595e', 'n'], ['black', 'Black', '#1b1b1d', 'n'],
    ['navy', 'Navy', '#212d4a', 'n'], ['denim', 'Denim blue', '#5b7ba0', 'n'],
    ['lightblue', 'Light blue', '#aec8e0', 210], ['blue', 'Blue', '#2f5fb3', 220],
    ['teal', 'Teal', '#1f6e75', 190], ['green', 'Green', '#2c5a40', 150], ['sage', 'Sage', '#9fae93', 100],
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
    { id: 'bag', name: 'Bags' }, { id: 'extra', name: 'Accessories' },
    { id: 'other', name: 'Underwear, swim and sleep' } // kept and counted, but never put in an outfit
  ];

  // id, name, category, warmth 1-5, dressiness 1-3, rain-ready. Ids are saved with the clothes, so never rename one.
  var TYPES = [
    ['tee', 'T-shirt', 'top', 1, 1],
    ['tank', 'Tank top', 'top', 1, 1],
    ['cami', 'Cami', 'top', 1, 2],
    ['croptop', 'Crop top', 'top', 1, 1],
    ['sportsbra', 'Sports bra', 'top', 1, 1],
    ['bralette', 'Bralette top', 'top', 1, 1],
    ['bandeau', 'Tube top or bandeau', 'top', 1, 1],
    ['halter', 'Halter top', 'top', 1, 2],
    ['corset', 'Corset top', 'top', 1, 3],
    ['bodysuit', 'Bodysuit', 'top', 1, 2],
    ['offshoulder', 'Off-shoulder top', 'top', 1, 2],
    ['sheertop', 'Mesh or sheer top', 'top', 1, 2],
    ['sporttop', 'Workout top', 'top', 1, 1],
    ['longsleeve', 'Long sleeve top', 'top', 2, 1],
    ['longtee', 'Long sleeve T-shirt', 'top', 2, 1],
    ['sleeveless', 'Sleeveless top', 'top', 1, 2],
    ['shirt', 'Button-up shirt', 'top', 2, 3],
    ['flannel', 'Flannel shirt', 'top', 3, 1],
    ['denimshirt', 'Denim shirt', 'top', 2, 1],
    ['linenshirt', 'Linen shirt', 'top', 1, 2],
    ['blouse', 'Blouse', 'top', 2, 3],
    ['tunic', 'Tunic', 'top', 2, 2],
    ['polo', 'Polo', 'top', 1, 2],
    ['fineknit', 'Fine knit top', 'top', 3, 2],
    ['turtleneck', 'Turtleneck', 'top', 3, 2],
    ['jeans', 'Straight jeans', 'bottom', 3, 1],
    ['slimjeans', 'Slim jeans', 'bottom', 3, 1],
    ['skinnyjeans', 'Skinny jeans', 'bottom', 3, 1],
    ['baggyjeans', 'Baggy jeans', 'bottom', 3, 1],
    ['widejeans', 'Wide leg jeans', 'bottom', 3, 1],
    ['barreljeans', 'Barrel jeans', 'bottom', 3, 1],
    ['momjeans', 'Mom jeans', 'bottom', 3, 1],
    ['boyfriendjeans', 'Boyfriend jeans', 'bottom', 3, 1],
    ['flarejeans', 'Flared jeans', 'bottom', 3, 1],
    ['bootcutjeans', 'Bootcut jeans', 'bottom', 3, 1],
    ['croppedjeans', 'Cropped jeans', 'bottom', 3, 1],
    ['trousers', 'Dress pants', 'bottom', 3, 3],
    ['widepants', 'Wide leg pants', 'bottom', 3, 2],
    ['linentrousers', 'Linen pants', 'bottom', 2, 2],
    ['chinos', 'Chinos', 'bottom', 3, 2],
    ['cargo', 'Cargo pants', 'bottom', 3, 1],
    ['leatherpants', 'Leather pants', 'bottom', 3, 2],
    ['leggings', 'Leggings', 'bottom', 2, 1],
    ['yogapants', 'Flared leggings', 'bottom', 2, 1],
    ['capris', 'Capris', 'bottom', 2, 1],
    ['joggers', 'Sweatpants or joggers', 'bottom', 3, 1],
    ['shorts', 'Casual shorts', 'bottom', 1, 1],
    ['denimshorts', 'Denim shorts', 'bottom', 1, 1],
    ['bikeshorts', 'Bike shorts', 'bottom', 1, 1],
    ['dressshorts', 'Tailored shorts', 'bottom', 1, 2],
    ['miniskirt', 'Mini skirt', 'bottom', 1, 2],
    ['skort', 'Skort or tennis skirt', 'bottom', 1, 1],
    ['denimskirt', 'Denim skirt', 'bottom', 2, 1],
    ['midiskirt', 'Midi skirt', 'bottom', 2, 3],
    ['pencilskirt', 'Pencil skirt', 'bottom', 2, 3],
    ['maxiskirt', 'Maxi skirt', 'bottom', 2, 2],
    ['summerdress', 'Sundress', 'dress', 1, 2],
    ['minidress', 'Mini dress', 'dress', 1, 2],
    ['dress', 'Midi dress', 'dress', 2, 3],
    ['maxidress', 'Maxi dress', 'dress', 2, 2],
    ['slipdress', 'Slip dress', 'dress', 1, 3],
    ['bodycon', 'Bodycon dress', 'dress', 1, 3],
    ['shirtdress', 'Shirt dress', 'dress', 2, 2],
    ['knitdress', 'Knit dress', 'dress', 4, 2],
    ['eveningdress', 'Evening dress', 'dress', 1, 3],
    ['jumpsuit', 'Jumpsuit', 'dress', 2, 2],
    ['romper', 'Romper', 'dress', 1, 1],
    ['overalls', 'Overalls', 'dress', 2, 1],
    ['unitard', 'Workout one-piece', 'dress', 1, 1],
    ['cardigan', 'Cardigan', 'layer', 3, 2],
    ['jumper', 'Sweater', 'layer', 4, 2],
    ['sweatshirt', 'Sweatshirt', 'layer', 3, 1],
    ['hoodie', 'Hoodie', 'layer', 3, 1],
    ['ziphoodie', 'Zip hoodie', 'layer', 3, 1],
    ['fleece', 'Fleece', 'layer', 4, 1],
    ['trackjacket', 'Track or workout jacket', 'layer', 2, 1],
    ['blazer', 'Blazer', 'layer', 3, 3],
    ['waistcoat', 'Vest', 'layer', 2, 3],
    ['knitvest', 'Sweater vest', 'layer', 2, 2],
    ['overshirt', 'Overshirt or shacket', 'layer', 3, 1],
    ['shrug', 'Shrug or bolero', 'layer', 2, 2],
    ['kimono', 'Kimono', 'layer', 1, 2],
    ['trench', 'Trench coat', 'coat', 3, 3, 1],
    ['woolcoat', 'Wool coat', 'coat', 5, 3],
    ['puffer', 'Puffer', 'coat', 5, 1],
    ['puffervest', 'Puffer vest', 'coat', 3, 1],
    ['parka', 'Parka', 'coat', 5, 1, 1],
    ['teddy', 'Teddy or shearling coat', 'coat', 5, 1],
    ['furcoat', 'Faux fur coat', 'coat', 5, 3],
    ['raincoat', 'Raincoat', 'coat', 2, 1, 1],
    ['windbreaker', 'Windbreaker', 'coat', 2, 1, 1],
    ['denimjacket', 'Denim jacket', 'coat', 3, 1],
    ['leatherjacket', 'Leather jacket', 'coat', 3, 2],
    ['suedejacket', 'Suede jacket', 'coat', 3, 2],
    ['bomber', 'Bomber jacket', 'coat', 3, 1],
    ['skijacket', 'Ski jacket', 'coat', 5, 1, 1],
    ['sneakers', 'Sneakers', 'shoes', 2, 1],
    ['runners', 'Running shoes', 'shoes', 2, 1],
    ['hightops', 'High-top sneakers', 'shoes', 2, 1],
    ['loafers', 'Loafers', 'shoes', 2, 3],
    ['oxfords', 'Oxfords', 'shoes', 2, 3],
    ['flats', 'Ballet flats', 'shoes', 1, 2],
    ['maryjanes', 'Mary Janes', 'shoes', 2, 2],
    ['heels', 'High heels', 'shoes', 1, 3],
    ['kittenheels', 'Kitten heels', 'shoes', 1, 3],
    ['sandals', 'Sandals', 'shoes', 1, 1],
    ['heeledsandals', 'Heeled sandals', 'shoes', 1, 3],
    ['wedges', 'Wedges', 'shoes', 1, 2],
    ['platforms', 'Platforms', 'shoes', 2, 2],
    ['mules', 'Mules or clogs', 'shoes', 1, 2],
    ['slides', 'Slides or flip-flops', 'shoes', 1, 1],
    ['ankleboots', 'Ankle boots', 'shoes', 4, 2],
    ['chelseaboots', 'Chelsea boots', 'shoes', 4, 2],
    ['combatboots', 'Combat boots', 'shoes', 4, 1],
    ['cowboyboots', 'Cowboy boots', 'shoes', 4, 2],
    ['tallboots', 'Knee-high boots', 'shoes', 4, 3],
    ['hikingboots', 'Hiking boots', 'shoes', 4, 1, 1],
    ['snowboots', 'Snow boots', 'shoes', 5, 1, 1],
    ['rainboots', 'Rain boots', 'shoes', 3, 1, 1],
    ['tote', 'Tote', 'bag', 1, 2],
    ['shoulderbag', 'Shoulder bag', 'bag', 1, 2],
    ['crossbody', 'Crossbody bag', 'bag', 1, 1],
    ['structuredbag', 'Structured handbag', 'bag', 1, 3],
    ['bucketbag', 'Bucket bag', 'bag', 1, 2],
    ['clutch', 'Clutch', 'bag', 1, 3],
    ['beltbag', 'Belt bag', 'bag', 1, 1],
    ['backpack', 'Backpack', 'bag', 1, 1],
    ['gymbag', 'Gym or duffel bag', 'bag', 1, 1],
    ['belt', 'Belt', 'extra', 1, 2],
    ['jewellery', 'Jewelry', 'extra', 1, 2],
    ['necklace', 'Necklace', 'extra', 1, 2],
    ['earrings', 'Earrings', 'extra', 1, 2],
    ['bracelet', 'Bracelet', 'extra', 1, 2],
    ['ring', 'Ring', 'extra', 1, 2],
    ['watch', 'Watch', 'extra', 1, 2],
    ['sunglasses', 'Sunglasses', 'extra', 1, 2],
    ['scarf', 'Warm scarf', 'extra', 4, 2],
    ['silkscarf', 'Silk scarf', 'extra', 1, 3],
    ['hat', 'Beanie', 'extra', 4, 1],
    ['cap', 'Baseball cap', 'extra', 1, 1],
    ['buckethat', 'Bucket hat', 'extra', 1, 1],
    ['sunhat', 'Sun hat', 'extra', 1, 2],
    ['gloves', 'Gloves', 'extra', 4, 2],
    ['hairpiece', 'Hair accessory', 'extra', 1, 1],
    ['bra', 'Everyday bra', 'other', 1, 1],
    ['straplessbra', 'Strapless bra', 'other', 1, 1],
    ['pushupbra', 'Push-up or lace bra', 'other', 1, 1],
    ['panties', 'Underwear', 'other', 1, 1],
    ['shapewear', 'Shapewear', 'other', 1, 1],
    ['thermals', 'Thermals', 'other', 3, 1],
    ['socks', 'Socks', 'other', 1, 1],
    ['tights', 'Tights', 'other', 2, 1],
    ['bikini', 'Bikini', 'other', 1, 1],
    ['swimsuit', 'One-piece swimsuit', 'other', 1, 1],
    ['coverup', 'Beach cover-up', 'other', 1, 1],
    ['pajamas', 'Pajamas', 'other', 2, 1],
    ['robe', 'Robe', 'other', 2, 1],
    ['slippers', 'Slippers', 'other', 2, 1]
  ].map(function (t) { return { id: t[0], name: t[1], cat: t[2], warmth: t[3], dressy: t[4], rain: !!t[5] }; });

  // Button-ups are a top of their own, or go open over another top. They are saved as tops, but get their own shelf in the app.
  var OPENS = words('shirt flannel denimshirt linenshirt'), BASE = words('tank cami'), SHELVES = CATS.slice(0, 1).concat([{ id: 'buttonup', name: 'Button-ups' }], CATS.slice(1));
  function opens(i) { return has(OPENS, i.type); }
  function shelf(i) { return opens(i) ? 'buttonup' : i.cat; }
  function base(i) { return has(BASE, i.type); }
  // Which place each piece of a look takes. A button-up with another top or a dress is the layer, unless there already is one.
  // Of two tops that are left, a tank or cami is the one underneath.
  function slots(items) {
    var o = {}, open = null, under = null, other = items.some(function (i) { return i.cat === 'dress'; }), layer = items.some(function (i) { return i.cat === 'layer'; }), tops = items.filter(function (i) { return i.cat === 'top'; }), rest;
    if (!layer && (other || tops.length > 1)) open = tops.filter(opens)[0] || null;
    rest = tops.filter(function (i) { return i !== open; });
    if (rest.length > 1) under = rest.filter(function (i) { return i.type === 'tank'; })[0] || rest.filter(base)[0] || null;
    items.forEach(function (i) { o[i === open ? 'layer' : i === under ? 'under' : i.cat] = i; }); return o;
  }

  var RISES = [{ id: 'low', name: 'Low rise' }, { id: 'mid', name: 'Mid rise' }, { id: 'high', name: 'High rise' }];

  var PATTERNS = [
    { id: 'solid', name: 'Plain' }, { id: 'stripe', name: 'Stripes' }, { id: 'check', name: 'Check' },
    { id: 'floral', name: 'Floral' }, { id: 'print', name: 'Print or logo' }
  ];

  function words(s) { return s.split(' '); }
  // Add an aesthetic by adding an entry here; the whole app reads from this list.
  var STYLES = [
    { id: 'minimal', name: 'Minimal', blurb: 'Clean lines, few colors, nothing extra', dressy: 2, accents: 0, colors: words('black white cream beige lightgrey midgrey grey navy'), patterns: words('solid'),
      types: words('tee tank sleeveless bodysuit shirt turtleneck fineknit longsleeve longtee trousers widepants jeans croppedjeans boyfriendjeans momjeans midiskirt dress slipdress knitdress blazer jumper woolcoat trench loafers sneakers ankleboots chelseaboots mules tote structuredbag') },
    { id: 'casual', name: 'Everyday casual', blurb: 'Easy pieces you reach for without thinking', dressy: 1.2, accents: 1, colors: words('black white cream beige lightgrey midgrey grey navy denim lightblue blue olive brown green burgundy teal'), patterns: words('solid stripe check floral print'),
      types: words('flannel denimshirt linenshirt tee tank sleeveless longsleeve longtee croptop jeans croppedjeans boyfriendjeans momjeans widejeans barreljeans baggyjeans skinnyjeans slimjeans flarejeans bootcutjeans chinos shorts denimshorts denimskirt joggers leggings summerdress overalls hoodie ziphoodie sweatshirt cardigan jumper overshirt denimjacket puffer bomber sneakers hightops sandals slides ankleboots crossbody tote backpack cap sunglasses') },
    { id: 'cleangirl', name: 'Clean girl', blurb: 'Fresh, polished basics in soft tones', dressy: 1.6, accents: 1, colors: words('white cream beige lightgrey midgrey lightblue pink denim brown gold sage'), patterns: words('solid stripe'),
      types: words('linenshirt tank sleeveless cami tee bodysuit longsleeve longtee croptop fineknit jeans croppedjeans boyfriendjeans momjeans widejeans barreljeans baggyjeans leggings yogapants linentrousers widepants trousers summerdress slipdress cardigan blazer hoodie sweatshirt trench sneakers flats sandals mules shoulderbag tote jewellery earrings necklace sunglasses') },
    { id: 'sporty', name: 'Sporty', blurb: 'Made to move, gym to street', dressy: 1, accents: 1, colors: words('black white midgrey grey lightgrey navy blue pink lilac sage red teal'), patterns: words('solid stripe print'),
      types: words('sportsbra sporttop tank sleeveless tee croptop leggings yogapants bikeshorts joggers shorts skort unitard trackjacket hoodie ziphoodie sweatshirt fleece windbreaker puffer puffervest sneakers runners slides gymbag beltbag backpack cap') },
    { id: 'streetwear', name: 'Streetwear', blurb: 'Baggy shapes, sneakers and graphics', dressy: 1, accents: 1, colors: words('black white midgrey grey lightgrey beige olive red blue brown denim'), patterns: words('solid stripe print check'),
      types: words('flannel denimshirt tee longsleeve longtee croptop bandeau widejeans barreljeans baggyjeans cargo joggers shorts denimshorts hoodie ziphoodie sweatshirt trackjacket overshirt bomber puffer leatherjacket sneakers hightops platforms combatboots crossbody beltbag backpack cap buckethat hat sunglasses') },
    { id: 'oldmoney', name: 'Old money', blurb: 'Knitwear, loafers and heritage colors', dressy: 2.5, accents: 1, colors: words('navy cream white camel beige brown green burgundy midgrey grey lightblue gold'), patterns: words('solid stripe check'),
      types: words('linenshirt shirt polo fineknit turtleneck blouse trousers widepants chinos linentrousers midiskirt pencilskirt dress shirtdress jumper cardigan knitvest blazer waistcoat woolcoat trench loafers flats tallboots oxfords structuredbag belt silkscarf jewellery watch earrings') },
    { id: 'tailored', name: 'Modern classic', blurb: 'Sharp tailoring for work and evenings', dressy: 3, accents: 1, colors: words('black navy midgrey grey white cream camel lightblue burgundy silver gold'), patterns: words('solid stripe check'),
      types: words('shirt blouse turtleneck fineknit bodysuit trousers widepants midiskirt pencilskirt dress jumpsuit blazer waistcoat woolcoat trench heels kittenheels loafers ankleboots oxfords structuredbag belt jewellery watch') },
    { id: 'office', name: 'Office', blurb: 'Work-ready without a full suit', dressy: 2.4, accents: 1, colors: words('black white cream beige lightgrey midgrey grey navy lightblue blue camel burgundy green pink'), patterns: words('solid stripe check floral print'),
      types: words('shirt blouse fineknit turtleneck polo tunic trousers widepants chinos midiskirt pencilskirt dress shirtdress knitdress jumpsuit blazer cardigan waistcoat knitvest woolcoat trench loafers flats kittenheels heels maryjanes oxfords ankleboots tote structuredbag belt watch') },
    { id: 'preppy', name: 'Preppy', blurb: 'Collars, pleats and stripes', dressy: 2, accents: 2, colors: words('navy white green red burgundy cream lightblue pink yellow camel'), patterns: words('solid stripe check'),
      types: words('linenshirt polo shirt fineknit chinos dressshorts skort miniskirt shirtdress knitvest cardigan jumper blazer woolcoat trench loafers maryjanes flats oxfords sneakers shoulderbag belt hairpiece') },
    { id: 'parisian', name: 'Parisian', blurb: 'Effortless, with one good detail', dressy: 2.2, accents: 1, colors: words('black white navy cream red camel midgrey grey denim beige'), patterns: words('solid stripe floral'),
      types: words('linenshirt tee longsleeve longtee shirt blouse fineknit turtleneck jeans croppedjeans boyfriendjeans momjeans flarejeans bootcutjeans trousers midiskirt miniskirt dress slipdress blazer cardigan trench woolcoat leatherjacket flats maryjanes kittenheels loafers ankleboots shoulderbag structuredbag silkscarf belt sunglasses') },
    { id: 'scandi', name: 'Scandi', blurb: 'Roomy shapes, soft neutrals, a pop of color', dressy: 1.8, accents: 1, colors: words('white cream beige lightgrey midgrey grey black lightblue sage pink lilac yellow brown teal'), patterns: words('solid stripe check'),
      types: words('linenshirt denimshirt tee shirt fineknit turtleneck longsleeve longtee widejeans barreljeans baggyjeans widepants maxiskirt midiskirt dress knitdress jumper cardigan overshirt blazer woolcoat puffer teddy trench sneakers mules chelseaboots loafers tote bucketbag scarf hat') },
    { id: 'coquette', name: 'Coquette', blurb: 'Bows, lace and soft pinks', dressy: 2, accents: 2, colors: words('pink white cream lilac lightblue red burgundy hotpink'), patterns: words('solid floral check'),
      types: words('cami bralette corset blouse croptop fineknit miniskirt skort minidress slipdress summerdress cardigan shrug furcoat flats maryjanes kittenheels heels shoulderbag hairpiece necklace earrings tights') },
    { id: 'romantic', name: 'Soft romantic', blurb: 'Florals and floaty layers', dressy: 2.1, accents: 2, colors: words('pink cream white lilac sage lightblue burgundy beige yellow green'), patterns: words('solid floral'),
      types: words('blouse offshoulder cami tunic midiskirt maxiskirt summerdress dress maxidress slipdress cardigan shrug kimono trench flats sandals heeledsandals maryjanes wedges bucketbag necklace earrings sunhat') },
    { id: 'boho', name: 'Boho', blurb: 'Earthy, loose and layered', dressy: 1.4, accents: 2, colors: words('brown camel cream beige olive orange burgundy white yellow green teal'), patterns: words('solid floral print'),
      types: words('linenshirt denimshirt tunic blouse offshoulder cami bralette halter linentrousers flarejeans bootcutjeans widepants maxiskirt denimshorts summerdress maxidress romper kimono cardigan suedejacket denimjacket sandals wedges cowboyboots ankleboots bucketbag tote belt necklace bracelet sunhat') },
    { id: 'coastal', name: 'Coastal', blurb: 'Linen, stripes and sea colors', dressy: 1.6, accents: 1, colors: words('white cream beige lightblue blue navy sage denim teal'), patterns: words('solid stripe'),
      types: words('linenshirt denimshirt tank sleeveless tee shirt blouse longsleeve longtee linentrousers widepants jeans croppedjeans boyfriendjeans momjeans shorts dressshorts summerdress maxidress shirtdress romper cardigan jumper overshirt sandals slides flats wedges sneakers tote sunhat sunglasses coverup') },
    { id: 'y2k', name: 'Y2K', blurb: 'Low-rise, shine and early 2000s fun', dressy: 1.4, accents: 3, colors: words('pink hotpink silver white black denim lightblue lilac red brown'), patterns: words('solid stripe check floral print'),
      types: words('croptop bandeau halter corset cami tank sleeveless tee sheertop flarejeans bootcutjeans widejeans barreljeans baggyjeans cargo capris denimskirt miniskirt denimshorts minidress ziphoodie trackjacket shrug puffer leatherjacket platforms heels kittenheels tallboots sneakers shoulderbag sunglasses belt') },
    { id: 'edgy', name: 'Edgy', blurb: 'Leather, black and hardware', dressy: 1.7, accents: 1, colors: words('black midgrey grey white silver burgundy red brown denim'), patterns: words('solid check print stripe'),
      types: words('flannel tee tank sleeveless bodysuit corset sheertop bodycon turtleneck skinnyjeans slimjeans leatherpants widejeans barreljeans baggyjeans cargo miniskirt slipdress minidress leatherjacket bomber blazer combatboots platforms ankleboots tallboots crossbody shoulderbag belt ring necklace sunglasses') },
    { id: 'nightout', name: 'Night out', blurb: 'Dressed up for dinner and drinks', dressy: 3, accents: 1, colors: words('black white silver gold red burgundy pink hotpink purple green cream'), patterns: words('solid print'),
      types: words('corset bodysuit halter cami bandeau offshoulder sheertop trousers leatherpants miniskirt midiskirt minidress slipdress bodycon eveningdress jumpsuit blazer leatherjacket furcoat heels heeledsandals kittenheels tallboots clutch shoulderbag jewellery earrings necklace bracelet') },
    { id: 'formal', name: 'Formal event', blurb: 'Weddings, galas and big occasions', dressy: 3, accents: 1, colors: words('black navy burgundy green silver gold red cream lilac lightblue pink teal'), patterns: words('solid floral'),
      types: words('blouse shirt trousers midiskirt maxiskirt slipdress eveningdress maxidress dress jumpsuit blazer waistcoat shrug woolcoat furcoat heels heeledsandals kittenheels clutch structuredbag jewellery earrings necklace bracelet watch') },
    { id: 'academia', name: 'Dark academia', blurb: 'Tweed, knits and library colors', dressy: 2.4, accents: 1, colors: words('brown burgundy green camel cream black midgrey grey navy beige'), patterns: words('solid stripe check'),
      types: words('shirt turtleneck fineknit blouse trousers chinos pencilskirt midiskirt miniskirt knitdress cardigan jumper knitvest blazer waistcoat woolcoat trench loafers oxfords maryjanes ankleboots tallboots structuredbag backpack belt scarf watch') },
    { id: 'cottage', name: 'Cottagecore', blurb: 'Gingham, puff sleeves and garden days', dressy: 1.6, accents: 2, colors: words('cream white sage green pink yellow brown beige lightblue red'), patterns: words('solid floral check'),
      types: words('flannel linenshirt blouse tunic offshoulder midiskirt maxiskirt summerdress dress maxidress overalls cardigan jumper knitvest flats maryjanes sandals rainboots ankleboots tote sunhat hairpiece') },
    { id: 'western', name: 'Western', blurb: 'Denim, suede and cowboy boots', dressy: 1.6, accents: 1, colors: words('denim brown camel white cream black beige red'), patterns: words('solid check print floral'),
      types: words('flannel denimshirt shirt tee tank sleeveless bodysuit halter jeans croppedjeans boyfriendjeans momjeans flarejeans bootcutjeans denimskirt denimshorts summerdress minidress denimjacket suedejacket leatherjacket overshirt cowboyboots ankleboots bucketbag shoulderbag belt') },
    { id: 'outdoor', name: 'Outdoorsy', blurb: 'Hikes, dog walks and bad weather', dressy: 1, accents: 2, colors: words('olive green brown beige black midgrey grey orange blue navy cream teal'), patterns: words('solid check stripe'),
      types: words('flannel sporttop tee longsleeve longtee sportsbra cargo leggings joggers shorts bikeshorts fleece hoodie ziphoodie overshirt trackjacket puffer puffervest parka windbreaker raincoat skijacket hikingboots runners snowboots rainboots backpack beltbag cap hat gloves') },
    { id: 'lounge', name: 'Cozy lounge', blurb: 'Soft things for slow days', dressy: 1, accents: 1, colors: words('cream beige lightgrey midgrey grey white pink brown black sage lilac'), patterns: words('solid stripe check'),
      types: words('flannel tank sleeveless tee longsleeve longtee bralette leggings yogapants joggers bikeshorts shorts knitdress hoodie ziphoodie sweatshirt cardigan jumper fleece teddy slides sneakers mules tote hat') }
  ];

  function index(list) { var m = {}, i; for (i = 0; i < list.length; i++) m[list[i].id] = list[i]; return m; }
  var colorById = index(COLORS), typeById = index(TYPES), styleById = index(STYLES);
  var AUTO = { id: 'auto', name: 'Decide for me', blurb: 'Picks the styles your clothes do best' }, OPEN = words('sandals heeledsandals wedges slides mules'), DELICATE = words('flats heels kittenheels maryjanes loafers');
  styleById.auto = AUTO;
  function has(list, x) { return !!list && list.indexOf(x) >= 0; }
  function color(id) { return colorById[id] || colorById.grey; }

  // ---------- reading colors from a photo ----------
  // Oklab: distances in it follow what the eye sees, so a grey with a hint of blue stays grey.
  function lab(r, g, b) {
    function f(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    r = f(r); g = f(g); b = f(b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function unlab(c) {
    var l = c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], m = c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], s = c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2]; l = l * l * l; m = m * m * m; s = s * s * s;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(function (v) {
      v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2);
    }).join('');
  }
  var labs = {}; // the same few shades are asked for thousands of times
  function hexLab(h) { var n; if (!labs[h]) { n = parseInt(h.slice(1), 16); labs[h] = lab(n >> 16, n >> 8 & 255, n & 255); } return labs[h]; }
  // One swatch cannot stand for a whole family, so each has more examples of what belongs to it.
  var MORE = {
    white: '#ffffff #e9e9e8 #dbdcd9', cream: '#ded9d2 #d9d2c8 #f5eedc #e8dcc0', beige: '#cdc3b8 #c8b698 #dccbb4 #b8a88f', camel: '#c19a6b #a87a45', brown: '#483f36 #352624 #4a2f20 #7a5238 #8b6f56 #3a2a22', lightgrey: '#d2d3d5 #b4b6b8',
    midgrey: '#9b9da0 #7b7d80', grey: '#45474b #67696d', black: '#0a0a0a #2a2a2c #353537', navy: '#364259 #1a2238 #2a3a66 #141c3a', denim: '#6f8db0 #46648a #8aa2bf #3b5070', lightblue: '#c5d9ec #9cc3e6 #87b5e0',
    blue: '#1f4fd0 #3f7fd6 #234a94 #2b8fd9', teal: '#2a8c8c #17545c #3fb0ac #57c4c4', green: '#1f7a4d #3a9d4a #1d3b2a #4f9a5f #5cb85c #14613b #7cc36a #3f6632 #4f7c3c #2a4526 #445a2c #c1e8a3 #a5e07a', sage: '#b5c2a9 #8a9c7e #a9cdb4 #bfe0c8 #7f9a86',
    olive: '#556b2f #55562f #7d7b48 #4b4a2a #8b8a5a', yellow: '#f5dc5a #d9a92b #f3e58c #fff04a', orange: '#f08a2c #b85a2e #e8805c #f7a35c', red: '#e0262d #a01c24 #d9473f', burgundy: '#4f1a27 #7b2338',
    pink: '#f6dde0 #e3a3ae #f2b6c6', hotpink: '#f0379a #c2307a #ee7fb0', lilac: '#d3c4e6 #a48cc4', purple: '#7a4fa3 #42285c #8b3fb0'
  }, anchors = [];
  COLORS.forEach(function (c) { if (MORE[c.id]) (c.hex + ' ' + MORE[c.id]).split(' ').forEach(function (h) { anchors.push({ id: c.id, c: hexLab(h) }); }); });
  function far(a, b, k) { var l = (a[0] - b[0]) * k, x = a[1] - b[1], y = a[2] - b[2]; return Math.sqrt(l * l + x * x + y * y); }
  function chroma(c) { return Math.sqrt(c[1] * c[1] + c[2] * c[2]); }
  function hueGap(a, b) { var d = Math.abs(Math.atan2(a[2], a[1]) - Math.atan2(b[2], b[1])) * 180 / Math.PI; return d > 180 ? 360 - d : d; }
  // The named family a color belongs to. type: blue jeans are denim, whatever the wash.
  function family(c, type) {
    var top = 9, id = 'grey', i, d; if (typeof c === 'string') c = hexLab(c);
    for (i = 0; i < anchors.length; i++) { d = far(c, anchors[i].c, 0.55); if (d < top) { top = d; id = anchors[i].id; } }
    // Very dark blue is navy, not black. That difference decides what it can be worn with.
    if (id === 'black' && c[2] < -0.0125 && c[0] > 0.15) id = 'navy';
    // Only denim is denim. A knit or a bag in that shade is simply blue or navy.
    if (id === 'denim' && type && !/jeans|denim|shirt|cap|tote/.test(type)) id = c[0] < 0.46 ? 'navy' : c[0] > 0.7 ? 'lightblue' : 'blue';
    return /jeans|denim/.test(type || '') && (/^(blue|lightblue|navy)$/.test(id) || /grey|black/.test(id) && c[2] < -0.012) ? 'denim' : id;
  }
  // d: RGBA pixels of a small copy of the photo. Groups them by color. The biggest group is the main color. A second one
  // only counts when it stands out and sits together in one place, so folds, shadows and stray specks are left out.
  function readColors(d, w, h, cut, type) {
    var m = cut ? 0 : 0.26, pts = [], at = new Int32Array(w * h).fill(-1), x, y, i, p, edge = [], back = null, groups = [], left, total;
    function solid(x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200; }
    function sweep(inner) {
      for (y = Math.floor(h * m); y < h * (1 - m); y++) for (x = Math.floor(w * m); x < w * (1 - m); x++) {
        if (!solid(x, y) || inner && cut && !(solid(x - 2, y) && solid(x + 2, y) && solid(x, y - 2) && solid(x, y + 2))) continue;
        i = (y * w + x) * 4; at[y * w + x] = pts.length; pts.push({ c: lab(d[i], d[i + 1], d[i + 2]), g: -1, x: x, y: y });
      }
    }
    sweep(true); if (pts.length < 40) { pts = []; at.fill(-1); sweep(false); } if (!pts.length) return null; total = pts.length;
    if (!cut) {
      for (x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x); for (y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
      edge = edge.map(function (e) { return lab(d[e * 4], d[e * 4 + 1], d[e * 4 + 2]); }); back = [0, 1, 2].map(function (k) { return edge.map(function (e) { return e[k]; }).sort(function (a, b) { return a - b; })[edge.length >> 1]; });
    }
    for (left = total; groups.length < 7 && left > total * 0.008;) {
      var bins = {}, k, topK = null, c, n, s, turn;
      pts.forEach(function (p) { if (p.g >= 0) return; k = Math.round(p.c[0] / 0.12) + ',' + Math.round(p.c[1] / 0.03) + ',' + Math.round(p.c[2] / 0.03); var b = bins[k] = bins[k] || [0, 0, 0, 0]; b[0]++; b[1] += p.c[0]; b[2] += p.c[1]; b[3] += p.c[2]; if (!topK || b[0] > bins[topK][0]) topK = k; });
      c = [1, 2, 3].map(function (j) { return bins[topK][j] / bins[topK][0]; });
      for (turn = 0; turn < 4; turn++) { s = [0, 0, 0]; n = 0; pts.forEach(function (p) { if (p.g < 0 && far(p.c, c, 0.4) < 0.06) { n++; s[0] += p.c[0]; s[1] += p.c[1]; s[2] += p.c[2]; } }); if (n) c = [s[0] / n, s[1] / n, s[2] / n]; }
      n = 0; pts.forEach(function (p) { if (p.g < 0 && far(p.c, c, 0.4) < 0.075) { p.g = groups.length; n++; } }); if (!n) break;
      left -= n; groups.push({ i: groups.length, c: c, n: n });
    }
    // Folds make light fabric look darker than it is, so there the brighter part of the group gives the shade.
    groups.forEach(function (g) { var l = pts.filter(function (p) { return p.g === g.i; }).map(function (p) { return p.c[0]; }).sort(function (a, b) { return a - b; }); var mid = l[l.length >> 1]; g.c = [l[Math.floor(l.length * (0.55 + 0.27 * Math.max(0, Math.min(1, (mid - 0.45) / 0.3))))], g.c[1], g.c[2]]; g.id = family(g.c, type); g.share = g.n / total; });
    groups.sort(function (a, b) { return b.n - a.n; });
    var main = groups[0], acc = null, best = 0;
    if (back && groups[1] && far(main.c, back, 0.6) < 0.06 && groups[1].share > 0.2) main = groups[1];
    // White soles and laces take up a lot of a shoe, but the rest of it is what color the shoe is.
    if (/sneakers|hightops|runners/.test(type || '') && main.id === 'white' && groups[1] && groups[1].share > 0.28 && groups[1].id !== 'white') main = groups[1];
    groups.forEach(function (g) {
      if (g === main || g.id === main.id || back && far(g.c, back, 0.6) < 0.09) return;
      var v = chroma(g.c), vivid = v > 0.085, own = chroma(main.c), close = 0, need, q, a, b;
      if (own > 0.035 && v > 0.02 && hueGap(g.c, main.c) < 28) return; // the same color in shade or in light
      if (!vivid && (g.share < 0.14 || Math.abs(g.c[0] - main.c[0]) < 0.22 && far(g.c, main.c, 0) < 0.07)) return;
      need = vivid ? 0.008 : 0.14;
      pts.forEach(function (p) { if (p.g !== g.i) return; q = 0; for (b = -1; b < 2; b++) for (a = -1; a < 2; a++) if ((a || b) && p.x + a >= 0 && p.x + a < w && p.y + b >= 0 && p.y + b < h) { i = at[(p.y + b) * w + p.x + a]; if (i >= 0 && pts[i].g === g.i) q++; } if (q >= 3) close++; });
      if (close / total < need) return;
      q = Math.sqrt(g.share) * (vivid ? 0.5 + v * 6 : 0.6); if (q > best) { best = q; acc = g; }
    });
    return { color: main.id, hex: unlab(main.c), accent: acc ? acc.id : '', ahex: acc ? unlab(acc.c) : '' };
  }

  // Colors that one piece picks up from another: red laces with a red logo, or with a red tee.
  // Every accent of a piece: the first one (read from the photo or picked) and up to two more the owner added.
  function accs(p) { var l = p.accent ? [p.accent] : []; (p.more || []).forEach(function (m) { if (m && m !== p.color && l.indexOf(m) < 0 && l.length < 3) l.push(m); }); return l; }
  function echoes(items) {
    var out = [], i, j, a, b;
    function add(id, x, y) { if (id && (!color(id).neutral || id === 'gold' || id === 'silver') && !out.some(function (e) { return e.id === id; })) out.push({ id: id, a: x, b: y }); }
    for (i = 0; i < items.length; i++) for (j = i + 1; j < items.length; j++) { a = items[i]; b = items[j]; accs(a).forEach(function (x) { if (x === b.color || accs(b).indexOf(x) >= 0) add(x, a, b); }); accs(b).forEach(function (x) { if (x === a.color) add(x, b, a); }); }
    return out;
  }

  // How well one piece suits a style. Roughly -5 to +7.
  function styleScore(item, style) {
    var t = typeById[item.type] || {}, s = 0;
    if (has(style.colors, item.color)) s += 1.5;
    else s -= color(item.color).neutral ? 0.5 : 2;
    s += has(style.types, item.type) ? 1.5 : -0.5;
    if (!has(style.patterns, item.pattern || 'solid')) s -= 1.5;
    s -= Math.abs((item.dressy || t.dressy || 2) - style.dressy) * 0.8;
    // What the owner says beats what the rules guess.
    if (item.styles && item.styles.length) s += has(item.styles, style.id) ? 3 : t.cat === 'coat' ? -1.5 : -3; // the weather decides about coats
    return s;
  }

  // extra: a nudge per style, from the photo reader.
  function suggestStyles(item, extra) {
    var bare = { type: item.type, color: item.color, pattern: item.pattern, dressy: item.dressy };
    return STYLES.map(function (s) { return { id: s.id, n: styleScore(bare, s) + (extra && extra[s.id] || 0) }; }).sort(function (a, b) { return b.n - a.n; }).filter(function (s, i) { return i < 7 && (s.n >= 1.6 || i < 2); }).map(function (s) { return s.id; });
  }
  // Pieces labelled when there were only four styles get their place in the newer ones.
  var FIRST = words('minimal cleangirl oldmoney tailored');
  function upgrade(item) {
    // The measured shade is kept with the piece, so its color name follows when the reading gets better. Colors chosen by the owner stay.
    if (item.hex && !/m/.test(item.mine || '')) { item.color = family(item.hex, item.type); if (item.accent === item.color) item.accent = item.ahex = ''; }
    if (item.sv === 2) return item; item.styles = (item.styles || []).concat(suggestStyles(item).filter(function (s) { return FIRST.indexOf(s) < 0; })); item.sv = 2; return item;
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
    // Bare legs in real cold, or heavy legs in real heat, are wrong in every style.
    return -(d < 0 ? 1.8 : 1.3) * Math.abs(d) - (feels < 10 && warmth < 2 ? 16 : 0) - (feels >= 26 && warmth >= 3 ? 3 : 0);
  }

  function shoeScore(shoe, ctx) {
    var s = 0, open = has(OPEN, shoe.type);
    if (ctx.feels < 16 && open) s -= ctx.feels < 12 ? 16 : 7;
    if (ctx.feels < 8) s += (shoe.warmth - 3) * (ctx.feels < 3 ? 2 : 1.2);
    if (ctx.feels > 22) s -= shoe.warmth >= 3 ? 14 : (shoe.warmth - 1.5) * 1.3;
    if (ctx.rain || ctx.snow) {
      if (shoe.rain) s += 3;
      else if (open || has(DELICATE, shoe.type)) s -= 4;
      else if (shoe.warmth >= 4) s += 1;
      if (ctx.snow && shoe.warmth >= 4) s += 1.5;
    } else if (shoe.type === 'rainboots') s -= 5;
    return s;
  }

  // Shoes that look wrong with a shape, whatever the style. The owner does not want knee-high boots with any jeans.
  var GYM = 'joggers leggings yogapants bikeshorts unitard', SMART = 'trousers pencilskirt midiskirt eveningdress slipdress bodycon', MISFIT = {
    tallboots: words('jeans slimjeans skinnyjeans baggyjeans widejeans barreljeans momjeans boyfriendjeans flarejeans bootcutjeans croppedjeans trousers widepants linentrousers chinos cargo leatherpants yogapants capris joggers bikeshorts jumpsuit overalls unitard'),
    heels: words(GYM + ' cargo'), kittenheels: words(GYM + ' cargo'), heeledsandals: words(GYM + ' cargo'), wedges: words(GYM + ' cargo'),
    loafers: words('yogapants bikeshorts unitard joggers'), oxfords: words(GYM), maryjanes: words('joggers bikeshorts unitard'), cowboyboots: words(GYM + ' capris'),
    runners: words(SMART + ' dress dressshorts'), slides: words(SMART + ' dressshorts'), hikingboots: words(SMART + ' dress minidress maxidress maxiskirt miniskirt dressshorts')
  };
  function misfit(shoe, legs) { return !!shoe && !!legs && has(MISFIT[shoe.type], legs.type); }

  // ---------- shape and balance ----------
  // Volume in one half, something closer to the body in the other. Shoes in proportion to the leg. Nothing long under something short.
  var LOOSE = words('baggyjeans barreljeans boyfriendjeans momjeans widejeans widepants linentrousers cargo joggers maxiskirt'),
    NEAT = words('cami tank croptop bodysuit corset bandeau halter fineknit turtleneck sheertop sporttop offshoulder longsleeve'), BULKY = words('jumper hoodie sweatshirt'), COVERS = words('jumper hoodie sweatshirt ziphoodie fleece cardigan knitvest trackjacket'),
    SLIM = words('skinnyjeans leggings bikeshorts'), TINY = words('croptop bandeau corset bralette sportsbra halter cami'),
    DAINTY = words('heels kittenheels heeledsandals flats'), CHUNKY = words('platforms combatboots snowboots hikingboots'), SPORTY = words('hightops runners slides platforms'),
    SMARTLEG = words('trousers widepants linentrousers dressshorts pencilskirt midiskirt'), UNDER = words('tee tank sleeveless cami croptop bodysuit bandeau halter bralette longsleeve longtee fineknit turtleneck sporttop'), SHORT = words('bomber denimjacket leatherjacket suedejacket trackjacket puffer windbreaker puffervest');
  function light(p) { return p.hex ? hexLab(p.hex)[0] : hexLab(color(p.color).hex)[0]; }
  function isDenim(p) { return p.color === 'denim'; }
  function shapeScore(o, ctx) {
    var s = 0, b = o.bottom, t = o.top, sh = o.shoes, l = o.layer, c = o.coat, jean = b || o.dress, list;
    if (b && t) {
      if (has(LOOSE, b.type)) s += has(NEAT, t.type) ? 1.4 : /^(shirt|flannel|denimshirt|linenshirt|blouse|polo)$/.test(t.type) ? 1.1 : t.type === 'tee' ? 0.3 : -0.4; // a shirt can be half tucked
      if (has(SLIM, b.type)) s += has(TINY, t.type) && !l ? -1.2 : has(NEAT, t.type) ? 0 : 0.8;
      if (b.type === 'linentrousers' && ctx.feels < 15) s -= 4;
      if (/^(trousers|widepants)$/.test(b.type) && ctx.feels < 24 && has(TINY, t.type) && !l && !c) s -= 1;
    }
    if (b && l && has(BULKY, l.type) && has(LOOSE, b.type)) s -= 0.7;
    if (l && t) {
      if (l.type === 'cardigan' && /^(shirt|flannel|denimshirt|linenshirt)$/.test(t.type)) s -= 10; // two rows of buttons on top of each other
      if (has(COVERS, l.type) && /sheertop|corset|bandeau|halter|offshoulder/.test(t.type)) s -= 10; // a top that is there to be seen is never hidden under a knit
      else if (has(BULKY, l.type) && t.type === 'croptop') s -= 2;
      if (l.type === 'blazer' && has(NEAT, t.type)) s += 0.6;
      if (/vest|waistcoat/.test(l.type)) s += /shirt|longsleeve|longtee|turtleneck|tee|blouse/.test(t.type) ? 0.8 : -1;
      if (/overshirt|denimjacket/.test(l.type) && opens(t)) s -= 1.5;
      if (opens(l)) {
        if (!has(UNDER, t.type)) s -= 7; // open over something plain and close, never over another collar
        else if (/^(shirt|linenshirt)$/.test(l.type) && /turtleneck|fineknit|longsleeve|longtee/.test(t.type)) s -= t.type === 'longsleeve' ? 2.5 : 5; // a crisp shirt goes open over a tee or tank; knits go over the shirt
        else if (l.type === 'shirt' && l.dressy > 2) s -= 1; // a dress shirt looks best buttoned
      }
    }
    if (l && opens(l)) {
      if (o.dress) s -= o.dress.dressy > 2 || o.dress.warmth > 2 || /shirtdress|jumpsuit|overalls|unitard/.test(o.dress.type) ? 8 : 0.5;
      if (b && has(SMARTLEG, b.type) && l.type === 'flannel') s -= 1.5;
      if (c && has(SHORT, c.type)) s -= 1.5; // it hangs out below
    }
    if (sh && has(OPEN, sh.type)) { if (l && l.warmth >= 4) s -= 3; else if (ctx.feels < 22 && (c || l && !opens(l) && l.warmth >= 3)) s -= 2.5; } // bare feet under a hoodie or a coat
    if (l && c) {
      if (/blazer|kimono|tunic/.test(l.type) && has(SHORT, c.type)) s -= 8; // the blazer hangs out below
      if (/denimjacket|leatherjacket|overshirt|bomber|trackjacket|fleece/.test(l.type) && has(SHORT, c.type)) s -= 4;
      if ((has(BULKY, l.type) || l.type === 'cardigan') && /denimjacket|leatherjacket|bomber/.test(c.type)) s -= 1.5;
    }
    if (c && b && /woolcoat|trench/.test(c.type) && /joggers|bikeshorts|cargo/.test(b.type)) s -= 1;
    // Lengths: a short jacket over a long skirt or dress or a wide leg, a long coat over a short hem. A hem is clearly longer or clearly shorter than the coat.
    if (c && has(SHORT, c.type) && jean && (/maxiskirt|midiskirt|maxidress|^dress$|slipdress|knitdress/.test(jean.type) || has(LOOSE, jean.type))) s += 0.5;
    if (c && /woolcoat|trench|teddy|furcoat/.test(c.type) && jean && /miniskirt|skort|minidress|denimskirt|bodycon|shorts/.test(jean.type)) s += 0.4;
    // Textures: one soft or shiny piece against a rough one; never leather on leather.
    if (c && b && c.type === 'leatherjacket' && b.type === 'leatherpants') s -= 3;
    if (jean && /slipdress|midiskirt|maxiskirt|summerdress/.test(jean.type) && (l && /jumper|cardigan/.test(l.type) || c && /leatherjacket|denimjacket/.test(c.type))) s += 0.6;
    if (t && b && /cami|bodysuit|sheertop|blouse|corset/.test(t.type) && /jeans$/.test(b.type)) s += 0.3; // a dressy top is relaxed by denim
    if (sh && jean) {
      if (/baggyjeans|cargo|boyfriendjeans/.test(jean.type) && has(DAINTY, sh.type)) s -= 1.4;
      if (jean.type === 'barreljeans' && has(CHUNKY, sh.type)) s -= 1.4;
      // Stylists' shoe advice per cut (researched 2026-12-30): a wide or flared leg wants a sleek or heeled shoe, a straight or baggy leg no heavy boot.
      if (/^(widejeans|flarejeans|bootcutjeans)$/.test(jean.type)) s += /ankleboots|heels|kittenheels|heeledsandals|flats|loafers|platforms|chelseaboots/.test(sh.type) ? 0.7 : /combatboots|snowboots|hikingboots|slides/.test(sh.type) ? -0.8 : 0;
      if (/^(jeans|slimjeans|baggyjeans|momjeans)$/.test(jean.type)) s += /combatboots|snowboots|hikingboots/.test(sh.type) ? -0.8 : jean.type !== 'baggyjeans' && /ankleboots|kittenheels|flats|loafers|sneakers|maryjanes/.test(sh.type) ? 0.4 : 0;
      if (jean.type === 'croppedjeans' && /ankleboots|loafers|flats|maryjanes/.test(sh.type)) s += 0.7;
      if (has(LOOSE, jean.type) && /jeans|cargo/.test(jean.type) && /sneakers|hightops/.test(sh.type)) s += 0.6;
      if (has(SMARTLEG, jean.type)) s += has(SPORTY, sh.type) ? -3 : /loafers|oxfords|heels|ankleboots|maryjanes|flats|chelseaboots|heeledsandals/.test(sh.type) ? 0.7 : 0;
    }
    // Two denim pieces need clearly different washes.
    list = pieces(o).filter(isDenim); if (list.length > 2) s -= 6; else if (list.length === 2) s -= Math.abs(light(list[0]) - light(list[1])) < 0.17 ? 2.5 : 0.5;
    // Shoes that repeat a color from the outfit tie it together.
    if (sh && [t, b, l, c, o.dress].some(function (p) { return p && p.color === sh.color; })) s += 0.6;
    return s;
  }

  // Which colors go together. Two real colors only pair up when they are listed here; anything else is a clash.
  var FRIENDS = pairs('blue lightblue, lightblue pink, lightblue burgundy, lightblue lilac, lightblue olive, lightblue yellow, lightblue teal, green pink, green sage, green olive, sage pink, sage lilac, sage burgundy, sage olive, olive burgundy, olive orange, olive pink, olive yellow, pink red, pink burgundy, pink hotpink, pink lilac, pink purple, pink teal, lightblue red, red burgundy, lilac purple, orange yellow, orange burgundy');
  // Neutrals that do not go with everything. CLASH is ruled out like two clashing colors, WEAK only loses to a better match.
  var CLASH = pairs('black navy, black brown, black teal, brown purple, brown hotpink, brown black, navy purple, navy teal, denim teal, denim blue, camel hotpink, camel purple, grey brown'),
    WEAK = pairs('black purple, black green, navy blue, navy green, navy denim, denim green, denim purple, denim lightblue, brown red, brown lilac, brown midgrey, camel yellow, camel pink, camel orange, grey camel, grey navy, midgrey olive, midgrey camel'),
    // Pairings that are known to look good together (the owner's color charts, 2026-12-30): a small plus.
    GOOD = pairs('brown blue, brown lightblue, brown pink, brown olive, brown sage, brown burgundy, brown navy, brown beige, brown white, brown cream, burgundy grey, burgundy midgrey, burgundy lightgrey, burgundy cream, burgundy white, burgundy black, burgundy beige, burgundy camel, burgundy lightblue, yellow grey, yellow midgrey, yellow black, yellow beige, navy pink, navy sage, navy camel, navy beige, navy cream, navy white, navy lightblue, navy olive, camel olive, camel sage, camel blue, camel cream, camel white, camel black, beige olive, beige pink, beige hotpink, beige lightblue, beige black, beige midgrey, olive white, sage grey, sage midgrey, sage white, sage beige, blue midgrey, orange cream, lightblue white, lightblue pink, black white, purple midgrey, purple lightgrey, purple grey');
  function pairs(s) { var m = {}; s.split(', ').forEach(function (p) { p = p.split(' '); m[p[0] + ' ' + p[1]] = m[p[1] + ' ' + p[0]] = 1; }); return m; }
  // 2: clash, 1: not the best match, 0: fine
  // tone: how light the darkest piece of a color is, 0 to 1. Black goes with blue as long as the blue is clearly blue, so not with near-black navy.
  function clash(a, b, tone) {
    var k = a + ' ' + b, t; if (a === b) return 0;
    if (/^black (navy|denim)$|^(navy|denim) black$/.test(k)) { a = a === 'black' ? b : a; t = tone && tone[a] != null ? tone[a] : hexLab(color(a).hex)[0]; return a === 'navy' ? (t < 0.36 ? 2 : 1) : t < 0.36 ? 1 : 0; }
    if (!color(a).neutral && !color(b).neutral) return FRIENDS[k] ? 0 : 2;
    return CLASH[k] ? 2 : WEAK[k] ? 1 : 0;
  }

  function colorScore(items) {
    var accents = [], patterned = 0, ids = {}, count = 0, s = 0, i, j, d, c, bad = 0, weak = 0, all, tone = {};
    for (i = 0; i < items.length; i++) {
      c = color(items[i].color); tone[c.id] = Math.min(tone[c.id] == null ? 1 : tone[c.id], light(items[i]));
      if (!ids[c.id]) { ids[c.id] = 1; count++; if (!c.neutral) accents.push(c); }
      if (items[i].pattern && items[i].pattern !== 'solid') patterned++;
    }
    if (accents.length === 0) s += 1;
    else if (accents.length === 1) s += 1.4;
    else s += accents.length === 2 ? 0.3 : -2.5;
    all = Object.keys(ids);
    for (i = 0; i < all.length; i++) for (j = i + 1; j < all.length; j++) { d = clash(all[i], all[j], tone); if (d === 2) bad++; else if (d) weak++; }
    if (accents.length > 2) bad++; // three real colors at once is too much, even when each pair works
    s -= bad * 4 + weak * 0.9;
    if (!bad) { d = 0; for (i = 0; i < all.length; i++) for (j = i + 1; j < all.length; j++) if (GOOD[all[i] + ' ' + all[j]]) d++; s += Math.min(2, d) * 0.45; }
    if (count > 3) s -= (count - 3) * 0.7;
    // One color from head to toe works when the shades differ; neutrals of one family (creams to browns, or greys to black) read as tonal.
    if (count === 1 && items.length > 2) { d = items.map(light); if (Math.max.apply(null, d) - Math.min.apply(null, d) < 0.12) s -= 0.4; }
    if (count > 1 && !accents.length && (all.every(function (k) { return /^(white|cream|beige|camel|brown)$/.test(k); }) || all.every(function (k) { return /^(white|lightgrey|midgrey|grey|black)$/.test(k); }))) s += 0.5;
    if (patterned > 1) s -= (patterned - 1) * 2.2;
    s += Math.min(2, echoes(items).length) * 1.3;
    function metal(m) { return items.some(function (p) { return p.color === m || accs(p).indexOf(m) >= 0; }); }
    if (metal('gold') && metal('silver')) s -= 0.6; // a gold buckle with silver hoops looks unplanned
    // An accent that nothing else picks up is fine with neutrals, but not next to a clashing color.
    items.forEach(function (p) {
      accs(p).forEach(function (x) { var a = color(x); if (a.neutral || ids[a.id]) return;
      if (accents.some(function (x) { d = Math.abs(x.hue - a.hue); if (d > 180) d = 360 - d; return d > 40 && d < 150 && x.id !== color(p.color).id; })) s -= 0.5; });
    });
    return { score: s, accents: accents, patterned: patterned, count: count, ids: ids, bad: bad };
  }

  function rng(seed) {
    var x = (seed || 1) % 2147483647; if (x <= 0) x += 2147483646;
    return function () { x = x * 16807 % 2147483647; return (x - 1) / 2147483646; };
  }

  function byScore(a, b) { return b.score - a.score; }
  function hot(ctx) { return ctx.feels >= 24; }

  function upperWarmth(o) {
    return ((o.top || o.dress).warmth) + (o.under ? o.under.warmth : 0) + (o.layer ? o.layer.warmth : 0) + (o.coat ? o.coat.warmth : 0);
  }

  function scoreCore(o, ctx, style) {
    var list = pieces(o), s = 0, d, c, i, dress;
    for (i = 0; i < list.length; i++) s += list[i]._s;
    s = s / list.length * 2; // average, so extra layers are not rewarded for existing
    d = upperWarmth(o) - warmthTarget(ctx.feels);
    if (Math.abs(d) > 0.7) s -= (Math.abs(d) - 0.7) * (d < 0 ? 1.5 : 1.7);
    if (ctx.feels > 22) s -= Math.max(0, (o.top || o.dress).warmth - 2) * 14;
    if (ctx.feels > 21 && o.layer && o.layer.warmth >= 4) s -= 5;
    if (ctx.feels >= 24) { if (o.layer && !opens(o.layer)) s -= 6; if (o.top && /longsleeve|longtee|turtleneck|fineknit/.test(o.top.type)) s -= 3; } // no knit over the top and no long sleeves in real heat, when there is a choice
    s += legScore(o.dress ? o.dress.warmth : o.bottom.warmth, ctx.feels);
    if (ctx.rain || ctx.snow) s += o.coat ? (o.coat.rain ? 3.5 : -1) : -1.5;
    if (o.coat && o.coat.type === 'raincoat' && !ctx.rain && !ctx.snow) s -= 2;
    // A coat outdoors and one layer indoors beats two heavy layers with no coat.
    if (ctx.feels < 9 && !o.coat) s -= 6;
    if (ctx.feels > 21 && o.coat && !ctx.rain && !ctx.snow) s -= 5;
    c = colorScore(list);
    s += c.score * 1.3;
    if (c.accents.length > style.accents) s -= (c.accents.length - style.accents) * 0.8;
    // A shirt, a blazer or a good coat goes with jeans as well as with dress pants.
    dress = list.map(function (p) { return p.dressy > 2 && /^(shirt|blazer|loafers|heels|heeledsandals|kittenheels|woolcoat|trench|tallboots)$/.test(p.type) ? 2 : p.dressy; });
    s -= Math.max(0, Math.max.apply(null, dress) - Math.min.apply(null, dress) - 1) * 2;
    s += shapeScore(o, ctx);
    return s;
  }

  function pieces(o) {
    return ['coat', 'layer', 'top', 'under', 'dress', 'bottom', 'shoes', 'bag', 'extra']
      .map(function (k) { return o[k]; }).filter(function (x) { return !!x; });
  }

  function piece(raw) {
    var t = typeById[raw.type] || {};
    return { id: raw.id, cat: raw.cat, type: raw.type, color: raw.color, hex: raw.hex, accent: raw.accent, more: raw.more, pattern: raw.pattern, sheer: raw.sheer, warmth: raw.warmth || t.warmth || 2, dressy: raw.dressy || t.dressy || 2, rain: !!raw.rain, raw: raw };
  }
  // Returns { outfits: [{ items, score, reasons }], missing: [text] }
  function suggest(items, ctx, styleId, opts) {
    opts = opts || {};
    if (styleId === 'auto') return decide(items, ctx, opts);
    var style = styleById[styleId] || STYLES[0], rand = rng(opts.seed || 1), jitter = opts.jitter == null ? 1.8 : opts.jitter;
    var now = opts.now || Date.now(), n = opts.count || 3, by = {}, must = null, bases = [], cores = [], full = [], out = [], used = opts.bags || {};
    CATS.forEach(function (c) { by[c.id] = []; });
    items.forEach(function (raw) {
      if ((opts.rest && opts.rest[raw.id] && raw.id !== opts.mustId) || !by[raw.cat]) return; // worn this week
      var p = piece(raw);
      p._s = styleScore(raw, style) + (rand() - 0.5) * jitter * 2;
      if (raw.fav) p._s += 0.5;
      if (opts.bonus && opts.bonus[raw.id]) p._s += opts.bonus[raw.id];
      if (raw.lastWorn && now - raw.lastWorn < 4 * 864e5 && (p.cat === 'top' || p.cat === 'dress')) p._s -= 2;
      by[p.cat].push(p);
      if (raw.id === opts.mustId) must = p;
    });
    // A look for an occasion is made from pieces that belong to it. Others only step in when the weather or an empty shelf asks for it.
    function fits(p) { return must && p.id === must.id || !(p.raw.styles && p.raw.styles.length) || has(p.raw.styles, style.id); }
    ['layer', 'extra'].forEach(function (k) { if (by[k].some(fits)) by[k] = by[k].filter(fits); });
    // No layer belongs to the occasion: a dressed-up look then goes without one and the coat does the warming. Elsewhere one may step in, as a last choice.
    if (!by.layer.some(fits)) { if (style.dressy >= 2.5) by.layer = by.layer.filter(function (p) { return must && p.id === must.id; }); else by.layer.forEach(function (p) { p._s -= 4; }); }
    if (!ctx.rain && !ctx.snow && by.coat.some(function (p) { return fits(p) && (ctx.feels >= 9 || p.warmth >= 4); })) by.coat = by.coat.filter(fits);
    // The same button-ups once more, worn open as a layer.
    var open = by.top.filter(function (p) { return opens(p) && (fits(p) || !by.top.some(function (q) { return opens(q) && fits(q); })); }).map(function (p) { var q = {}, k; for (k in p) q[k] = p[k]; q.cat = 'layer'; return q; }), both = must && opens(must), tops = by.top;
    if (must) {
      by[must.cat] = [must];
      if (must.cat === 'dress') { by.top = []; by.bottom = []; }
      if (must.cat === 'top' || must.cat === 'bottom') by.dress = [];
      if (both) { by.top = tops; open = open.filter(function (p) { return p.id === must.id; }); }
      else if (must.cat === 'layer') open = [];
    }

    var missing = gaps(by, ctx, must);
    // Pairs the owner saved or wore count for a look, pairs from looks that were turned down count against it.
    function liked(o) {
      var l = pieces(o), s = 0, i, j; if (!opts.pairs) return 0;
      for (i = 0; i < l.length; i++) for (j = i + 1; j < l.length; j++) s += opts.pairs[l[i].id < l[j].id ? l[i].id + '|' + l[j].id : l[j].id + '|' + l[i].id] || 0;
      return Math.max(-8, Math.min(3, s));
    }
    function addBase(o) {
      var list = pieces(o), s = 0;
      list.forEach(function (p) { s += p._s; });
      s = s / list.length * 2 + colorScore(list).score + (style.id === 'nightout' && list.some(function (p) { return p.color === 'purple'; }) && list.some(function (p) { return /grey$/.test(p.color); }) ? -4 : 0) + legScore((o.dress || o.bottom).warmth, ctx.feels) + shapeScore(o, ctx);
      if (hot(ctx)) s -= Math.max(0, (o.top || o.dress).warmth - 2) * 14;
      if (must && misfit(must, o.dress || o.bottom)) s -= 30; // building around these shoes: start from clothes that suit them
      bases.push({ o: o, score: s });
    }
    by.top.forEach(function (t) { by.bottom.forEach(function (b) { addBase({ top: t, bottom: b }); }); });
    by.dress.forEach(function (d) { addBase({ dress: d }); });
    bases.sort(byScore);
    // Built around a button-up: some looks with it as the top, some with it open over another top.
    if (both) bases = bases.filter(function (b) { return b.o.top === must; }).slice(0, 12).concat(bases.filter(function (b) { return b.o.top !== must && has(UNDER, b.o.top.type); }).slice(0, 18));
    else bases = bases.slice(0, 30);

    function best(list, k) { return list.slice().sort(function (a, b) { return b._s - a._s; }).slice(0, k); }
    // Always keep rain-ready coats in play when it is wet, even if they are off-style.
    var coats = best(by.coat, 6), layers = best(by.layer, 8), over = best(open, 4);
    if (ctx.rain || ctx.snow) by.coat.forEach(function (c) { if (c.rain && coats.indexOf(c) < 0) coats.push(c); });
    if (!both) layers = layers.concat(over); if (!must || must.cat !== 'layer') layers.push(null);
    if (!must || must.cat !== 'coat') coats.push(null);

    bases.forEach(function (b) {
      (both && b.o.top !== must ? over : layers).forEach(function (l) {
        if (l && b.o.top && l.id === b.o.top.id) return;
        coats.forEach(function (c) {
          var o = { top: b.o.top, bottom: b.o.bottom, dress: b.o.dress, layer: l, coat: c };
          cores.push({ o: o, score: scoreCore(o, ctx, style) + liked(o) });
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

    var dressUp = style.dressy >= 2.5 && by.shoes.some(fits);
    cores.forEach(function (c) {
      var legs = c.o.dress || c.o.bottom, shoes = by.shoes.filter(function (sh) { return sh === must || !misfit(sh, legs); }), opt = []; if (!shoes.length) shoes = [null];
      shoes.forEach(function (sh) {
        var o = { top: c.o.top, bottom: c.o.bottom, dress: c.o.dress, layer: c.o.layer, coat: c.o.coat, shoes: sh };
        var s = scoreCore(o, ctx, style) + liked(o) + (sh ? shoeScore(sh, ctx) - (misfit(sh, legs) ? 12 : 0) + (opts.bonus && opts.bonus[sh.id] || 0) * 0.5 - (dressUp && !fits(sh) ? 9 : 0) : by.shoes.length ? -12 : 0); // taking turns never puts off-occasion shoes on a dressed-up look
        opt.push({ o: o, score: s });
      });
      // The best few pairs of shoes for these clothes all stay in play, so the looks of one day do not end up in the same pair.
      opt.sort(byScore).slice(0, 3).forEach(function (top) { top.off = pieces(top.o).filter(function (p) { return p.cat !== 'coat' && !fits(p); }).length; top.bad = colorScore(pieces(top.o)).bad; top.odd = misfit(top.o.shoes, legs) || !top.o.shoes && by.shoes.length > 0; full.push(top); });
    });

    if (opts.avoid) full = full.filter(function (f) { return opts.avoid.indexOf(mixKey(pieces(f.o))) < 0; });
    while (out.length < n && full.length) {
      full.forEach(function (f) {
        f.adj = f.score - f.bad * 12 - (f.odd ? 12 : 0) - f.off * 2.5;
        pieces(f.o).forEach(function (p) {
          if (used[p.id] && !(must && p.id === must.id)) f.adj -= used[p.id] * (p.cat === 'coat' ? 1.2 : p.cat === 'dress' ? 6 : 3);
        });
      });
      full.sort(function (a, b) { return b.adj - a.adj; });
      var pick = full.shift(), mk = mixKey(pieces(pick.o));
      if ((pick.bad || pick.odd) && out.length) break; // fewer looks are better than one with clashing colors
      pieces(pick.o).forEach(function (p) { used[p.id] = (used[p.id] || 0) + 1; });
      full = full.filter(function (f) { return mixKey(pieces(f.o)) !== mk; }); // the same clothes with other shoes are not a new look
      tuck(pick.o, tops, ctx); finish(pick.o, by, ctx, must, fits, used); if (pick.o.bag) used[pick.o.bag.id] = (used[pick.o.bag.id] || 0) + 1;
      out.push({ items: pieces(pick.o).map(function (p) { return p.raw; }), score: pick.score, bad: pick.bad || pick.odd, reasons: reasons(pick.o, ctx, style, pick.odd) });
    }
    return { outfits: out, missing: missing };
  }

  // "Decide for me": tries the styles this wardrobe is best at, a different few each time, and keeps the best look of each.
  function decide(items, ctx, opts) {
    var rand = rng((opts.seed || 1) + 7), n = opts.count || 3, list, looks = [], first, taken = {}, o, out = [], used = {}, styles = {}, bags = {}, W = { top: 4, dress: 5, bottom: 3, layer: 2.5, shoes: 3.5, coat: 1.2, bag: 0.8 }, pick;
    list = STYLES.map(function (s) {
      var by = {}, t = 0; items.forEach(function (i) { if (/top|bottom|dress|layer|shoes/.test(i.cat)) (by[i.cat] = by[i.cat] || []).push(styleScore(i, s)); });
      Object.keys(by).forEach(function (c) { by[c].sort(function (a, b) { return b - a; }); t += by[c].slice(0, 3).reduce(function (a, b) { return a + b; }, 0) / Math.min(3, by[c].length); });
      return { id: s.id, n: t + rand() * 5 };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 12);
    list.forEach(function (s, i) { if (i >= n + 2 && looks.length >= n) return; o = {}; for (var k in opts) o[k] = opts[k]; o.count = 2; o.bags = bags; var r = suggest(items, ctx, s.id, o); first = first || r; r.outfits.forEach(function (l) { var k = mixKey(l.items); if (!taken[k]) { taken[k] = 1; l.style = s.id; looks.push(l); } }); });
    if (looks.some(function (l) { return !l.bad; })) looks = looks.filter(function (l) { return !l.bad; });
    // The looks of one day share as little as possible: another style, other shoes, other clothes each time.
    while (out.length < n && looks.length) {
      looks.forEach(function (l) { l.adj = l.score - (styles[l.style] ? 8 : 0); l.items.forEach(function (p) { if (used[p.id]) l.adj -= used[p.id] * (W[p.cat] || 0); }); });
      looks.sort(function (a, b) { return b.adj - a.adj; }); pick = looks.shift(); styles[pick.style] = 1;
      pick.items.forEach(function (p) { used[p.id] = (used[p.id] || 0) + 1; }); out.push(pick);
    }
    return { outfits: out, missing: first.missing };
  }

  // The part of an outfit that a thumbs-down is about: clothes, not shoes or bag.
  function mixKey(list) { return list.filter(function (p) { return /top|bottom|dress|layer/.test(p.cat); }).map(function (p) { return p.id; }).sort().join(); }

  // Bag and accessory are chosen last, to go with what is already there. There is always a bag: one that belongs to
  // the occasion first, another one only when those clash. An accessory is left out when none of them suits.
  // A tank or cami underneath: always under something sheer, and for warmth when a look is light for the cold.
  // How see-through a piece is: 'full', 'semi' or ''. Nothing is sheer unless the owner says so; only the mesh or sheer top starts as sheer.
  function sheer(i) { return i.sheer === 'full' || i.sheer === 'semi' ? i.sheer : i.sheer !== 'no' && i.type === 'sheertop' ? 'full' : ''; }
  function tuck(o, tops, ctx) {
    var t = o.top, need, top = null, list = pieces(o), was, sh = t && sheer(t); if (!t || base(t) || !sh && /bodysuit|bandeau|bralette|corset|sportsbra|halter|croptop|offshoulder/.test(t.type)) return;
    need = sh ? 2 : ctx.feels < 12 && !/turtleneck|fineknit/.test(t.type) && upperWarmth(o) - warmthTarget(ctx.feels) < -1.2 ? 1 : 0; if (!need) return;
    was = colorScore(list).bad;
    tops.forEach(function (p) {
      if (!base(p) || p.id === t.id || o.layer && p.id === o.layer.id || need < 2 && (p.type !== 'tank' || p.pattern && p.pattern !== 'solid')) return; // for warmth: a plain tank
      // Under a semi sheer top the piece should disappear: light and plain, never darker than the top. Under a fully sheer one it is seen, so it has to match.
      var s = (sh === 'semi' ? (/^(white|cream|beige|lightgrey)$/.test(p.color) ? 1.5 : 0) - Math.max(0, light(t) - light(p) - 0.12) * 6 : 0) + (sheer(p) ? -6 : 0) + (p.pattern && p.pattern !== 'solid' ? -2 : 0) + (p.color === t.color ? 2 : 0) + (/^(white|black|cream|beige|lightgrey)$/.test(p.color) ? 1 : 0.2) - (colorScore(list.concat([p])).bad - was) * 8 + Math.max(-3, Math.min(0, p._s * 0.1)); // one that is resting or packed for another day only when it is needed
      if (!top || s > top.s) top = { p: p, s: s };
    });
    if (top && top.s > (need > 1 ? -4 : 0)) o.under = top.p;
  }

  function finish(o, by, ctx, must, fits, used) {
    ['bag', 'extra'].forEach(function (cat) {
      var base = pieces(o), top = null;
      by[cat].forEach(function (p) {
        var s = p._s + colorScore(base.concat([p])).score * 1.2 - (colorScore(base.concat([p])).bad - colorScore(base).bad) * 8, cosy = p.type === 'scarf' || p.type === 'hat' || p.type === 'gloves';
        if (cat === 'bag' && !fits(p)) s -= 12;
        if (cat === 'bag' && used && used[p.id]) s -= used[p.id] * 1.5; // the three looks do not all get the same bag
        if (cosy) s += ctx.feels < 7 ? 4 : ctx.feels > 13 ? -16 : 0;
        else if (cat === 'extra' && ctx.feels < 4) s -= 1;
        if (p.type === 'sunglasses') s += ctx.sunny ? 2 : -4;
        if (p.type === 'sunhat') s += ctx.rain || ctx.snow || ctx.windy ? -16 : ctx.sunny ? 1 : -3;
        if (ctx.windy && (p.type === 'cap' || p.type === 'buckethat')) s -= 3;
        if (!top || s > top.s) top = { p: p, s: s };
      });
      if (top && (cat === 'bag' || top.p === must || top.s > 0)) o[cat] = top.p;
    });
  }

  function gaps(by, ctx, must) {
    var m = [];
    if (!by.dress.length || (must && must.cat !== 'dress')) {
      if (!by.top.length && !by.dress.length) m.push('Add at least one top so there is something to combine.');
      if (!by.bottom.length && !by.dress.length) m.push('Add at least one bottom, like jeans, pants or a skirt.');
    }
    if (!by.shoes.length) m.push('Add a pair of shoes to finish the outfits.');
    else if (!by.bag.length) m.push('Add a bag to finish the outfits.');
    if (ctx.feels < 11 && !by.coat.length) m.push('It is cold and there is no coat available in your wardrobe.');
    else if (ctx.rain && !by.coat.some(function (c) { return c.rain; })) m.push('Rain is likely and none of your available coats is marked rain-ready.');
    return m;
  }

  function lower(id) { return color(id).name.toLowerCase(); }

  function reasons(o, ctx, style, odd) {
    var r = [], c = colorScore(pieces(o)), d = upperWarmth(o) - warmthTarget(ctx.feels), t = Math.round(ctx.feels), names, warm;
    if (c.accents.length === 0) {
      names = Object.keys(c.ids).slice(0, 3).map(lower);
      r.push(names.length > 1 ? 'Calm neutrals: ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '.' : 'One color head to toe, ' + names[0] + '.');
    } else if (c.accents.length === 1) r.push(cap(lower(c.accents[0].id)) + ' is the one color, with neutrals around it.');
    else if (!c.bad) r.push(cap(lower(c.accents[0].id)) + ' and ' + lower(c.accents[1].id) + ' go well together.');
    if (c.bad) r.push('The colors are not a great match, but there is nothing better for this weather in your wardrobe yet.');
    echoes(pieces(o)).slice(0, 1).forEach(function (e) { r.push('The ' + lower(e.id) + ' in the ' + typeById[e.a.type].name.toLowerCase() + ' picks up the ' + lower(e.id) + ' in the ' + typeById[e.b.type].name.toLowerCase() + '.'); });
    if (odd) r.push(o.shoes ? 'These shoes are not made for this shape, but nothing in your wardrobe suits them better yet.' : 'None of your shoes that are free suit this one, so the shoes are left out.');
    if (o.bottom && o.top && has(LOOSE, o.bottom.type) && has(NEAT, o.top.type)) r.push('A closer-fitting top balances the loose ' + (/skirt/.test(o.bottom.type) ? 'skirt.' : /jeans/.test(o.bottom.type) ? 'jeans.' : 'pants.'));
    if (o.layer && opens(o.layer)) r.push('Wear the ' + typeById[o.layer.type].name.toLowerCase() + ' open over the ' + typeById[(o.top || o.dress).type].name.toLowerCase() + '.');
    if (o.under) r.push('The ' + typeById[o.under.type].name.toLowerCase() + ' goes underneath' + (o.top && sheer(o.top) ? (sheer(o.top) === 'semi' ? ' the semi sheer top.' : ' the sheer top.') : ', for warmth.'));
    if (c.patterned === 1) r.push('One pattern, so everything else stays plain.');
    if (d < -2.2) { warm = 'light'; r.push('A little light for this weather, so add something warm underneath.'); }
    else if (d > 2.2) { warm = 'warm'; r.push('This may feel warm, so be ready to take a layer off.'); }
    else r.push(ctx.feels < 12 ? 'Layered for the cold.' : ctx.feels < 20 ? 'Right for mild weather.' : 'Light enough for the heat.');
    if (!warm && ctx.hi - ctx.lo >= 8 && (o.layer || o.coat)) r.push('It warms up during the day, and the outer layer comes off easily.');
    if ((ctx.rain || ctx.snow) && o.coat && o.coat.rain) r.push(ctx.snow ? 'The coat handles snow.' : 'The coat handles rain.');
    else if (ctx.rain) r.push('Take an umbrella.');
    if (o.extra && o.extra.type === 'sunglasses' && ctx.sunny) r.push('Sunny enough for sunglasses.');
    return { text: r, feels: t, style: style.name };
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // The words for a look that already exists: one that was worn, saved, or shown earlier today.
  function explain(items, ctx, styleId) {
    var style = styleById[styleId] || STYLES[0], at = slots(items), o = {}, k;
    for (k in at) o[k] = piece(at[k]);
    if (!(o.top || o.dress) || !(o.dress || o.bottom)) return { text: [], feels: Math.round(ctx.feels), style: style.name };
    return reasons(o, ctx, style, false);
  }

  return {
    COLORS: COLORS, CATS: CATS, SHELVES: SHELVES, shelf: shelf, opens: opens, base: base, sheer: sheer, accs: accs, slots: slots, explain: explain, TYPES: TYPES, PATTERNS: PATTERNS, RISES: RISES, STYLES: STYLES, AUTO: AUTO, upgrade: upgrade,
    color: color, type: function (id) { return typeById[id]; }, style: function (id) { return styleById[id]; },
    readColors: readColors, family: family, echoes: echoes, clash: clash, shapeScore: shapeScore, misfit: misfit, MISFIT: MISFIT,
    styleScore: styleScore, suggestStyles: suggestStyles, warmthTarget: warmthTarget, colorScore: colorScore, suggest: suggest, mixKey: mixKey
  };
})();
