/* The picker, with the day as a line: which meal, what it still wants, one
 * list to add from, and what is on it. Blake, 2026-12: "the meal and food
 * picker is powerful but a mess!", and of what gets in the way, "Setting
 * amounts, Too many screens". The mockup he tried and approved:
 * https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
 *
 * One screen. The meals are tabs along the top, so a food for lunch and one
 * for dinner are not two sheets. A tap on a food puts it on the meal and
 * opens its amounts right there under it (src/foodedit.js); a second tap
 * shuts them. The basket at the foot is the meal as it stands, and what is
 * done to a meal as a whole is behind its three dots. Nothing re-sizes by
 * itself: the old sheet re-fitted the rest of the meal around each tap, which
 * is Balance here, asked for.
 *
 * What it offers is worked out where it always was: the bands (pickbands.js),
 * the words and the heard meal (pickhome.js, heard.js), the ranking (fit.js),
 * the three that close a gap (closers.js). Only the rows are drawn here.
 *
 * It is drawn by patching. The box being typed in, the USDA's answers and the
 * place you have scrolled to are all in the page, and a sheet built again on
 * each tap loses them one at a time; so each part is compared with what it
 * last was, and only what reads differently is replaced.
 *
 * A meal taken off the plan opens as it did (picksheet.js), and so does every
 * meal with the line off.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.daypick(app) once, as it starts, and keeps what it gives back
 * under the same names. The recipes by id (BY_ID), what you had last
 * (MP_LASTX) and what you know (MP_KNOWN) are replaced as they change, so the
 * part reaches them through LIVE (tests/scope.test.js holds the lists to each
 * other). Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).daypick = function (app) {
  'use strict';

  // what it reads of the app's, and (LIVE) what the app replaces as it goes: BY_ID, MP_LASTX, MP_KNOWN
  var MDAYS = app.MDAYS, S = app.S;
  var amtOf = app.amtOf;
  var close = app.close;
  var dayKey = app.dayKey;
  var idOf = app.idOf;
  var kcalOf = app.kcalOf;
  var keepingFocus = app.keepingFocus;
  var keyDate = app.keyDate;
  var mAddsEaten = app.mAddsEaten;
  var mCoach = app.mCoach;
  var mHasVeg = app.mHasVeg;
  var mMealIs = app.mMealIs;
  var mCopyItems = app.mCopyItems;
  var mDay = app.mDay;
  var mDayTargets = app.mDayTargets;
  var mEditDay = app.mEditDay;
  var mFavStapleList = app.mFavStapleList;
  var mFeHTML = app.mFeHTML;
  var mFeLead = app.mFeLead;
  var mFeMarks = app.mFeMarks;
  var mFeShut = app.mFeShut;
  var mIsFav = app.mIsFav;
  var mLongDate = app.mLongDate;
  var mMealFitX = app.mMealFitX;
  var mMealModel = app.mMealModel;
  var mMealPool = app.mMealPool;
  var mMealRecipe = app.mMealRecipe;
  var mNever = app.mNever;
  var mNowSlot = app.mNowSlot;
  var mOneOf = app.mOneOf;
  var mRank = app.mRank;
  var mDayOrder = app.mDayOrder;
  var mDaySlots = app.mDaySlots;
  var mShelfKey = app.mShelfKey;
  var mSkipped = app.mSkipped;
  var mSlotSecs = app.mSlotSecs;
  var mSlotW = app.mSlotW;
  var mTidyX = app.mTidyX;
  var mTlBack = app.mTlBack;
  var mTlGone = app.mTlGone;
  var mTlMissed = app.mTlMissed;
  var mTlOn = app.mTlOn;
  var mTlSaid = app.mTlSaid;
  var mTlSnap = app.mTlSnap;
  var mWeekOff = app.mWeekOff;
  var mTlUsualMeal = app.mTlUsualMeal;
  var mTlWhen = app.mTlWhen;
  var mTryAgain = app.mTryAgain;
  var mUsualOf = app.mUsualOf;
  var mViewKey = app.mViewKey;
  var mWideOpen = app.mWideOpen;
  var mpHomeBodyHTML = app.mpHomeBodyHTML;
  var mpIcon = app.mpIcon;
  var mpKnownIds = app.mpKnownIds;
  var mpLastXs = app.mpLastXs;
  var mpSavedMeals = app.mpSavedMeals;
  var mpSpotsHTML = app.mpSpotsHTML;
  var renderMacros = app.renderMacros;
  var renderModal = app.renderModal;
  var todayKey = app.todayKey;
  var LIVE = app.LIVE;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  var I_STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2.6 2.3 4.7 5.2.75-3.75 3.65.9 5.15L10 14.4l-4.65 2.45.9-5.15L2.5 8.05l5.2-.75z"/></svg>';
  var I_DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></g></svg>';
  var WORD = { p: 'protein', f: 'fat', c: 'carbs' };
  var SHELF = { p: 'protein', f: 'fat', c: 'carb' }, TAB = { protein: 'p', fat: 'f', carb: 'c' };

  // the new picker is what is up (or about to be): the line is on, and this is a meal on the plan
  function mDpUp() { return mTlOn() && !!S.macroPick && !S.macroPick.gone; }

  /* What the sheet remembers for as long as it is open:
       bag, menu   the basket is up; its three dots are
       open        the food whose amounts are open: {w: 'list' or 'bag', id, i}
       as          1 or 0 once you have said whether what you add is eaten
       added       something was added to this meal on this visit (shares.js)
       from        'day' when Swap was asked for on the line */
  function dp() { return S.dp || (S.dp = {}); }

  function slotNow() { var sk = S.macroPick.slot; return mDaySlots().list.filter(function (s) { return s.k === sk; })[0] || { k: sk, n: S.macroPick.n || 'Meal' }; }
  // where a food is on the meal: the last of it, which is the one just added
  function plateOf(id) {
    var its = mDay(mViewKey())[S.macroPick.slot] || [];
    for (var i = its.length - 1; i >= 0; i--) if (its[i] && String(its[i].id) === String(id)) return i;
    return -1;
  }
  function live(its) { return (its || []).filter(function (it) { return it && LIVE.BY_ID[it.id]; }); }
  function sumK(its) { return its.reduce(function (t, it) { return t + (((LIVE.BY_ID[it.id] || {}).macro || {}).kcal || 0) * it.x; }, 0); }
  function names(its) { return its.map(function (it) { return LIVE.BY_ID[it.id].name.split(',')[0]; }).join(', '); }
  function yest(k) { var d = keyDate(k); d.setDate(d.getDate() - 1); return dayKey(d); }

  /* -------------------------------------------------------------- one food
     The same row in the list and in the basket: its name, and under it how
     much, the calories and the macro it is mostly made of. A tick is eaten, a
     ring is planned, a plus is not on the meal. */
  function rowHTML(r, x, w, i) {
    var k = mViewKey(), sk = S.macroPick.slot, d = dp();
    if (i === undefined) i = plateOf(r.id);
    var it = i >= 0 ? mDay(k)[sk][i] : null;
    if (it) x = it.x;
    // on a macro's own tab it is that macro which is said: eggs under Protein read "10 g fat", and looked lost there
    var tab = w === 'list' ? TAB[S.mpShelf] : '', up = !!it && isOpen(w, r.id, i), a = amtOf(r, x), m = r.macro || {}, q = tab || mFeLead(r), g = Math.round((m[q] || 0) * x);
    var name = S.mpShelf === 'eatout' && S.mpSpot && r.rawName && (r.spots || []).indexOf(S.mpSpot) >= 0 ? S.mpSpot + ' \u2014 ' + r.rawName : r.name;
    var state = !it ? '. Add' : (it.eaten ? ', eaten' : ', planned') + '. Change it';
    return '<div class="dp-r' + (it ? it.eaten ? ' on' : ' on later' : '') + (up ? ' open' : '') + '" data-dprow="' + esc(w + '|' + (w === 'bag' ? i : r.id) + '|' + x) + '">' +
      '<button type="button" class="dp-b" data-dpadd="' + esc(w + '|' + (w === 'bag' ? i : r.id)) + '" data-dpx="' + x + '" aria-expanded="' + up + '" aria-label="' + esc(name + ', ' + (a.k || a.g)) + state + '">' +
        '<span class="dp-n">' + esc(name) + (it ? mFeMarks(sk, it) : '') +
          '<small class="num">' + (it && !it.eaten && k <= todayKey() ? 'Planned \u00b7 ' : '') + esc(a.k || a.g) + (a.k && a.g ? ' \u00b7 ' + esc(a.g) : '') + ' \u00b7 ' + fmt((m.kcal || 0) * x) + ' kcal' +
            (!tab && r.food && mShelfKey(r) === 'veg' ? ' \u00b7 <b class="dp-vg">vegetable</b>' : g > 0 ? ' \u00b7 <b class="mb-' + q + '">' + g + ' g ' + WORD[q] + '</b>' : '') + '</small></span>' +
        '<i class="dp-i" aria-hidden="true"></i></button>' +
      (up ? mFeHTML(k, sk, i, 'pick') : '') + '</div>';
  }
  function isOpen(w, id, i) { var o = dp().open; return !!o && o.w === w && String(o.id) === String(id) && (w !== 'bag' || o.i === i); }
  // what the bands (pickbands.js) call for each food they offer
  function mDpRow(r, x) {
    if (!S.mpSwap) return rowHTML(r, x, 'list');
    // choosing what stands in for a food: each at the amount it would go on at, and never the food itself
    return String(S.mpSwap.id) === String(r.id) ? '' : rowHTML(r, plateOf(r.id) >= 0 ? x : swapX(r), 'list');
  }
  function rows(list) { return list.map(function (o) { var r = LIVE.BY_ID[idOf(o.id)]; return r ? mDpRow(r, o.x) : ''; }).join(''); }

  /* What a tap puts down. Blake: "Default to what you had last time"; a food
     never had comes in at one ordinary portion (mOneOf, src/portion.js). */
  function mDpX(r) {
    var had = (LIVE.MP_LASTX || {})[r.id];
    return had > 0 ? had : mOneOf(r);
  }

  /* --------------------------------------------------------- what is wanted
     The four numbers of the meal, not of the day: what is left of its share,
     eaten solid and planned light. A meal gone by is under, not "left".
     The Plan screen (src/planday.js) draws the whole day with the same. */
  function gaugesHTML(M, noPlan, gone) {
    var eat = { kcal: 0, p: 0, f: 0, c: 0 };
    live(M.items).forEach(function (it) {
      var m = LIVE.BY_ID[it.id].macro || {};
      if (it.eaten) ['kcal', 'p', 'f', 'c'].forEach(function (q) { eat[q] += (m[q] || 0) * it.x; });
    });
    var aim = noPlan ? null : M.aim;
    return [['kcal', 'Calories'], ['p', 'Protein'], ['f', 'Fat'], ['c', 'Carbs']].map(function (o) {
      var q = o[0], have = M.sub[q], want = !aim ? 0 : q === 'kcal' ? aim.kcal || kcalOf(aim) : aim[q] || 0;
      var left = Math.round(want) - Math.round(have), t = Math.max(1, want), over = have > t * 1.1, top = over ? have : t;
      return '<div class="dp-g dp-' + q + (aim && over ? ' over' : '') + '" role="img" aria-label="' + o[1] + ', ' + fmt(have) + (aim ? ' of ' + fmt(want) : '') + '"><span class="dp-gl">' + o[1] + '</span>' +
        '<span class="dp-gv num">' + (aim ? '<b>' + fmt(Math.abs(left)) + '</b> ' + (left < 0 ? 'over' : gone ? 'under' : 'left') : '<b>' + fmt(have) + '</b>' + (q === 'kcal' ? '' : ' g')) + '</span>' +
        (aim ? '<span class="dp-gb"><i class="pl" style="width:' + Math.min(100, have / top * 100).toFixed(1) + '%"></i><i style="width:' + Math.min(100, eat[q] / top * 100).toFixed(1) + '%"></i>' +
          (over ? '<u style="left:' + (t / top * 100).toFixed(1) + '%"></u>' : '') + '</span>' : '') + '</div>';
    }).join('');
  }

  function mealsHTML(k, sk) {
    return mDayOrder(mDaySlots(k).list).map(function (s) {
      var miss = s.k !== sk && mTlMissed(k, s.k), off = mSkipped(k, s.k) && !live(mDay(k)[s.k]).length;
      return '<button type="button" data-dpslot="' + esc(s.k) + '" aria-pressed="' + (s.k === sk) + '"' + (off ? ' class="dp-off" aria-label="' + esc(s.n) + ', skipped"' : miss ? ' aria-label="' + esc(s.n) + ', nothing logged"' : '') + '>' + esc(s.n) + (miss ? '<i class="dp-miss" aria-hidden="true"></i>' : '') + '</button>';
    }).join('') + '<button type="button" class="dp-plus" data-dp="meal" aria-expanded="' + !!dp().meal + '" aria-label="Add or skip a meal, just for this day">+</button>';
  }
  function shelvesHTML() {
    return [['', 'For you'], ['fav', 'Favorites'], ['protein', 'Protein'], ['veg', 'Veg'], ['carb', 'Carbs'], ['fat', 'Fat'], ['recipes', 'Recipes']].concat(S.mpShelf === 'eatout' ? [['eatout', 'Eating out']] : []).map(function (o) {
      return '<button type="button" data-dpshelf="' + o[0] + '" aria-pressed="' + ((S.mpShelf || '') === o[0]) + '"' + (o[0] === 'fav' ? ' class="dp-star" aria-label="Favorites">' + I_STAR : '>' + o[1]) + '</button>';
    }).join('');
  }

  /* ------------------------------------------------------- a meal in one tap
     What you usually have here, what you had yesterday, or one the app
     makes up: Repeat a day and Autofill, brought up to where an empty meal is
     looked at. They stay where they are for the visit, so the list does not
     jump when one is used, and each adds only what is not on already. */
  function cardsHTML(k, sk, M, noPlan, gone) {
    var list = [], u = mTlUsualMeal(k, sk), y = live(mCopyItems(yest(k), sk)), sig = function (a) { return a.map(function (it) { return String(it.id); }).sort().join(); };
    if (u) list.push(['usual', 'Usual', live(u)]);
    if (y.length && !(u && sig(live(u)) === sig(y))) list.push(['yday', k === todayKey() ? 'Yesterday' : 'The day before', y]);
    var h = list.map(function (o) {
      return '<button type="button" data-dpone="' + o[0] + '" aria-label="' + esc(o[1] + ': ' + names(o[2]) + ', ' + fmt(sumK(o[2]))) + ' calories. Add"><b>' + o[1] + '</b><span>' + esc(names(o[2])) + '</span><small class="num">' + fmt(sumK(o[2])) + ' kcal</small></button>';
    }).join('');
    if (!noPlan && !gone && k >= todayKey() && M.aim) {
      h += '<button type="button" data-dpone="plan"' + (live(M.items).length ? ' disabled' : '') + ' aria-label="Plan it: the app picks something for ' + esc(M.name) + '"><b>Plan it</b><span>The app picks something that fits</span><small class="num">about ' + fmt(M.aim.kcal || kcalOf(M.aim)) + ' kcal</small></button>';
    }
    return h;
  }
  function one(kind) {
    var k = mViewKey(), sk = S.macroPick.slot, d = dp(), src;
    d.open = null; d.bag = true; d.menu = false; d.added = true;
    mFeShut();
    if (kind === 'plan') { mTryAgain(sk); return; }
    src = kind === 'usual' ? mTlUsualMeal(k, sk) : mCopyItems(yest(k), sk);
    // a meal whose time has come was eaten; one still to come is a plan
    var ate = k <= todayKey() && (mTlGone(k, sk) || sk === mNowSlot(k)) ? 1 : 0;
    mEditDay(k, function (day) {
      var list = (day[sk] = day[sk] || []);
      live(src).forEach(function (it) {
        if (list.some(function (o) { return String(o.id) === String(it.id); })) return;
        var p = { id: it.id, x: it.x, eaten: ate };
        if (it.nh) p.nh = 1;
        list.push(p);
      });
    });
  }

  /* ---------------------------------------------------------- what would fit
     Three, sized to what the meal has left, in the order a coach would build
     the plate (mCoach, src/coach.js): a dish while the meal is empty, then
     protein, a vegetable at lunch and dinner, carbs, and fat only when those
     are there. It was the three foods nearest the gap by numbers, which at
     breakfast could be salmon, and never once a vegetable: one closes
     nothing. What the meal still needs is said over them. One you have taken
     keeps its place and the others change in theirs, so nothing moves under a
     thumb; and there are always two left to choose from. */
  function fits(k, sk, M) {
    var d = dp(), sig = k + '|' + sk + '|' + JSON.stringify(mDay(k)[sk] || []);
    if (d.fit && d.fit.sig === sig) return d.fit.list;
    var had = d.fit && d.fit.sk === sk && d.fit.k === k ? d.fit.list : [], taken = {}, pool = [], out = [];
    had.forEach(function (o) { if (plateOf(o.id) >= 0) taken[o.id] = 1; });
    var want = M.aim ? M.aim.kcal || kcalOf(M.aim) : 0, skip = {};
    ((d.rec && d.rec.k === k && d.rec.sk === sk && d.rec.ids) || []).forEach(function (o) { skip[o.id] = 1; });
    var put = function (r, x) {
      if (!r || skip[r.id] || taken[r.id] || r.archived || mNever(r.id) || plateOf(r.id) >= 0) return;
      skip[r.id] = 1;
      // sized to the gap, and never past two ordinary portions: nobody means to be told to eat 11 ounces of salmon
      pool.push({ id: r.id, x: mTidyX(r, Math.min(x, r.food ? 2 * mOneOf(r) : 2)) });
    };
    var its = live(M.items), gap = { kcal: want - M.sub.kcal }, T = mDayTargets(k), tot = 0, c;
    ['p', 'f', 'c'].forEach(function (q) { gap[q] = Math.max(0, (M.aim ? M.aim[q] || 0 : 0) - M.sub[q]); });
    Object.keys(mDay(k)).forEach(function (s2) { if (Array.isArray(mDay(k)[s2])) tot += sumK(live(mDay(k)[s2])); });
    var dishes = function (n) {
      mRank(mMealPool(slotNow(), mWideOpen(sk)), mDay(k), T, slotNow()).some(function (e) {
        if (pool.length >= n) return true;
        if (e.score !== null) put(e.r, mMealFitX(sk, e.r) || e.x);
        return false;
      });
    };
    /* The dish for an empty meal is the best of the six nearest that has its
       vegetable in it, at the meals that take one, or else the nearest. */
    if (!its.length && gap.kcal >= 80) {
      dishes(6);
      var six = pool, green = /^[ld]$/.test(mMealIs(slotNow())) ? six.filter(function (r) { return mHasVeg(r); }) : [];
      pool = green.concat(six).slice(0, 1);
      six.forEach(function (r) { if (pool.indexOf(r) < 0) delete skip[r.id]; });
    }
    c = mCoach(k, slotNow(), its, gap, kcalOf(T) - tot, function (id) { return !!(skip[id] || taken[id] || plateOf(id) >= 0); });
    c.list.forEach(function (o) { put(LIVE.BY_ID[o.id], o.x); });
    if (!c.full && pool.length < 3) dishes(3);
    for (var n = 0; n < Math.max(3, had.length); n++) {
      if (had[n] && taken[had[n].id]) out.push(had[n]);
      else if (pool.length) out.push(pool.shift());
    }
    if (pool.length && out.length - Object.keys(taken).length < 2) out.push(pool.shift());
    d.fit = { sig: sig, k: k, sk: sk, list: out, say: c.say };
    return out;
  }
  function fitHTML(k, sk, M, noPlan, gone) {
    if (noPlan || gone || k < todayKey() || !M.aim) return '';
    var nm = esc(M.name);
    if (!live(M.items).length && mSkipped(k, sk)) return '<h3 class="dp-h">' + nm + ' is skipped</h3><p class="dp-say">Add something and it is back.</p>';
    var list = fits(k, sk, M), over = M.sub.kcal - (M.aim.kcal || kcalOf(M.aim)), open = list.some(function (o) { return plateOf(o.id) < 0; });
    return '<h3 class="dp-h">' + (over > 50 ? nm + ' is ' + fmt(over) + ' kcal over its share' : open ? 'Good for ' + nm : nm + ' is set') + '</h3>' + (over <= 50 && open && dp().fit.say ? '<p class="dp-say">' + esc(dp().fit.say) + '</p>' : '') + rows(list);
  }

  /* What you have at this meal, then anything you had lately: pins, habits
     (the same two-of-four-weeks as the line's chips), then the days behind.
     Somebody new gets the foods most kitchens hold. */
  function usual(k, sk) {
    var d = dp();
    if (d.rec && d.rec.k === k && d.rec.sk === sk) return d.rec;
    var ids = [], seen = {}, had = false;
    (d.fit && d.fit.k === k && d.fit.sk === sk ? d.fit.list : []).forEach(function (o) { seen[o.id] = 1; });
    var take = function (id, x) {
      var r = LIVE.BY_ID[idOf(id)];
      if (!r || r.archived || !r.macro) return;
      had = true;
      if (seen[r.id] || ids.length >= 12) return;
      seen[r.id] = 1;
      ids.push({ id: r.id, x: x > 0 ? x : mDpX(r) });
    };
    (slotNow().pins || []).forEach(function (p) { take(p.id, p.x); });
    mUsualOf(k, sk, {}).forEach(function (u) { take(u.id, u.x); });
    var ks = Object.keys(MDAYS).filter(function (dk) { return dk <= todayKey() && dk !== k; }).sort().reverse().slice(0, 28);
    ks.forEach(function (dk) { live((MDAYS[dk] || {})[sk]).forEach(function (it) { if (it.eaten || !it.by) take(it.id, (LIVE.MP_LASTX || {})[it.id] || it.x); }); });
    ks.forEach(function (dk) {
      Object.keys(MDAYS[dk] || {}).forEach(function (s2) { if (Array.isArray(MDAYS[dk][s2])) live(MDAYS[dk][s2]).forEach(function (it) { if (it.eaten || !it.by) take(it.id, (LIVE.MP_LASTX || {})[it.id] || it.x); }); });
    });
    if (!had) mFavStapleList().forEach(function (r) { take(r.id); });
    return (d.rec = { k: k, sk: sk, ids: ids, had: had && !!ks.length });
  }

  /* ------------------------------------------------------------- the list */
  var ELSE = '<div class="dp-more"><button type="button" data-mpnew="1">Type in a food</button><button type="button" data-dpshelf="eatout">Eating out</button></div>';

  function listKey(k, sk) {
    var d = dp();
    return [k, sk, S.mpShelf, (S.mpQuery || '').trim().toLowerCase(), S.mpSec, S.mpSort, S.mpSpot, S.mpKind, S.mpSwap ? S.mpSwap.i + S.mpSwap.id : '', d.meal ? mealFormHTML() : 0, d.redo || 0].join('|');
  }
  // the list as it is first laid out: its rows and its two moving parts are kept up to date in place after (patch)
  function listHTML(k, sk) {
    var d = dp(), q = (S.mpQuery || '').trim(), h = '';
    if (d.meal) return mealFormHTML();
    if (S.mpSwap) h = '<div class="dp-sw"><span>What did you have instead of <b>' + esc(S.mpSwap.n) + '</b>?</span><button type="button" data-dp="swapx">Cancel</button></div>';
    if (q || (S.mpShelf && S.mpShelf !== 'fav')) return h + mpHomeBodyHTML() + (S.mpShelf === 'eatout' && !q ? '' : ELSE);
    LIVE.MP_KNOWN = mpKnownIds();
    LIVE.MP_LASTX = mpLastXs();
    if (S.mpShelf === 'fav') {
      var favs = [], meals = mpSavedMeals().map(function (r) { return { id: r.id, x: mDpX(r) }; }), mine = {};
      meals.forEach(function (o) { mine[o.id] = 1; });
      Object.keys(LIVE.BY_ID).forEach(function (id) { var r = LIVE.BY_ID[id]; if (mIsFav(r) && !r.archived && !mine[r.id]) { mine[r.id] = 1; favs.push({ id: r.id, x: mDpX(r), n: r.name }); } });
      favs.sort(function (a, b) { return (LIVE.MP_KNOWN[b.id] ? 1 : 0) - (LIVE.MP_KNOWN[a.id] ? 1 : 0) || (a.n < b.n ? -1 : 1); });
      return h + (favs.length ? rows(favs) : '<p class="dp-none">Open a food and tap its star. It lands here.</p>') + (meals.length ? '<h3 class="dp-h">Saved meals</h3>' + rows(meals) : '');
    }
    return h + (d.typing ? '<p class="dp-tip">Type it, or tap your keyboard\u2019s mic and say it.</p>' : '') +
      '<div class="dp-wh"></div><div class="dp-fit"></div><div class="dp-rec"></div>' + ELSE;
  }
  /* What you starred, at the top of each tab it belongs on. Blake, the first
     day he used this list: "If I star something and then go to the protein
     tab I hope to see the starred items in that tab, and or other tabs."
     The cards' band (mpFavsHTML, pickbands.js) keeps three rules that hid
     most of them here: a food is on the one shelf its calories are mostly
     from, so eggs were fat and nothing else; a dish is on none; and a food
     the storehouse does not stock is left out, which was Greek yogurt. A star
     is you saying you want it, so all it has to be is a real source of that
     macro: what it is mostly made of, or three calories in ten. */
  function starredOn(r) {
    if (S.mpShelf === 'recipes') return r.food ? -1 : 1;
    if (S.mpShelf === 'veg') return r.food && mShelfKey(r) === 'veg' ? 1 : -1;
    var q = TAB[S.mpShelf], m = r.macro || {}, v = { p: (m.p || 0) * 4, f: (m.f || 0) * 9, c: (m.c || 0) * 4 }, all = v.p + v.f + v.c;
    if (!(all > 0)) return q === 'c' && r.food ? 0 : -1;       // water and the like have no macro to be a source of, and sit with the drinks
    return mFeLead(r) === q || v[q] / all >= 0.3 ? v[q] / all : -1;
  }
  function mDpFavs(shown) {
    var hits = [];
    Object.keys(LIVE.BY_ID).forEach(function (id, i) {
      var r = LIVE.BY_ID[id];
      if (!r || r.archived || !r.macro || shown[r.id] || !mIsFav(r)) return;
      var at = starredOn(r);
      if (at < 0) return;
      shown[r.id] = 1;
      hits.push({ r: r, at: (r.food && !r.eatout && !r.eatoutMenu ? 1 : 0) + at / 2, i: i });      // foods, then dishes; the best source of it first
    });
    hits.sort(function (a, b) { return b.at - a.at || a.i - b.i; });
    var h = hits.map(function (o) { return mDpRow(o.r, mDpX(o.r)); }).join('');       // none, if the one starred food is the one being swapped
    return h ? '<div class="mt-div">Favorites</div>' + h : '';
  }
  /* The + beside the meals: how many there are, for this day. It used to add
     to the plan, so a late snack was had every night after; Blake, 2027-01:
     "Just that day." Both halves of the count are here, one more and one
     fewer, and a skipped one is put back by the same button. The meals of
     every day are My plan's, and it says so, since this was once the way. */
  function mealFormHTML() {
    var k = mViewKey(), day = mDay(k), on = k === todayKey() ? 'today' : 'this day', has = {}, list = mDaySlots(k).list;
    list.forEach(function (s) { has[s.n.toLowerCase()] = 1; });
    var less = list.filter(function (s) { return !live(day[s.k]).some(function (it) { return it.eaten; }); });
    return '<h3 class="dp-h">Add a meal, just ' + on + '</h3><p class="dp-say">Your usual meals stay as they are.</p>' +
      '<div class="dp-new"><input type="text" id="dpMealIn" maxlength="28" placeholder="Its name" aria-label="Name of the new meal" autocomplete="off"><button type="button" class="btn-primary" data-dpnew="">Add</button></div>' +
      '<div class="dp-more">' + [['Wake Up', 's'], ['Breakfast', 'b'], ['Morning Snack', 's'], ['Lunch', 'l'], ['Afternoon Snack', 's'], ['Dinner', 'd'], ['Evening Snack', 's']].filter(function (o) { return !has[o[0].toLowerCase()]; }).map(function (o) {
        return '<button type="button" data-dpnew="' + o[0] + '|' + o[1] + '">' + o[0] + '</button>';
      }).join('') + '</div>' +
      (less.length && list.length > 1 ? '<h3 class="dp-h">Skip one ' + on + '</h3><p class="dp-say">Its share goes to the meals that are left.</p>' +
        '<div class="dp-less">' + less.map(function (s) {
          var off = !live(day[s.k]).length && mSkipped(k, s.k), n = live(day[s.k]).length;
          return '<button type="button" data-mskip="' + esc(s.k) + '"' + (off ? ' class="dp-off"' : '') + '><b>' + esc(s.n) + (n ? '<i>' + n + (n === 1 ? ' food' : ' foods') + ' planned</i>' : '') + '</b><small>' + (off ? 'Put back' : s.only ? 'Take off' : 'Skip') + '</small></button>';
        }).join('') + '</div>' : '') +
      '<p class="dp-tip">To change your meals for every day, go to My plan in the Eat menu.</p>';
  }

  /* ----------------------------------------------------------- the basket */
  function bagHTML(k, sk, M, noPlan, gone) {
    var d = dp(), n = live(M.items).length, any = M.items.some(function (it) { return it.eaten; }), nm = esc(M.name), tag = esc(sk), menu = '';
    var skipped = !n && mSkipped(k, sk);
    if (d.menu) {
      menu = '<div class="fe-mn dp-mn">' + (skipped ? '' :
          (any || gone || noPlan || k < todayKey() ? '' : '<button type="button" data-mtry="' + tag + '"><span>' + (n ? 'Replan ' : 'Plan ') + nm + '<small>The app picks something' + (n ? ' else' : '') + '</small></span></button>') +
          '<button type="button" data-mfrom="' + tag + '"><span>Repeat a day</span></button>') +
        (n > 1 ? '<button type="button" data-mkeep="' + tag + '"><span>Save as one food</span></button><button type="button" data-dp="recipe"><span>Save as a recipe</span></button>' : '') +
        (any ? '' : '<button type="button" data-mskip="' + tag + '"><span>' + (skipped ? 'Put ' + nm + ' back' : 'Skip ' + nm + (k === todayKey() ? ' today' : ' this day')) + '</span></button>') + '</div>';
    }
    return '<div class="dp-bh"><b class="serif">' + nm + '</b><small class="num">' + mTlWhen(k, sk) + '</small>' +
        (d.undo ? '<button type="button" data-dp="undo">Undo</button>' : '') +
        (n > 1 ? '<button type="button" data-mbal="' + tag + '" aria-label="Balance every food on ' + nm + ' to fit its share">Balance</button>' : '') +
        '<button type="button" class="fe-dots" data-dp="menu" aria-expanded="' + !!d.menu + '" aria-label="More for ' + nm + '">' + I_DOTS + '</button></div>' + menu +
      (skipped ? '<p class="dp-none">Skipped. Its share went to the other meals.</p>'
        : n ? M.items.map(function (it, i) { var r = LIVE.BY_ID[it.id]; return r ? rowHTML(r, it.x, 'bag', i) : ''; }).join('')
          : menu ? '' : '<p class="dp-none">Nothing on ' + nm + ' yet.</p>');
  }
  function footHTML(k, sk, M) {
    var n = live(M.items).length;
    return '<button type="button" class="dp-bb" data-dp="bag" aria-expanded="' + !!dp().bag + '"><b>' + (!n && mSkipped(k, sk) ? 'Skipped' : n ? n + (n === 1 ? ' food' : ' foods') : 'Nothing yet') + '</b>' +
      '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5"/></svg><small class="num">' + (n ? fmt(M.sub.kcal) + ' kcal' : 'on ' + esc(M.name)) + '</small></button>' +
      '<button type="button" class="btn-primary dp-done sheet-done">Done</button>';
  }

  /* ------------------------------------------------------------- the sheet */
  function shellHTML(scan) {
    var h = '<div class="scrim no-print dp-scrim" data-close="1"><div class="sheet dp-sheet' + (scan ? ' dp-scan' : '') + '" data-mode="' + (scan ? 'scan' : 'find') + '" role="dialog" aria-modal="true" tabindex="-1">' +
      '<div class="dp-top"><i class="dp-grab" aria-hidden="true"></i><p class="dp-date" hidden></p>';
    if (scan) {
      return h + '<p class="dp-for"></p></div><div class="dp-list"><div id="scanRoot"></div>' +
        '<div class="dp-find dp-code"><input type="search" id="nfFind" inputmode="numeric" placeholder="\u2026or type the number" aria-label="Barcode number"><button type="button" data-nf="code">Go</button></div>' +
        '<div id="nfResults"></div><div class="dp-more"><button type="button" data-mpnew="1">Type in a food</button></div></div>' +
        '<div class="dp-foot"><button type="button" class="dp-back" data-mpmode="home">Back to the list</button><button type="button" class="btn-primary dp-done sheet-done">Done</button></div></div></div>';
    }
    var cam = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    return h + '<div class="dp-meals" role="group" aria-label="Meal"></div><div class="dp-gs"></div>' +
      '<div class="dp-find"><input type="search" id="mpFind" placeholder="Try 2 eggs and oats" aria-label="Search foods, or say a meal" autocomplete="off" value="' + esc(S.mpQuery || '') + '">' +
        '<button type="button" class="dp-clear" data-dp="clear" aria-label="Clear search">&times;</button>' +
        '<button type="button" data-dp="mic" aria-label="Say a meal">' + mpIcon('mic') + '</button>' +
        (cam ? '<button type="button" data-mpmode="scan" aria-label="Scan a barcode">' + mpIcon('scan') + '</button>' : '') + '</div>' +
      '<div class="dp-sh" role="group" aria-label="Show"></div><div class="dp-spots"></div></div>' +
      '<div class="dp-list" id="mpList"></div><div class="dp-bag" role="group" aria-label="On this meal" hidden></div><div class="dp-foot"></div></div></div>';
  }

  // a part of the sheet, replaced only when it reads differently and nothing in it is being typed in
  function put(el, html) {
    if (!el || el.dpWas === html) return false;
    var a = document.activeElement;
    if (a && a.dataset && a.dataset.fegin !== undefined && el.contains(a)) return false;
    var inner = el.firstElementChild, side = inner ? inner.scrollLeft : 0, l = el.scrollLeft, t = el.scrollTop;
    el.innerHTML = html;
    el.dpWas = html;
    el.scrollLeft = l; el.scrollTop = t;
    if (side && el.firstElementChild) el.firstElementChild.scrollLeft = side;
    return true;
  }
  // the rows already in the list, each made again from what it is a row of, and swapped where it differs
  function patchRows(list, fresh) {
    var a = document.activeElement;
    Array.prototype.forEach.call(list.querySelectorAll('.dp-r'), function (el) {
      if (el.closest('.dp-fit')) return;
      var p = el.dataset.dprow.split('|'), r = LIVE.BY_ID[idOf(p[1])];
      if (!r) return;
      if (el.dpX === undefined) el.dpX = plateOf(r.id) >= 0 ? mDpX(r) : Number(p[2]);
      var html = rowHTML(r, el.dpX, 'list');
      if (fresh) { el.dpWas = html; return; }
      if (el.dpWas === html || (a && a.dataset && a.dataset.fegin !== undefined && el.contains(a))) return;
      var box = document.createElement('div');
      box.innerHTML = html;
      var nu = box.firstChild;
      nu.dpWas = html; nu.dpX = el.dpX;
      el.parentNode.replaceChild(nu, el);
    });
  }

  /* The last thing you did to the day can be taken back, from the basket.
     Whatever it was: the day is compared with how it stood when the sheet was
     last drawn. A change that came in from another phone is not yours to undo
     and clears it (`mine` is set by app.js, mEditDay). */
  function track(k) {
    var d = dp(), ks = {};
    mDaySlots().list.forEach(function (s) { ks[s.k] = 1; });
    Object.keys(mDay(k)).forEach(function (s) { if (Array.isArray(mDay(k)[s])) ks[s] = 1; });
    var now = mTlSnap(k, Object.keys(ks).sort()), sig = JSON.stringify(now);
    if (d.sig === undefined || !d.last || d.last.k !== k) d.undo = null;
    else if (d.sig !== sig) d.undo = d.mine && !d.back ? d.last : null;
    d.sig = sig; d.last = now; d.mine = 0; d.back = 0;
  }

  /* Draws the sheet into the modal root. True when it was built from
     nothing, which is when app.js starts the camera for a scan. */
  function mDpDraw(root) {
    var d = dp(), k = mViewKey(), scan = S.mpMode === 'scan', sheet = root.querySelector('.dp-sheet'), fresh = !sheet || (sheet.dataset.mode === 'scan') !== scan;
    if (S.mpMode === 'meal') { S.mpMode = 'home'; d.bag = true; }        // "Options" on the line: the meal itself is what is wanted
    if (fresh) { root.innerHTML = shellHTML(scan); sheet = root.querySelector('.dp-sheet'); document.body.style.overflow = 'hidden'; }
    var part = function (c) { return sheet.querySelector(c); }, sk = S.macroPick.slot, slot = slotNow(), nm = slot.n;
    sheet.setAttribute('aria-label', 'Add food to ' + nm);
    var date = part('.dp-date'), t = todayKey();
    date.hidden = k === t;                                                // food going onto another day says so
    date.textContent = k === t ? '' : k === yest(t) ? 'Yesterday' : yest(k) === t ? 'Tomorrow' : mLongDate(k);
    if (scan) { part('.dp-for').textContent = 'Adding to ' + nm; if (fresh) settle(sheet); return fresh; }

    track(k);
    var targets = mDayTargets(k), noPlan = !kcalOf(targets), gone = mTlGone(k, sk), M = mMealModel(k, sk, nm, true, mDay(k), targets, mDaySlots());
    var o = d.open;
    if (o && (o.w === 'bag' ? !(M.items[o.i] && String(M.items[o.i].id) === String(o.id)) : plateOf(o.id) < 0)) d.open = null;
    /* What is over the row you just tapped can change height as it is drawn
       (a new suggestion, a longer name): the row holds still and the list
       moves around it. */
    var held = function () { var e = d.open && d.open.w === 'list' && part('.dp-rec [data-dprow^="list|' + d.open.id + '|"]'); return e ? e.getBoundingClientRect().top : null; };
    var at = fresh ? null : held();
    keepingFocus(function () {
      if (put(part('.dp-meals'), mealsHTML(k, sk)) || fresh) centre(part('.dp-meals'));
      put(part('.dp-gs'), gaugesHTML(M, noPlan, gone));
      if (put(part('.dp-sh'), shelvesHTML()) && !fresh) inView(part('.dp-sh'));
      put(part('.dp-spots'), S.mpShelf === 'eatout' ? mpSpotsHTML(slot, (S.mpQuery || '').trim().toLowerCase()) : '');
      sheet.dataset.shelf = S.mpShelf || '';
      part('.dp-clear').hidden = !(S.mpQuery || '').trim();
      var list = part('.dp-list'), key = listKey(k, sk), laid = list.dpKey !== key;
      if (laid) {
        if (list.dpKey === undefined || d.laid !== key) d.empty = !live(M.items).length && !mSkipped(k, sk);
        list.innerHTML = listHTML(k, sk);
        list.dpKey = d.laid = key;
      }
      var wh = list.querySelector('.dp-wh');
      if (wh) {
        put(wh, d.empty ? cardsHTML(k, sk, M, noPlan, gone) : '');
        put(list.querySelector('.dp-fit'), fitHTML(k, sk, M, noPlan, gone));
        var rec = list.querySelector('.dp-rec');
        if (laid) { var u = usual(k, sk); rec.innerHTML = u.ids.length ? '<h3 class="dp-h">' + (u.had ? 'Your usual foods' : 'Common foods') + '</h3>' + rows(u.ids) : ''; }
      }
      patchRows(list, laid);
      if (at !== null && held() !== null) list.scrollTop += held() - at;
      if (laid && d.top) list.scrollTop = 0;
      else if (fresh && d.at) list.scrollTop = d.at;       // back from a food's own sheet, to where it was opened from
      d.top = false;
      part('.dp-bag').hidden = !d.bag;
      sheet.classList.toggle('dp-up', !!d.bag);
      put(part('.dp-bag'), d.bag ? bagHTML(k, sk, M, noPlan, gone) : '');
      put(part('.dp-foot'), footHTML(k, sk, M));
    });
    if (d.show) {
      // the amounts just opened, brought into view by no more than they need
      var up = part(d.open && d.open.w === 'bag' ? '.dp-bag .open' : '.dp-list .open');
      if (up && up.scrollIntoView) up.scrollIntoView({ block: 'nearest' });
      d.show = false;
    }
    if (fresh) settle(sheet);
    return fresh;
  }
  function settle(sheet) {
    fitTo();
    // from nothing it slides up; coming back to it from another sheet, or from the camera, it is just there
    if (!dp().seen) sheet.classList.add('dp-in');
    dp().seen = 1;
    if (!sheet.contains(document.activeElement)) try { sheet.focus({ preventScroll: true }); } catch (e) { sheet.focus(); }
  }
  // the shelf that is on, whole: the last ones start off the edge of a phone
  function inView(bar) {
    var on = bar.querySelector('[aria-pressed="true"]'), l = on ? on.offsetLeft - 16 : 0, r = on ? on.offsetLeft + on.offsetWidth + 16 - bar.clientWidth : 0;
    if (bar.scrollLeft > l) bar.scrollLeft = l; else if (bar.scrollLeft < r) bar.scrollLeft = r;
  }
  function centre(bar) {
    var on = bar && bar.querySelector('[aria-pressed="true"]');
    if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  }

  /* The keyboard covers the page rather than shrinking it, on iPhones and in
     Chrome both, and it would cover the foot of the list. So the sheet is as
     tall as what can be seen; and while you search, the shelves and the foot
     step aside and leave their room to the answers. */
  function fitTo() {
    var sheet = document.querySelector('#modalRoot .dp-sheet'), v = window.visualViewport;
    if (!sheet || !v) return;
    var kb = v.height < window.innerHeight - 120, a = document.activeElement;
    sheet.style.height = sheet.style.maxHeight = kb ? Math.round(v.height + v.offsetTop) + 'px' : '';
    sheet.classList.toggle('dp-kb', kb && !!a && a.id === 'mpFind');
    if (kb && a && a.dataset && a.dataset.fegin !== undefined && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
  }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitTo);

  /* Words in the box search everything there is, whatever shelf you were
     on; only Eating out keeps its restaurants. app.js calls this where the
     old list was drawn again: on each letter, and by the heard band. */
  function mDpList() {
    var root = $('modalRoot'), d = dp();
    if (!root || !root.querySelector('.dp-sheet[data-mode="find"]')) return;
    if ((S.mpQuery || '').trim()) {
      if (S.mpShelf && S.mpShelf !== 'eatout') S.mpShelf = '';
      d.typing = false; d.meal = false; d.bag = false;
    }
    d.redo = (d.redo || 0) + 1; d.open = null; d.top = true;
    mDpDraw(root);
  }
  function words(q) { S.mpQuery = q; S.mpHeard = null; var box = document.querySelector('#modalRoot #mpFind'); if (box) box.value = q; return box; }

  /* ------------------------------------------------------------ swapping
     The same calories of something else, in the same place. From the line it
     goes straight back there, with the new food's amounts open. */
  function mDpSwap(sk, i, where) {
    var k = mViewKey(), it = (mDay(k)[sk] || [])[i], r = it && LIVE.BY_ID[it.id];
    if (!r) return;
    var d = dp();
    d.from = where; d.bag = false; d.menu = false; d.open = null; d.meal = false; d.top = true;
    S.mpSwap = { slot: sk, i: i, id: it.id, n: r.name };
    S.mpShelf = r.food ? SHELF[mFeLead(r)] : 'recipes';
    words('');
    renderModal();
  }
  // the same calories of it, said the way a person would
  function swapX(r) {
    var sw = S.mpSwap, was = (mDay(mViewKey())[sw.slot] || [])[sw.i], old = was && LIVE.BY_ID[was.id], per = (r.macro || {}).kcal || 0;
    return !old || r.eatout || !(per > 0) ? 1 : mTidyX(r, ((old.macro || {}).kcal || 0) * was.x / per);
  }
  function swapTo(r) {
    var k = mViewKey(), sw = S.mpSwap, sk = sw.slot, d = dp(), was = (mDay(k)[sk] || [])[sw.i], old = was && LIVE.BY_ID[was.id], u = mTlSnap(k, [sk]), x = swapX(r);
    S.mpSwap = null; S.mpShelf = '';
    words('');
    if (!old || String(was.id) !== String(sw.id)) return;
    mEditDay(k, function (day) {
      var p = { id: r.id, x: x, eaten: was.eaten };
      if (was.at !== undefined) p.at = was.at;
      day[sk].splice(sw.i, 1, p);
    });
    mWeekOff(k, sw.id);
    if (d.from === 'day') {
      S.tlOpen = k + '|' + sk; S.mAmt = k + '|' + sk + ':' + sw.i;
      renderMacros(); close();
      mTlSaid('<b>' + esc(r.name) + '</b> instead of ' + esc(old.name) + '.', u);
      return;
    }
    d.bag = true; d.open = { w: 'bag', id: r.id, i: sw.i }; d.show = true;
  }

  function add(r, x) {
    var k = mViewKey(), sk = S.macroPick.slot, d = dp();
    if (S.mpSwap) { swapTo(r); return; }
    mEditDay(k, function (day) { (day[sk] = day[sk] || []).push({ id: r.id, x: x > 0 ? x : 1, eaten: d.as !== undefined && k <= todayKey() ? d.as : mAddsEaten(k, sk) }); });
    d.added = true; d.bag = false; d.open = { w: 'list', id: r.id }; d.show = true;
  }

  // onto another meal of the day, the sheet staying up
  function mDpMeal(sk) {
    var s = mDaySlots().list.filter(function (o) { return o.k === sk; })[0], d = dp();
    if (!s) return;
    S.macroPick.slot = s.k; S.macroPick.n = s.n; S.macroPick.secs = mSlotSecs(s); S.macroPick.w = mSlotW(s);
    S.mpSwap = null; S.mMarks = null; S.mpBasket = {}; S.mpAt = {};
    // "Not eaten yet" on lunch is said of dinner too: whoever planned the one is planning the next
    S.dp = { seen: 1, sig: d.sig, last: d.last, top: true, as: d.as === 0 && !mTlGone(mViewKey(), s.k) ? 0 : undefined };
    S.mpShelf = ''; S.mpSpot = ''; S.mpKind = '';
    mFeShut();
  }

  /* The taps that are the sheet's own; the foods' and the meal's go to the
     day's handler after (app.js). True when it was one of these. */
  function mDpClick(e) {
    var b = e.target.closest('[data-dp], [data-dpshelf], [data-dpslot], [data-dpone], [data-dpadd]'), d = dp(), v, box;
    if (!b) return false;
    v = b.dataset;
    if (v.dpadd !== undefined) {
      var p = v.dpadd.split('|'), its = mDay(mViewKey())[S.macroPick.slot] || [], i = p[0] === 'bag' ? Number(p[1]) : plateOf(p[1]);
      var r = LIVE.BY_ID[idOf(p[0] === 'bag' ? (its[i] || {}).id : p[1])], was = !!r && isOpen(p[0], r.id, i);
      if (!r) return true;
      mFeShut();
      d.menu = false;
      if (i < 0) add(r, Number(v.dpx));
      else if (S.mpSwap) swapTo(r);
      else { d.open = was ? null : { w: p[0], id: r.id, i: i }; d.show = !was; }
      if (!S.macroPick) return true;
    } else if (v.dpone) {
      one(v.dpone);
    } else if (v.dpslot) {
      if (v.dpslot === S.macroPick.slot && !d.meal) return true;
      box = (S.mpQuery || '').trim();
      mDpMeal(v.dpslot);
      if (box) S.dp.redo = 1;                                             // the words stay: the same food, another meal
    } else if (v.dpshelf !== undefined) {
      S.mpShelf = v.dpshelf; S.mpSpot = ''; S.mpKind = ''; S.mpSec = 'meal'; S.mpSort = 'fit';
      words('');
      d.open = null; d.top = true; d.meal = false; d.typing = false; d.bag = false; d.redo = (d.redo || 0) + 1;
      if (!S.mpShelf) d.rec = null;
    } else if (v.dp === 'bag') {
      d.bag = !d.bag; d.menu = false; d.open = null;
    } else if (v.dp === 'menu') {
      d.menu = !d.menu; d.open = null;
    } else if (v.dp === 'mic') {
      mDpType();
      return true;
    } else if (v.dp === 'clear') {
      box = words('');
      d.open = null; d.top = true;
      if (box) box.focus();
    } else if (v.dp === 'undo') {
      if (d.undo) { d.back = 1; mTlBack(d.undo); d.open = null; d.menu = false; mFeShut(); }
    } else if (v.dp === 'swapx') {
      S.mpSwap = null; S.mpShelf = ''; d.top = true;
      if (d.from === 'day') { close(); return true; }
    } else if (v.dp === 'meal') {
      d.meal = !d.meal; d.bag = false; d.open = null; d.top = true;
    } else if (v.dp === 'recipe') {
      d.menu = false;
      mMealRecipe(S.macroPick.slot);
      return true;
    }
    keepingFocus(function () { renderMacros(); renderModal(); });
    if (v.dp === 'meal' && d.meal && $('dpMealIn')) $('dpMealIn').focus();
    return true;
  }
  /* Typing and saying are one place. A web page cannot start the keyboard's
     own microphone, so both put the caret in the box, in the tap itself or an
     iPhone keeps its keyboard down, and say where the mic is. */
  function mDpType() {
    var d = dp(), box = document.querySelector('#modalRoot #mpFind');
    d.typing = true; d.open = null; d.bag = false; d.meal = false; d.top = true; d.redo = (d.redo || 0) + 1;
    S.mpShelf = '';
    if (box) box.focus();
    renderModal();
  }
  // the last search is replaced by typing, not added to
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('.dp-sheet')) return;
    if (t.id === 'mpFind') { t.select(); if (S.dp && S.dp.bag) { S.dp.bag = false; renderModal(); } }
    /* From the search to a weight the keyboard stays up and only the sheet's
       shape changes. Not for a button: focus lands on one as it is pressed,
       and the shelves coming back just then moved the food you were tapping
       out from under your finger. For those the keyboard goes, and its
       going is what puts the shelves back. */
    if (t.dataset.fegin !== undefined) fitTo();
  });

  document.addEventListener('scroll', function (e) { if (S.dp && e.target.id === 'mpList' && e.target.closest('.dp-sheet')) S.dp.at = e.target.scrollTop; }, true);

  /* Pulled down by its top, it shuts. Sideways is still the meals' and the
     shelves' own scroll. */
  var pull = null;
  document.addEventListener('touchstart', function (e) {
    var t = e.target.closest && e.target.closest('.dp-top');
    pull = t && !e.target.closest('input') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, s: t.closest('.dp-sheet'), d: 0 } : null;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!pull) return;
    var dy = e.touches[0].clientY - pull.y, dx = Math.abs(e.touches[0].clientX - pull.x);
    if (!pull.d && dx > dy) { if (dx > 8) pull = null; return; }
    pull.d = Math.max(0, dy);
    pull.s.style.transform = 'translateY(' + pull.d + 'px)';
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function (n) {
    document.addEventListener(n, function () {
      var p = pull;
      pull = null;
      if (!p || !p.d) return;
      if (n === 'touchend' && p.d > 110 && S.macroPick) close();
      else p.s.style.transform = '';
    });
  });

  return { mDpUp: mDpUp, mDpRow: mDpRow, mDpX: mDpX, mDpFavs: mDpFavs, mDpDraw: mDpDraw, mDpList: mDpList, mDpSwap: mDpSwap, mDpMeal: mDpMeal, mDpClick: mDpClick, mDpType: mDpType, mDpGauges: gaugesHTML };
};
