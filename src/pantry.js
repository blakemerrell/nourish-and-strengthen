/* Pantry: what is in the kitchen, and what it can cook.
 *
 * Blake, 2026-12: "In the cook tab I need style and intuitive way to select
 * my pantry items". What was here was a page under Settings called On hand:
 * sixteen shelves of small pills, all of them off but the spices, which
 * nobody was ever going to go through. A kitchen nobody has described can
 * cook nothing, so everything that could have leaned on it did not.
 *
 * So it starts from a typical kitchen with the everyday things already
 * ticked, walked once, an aisle at a time, taking off what is not there. It
 * says at the top what all that is for: how many recipes you can cook now,
 * and the one thing that would add the most. After that it is filled by
 * shopping (src/shelf.js, tick), by saying or typing what you have, and by
 * scanning the bags as they are unpacked.
 *
 * A part of app.js in a file of its own. app.js calls HiveParts.pantry(app)
 * once, as it starts, handing over the few things of its own this reads
 * (named just below; tests/scope.test.js holds the two lists to each other)
 * and gets back render (the page), drawSheet and shut (the aisles and the
 * scanner, which are sheets) and count. Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).pantry = function (app) {
  'use strict';

  // what the pantry reads of the app's, and of the shelf (src/shelf.js)
  var S = app.S;
  var LIVE = app.LIVE;
  var buildList = app.buildList;
  var close = app.close;
  var keepingFocus = app.keepingFocus;
  var mBarcodeLookup = app.mBarcodeLookup;
  var mScanStart = app.mScanStart;
  var mScanStop = app.mScanStop;
  var mToast = app.mToast;
  var pushSheet = app.pushSheet;
  var rememberOpener = app.rememberOpener;
  var renderModal = app.renderModal;
  var showCookable = app.showCookable;
  var shelf = window.Shelf;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function foods() { return window.PANTRY || {}; }
  function label(k) { return (foods()[k] || { l: k }).l; }
  // mid-sentence: "salsa and broccoli", but Crio Bru and Spam stay themselves
  function low(k) { var l = label(k); return /^(Crio|Spam|Velveeta|Worcester|French|Italian|Swiss|Greek|English|Creole|Danish|Parmesan|BBQ)/.test(l) ? l : l.charAt(0).toLowerCase() + l.slice(1); }
  function few(list, most) {
    var l = list.slice(0, most), rest = list.length - l.length;
    if (rest > 0) return l.join(', ') + ' and ' + rest + ' more';
    return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
  }

  /* ------------------------------------------------------------- aisles
     The sixteen shelves the books file food under, as the nine aisles a
     person walks. Lime, cilantro and parsley are Seasonings to a recipe and
     vegetables to anybody holding one. */
  var AISLES = [
    ['Meat and fish', ['Meat', 'Canned meats']],
    ['Dairy and eggs', ['Dairy and eggs']],
    ['Fruit and vegetables', ['Fresh']],
    ['Grains, beans and bread', ['Bread', 'Beans, rice, potatoes', 'Flour and pasta', 'Cereal']],
    ['Cans and jars', ['Canned soups', 'Canned veg', 'Canned fruit']],
    ['Sauces and spreads', ['Condiments']],
    ['Baking', ['Baking', 'Sugars']],
    ['Drinks and desserts', ['Drinks and desserts']],
    ['Seasonings', ['Seasonings']]
  ];
  var MOVED = { lime: 2, cilantro: 2, parsley: 2, mint: 2, pork_and_beans: 4 };
  var YOURS = AISLES.length;             // what you added yourself, after the nine
  // cooked rice is rice and a pan, so there is the one tick for both (src/shelf.js)
  var HID = { rice_cooked: 1 };

  /* A typical kitchen, ticked before anybody has said anything. Nothing here
     is written down until the aisle it is in has been looked at. */
  var TYPICAL = {};
  ('chicken_breast ground_beef chicken_canned tuna ham milk butter egg cheddar sour_cream onion potato carrot apple ' +
    'banana lettuce tomato garlic flour pasta bread tortilla rice_dry oats black_beans pancake_mix tomato_sauce ' +
    'tomato_canned cream_soup_chx green_beans corn peaches_canned peanut_butter honey mustard jam ketchup mayo ranch ' +
    'soy_sauce vinegar oil sugar brown_sugar baking_powder baking_soda cocoa salt black_pepper cinnamon vanilla ' +
    'garlic_powder onion_powder paprika cumin chili_powder oregano thyme basil').split(' ').forEach(function (k) { TYPICAL[k] = 1; });

  // how many recipes use a food: the order an aisle is walked in, and which "chicken" is meant
  var usedBy = null, usedOf = null;
  function uses(k) {
    if (usedOf !== LIVE.RECIPES) {
      usedOf = LIVE.RECIPES; usedBy = {};
      usedOf.forEach(function (r) {
        var seen = {};
        (r.ingp || []).forEach(function (i) { if (i && i.k && !seen[i.k]) { seen[i.k] = 1; usedBy[i.k] = (usedBy[i.k] || 0) + 1; } });
      });
    }
    return usedBy[k] || 0;
  }
  function inAisle(i) {
    var P = foods(), cats = (AISLES[i] || [0, []])[1];
    return Object.keys(P).filter(function (k) {
      return !HID[k] && (MOVED[k] !== undefined ? MOVED[k] === i : cats.indexOf(P[k].c) >= 0);
    }).sort(function (a, b) {
      return (TYPICAL[b] || 0) - (TYPICAL[a] || 0) || uses(b) - uses(a) || P[a].l.localeCompare(P[b].l);
    });
  }

  /* ------------------------------------------------- what it can cook */
  function cookable(has) { return LIVE.RECIPES.filter(function (r) { return shelf.canCook(r, has); }).length; }
  function recipes(n) { return n + (n === 1 ? ' recipe' : ' recipes'); }
  /* The one food that is all that stands between the kitchen and the most
     recipes. Not what this week's list is getting anyway. */
  function oneMore() {
    var by = {}, coming = {};
    buildList().groups.forEach(function (g) { if (g.src !== 'h') g.items.forEach(function (it) { coming[it.key] = 1; }); });
    var n = 0;
    LIVE.RECIPES.forEach(function (r) {
      var m = shelf.lacks(r);
      if (!m.length) n++;
      if (m.length === 1 && foods()[m[0]]) by[m[0]] = (by[m[0]] || 0) + 1;
    });
    var ks = Object.keys(by).filter(function (k) { return by[k] > 1 && (!coming[k] || window.Store.low(k)); })
      .sort(function (a, b) { return by[b] - by[a] || label(a).localeCompare(label(b)); }).slice(0, 6);
    return { n: n, foods: ks.map(function (k) { return [k, by[k]]; }) };
  }

  /* ------------------------------------------------------ still there?
     The day this phone first knew a fresh food was in the kitchen, kept on
     the phone. It is only for asking: the answer is the household's, and
     goes where every other answer about the kitchen goes. */
  var DAY = 864e5, WEEK = 7;
  function today() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY); }
  function stamps() { try { var o = JSON.parse(localStorage.getItem('sh.fresh')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function saveStamps(o) { try { localStorage.setItem('sh.fresh', JSON.stringify(o)); } catch (e) { /* private mode */ } }
  function said(k) { return window.Store.kitchen(k) === 1 && !window.Store.low(k); }
  function stamp(ks) {
    var o = stamps(), t = today();
    ks.forEach(function (k) { if (shelf.goesOff(k)) o[k] = t; });
    saveStamps(o);
  }
  function keepStamps() {
    var o = stamps(), t = today(), moved = false;
    Object.keys(foods()).forEach(function (k) {
      if (!shelf.goesOff(k)) return;
      if (said(k) && !(o[k] > 0)) { o[k] = t; moved = true; } else if (!said(k) && o[k]) { delete o[k]; moved = true; }
    });
    if (moved) saveStamps(o);
    return o;
  }
  /* What to ask after: fresh food said to be there a week ago or more, and
     what last week's shopping brought in. That is guessed at first (milk and
     onions are likely left, the chicken and the beans were for something),
     so the answer is a tap or two and not a tap each. */
  function asking() {
    var b = shelf.bought(), o = keepStamps(), t = today();
    return Object.keys(foods()).filter(function (k) {
      if (HID[k] || shelf.lasts(k) || b[k] === 1) return false;
      return said(k) ? shelf.goesOff(k) && t - o[k] >= WEEK : b[k] === 2 && !window.Store.low(k);
    }).map(function (k) {
      var was = (S.kitAsk || {})[k];
      return { k: k, yes: was === undefined ? said(k) || shelf.likelyLeft(k) : was };
    });
  }

  /* ------------------------------------------------- said or typed */
  function one(s) {
    return String(s).toLowerCase().replace(/([^aeiou])ies$/, '$1y').replace(/(s|x|z|ch|sh|o)es$/, '$1').replace(/([^s])s$/, '$1');
  }
  /* The pantry's foods a few letters could mean, the likeliest first: the
     food of that name, then any with a word that begins so, by how many
     recipes use it, so "chicken" is the breasts and not the gumbo. */
  function foodsLike(q) {
    var P = foods(), w = String(q).trim().toLowerCase(), s = one(w);
    if (!w) return [];
    return Object.keys(P).map(function (k) {
      if (HID[k]) return null;
      var l = P[k].l.toLowerCase(), at = one(l) === s ? 0 : (' ' + l).indexOf(' ' + w) >= 0 ? 1 : (' ' + l).indexOf(' ' + s) >= 0 ? 2 : l.indexOf(s) >= 0 && s.length > 2 ? 3 : 9;
      return at < 9 ? { k: k, at: at } : null;
    }).filter(Boolean).sort(function (a, b) { return a.at - b.at || uses(b.k) - uses(a.k) || label(a.k).length - label(b.k).length; });
  }
  var FILLER = /\b(?:a|an|the|some|my|our|we|i|have|has|got|also|more|one|two|three|four|five|six|couple|half a|cans?|bags?|box(?:es)?|jars?|bottles?|cartons?|packs?|packets?|packages?|bunch(?:es)?|heads?|dozen|loaf|loaves|pounds?|lbs?|ounces?|oz|gallons?|um|uh|\d+(?:[.,\/]\d+)?(?!%))\b(?!%)/g;
  /* "eggs, two cans of black beans and some half and half": a comma or an
     "and" between foods, except inside a food that has one in its name. */
  function parts(q) {
    var t = ' ' + String(q).toLowerCase().replace(/[.!?]/g, ' ').replace(/half and half/g, 'half-and-half') + ' ', P = foods();
    Object.keys(P).forEach(function (k) {
      var l = P[k].l.toLowerCase();
      if (l.indexOf(' and ') > 0) t = t.replace(l, l.replace(/ and /g, '~'));
    });
    return t.split(/,|;|\n|\band\b|\bplus\b|\bthen\b/).map(function (x) {
      return x.replace(FILLER, ' ').replace(/~/g, ' and ').replace(/\s+/g, ' ').trim().replace(/^of /, '');
    }).filter(function (x) { return x.length > 1; });
  }
  /* Every name a food goes by, singular, to its key: our labels, the words
     the ingredient reader knows (data/nutrition.js) and what people say that
     no recipe ever wrote. Made once. */
  var SPOKEN = { chicken: 'chicken_breast', peppers: 'bell_pepper', 'green pepper': 'bell_pepper', 'red pepper': 'bell_pepper', 'hot dog': 'beef_frank',
    'protein powder': 'whey', marinara: 'spaghetti_sauce', 'marinara sauce': 'spaghetti_sauce', 'pasta sauce': 'spaghetti_sauce', penne: 'pasta', soda: 'cola', chip: 'potato_chips',
    juice: 'orange_juice', 'whole chicken': 'chicken_bone_in', 'coke': 'cola', 'salad dressing': 'ranch', yogurt: 'greek_yogurt', bean: 'black_beans', 'tortilla chip': 'corn_chips' };
  var namesOf = null;
  function singular(l) { return String(l).toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter(Boolean).map(one).join(' '); }
  function named(words) {
    if (!namesOf) {
      var P = foods(), al = (window.Nutrition && window.Nutrition.ALIASES) || {};
      namesOf = {};
      var put = function (l, k) { l = singular(l); if (l && P[k]) namesOf[l] = k === 'rice_cooked' ? 'rice_dry' : k; };
      Object.keys(al).forEach(function (l) { put(l, al[l]); });
      // the halves of "Lemon / lemon juice" first, so a food's whole name is what settles it
      Object.keys(P).forEach(function (k) { P[k].l.split(/ \/ |\(/).forEach(function (l) { put(l, k); }); });
      Object.keys(P).forEach(function (k) { put(P[k].l, k); });
      Object.keys(SPOKEN).forEach(function (l) { if (l !== 'peppers') put(l, SPOKEN[l]); });
    }
    if (words === 'peppers') return SPOKEN.peppers;
    var l = singular(words);
    return namesOf.hasOwnProperty(l) ? namesOf[l] : '';
  }
  /* The food a part means, or '' for one the recipes have never heard of,
     which is then offered as your own. A name has to be the whole of what was
     said, or the end of ours: "steak" is flank steak, but "spaghetti" is not
     the sauce and "frozen vegetables" are not vegetable juice, which is what
     matching the front of a name made of them. And truffle oil is not oil.
     What may be let go is how a food was described (red onions are onions),
     and the variety, for foods where any will do for a recipe. */
  var SAID_OF = /\b(?:fresh|frozen|large|small|big|little|baby|red|yellow|white|green|sharp|mild|shredded|sliced|diced|chopped|grated|organic|plain|regular|whole|skim|low[- ]fat|fat[- ]free|boneless|skinless|leftover|extra|canned|dried|\d+%)(?=\s|$)/g;
  var ANY_KIND = { jam: 1, mustard: 1, pasta: 1, bread: 1, tortilla: 1, salsa: 1, rice_dry: 1, onion: 1, tomato: 1, potato: 1, carrot: 1, apple: 1, lettuce: 1, egg: 1, bacon: 1, ham: 1, broth: 1, crackers: 1, pickles: 1, peanut_butter: 1, olive_oil: 1 };
  function meant(part) {
    var is = function (w) {
      var k = named(w);
      if (k) return k;
      var s = ' ' + singular(w), long = s.trim().indexOf(' ') > 0;
      var l = foodsLike(w).filter(function (x) { var n = ' ' + singular(label(x.k)); return n.slice(-s.length) === s || (long && n.indexOf(s + ' ') === 0); })[0];
      if (l) return l.k;
      for (var ws = w.split(' ').slice(1); ws.length; ws.shift()) { k = named(ws.join(' ')); if (k) return ANY_KIND[k] ? k : ''; }
      return '';
    };
    var bare = part.replace(SAID_OF, ' ').replace(/\s+/g, ' ').trim();
    return is(part) || (bare && bare !== part ? is(bare) : '');
  }
  /* A packet's name as a food. A packet is the thing it says last: jam, in
     Strawberry Jam, and popcorn, in Butter Popcorn. So of every food named on
     it the last one counts, the longer of two that end together (cream
     cheese, not cheese), with a fruit or a spice only where there is nothing
     else, since on a packet those are flavors. What comes after "in" or
     "with" is what it is packed in, and sizes and the like are passed over.
     `sure` is whether the name ended there: diced tomatoes & green chilies
     is asked about and not ticked, and Honey Nut Cheerios, where it is one
     word on the way past, is not honey at all. */
  var PASS = /^(?:\d.*|a|aa|and|or|oz|lb|lbs|ct|count|pack|pk|g|ml|size|family|value|large|medium|small|extra|grade|cage|free|fat|low|reduced|less|lite|light|sodium|salt|sugar|no|added|original|classic|traditional|natural|organic|unsalted|salted|creamy|crunchy|sliced|shredded|diced|whole|cut|style|condensed|unsweetened|sweetened|enriched|boneless|skinless|tenderloins?|fillets?|pieces|tenders|fresh|frozen|premium|fine|chunky?|vitamins?|[a-d])$/;
  function fromName(name) {
    var ws = String(name).toLowerCase().replace(/[\u2019']/g, '').split(/,| - | in | with |\(/)[0].replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter(Boolean);
    var P = foods(), best = null, flavor = {};
    if (/\bmac(?:aroni)?( and)? cheese\b/.test(ws.join(' '))) return { k: '', sure: false };
    for (var to = ws.length; to > 0; to--) {
      for (var from = Math.max(0, to - 5); from < to; from++) {
        var k = named(ws.slice(from, to).join(' '));
        if (!k) continue;
        var f = P[k].sp || P[k].c === 'Seasonings' || P[k].c === 'Fresh' ? 1 : 0;
        if (f) for (var i = from; i < to; i++) flavor[i] = 1;
        if (!best || f < best.f) best = { k: k, f: f, to: to, n: to - from };
        break;                          // the longest that ends here
      }
      if (best && !best.f) break;
    }
    if (!best) return { k: '', sure: false };
    var sure = ws.slice(best.to).every(function (w, i) { return PASS.test(w) || (!best.f && flavor[best.to + i]); });
    // one word in the middle of a name is not even worth asking about
    return { k: sure || best.n > 1 ? best.k : '', sure: sure };
  }

  /* ------------------------------------------------------------- drawn */
  var TICK = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';
  function row(k, on, sub) {
    return '<button type="button" class="pn-it" data-kitpill="' + esc(k) + '" aria-pressed="' + !!on + '">' + TICK +
      '<span>' + esc(ownLabel(k) || label(k)) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>';
  }
  function chip(k, on, cls) {
    return '<button type="button" class="pn-ch' + (cls || '') + '" data-kitpill="' + esc(k) + '" aria-pressed="' + !!on + '">' + esc(label(k)) + '</button>';
  }
  function own() { return window.Store.pantryOwn() || {}; }
  function ownLabel(k) { return own()[k] ? own()[k].l : ''; }
  function setUp() { return window.Store.opt('kitset', false); }

  /* An aisle's foods, a dozen and the rest behind "more". Which dozen is
     settled as it opens, with what is there first, and then holds: a row that
     jumped as it was tapped off was a row tapped twice. */
  function shown(id, keys, has) {
    var at = S.kitShow;
    if (!at || at.id !== id) {
      var on = keys.filter(has), off = keys.filter(function (k) { return !has(k); });
      at = S.kitShow = { id: id, keys: on.concat(off), n: Math.max(12, on.length) };
    }
    return at;
  }
  function grid(id, keys, has) {
    var at = shown(id, keys, has), rest = at.keys.length - at.n;
    return '<div class="pn-gr">' + at.keys.slice(0, rest < 3 ? at.keys.length : at.n).map(function (k) { return row(k, has(k)); }).join('') + '</div>' +
      (rest >= 3 ? '<button type="button" class="pn-more" data-kit="more">' + rest + ' more</button>' : '');
  }

  function topHTML() {
    if (!setUp()) {
      var at = step(), n = Object.keys(TYPICAL).length;
      return '<button type="button" class="pn-kit" data-kit="setup"><span><img src="./art/snacks.png" alt=""></span>' +
        '<span><b>What\u2019s in your kitchen?</b><em>' + n + ' everyday foods are already ticked. Take off what you don\u2019t have.</em>' +
        '<i>' + (at ? 'Carry on, aisle ' + (at + 1) + ' of ' + AISLES.length : 'Start') + '</i></span></button>';
    }
    var o = oneMore();
    return '<button type="button" class="pn-n" data-kit="cook"><b>' + o.n + '</b><span>' + (o.n === 1 ? 'recipe' : 'recipes') + ' you can cook now</span></button>' +
      (o.foods.length ? '<p class="pn-hd" id="pnOne">Add one thing to your list, cook more</p><div class="pn-one" role="group" aria-labelledby="pnOne">' + o.foods.map(function (x) {
        var on = window.Store.low(x[0]);
        return '<button type="button" data-kitone="' + esc(x[0]) + '" aria-pressed="' + on + '">' + esc(label(x[0])) + ' <em>' + (on ? 'on your list' : '+' + x[1]) + '</em></button>';
      }).join('') + '</div>' : '');
  }
  // the set-up's card, for Cook's first page to open on; nothing once it is done
  function invite() { return setUp() ? '' : topHTML(); }
  function askHTML() {
    var a = setUp() ? asking() : [];
    if (!a.length) return '';
    var all = a.every(function (x) { return x.yes; });
    return '<div class="pn-ask"><div><h2>Still have these?</h2><button type="button" data-kit="asked">' + (all ? 'Yes, all' : 'Done') + '</button></div>' +
      '<p>From last week, or before it. ' + (all ? 'Tap any that are gone.' : 'Tap any I\u2019ve got wrong. Crossed out is gone.') + '</p><div class="pn-chs">' + a.map(function (x) {
        return '<button type="button" class="pn-ch' + (x.yes ? '' : ' gone') + '" data-kitask="' + esc(x.k) + '" aria-pressed="' + x.yes + '">' + esc(label(x.k)) + '</button>';
      }).join('') + '</div></div>';
  }
  function bodyHTML() {
    var open = S.kitOpen, mine = Object.keys(own());
    var line = function (i, name, keys, has) {
      var on = keys.filter(has), up = open === i;
      return '<div class="pn-ai"><button type="button" class="pn-ais" data-kitais="' + i + '" aria-expanded="' + up + '"><b>' + esc(name) + '</b><em>' + (on.length || 'None') + '</em>' +
        (up ? '' : '<small>' + (esc(on.slice(0, 6).map(function (k) { return ownLabel(k) || label(k); }).join(', ')) || 'Tap to add') + '</small>') + '</button>' +
        (up ? grid('a' + i, keys, has) : '') + '</div>';
    };
    return askHTML() + AISLES.map(function (a, i) { return line(i, a[0], inAisle(i), shelf.have); }).join('') +
      (mine.length ? line(YOURS, 'Yours', mine, function () { return true; }) : '') +
      (setUp() ? '<button type="button" class="pn-again" data-kit="again">Go through it aisle by aisle again<span aria-hidden="true">\u203a</span></button>' : '');
  }
  function heardHTML() {
    var q = String(S.kitQ || '').trim();
    if (!q) return S.kitMic ? '<p class="pn-hint" role="status">Tap the mic on your keyboard and say what you have: \u201ceggs, rice and two cans of black beans\u201d.</p>' : '';
    var ps = parts(q);
    if (ps.length > 1) {
      var ks = [], odd = [];
      ps.forEach(function (x) { var k = meant(x); if (k) { if (ks.indexOf(k) < 0) ks.push(k); } else if (x.length > 2) odd.push(x); });
      var nw = ks.filter(function (k) { return !shelf.have(k); });
      return '<div class="pn-chs">' + ks.map(function (k) { return chip(k, shelf.have(k)); }).join('') +
        odd.map(function (x) { return '<button type="button" class="pn-ch new" data-kitnew="' + esc(x) + '">+ ' + esc(x) + '</button>'; }).join('') + '</div>' +
        (nw.length ? '<button type="button" class="pw-go" data-kit="addall">Add ' + esc(few(nw.map(low), 3)) + '</button>' :
          ks.length ? '<p class="pn-hint">' + (ks.length > 1 ? 'All of these are' : 'That is') + ' in your pantry.</p>' : '');
    }
    var w = ps[0] || q, like = foodsLike(w), wl = q.toLowerCase();
    var mine = Object.keys(own()).filter(function (k) { return own()[k].l.toLowerCase().indexOf(wl) >= 0; });
    if (!like.length && w.length > 3) { var k2 = meant(w); if (k2) like = [{ k: k2, at: 1 }]; }
    var exact = like.some(function (x) { return x.at === 0; }) || mine.some(function (k) { return ownLabel(k).toLowerCase() === wl; });
    return '<div class="pn-gr">' + mine.map(function (k) { return row(k, true); }).join('') + like.slice(0, 10).map(function (x) { return row(x.k, shelf.have(x.k)); }).join('') + '</div>' +
      (!exact && q.length > 1 ? '<button type="button" class="pn-more" data-kitnew="' + esc(q) + '">+ Add \u201c' + esc(q) + '\u201d as your own</button>' : '');
  }

  function render() {
    if ($('kitTop')) $('kitTop').innerHTML = topHTML();
    if ($('kitHeard')) $('kitHeard').innerHTML = heardHTML();
    if ($('kitchenBody')) $('kitchenBody').innerHTML = bodyHTML();
  }
  function redraw() { keepingFocus(render); }
  function clearFind() { S.kitQ = ''; S.kitMic = false; var f = $('kitFind'); if (f) f.value = ''; }
  function count() { return Object.keys(foods()).filter(function (k) { return !HID[k] && shelf.have(k); }).length + Object.keys(own()).length; }

  /* ------------------------------------------------- aisle by aisle
     Each aisle is written down as it is left, and only then: an aisle nobody
     has looked at is a guess, and a guess about the chicken would have taken
     it off the shopping list. */
  function step() {
    var n = 0;
    try { n = Number(localStorage.getItem('sh.kitstep')); } catch (e) { /* private mode */ }
    return n > 0 && n < AISLES.length ? Math.floor(n) : 0;
  }
  function setStep(n) { try { if (n) localStorage.setItem('sh.kitstep', String(n)); else localStorage.removeItem('sh.kitstep'); } catch (e) { /* private mode */ } }
  function openSetup(from) {
    var d = {}, first = !setUp();
    AISLES.forEach(function (a, i) {
      inAisle(i).forEach(function (k) {
        // a spice said to be out is out, typical or not
        if (shelf.have(k) || (first && i >= from && TYPICAL[k] && window.Store.kitchen(k) !== 0)) d[k] = 1;
      });
    });
    S.kitSheet = { at: from, draft: d, moved: false };
    S.kitShow = null;
    openSheet();
  }
  function openSheet() {
    rememberOpener();
    pushSheet({ ks: 1 });
    renderModal();
    var h = $('pnT');
    if (h) h.focus();
  }
  function drafted(k) { return !!(S.kitSheet && S.kitSheet.draft && S.kitSheet.draft[k === 'rice_cooked' ? 'rice_dry' : k]); }
  function writeAisle(i) {
    var fresh = [];
    window.Store.batch(function () {
      inAisle(i).forEach(function (k) {
        var on = drafted(k);
        if (on !== shelf.have(k)) shelf.setHave(k, on);
        if (on) fresh.push(k);
      });
    });
    stamp(fresh);
  }
  function go(to) {
    var z = S.kitSheet;
    if (!z || !z.draft) return;
    var was = z.at;
    /* The next aisle first and the writing second: writing redraws, and it
       would have drawn the aisle being left once more on the way out. */
    z.at = Math.max(0, Math.min(AISLES.length - 1, to)); z.moved = false;
    S.kitShow = null;
    if (!setUp()) setStep(z.at);
    writeAisle(was);
    renderModal();
    var bd = document.querySelector('.pn-bd'), h = $('pnT');
    if (bd) bd.scrollTop = 0;
    if (h) h.focus();
  }
  function finish() {
    var z = S.kitSheet;
    z.done = true; S.kitShow = null; S.kitOpen = null;
    window.Store.batch(function () { writeAisle(z.at); if (!setUp()) window.Store.setOpt('kitset', true); });
    setStep(0);
    close();
    mToast('Your kitchen is set. You can cook ' + recipes(cookable()) + '.');
  }
  function setupHTML(z) {
    var last = z.at === AISLES.length - 1, n = cookable(drafted);
    return '<div class="scrim pn-scrim"><div class="sheet pn-sheet" role="dialog" aria-modal="true" aria-labelledby="pnT">' +
      '<div class="pn-top">' + (z.at ? '<button type="button" data-kit="prev">Back</button>' : '<span></span>') + '<button type="button" class="sheet-done pn-x">' + (setUp() ? 'Close' : 'Finish later') + '</button></div>' +
      '<div class="pn-bar" aria-hidden="true"><i style="width:' + Math.round((z.at + 1) / AISLES.length * 100) + '%"></i></div>' +
      '<p class="pn-say">Aisle ' + (z.at + 1) + ' of ' + AISLES.length + '</p><h2 id="pnT" tabindex="-1">' + AISLES[z.at][0] + '</h2>' +
      '<div class="pn-bd"><p class="pn-say">' + (last ? 'The everyday ones are ticked. Leave it as it is if you\u2019re not sure.' : 'Tap off what you don\u2019t have. Tap on what you do.') + '</p>' +
      grid('s' + z.at, inAisle(z.at), drafted) + '</div>' +
      '<div class="pn-ft"><p class="pn-n" role="status"><b>' + n + '</b><span>' + (n === 1 ? 'recipe' : 'recipes') + ' you can cook</span></p>' +
      '<button type="button" class="pw-go" data-kit="next">' + (last ? 'That\u2019s my kitchen' : 'Next: ' + AISLES[z.at + 1][0].toLowerCase()) + '</button></div></div></div>';
  }

  /* ------------------------------------------------------------- scanned
     One packet after another, as the bags are unpacked. Each is looked up
     the way a food being logged is (src/lookup.js), matched to a pantry food
     by its name, and ticked, with the packet's own name under it so a wrong
     guess shows and comes off with a tap. */
  function gotHTML() {
    return S.kitSheet.got.map(function (g) {
      if (g.k) return row(g.k, shelf.have(g.k), g.name + (g.sure ? '' : '. Tap if that\u2019s what it is.'));
      if (!g.name) return '<p class="pn-hint">' + esc(g.say) + '</p>';
      return '<div class="pn-odd"><span>' + esc(g.name) + '<small>' + (g.own ? 'In your pantry, under Yours' : 'No recipe here asks for it') + '</small></span>' +
        (g.own ? '' : '<button type="button" data-kitnew="' + esc(g.name) + '">Add anyway</button>') + '</div>';
    }).join('') || '<p class="pn-hint">Each one goes in your pantry as it is read.</p>';
  }
  function scanHTML() {
    return '<div class="scrim pn-scrim"><div class="sheet pn-sheet pn-scan" role="dialog" aria-modal="true" aria-labelledby="pnT">' +
      '<div class="pn-top"><h2 id="pnT" tabindex="-1">Scan as you unpack</h2><button type="button" class="sheet-done pn-x">Done</button></div>' +
      '<div id="scanRoot"></div>' +
      '<form class="pn-code" id="pnCodeForm"><input id="pnCode" type="text" inputmode="numeric" autocomplete="off" placeholder="Or type the number" aria-label="The number under the barcode"><button type="submit">Add</button></form>' +
      '<div class="pn-bd"><div id="pnGot" role="status">' + gotHTML() + '</div></div></div></div>';
  }
  function gotRedraw() { if (S.kitSheet && S.kitSheet.got && $('pnGot')) keepingFocus(function () { $('pnGot').innerHTML = gotHTML(); }); }
  function scanned(raw) {
    var z = S.kitSheet, code = String(raw || '').replace(/\D/g, '');
    if (!z || !z.got || code.length < 6) return;
    var g = z.got.filter(function (x) { return x.code === code; })[0];
    if (g) z.got.splice(z.got.indexOf(g), 1); else g = { code: code };
    z.got.unshift(g);
    try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) { /* not on this phone */ }
    var name = function (n) {
      g.name = n;
      var at = fromName(n);
      g.k = at.k; g.sure = at.sure;
      if (g.k && g.sure) { stamp([g.k]); if (!shelf.have(g.k)) shelf.setHave(g.k, true); }
      gotRedraw();
    };
    if (g.k) { if (g.sure && !shelf.have(g.k)) shelf.setHave(g.k, true); gotRedraw(); return; }
    // one you scanned into your own foods already says what it is, with no signal needed
    var mine = (LIVE.MFOODS || []).filter(function (f) { return f.code === code; })[0];
    if (mine) { name(mine.name); return; }
    g.say = 'Looking up ' + code + '\u2026';
    gotRedraw();
    mBarcodeLookup(code).then(function (list) { name(list[0].name); }, function (err) {
      // no nutrition on file is no matter here: the name is all a pantry wants
      if (err && err.called) { name(err.called); return; }
      var m = err && err.message;
      g.say = m === 'none' || m === 'nowhere' ? 'Nobody has a name for ' + code + '. Type what it is in your Pantry instead.'
        : m === 'toofast' ? 'That was too many at once. Give it a minute and scan it again.'
        : 'Couldn\u2019t look up ' + code + '. Check your signal, or type what it is in your Pantry.';
      gotRedraw();
    });
  }

  function drawSheet(root) {
    var z = S.kitSheet;
    if (z.got) {
      // drawn once: the lens is in it, and drawing it again would open another
      if (root.querySelector('.pn-scan')) { gotRedraw(); return; }
      root.innerHTML = scanHTML();
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) mScanStart(scanned);
      else $('scanRoot').innerHTML = '<p class="pn-hint">No camera here. Type the number under the bars.</p>';
      return;
    }
    var bd = root.querySelector('.pn-bd'), y = bd ? bd.scrollTop : 0;
    root.innerHTML = setupHTML(z);
    bd = root.querySelector('.pn-bd');
    if (bd) bd.scrollTop = y;
  }
  /* Closed by any way out: the button, Escape, the back gesture. What was
     changed in the aisle on screen is kept, and the setup card picks up from
     here. An aisle that was only looked at is not written down. */
  function shut() {
    var z = S.kitSheet;
    if (!z) return;
    if (z.got) mScanStop();
    var at = z.at, keep = z.draft && z.moved && !z.done;
    if (keep) writeAisle(at);
    S.kitSheet = null; S.kitShow = null;
  }

  /* ------------------------------------------------------------- tapped */
  function setMany(ks, on) {
    S.kitUndo = ks.map(function (k) { return [k, !on]; });
    window.Store.batch(function () { ks.forEach(function (k) { shelf.setHave(k, on); }); });
    if (on) stamp(ks);
  }
  function addAll() {
    var ks = [];
    parts(S.kitQ).forEach(function (x) { var k = meant(x); if (k && ks.indexOf(k) < 0 && !shelf.have(k)) ks.push(k); });
    if (!ks.length) return;
    clearFind();
    var f = $('kitFind');
    if (f) f.blur();
    setMany(ks, true);
    redraw();
    var names = few(ks.map(low), 3);
    mToast(esc(names.charAt(0).toUpperCase() + names.slice(1)) + ' added. You can cook ' + recipes(cookable()) + '.', '1', 'data-kitundo');
  }
  function answered() {
    var a = asking();
    window.Store.batch(function () {
      a.forEach(function (x) { shelf.stillHave(x.k, x.yes); });
    });
    stamp(a.filter(function (x) { return x.yes; }).map(function (x) { return x.k; }));
    S.kitAsk = null;
    redraw();
    mToast('Thanks. I\u2019ll only ask again about what\u2019s fresh, in a week.');
  }
  var DO = {
    setup: function () { openSetup(step()); },
    again: function () { openSetup(0); },
    next: function () { if (S.kitSheet.at < AISLES.length - 1) go(S.kitSheet.at + 1); else finish(); },
    prev: function () { go(S.kitSheet.at - 1); },
    more: function () { if (S.kitShow) S.kitShow.n = S.kitShow.keys.length; if (S.kitSheet) renderModal(); else redraw(); },
    cook: function () { showCookable(); },
    asked: answered,
    addall: addAll,
    mic: function () { S.kitMic = true; var f = $('kitFind'); if (f) f.focus(); redraw(); },
    scan: function () { S.kitSheet = { got: [] }; openSheet(); }
  };
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var b = t.closest('[data-kit]');
    if (b && DO[b.dataset.kit]) { DO[b.dataset.kit](); return; }
    if ((b = t.closest('[data-kitpill]'))) {
      var k = b.dataset.kitpill, z = S.kitSheet;
      if (z && z.draft) { if (z.draft[k]) delete z.draft[k]; else z.draft[k] = 1; z.moved = true; renderModal(); return; }
      if (own()[k]) { window.Store.removePantryItem(k); return; }
      var on = !shelf.have(k);
      shelf.setHave(k, on);
      if (on) stamp([k]);
      if (!foods()[k]) return;
      redraw();
      return;
    }
    if ((b = t.closest('[data-kitais]'))) {
      var i = Number(b.dataset.kitais);
      S.kitOpen = S.kitOpen === i ? null : i; S.kitShow = null;
      redraw();
      return;
    }
    if ((b = t.closest('[data-kitone]'))) {
      var f = b.dataset.kitone, want = !window.Store.low(f);
      window.Store.setLow(f, want);
      mToast(esc(label(f)) + (want ? ' is on your shopping list.' : ' is off your shopping list.'));
      return;
    }
    if ((b = t.closest('[data-kitask]'))) {
      S.kitAsk = S.kitAsk || {};
      S.kitAsk[b.dataset.kitask] = b.getAttribute('aria-pressed') !== 'true';
      redraw();
      return;
    }
    if ((b = t.closest('[data-kitnew]'))) {
      window.Store.addPantryItem(b.dataset.kitnew, 'Yours');
      if (S.kitSheet && S.kitSheet.got) {
        S.kitSheet.got.forEach(function (g) { if (!g.k && g.name === b.dataset.kitnew) g.own = true; });
        gotRedraw();
        return;
      }
      clearFind();
      redraw();
      return;
    }
    if (t.closest('[data-kitundo]') && S.kitUndo) {
      var u = S.kitUndo;
      S.kitUndo = null;
      window.Store.batch(function () { u.forEach(function (x) { shelf.setHave(x[0], x[1]); }); });
      redraw();
    }
  });
  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'kitFind') return;
    S.kitQ = e.target.value;
    if (S.kitQ.trim()) S.kitMic = false;
    if ($('kitHeard')) $('kitHeard').innerHTML = heardHTML();
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || (f.id !== 'kitForm' && f.id !== 'pnCodeForm')) return;
    e.preventDefault();
    if (f.id === 'pnCodeForm') { var c = $('pnCode'); if (c) { scanned(c.value); c.value = ''; } return; }
    addAll();
  });

  return { render: render, invite: invite, drawSheet: drawSheet, shut: shut, count: count };
};
