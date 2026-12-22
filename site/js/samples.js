/* Example clothes, so the app can be tried before adding real ones. */
var Samples = (function () {
  'use strict';
  return [
    ['White tee', 'tee', 'white'], ['Black turtleneck', 'turtleneck', 'black'], ['Light blue shirt', 'shirt', 'lightblue'],
    ['Cream silk blouse', 'blouse', 'cream'], ['Striped long sleeve', 'longsleeve', 'navy', 'stripe'], ['White tank', 'tank', 'white'],
    ['Straight jeans', 'jeans', 'denim'], ['Black trousers', 'trousers', 'black'], ['Beige linen trousers', 'linentrousers', 'beige'],
    ['Camel midi skirt', 'midiskirt', 'camel'], ['White shorts', 'shorts', 'white'], ['Navy dress', 'dress', 'navy'],
    ['Navy blazer', 'blazer', 'navy'], ['Cream jumper', 'jumper', 'cream'], ['Grey cardigan', 'cardigan', 'lightgrey'],
    ['Beige trench', 'trench', 'beige'], ['Camel wool coat', 'woolcoat', 'camel'],
    ['White sneakers', 'sneakers', 'white'], ['Brown loafers', 'loafers', 'brown'], ['Black ankle boots', 'ankleboots', 'black'], ['Tan sandals', 'sandals', 'camel'],
    ['Black structured bag', 'structuredbag', 'black'], ['Canvas tote', 'tote', 'cream'], ['Gold hoops', 'jewellery', 'gold'], ['Grey wool scarf', 'scarf', 'grey']
  ].map(function (r, i) {
    var t = Engine.type(r[1]), it = {
      id: 'sample-' + i, sample: true, name: r[0], cat: t.cat, type: t.id, color: r[2], pattern: r[3] || 'solid',
      warmth: t.warmth, dressy: t.dressy, rain: t.rain, photo: '', added: i, worn: 0
    };
    it.styles = Engine.suggestStyles(it);
    return it;
  });
})();
