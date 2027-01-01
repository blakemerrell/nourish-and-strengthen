/* The shelf: what this household would have to go out for.
 *
 * Where a food comes from this week (the kitchen, the storehouse, a shop),
 * where it is restocked from when it runs out, what the storehouse carries,
 * and so whether a recipe's ingredient, or a whole recipe, means a trip.
 * One set of answers, read by the recipe sheet, the book, the list, the
 * filters and the pantry pages alike. And what is in the house right now,
 * which is a narrower question: what was said to be, and what was bought.
 *
 * Out of app.js, whole: it reads window.PANTRY and window.Store and nothing
 * of the app's own, and app.js keeps calling these under the same names.
 * Loaded before app.js.
 */
window.Shelf = (function () {
  'use strict';

  /* ---- what this household would have to go out for -----------------------
     Every ingredient carries x:1 when the storehouse did not stock it, and
     that answer is baked into the books. It is a fact about a shop, though,
     and the useful question in a kitchen is whether you have the thing in. So
     the flag becomes a default and the pantry answers over the top of it: keep
     the storehouse list untouched and nothing changes, tick things off it and
     the recipes follow you.

     free is a line with no weight, water is not shopping, and neither belongs
     on a list of what to buy. */
  /* Where a food comes from this week: 'h' in the kitchen already, 's' the
     storehouse, 'b' bought. Blake: "I should just be able to tell it what I
     have in my pantry, whether I pick it up from the storehouse or not." The
     kitchen answers first; then, while the household shops the storehouse,
     the storehouse order (with any line moved by hand); then the shop. */
  function foodSource(key) {
    var d = (window.PANTRY || {})[key];
    if (!d) return inPantry(key) ? 'h' : 'b';
    var k = window.Store.kitchen(key);
    if (k === 1) return 'h';
    /* A dried spice is in the cupboard unless somebody said it is not, here
       or on the storehouse list. */
    if (k === undefined && d.sp && window.Store.pantryHas(key, true)) return 'h';
    return restockSource(key);
  }
  /* Where a food comes from when the kitchen is out of it: the storehouse,
     while the household shops it and it carries it (or a line was moved
     there by hand), otherwise the shop. The one rule the list, the "ran out"
     lines and the On hand dots all read. */
  function restockSource(key) {
    if (!window.Store.opt('store', true)) return 'b';
    var sv = window.Store.src(key);
    if (sv) return sv;
    var d = (window.PANTRY || {})[key];
    return window.Store.pantryHas(key, !!(d && d.s)) ? 's' : 'b';
  }
  /* What the storehouse carries, which is what the Pantry's storehouse list
     edits: the order, as the household has changed it. */
  function storeCarries(key) {
    var d = (window.PANTRY || {})[key];
    return window.Store.pantryHas(key, d ? (d.s || !!d.sp) : true);
  }
  function inPantry(key) {
    var d = (window.PANTRY || {})[key];
    if (d) return foodSource(key) !== 'b';
    /* A key the pantry has never heard of defaults to kept, not to missing.
       Seasonings all share the "free" food key and go by their own name, so
       they are not in the pantry at all — defaulting those to missing put salt
       and vanilla on the shopping list under "to pick up", which is both wrong
       and exactly what the old flag never did. */
    /* A dried spice defaults to kept (d.sp): not on the order, but not a
       shopping trip either. Your own pantry still overrides it. */
    return window.Store.pantryHas(key, d ? (d.s || !!d.sp) : true);
  }

  /* Would you have to go out for this one parsed ingredient?
   *
   * One answer, asked in two places: the foot of a recipe lists what to buy,
   * and the ingredient lines themselves are marked. Those used to be two
   * separate pieces of reasoning, and they disagreed — the foot named paprika
   * while the line sat in the same colour as the flour above it, because the
   * foot had been taught about flagged seasonings and the line had not. Two
   * rules for one question will drift again, so there is one.
   *
   * A `free` line is a seasoning priced at nothing. Most are the salt and
   * pepper and cinnamon the storehouse carries and are rightly silent; `x`
   * marks the ones it does not. */
  function itemNeedsBuying(it) {
    if (!it || !it.k) return false;
    if (it.o) return false;            // "(optional)" on the line      // a line the food table could not place
    if (it.k === 'free') return !!it.x;
    return it.k !== 'water' && !inPantry(it.k);
  }

  /* The editor's "Needs beyond the staples", which is what the books' own
     field means too (tools/build-data.js: what you must buy to cook it at
     all). Typed in, it was shown nowhere. nutritionFor reads the names only
     to mark the ingredient lines they appear in — never for the calories —
     so a name in no line went nowhere: buttermilk named and not listed,
     nutmeg on a line the food table could not place. Those are said on the
     sheet. A name a placed line answers for is the shelf's to say, above,
     and so is a food the pantry knows by that name and you keep. */
  function alsoNeeds(r) {
    var P = window.PANTRY || {}, own = window.Store.pantryOwn() || {};
    // whole words: buttermilk is not the milk line, Stevia/Sweetener is the sweetener one
    var has = function (hay, w) {
      return !!w && new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(hay);
    };
    var named = function (map, l) { return Object.keys(map).filter(function (k) { return has(String(map[k].l || '').toLowerCase(), l); })[0]; };
    return String(r.extras || '').split(',').map(function (x) { return x.trim(); }).filter(function (n) {
      var l = n.toLowerCase();
      if (!l) return false;
      var placed = (r.ing || []).some(function (line, i) {
        var it = (r.ingp || [])[i], lab = it && it.k ? String((P[it.k] || {}).l || it.a || '').toLowerCase() : '';
        return !!(it && it.k) && (has(String(line).toLowerCase(), l) || has(lab, l) || has(l, lab));
      });
      var key = named(P, l) || named(own, l);
      return !placed && !(key && inPantry(key));
    });
  }

  /* ---- what is in the house ---------------------------------------------
     Blake, 2026-12: "I need style and intuitive way to select my pantry
     items", and of the four ways to fill it, "shopping fills it" was one. So
     a tick on the shopping list puts the food in the pantry.

     The trap in that is next week's list. Ticked once and kept for good, last
     week's chicken is "already in your kitchen" for ever, and the Walmart
     cart for the next chicken dinner goes off without any chicken. So foods
     are two kinds. What lasts (flour, rice, spices, sauces, butter) is
     bought once and used for months, and stays until somebody says it has
     run out. What gets used up (meat, milk, produce, bread, a can) is in the
     house on the strength of the tick, for the week it was bought for, and
     the next week's list asks for it again exactly as it always has. */
  var LASTS_IN = { Seasonings: 1, Condiments: 1, Baking: 1, Sugars: 1, 'Flour and pasta': 1, 'Beans, rice, potatoes': 1, Cereal: 1 };
  var USED_UP = { lime: 1, cilantro: 1, parsley: 1, mint: 1, black_beans: 1, white_beans: 1, pinto_beans: 1, lima_beans: 1, refried_beans: 1,
    tater_tots: 1, cilantro_lime_rice: 1, biscuit_dough: 1, pumpkin_puree: 1, evaporated_milk: 1, condensed_milk: 1 };
  var LASTS_TOO = { butter: 1, parmesan: 1, dry_milk: 1, whey: 1, cocoa_mix: 1, cake_mix: 1, pudding_mix: 1, gelatin_flavored: 1,
    gelatin_plain: 1, peppermint_tea: 1, crio_bru: 1 };
  function lasts(key) {
    var d = (window.PANTRY || {})[key];
    return !!d && (LASTS_TOO[key] === 1 || (LASTS_IN[d.c] === 1 && USED_UP[key] !== 1));
  }
  /* What goes off, so a week on it is worth asking after. Not a can: that is
     as good next year. */
  var GOES_OFF = { Fresh: 1, 'Dairy and eggs': 1, Meat: 1, Bread: 1 };
  function goesOff(key) {
    var d = (window.PANTRY || {})[key];
    return !!d && !lasts(key) && (GOES_OFF[d.c] === 1 || key === 'lime' || key === 'cilantro' || key === 'parsley' || key === 'mint');
  }
  /* A thing typed onto the list ("Milk", "Bananas") is the food of that name,
     or nothing: paper towels are not in the pantry. The whole name only, so
     "milk of magnesia" is not milk. */
  function foodNamed(label) {
    var P = window.PANTRY || {}, l = String(label || '').trim().toLowerCase(), one = l.replace(/s$/, '');
    if (!l) return '';
    // the books' bare "chicken" is the canned kind; nobody's shopping list means that
    if (one === 'chicken') return 'chicken_breast';
    var al = (window.Nutrition && window.Nutrition.ALIASES) || {};
    var k = al.hasOwnProperty(l) ? al[l] : al.hasOwnProperty(one) ? al[one] : '';
    if (k && P[k]) return k;
    return Object.keys(P).filter(function (x) { var n = P[x].l.toLowerCase(); return n === l || n.replace(/s$/, '') === one; })[0] || '';
  }
  /* Food key -> 1 bought for this week or next, 2 only last week's. Made once
     for each change to the weeks: cooking is asked of 600 recipes at a time. */
  var boughtOf = null, boughtIs = {};
  function bought() {
    var t = window.Store.ticked ? window.Store.ticked() : null;
    if (!t) return {};
    if (t === boughtOf) return boughtIs;
    var out = {};
    t.forEach(function (x) {
      var k = x.l ? foodNamed(x.l) : x.k;
      if (!k || !(window.PANTRY || {})[k] || out[k] === 1) return;
      out[k] = x.old ? 2 : 1;
    });
    boughtOf = t; boughtIs = out;
    return out;
  }
  /* In the house now. Bought this week, or said to be there and not run out.
     Last week's shopping counts only where it is likely to be there still,
     milk and onions rather than the chicken, until the Pantry has asked. */
  function have(key) {
    var d = (window.PANTRY || {})[key];
    if (!d) return false;
    var b = bought()[key];
    if (b === 1) return true;
    if (window.Store.low(key)) return false;
    if (foodSource(key) === 'h') return true;
    if (b === 2 && likelyLeft(key)) return true;
    // the two are one thing in a cupboard: cooked rice is rice and a pan
    return key === 'rice_cooked' && have('rice_dry');
  }
  function likelyLeft(key) {
    var d = (window.PANTRY || {})[key];
    return goesOff(key) && d.c !== 'Meat' && d.c !== 'Bread';
  }
  /* Said to be there, or not. Off takes back a tick as well, or a food bought
     this week could not be taken off at all. Where it is restocked from (src)
     is left alone: that is a fact about the shop, not about the shelf. */
  function setHave(key, on) {
    var d = (window.PANTRY || {})[key], S = window.Store;
    if (!d) return;
    S.batch(function () {
      if (on) {
        if (S.kitchen(key) !== 1 && foodSource(key) !== 'h') S.setKitchen(key, 1);
        if (S.low(key)) S.setLow(key, false);
      } else {
        if (d.sp ? S.kitchen(key) !== 0 : S.kitchen(key) !== undefined) S.setKitchen(key, d.sp ? 0 : null);
        untickFood(key);
      }
      if (key === 'rice_dry') setHave('rice_cooked', on);
    });
  }
  function untickFood(key) {
    var S = window.Store;
    (S.ticked ? S.ticked() : []).slice().forEach(function (t) {
      if ((t.l ? foodNamed(t.l) : t.k) === key) S.untick(t.w, t.k);
    });
  }
  /* "Still have these?", answered. Yes is said of the kitchen from then on,
     in place of last week's tick, which has said what it had to say. */
  function stillHave(key, yes) {
    if (!yes) { setHave(key, false); return; }
    window.Store.batch(function () {
      if (window.Store.kitchen(key) !== 1) window.Store.setKitchen(key, 1);
      untickFood(key);
    });
  }
  /* A tick on the shopping list, and what it says about the pantry. What was
     so before is remembered for as long as the app is open, so a tick that
     was a slip of the thumb puts back exactly what it changed: the staple
     that had run out is out again, and still on the list. */
  var wasSo = {};
  function tick(key) {
    var S = window.Store, on = !S.isChecked(key), ex = (S.extras ? S.extras() : {})[key];
    var food = (window.PANTRY || {})[key] ? key : ex ? foodNamed(ex.l) : '';
    S.batch(function () {
      S.toggleChecked(key);
      if (!food) return;
      if (on) {
        wasSo[food] = { low: S.low(food), kit: S.kitchen(food) };
        if (S.low(food)) S.setLow(food, false);
        if (lasts(food) && foodSource(food) !== 'h') S.setKitchen(food, 1);
        return;
      }
      untell(food);
    });
  }
  function untell(food) {
    var S = window.Store, was = wasSo[food], d = window.PANTRY[food];
    delete wasSo[food];
    if (was) {
      if (S.kitchen(food) !== was.kit) S.setKitchen(food, was.kit === undefined ? null : was.kit);
      if (was.low) S.setLow(food, true);
    } else if (lasts(food) && S.kitchen(food) === 1) S.setKitchen(food, d.sp ? 0 : null);
  }
  function untickAll() {
    var S = window.Store, ex = S.extras ? S.extras() : {};
    S.batch(function () {
      Object.keys(S.state.checked).forEach(function (k) {
        var food = (window.PANTRY || {})[k] ? k : ex[k] ? foodNamed(ex[k].l) : '';
        if (food) untell(food);
      });
      S.clearChecked();
    });
  }
  /* The lines of a built list (src/list.js) that the week's dinners want and
     the kitchen is said to have, and that get used up: the meat, the milk, a
     can of beans. Having some is not having enough, and nothing here knows
     how much there is, so List asks about these out loud and the Walmart
     button on Week says that it left them out. */
  function usedUpHere(built) {
    var g = built.groups.filter(function (x) { return x.src === 'h'; })[0];
    return g ? g.items.filter(function (it) { return it.meals.length && (window.PANTRY || {})[it.key] && !lasts(it.key); }) : [];
  }
  /* What a recipe asks for that is not in the house: food keys, and the name
     of anything the food table could not place. `has` stands in for have
     while a pantry is still being filled in (src/pantry.js). */
  function lacks(r, has) {
    var out = [], seen = {}, P = window.PANTRY || {};
    has = has || have;
    if (!(r.ingp || []).length) return [''];
    r.ingp.forEach(function (it) {
      if (!it || !it.k || it.o || it.k === 'water') return;
      var k = it.k;
      if (k === 'free') { if (!it.x) return; k = it.a || 'a seasoning'; } else if (!P[k] || has(k)) return;
      if (!seen[k]) { seen[k] = 1; out.push(k); }
    });
    // the line above is quick and this is not, so it is asked only of what is nearly there
    if (out.length < 2) alsoNeeds(r).forEach(function (n) { out.push(n); });
    return out;
  }
  function canCook(r, has) { return !lacks(r, has).length; }

  function missingFor(r) {
    var out = [], seen = {};
    (r.ingp || []).forEach(function (it) {
      // bought this week is not a trip any more
      if (!itemNeedsBuying(it) || bought()[it.k] === 1) return;
      if (it.k === 'free') {
        var extra = it.a || 'a seasoning';
        if (!seen[extra]) { seen[extra] = 1; out.push(extra); }
        return;
      }
      if (it.k === 'water' || inPantry(it.k)) return;
      var d = (window.PANTRY || {})[it.k];
      var label = d ? d.l : (it.a || String(it.k).replace(/_/g, ' '));
      if (!seen[label]) { seen[label] = 1; out.push(label); }
    });
    return out;
  }

  /* Whether a written ingredient line is something you would have to go out
     for. ingp runs parallel to ing, so line i asks about food i. */
  function lineNeedsBuying(r, ix) {
    var it = (r.ingp || [])[ix];
    return itemNeedsBuying(it) && bought()[it.k] !== 1;
  }

  return { foodSource: foodSource, restockSource: restockSource, storeCarries: storeCarries, inPantry: inPantry,
    itemNeedsBuying: itemNeedsBuying, alsoNeeds: alsoNeeds, missingFor: missingFor, lineNeedsBuying: lineNeedsBuying,
    lasts: lasts, goesOff: goesOff, likelyLeft: likelyLeft, foodNamed: foodNamed, bought: bought, usedUpHere: usedUpHere, have: have, setHave: setHave, stillHave: stillHave,
    tick: tick, untickAll: untickAll, lacks: lacks, canCook: canCook };
})();
