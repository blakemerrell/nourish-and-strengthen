/* The day as a line: the Eat screen drawn as one timeline instead of a card
 * for each meal. Blake, 2026-12: "What if I remove the meal cards
 * completely", then, of the mockup, "timeline feels right". Mockup he tried
 * and approved: https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
 *
 * One rail, one stop for each meal that has food, in the order of the clock.
 * The rail is solid up to Now and dotted after it. Food still to be eaten is
 * faded, and one tap on it says it was eaten; a meal already eaten folds to
 * one line, and a tap unfolds it. A main meal that went by with nothing on
 * it says so and offers what to do about it.
 *
 * It is chosen on this phone (Settings, Eat screen; `sh.eatLine`), it starts
 * off, and with it off nothing here runs: src/myday.js draws the cards as it
 * always has. The two share the day, the open line's dial and every verb, so
 * going back and forth loses nothing.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.dayline(app) once, as it starts, and keeps what it gives back
 * under the same names. The recipes by id (BY_ID) are replaced as they
 * change, so the part reaches them through LIVE (tests/scope.test.js holds
 * the lists to each other). Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).dayline = function (app) {
  'use strict';

  // what it reads of the app's, and (LIVE) what the app replaces as it goes: BY_ID
  var MDAYS = app.MDAYS;
  var S = app.S;
  var dayKey = app.dayKey;
  var keepingFocus = app.keepingFocus;
  var keyDate = app.keyDate;
  var mAddsEaten = app.mAddsEaten;
  var mCloseDay = app.mCloseDay;
  var mDay = app.mDay;
  var mDayOrder = app.mDayOrder;
  var mDoneAt = app.mDoneAt;
  var mEditDay = app.mEditDay;
  var mFeHTML = app.mFeHTML;
  var mFeMarks = app.mFeMarks;
  var mFeShut = app.mFeShut;
  var mMealIs = app.mMealIs;
  var mTlRedraw = app.mTlRedraw;
  var mNowMins = app.mNowMins;
  var mPlanDay = app.mPlanDay;
  var mDaySlots = app.mDaySlots;
  var mReadSlots = app.mReadSlots;
  var mSetSkip = app.mSetSkip;
  var mNowSlot = app.mNowSlot;
  var mSkipped = app.mSkipped;
  var mSlotName = app.mSlotName;
  var mToast = app.mToast;
  var mViewKey = app.mViewKey;
  var mWeekPlace = app.mWeekPlace;
  var mWeekSlots = app.mWeekSlots;
  var mWeekHas = app.mWeekHas;
  var mWriteSlots = app.mWriteSlots;
  var renderMacros = app.renderMacros;
  var renderModal = app.renderModal;
  var todayKey = app.todayKey;
  var mDayTargets = app.mDayTargets;
  var mWoAt = app.mWoAt;
  var mWoHTML = app.mWoHTML;
  var mWoOff = app.mWoOff;
  var mWoRows = app.mWoRows;
  var mWoSay = app.mWoSay;
  var mWoTime = app.mWoTime;
  var LIVE = app.LIVE;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  /* ------------------------------------------------------------ the switch
     A reading of the screen, not of the day: it stays on this phone (sh.,
     like the week strip's fold) and never goes to the account, so one person
     can try it while the other's phone stays as it was. */
  var KEY = 'sh.eatLine', held = null;
  function mTlOn() {
    if (held !== null) return held;
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function mTlSet(on) {
    try { localStorage.setItem(KEY, on ? '1' : '0'); held = null; } catch (e) { held = !!on; /* storage refused: it holds until the page is closed */ }
    S.tlOpen = ''; S.mAmt = ''; S.mType = null; S.mCardHold = '';
  }

  /* --------------------------------------------------------- a meal's time
     The meal holds the time, not the food. Blake, on catching up at night:
     "maintain groups and when I tap the . They stay on their meal time." So
     lunch ticked at nine is still at half past twelve, and only a meal eaten
     BEFORE its usual time moves, to the moment it was eaten.
   *
     Where it is kept: on the meal's own plates, as `at`, minutes after
     midnight, the same on each. Not a number on the day beside the meals:
     half the app walks a day with `(day[sk] || []).forEach`, and a stray
     number there throws three files away (the note on MSKIP, dayflags.js).
     On the plates it travels with the day to the other devices with nothing
     new to sync, a copy of the app from before this ignores it, and a meal
     emptied goes back to its usual time by itself.
   *
     A meal's usual time is `at` on the meal in the plan, set with "Every
     day" in the toast; without one it is a guess from which meal it is, by
     its kind or its name (mMealIs, src/mealtime.js), and a snack sits evenly
     between the meals either side of it. */
  var SIT = { b: 7 * 60 + 30, l: 12 * 60 + 30, d: 18 * 60 + 30 };
  function mins(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && v < 1440 ? Math.round(v) : null; }

  function mTlUsual(list) {
    list = mDayOrder(list);
    var t = list.map(function (s) {
      var own = mins(s.at);
      return own !== null ? own : SIT[mMealIs(s)] !== undefined ? SIT[mMealIs(s)] : null;
    });
    var out = {}, i = 0;
    while (i < t.length) {
      if (t[i] !== null) { i++; continue; }
      var from = i, a = i ? t[i - 1] : null;
      while (i < t.length && t[i] === null) i++;
      var n = i - from, b = i < t.length ? t[i] : null, j;
      for (j = 0; j < n; j++) {
        var v = a !== null && b !== null && b > a ? a + (b - a) * (j + 1) / (n + 1)   // between two meals, evenly
          : a !== null ? a + 120 * (j + 1)                                            // after the last one
            : b !== null ? b - 75 * (n - j)                                           // before the first
              : n < 2 ? 480 : 450 + (n > 3 ? 780 : 660) * j / (n - 1);                // Meal 1, Meal 2: spread over the day, half past seven to half past six, or half past eight with four or more
        t[from + j] = Math.max(0, Math.min(1380, Math.round(v / 5) * 5));
      }
    }
    list.forEach(function (s, x) { out[s.k] = t[x]; });
    return out;
  }
  function ownAt(its) {
    for (var i = 0; i < (its || []).length; i++) { var v = its[i] ? mins(its[i].at) : null; if (v !== null) return v; }
    return null;
  }
  function someEaten(its) { return (its || []).some(function (it) { return it && it.eaten; }); }
  function mTlAt(k, sk, day, us) {
    var its = day[sk] || [], own = ownAt(its), t = own !== null ? own : us[sk] !== undefined ? us[sk] : 720;
    // eaten food is never drawn in the future
    if (k === todayKey() && t > mNowMins() && someEaten(its)) return mNowMins();
    return t;
  }

  // where each meal of the day sits, for what goes between them (src/coach.js)
  function mTlTimes(k) {
    var day = mDay(k), list = mDaySlots(k).list, us = mTlUsual(list), out = {};
    list.forEach(function (s) { out[s.k] = mTlAt(k, s.k, day, us); });
    return out;
  }

  /* After every change to a day (app.js, mEditDay): food eaten before its
     meal's time brings the meal to now, and a food added to a meal takes the
     meal's time, so whichever plate goes next the time stays. Only with the
     line on: off, nobody asked for a time and none is written. */
  function mTlSettle(day, k) {
    if (!mTlOn()) return;
    var us = mTlUsual(mDaySlots(k).list), today = k === todayKey(), now = mNowMins();
    Object.keys(day).forEach(function (sk) {
      var its = day[sk];
      if (!Array.isArray(its) || !its.length) return;
      var at = ownAt(its), t = at !== null ? at : us[sk] !== undefined ? us[sk] : 720;
      if (today && t > now && someEaten(its)) at = now;
      if (at !== null) its.forEach(function (it) { if (it) it.at = at; });
    });
  }

  function clock(t) {
    var h = Math.floor(t / 60), m = t % 60;
    return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' <small>' + (h < 12 ? 'am' : 'pm') + '</small>';
  }
  function said(t) { return clock(t).replace(/<\/?small>/g, ''); }
  function hhmm(t) { var h = Math.floor(t / 60), m = t % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }

  /* ------------------------------------------------------ a meal you repeat
     The same foods at the same meal on at least two of the last four weeks'
     days, the commonest set first and the latest among equals, at the
     portions of the last time. The chips (myday.js, mUsualOf) count one food
     at a time, and six foods from three different lunches are not a lunch.
     The same rule on drafts as there: what Fill put on a meal and nobody ate
     is the app's guess, not a habit. */
  function mUsualMeal(k, sk) {
    var from = keyDate(k);
    from.setDate(from.getDate() - 28);
    var fromK = dayKey(from), sets = {};
    Object.keys(MDAYS).forEach(function (dk) {
      if (dk >= k || dk < fromK) return;
      var its = ((MDAYS[dk] || {})[sk] || []).filter(function (it) {
        return it && LIVE.BY_ID[it.id] && !LIVE.BY_ID[it.id].archived && (it.eaten || !it.by);
      });
      if (!its.length) return;
      var sig = its.map(function (it) { return String(it.id); }).sort().join('|');
      var u = sets[sig] || (sets[sig] = { n: 0, last: '', its: [] });
      u.n++;
      if (dk > u.last) { u.last = dk; u.its = its; }
    });
    var best = null;
    Object.keys(sets).forEach(function (sig) {
      var u = sets[sig];
      if (u.n >= 2 && (!best || u.n > best.n || (u.n === best.n && u.last > best.last))) best = u;
    });
    return best ? best.its : null;
  }

  function sumOf(its) {
    var o = { kcal: 0, p: 0, f: 0, c: 0 };
    its.forEach(function (it) {
      var r = LIVE.BY_ID[it.id], m = r && r.macro;
      if (!m) return;
      ['kcal', 'p', 'f', 'c'].forEach(function (q) { o[q] += (m[q] || 0) * it.x; });
    });
    return o;
  }
  function namesOf(its) {
    return its.filter(function (it) { return LIVE.BY_ID[it.id]; }).map(function (it) { return esc(LIVE.BY_ID[it.id].name); }).join(', ');
  }

  /* ------------------------------------------------------------- the line */
  var I_DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></g></svg>';
  var I_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function live(its) { return (its || []).filter(function (it) { return it && LIVE.BY_ID[it.id]; }); }
  // whether anything on the day is planned and not eaten yet
  function toCome(day) { return Object.keys(day).some(function (s) { return Array.isArray(day[s]) && live(day[s]).some(function (it) { return !it.eaten; }); }); }
  function dayUsed(day) { return Object.keys(day || {}).some(function (sk) { return live(day[sk]).length; }); }
  function goals(k) { var g = mDayTargets(k); return !!(g.p || g.f || g.c); }
  /* Somebody the line knows well enough to call a meal missed. Not a person
     on their first day who has set no goals: they log the lunch in front of
     them, and being told about a breakfast from before they had the app is
     not a welcome. From their second day on, or once there are goals, a
     meal that went by is a gap worth catching up. */
  function known(k, day) {
    return (dayUsed(day) && goals(k)) || Object.keys(MDAYS).some(function (dk) { return dk !== k && dayUsed(MDAYS[dk]); });
  }

  /* A main meal that has gone by with nothing on it. Its turn is over once
     the next meal has opened, or two hours after its time. Never a snack: no
     snack is not a hole in the day. And never for somebody who has yet to
     log anything, who has not missed breakfast, only installed an app. */
  function isHole(k, s, C, us) {
    if (k > todayKey() || mDoneAt(k) > 0 || !/^[bld]$/.test(mMealIs(s))) return false;
    if (live(C.day[s.k]).length || mSkipped(k, s.k)) return false;
    return C.used && goneBy(k, s.k, us, C.slots.list, C.nowSk);
  }
  function goneBy(k, sk, us, list, nowSk) {
    if (k !== todayKey()) return k < todayKey();
    var ks = mDayOrder(list).map(function (x) { return x.k; });
    return ks.indexOf(sk) < ks.indexOf(nowSk) || us[sk] + 120 <= mNowMins();
  }
  /* The same, for the picker (src/daypick.js): a meal that has gone by is
     logged, not coached, and a main one with nothing on it wears a mark on
     its tab. It has not gone by there until the next one opens: somebody
     picking dinner at nine is having dinner at nine, and two hours past its
     time it was already telling them it came out 900 under. */
  function mTlGone(k, sk) {
    if (k !== todayKey()) return k < todayKey();
    var ks = mDayOrder(mDaySlots(k).list).map(function (s) { return s.k; });
    return ks.indexOf(sk) < ks.indexOf(mNowSlot(k));
  }
  function mTlMissed(k, sk) {
    var slots = mDaySlots(k), day = mDay(k), s = slots.list.filter(function (x) { return x.k === sk; })[0];
    return !!s && isHole(k, s, { day: day, slots: slots, nowSk: mNowSlot(k), used: known(k, day) }, mTlUsual(slots.list));
  }

  /* `C` is what src/myday.js hands over for the day it is drawing: k, day,
     slots, nowSk (the meal whose time it is), and the pieces the cards use
     too, so the line and the cards can never disagree about them: model (a
     meal's sums), amt (a portion in the kitchen's words and in grams), chips
     ("You usually have") and act (what the day still wants done, as the
     cards' Fill button has it: noPlan, room, done). */
  function mTlHTML(C) {
    var k = C.k, day = C.day, today = k === todayKey(), ahead = k > todayKey(), now = today ? mNowMins() : ahead ? -1 : 1440;
    var us = mTlUsual(C.slots.list), order = {};
    C.used = known(k, day);
    C.slots.list.forEach(function (s, i) { order[s.k] = i; });

    var stops = C.slots.list.map(function (s) { return { sk: s.k, n: s.n, s: s, onPlan: true }; });
    // food a meal no longer on the plan left on this day: off the plan is not off the record
    Object.keys(day).forEach(function (sk) {
      if (order[sk] === undefined) { order[sk] = 99; stops.push({ sk: sk, n: C.slots.names[sk] || 'Meal', onPlan: false }); }
    });
    /* What the week has for a meal that is still empty, from today on: a
       day gone by is what happened on it. */
    var week = k >= todayKey() && !(C.act || {}).done ? mWeekSlots(k) : {};
    stops = stops.map(function (g) {
      var its = live(day[g.sk]), ate = its.filter(function (it) { return it.eaten; }).length;
      g.t = mTlAt(k, g.sk, day, us);
      g.kind = its.length ? 'food' : g.onPlan && week[g.sk] ? 'week' : g.onPlan && mSkipped(k, g.sk) ? 'skip' : g.onPlan && isHole(k, g.s, C, us) ? 'hole' : '';
      g.all = its.length > 0 && ate === its.length;
      g.part = ate > 0 && !g.all;
      g.its = its;
      g.due = g.kind === 'food' && !g.all && !ahead && g.t <= now;
      return g;
    }).filter(function (g) { return g.kind; }).sort(function (a, b) { return a.t - b.t || order[a.sk] - order[b.sk]; });

    /* What you usually have now, waiting under Now while the meal is empty:
       the whole meal in one tap when there is one you repeat, and the single
       foods as chips when there is not. */
    var usual = '';
    if (today && C.nowSk && !live(day[C.nowSk]).length && !mSkipped(k, C.nowSk) && !stops.some(function (g) { return g.sk === C.nowSk; })) {
      var um = mUsualMeal(k, C.nowSk), un = mSlotName(C.nowSk);
      usual = um ? '<div class="tl-us"><button type="button" data-tlus="' + esc(C.nowSk) + '" aria-label="Log your usual ' + esc(un) + ': ' + namesOf(um) + ', ' + fmt(sumOf(um).kcal) + ' calories">' +
          '<span><b>Usual ' + esc(un.toLowerCase()) + '</b><small class="num">' + namesOf(um) + ' \u00b7 ' + fmt(sumOf(um).kcal) + ' kcal</small></span>' +
          '<i aria-hidden="true">+</i></button></div>' : C.chips(C.nowSk, un, false);
      if (usual && !um) usual = '<div class="tl-us tl-chips">' + usual + '</div>';
    }
    var nowH = today ? '<div class="tl-now"><span class="tl-t num">' + clock(now) + '</span><i class="tl-dot"></i><span class="tl-nowl">Now</span></div>' + usual : '';

    /* What the bar under the cards had buttons for, each on the line where it
       applies: planning what is left (after Now, or on a day to come), and
       closing the day at its foot. */
    var act = C.act || {}, any = stops.some(function (g) { return g.kind === 'food'; });
    var toPlan = !act.noPlan && act.room && !act.done && k >= todayKey() && C.slots.list.some(function (s) {
      return !live(day[s.k]).length && !mSkipped(k, s.k) && !goneBy(k, s.k, us, C.slots.list, C.nowSk);
    }) ? 'fill' : '';
    var some = any || Object.keys(week).length > 0;
    var planH = !toPlan ? '' : doHTML(toPlan, ahead ? (k === nextKey(todayKey()) ? 'Plan tomorrow' : 'Plan this day') : some ? 'Plan the rest' : 'Plan today', some ? '' : ' tl-big');
    if (ahead) { planH = any ? '' : planH; if (stops.length && !any) { nowH += planH; planH = ''; } }             // a day to come that has food on it is planned: its meals say how to change it
    else if (stops.length) nowH += planH;

    /* The day's workout, or workouts, each a stop of its own (src/coach.js).
       Put among the meals only now: nothing above is a question about it. */
    var lifts = mWoRows(k).map(function (w) { return { kind: 'wo', sk: 'wo', t: w.t, w: w }; });
    order.wo = -1;                                     // at a meal's own time, before it: the meal is the one after
    var lift = function (g, pad) { return mWoHTML(k, g.w, { clock: clock, hhmm: hhmm, after: g.t > now, pad: pad }); };

    if (!stops.length) {                               // a blank day says what it is first, and offers to plan it after
      // with no goals there is nothing to plan toward, and the way to set some is at the top (src/dayfoot.js)
      var blank = ahead ? ['Nothing planned yet', act.noPlan ? 'Add what you already know.' : 'Let the app plan it, or add what you already know.']
        : !C.used ? ['Log your first food', 'Tap + and type what you ate.' + (act.noPlan ? ' Goals can wait.' : '')]
          : today ? ['Your day starts here', usual ? '' : 'Log something and it lands on the line.'] : ['Nothing on this day', 'Add what you remember.'];
      var some0 = function (late) { return lifts.filter(function (g) { return g.t > now === late; }).map(function (g) { return lift(g, ''); }).join(''); };
      return '<div class="tl tl-none">' + some0(false) + nowH + '<div class="tl-start"><p class="tl-blank-t serif">' + blank[0] + '</p>' + (blank[1] ? '<p class="tl-blank-s">' + blank[1] + '</p>' : '') + '</div>' + planH + some0(true) + '</div>';
    }

    var big = 1, due = 0, next = null, hint = !ahead;
    stops.forEach(function (g) {
      if (g.kind !== 'food') return;
      g.M = C.model(g.sk, g.n, g.onPlan);
      big = Math.max(big, g.M.sub.kcal);
      if (g.due) due++;
      if (!g.all && !next) next = g;
    });
    try { if (localStorage.getItem('sh.eatHint') === '1') hint = false; } catch (e) { /* no storage: the hint stays */ }

    stops = stops.concat(lifts).sort(function (a, b) { return a.t - b.t || order[a.sk] - order[b.sk]; });

    var h = '', drawnNow = !today, prev = null;
    // the space above a stop says how long since the last one, up to a point
    function gapTo(t) { var g = prev === null ? 0 : Math.max(0, Math.min(22, (t - prev) / 60 * 5)); prev = t; return Math.round(g); }
    stops.forEach(function (g) {
      if (!drawnNow && g.t > now) { h += nowH; drawnNow = true; prev = now; }
      var gap = gapTo(g.t), pad = function () { var p = ' style="padding-top:' + gap + 'px"'; gap = 0; return p; };
      var after = g.t > now, nm = esc(g.n), sk = esc(g.sk);
      if (g.kind === 'wo') { h += lift(g, pad()); return; }
      if (g.kind === 'skip') {
        h += '<section class="tl-g tl-hole tl-skip' + (after ? ' tl-after' : '') + '"' + pad() + '><div class="tl-gh"><span class="tl-t num">' + clock(g.t) + '</span><i class="tl-dot"></i>' +
          '<span class="tl-hn"><b class="serif">' + nm + '</b><span class="tl-sum">Skipped</span></span>' +
          '<button type="button" class="tl-put" data-mskip="' + sk + '" aria-label="Put ' + nm + ' back">Put back</button></div></section>';
        return;
      }
      if (g.kind === 'hole') {
        var hu = mUsualMeal(k, g.sk);
        h += '<section class="tl-g tl-hole"' + pad() + '><div class="tl-gh"><span class="tl-t num">' + clock(g.t) + '</span><i class="tl-dot"></i>' +
          '<span class="tl-hn"><b class="serif">' + nm + '</b><span class="tl-sum">Nothing logged</span></span></div>' +
          '<div class="tl-ho"><button type="button" data-mopen="' + sk + '" data-madd="1" aria-label="Add food to ' + nm + '">Add</button>' +
            (hu ? '<button type="button" data-tlus="' + sk + '" aria-label="Log your usual ' + nm + ': ' + namesOf(hu) + '">Usual \u00b7 <span class="num">' + fmt(sumOf(hu).kcal) + ' kcal</span></button>' : '') +
            '<button type="button" class="tl-quiet" data-mskipgo="' + sk + '" aria-label="Skipped ' + nm + '">Skipped</button></div></section>';
        return;
      }
      if (g.kind === 'week') {
        /* On your week and not on your day: faded, as planned food is, and
           one tap is "I ate it". On a day to come the tap puts it there, to
           be changed; so do its dots today. Its amount is said, as one tap
           logs it: a jar of oats fitted to the 15 g of carbs left read "87
           kcal" and nothing about being a quarter of one (Blake's, 2027-01). */
        var wi = week[g.sk], wk = sumOf(wi), part = function (it) { var a = C.amt(LIVE.BY_ID[it.id], it.x); return [esc(LIVE.BY_ID[it.id].name), esc(a.k || a.g)]; },
          what = wi.map(function (it) { return part(it).join(', '); }).join('; '), inW = '<i class="tl-dot"></i><span class="tl-hn"><span class="tl-hr"><b class="serif">' + nm + '</b><span class="tl-k num">' + fmt(wk.kcal) + '<small> kcal</small></span></span>' +
          '<span class="tl-sum">' + wi.map(function (it) { var q = part(it); return q[0] + ' <small class="num">' + q[1] + '</small>'; }).join(', ') + '</span><span class="tl-wk">On your week</span></span>';
        h += '<section class="tl-g tl-plan tl-fromwk' + (after ? ' tl-after' : '') + '"' + pad() + '><div class="tl-gh"><span class="tl-t num">' + clock(g.t) + '</span>' +
          '<button type="button" class="tl-gb" ' + (ahead ? 'data-tlwkopen' : 'data-tlwk') + '="' + sk + '" aria-label="' + nm + ', from your week: ' + what + ', ' + fmt(wk.kcal) + ' calories. Tap ' + (ahead ? 'to put it on this day' : 'when you\u2019ve eaten it') + '">' + inW + '</button>' +
          (ahead ? '' : '<button type="button" class="tl-more" data-tlwkopen="' + sk + '" aria-label="Change ' + nm + '">' + I_DOTS + '</button>') + '</div></section>';
        return;
      }
      h += foodStop(g, C, { after: after, ahead: ahead, big: big, next: g === next, due: due, hint: hint, pad: pad, nm: nm, sk: sk });
      if (!g.all && hint) hint = false;
    });
    if (!drawnNow) h += nowH;
    /* The day is closed at its foot once everything on it is eaten: in the
       evening, or when there is no room left to eat into. A main meal with
       nothing on it is asked about first, up on the line. */
    var foods = stops.filter(function (g) { return g.kind === 'food'; }), hole = stops.some(function (g) { return g.kind === 'hole'; });
    if (act.done) h += '<div class="tl-do tl-end"><b class="serif">Day complete</b><button type="button" class="tl-dob" data-tldo="open">Reopen</button></div>';
    else if (!act.noPlan && !ahead && foods.length && foods.every(function (g) { return g.all; }) && (!hole || !act.room) && (!today || now >= 1140 || !act.room)) {
      h += doHTML('done', 'Complete the day', ' tl-big tl-end');
    }
    return '<div class="tl">' + h + '</div>';
  }
  function doHTML(act, text, cls) { return '<div class="tl-do' + cls + '"><button type="button" class="tl-dob" data-tldo="' + act + '">' + text + '</button></div>'; }
  function nextKey(k) { var d = keyDate(k); d.setDate(d.getDate() + 1); return dayKey(d); }

  /* One meal with food on it. Only the next one still to eat lists its foods
     by itself; the rest fold to a line until they are opened, so a day of
     six meals still fits a phone. */
  function foodStop(g, C, o) {
    var k = C.k, M = g.M, sub = M.sub, id = k + '|' + g.sk, h = '';
    var line = typeof S.mAmt === 'string' && S.mAmt.indexOf(id + ':') === 0;
    var open = S.tlOpen === id || line || (o.next && !o.ahead) || g.part || S.mUsualOpen === id;
    if (o.next && o.due > 1 && !o.after) {
      h += '<div class="tl-do tl-past"' + o.pad() + '><button type="button" class="tl-dob" data-tldo="mark">I ate ' + (o.due === 2 ? 'both meals' : 'all ' + o.due + ' meals') + '</button></div>';
    }
    if (o.hint && !g.all) {
      h += '<p class="tl-hint' + (o.after ? '' : ' tl-hint-past') + '"' + o.pad() + '>' + (o.after ? 'Tap faded food when you\u2019ve eaten it.' : 'Ate it? Tap it. It stays at its meal\u2019s time.') + '</p>';
    }
    /* A thin line for its protein, fat and carbohydrate, as long as the meal
       is big: the four pills, read at a glance. Their figures are said to a
       screen reader and shown in the meal's sheet. */
    var kp = sub.p * 4, kf = sub.f * 9, kc = sub.c * 4, kt = Math.max(1, kp + kf + kc);
    var bar = '<span class="tl-bar" style="width:' + Math.max(12, sub.kcal / o.big * 100).toFixed(1) + '%" role="img" aria-label="' +
      Math.round(sub.p) + ' g protein, ' + Math.round(sub.f) + ' g fat, ' + Math.round(sub.c) + ' g carbs">' +
      [['p', kp], ['f', kf], ['c', kc]].map(function (b) { return '<i class="' + b[0] + '" style="flex:' + (b[1] / kt).toFixed(3) + '"></i>'; }).join('') + '</span>';
    var sum = open ? '' : '<span class="tl-sum">' + (g.all
      ? g.its.map(function (it) { var a = C.amt(LIVE.BY_ID[it.id], it.x); return esc(LIVE.BY_ID[it.id].name) + ' <small class="num">' + esc(a.k || a.g) + '</small>'; }).join(', ')
      : namesOf(g.its)) + '</span>';
    var inner = '<i class="tl-dot"></i><span class="tl-hn"><span class="tl-hr"><b class="serif">' + o.nm + '</b><span class="tl-k num">' + fmt(sub.kcal) + '<small> kcal</small></span></span>' + bar + sum + '</span>';
    var shutable = g.all || o.ahead;
    var pop = S.tlPop === id;
    if (pop) S.tlPop = '';
    h += '<section class="tl-g' + (g.all ? '' : g.part ? ' tl-part' : ' tl-plan') + (o.after ? ' tl-after' : '') + (pop ? ' tl-pop' : '') + '" data-tlmeal="' + o.sk + '"' + o.pad() + '>' +
      '<div class="tl-gh"><label class="tl-t num"><span>' + clock(g.t) + '</span><input type="time" data-tltime="' + o.sk + '" value="' + hhmm(g.t) + '" aria-label="' + o.nm + ' time"></label>' +
      (shutable
        ? '<button type="button" class="tl-gb" data-tlunf="' + o.sk + '" aria-expanded="' + open + '">' + inner + '</button>'
        : '<button type="button" class="tl-gb" data-tlate="' + o.sk + '" aria-label="' + o.nm + ', ' + fmt(sub.kcal) + ' calories, ' + (g.part ? 'partly eaten. Tap when you\u2019ve eaten the rest' : 'planned. Tap when you\u2019ve eaten all of it') + '">' + inner + '</button>' +
          (o.next || g.part ? '' : '<button type="button" class="tl-more" data-tlunf="' + o.sk + '" aria-expanded="' + open + '" aria-label="Change ' + o.nm + '">' + I_DOTS + '</button>')) + '</div>';
    if (!open) return h + '</section>';

    (C.day[g.sk] || []).forEach(function (it, i) {
      var r = it && LIVE.BY_ID[it.id];
      if (!r) return;
      var tag = o.sk + ':' + i, amt = esc(k) + '|' + tag, up = S.mAmt === id + ':' + i, name = esc(r.name), a = C.amt(r, it.x);
      var body = '<span class="tl-fn">' + name + mFeMarks(g.sk, it) + '</span>' +
        '<span class="tl-fa num">' + esc(a.k || a.g) + (a.k ? '<small>' + esc(a.g) + '</small>' : '') + '</span>';
      var plain = it.eaten || o.ahead;
      h += '<div class="tl-f' + (it.eaten ? '' : ' tl-fp') + (up ? ' open' : '') + '"><div class="tl-fr">' + (plain
        ? '<button type="button" class="tl-fb" data-mamt="' + amt + '" aria-expanded="' + up + '">' + body + '</button>'
        : '<button type="button" class="tl-fb" data-tleat="' + tag + '" aria-label="' + name + ', ' + esc(a.k || a.g) + ', planned. Tap when eaten">' + body + '</button>' +
          // open, its own menu's dots are under it, so these become the way to shut it
          '<button type="button" class="tl-more" data-mamt="' + amt + '" aria-expanded="' + up + '" aria-label="' + (up ? 'Close ' : 'Change ') + name + '">' + (up ? I_UP : I_DOTS) + '</button>') + '</div>' +
        (up ? mFeHTML(k, g.sk, i, 'day') : '') + '</div>';
    });
    /* The two doors: to food search, and to the meal's own sheet, where
       Balance, Autofill, Repeat, Skip, Move and the rest have always been. */
    h += '<div class="tl-foot">' + (g.onPlan ? '<button type="button" class="tl-add" data-mopen="' + o.sk + '" data-madd="1"><i aria-hidden="true">+</i>Add to ' + o.nm + '</button>' : '') +
      '<button type="button" class="tl-add tl-quiet" data-mopen="' + o.sk + '" aria-label="' + o.nm + ' options: balance, repeat, skip">Options</button></div>' +
      (S.mUsualOpen === id ? '<div class="tl-chips">' + C.chips(g.sk, g.n, true) + '</div>' : '');
    return h + '</section>';
  }

  /* --------------------------------------------------------------- the taps
     mDayClick (app.js) asks here first, and carries on when the answer is no:
     every verb the line shares with the cards is still answered there. */
  function snap(k, sks) {
    var day = mDay(k), u = { k: k, was: {}, skip: {} };
    sks.forEach(function (sk) { u.was[sk] = JSON.stringify(day[sk] || []); u.skip[sk] = mSkipped(k, sk); });
    // and which of the week's dishes you had taken off (mWeekOff, src/weekmeals.js)
    mWeekHas(k).forEach(function (w) { u.skip['w:' + w.id] = mSkipped(k, 'w:' + w.id); });
    return u;
  }
  // and put back: the foods and the skips as they stood
  function mTlBack(u) {
    mEditDay(u.k, function (day) { Object.keys(u.was).forEach(function (sk) { day[sk] = JSON.parse(u.was[sk]); }); });
    Object.keys(u.skip).forEach(function (sk) { if (mSkipped(u.k, sk) !== u.skip[sk]) mSetSkip(u.k, sk, u.skip[sk]); });
  }
  function toastUndo(text, u, more) { S.tlUndo = u; mToast(text, 1, 'data-tlundo', more); }
  function hinted() { try { localStorage.setItem('sh.eatHint', '1'); } catch (e) { /* no storage: it shows again */ } }
  function eatAll(k, sks) {
    mEditDay(k, function (day) { sks.forEach(function (sk) { (day[sk] || []).forEach(function (it) { it.eaten = 1; }); }); });
    hinted();
    S.mAmt = ''; S.mType = null; S.tlOpen = '';
  }
  // one food eaten, or not after all: a tap on it here, and "I ate it" in its editor (src/foodedit.js)
  function mTlEat(k, sk, i, on) {
    mEditDay(k, function (day) {
      var its = day[sk] || [];
      if (its[i]) its[i].eaten = on ? 1 : 0;
      /* Nothing on it eaten any more, so the time it was eaten goes too
         and the meal is back at its own. A time still ahead was set by
         hand, for a meal still to come, and stays. */
      if (!on && !someEaten(its) && k === todayKey() && ownAt(its) !== null && ownAt(its) <= mNowMins()) its.forEach(function (p) { delete p.at; });
    });
    if (on) hinted();
  }
  function whenOf(k, sk) { return said(mTlAt(k, sk, mDay(k), mTlUsual(mDaySlots(k).list))); }

  function mTlClick(e) {
    if (!mTlOn()) return false;
    var b = e.target.closest('[data-tlunf], [data-tleat], [data-tlate], [data-tldo], [data-tlus], [data-tlwk], [data-tlwkopen], [data-tlwo]');
    if (!b) return false;
    var d = b.dataset, k = mViewKey(), day = mDay(k), u, sk;
    if (d.tlwo !== undefined) {
      if (d.tlwo === 'open') {
        S.tlOpen = S.tlOpen === k + '|wo' ? '' : k + '|wo';
        S.mAmt = ''; S.mType = null;
        keepingFocus(renderMacros);
        return true;
      }
      /* A lifting day has more carbs than a rest day (src/training.js), so
         taking the workout off is not only a matter of where they go. What it
         did is said, and the rest of the week is given them, as it is for any
         session that was planned and not done. */
      var c0 = mDayTargets(k).c, c1;
      u = mWoOff(k, d.tlwo === 'off');
      S.tlOpen = '';
      c1 = mDayTargets(k).c;
      renderMacros();
      if (d.tlwo === 'off') toastUndo('<b>No workout ' + (k === todayKey() ? 'today' : 'that day') + '.</b> ' + (!goals(k) ? '' : (c1 < c0 ? 'Carbs go from ' + fmt(c0) + ' to ' + fmt(c1) + ' g, as on a rest day.' : 'Carbs are back to an even split.') + (toCome(day) ? ' Plan again to fit your meals to it.' : '')), u);
      return true;
    }
    if (d.tlunf !== undefined) {
      var id = k + '|' + d.tlunf, was = b.getAttribute('aria-expanded') === 'true';
      S.mType = null;
      mFeShut();
      S.tlOpen = was ? '' : id;
      if (S.mUsualOpen === id) S.mUsualOpen = '';
      // a meal of one food opens straight to that food
      S.mAmt = !was && live(day[d.tlunf]).length === 1 && (day[d.tlunf] || []).length === 1 ? id + ':0' : '';
      keepingFocus(renderMacros);
      return true;
    }
    if (d.tleat !== undefined) {
      var cut = d.tleat.lastIndexOf(':'), i = Number(d.tleat.slice(cut + 1)), it, on;
      sk = d.tleat.slice(0, cut);
      it = (day[sk] || [])[i];
      if (!it) return true;
      u = snap(k, [sk]); on = !it.eaten;
      mTlEat(k, sk, i, on);
      S.mAmt = ''; S.mType = null;
      S.tlOpen = k + '|' + sk;
      S.tlPop = on ? k + '|' + sk : '';
      renderMacros();
      toastUndo('<b>' + esc((LIVE.BY_ID[it.id] || {}).name || 'Food') + '</b> ' + (on ? 'eaten, ' + whenOf(k, sk) + '.' : 'back to planned.'), u);
      return true;
    }
    if (d.tlwk !== undefined || d.tlwkopen !== undefined) {
      var ate = d.tlwk !== undefined;
      sk = ate ? d.tlwk : d.tlwkopen; u = snap(k, [sk]);
      if (!mWeekPlace(k, sk, ate)) { renderMacros(); return true; }       // the other phone took it off as you tapped
      S.mType = null;
      S.tlOpen = ate ? '' : k + '|' + sk;
      S.mAmt = !ate && live(mDay(k)[sk]).length === 1 ? k + '|' + sk + ':0' : '';
      if (ate) { S.tlPop = k + '|' + sk; hinted(); }
      renderMacros();
      toastUndo('<b>' + esc(mSlotName(sk)) + '</b> ' + (ate ? 'eaten, ' + whenOf(k, sk) + '.' : 'put on the day.'), u);
      return true;
    }
    if (d.tlate !== undefined) {
      sk = d.tlate; u = snap(k, [sk]);
      eatAll(k, [sk]);
      S.tlPop = k + '|' + sk;
      renderMacros();
      toastUndo('<b>' + esc(mSlotName(sk)) + '</b> eaten, ' + whenOf(k, sk) + '.', u);
      return true;
    }
    if (d.tldo === 'fill') { mPlanDay(); return true; }                 // worked out in front of you first (src/planday.js)
    if (d.tldo === 'done' || d.tldo === 'open') { mCloseDay(); return true; }
    if (d.tldo === 'mark') {
      var us = mTlUsual(mDaySlots(k).list), now = k === todayKey() ? mNowMins() : 1440;
      var sks = Object.keys(day).filter(function (x) { return live(day[x]).some(function (p) { return !p.eaten; }) && mTlAt(k, x, day, us) <= now; });
      u = snap(k, sks);
      eatAll(k, sks);
      renderMacros();
      toastUndo('<b>' + sks.length + ' meals</b> eaten, each at its own time.', u);
      return true;
    }
    if (d.tlus !== undefined) {
      sk = d.tlus;
      var um = mUsualMeal(k, sk);
      if (!um) return true;
      u = snap(k, [sk]);
      mEditDay(k, function (d2) {
        d2[sk] = (d2[sk] || []).concat(um.map(function (p) {
          var o = { id: p.id, x: p.x || 1, eaten: mAddsEaten(k, sk) };
          if (p.nh) o.nh = 1;
          return o;
        }));
      });
      S.mAmt = ''; S.tlOpen = ''; S.tlPop = k + '|' + sk;
      renderMacros();
      toastUndo('<b>Usual ' + esc(mSlotName(sk).toLowerCase()) + '</b> logged, ' + whenOf(k, sk) + '.', u);
      return true;
    }
    return false;
  }

  /* Undo puts back only the meals that were touched: the day may have moved
     since, on this phone or from another, and a whole day put back would take
     that with it. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-tlundo]') && S.tlUndo) {
      var u = S.tlUndo, el = $('mToast');
      S.tlUndo = null;
      mTlBack(u);
      if (el) el.hidden = true;
      S.mAmt = ''; S.mType = null;
      if (S.view === 'macros') renderMacros();
      if (S.macroPick) renderModal();
      return;
    }
    var ev = t.closest('[data-tlday]');
    if (ev) {
      /* "Every day": the time just given is this meal's usual one. */
      var p = ev.dataset.tlday.split('|'), at = mins(Number(p[1])), slots = mReadSlots(), hit = null;
      slots.list.forEach(function (s) { if (s.k === p[0]) hit = s; });
      if (hit && at !== null) { hit.at = at; mWriteSlots(slots); }
      if (S.view === 'macros') renderMacros();
      if (hit) mToast('<b>' + esc(hit.n) + '</b> is at ' + said(at) + ' every day.');
      return;
    }
    var box = t.closest('[data-tltime]');
    // a phone opens its own clock for a tap on the box; a desktop browser only for its small icon
    if (box && box.showPicker) { try { box.showPicker(); } catch (err) { /* the box itself is the way in */ } }
  });

  /* ------------------------------------------------------- moving a meal
     The time is a real time box laid over the words. The meal moves once you
     are done with the box, not on every turn of it: an iPhone says "changed"
     each time the wheel stops, and redrawing then takes the box away and
     shuts the wheel between the hour and the minutes. So there the box has to
     be left; elsewhere a moment's quiet will do. */
  var wheel = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  var thumb = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var moving = null, moveT = null;
  function moveNow() {
    clearTimeout(moveT);
    var m = moving;
    moving = null;
    if (!m) return;
    if (m.sk === 'wo') {
      // not before something changed: a wheel opened and shut again is no news
      if (m.t !== mWoAt(m.k)) {
        var uw = mWoTime(m.k, m.t), say = mWoSay(m.k);
        /* What is planned already keeps its amounts: a time moved is not a
           reason to change a dinner you chose. So it says when it will. */
        if (/^More/.test(say) && toCome(mDay(m.k))) say += ' when you plan again';
        renderMacros();
        if (S.pd) renderModal();
        else toastUndo('<b>Workout at ' + said(m.t) + '.</b>' + (say ? ' ' + esc(say) + '.' : ''), uw);
      } else renderMacros();
      return;
    }
    var its = mDay(m.k)[m.sk] || [], us = mTlUsual(mDaySlots(m.k).list);
    if (!its.length || m.t === mTlAt(m.k, m.sk, mDay(m.k), us)) { renderMacros(); return; }
    if (m.k === todayKey() && m.t > mNowMins() && someEaten(its)) {
      renderMacros();
      mToast('<b>That\u2019s later than now.</b> You\u2019ve already eaten from ' + esc(mSlotName(m.sk)) + '.');
      return;
    }
    var u = snap(m.k, [m.sk]), planned = mReadSlots().list.some(function (s) { return s.k === m.sk; });
    mEditDay(m.k, function (day) { (day[m.sk] || []).forEach(function (it) { it.at = m.t; }); });
    renderMacros();
    toastUndo('<b>' + esc(mSlotName(m.sk)) + '</b> moved to ' + said(m.t) + '.', u,
      planned && us[m.sk] !== m.t ? '<button type="button" data-tlday="' + esc(m.sk + '|' + m.t) + '">Every day</button>' : '');
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset || el.dataset.tltime === undefined) return;
    var p = String(el.value).split(':'), t = p.length < 2 ? null : mins(Number(p[0]) * 60 + Number(p[1]));
    if (t === null) return;
    moving = { k: mViewKey(), sk: el.dataset.tltime, t: t };
    var words = el.parentNode.querySelector('span');
    if (words) words.innerHTML = clock(t);
    clearTimeout(moveT);
    // typed at a keyboard, the hour is "changed" before the minutes are begun
    if (!wheel) moveT = setTimeout(moveNow, thumb ? 400 : 1600);
  });
  document.addEventListener('focusout', function (e) {
    if (!e.target || !e.target.dataset || e.target.dataset.tltime === undefined) return;
    // moved: put it there. Not moved: whatever the line held back while the box was up is drawn now
    setTimeout(function () { if (moving) moveNow(); else tick(); }, 0);
  });
  // put in a pocket with the wheel still up: what it says is what was meant
  document.addEventListener('visibilitychange', function () { if (document.hidden) moveNow(); else tick(); });
  /* A redraw (another phone's change, say) waits while the box is in hand,
     this one or a food's weight (src/foodedit.js). */
  function mTlBusy() {
    var a = document.activeElement;
    return !!moving || !!(a && a.dataset && (a.dataset.fegin !== undefined || (wheel && a.dataset.tltime !== undefined)));
  }

  /* Now moves. Once a minute the line is worked out again and put on the page
     only if it reads differently, and never under a finger, a box being typed
     in or an open sheet. */
  var down = false;
  document.addEventListener('pointerdown', function () { down = true; }, true);
  document.addEventListener('pointerup', function () { down = false; }, true);
  document.addEventListener('pointercancel', function () { down = false; }, true);
  function tick() {
    if (!mTlOn() || S.view !== 'macros' || document.hidden || down || mViewKey() !== todayKey()) return;
    var a = document.activeElement, root = $('modalRoot');
    if ((a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (root && root.firstChild)) return;
    keepingFocus(mTlRedraw);
  }
  setInterval(tick, 20000);

  /* ----------------------------------------------------- the slim readout
     Scrolled, the big card gives way to one line with the same four numbers,
     so the meals keep the screen. A tap goes back up to the card. */
  var slimRaf = 0;
  function mTlSlim() {
    slimRaf = 0;
    var el = $('macroSlim'), st = document.querySelector('.mday-stick'), top = document.querySelector('.topbar');
    if (!el || !st) return;
    var bar = top ? Math.max(0, top.getBoundingClientRect().bottom) : 0;
    var on = mTlOn() && S.view === 'macros' && !!el.innerHTML && st.getBoundingClientRect().bottom < bar + 24;
    if (on) el.style.top = bar + 'px';
    el.classList.toggle('on', on);
    el.tabIndex = on ? 0 : -1;
  }
  window.addEventListener('scroll', function () { if (!slimRaf && mTlOn()) slimRaf = requestAnimationFrame(mTlSlim); }, { passive: true });
  window.addEventListener('resize', function () { if (!slimRaf && mTlOn()) slimRaf = requestAnimationFrame(mTlSlim); });
  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('#macroSlim')) return;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } catch (err) { window.scrollTo(0, 0); }
  });

  return { mTlOn: mTlOn, mTlSet: mTlSet, mTlSettle: mTlSettle, mTlHTML: mTlHTML, mTlClick: mTlClick, mTlBusy: mTlBusy, mTlSlim: mTlSlim,
    mTlGone: mTlGone, mTlMissed: mTlMissed, mTlEat: mTlEat, mTlSnap: snap, mTlBack: mTlBack, mTlSaid: toastUndo, mTlUsualMeal: mUsualMeal, mTlWhen: whenOf, mTlTimes: mTlTimes, mTlClock: said, mTlHhmm: hhmm };
};
