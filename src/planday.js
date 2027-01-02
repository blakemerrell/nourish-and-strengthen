/* The Plan screen (redesign 7c): the day worked out in front of you, and put
 * on the day when you say so.
 *
 * Blake's plan (2026-12, design/redesign/README.md). Planning was four things
 * in four places. Fill wrote straight onto the day, so the only way to see
 * what it would do was to let it; Repeat a day was in each meal's own menu;
 * Rebalance and Sweep were behind the three lines at the top, and Sweep had
 * no way back. Here they are one sheet: where to start from (your recipes,
 * what you usually have, or yesterday), every meal with its amounts, where
 * the calories, protein, fat and carbs would land, and one button that does
 * it. Nothing is written until that button, and everything here can be
 * undone.
 *
 * The draft is a copy of the day (S.pd, for as long as the sheet is open),
 * solved by the same engine as Fill: mRank picks, mBalanceDay sizes, mSideUp
 * and mTopUp add what is missing. What is its own:
 *   - a meal whose turn has gone by is not planned. At half past six nobody
 *     needs a breakfast, and the food it would have been is left open rather
 *     than piled onto dinner: it was probably eaten and not written down.
 *   - food already planned stays, unless you ask for it to be sized.
 *   - "My recipes" takes turns through your own short list for the meal
 *     before it looks at anything else.
 *   - each meal is solved for its own protein, fat and carbs as well as the
 *     day's (`mix`, src/balance.js), in portions somebody would serve.
 *   - a lunch or a dinner it chose has a vegetable before the amounts are
 *     worked out, and the meals either side of the day's workout have more of
 *     its carbs (src/coach.js, step 7d).
 *
 * Sweep is in the menu as well, by its own name. It was only at the foot of
 * this sheet for a day, as "Clear what's planned", under every meal of the
 * plan: two taps and a long scroll to be rid of a plan you did not want to
 * look at. Blake, 2027-01: "What happened to my sweep button to clear away a
 * day when I want to reset?"
 *
 * Only with the Timeline on (mTlOn): the cards keep Fill, Rebalance and Sweep
 * exactly as they were.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.planday(app) once, as it starts, and keeps what it gives back.
 * The recipe index is replaced as the recipes change, so it is read through
 * LIVE (tests/scope.test.js holds the lists to each other). Loaded before
 * app.js.
 */
(window.HiveParts = window.HiveParts || {}).planday = function (app) {
  'use strict';

  // what it reads of the app's, and (LIVE) what the app replaces as it goes: BY_ID
  var LOVED = app.LOVED;
  var MDAYS = app.MDAYS;
  var S = app.S;
  var amtOf = app.amtOf;
  var close = app.close;
  var dayKey = app.dayKey;
  var kcalOf = app.kcalOf;
  var keepingFocus = app.keepingFocus;
  var keyDate = app.keyDate;
  var mBalanceDay = app.mBalanceDay;
  var mCopyItems = app.mCopyItems;
  var mDay = app.mDay;
  var mDayOrder = app.mDayOrder;
  var mDaySlots = app.mDaySlots;
  var mDayTargets = app.mDayTargets;
  var mDpGauges = app.mDpGauges;
  var mEditDay = app.mEditDay;
  var mExtOk = app.mExtOk;
  var mIsFav = app.mIsFav;
  var mLongDate = app.mLongDate;
  var mMealIs = app.mMealIs;
  var mMealPool = app.mMealPool;
  var mNearIds = app.mNearIds;
  var mNever = app.mNever;
  var mOnDay = app.mOnDay;
  var mOneOf = app.mOneOf;
  var mOpenTargets = app.mOpenTargets;
  var mRank = app.mRank;
  var mReadSlots = app.mReadSlots;
  var mSideUp = app.mSideUp;
  var mSkipped = app.mSkipped;
  var mSlotSpokenFor = app.mSlotSpokenFor;
  var mSlotW = app.mSlotW;
  var mTlGone = app.mTlGone;
  var mTlMissed = app.mTlMissed;
  var mTlSaid = app.mTlSaid;
  var mTlSnap = app.mTlSnap;
  var mTlUsualMeal = app.mTlUsualMeal;
  var mTlTimes = app.mTlTimes;
  var mTlWhen = app.mTlWhen;
  var mTopUp = app.mTopUp;
  var mVegFor = app.mVegFor;
  var mHasVeg = app.mHasVeg;
  var mWoAt = app.mWoAt;
  var mWoMove = app.mWoMove;
  var mWoOn = app.mWoOn;
  var mWoRow = app.mWoRow;
  var mWoSide = app.mWoSide;
  var mViewKey = app.mViewKey;
  var mWeekHas = app.mWeekHas;
  var mWeekNo = app.mWeekNo;
  var mWeekOff = app.mWeekOff;
  var mWeekSlotsFor = app.mWeekSlotsFor;
  var pushSheet = app.pushSheet;
  var rememberOpener = app.rememberOpener;
  var renderMacros = app.renderMacros;
  var renderModal = app.renderModal;
  var todayKey = app.todayKey;
  var LIVE = app.LIVE;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function live(its) { return (its || []).filter(function (it) { return it && LIVE.BY_ID[it.id]; }); }
  function yest(k) { var d = keyDate(k); d.setDate(d.getDate() - 1); return dayKey(d); }
  function macOf(it) { return (LIVE.BY_ID[it.id] || {}).macro || {}; }
  function sumOf(its) {
    var o = { kcal: 0, p: 0, f: 0, c: 0 };
    live(its).forEach(function (it) { var m = macOf(it); ['kcal', 'p', 'f', 'c'].forEach(function (q) { o[q] += (m[q] || 0) * it.x; }); });
    return o;
  }

  /* ------------------------------------------------------------ the draft
     A copy of the day, each plate marked with where it came from: `i`, its
     place on the day as it is stored, or `nu`, put here by the plan. `as` is
     one that comes as it was (yesterday's, and a pin), and `x0` the amount
     you usually have. None of these marks is ever stored (clean). */
  function copyOf(k) {
    var day = {}, was = mDay(k);
    Object.keys(was).forEach(function (sk) {
      if (Array.isArray(was[sk])) day[sk] = was[sk].map(function (it, i) { return Object.assign({}, it, { i: i, was: it.x }); });
    });
    return day;
  }
  function clean(it) {
    var o = Object.assign({}, it);
    ['i', 'was', 'nu', 'as', 'x0'].forEach(function (q) { delete o[q]; });
    if (o.by === 'u' || o.by === 'y') delete o.by;                     // your own food: `by` on the day means the app chose it
    return o;
  }
  function slotsOf(k) { return mDayOrder(mDaySlots(k).list); }
  /* Its turn is over: a later meal's has come, or the line already says it
     was missed (two hours after its time, src/dayline.js). Dinner waits for
     the later meal: planned at half past eight, it is a late dinner. */
  function gone(k, sk) {
    if (mTlGone(k, sk)) return true;
    var main = slotsOf(k).filter(function (s) { return /^[bld]$/.test(mMealIs(s)); });
    return !!main.length && main[main.length - 1].k !== sk && mTlMissed(k, sk);
  }
  // meals still to come with nothing on them but what is pinned there
  function openMeals(k, day) {
    return slotsOf(k).filter(function (s) { return !gone(k, s.k) && !mSkipped(k, s.k) && !mSlotSpokenFor(day, s); });
  }
  // food on a meal to come which may be sized: not eaten, not locked, with figures, and not a restaurant's
  function loose(it) { var r = LIVE.BY_ID[it.id]; return !!r && !it.eaten && !it.l && !r.eatout && !!r.macro; }
  function sizable(k, day) {
    return slotsOf(k).filter(function (s) { return !gone(k, s.k) && live(day[s.k]).some(function (it) { return !it.nu && loose(it); }); });
  }
  // what the app put there and nobody has eaten, locked or pinned: it is the app's to change
  function appPicked(s, its) {
    var pins = (s.pins || []).map(function (p) { return String(p.id); }), rest = live(its).filter(function (it) { return pins.indexOf(String(it.id)) < 0; });
    return rest.length > 0 && rest.every(function (it) { return !it.eaten && !it.l && (it.by === 'f' || it.by === 'w'); });
  }
  // a vegetable is there for itself: one ordinary helping, and the rest is sized around it
  function mayMove(sk, it) { return loose(it) && (it.nu ? !it.as && it.why !== 'veg' : !!S.pd.size[sk]); }

  /* What each of these meals should come to, and the day with them.
   *
     What is left of the day once everything staying put is counted, shared
     out by the meals' own sizes. A meal left empty (gone by with nothing
     logged, or one you have no usual for) keeps its share, so the others are
     not blown up to cover it. And no meal is asked for more than a third
     over its ordinary size: a light day is better left open than ended on a
     1,200 calorie snack. Drawn in the order the plan is built in, protein
     then fat then carbs, as a meal's pills are (mMealAsk, src/shares.js). */
  var MOST = 1.35;
  function wants(day, ks) {
    var k = S.pd.k, T = mDayTargets(k), TK = kcalOf(T), list = mDaySlots(k).list, w = {}, all = 0, sw = 0, held = 0;
    var out = sumOf([]), mine = sumOf([]), add = function (o, it) { var m = macOf(it); ['kcal', 'p', 'f', 'c'].forEach(function (q) { o[q] += (m[q] || 0) * it.x; }); };
    list.forEach(function (s) {
      if (mSkipped(k, s.k) && !live(day[s.k]).length) return;
      w[s.k] = mSlotW(s); all += w[s.k];
      if (ks.indexOf(s.k) >= 0) sw += w[s.k];
    });
    list.forEach(function (s) { if (w[s.k] && ks.indexOf(s.k) < 0 && !live(day[s.k]).length) held += w[s.k] / all; });
    Object.keys(day).forEach(function (sk) {
      live(day[sk]).forEach(function (it) { if (ks.indexOf(sk) < 0) add(out, it); else if (!mayMove(sk, it)) add(mine, it); });
    });
    var budget = Math.max(mine.kcal, TK * (1 - held) - out.kcal), left = {}, W = {}, aim = { p: out.p, f: out.f, c: out.c }, parts = {}, moved;
    [['p', 4], ['f', 9], ['c', 4]].forEach(function (d) {
      var room = Math.max(0, T[d[0]] * (1 - held) - out[d[0]]);
      left[d[0]] = Math.min(room, budget / d[1]);
      budget -= left[d[0]] * d[1];
    });
    ks.forEach(function (sk) {
      if (!w[sk]) return;
      var part = w[sk] / sw, kc = kcalOf(left) * part, top = TK * w[sk] / all * MOST, sc = kc > top ? top / kc : 1, o = { p: left.p * part * sc, f: left.f * part * sc, c: left.c * part * sc };
      parts[sk] = part * sc;
      W[sk] = { k: sk, want: kc * sc, wantP: 0, mix: o };
      ['p', 'f', 'c'].forEach(function (q) { aim[q] += o[q]; });
    });
    // carbs toward the workout and fat away from it, calories as they were (mWoMove, src/coach.js); `aim` is the day, so it does not change
    moved = mWoMove(k, parts, left);
    Object.keys(W).forEach(function (sk) { W[sk].mix = mWoOn(W[sk].mix, moved[sk]); });
    return { by: W, aim: aim, room: function (sk) { return W[sk] ? W[sk].want - sumOf((day[sk] || []).filter(function (it) { return !mayMove(sk, it); })).kcal : 0; } };
  }

  /* The amounts a plate may come out at. A dish is half a serving to three,
     and a quarter only where half would already be too much for the meal; a
     food is enough to be worth putting on the plate, up to two ordinary
     portions of it, or half to double what you usually have. The solver has
     no opinion about any of this: left to itself it served a sixteenth of a
     cup of almonds, and eleven ounces of salmon. */
  var LEAST_K = 40;
  function rungsFor(W) {
    return function (r, it, list) {
      var kc = (r.macro || {}).kcal || 0, lo, hi, w = W.by[it.sk];
      if (r.food) {
        hi = Math.max(2 * mOneOf(r), it.x0 ? 2 * it.x0 : 0, it.nu ? 0 : 1.5 * it.was);
        lo = it.x0 ? it.x0 / 2 : Math.min(it.nu ? hi : it.was, kc > 0 ? LEAST_K / kc : 0);
      } else {
        hi = Math.max(3, it.x0 || 0, it.nu ? 0 : it.was);
        lo = w && kc * 0.5 > w.want * 1.25 ? 0.25 : 0.5;
        if (!it.nu) lo = Math.min(lo, it.was);
      }
      var ok = list.filter(function (v) { return v >= lo - 1e-9 && v <= hi + 1e-9; });
      return ok.length ? ok : [it.x];
    };
  }

  /* What may be added beside a dish to finish a meal, by the meals it goes
     with. Left to the whole table, the best fit for a little fat at breakfast
     was nine ounces of ribs, and for a little carbohydrate at dinner a
     spoonful of sugar: both true as arithmetic. These are foods somebody
     puts on a plate without cooking a second dish. Anything you have starred
     counts as well, and any vegetable for fiber. And it has to bring what it
     is there for: a fit taken over all three of them once put two oranges on
     a dinner "for fat". */
  var BESIDE = {
    b: 'cottage_cheese vanilla_yogurt greek_yogurt greek_yogurt_80 plain_yogurt milk egg egg_white egg_sub whey canadian_bacon turkey_sausage ham apple banana orange grapes fruit_generic peaches_canned pears_canned applesauce blueberries strawberries raspberries blackberries kiwi peach pear grapefruit tangerine nectarine bread wheat_bread english_muffin oats peanut_butter almond_butter almonds walnuts pecans chia_seeds avocado cream_cheese cheddar',
    l: 'cottage_cheese greek_yogurt greek_yogurt_80 plain_yogurt milk chicken_canned chicken_breast tuna ham cooked_beef egg cheddar swiss_cheese parmesan avocado apple banana orange grapes fruit_generic peaches_canned pears_canned pineapple_canned mandarin_oranges tangerine pear peach strawberries bread wheat_bread tortilla corn_tortilla crackers pretzels rice_cooked rice_jasmine quinoa_cooked black_beans pinto_beans kidney_beans chickpeas corn almonds cashews peanuts sunflower_seeds pumpkin_seeds',
    d: 'cottage_cheese milk chicken_canned chicken_breast tuna cooked_beef cheddar parmesan avocado apple orange grapes fruit_generic peaches_canned pineapple_canned bread wheat_bread tortilla corn_tortilla rice_cooked rice_jasmine cilantro_lime_rice quinoa_cooked potato sweet_potato mashed_potato black_beans pinto_beans kidney_beans refried_beans corn peas lentils pumpkin_seeds',
    s: 'cottage_cheese vanilla_yogurt greek_yogurt greek_yogurt_80 plain_yogurt milk whey ham egg cheddar swiss_cheese apple banana orange grapes fruit_generic applesauce peaches_canned pears_canned pineapple_canned mandarin_oranges blueberries strawberries raspberries blackberries cherries kiwi peach pear tangerine nectarine dried_apricots dried_blueberries dates prunes popcorn pretzels crackers graham_crackers peanut_butter almond_butter almonds walnuts pecans cashews peanuts macadamia pumpkin_seeds sunflower_seeds dark_chocolate'
  };
  Object.keys(BESIDE).forEach(function (q) { var o = {}; BESIDE[q].split(' ').forEach(function (id) { o['f:' + id] = 1; }); BESIDE[q] = o; });
  function beside(r, slot, why) {
    var takes = /^[ld]$/.test(mMealIs(slot));                          // vegetables go with lunch and dinner
    if (!r) return takes;
    var m = r.macro || {}, part = why === 'f' ? 9 * (m.f || 0) : why === 'c' ? 4 * (m.c || 0) : why === 'p' ? 4 * (m.p || 0) : 0;
    if (why !== 'fib' && part < 0.4 * (m.kcal || 0)) return false;
    return !!(BESIDE[mMealIs(slot)] || BESIDE.l)[r.id] || (why === 'fib' && takes && !!r.veg) || mIsFav(r.id);
  }

  /* The amounts worked out for these meals, with everything else on the day
     held exactly where it is. */
  function solve(st, ks) {
    var day = st.day, near = mNearIds(S.pd.k), held = [], W, free, rungs;
    // what was added to finish them last time is asked about again
    ks.forEach(function (sk) { day[sk] = (day[sk] || []).filter(function (it) { return !(it.nu && it.why); }); });
    ks = ks.filter(function (sk) { return day[sk].some(function (it) { return mayMove(sk, it); }); });
    if (!ks.length) return;
    /* Vegetables first. Blake: "Make suggestions think like a coach, starting
       with vegetables." A lunch or dinner the plan chose gets one unless the
       dish has a helping of them in it. Before the amounts, so the dish and
       anything beside it are sized to what the vegetable leaves. Not beside
       what you usually have, or yesterday's: those come as they were. */
    slotsOf(S.pd.k).forEach(function (s) {
      var its = day[s.k] || [], v;
      if (ks.indexOf(s.k) < 0 || !/^[ld]$/.test(mMealIs(s)) || live(its).some(mHasVeg)) return;
      if (!its.some(function (it) { return it.nu && (it.by === 'f' || it.by === 'w'); })) return;
      v = mVegFor(day, s, near);
      if (v) put(day, s.k, v.id, v.x, { by: 'f', why: 'veg' });
    });
    Object.keys(day).forEach(function (sk) {
      if (ks.indexOf(sk) < 0) day[sk].forEach(function (it) { if (!it.l) { it.l = 1; held.push(it); } });
    });
    /* One addition to a meal, and only to a meal the plan made. "Size to fit"
       on a dinner he had planned himself came back with peppers, tomatoes,
       beef and tortillas beside it: sizing is what it says it is. */
    var may = function (r, slot, why) {
      var its = day[slot.k] || [];
      return its.some(function (it) { return it.nu && !it.as && !it.why; }) && !its.some(function (it) { return it.why && it.why !== 'veg' && it.i === undefined; }) &&
        !(why === 'fib' && its.some(function (it) { return it.why === 'veg'; })) && beside(r, slot, why);
    };
    var go = function () {
      free = [];
      ks.forEach(function (sk) {
        day[sk].forEach(function (it) {
          if (it.nu === undefined && it.i === undefined) { it.nu = 1; it.was = it.x; }        // a side or a topper, just added
          if (!mayMove(sk, it)) return;
          it.sk = sk;
          free.push(it);
          var ok = rungs(LIVE.BY_ID[it.id], it, [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3].map(function (v) { return v * (LIVE.BY_ID[it.id].food ? mOneOf(LIVE.BY_ID[it.id]) : 1); }).concat(it.x));
          if (ok.indexOf(it.x) < 0) it.x = ok.reduce(function (a, v) { return Math.abs(v - it.x) < Math.abs(a - it.x) ? v : a; });
        });
      });
      mBalanceDay(day, W.aim, true, { free: free, asks: ks.map(function (sk) { return W.by[sk]; }).filter(Boolean), rungs: rungs });
      free.forEach(function (it) { delete it.sk; });
    };
    W = wants(day, ks);
    st.aim = W.aim; st.by = W.by;
    rungs = rungsFor(W);
    go();
    if (mSideUp(day, W.aim, near, may)) go();
    if (mTopUp(day, W.aim, near, may)) go();
    held.forEach(function (it) { delete it.l; });
  }

  /* ------------------------------------------------------ what goes on it */

  /* What makes a dish a meal, when it is the app's idea: an eighth of it
     protein, and enough of it to be one. The snack's sections hold the
     chocolate shelf as well, and one plan came out with two and a half
     servings of hot fudge sauce at half past eight. Your own list is yours:
     whatever is on it may be offered. */
  function aMeal(r) { var m = r.macro || {}; return m.kcal >= 120 && 4 * m.p >= 0.12 * m.kcal; }

  /* A dish for one meal, in the order they are offered: your short list for
     that meal (src/loved.js), and only then the rest of the book. The list
     takes turns, the one you have gone longest without first, because that
     is what it is for ("Rotate my favorites"), then whatever the kitchen has
     everything for, then the better fit. The rest goes by fit, with what the
     days either side already have at the end. */
  function queue(day, s, wide) {
    var k = S.pd.k, near = mNearIds(k), T = mDayTargets(k), kind = mMealIs(s), at = {}, last = {}, lacks = {}, n = 0;
    var ok = function (r) { return !r.food && !r.archived && (!r.ext || mExtOk()) && !mNever(r.id) && !mWeekNo(k, r.id) && !mOnDay(day, r.id); };
    LOVED.inOrder(LOVED.listOf(kind).filter(ok)).forEach(function (x) { at[x.r.id] = x.r; lacks[x.r.id] = x.n; n++; });
    if (n) Object.keys(MDAYS).forEach(function (dk) {
      if (dk === k) return;
      Object.keys(MDAYS[dk] || {}).forEach(function (sk) { if (Array.isArray(MDAYS[dk][sk])) MDAYS[dk][sk].forEach(function (it) { if (it && at[it.id] && dk > (last[it.id] || '')) last[it.id] = dk; }); });
    });
    var mine = Object.keys(at).map(function (id) { return at[id]; });
    var ranked = mRank(mine.concat(mMealPool(s, wide).filter(function (r) { return ok(r) && !at[r.id] && aMeal(r); })), day, T, s).filter(function (e) { return e.score !== null; });
    ranked.forEach(function (e, i) { e.i = i; });
    var has = function (o, e) { return o[e.r.id] ? 1 : 0; };
    return ranked.filter(function (e) { return at[e.r.id]; }).sort(function (a, b) {
      var la = last[a.r.id] || '', lb = last[b.r.id] || '';
      return has(near, a) - has(near, b) || (la < lb ? -1 : la > lb ? 1 : 0) || lacks[a.r.id] - lacks[b.r.id] || a.i - b.i;
    }).map(function (e) { e.mine = 1; return e; })
      .concat(ranked.filter(function (e) { return !at[e.r.id]; }).sort(function (a, b) { return has(near, a) - has(near, b) || a.i - b.i; }));
  }
  function put(day, sk, id, x, more) { (day[sk] = day[sk] || []).push(Object.assign({ id: id, x: x, eaten: 0, nu: 1, was: x }, more)); }

  /* When the dishes come from the whole book rather than from your lists,
     which three of the best are drawn is luck, and some draws cannot be made
     to land however they are sized: one day in twelve came out 460 calories
     short with sugar added to it. So a few are worked out and the one that
     lands nearest is the one you see. An added food counts against it, and so
     does a meal made of the wrong things, for less than the day does. */
  var TRIES = 8;
  function draft(from) {
    var best = null, st, n, off;
    for (n = 0; n < TRIES; n++) {
      st = draftOnce(from);
      if (!st.luck) return st;
      off = offBy(st);
      if (!best || off < best.off) { best = st; best.off = off; }
      if (off < 150) break;
    }
    return best;
  }
  function offBy(st) {
    var o = { p: 0, f: 0, c: 0 }, adds = 0;
    Object.keys(st.day).forEach(function (sk) {
      live(st.day[sk]).forEach(function (it) { var m = macOf(it); o.p += (m.p || 0) * it.x; o.f += (m.f || 0) * it.x; o.c += (m.c || 0) * it.x; if (it.why && it.why !== 'veg') adds++; });
    });
    if (!st.aim) return 0;
    var far = function (a, b) { return 4 * Math.abs(a.p - b.p) + 9 * Math.abs(a.f - b.f) + 4 * Math.abs(a.c - b.c); }, mix = 0;
    Object.keys(st.by).forEach(function (sk) { mix += far(sumOf(st.day[sk]), st.by[sk].mix); });
    return far(o, st.aim) + 0.3 * mix + 40 * adds;
  }
  function draftOnce(from) {
    var k = S.pd.k, day = copyOf(k), st = { day: day, tried: {}, none: {}, week: [] }, meals = openMeals(k, day);
    /* No room, no meal. The smallest goes first, until the ones left are
       each worth sitting down to. */
    while (meals.length) {
      var W = wants(day, meals.map(function (s) { return s.k; })), low = meals.reduce(function (a, s) { return W.room(s.k) < W.room(a.k) ? s : a; });
      if (W.room(low.k) >= 100) break;
      st.none[low.k] = 'full';
      meals = meals.filter(function (s) { return s !== low; });
    }
    meals.forEach(function (s) {
      (s.pins || []).forEach(function (p) {
        var r = LIVE.BY_ID[p.id];
        if (r && r.macro && !mOnDay(day, p.id)) put(day, s.k, p.id, p.x || 1, p.nh ? { as: 1, nh: 1 } : { as: 1 });
      });
    });
    var has = function (s) { return (day[s.k] || []).some(function (it) { return it.nu && !it.as; }); };
    if (from === 'mine') {
      // what the week has for today comes before any choosing (mWeekHas, src/weekmeals.js)
      mWeekHas(k).forEach(function (w) {
        var r = LIVE.BY_ID[w.id], s;
        if (!r || !r.macro || mWeekNo(k, r.id) || mOnDay(day, r.id)) return;
        s = mWeekSlotsFor(w, { list: meals }).filter(function (x) { return (day[x.k] || []).every(function (it) { return it.as || it.i !== undefined || it.by === 'w'; }); })[0];
        if (s) { put(day, s.k, r.id, w.x, { by: 'w' }); st.week.push(r.id); }
      });
      meals.forEach(function (s) {
        if (has(s)) return;
        /* The first of your own list; of the rest, any of the three that fit
           best, so a day nobody has starred anything for is not the same day
           every day. */
        var q = queue(day, s), e = q[0] && !q[0].mine ? q[Math.floor(Math.random() * Math.min(3, q.length))] : q[0];
        if (!e) { st.none[s.k] = 'dish'; return; }
        if (!e.mine) st.luck = 1;
        put(day, s.k, e.r.id, e.x, { by: 'f' });
        st.tried[s.k] = [String(e.r.id)];
      });
    } else {
      meals.forEach(function (s) {
        var src = from === 'usual' ? mTlUsualMeal(k, s.k) : mCopyItems(yest(k), s.k);
        live(src).forEach(function (it) {
          // the same meal only, for a pin: a yogurt had at two meals is had at two meals
          if ((day[s.k] || []).some(function (o) { return String(o.id) === String(it.id); })) return;
          var more = from === 'usual' ? { by: 'u', x0: it.x } : { by: 'y', as: 1 };
          if (it.nh) more.nh = 1;
          put(day, s.k, it.id, it.x, more);
        });
        if (!live(day[s.k]).length) st.none[s.k] = from;
      });
    }
    solve(st, slotsOf(k).map(function (s) { return s.k; }));
    return st;
  }
  /* The draft for the way in that is showing, made when it is first looked at
     and kept while the day stays as it was. The clock is not part of that: a
     plan looked over from five to two until five past is still the one you
     were looking at. */
  function now() {
    var z = S.pd, k = z.k;
    var sig = JSON.stringify([mDay(k), mDayTargets(k), mWoAt(k), mWeekHas(k), slotsOf(k).map(function (s) { return [s, mSkipped(k, s.k)]; })]);
    if (z.sig !== sig) { z.sig = sig; z.by = {}; }
    return z.by[z.from] || (z.by[z.from] = draft(z.from));
  }

  /* Another dish for one meal; the others stay as they are, amounts and all.
     Ten of them and it may look outside the meal's own sections, as Autofill
     always has (MTRY_WIDE, src/pool.js). */
  function replan(sk) {
    var k = S.pd.k, st = now(), day = st.day, s = slotsOf(k).filter(function (x) { return x.k === sk; })[0];
    if (!s) return;
    var pins = (s.pins || []).map(function (p) { return String(p.id); }), tried = st.tried[sk] || (st.tried[sk] = []);
    (day[sk] || []).forEach(function (it) { if (!it.as && !it.why && pins.indexOf(String(it.id)) < 0 && tried.indexOf(String(it.id)) < 0) tried.push(String(it.id)); });
    var keep = (day[sk] || []).filter(function (it) { return it.nu ? it.as : it.eaten || it.l || pins.indexOf(String(it.id)) >= 0; }), was = day[sk];
    day[sk] = keep;
    var q = queue(day, s, tried.length >= 9), e = q.filter(function (o) { return tried.indexOf(String(o.r.id)) < 0; })[0];
    if (!e) {                                                          // all the way round: from the top again, past the one just there
      var last = tried[tried.length - 1];
      e = q.filter(function (o) { return String(o.r.id) !== last; })[0];
      st.tried[sk] = tried = [last];
    }
    if (!e) { day[sk] = was; return; }
    put(day, sk, e.r.id, e.x, { by: 'f' });
    tried.push(String(e.r.id));
    solve(st, [sk]);
  }
  /* Your own planned meals sized, or put back. What the plan chose stays and
     is sized again round them: their room has changed. */
  function size(sks, on) {
    var z = S.pd;
    now();
    sks.forEach(function (sk) { if (on) z.size[sk] = 1; else delete z.size[sk]; });
    Object.keys(z.by).forEach(function (from) {
      var st = z.by[from];
      if (!on) sks.forEach(function (sk) {
        st.day[sk] = st.day[sk].filter(function (it) { return !(it.nu && it.why); });
        st.day[sk].forEach(function (it) { if (!it.nu) it.x = it.was; });
      });
      solve(st, slotsOf(z.k).map(function (s) { return s.k; }));
    });
  }

  // the meals the draft would change, as they stand against the day
  function changed(st) {
    var was = mDay(S.pd.k);
    return Object.keys(st.day).filter(function (sk) {
      return st.day[sk].length !== (was[sk] || []).length || st.day[sk].some(function (it) { return it.nu || it.x !== it.was; });
    });
  }

  /* ------------------------------------------------------------ the sheet */
  function starts(k) { return [['mine', 'My recipes'], ['usual', 'My usual'], ['yday', k === todayKey() ? 'Yesterday' : yest(k) === todayKey() ? 'Today' : 'The day before']]; }
  function titleOf(k, began) {
    var t = todayKey();
    return k === t ? (began ? 'Plan the rest of today' : 'Plan today') : yest(k) === t ? 'Plan tomorrow' : 'Plan ' + mLongDate(k);
  }
  function and(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
  function saying(k, st, tot, T) {
    var gap = Math.round(T.kcal || kcalOf(T)) - Math.round(tot.kcal), list = slotsOf(k), part = 0, all = 0;
    var bare = list.filter(function (s) {
      var n = live(st.day[s.k]).length;
      if (!n && mSkipped(k, s.k)) return false;
      all += mSlotW(s);
      if (!n && st.none[s.k] !== 'full') { part += mSlotW(s); return true; }
      return false;
    });
    var names = and(bare.map(function (s) { return esc(s.n); }));
    if (gap > 150) {
      /* Whose it is, when it is somebody's: a plan made at noon is a
         breakfast short, and says so rather than looking wrong. */
      return '<b>' + fmt(gap) + ' kcal still open</b>' + (bare.length && kcalOf(T) * part / all > gap * 0.6
        ? bare.every(function (s) { return gone(k, s.k); }) ? '. Nothing is logged for ' + names + '.' : ', with nothing on ' + names + '.'
        : ' after this plan.');
    }
    if (gap < -80) return '<b>' + fmt(-gap) + ' kcal over</b> with this plan.';
    return Math.abs(tot.p - T.p) <= 10 && Math.abs(tot.f - T.f) <= 6 && Math.abs(tot.c - T.c) <= 15 ? 'Lands on your day.' : 'As close as these foods get.';
  }
  var WHY = { p: 'for protein', f: 'for fat', c: 'for carbs', fib: 'for fiber' };
  function mealHTML(k, s, st) {
    var z = S.pd, its = live(st.day[s.k]), sum = sumOf(its), nm = esc(s.n), sk = esc(s.k), none = st.none[s.k], btn = '', note = '';
    if (!its.length) {
      if (gone(k, s.k) || mSkipped(k, s.k) || !none) return '';
      return '<section class="pd-m pd-off"><div class="pd-h"><span class="pd-w"><b class="serif">' + nm + '</b><small>' +
        (none === 'full' ? 'No room left in the day for it.' : none === 'usual' ? 'No usual here yet. Have the same foods twice and they are.' : none === 'yday' ? 'Nothing was logged here that day.' : 'No recipe with figures fits here.') + '</small></span></div></section>';
    }
    var mine = its.filter(function (it) { return !it.nu; }), put = its.some(function (it) { return it.nu && !it.as && !it.why; });
    if (!put && (gone(k, s.k) || !its.some(function (it) { return it.nu || !it.eaten; }))) return '';       // gone by, or eaten: it stays, and is counted
    if (z.from === 'mine' && (put || appPicked(s, mine))) btn = '<button type="button" class="pd-b" data-pdre="' + sk + '" aria-label="Replan ' + nm + '">Replan</button>';
    else if (!put && mine.some(loose)) btn = '<button type="button" class="pd-b" data-pdsize="' + sk + '" aria-label="' + (z.size[s.k] ? 'Keep ' + nm + ' as it was' : 'Size ' + nm + ' to fit') + '">' + (z.size[s.k] ? 'Keep as it was' : 'Size to fit') + '</button>';
    if (!put && mine.length) note = !z.size[s.k] ? 'Already planned, so it stays.' : its.some(function (it) { return it.nu || it.x !== it.was; }) ? 'Your plan, sized to what\u2019s left.' : 'Your plan. These amounts are already the closest fit.';
    return '<section class="pd-m"><div class="pd-h"><span class="pd-w"><b class="serif">' + nm + '</b><small class="num">' + mTlWhen(k, s.k) + ' \u00b7 ' + fmt(sum.kcal) + ' kcal \u00b7 ' + fmt(sum.p) + ' g protein' + (mWoSide(k, s.k) ? ' \u00b7 <span class="pd-c">' + fmt(sum.c) + ' g carbs</span>' : '') + '</small></span>' + btn + '</div>' +
      its.map(function (it) {
        var r = LIVE.BY_ID[it.id], a = amtOf(r, it.x), why = it.eaten ? 'eaten' : it.nu && it.why ? WHY[it.why] : '';
        return '<div class="pd-f"><span>' + esc(r.name) + (why ? ' <small>' + why + '</small>' : '') + '</span><span class="num">' + esc(a.k || a.g) + (a.k && a.g ? '<small>' + esc(a.g) + '</small>' : '') + '</span></div>';
      }).join('') + (note ? '<p class="pd-n">' + note + '</p>' : '') + '</section>';
  }

  function sheetHTML() {
    var z = S.pd, k = z.k, st = now(), T = mDayTargets(k), began = live([].concat.apply([], Object.keys(mDay(k)).map(function (sk) { return mDay(k)[sk]; }))).some(function (it) { return it.eaten; });
    var all = [], open = openMeals(k, mDay(k)).length, own = sizable(k, mDay(k)), tot, title = titleOf(k, began), n = changed(st).length;
    Object.keys(st.day).forEach(function (sk) { all = all.concat(live(st.day[sk])); });
    tot = sumOf(all);
    /* The workout, among the meals at its own time. Under the last of them
       when it is later than them all, and not alone with nothing to plan. */
    var wo = mWoAt(k), at = mTlTimes(k), rows = slotsOf(k).map(function (s) {
      var h = mealHTML(k, s, st);
      if (h && wo !== null && at[s.k] >= wo) { h = mWoRow(k) + h; wo = null; }
      return h;
    }).join('');
    if (rows && wo !== null) rows += mWoRow(k);
    return '<div class="scrim no-print dp-scrim" data-close="1"><div class="sheet pd-sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" tabindex="-1">' +
      '<div class="dp-top"><i class="dp-grab" aria-hidden="true"></i><div class="pd-t"><b class="serif">' + esc(title) + '</b><small>' + (began && k === todayKey() ? 'What you\u2019ve eaten stays as it is' : esc(mLongDate(k))) + '</small></div>' +
        '<div class="dp-gs" role="group" aria-label="The day with this plan">' + mDpGauges({ items: all, sub: tot, aim: T }, false, k < todayKey()) + '</div>' +
        (open ? '<div class="dp-sh" role="group" aria-label="Start from">' + starts(k).map(function (o) {
          return '<button type="button" data-pdfrom="' + o[0] + '" aria-pressed="' + (z.from === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="dp-list">' + (rows ? '<p class="pd-say" role="status">' + (n ? '' : 'Nothing to change. ') + saying(k, st, tot, T) + '</p>' + rows
          : '<p class="dp-none">' + (k < todayKey() ? 'This day has gone by, so there is nothing to plan.' : 'Nothing left to plan.') + '</p>') +
        (own.length || sweepable(k) ? '<div class="dp-more">' + (own.some(function (s) { return !z.size[s.k]; }) ? '<button type="button" data-pd="size">Rebalance what\u2019s planned</button>' : '') +
          (sweepable(k) ? '<button type="button" data-pd="clear">Sweep what\u2019s planned</button>' : '') + '</div>' : '') + '</div>' +
      '<div class="dp-foot"><button type="button" class="dp-back" data-pd="no">Cancel</button><button type="button" class="btn-primary dp-done" data-pd="put"' + (n ? '' : ' disabled') + '>Put it on my day</button></div></div></div>';
  }
  function draw(root) {
    var was = root.querySelector('.pd-sheet .dp-list'), top = was ? was.scrollTop : 0, sheet;
    root.innerHTML = sheetHTML();
    sheet = root.querySelector('.pd-sheet');
    if (was) sheet.querySelector('.dp-list').scrollTop = S.pd.top ? 0 : top;
    else {
      sheet.classList.add('dp-in');
      try { sheet.focus({ preventScroll: true }); } catch (e) { sheet.focus(); }
    }
    S.pd.top = false;
  }

  function open() {
    var k = mViewKey(), day = mDay(k);
    if (!kcalOf(mDayTargets(k))) { mOpenTargets(); return; }            // nothing to plan toward yet
    S.pd = { k: k, from: 'mine', by: {}, size: {} };
    // only your own planned meals left: sizing them is all a plan can do, so it is what you are shown
    if (!openMeals(k, day).length) sizable(k, day).forEach(function (s) { S.pd.size[s.k] = 1; });
    rememberOpener();
    pushSheet({ pd: 1 });
    renderModal();
  }
  function shut() { S.pd = null; }

  /* ------------------------------------------------- onto the day, or off */
  function allMeals(k) {
    var ks = mDaySlots(k).list.map(function (s) { return s.k; });
    Object.keys(mDay(k)).forEach(function (sk) { if (ks.indexOf(sk) < 0 && Array.isArray(mDay(k)[sk])) ks.push(sk); });
    return ks;
  }
  function done(words, u) {
    S.mAmt = ''; S.mType = null; S.tlOpen = '';
    close();
    renderMacros();
    mTlSaid(words, u);
  }
  function putIt() {
    var z = S.pd, k = z.k, sig = z.sig, st = now(), ks = changed(st), u, had;
    if (z.sig !== sig || !ks.length) { renderModal(); return; }         // the day changed under the sheet: look at the new plan first
    var fresh = ks.filter(function (sk) { return st.day[sk].some(function (it) { return it.nu && !it.as && !it.why || it.by === 'y'; }); }).length, names = mDaySlots(k).names, list = mDaySlots(k).list;
    u = mTlSnap(k, allMeals(k));
    had = weekOn(k).concat(st.week);
    mEditDay(k, function (day) { ks.forEach(function (sk) { day[sk] = st.day[sk].map(clean); }); });
    // a dish of the week's you swapped for another is not offered again on this day
    weekGone(k, had);
    var one = list.filter(function (s) { return s.k === ks[0]; })[0];
    done(fresh ? '<b>Planned ' + (fresh === 1 ? esc(one ? one.n : names[ks[0]] || 'a meal') : fresh + ' meals') + '.</b> ' + (k > todayKey() ? 'It\u2019s on ' + (yest(k) === todayKey() ? 'tomorrow' : 'that day') + '.' : 'Tap a food once you have eaten it.')
      : '<b>Sized to fit.</b> ' + (ks.length === 1 && one ? esc(one.n) + ' changed.' : ks.length + ' meals changed.'), u);
  }
  /* What a sweep would take: everything not eaten, locked or pinned (a pin
     is your routine for that meal). The cards' Sweep asks this too. */
  function swept(k, day) {
    var pins = {}, out = {};
    mReadSlots().list.forEach(function (s) { pins[s.k] = (s.pins || []).map(function (p) { return String(p.id); }); });
    Object.keys(day).forEach(function (sk) {
      out[sk] = (day[sk] || []).filter(function (it) { return it.eaten || it.l || (pins[sk] || []).indexOf(String(it.id)) >= 0; });
    });
    return out;
  }
  function sweepable(k) { var day = mDay(k), left = swept(k, day); return Object.keys(left).some(function (sk) { return live(day[sk]).length > live(left[sk]).length; }); }
  function mSweep(k) { mEditDay(k, function (day) { var left = swept(k, day); Object.keys(left).forEach(function (sk) { day[sk] = left[sk]; }); }); }
  /* A dish of the week's that a sweep takes off is off for the day, as one
     removed by hand is: the meal, empty again, showed the same dinner the
     moment it had been cleared (mWeekOff, src/weekmeals.js). One the week
     has and that was never put on the day is not touched. Not Sweep on the
     cards: they show nothing of the week's by itself, and Fill after a Sweep
     has always brought the shared dinner back. */
  // the week's dishes on that day, and then a no for each that has left it
  function weekOn(k) { return mWeekHas(k).map(function (w) { return w.id; }).filter(function (id) { return mOnDay(mDay(k), id); }); }
  function weekGone(k, had) { had.forEach(function (id) { if (!mOnDay(mDay(k), id)) mWeekOff(k, id); }); }
  /* Sweep with the Timeline on, the same from the menu (app.js) and from the
     foot of this sheet. `after` shuts the sheet when there is one to shut. */
  function sweepLine(k, after) {
    var u = mTlSnap(k, allMeals(k)), had = weekOn(k), words = '<b>Swept.</b> What you ate, locked or pinned is still there.';
    mSweep(k);
    weekGone(k, had);
    if (after) { after(words, u); return; }
    S.mAmt = ''; S.mType = null; S.tlOpen = '';
    renderMacros();
    mTlSaid(words, u);
  }

  document.addEventListener('click', function (e) {
    var b = S.pd && e.target.closest ? e.target.closest('[data-pd], [data-pdfrom], [data-pdre], [data-pdsize]') : null;
    if (!b || b.disabled) return;
    var d = b.dataset, z = S.pd;
    if (d.pd === 'no') { close(); return; }
    if (d.pd === 'put') { putIt(); return; }
    if (d.pd === 'clear') { sweepLine(z.k, done); return; }
    if (d.pdfrom) { z.top = z.from !== d.pdfrom; z.from = d.pdfrom; }
    if (d.pdre) replan(d.pdre);
    if (d.pdsize) size([d.pdsize], !z.size[d.pdsize]);
    if (d.pd === 'size') size(sizable(z.k, mDay(z.k)).map(function (s) { return s.k; }), true);
    keepingFocus(renderModal);
  });

  return { open: open, draw: draw, shut: shut, sweep: mSweep, sweepLine: sweepLine };
};
