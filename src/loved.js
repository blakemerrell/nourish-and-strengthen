/* The recipes you love, and the meals you love them for: Cook's first page
 * (a short list for each meal, under Breakfast, Lunch, Dinner and Snacks),
 * the cards that fill those lists one recipe at a time, and the one answer
 * to "is this starred?" that the rest of the app asks.
 *
 * Blake: "I need style and intuitive way to select my pantry items, pick
 * recipes I love and will eat often and assign them to meals I choose." The
 * app had three ways of saying "I like this" (a star, a rating after it was
 * cooked, a pin for every day) and none of them said for which meal. Now it
 * is one, Love it, and it asks which.
 *
 * Whose a list is follows who eats it. Dinner is the household's: one
 * dinner is cooked, so one list is kept, where the stars and the ratings
 * already were, and everybody on the code sees it. Breakfast, lunch and
 * snacks are each person's own, and go in their own record (the part 'lv',
 * src/mydayparts.js), which only their sign-in can read.
 *
 * Nothing that was starred or rated before this is lost, and nothing was
 * moved to keep it:
 *   dinner       a dinner that is starred, or anything rated Favourite
 *   the rest     what you have said here; and, until you have, a breakfast,
 *                lunch or snack the household had starred, for everybody in it
 *   no meal      a starred recipe from a shelf that is not a meal (Grandma
 *                Wilberg's pies, a jar of taco seasoning): saved, under Other
 *   not for me   a dinner is the household's "Not again" (a rating of -1);
 *                the rest is your own never-list (mSetNever)
 *
 * A part of app.js in a file of its own. app.js calls HiveParts.loved(app)
 * once, as it starts. It reads from `app` what it is handed (the list is
 * held by tests/scope.test.js) and reaches RECIPES and BY_ID through LIVE.
 * It hands back: loved, rated and rate, toggle, star (toggle, and say so),
 * homeHTML (the page), recipeHTML (the line on a recipe), drawSheet and shut
 * (the cards and a recipe's menu), MLOVE, the store the sync reads, and the
 * lists and their words for the week that is planned from them
 * (src/weekmeals.js).
 * Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).loved = function (app) {
  'use strict';

  var S = app.S;
  var LIVE = app.LIVE;
  var MEAL_SECS = app.MEAL_SECS;
  var close = app.close;
  var keepingFocus = app.keepingFocus;
  var mFoldDue = app.mFoldDue;
  var mNever = app.mNever;
  var mPut = app.mPut;
  var mSetNever = app.mSetNever;
  var mStamp = app.mStamp;
  var mToast = app.mToast;
  var modeAllows = app.modeAllows;
  var openQuickAdd = app.openQuickAdd;
  var openRecipe = app.openRecipe;
  var pushSheet = app.pushSheet;
  var pwIsDinner = app.pwIsDinner;
  var pwMain = app.pwMain;
  var rememberOpener = app.rememberOpener;
  var renderBrowse = app.renderBrowse;
  var renderModal = app.renderModal;
  var secArt = app.secArt;
  var timeMins = app.timeMins;

  var shelf = window.Shelf;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* The four meals, and how many of each makes a rotation: dinner is the one
     people tire of, and about eight is a fortnight without the same one
     twice in a week. The others repeat happily. */
  var MEALS = [
    { k: 'b', n: 'Breakfast', many: 'breakfasts', good: 4 },
    { k: 'l', n: 'Lunch', many: 'lunches', good: 4 },
    { k: 'd', n: 'Dinner', many: 'dinners', good: 8 },
    { k: 's', n: 'Snacks', many: 'snacks', good: 4 }
  ];
  var OTHER = { k: 'o', n: 'Other', many: 'saved recipes', good: 0 };
  function meal(k) { return MEALS.filter(function (m) { return m.k === k; })[0] || OTHER; }

  /* ------------------------------------------------------- what is kept
     Your own breakfasts, lunches and snacks, by recipe: 'b', 'ls', and '' for
     one you have taken off, which has to be said out loud because the same
     recipe can be starred in the household, and because a key that is missing
     is one your other phone has never heard of. The key is the recipe's id
     behind an r: the years in src/signin.js are told by a key that starts
     with four digits, and a bare id one day will. */
  var MLOVE = (function () {
    try {
      var v = JSON.parse(localStorage.getItem('bsc.mealLists'));
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch (e) { /* a broken one starts again */ }
    return {};
  })();
  function keyOf(r) { return 'r' + r.id; }

  /* The meal a recipe is written for, by the section of the book it is in,
     as Nourish and Plan my week already have it; and, for one you wrote, by
     the section you gave it. '' is a shelf that is not a meal. */
  function home(r) {
    if (pwIsDinner(r)) return 'd';
    var at = r.book + '-' + r.secNum;
    if (MEAL_SECS.b.indexOf(at) >= 0) return 'b';
    if (MEAL_SECS.l.indexOf(at) >= 0) return 'l';
    if (MEAL_SECS.s.indexOf(at) >= 0) return 's';
    if (r.book === 3) {
      var s = String(r.secName || '');
      return /breakfast/i.test(s) ? 'b' : /lunch/i.test(s) ? 'l' : /dinner|supper/i.test(s) ? 'd' : /snack|dessert|treat/i.test(s) ? 's' : '';
    }
    return '';
  }

  function onDinner(r) { return window.Store.rating(r.id) === 2 || (window.Store.isFav(r.id) && home(r) === 'd'); }
  function mine(r) {
    var v = MLOVE[keyOf(r)];
    if (typeof v === 'string') return v;
    var h = home(r);
    return h && h !== 'd' && window.Store.isFav(r.id) ? h : '';
  }
  // the meals it is loved for, in the order they are eaten: '', 'd', 'bl'
  function mealsOf(r) {
    var m = mine(r), d = onDinner(r);
    return MEALS.filter(function (x) { return x.k === 'd' ? d : m.indexOf(x.k) >= 0; }).map(function (x) { return x.k; }).join('');
  }
  function loved(r) { return !!mealsOf(r) || (!home(r) && window.Store.isFav(r.id)); }
  function disliked(r) { return window.Store.rating(r.id) === -1 || mNever(r.id); }

  function putMine(r, v) {
    if (v === mine(r)) return;
    mFoldDue();
    MLOVE[keyOf(r)] = v;
    if (mPut('bsc.mealLists', MLOVE)) mStamp('lv', keyOf(r));
  }
  /* The meals, set: dinner in the household's, the rest in yours, and
     whatever said "not for me" taken back by any of them. */
  function setMeals(r, on) {
    var St = window.Store, id = r.id, d = on.indexOf('d') >= 0;
    St.batch(function () {
      if (d && !onDinner(r)) { if (home(r) === 'd') St.toggleFav(id); else St.setRating(id, 2); }
      if (!d && onDinner(r)) {
        if (home(r) === 'd' && St.isFav(id)) St.toggleFav(id);
        if (St.rating(id) === 2) St.setRating(id, 0);
      }
      if (on && St.rating(id) === -1) St.setRating(id, 0);
    });
    putMine(r, on.replace('d', ''));
    if (on && mNever(id)) mSetNever(id, false);
  }
  function unlove(r) {
    setMeals(r, '');
    if (!home(r) && window.Store.isFav(r.id)) window.Store.toggleFav(r.id);
  }
  /* The star, anywhere in the app. On: the meal it is written for, or only
     saved when it has none. Off: every list it was on. */
  function toggle(r) {
    if (loved(r)) { unlove(r); return; }
    if (home(r)) setMeals(r, home(r)); else window.Store.toggleFav(r.id);
  }
  /* "Not for me". Of the household's dinners it is said for the table, and is
     the "Not again" the week has always kept to; said of your own lunch, even
     a lunch that is somebody else's idea of a dinner, it is for you alone. */
  function dislike(r, k) {
    var table = k === 'd' || onDinner(r);
    unlove(r);
    if (table) window.Store.setRating(r.id, -1); else mSetNever(r.id, true);
  }
  function likeAgain(r) {
    if (window.Store.rating(r.id) === -1) window.Store.setRating(r.id, 0);
    if (mNever(r.id)) mSetNever(r.id, false);
  }

  /* "How was it?", asked of a dinner that was cooked (the day's sheet, and
     Today's). Love it is this same list. "Good" used to be a third answer;
     what it said still counts for a little in Plan my week. */
  function rated(id) {
    var r = LIVE.BY_ID[id];
    return r && onDinner(r) ? 2 : window.Store.rating(id);
  }
  function rate(id, v) {
    var r = LIVE.BY_ID[id];
    if (!r) return;
    if (v === 2) setMeals(r, onDinner(r) ? mealsOf(r).replace('d', '') : mealsOf(r) + 'd');
    else if (window.Store.rating(id) === -1) likeAgain(r);
    else dislike(r, 'd');
  }

  /* As it stood, so Undo puts back exactly that. Your own meals are put back
     as words, never as a missing key: what has been stamped has to be said. */
  function snap(r) {
    return { id: r.id, fav: window.Store.isFav(r.id), rate: window.Store.rating(r.id), mine: mine(r), never: mNever(r.id) };
  }
  function restore(b) {
    var St = window.Store, r = LIVE.BY_ID[b.id];
    if (!r) return;
    St.batch(function () {
      if (St.isFav(b.id) !== b.fav) St.toggleFav(b.id);
      if (St.rating(b.id) !== b.rate) St.setRating(b.id, b.rate);
    });
    putMine(r, b.mine);
    if (mNever(b.id) !== b.never) mSetNever(b.id, b.never);
  }

  /* ------------------------------------------------- said of a recipe */
  function setUp() { return window.Store.opt('kitset', false); }
  function mins(r) {
    var t = r.time ? timeMins(r) : 0;
    return !t ? '' : t < 90 ? t + ' min' : t < 1440 ? String(Math.round(t / 30) / 2) + ' hr' : 'a day or more';
  }
  function facts(r, bold) {
    var b = function (s) { return bold ? '<b>' + s + '</b>' : s; };
    return [mins(r) && b(mins(r)), r.macro ? Math.round(r.macro.kcal) + ' kcal' : '', r.macro ? b(Math.round(r.macro.p) + ' g protein') : ''].filter(Boolean).join(' \u00b7 ');
  }
  function foodName(k) {
    var d = (window.PANTRY || {})[k], l = d ? d.l : String(k);
    // "BBQ sauce" and "Crio Bru" keep their capitals; "Ground beef" in the middle of a sentence does not
    return /^[A-Z][A-Z]| [A-Z]/.test(l) ? l : l.charAt(0).toLowerCase() + l.slice(1);
  }
  /* What it still needs, asked of the Pantry. Before the kitchen has been
     gone through there is nothing to ask, and a guess would read as fact. */
  function needHTML(r, quiet) {
    if (!setUp()) return '';
    var n = shelf.lacks(r).filter(Boolean);
    if (!n.length) return quiet ? '' : '<span class="lv-ok">You have everything</span>';
    return '<span class="lv-nd">Needs ' + (n.length < 3 ? n.map(foodName).map(esc).join(' and ') : n.length + ' things') + '</span>';
  }
  /* What it is made of, for the dot, the paper under the picture and not
     dealing two alike in a row. Plan my week's own answer (pwProt) calls
     anything that is not chicken or pork beef, which is how tuna and a
     crawfish boil came out brown. */
  function meat(r) {
    var m = pwMain(r);
    return !m ? 'me' : /chicken|turkey/.test(m) ? 'ch' : /tuna|salmon|crawfish|clam|shrimp|fish/.test(m) ? 'fi' : /pork|ham|bacon|spam|sausage/.test(m) ? 'pk' : 'bf';
  }
  function tintOf(r) { return 'lv-' + meat(r); }
  function artHTML(r) {
    var a = secArt(r.secName);
    return a ? '<img src="' + esc(a) + '" alt="" draggable="false" decoding="async">' : '';
  }
  function chipsHTML(on, attr) {
    return '<div class="lv-chs" role="group" aria-label="The meals it is on">' + MEALS.map(function (m) {
      return '<button type="button" class="pn-ch" ' + attr + '="' + m.k + '" aria-pressed="' + (on.indexOf(m.k) >= 0) + '">' + m.n + '</button>';
    }).join('') + '</div>';
  }
  // "your breakfasts and dinners"
  function listSay(on) {
    var w = MEALS.filter(function (m) { return on.indexOf(m.k) >= 0; }).map(function (m) { return m.many; });
    return 'your ' + (w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1] : w[0]);
  }

  /* ------------------------------------------------------- the lists */
  function listOf(k) {
    return LIVE.RECIPES.filter(function (r) {
      return k === 'o' ? loved(r) && !mealsOf(r) : mealsOf(r).indexOf(k) >= 0;
    });
  }
  /* Ready to cook first, then the nearest to it, then by name, so the list
     answers "what could we have tonight?" from the top. */
  function inOrder(list) {
    return list.map(function (r) { return { r: r, n: setUp() ? shelf.lacks(r).length : 0 }; })
      .sort(function (a, b) { return a.n - b.n || (a.r.name < b.r.name ? -1 : 1); });
  }
  function rowHTML(x) {
    var r = x.r, id = esc(String(r.id)), need = needHTML(r, true);
    return '<div class="lv-rw ' + tintOf(r) + '"><i aria-hidden="true"></i><button type="button" class="lv-m" data-open="' + id + '"><b>' + esc(r.name) + '</b><small>' + facts(r) + '</small>' +
      (need ? '<small>' + need + '</small>' : '') + '</button>' +
      '<button type="button" class="lv-x" data-lvmore="' + id + '" aria-label="More for ' + esc(r.name) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button></div>';
  }
  function tabsHTML(at, attr, other) {
    return '<div class="lv-ml' + (other ? ' lv-ml5' : '') + '" role="group" aria-label="Meals">' + MEALS.concat(other ? [OTHER] : []).map(function (m) {
      return '<button type="button" ' + attr + '="' + m.k + '" aria-pressed="' + (at === m.k) + '">' + m.n + '</button>';
    }).join('') + '</div>';
  }
  function inviteHTML(k) {
    var r = deckFor(k)[0], m = meal(k);
    if (!r) return '<p class="pn-hint">Nothing on this list yet. Star a recipe, and say which meal it is for.</p>';
    return '<button type="button" class="pn-kit lv-inv ' + tintOf(r) + '" data-lvact="deck"><span>' + artHTML(r) + '</span>' +
      '<span><b>Pick the ' + m.many + ' you love</b><em>One card at a time' + (setUp() ? ', starting with what your kitchen can make' : '') + '.</em><i>Start</i></span></button>';
  }
  function whose(k, n) {
    if (k === 'o') return 'Saved, on no meal yet';
    if (k !== 'd') return 'Just yours';
    var p = window.Store.house ? (window.Store.members || []).length : 0;
    return p === 2 ? 'Shared by you both' : p > 2 ? 'Shared by your household' : n + (n === 1 ? ' dinner' : ' dinners');
  }
  function linkHTML(attrs, t, sub) {
    return '<button type="button" class="lv-go" ' + attrs + '><span>' + t + '</span><small>' + (sub ? sub + ' ' : '') + '<span aria-hidden="true">\u203a</span></small></button>';
  }
  function homeHTML(kitInvite) {
    var any = LIVE.RECIPES.some(loved), other = any && listOf('o').length > 0;
    if (S.lvMeal === 'o' && !other) S.lvMeal = 'd';
    var k = S.lvMeal || 'd', html;
    if (!any) {
      /* The first time: one thing to do, and the two after it in words, in
         the order they make each other useful. */
      var step = function (attrs, t, s) { return '<button type="button" class="lv-st" ' + attrs + '><b>' + t + '</b><small>' + s + '</small></button>'; };
      html = (setUp() ? inviteHTML('d') : kitInvite) +
        (setUp() ? '' : step('data-lvact="deck"', 'Then pick the recipes you love', 'One card at a time. A few for each meal is plenty.')) +
        step('data-cookgo="plan"', 'Then put them on your week', 'Tap a dish onto a day, or let Plan fill them.');
    } else {
      var list = inOrder(listOf(k)), ready = list.filter(function (x) { return !x.n; }).length;
      html = tabsHTML(k, 'data-lvmeal', other) + (list.length ?
        '<p class="lv-hd"><span>' + whose(k, list.length) + '</span>' + (setUp() ? '<span>' + ready + ' of ' + list.length + ' ready to cook</span>' : '') + '</p>' +
        '<div class="lv-list">' + list.map(rowHTML).join('') + '</div>' +
        (k === 'o' ? '' : '<button type="button" class="pw-go lv-find" data-lvact="deck">Find more ' + meal(k).many + '</button>') : inviteHTML(k));
    }
    return '<div class="lv">' + html + '<p class="lv-hd lv-all"><span>Everything else</span></p>' +
      linkHTML('data-books="1"', 'The books', LIVE.RECIPES.length + ' recipes') +
      linkHTML('data-lvgo="newRecipe"', 'Write your own') + linkHTML('data-lvgo="bookBtn"', 'Print a book') + '</div>';
  }

  /* On a recipe's own page, under its name: what the star meant. One moved
     from Dinner to Lunch has Dinner tapped off first, and is on nothing for a
     moment: the chips stay up (S.lvKeep) until the recipe is left. */
  function recipeHTML(r, always) {
    if (loved(r) || always || S.lvKeep === r.id) return '<div class="lv-on"><span>' + (mealsOf(r) ? 'You love it for' : loved(r) ? 'Saved. Put it on a meal' : 'Put it on') + '</span>' + chipsHTML(mealsOf(r), 'data-lvon') + '</div>';
    if (disliked(r)) return '<p class="lv-no">Not for ' + (window.Store.rating(r.id) === -1 && window.Store.house ? 'your household' : 'you') + ', so never suggested. <button type="button" data-lvact="again">Suggest it again</button></p>';
    return '';
  }

  /* --------------------------------------------------------- the cards
     What is dealt first is what your kitchen can nearly make, then what has
     the protein for its calories, then the book's own score, and never the
     same meat twice running. The protein counts up to a point and no further,
     and a dinner has to be one: crawfish boiled on its own, 118 calories and
     nearly all protein, was the fourth card dealt. One you skipped lately goes
     to the back, or the same card would be first every time. */
  var SKIP_DAYS = 30;
  function skips() {
    try { var v = JSON.parse(localStorage.getItem('sh.lvSkip')); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
  }
  function setSkip(id, on) {
    var v = skips(), cut = Date.now() - SKIP_DAYS * 86400000;
    Object.keys(v).forEach(function (k) { if (!(v[k] > cut)) delete v[k]; });
    if (on) v[id] = Date.now(); else delete v[id];
    try { localStorage.setItem('sh.lvSkip', JSON.stringify(v)); } catch (e) { /* private mode */ }
  }
  function fresh(r) { return !loved(r) && !disliked(r); }
  function deckFor(k) {
    var sk = skips(), cut = Date.now() - SKIP_DAYS * 86400000;
    var c = LIVE.RECIPES.filter(function (r) { return home(r) === k && r.macro && r.macro.kcal > 0 && fresh(r) && modeAllows(r); }).map(function (r) {
      var m = r.macro, small = (k === 'd' || k === 'l') && m.kcal < 250;
      return { r: r, p: meat(r), v: (r.score || 0) / 25 + Math.min(0.13, m.p / m.kcal) * 22 - shelf.lacks(r).length * 1.6 - (small ? 3 : 0) - (sk[r.id] > cut ? 100 : 0) };
    }).sort(function (a, b) { return b.v - a.v || (a.r.name < b.r.name ? -1 : 1); });
    /* Not the meat of the last card, nor of the one before it where the next
       sixteen hold anything else: one apart was chicken, beef, chicken, beef. */
    var out = [], last = '', prev = '';
    var at = function (ok) { for (var i = 0; i < Math.min(16, c.length); i++) { if (ok(c[i].p)) return i; } return -1; };
    while (c.length) {
      var j = at(function (p) { return p !== last && p !== prev; });
      if (j < 0) j = Math.max(0, at(function (p) { return p !== last; }));
      prev = last; last = c[j].p;
      out.push(c.splice(j, 1)[0].r);
    }
    return out;
  }
  function deal(k) { S.loveSheet = { meal: k, q: deckFor(k).map(function (r) { return r.id; }), on: k, hist: [] }; }
  /* The card on top: one that somebody else has loved, or said no to, since
     these were dealt is passed over. */
  function top() {
    var z = S.loveSheet;
    while (z.q.length && !(LIVE.BY_ID[z.q[0]] && fresh(LIVE.BY_ID[z.q[0]]))) z.q.shift();
    return z.q.length ? LIVE.BY_ID[z.q[0]] : null;
  }
  function open() {
    rememberOpener();
    pushSheet({ lv: 1 });
    renderModal();
    var h = $('pnT');
    if (h) h.focus();
  }
  function cardHTML(r, under, on) {
    return '<div class="lv-cd ' + tintOf(r) + (under ? ' under" aria-hidden="true" inert' : '" id="lvCard"') + '><div class="lv-art">' + artHTML(r) + '</div>' +
      '<div class="lv-w"><h3>' + esc(r.name) + '</h3><p>' + facts(r, true) + '</p>' + (needHTML(r) ? '<p>' + needHTML(r) + '</p>' : '') +
      '<p class="lv-put">Put it on</p>' + chipsHTML(on, under ? 'data-lvund' : 'data-lvput') +
      '<button type="button" class="lv-see" data-lvact="see">See the recipe</button></div>' +
      '<span class="lv-stp y" aria-hidden="true">Love it</span><span class="lv-stp n" aria-hidden="true">Not for me</span></div>';
  }
  function deckHTML() {
    var z = S.loveSheet, m = meal(z.meal), r = top(), nx = r && LIVE.BY_ID[z.q[1]], n = listOf(z.meal).length;
    return '<div class="scrim pn-scrim"><div class="sheet pn-sheet lv-deck" role="dialog" aria-modal="true" aria-labelledby="pnT">' +
      '<h2 class="sr-only" id="pnT" tabindex="-1">Pick the ' + m.many + ' you love</h2>' +
      '<div class="pn-top"><button type="button" data-lvact="undo"' + (z.hist.length ? '' : ' disabled') + '>Undo</button><button type="button" class="sheet-done pn-x">Done</button></div>' +
      tabsHTML(z.meal, 'data-lvdeck') +
      '<div class="pn-bar" aria-hidden="true"><i style="width:' + Math.min(100, Math.round(n / m.good * 100)) + '%"></i></div>' +
      '<p class="pn-say" role="status">' + (n >= m.good ? n + ' picked. That\u2019s a good rotation, stop whenever you like.' : n + ' picked. About ' + m.good + ' makes a good rotation.') + '</p>' +
      (r ? '<div class="lv-dk">' + (nx ? cardHTML(nx, true, z.meal) : '') + cardHTML(r, false, z.on) + '</div>' +
        '<div class="lv-ac"><button type="button" class="q" data-lvact="no">Not for me</button><button type="button" class="k" data-lvact="skip">Skip</button>' +
        '<button type="button" class="y" data-lvact="yes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z"/></svg>Love it</button></div>'
        : '<p class="pn-hint">That\u2019s all of the ' + m.many + '. Any other recipe can go on this list too: open it, and tap its star.</p>') +
      '</div></div>';
  }
  function still() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  /* One card answered. It is thrown first and written second, so the thumb
     sees it go; and the next one is on top before the writing, which redraws,
     would have drawn the old one back. */
  function act(w) {
    var z = S.loveSheet, r = z && z.q && top(), c = $('lvCard');
    if (!r || z.busy) return;
    z.busy = true;
    var go = function () {
      z.hist.push({ was: snap(r), on: z.on, q: z.q.slice(), skip: w === 'skip' });
      var on = z.on || z.meal;
      z.q.shift();
      if (w === 'skip') z.q.push(r.id);
      z.on = z.meal; z.busy = false;
      if (w === 'skip') setSkip(r.id, true);
      else if (w === 'yes') setMeals(r, on);
      else dislike(r, z.meal);
      redraw();
    };
    if (!c || w === 'skip' || still()) { go(); return; }
    c.classList.remove('drag');
    c.classList.add(w === 'yes' ? 'go-y' : 'go-n');
    c.style.transform = '';
    setTimeout(go, 190);
  }
  function undo() {
    var z = S.loveSheet, h = z && z.hist && z.hist.pop();
    if (!h || z.busy) return;
    z.q = h.q; z.on = h.on;
    if (h.skip) setSkip(h.was.id, false); else restore(h.was);
    redraw();
  }
  function redraw() {
    renderModal();
    if (S.view === 'browse') keepingFocus(renderBrowse);
  }

  /* Swiped. Right is Love it, left is Not for me, and anything short of a
     quarter of the card goes back where it was. Listened for on the document,
     because a card is drawn again whenever the household says something. */
  var drag = null;
  document.addEventListener('pointerdown', function (e) {
    var c = S.loveSheet && !S.openId && e.target.closest && e.target.closest('#lvCard');
    if (!c || e.target.closest('button') || S.loveSheet.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { c: c, x: e.clientX, d: 0, id: e.pointerId };
    try { c.setPointerCapture(e.pointerId); } catch (ex) { /* already let go */ }
    c.classList.add('drag');
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.d = e.clientX - drag.x;
    drag.c.style.transform = 'translateX(' + drag.d + 'px) rotate(' + drag.d / 22 + 'deg)';
    var y = drag.c.querySelector('.lv-stp.y'), n = drag.c.querySelector('.lv-stp.n');
    y.style.opacity = Math.max(0, Math.min(1, drag.d / 80));
    n.style.opacity = Math.max(0, Math.min(1, -drag.d / 80));
  });
  function letGo(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var g = drag;
    drag = null;
    g.c.classList.remove('drag');
    if (e.type === 'pointerup' && Math.abs(g.d) > 90 && $('lvCard') === g.c) { act(g.d > 0 ? 'yes' : 'no'); return; }
    g.c.style.transform = '';
    Array.prototype.forEach.call(g.c.querySelectorAll('.lv-stp'), function (s) { s.style.opacity = 0; });
  }
  document.addEventListener('pointerup', letGo);
  document.addEventListener('pointercancel', letGo);
  document.addEventListener('keydown', function (e) {
    if (!S.loveSheet || !S.loveSheet.q || S.openId || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') act('yes'); else if (e.key === 'ArrowLeft') act('no');
  });

  /* ---------------------------------------------- a recipe's own menu */
  function moreHTML() {
    var r = LIVE.BY_ID[S.loveSheet.more];
    if (!r) return '';
    var row = function (a, t, s) { return '<button type="button" class="dsh-row" data-lvact="' + a + '"><span><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span></button>'; };
    return '<div class="scrim lv-foot no-print" data-close="1"><div class="sheet dsh-sheet" role="dialog" aria-modal="true" aria-labelledby="pnT">' +
      '<div class="sheet-top"><div class="sheet-eyebrow">' + facts(r) + '</div><button type="button" class="sheet-x" data-close="1" aria-label="Close">&times;</button></div>' +
      '<div class="dsh-body"><h2 class="dsh-h" id="pnT" tabindex="-1">' + esc(r.name) + '</h2>' + recipeHTML(r, !disliked(r)) + '<div class="dsh-rows">' +
      row('week', 'Put it on the week') + (loved(r) ? row('off', 'Take it off my lists') : '') +
      (disliked(r) ? '' : row('never', 'Not for me', 'Never suggested again. You can still find it by name.')) + '</div></div></div></div>';
  }
  function drawSheet(root) { root.innerHTML = S.loveSheet.q ? deckHTML() : moreHTML(); }
  function shut() { S.loveSheet = null; }

  /* What was just done, in words, with a way back out of it. */
  var back = null;
  function say(text, was) { back = was; mToast(text, was ? '1' : '', 'data-lvundo'); }
  function starSay(r, was) {
    var on = mealsOf(r);
    say(on ? 'On ' + listSay(on) + '.' : loved(r) ? 'Saved. Tap a meal to put it on a list.' : 'Off your lists.', was);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-lvact], [data-lvmeal], [data-lvdeck], [data-lvput], [data-lvon], [data-lvmore], [data-lvgo], [data-lvundo], [data-books]') : null;
    if (!t) return;
    var d = t.dataset, r;
    if (d.books) { S.books = d.books === '1'; renderBrowse(); window.scrollTo(0, 0); return; }
    if (d.lvmeal) { S.lvMeal = d.lvmeal; keepingFocus(renderBrowse); return; }
    if (d.lvdeck) { S.lvMeal = d.lvdeck; deal(d.lvdeck); redraw(); return; }
    if (d.lvgo) { var b = $(d.lvgo); if (b) b.click(); return; }
    if (d.lvundo) { if (back) restore(back); back = null; redraw(); return; }
    if (d.lvmore) { S.loveSheet = { more: LIVE.BY_ID[d.lvmore] ? LIVE.BY_ID[d.lvmore].id : '' }; open(); return; }
    if (d.lvput) {
      var z = S.loveSheet;
      if (!z || !z.q) return;
      z.on = MEALS.map(function (m) { return m.k; }).filter(function (k) { return (z.on.indexOf(k) >= 0) !== (k === d.lvput); }).join('');
      renderModal();
      return;
    }
    // the recipe these are about: the one open, or the one whose menu is up
    r = LIVE.BY_ID[S.openId || (S.loveSheet && S.loveSheet.more)];
    if (d.lvon) {
      if (!r) return;
      var on = mealsOf(r), next = MEALS.map(function (m) { return m.k; }).filter(function (k) { return (on.indexOf(k) >= 0) !== (k === d.lvon); }).join('');
      S.lvKeep = r.id;
      setMeals(r, next);
      redraw();
      return;
    }
    var a = d.lvact;
    if (a === 'deck') { startDeck(S.lvMeal); return; }
    if (a === 'yes' || a === 'no' || a === 'skip') { act(a); return; }
    if (a === 'undo') { undo(); return; }
    if (a === 'see') { r = top(); if (r) openRecipe(r.id); return; }
    if (!r) return;
    if (a === 'again') { likeAgain(r); redraw(); return; }
    var was = snap(r);
    close();
    if (a === 'week') openQuickAdd(r.id);
    if (a === 'off') { unlove(r); say('Off your lists.', was); redraw(); }
    if (a === 'never') { dislike(r, S.lvMeal); say('It won\u2019t be suggested again.', was); redraw(); }
  });

  // the cards for a meal, from here or from the week's tray (src/weekmeals.js)
  function startDeck(k) { S.lvMeal = k && k !== 'o' ? k : 'd'; deal(S.lvMeal); open(); }

  /* The star on a recipe's own page, which has words to say about it. */
  function star(r) { var was = snap(r); S.lvKeep = null; toggle(r); starSay(r, was); redraw(); }

  return { MLOVE: MLOVE, loved: loved, rated: rated, rate: rate, toggle: toggle, star: star, homeHTML: homeHTML, recipeHTML: recipeHTML, drawSheet: drawSheet, shut: shut,
    meal: meal, home: home, mealsOf: mealsOf, listOf: listOf, inOrder: inOrder, tabsHTML: tabsHTML, needHTML: needHTML, tintOf: tintOf, facts: facts, startDeck: startDeck };
};
