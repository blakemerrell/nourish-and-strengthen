/* The coach (redesign 7d): the workout on the line, the carbs around it, and
 * vegetables first.
 *
 * Blake, 2026-12, of the plan for the Eat screen (design/redesign/README.md):
 * "Put your workout on the timeline and move carbs around it. Sounds good",
 * and "Make suggestions think like a coach, starting with vegetables. Good. I
 * like that". Three things, and none of them asks for anything:
 *
 *   - The day's workout is a stop on the line, at the time it usually starts
 *     (Strengthen's log), or the time you give it. Done, it says so, at the
 *     time it was.
 *   - The meal before it and the meal after it are asked for more of the
 *     day's carbs, and the same calories less of its fat; the other meals the
 *     other way round. No meal's calories move, and nor does the day: what a
 *     training day gets is still src/training.js's to say.
 *   - A lunch or a dinner gets a vegetable before anything else is worked
 *     out, and what would suit a meal is offered as a plate is built:
 *     protein, a vegetable, carbs, and fat only when the rest is there.
 *
 * Only with the Timeline on (mTlOn): the cards ask for what they always did.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.coach(app) once, as it starts, and keeps what it gives back. The
 * recipe index and the days' skips are replaced as they change, so both are
 * read through LIVE (tests/scope.test.js holds the lists to each other).
 * Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).coach = function (app) {
  'use strict';

  // what it reads of the app's, and (LIVE) what the app replaces as it goes: BY_ID, MP_LASTX, MSKIP
  var S = app.S;
  var keyDate = app.keyDate;
  var mCanSync = app.mCanSync;
  var mDay = app.mDay;
  var mDayOrder = app.mDayOrder;
  var mDaySlots = app.mDaySlots;
  var mDayTargets = app.mDayTargets;
  var mExtOk = app.mExtOk;
  var mIsFav = app.mIsFav;
  var mIsTrainingDay = app.mIsTrainingDay;
  var mMealIs = app.mMealIs;
  var mNever = app.mNever;
  var mOnDay = app.mOnDay;
  var mOneOf = app.mOneOf;
  var mReadProfileRaw = app.mReadProfileRaw;
  var mSessionsOn = app.mSessionsOn;
  var mSetSkip = app.mSetSkip;
  var mSkipped = app.mSkipped;
  var mSlotName = app.mSlotName;
  var mSlotW = app.mSlotW;
  var mSynced = app.mSynced;
  var mTidyX = app.mTidyX;
  var mTlClock = app.mTlClock;
  var mTlGone = app.mTlGone;
  var mTlHhmm = app.mTlHhmm;
  var mTlOn = app.mTlOn;
  var mTlTimes = app.mTlTimes;
  var mTrainedAt = app.mTrainedAt;
  var mTrainedSaid = app.mTrainedSaid;
  var mWkIx = app.mWkIx;
  var todayKey = app.todayKey;
  var LIVE = app.LIVE;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function live(its) { return (its || []).filter(function (it) { return it && LIVE.BY_ID[it.id]; }); }
  function and(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
  function ask(f) { try { return window.Train && window.Train[f] ? window.Train[f].apply(null, [].slice.call(arguments, 1)) : null; } catch (e) { return null; } }

  /* ---------------------------------------------------------- the workout
     Its time, when you have given it one, and "Not lifting today" are kept
     with the day's skipped meals (MSKIP, src/dayflags.js) as 'wo:t1080' and
     'wo:off', for the reason a week's dish taken off a day is ('w:' and its
     id): it is a word about one day, it has to reach the other devices, and
     that list is already sent. No meal's key has a colon in it. */
  var OFF = 'wo:off', AT = 'wo:t';
  function given(k) {
    var l = (LIVE.MSKIP[k] || []).filter(function (x) { return String(x).indexOf(AT) === 0; }), t = l.length ? Number(l[l.length - 1].slice(AT.length)) : -1;
    return t >= 0 && t < 1440 ? t : null;
  }
  /* Yours for that day; when you usually start; the last time you gave one;
     and, for somebody who has never done either, five in the afternoon. */
  function timeOf(k) {
    var t = given(k);
    if (t === null) t = ask('usualStart', mWkIx(keyDate(k)));
    if (t === null || t === undefined) {
      t = null;
      Object.keys(LIVE.MSKIP).sort().forEach(function (dk) { var g = given(dk); if (g !== null) t = g; });
    }
    return t === null ? 1020 : t;
  }
  function minsOf(ts) { var d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); }
  /* Whether the week's days are ones somebody picked. Until then they are
     spread over the week from "3 workouts" (mTrainDefault, src/training.js),
     which is good enough to move some carbs by and not to put a workout on
     somebody's Wednesday. */
  function picked(k) {
    var pr = mReadProfileRaw(), ld = ask('liftDays');
    return !!(ld && ld.length) || Array.isArray(pr.train) || mTrainedAt(k) > 0;
  }
  function between(k) { return Math.round((keyDate(k) - keyDate(todayKey())) / 864e5); }

  /* The day's workouts, as the line draws them: every one that was logged,
     the one going on, or else the one to come. Nothing on a day gone by that
     has none logged: it was not done, and the line says what happened. */
  function rows(k) {
    if (!mTlOn()) return [];
    var out = mReadProfileRaw().syncTrain === false ? [] : mSessionsOn(k).map(function (w) {
      return { t: minsOf(w.st), n: w.n, d: w.en > w.st ? Math.round((w.en - w.st) / 6e4) : 0, done: 1 };
    });
    var on = k === todayKey() ? ask('lifting') : null, nx, mine;
    if (on) out.push({ t: minsOf(on.st), n: on.n, d: 0, live: 1 });
    if (out.length || k < todayKey()) return out;
    if (mSkipped(k, OFF)) return !mTrainedSaid(k) || mSynced() ? [{ t: timeOf(k), n: 'Workout', d: 0, off: 1 }] : [];
    if (!mIsTrainingDay(k) || !picked(k)) return [];
    nx = mCanSync() ? ask('nextUp') : null;
    /* Its name, on the day it is due. A block with no days picked for it has
       its next session on whichever day you go, so today. */
    mine = nx && (nx.due === null ? 0 : nx.due) === between(k) ? nx : null;
    return [{ t: timeOf(k), n: mine ? mine.n : 'Workout', d: mine ? mine.mins : 0, done: !mSynced() && mTrainedSaid(k) ? 1 : 0 }];
  }
  /* The one the meals are moved around: with two in a day, the last. Kept
     until this run of script is over: ranking the book for a meal asks what
     the meal wants once for each of six hundred recipes, and behind this is a
     walk through every workout there is. */
  var kept = null;
  function theOne(k) {
    var sig = [k, todayKey(), mTlOn(), mTrainedAt(k), LIVE.MSKIP[k] || ''].join('|'), l;
    if (kept && kept.sig === sig) return kept.w;
    l = rows(k).filter(function (w) { return !w.off; });
    kept = { sig: sig, w: l[l.length - 1] || null };
    Promise.resolve().then(function () { kept = null; });
    return kept.w;
  }

  /* The meals either side of it: the last one in the six hours before, and
     the first one after. A skipped meal is not one. (Six and not five: lunch
     at ten past twelve and lifting at twenty past five is the day this was
     written for, and at five hours that lunch was no longer before it.) */
  function near(k) {
    var w = theOne(k), o = { pre: '', post: '' };
    if (!w) return o;
    var at = mTlTimes(k), day = mDay(k);
    mDayOrder(mDaySlots(k).list).filter(function (s) { return !mSkipped(k, s.k) || live(day[s.k]).length; })
      .sort(function (a, b) { return at[a.k] - at[b.k]; }).forEach(function (s) {
        if (at[s.k] >= w.t) { if (!o.post) o.post = s.k; } else if (w.t - at[s.k] <= 360) o.pre = s.k;
      });
    return o;
  }

  /* The grams of carbohydrate each of these meals gains (or gives up), from
     how the day's food is divided between them: `w`, each one's part, and
     `left`, what is being divided.
   *
     Fifteen per cent of it goes from the others to the meals round the
     workout: on a 250 g day, some 35 g, a cup of rice between the two. Less
     where there is little to move it to or from: never more than two fifths
     again on the near meals, never more than half of what the others have,
     and never so much that the near ones are left with under three fifths of
     their fat. (At a half, a lunch on a big lifting day was asked for 9 grams,
     which is chicken and rice and nothing else in the book.)
     Each meal takes back in fat the calories it gives in carbs (mWoOn), so
     its calories stay what they were, and added over the meals both come to
     nothing. */
  var MOVE = 0.15;
  function mWoMove(k, w, left) {
    var out = {}, o = mTlOn() ? near(k) : {}, ns = 0, rs = 0, all;
    Object.keys(w).forEach(function (sk) { out[sk] = 0; if (sk === o.pre || sk === o.post) ns += w[sk]; else rs += w[sk]; });
    all = ns + rs;
    if (!(ns > 0) || !(rs > 0) || !(left.c > 0)) return out;
    var g = Math.min(Math.min(MOVE, ns / all * 0.4, rs / all * 0.5) * left.c * all, 0.4 * left.f * ns * 9 / 4);
    Object.keys(w).forEach(function (sk) { out[sk] = sk === o.pre || sk === o.post ? g * w[sk] / ns : -g * w[sk] / rs; });
    return out;
  }
  // a meal's four numbers with its carbs moved
  function mWoOn(o, d) {
    if (!d) return o;
    var r = Object.assign({}, o);
    r.c = o.c + d; r.f = o.f - d * 4 / 9;
    return r;
  }
  /* The same for the day as it was planned: what a meal behind you is
     measured against (src/shares.js). */
  function mWoPlan(k, sk, slots, targets, past) {
    var day = mDay(k), w = {}, all = 0;
    slots.list.forEach(function (s) { if (!past && s.k !== sk && mSkipped(k, s.k) && !live(day[s.k]).length) return; w[s.k] = mSlotW(s); all += w[s.k]; });
    Object.keys(w).forEach(function (x) { w[x] /= all; });
    return mWoMove(k, w, targets)[sk] || 0;
  }

  // "before" or "after" for a meal beside the workout, '' for the rest
  function mWoSide(k, sk) { var o = near(k); return sk === o.pre ? 'before' : sk === o.post ? 'after' : ''; }
  /* What it did to the meals, said under it: the ones still to come, and only
     while there is another still to come that they have them from. Dinner on
     its own at the end of a day has whatever is left, workout or no. */
  function mWoSay(k) {
    var w = theOne(k), o = near(k), day = mDay(k), slots = mDaySlots(k);
    if (!w) return '';
    if (!o.pre && !o.post) return w.done ? '' : 'No meal close to it';
    var open = slots.list.map(function (s) { return s.k; }).filter(function (sk) {
      var its = live(day[sk]);
      return !mTlGone(k, sk) && !(its.length ? its.every(function (it) { return it.eaten; }) : mSkipped(k, sk));
    });
    var to = open.some(function (sk) { return sk !== o.pre && sk !== o.post; }) ? [o.pre, o.post].filter(function (sk) {
      return open.indexOf(sk) >= 0 && mWoPlan(k, sk, slots, mDayTargets(k)) >= 2;
    }) : [];
    return to.length ? 'More carbs at ' + and(to.map(function (sk) { return mSlotName(sk); })) : '';
  }

  /* -------------------------------------------------------- on the line
     `h` is the line's own: clock, hhmm, and the space above the stop. */
  var I_LIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function onDay(k) { var n = between(k); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'that day'; }
  function mWoHTML(k, w, h) {
    var open = S.tlOpen === k + '|wo', nm = esc(w.n), say = w.done ? '' : mWoSay(k), cls = 'tl-g tl-wo' + (w.done || w.live ? ' tl-wod' : '') + (h.after ? ' tl-after' : '');
    if (w.off) {
      return '<section class="tl-g tl-hole tl-skip tl-woff' + (h.after ? ' tl-after' : '') + '"' + h.pad + '><div class="tl-gh"><span class="tl-t num">' + h.clock(w.t) + '</span><i class="tl-dot"></i>' +
        '<span class="tl-hn"><b class="serif">' + nm + '</b><span class="tl-sum">Not ' + onDay(k) + '</span></span><button type="button" class="tl-put" data-tlwo="on" aria-label="Put the workout back">Put back</button></div></section>';
    }
    var words = w.live ? 'Going now' : w.done ? 'Done' : '', more = w.done ? mWoSay(k) : say, sum = [words, more].filter(Boolean).join(' \u00b7 ');
    var head = '<i class="tl-dot">' + I_LIFT + '</i><span class="tl-hn"><span class="tl-hr"><b class="serif">' + nm + '</b>' + (w.d ? '<span class="tl-k num"><small>' + w.d + ' min</small></span>' : '') + '</span>' +
      (sum ? '<span class="tl-sum">' + esc(sum) + '</span>' : '') + '</span>';
    if (w.done || w.live) return '<section class="' + cls + '"' + h.pad + '><div class="tl-gh"><span class="tl-t num">' + h.clock(w.t) + '</span>' + head + '</div></section>';
    return '<section class="' + cls + '"' + h.pad + '><div class="tl-gh"><label class="tl-t num"><span>' + h.clock(w.t) + '</span><input type="time" data-tltime="wo" value="' + h.hhmm(w.t) + '" aria-label="Workout time"></label>' +
      '<button type="button" class="tl-gb" data-tlwo="open" aria-expanded="' + open + '">' + head + '</button></div>' +
      (open ? '<div class="tl-foot"><button type="button" class="tl-add tl-quiet" data-tlwo="off">Not lifting ' + onDay(k) + '</button></div>' : '') + '</section>';
  }
  // and in the Plan screen's list of meals
  function mWoRow(k) {
    var w = theOne(k), say, t;
    if (!w) return '';
    say = [w.live ? 'Going now' : w.done ? 'Done' : '', mWoSay(k)].filter(Boolean).join(' \u00b7 ');
    t = mTlClock(w.t);
    // its time can be changed here as well: it is what the meals round it go by
    return '<div class="pd-wo">' + I_LIFT + '<span class="pd-w"><b class="serif">' + esc(w.n) + '</b>' + (say ? '<small>' + esc(say) + '</small>' : '') + '</span>' +
      (w.done || w.live ? '<span class="pd-wt num">' + t + '</span>'
        : '<label class="pd-wt num"><span>' + t + '</span><input type="time" data-tltime="wo" value="' + mTlHhmm(w.t) + '" aria-label="Workout time"></label>') + '</div>';
  }

  /* What puts a change to it back is what puts a skipped meal back: the
     words that were on the day and are not now, and the other way round
     (mTlBack, src/dayline.js). */
  function change(k, drop, add) {
    var u = { k: k, was: {}, skip: {} };
    drop.forEach(function (x) { if (mSkipped(k, x)) { u.skip[x] = true; mSetSkip(k, x, false); } });
    if (add) { u.skip[add] = mSkipped(k, add); mSetSkip(k, add, true); }
    return u;
  }
  function mWoTime(k, t) { return change(k, (LIVE.MSKIP[k] || []).filter(function (x) { return String(x).indexOf(AT) === 0 && x !== AT + t; }), AT + t); }
  function mWoOff(k, off) { return off ? change(k, [], OFF) : change(k, [OFF], ''); }

  /* -------------------------------------------------------- vegetables
     A dish has them in it when a serving holds 65 grams of them or more, a
     good half cup, added up from its own ingredients: the foods the table
     calls vegetables, so not its corn and potatoes, and not its onions, which
     are there to flavour it. (With them a potato and egg salad had its
     vegetable, and nobody would have said so.) One that came without a list
     of ingredients, a restaurant's or one typed in, goes by its name. */
  var VEG_G = 65, SEASONS = { onion: 1, green_onion: 1, jalapeno: 1 };
  function mVegG(r) {
    return ((r && r.ingp) || []).reduce(function (a, i) { var f = LIVE.BY_ID['f:' + i.k]; return a + (f && f.veg && !SEASONS[i.k] ? Number(i.g) || 0 : 0); }, 0) / ((r && r.servN) || 1);
  }
  function mHasVeg(it) {
    var r = LIVE.BY_ID[it.id];
    if (!r) return false;
    if (r.veg) return it.x >= 0.45 * mOneOf(r);
    if (r.ingp && r.ingp.length) return mVegG(r) >= VEG_G;
    return /\b(salad|slaw|vegg?ies?|vegetables?|broccoli|green beans|stir.?fry|greens)\b/i.test(r.name) && !/\b(potato|pasta|macaroni|egg|fruit|tuna|chicken) salad\b/i.test(r.name);
  }
  function takesVeg(slot) { return /^[ld]$/.test(mMealIs(slot)); }

  /* What goes on a plate beside the rest, by the meal: hot with a dinner, and
     what somebody cuts up or opens a bag of for a lunch. First is likeliest. */
  var GREEN = {
    d: 'broccoli green_beans carrot asparagus cauliflower zucchini brussels bell_pepper snow_peas cabbage spinach yellow_squash kale'.split(' '),
    l: 'bell_pepper carrot cucumber tomato lettuce broccoli snow_peas celery romaine spinach green_beans'.split(' ')
  };
  // foods the plan may put down: yours, in the book, and not refused
  function usable(r) { return !!r && !r.archived && !!r.macro && !mNever(r.id) && (!r.ext || mExtOk() || mIsFav(r)); }
  function inHouse(key) { try { return !!(window.Shelf && window.Shelf.have && window.Shelf.have(key)); } catch (e) { return false; } }
  /* One for this meal: starred, then what is in the kitchen, then by the
     list; not one the day has already, and one from the days either side
     only when there is no other. `no` is ids it may not be. */
  function mVegFor(day, slot, near2, no) {
    var best = null, lo = 1e9, l = (GREEN[mMealIs(slot)] || GREEN.d).map(function (k) { return 'f:' + k; });
    Object.keys(LIVE.BY_ID).forEach(function (id) { var r = LIVE.BY_ID[id]; if (r && r.food && r.veg && l.indexOf(id) < 0 && mIsFav(r)) l.push(id); });
    l.forEach(function (id, i) {
      var r = LIVE.BY_ID[id], c;
      if (!usable(r) || mOnDay(day, id) || (no && no[id])) return;
      c = i * 0.1 - (mIsFav(r) ? 3 : 0) - (inHouse(id.slice(2)) ? 2 : 0) + (near2 && near2[id] ? 4 : 0);
      if (c < lo) { lo = c; best = r; }
    });
    return best ? { id: best.id, x: mOneOf(best) } : null;
  }

  /* -------------------------------------------------- what would suit it
     The foods people eat at each meal, by what they are there for. By numbers
     alone the nearest protein at seven in the morning was salmon. */
  var EATS = {
    b: { p: 'egg vanilla_yogurt greek_yogurt cottage_cheese turkey_sausage canadian_bacon egg_white ham whey milk', c: 'oats banana wheat_bread apple orange english_muffin bread fruit_generic blueberries strawberries', f: 'peanut_butter almond_butter avocado walnuts almonds cheddar' },
    s: { p: 'vanilla_yogurt greek_yogurt cottage_cheese whey ham cheddar egg milk', c: 'banana apple fruit_generic popcorn orange grapes pretzels crackers applesauce', f: 'peanut_butter almonds peanuts walnuts cashews cheddar' },
    m: { p: 'chicken_breast chicken_canned tuna cooked_beef salmon ham egg cottage_cheese', c: 'rice_cooked potato wheat_bread sweet_potato tortilla black_beans quinoa_cooked pinto_beans corn apple orange', f: 'cheddar avocado parmesan almonds olive_oil' }
  };
  Object.keys(EATS).forEach(function (m) { Object.keys(EATS[m]).forEach(function (q) { EATS[m][q] = EATS[m][q].split(' ').map(function (k) { return 'f:' + k; }); }); });

  /* A meal, as somebody building a plate would go about it. `gap` is what is
     still to go on it in each macro, `day` the day's own room in calories,
     and `skip` says no to a food (it is on the meal, or on the list below).
     Gives back what it still needs, in order, and the foods for it. */
  function mCoach(k, slot, its, gap, day, skip) {
    var kind = mMealIs(slot), E = EATS[kind === 'b' ? 'b' : takesVeg(slot) ? 'm' : 's'], veg = takesVeg(slot) && !its.some(mHasVeg), side = mWoSide(k, slot.k);
    var need = [], list = [], took = {}, last = LIVE.MP_LASTX || {}, room = Math.min(gap.kcal, day) + 40;
    function best(q) {
      var b = null;
      E[q].forEach(function (id, i) {
        var r = LIVE.BY_ID[id], m, one, x, c;
        if (!usable(r) || took[id] || skip(id)) return;
        m = r.macro; one = mOneOf(r);
        if (!(m[q] > 0) || !(m.kcal > 0)) return;
        // the amount that fills it, between half and one and a half of an ordinary portion, and no more calories than there is room for
        x = mTidyX(r, Math.min(Math.max(0.5 * one, Math.min(1.5 * one, gap[q] / m[q])), room / m.kcal));
        /* and what you had last time, when that does as well: a cup of oats
           is a cup of oats to whoever has one every morning, not three
           quarters of one because the sum came out so. */
        if (last[id] > 0 && last[id] * m.kcal <= room && last[id] * m[q] >= 0.6 * gap[q] && last[id] * m[q] <= 1.35 * gap[q]) x = last[id];
        if (x < 0.45 * one || x * m.kcal > room + 15) return;
        c = Math.abs(m[q] * x - gap[q]) / gap[q] + Math.max(0, m.f * x - gap.f) / 12 + Math.max(0, m.c * x - gap.c) / 40 + i * 0.05 - (mIsFav(r) ? 0.6 : 0) - (last[id] ? 0.4 : 0) - (inHouse(id.slice(2)) ? 0.25 : 0);
        if (!b || c < b.c) b = { id: id, x: x, c: c };
      });
      if (b) { took[b.id] = 1; list.push({ id: b.id, x: b.x }); }
    }
    function green() {
      var v = mVegFor({}, slot, null, null), no = {};
      while (v && (skip(v.id) || took[v.id])) { no[v.id] = 1; v = mVegFor({}, slot, null, no); }
      if (v) { took[v.id] = 1; list.push(v); }
    }
    /* Full: a vegetable is still worth saying, at some 40 calories, unless
       the meal is over already, when its heading says that instead. */
    if (gap.kcal < 80) {
      if (veg && its.length && day > 30 && gap.kcal >= -50) green();
      return { full: true, list: list, say: list.length ? 'A vegetable would finish it.' : '' };
    }
    var p = gap.p >= 12, c = gap.c >= 15;
    if (p) { need.push('protein'); best('p'); }
    if (veg) { need.push('a vegetable'); green(); }
    if (c) { need.push('carbs'); best('c'); }
    if (!p && !c && gap.f >= 5) { need.push('a little fat'); best('f'); }
    if (c && list.length < 3) best('c');
    if (p && list.length < 3) best('p');
    return { full: false, list: list, say: !need.length ? '' : (side === 'before' ? 'Before lifting: ' : side === 'after' ? 'After lifting: ' : its.length ? 'Still needs ' : 'Aim for ') + and(need) + '.' };
  }

  return { mWoRows: rows, mWoMove: mWoMove, mWoOn: mWoOn, mWoPlan: mWoPlan, mWoSide: mWoSide, mWoSay: mWoSay, mWoHTML: mWoHTML, mWoRow: mWoRow,
    mWoTime: mWoTime, mWoOff: mWoOff, mWoAt: function (k) { var w = theOne(k); return w ? w.t : null; },
    mHasVeg: mHasVeg, mVegFor: mVegFor, mCoach: mCoach };
};
