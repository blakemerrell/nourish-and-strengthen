/* The week, by meal: Cook's Week page (seven days of one meal at a time, and
 * under them the short list that meal is planned from), what each person is
 * having that the household is not, and the one answer to "what does the week
 * say for this day?" that Eat asks.
 *
 * Blake asked for a way to "pick recipes I love and will eat often and assign
 * them to meals I choose". The lists are src/loved.js; this is the assigning.
 * It was a grid of seven dinners, each with a button that opened a sheet of
 * six hundred recipes. Now the dinners you chose sit under the week: a day is
 * waiting, a tap on a dish puts it there and the next empty day is waiting.
 * Plan does the rest from the same few.
 *
 * Who it is for follows who eats it, as the lists do. Dinner is the
 * household's, in the week's plan where it has always been. Breakfast, lunch
 * and snacks are yours, and so is a dinner you are having instead of the
 * shared one ("sometimes we still might choose our own meal"): those are the
 * week's `own` (src/sync.js). Only you see yours. One list buys for
 * everybody, which is why they are in the week at all (ownBuys).
 *
 * In Eat nothing is written until you say so. A meal with nothing on it shows
 * what the week has for it, faded, and a tap is "I ate it" (mWeekSlots here,
 * src/dayline.js draws it). It is worked out from the week each time the day
 * is drawn, not copied onto the day, so when the other phone swaps Tuesday's
 * dinner Tuesday follows, and two phones can never put it there twice.
 *
 * A part of app.js in a file of its own. app.js calls HiveParts.weekmeals(app)
 * once, as it starts. It reads from `app` what it is handed (the list is held
 * by tests/scope.test.js) and reaches BY_ID through LIVE. Loaded before
 * app.js.
 */
(window.HiveParts = window.HiveParts || {}).weekmeals = function (app) {
  'use strict';

  var S = app.S;
  var LIVE = app.LIVE;
  var LOVED = app.LOVED;
  var CAL_DAYS = app.CAL_DAYS;
  var addOpen = app.addOpen;
  var calDate = app.calDate;
  var calIsToday = app.calIsToday;
  var calPastDay = app.calPastDay;
  var close = app.close;
  var dayKey = app.dayKey;
  var fmtNum = app.fmtNum;
  var goView = app.goView;
  var keepingFocus = app.keepingFocus;
  var keyDate = app.keyDate;
  var mDay = app.mDay;
  var mEditDay = app.mEditDay;
  var mLatestKey = app.mLatestKey;
  var mMealFitX = app.mMealFitX;
  var mMealIs = app.mMealIs;
  var mOpenPicker = app.mOpenPicker;
  var mDaySlots = app.mDaySlots;
  var mSetSkip = app.mSetSkip;
  var mSkipped = app.mSkipped;
  var mSlotsForRecipe = app.mSlotsForRecipe;
  var mToast = app.mToast;
  var openRecipe = app.openRecipe;
  var planTwin = app.planTwin;
  var pwAnswers = app.pwAnswers;
  var pwIsDinner = app.pwIsDinner;
  var pwX = app.pwX;
  var renderPlan = app.renderPlan;
  var todayKey = app.todayKey;

  var DK = CAL_DAYS.map(function (d) { return d[0]; });       // sun … sat

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function wkId() { return window.Store.activeWeek().id; }
  function tab() { return LOVED.meal(S.wkMeal).k === 'o' ? 'd' : S.wkMeal; }
  function one(k) { return k === 's' ? 'snack' : LOVED.meal(k).n.toLowerCase(); }
  function dayName(key) { return CAL_DAYS[DK.indexOf(key)][1]; }
  function sameId(a, b) { return String(a) === String(b); }

  /* ---------------------------------------------------- whose meal it is
     A planned recipe is dinner when it is a dinner, or when it was put there
     as one: pancakes on Thursday night are Thursday's dinner, and Thursday
     is not still waiting for one. */
  function planIsDinner(e) {
    var r = LIVE.BY_ID[e.id];
    return !!r && (e.m === 'd' || pwIsDinner(r));
  }
  /* The tab a shared entry is on. Breakfasts put on the week before this
     page knew whose they were are the household's still, and stay where they
     can be seen. Rolls and a salad sit with the dinner. */
  function mealOf(e) {
    var h = e.m === 'd' ? 'd' : LOVED.home(LIVE.BY_ID[e.id]);
    return h === 'b' || h === 'l' || h === 's' ? h : 'd';
  }
  function sharedOn(wk, key, k) {
    return window.Store.dayOf(wk, key).filter(function (e) { return LIVE.BY_ID[e.id] && mealOf(e) === k; });
  }
  function ownOn(wk, key, k) {
    return window.Store.own(wk, key, k).filter(function (e) { return LIVE.BY_ID[e.id]; });
  }
  // everything on one day of one tab: the household's, then your own
  function rowsOn(wk, key, k) {
    var sh = sharedOn(wk, key, k);
    return k === 'd' ? sh : sh.concat(ownOn(wk, key, k).filter(function (e) {
      return !sh.some(function (s) { return sameId(s.id, e.id); });
    }).map(function (e) { return { id: e.id, x: e.x, own: k }; }));
  }
  // whether that day still wants one: a side on its own is not a dinner
  function taken(wk, key, k) {
    var l = rowsOn(wk, key, k);
    return k === 'd' ? l.some(planIsDinner) : l.length > 0;
  }
  /* Which meal a recipe goes on when it is put on the week from somewhere
     that has not asked: a recipe's own page, the quick add. Dinner first,
     being the one that is shared, then what you love it for, then what it is
     written for. */
  function mealFor(r) {
    var on = LOVED.mealsOf(r), h = LOVED.home(r);
    return on.indexOf('d') >= 0 ? 'd' : on.charAt(0) || (h === 'b' || h === 'l' || h === 's' ? h : 'd');
  }
  /* What has to be said about it, going on a dinner. Nothing of a recipe
     that is one anyway, and nothing of rolls, which are not. */
  function asDinner(r) {
    return !pwIsDinner(r) && (LOVED.home(r) || LOVED.mealsOf(r).indexOf('d') >= 0) ? 'd' : undefined;
  }
  function putOn(r, key, x, servings) {
    var k = mealFor(r), wk = wkId();
    yes(key, r.id);
    if (k === 'd') { window.Store.addToDay(r.id, key, x || pwX(r, pwAnswers().ppl), false, asDinner(r)); return; }
    window.Store.setOwn(wk, key, k, ownOn(wk, key, k).concat({ id: r.id, x: servings || 1 }));
  }
  function isOn(r, key) {
    return rowsOn(wkId(), key, mealFor(r)).some(function (e) { return sameId(e.id, r.id); }) ||
      window.Store.day(key).some(function (e) { return sameId(e.id, r.id); });
  }
  function takeOff(r, key) {
    var wk = wkId(), k = mealFor(r);
    if (window.Store.day(key).some(function (e) { return sameId(e.id, r.id); })) { window.Store.removeFromDay(r.id, key); return; }
    setWithout(wk, key, k, r.id);
  }
  function setWithout(wk, key, k, id) {
    window.Store.setOwn(wk, key, k, ownOn(wk, key, k).filter(function (e) { return !sameId(e.id, id); }));
  }

  /* What everybody's own meals ask the shop for: [{r, x}], x in batches.
     Seven bowls from a recipe that makes four is two of it, counted over the
     week and not by the bowl, and never less than half a batch, which is the
     least anybody cooks. */
  function ownBuys(wk) {
    var at = {}, out = [];
    window.Store.ownAll(wk).forEach(function (e) {
      var r = LIVE.BY_ID[e.id];
      if (!r) return;
      if (!at[e.id]) { at[e.id] = { r: r, n: 0 }; out.push(at[e.id]); }
      at[e.id].n += e.x;
    });
    return out.map(function (o) { return { r: o.r, x: Math.max(0.5, Math.ceil(o.n / (Number(o.r.servN) || 1) * 2 - 1e-6) / 2) }; });
  }

  /* ------------------------------------------------------------ the page */
  function hand() { var h = S.wkHand; return h && h.wk === wkId() && LIVE.BY_ID[h.id] ? h : null; }
  // the day a tapped dish goes on: the one you chose, or the next with nothing
  function aimOf(k) {
    var wk = wkId(), a = S.wkAim;
    if (hand()) return '';
    if (a && a.wk === wk && a.k === k && !calPastDay(a.day)) return a.day;
    return DK.filter(function (d) { return !calPastDay(d) && !taken(wk, d, k); })[0] || '';
  }
  var DOTS = '<svg class="wk-dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';

  function tabsHTML() { return LOVED.tabsHTML(tab(), 'data-wkmeal', false); }

  function entryHTML(e, key, k, H, wk) {
    var r = LIVE.BY_ID[e.id], gone = calPastDay(key), near = gone || calIsToday(key);
    var din = k === 'd' ? planIsDinner(e) : true, twin = e.own || e.lo ? null : planTwin(e.id, key), rt = k === 'd' && near ? LOVED.rated(e.id) : 0;
    var nw = S.pwNew && S.pwNew[key + '|' + e.id];
    var meta = e.lo ? '' : [e.own && e.x !== 1 ? fmtNum(e.x) + ' servings' : '', !e.own && e.x !== 1 ? 'cooked \u00d7' + fmtNum(e.x) : '',
      twin ? 'leftovers ' + dayName(twin.d) : '', rt === 2 ? '\u2605 loved' : rt === 1 ? 'good' : rt === -1 ? 'not again' : ''].filter(Boolean).join(' \u00b7 ');
    var need = gone || e.lo ? '' : LOVED.needHTML(r, true);
    var me = k === 'd' && din ? meSay(wk, key, e) : '';
    return '<div class="day-item ' + LOVED.tintOf(r) + (e.lo ? ' lo' : '') + (din ? '' : ' mini') + (nw ? ' new' : '') + '">' +
      '<button type="button" class="day-item-name" ' + (H && !gone ? 'data-wkput="' + key + '"' : 'data-dayopen="' + esc(String(e.id)) + '" data-day="' + key + '"' + (e.own ? ' data-own="' + k + '"' : '')) +
        ' aria-label="' + esc(r.name) + ', ' + dayName(key) + (H && !gone ? '. Put ' + esc(LIVE.BY_ID[H.id].name) + ' here' : '') + '"><span class="wk-n"><b>' + esc(r.name) + '</b>' +
        (e.lo ? ' <span class="day-tag">leftovers</span>' : '') + (nw ? ' <span class="day-new">New</span>' : '') + '</span>' +
        (meta || need ? '<small>' + esc(meta) + (meta && need ? ' \u00b7 ' : '') + need + '</small>' : '') +
        (me ? '<small class="wk-me">You: ' + me + '</small>' : '') + DOTS + '</button></div>';
  }
  /* What is different about your own plate that night: another dinner, or
     what you have added to this one in Eat. */
  function meSay(wk, key, e) {
    var mine = ownOn(wk, key, 'd'), dt = calDate(key);
    if (mine.length) return mine.map(function (o) { return esc(LIVE.BY_ID[o.id].name); }).join(', ') + ' instead';
    if (!dt) return '';
    var day = mDay(dayKey(dt)), say = '';
    Object.keys(day).forEach(function (sk) {
      var its = (day[sk] || []).filter(function (it) { return it && LIVE.BY_ID[it.id]; });
      if (say || !its.some(function (it) { return sameId(it.id, e.id); })) return;
      var plan = window.Store.dayOf(wk, key);
      var more = its.filter(function (it) { return !plan.some(function (p) { return sameId(p.id, it.id); }); });
      if (more.length) say = '+ ' + esc(LIVE.BY_ID[more[0].id].name) + (more.length > 1 ? ' and ' + (more.length - 1) + ' more' : '');
    });
    return say;
  }

  function gridHTML() {
    var k = tab(), wk = wkId(), H = hand(), aim = aimOf(k);
    return CAL_DAYS.map(function (d) {
      var key = d[0], dt = calDate(key), gone = calPastDay(key), now = calIsToday(key), rows = rowsOn(wk, key, k), full = taken(wk, key, k);
      var at = key === aim;
      var line = full && !at ? '' : gone ? (rows.length ? '' : '<div class="day-empty">Nothing planned</div>') :
        '<button type="button" class="wk-e" ' + (H ? 'data-wkput' : 'data-wkaim') + '="' + key + '"' + (H ? '' : ' aria-pressed="' + at + '"') + ' aria-label="' + d[1] + ', ' +
          (H ? 'put it here' : at ? 'waiting: tap a dish below' : 'nothing yet') + '">' + (H ? 'Put it here' : at ? 'Tap a dish below' : 'Nothing yet') + '</button>';
      return '<div class="day cal-day' + (now ? ' today' : '') + (gone ? ' past' : '') + (at ? ' aim' : '') + '">' +
        '<div class="cal-date" aria-label="' + d[1] + (dt ? ' ' + dt.getDate() : '') + '"><small>' + d[2].toUpperCase() + '</small><b>' + (dt ? dt.getDate() : '') + '</b></div>' +
        '<div class="day-body">' + rows.map(function (e) { return entryHTML(e, key, k, H, wk); }).join('') + line + '</div></div>';
    }).join('');
  }

  /* The tray at the foot: the short list this meal is planned from, each dish
     a card to tap onto the waiting day, and one button that does the lot. */
  function trayHTML() {
    var k = tab(), m = LOVED.meal(k), wk = wkId(), H = hand();
    if (DK.every(calPastDay)) return '';
    if (H) {
      return '<div class="wk-th"><b>Tap a day for ' + esc(LIVE.BY_ID[H.id].name) + '</b><button type="button" class="wk-tb wk-quiet" data-wkact="drop">Cancel</button></div>';
    }
    var list = LOVED.inOrder(LOVED.listOf(k)), aim = aimOf(k), ahead = DK.filter(function (d) { return !calPastDay(d); });
    var open = ahead.filter(function (d) { return !taken(wk, d, k); }).length, any = DK.some(function (d) { return taken(wk, d, k); });
    var word = !open ? 'Replan' : any ? 'Plan the rest' : 'Plan';
    return '<div class="wk-th"><b>Your ' + m.many + '</b>' + (list.length
        ? '<button type="button" class="wk-tb" data-wkact="plan">' + word + '</button>'
        : '<button type="button" class="wk-tb" data-wkact="deck">Pick some</button>') + '</div>' +
      '<div class="wk-ts">' + list.map(function (x) {
        var r = x.r, on = DK.filter(function (d) { return rowsOn(wk, d, k).some(function (e) { return sameId(e.id, r.id); }); });
        var say = on.length ? 'On ' + on.map(function (d) { return CAL_DAYS[DK.indexOf(d)][2]; }).join(', ') : r.macro ? Math.round(r.macro.p) + ' g protein' : r.time || '';
        return '<button type="button" class="wk-c ' + LOVED.tintOf(r) + (on.length ? ' on' : '') + '" data-wkadd="' + esc(String(r.id)) + '"><span>' + esc(r.name) + '</span><small>' + esc(say) + '</small></button>';
      }).join('') + (aim ? '<button type="button" class="wk-c wk-any" data-addday="' + aim + '"><span>' + (list.length ? 'Something else' : 'Any recipe') + '</span><small>Search them all</small></button>' : '') + '</div>';
  }

  /* -------------------------------------------------- as it was, and back */
  var back = null;
  function snap(wk, k, keys) {
    return { wk: wk, k: k, was: keys.map(function (d) { return { d: d, sh: window.Store.dayOf(wk, d), own: window.Store.own(wk, d, k) }; }) };
  }
  function restore(b) {
    var St = window.Store;
    St.batch(function () {
      b.was.forEach(function (w) {
        if (b.k === 'd') {
          St.dayOf(b.wk, w.d).forEach(function (e) { if (!w.sh.some(function (o) { return sameId(o.id, e.id); })) St.removeFromWeekDay(b.wk, w.d, e.id); });
          w.sh.forEach(function (e) { St.addToWeekDay(b.wk, w.d, e.id, e.x, e.lo, e.m || ''); });
        }
        St.setOwn(b.wk, w.d, b.k, w.own);
      });
    });
  }
  function say(text, was) { back = was; mToast(text, was ? '1' : '', 'data-wkundo'); }
  function redraw() { if (S.view === 'plan') renderPlan(); }

  /* ------------------------------------------------------------ putting */
  function put(r) {
    var k = tab(), wk = wkId(), d = aimOf(k);
    if (!d) { mToast('Every day has a ' + one(k) + '. Tap a day to change it.'); return; }
    var was = snap(wk, k, [d]);
    S.wkAim = null;
    yes(d, r.id);
    if (k === 'd') window.Store.addToDay(r.id, d, pwX(r, pwAnswers().ppl), false, asDinner(r));
    else window.Store.setOwn(wk, d, k, ownOn(wk, d, k).concat({ id: r.id, x: 1 }));
    redraw();
    say('<b>' + esc(r.name) + '</b> on ' + dayName(d) + '.', was);
  }
  /* A dish picked up off its day and put down on another. What was there
     comes back the other way, so moving Tuesday's to Thursday never leaves
     somebody to work out what Thursday had been. */
  function drop(to) {
    var H = hand(), St = window.Store;
    S.wkHand = null;
    if (!H || to === H.day) { redraw(); return; }
    var k = H.k, wk = H.wk, was = snap(wk, k, [H.day, to]), r = LIVE.BY_ID[H.id];
    yes(to, H.id);
    St.batch(function () {
      if (k === 'd') {
        var e = St.dayOf(wk, H.day).filter(function (x) { return sameId(x.id, H.id); })[0];
        var there = St.dayOf(wk, to).filter(function (x) { return planIsDinner(x) && !x.lo && !planTwin(x.id, to) && !sameId(x.id, H.id); })[0];
        if (!e) return;
        St.removeFromDay(e.id, H.day);
        if (there) { St.removeFromDay(there.id, to); St.addToDay(there.id, H.day, there.x, false, there.m || ''); }
        St.addToDay(e.id, to, e.x, false, e.m || '');
      } else {
        var mine = ownOn(wk, H.day, k), o = mine.filter(function (x) { return sameId(x.id, H.id); })[0], other = ownOn(wk, to, k);
        if (!o) return;
        var left = mine.filter(function (x) { return x !== o; });
        St.setOwn(wk, H.day, k, left.length ? left : other);
        St.setOwn(wk, to, k, left.length ? other.concat(o) : [o]);
      }
    });
    redraw();
    say('<b>' + esc(r.name) + '</b> on ' + dayName(to) + '.', was);
  }

  /* ----------------------------------------------------------- planning
     The days with nothing on them, from the few you chose: no dinner twice
     inside three days, last week and next week included, not the same meat
     two nights running, and what the kitchen has goes first. Your own meals
     only take turns; nobody minds the same breakfast again on Thursday. With
     every day full it plans them again, leaving alone what has been cooked,
     a dinner made double, its leftovers, and anything that is not a dinner.
     Plan my week (the budget, the nights, the time there is) is still there
     for a week that needs thinking about. */
  function plan() {
    var k = tab(), wk = wkId(), St = window.Store, list = LOVED.inOrder(LOVED.listOf(k)), start = St.weekStart(wk);
    if (!list.length) return;
    var ahead = DK.filter(function (d) { return !calPastDay(d); }), open = ahead.filter(function (d) { return !taken(wk, d, k); }), again = !open.length;
    if (again) {
      open = ahead.filter(function (d) {
        if (k !== 'd') return !sharedOn(wk, d, k).length;
        return !(calIsToday(d) && St.cooked(d)) && rowsOn(wk, d, 'd').filter(planIsDinner).every(function (e) { return !e.lo && !planTwin(e.id, d); });
      });
    }
    if (!open.length) return;
    var was = snap(wk, k, open), seq = {}, had = {};
    for (var i = -3; i <= 9; i++) {
      var at = new Date(start), key, w;
      at.setDate(at.getDate() + i);
      key = DK[at.getDay()]; w = St.weekIdOf(at);
      seq[i] = (k === 'd' ? sharedOn(w, key, k).filter(planIsDinner) : rowsOn(w, key, k)).map(function (e) { return e.id; });
    }
    open.forEach(function (d) { var j = DK.indexOf(d); had[j] = seq[j]; seq[j] = []; });
    var tint = function (j) { return (seq[j] || []).map(function (id) { return LIVE.BY_ID[id] ? LOVED.tintOf(LIVE.BY_ID[id]) : ''; }); };
    St.batch(function () {
      open.forEach(function (d) {
        var j = DK.indexOf(d), best = null, bv = -1e9;
        list.forEach(function (x) {
          var near = 9, used = 0, v;
          Object.keys(seq).forEach(function (q) {
            if (!seq[q].some(function (id) { return sameId(id, x.r.id); })) return;
            used++;
            near = Math.min(near, Math.abs(q - j));
          });
          v = near * 3 - x.n + Math.random() * 0.9;
          if (k === 'd') v -= used * 6 + (near < 3 ? 20 : 0) + (tint(j - 1).concat(tint(j + 1)).indexOf(LOVED.tintOf(x.r)) >= 0 ? 4 : 0);
          else v -= used * 3 + (near < 2 ? 6 : 0);
          if (again && (had[j] || []).some(function (id) { return sameId(id, x.r.id); })) v -= 8;
          if (v > bv) { bv = v; best = x.r; }
        });
        seq[j] = [best.id];
        if (k === 'd') {
          if (again) rowsOn(wk, d, 'd').filter(planIsDinner).forEach(function (e) { if (!sameId(e.id, best.id)) St.removeFromDay(e.id, d); });
          St.addToDay(best.id, d, pwX(best, pwAnswers().ppl), false, asDinner(best));
        } else St.setOwn(wk, d, k, [{ id: best.id, x: 1 }]);
      });
    });
    S.wkAim = null;
    redraw();
    say((again ? 'Replanned ' : 'Planned ') + open.length + ' ' + (open.length === 1 ? one(k) : LOVED.meal(k).many) + ' from your ' + list.length + '.', was);
  }

  /* --------------------------------------------------- a day's own sheet
     Yours to change, so it says nothing about anybody else. The household's
     dinner keeps its own sheet (daySheetHTML, app.js), and asks here for the
     rows that are only about you (meRows). */
  function row(act, t, sub, cls) {
    return '<button type="button" class="dsh-row' + (cls ? ' ' + cls : '') + '" data-dsact="' + act + '"><span><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
  }
  function ownSheetHTML(D) {
    var r = LIVE.BY_ID[D.id], wk = wkId(), dt = calDate(D.day), gone = calPastDay(D.day);
    var e = ownOn(wk, D.day, D.own).filter(function (x) { return sameId(x.id, D.id); })[0];
    if (!r || !e) return '';
    var empty = DK.some(function (d) { return !calPastDay(d) && !taken(wk, d, D.own); });
    return '<div class="scrim lv-foot no-print" data-close="1"><div class="sheet dsh-sheet" role="dialog" aria-modal="true" aria-label="' + esc(dayName(D.day)) + '\u2019s ' + one(D.own) + '">' +
      '<div class="sheet-top"><div class="sheet-eyebrow">' + esc(dayName(D.day)) + (dt ? ' \u00b7 ' + dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') + ' \u00b7 your ' + one(D.own) + '</div>' +
        '<button type="button" class="sheet-x" data-close="1" aria-label="Close">&times;</button></div>' +
      '<div class="dsh-body"><h2 class="dsh-h">' + esc(r.name) + '</h2><p class="dsh-m">' + LOVED.facts(r) + '</p><div class="dsh-rows">' + row('open', 'Open the recipe') +
      (gone ? '' : '<div class="dsh-row td-steprow"><span><b>Servings</b><small>The list follows</small></span><span class="td-step"><button type="button" data-wkstep="-1" aria-label="Less">\u2212</button><b>' + fmtNum(e.x) + '</b><button type="button" data-wkstep="1" aria-label="More">+</button></span></div>' +
        row('swap', 'Swap it') + (empty ? row('every', 'Have it on the empty days too', 'For the rest of this week') : '') + row('move', 'Move it to another day') +
        row('add', 'Add another to ' + esc(dayName(D.day))) + row('remove', 'Take it off ' + esc(dayName(D.day)), '', 'dsh-danger')) +
      '</div></div></div></div>';
  }
  function meRows(e, key, twin) {
    var dt = calDate(key), dk = dt ? dayKey(dt) : '', mine = ownOn(wkId(), key, 'd');
    return row('me', 'Just me: have something else', 'Dinner stays the same for everyone else') +
      (mine.length ? row('meoff', 'Just me: back to the shared dinner') : dk >= todayKey() && dk <= mLatestKey() ? row('meadd', 'Just me: add something to it', 'Opens your day in Eat. Not on the shopping list') : '') +
      (e.lo || twin || (calIsToday(key) && window.Store.cooked(key)) ? '' : row('move', 'Move it to another day'));
  }
  // what those rows do; true when it was one of them
  function act(a, D) {
    var wk = wkId(), k = D.own || 'd', was = snap(wk, k, DK), St = window.Store, r = LIVE.BY_ID[D.id];
    if (a === 'move') { S.wkHand = { wk: wk, k: k, id: D.id, day: D.day }; close(); redraw(); return true; }
    if (a === 'me') { S.daySheet = null; addOpen(D.day, true, { k: 'd', mode: 'me', old: D.id }); return true; }
    if (a === 'meoff') { close(); St.setOwn(wk, D.day, 'd', []); redraw(); say('Back to the shared dinner.', was); return true; }
    if (a === 'meadd') { close(); addToMine(D.day); return true; }
    if (!D.own) return false;
    if (a === 'open') { openRecipe(D.id); return true; }
    if (a === 'add' || a === 'swap') { S.daySheet = null; addOpen(D.day, true, { k: k, mode: a, old: D.id }); return true; }
    close();
    if (a === 'every') {
      St.batch(function () { DK.forEach(function (d) { if (!calPastDay(d) && !taken(wk, d, k)) St.setOwn(wk, d, k, [{ id: D.id, x: 1 }]); }); });
      say('<b>' + esc(r.name) + '</b> on the days that had nothing.', was);
    }
    if (a === 'remove') { setWithout(wk, D.day, k, D.id); say('Taken off ' + dayName(D.day) + '.', was); }
    redraw();
    return true;
  }
  function step(D, by) {
    var wk = wkId(), list = ownOn(wk, D.day, D.own);
    window.Store.setOwn(wk, D.day, D.own, list.map(function (e) {
      if (!sameId(e.id, D.id)) return e;
      return { id: e.id, x: by > 0 ? (e.x < 1 ? 1 : Math.min(20, e.x + 1)) : e.x <= 1 ? 0.5 : e.x - 1 };   // a half, then whole ones
    }));
  }
  /* More rice, a yogurt: food on your plate beside the shared dinner. That is
     Eat's to keep, so the dinner goes on that day there, still to be eaten,
     and the food picker opens on it. */
  function addToMine(key) {
    var dt = calDate(key), dk = dayKey(dt), sk = '', ws;
    S.macroDate = dk === todayKey() ? null : dk;
    goView('macros');
    mDaySlots(dk).list.forEach(function (s) { if (!sk && mMealIs(s) === 'd') sk = s.k; });
    ws = mWeekSlots(dk);
    Object.keys(ws).forEach(function (q) { if (ws[q].some(function (w) { return w.m === 'd' || planIsDinner(w); })) { sk = q; mWeekPlace(dk, q, 0); } });
    if (sk) mOpenPicker(sk, 'home');
  }

  /* The sheet of every recipe (addHTML, app.js), answered for a meal that is
     yours, or a dinner that is only yours. */
  function picked(r, A) {
    var wk = wkId(), St = window.Store, k = A.k, was = snap(wk, k, [A.day]), cur = ownOn(wk, A.day, k), nu = { id: r.id, x: 1 }, sh;
    yes(A.day, r.id);
    if (A.mode === 'me') {
      St.setOwn(wk, A.day, 'd', [nu]);
      sh = sharedOn(wk, A.day, 'd').filter(planIsDinner)[0];
      say('Changed for you only.' + (sh ? ' Everyone else has ' + esc(LIVE.BY_ID[sh.id].name) + '.' : ''), was);
      return;
    }
    cur = A.mode === 'swap' ? cur.map(function (e) { return sameId(e.id, A.old) ? nu : e; }) : cur.concat(nu);
    S.wkAim = null;
    St.setOwn(wk, A.day, k, cur);
    say('<b>' + esc(r.name) + '</b> on ' + dayName(A.day) + '.', was);
  }

  /* -------------------------------------------------- what Eat asks of it
     What the week says you are having on a day: [{id, x, m}], m the meal it
     is for, or '' for one that only its place in the book can say. Your own
     dinner takes the shared one's place, sides and all. */
  function mWeekHas(k) {
    var dt = keyDate(k), wk = window.Store.weekIdOf(dt), key = DK[dt.getDay()], out = [], mine = ownOn(wk, key, 'd');
    var add = function (id, x, m) { if (!out.some(function (o) { return sameId(o.id, id); })) out.push({ id: id, x: x, m: m }); };
    window.Store.dayOf(wk, key).forEach(function (e) {
      if (LIVE.BY_ID[e.id] && !(mine.length && mealOf(e) === 'd')) add(e.id, 1, e.m === 'd' ? 'd' : '');       // its count is pans, not plates
    });
    ['b', 'l', 's'].forEach(function (m) { ownOn(wk, key, m).forEach(function (e) { add(e.id, e.x, m); }); });
    mine.forEach(function (e) { add(e.id, e.x, 'd'); });
    return out;
  }
  /* The meals it could go on, the one it was planned for first. A snack goes
     on a meal called one before it goes on Wake Up.
   *
     When only the recipe can say, its sections do, as they always have; but
     a meal whose kind is not its name's (mMealIs, src/mealtime.js) draws from
     sections of somebody's own choosing, and the first meal to have the
     dish's among them was Wake Up, which got the family's casserole. There
     the name comes first. */
  function mWeekSlotsFor(w, slots) {
    var r = LIVE.BY_ID[w.id], h, first, by = function (m) { return slots.list.filter(function (s) { return mMealIs(s) === m; }); };
    if (w.m) {
      first = by(w.m);
      if (w.m === 's') first = first.filter(function (s) { return /snack/i.test(s.n); }).concat(first.filter(function (s) { return !/snack/i.test(s.n); }));
      if (first.length) return first;
    }
    h = LOVED.home(r);
    first = h ? by(h).filter(function (s) { return s.t !== h; }) : [];
    return first.concat(mSlotsForRecipe(r, slots).filter(function (s) { return first.indexOf(s) < 0; }));
  }
  /* A dish of the week's you took off the day yourself. Blake, 2027-01-01:
     "Tried to remove item from breakfast and it didn't go away." Its dots had
     put it on the day, Remove had taken it off, and the meal, empty again,
     showed what the week had for it: the same oats. So a no is kept, beside
     the meals you skipped that day ('w:' and the dish, mSetSkip), where it
     reaches your other phone and Undo as a skip does. It is Eat's alone: the
     week and its shopping stand, and a shared dinner is still everybody
     else's. Called after the dish has gone, whichever button took it; one
     only moved to another meal is still on the day and is no such thing. */
  function mWeekNo(k, id) { return mSkipped(k, 'w:' + id); }
  function mWeekOff(k, id) {
    var day = mDay(k);
    if (mWeekNo(k, id) || !mWeekHas(k).some(function (w) { return sameId(w.id, id); })) return;
    if (Object.keys(day).some(function (sk) { return (day[sk] || []).some(function (it) { return sameId(it.id, id); }); })) return;
    mSetSkip(k, 'w:' + id, true);
  }
  // put on that day of the week again, by hand, it is a yes again
  function yes(key, id) {
    var k = dayKey(calDate(key));
    if (mWeekNo(k, id)) mSetSkip(k, 'w:' + id, false);
  }
  /* The meals still empty on that day, and what the week has for each, at the
     portion that fits: {slot: [{id, x, m}]}. A meal with anything on it has
     been answered, and so has one you skipped, or a dish you took off. */
  function mWeekSlots(k) {
    var out = {}, day = mDay(k), slots;
    var on = mWeekHas(k).filter(function (w) {
      return LIVE.BY_ID[w.id].macro && !mWeekNo(k, w.id) && !Object.keys(day).some(function (sk) { return (day[sk] || []).some(function (it) { return sameId(it.id, w.id); }); });
    });
    if (!on.length) return out;
    slots = mDaySlots(k);
    on.forEach(function (w) {
      var fits = mWeekSlotsFor(w, slots).filter(function (s) {
        return !mSkipped(k, s.k) && !(day[s.k] || []).some(function (it) { return LIVE.BY_ID[it.id]; });
      });
      // the first with nothing waiting; two for the one dinner share it
      var s = fits.filter(function (q) { return !out[q.k]; })[0] || fits[0];
      if (s) (out[s.k] = out[s.k] || []).push({ id: w.id, x: w.x, m: w.m });
    });
    /* Fitted to the day it is for: the fit is worked out for the day Eat is
       on, and Today asks about today while Eat may be left on Thursday. */
    var was = S.macroDate;
    S.macroDate = k === todayKey() ? null : k;
    Object.keys(out).forEach(function (sk) {
      if (out[sk].length === 1 && out[sk][0].x === 1) out[sk][0].x = mMealFitX(sk, LIVE.BY_ID[out[sk][0].id]) || 1;
    });
    S.macroDate = was;
    return out;
  }
  // put there for real: eaten, or still to be
  function mWeekPlace(k, sk, eaten) {
    var its = mWeekSlots(k)[sk];
    if (!its) return false;
    mEditDay(k, function (day) {
      day[sk] = (day[sk] || []).concat(its.map(function (w) { return { id: w.id, x: w.x, eaten: eaten ? 1 : 0, by: 'w' }; }));
    });
    return true;
  }

  /* ------------------------------------------------------------ the taps */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-wkmeal], [data-wkaim], [data-wkput], [data-wkadd], [data-wkact], [data-wkundo], [data-wkstep]') : null;
    if (!t) return;
    var d = t.dataset, r;
    if (d.wkundo) { if (back) restore(back); back = null; redraw(); return; }
    if (d.wkstep) { if (S.daySheet) step(S.daySheet, Number(d.wkstep)); return; }
    if (S.view !== 'plan') return;
    if (d.wkmeal) { S.wkMeal = d.wkmeal; S.wkAim = S.wkHand = null; keepingFocus(renderPlan); return; }
    if (d.wkaim) { S.wkAim = { wk: wkId(), k: tab(), day: d.wkaim }; keepingFocus(renderPlan); return; }
    if (d.wkput) { drop(d.wkput); return; }
    if (d.wkadd) { r = LIVE.BY_ID[d.wkadd]; if (r) keepingFocus(function () { put(r); }); return; }
    if (d.wkact === 'plan') keepingFocus(plan);
    if (d.wkact === 'drop') { S.wkHand = null; redraw(); }
    if (d.wkact === 'deck') LOVED.startDeck(tab());
  });

  return { planIsDinner: planIsDinner, mealFor: mealFor, rowsOn: rowsOn, asDinner: asDinner, putOn: putOn, isOn: isOn, takeOff: takeOff, ownBuys: ownBuys,
    tabsHTML: tabsHTML, gridHTML: gridHTML, trayHTML: trayHTML, ownSheetHTML: ownSheetHTML, meRows: meRows, act: act, picked: picked,
    mWeekHas: mWeekHas, mWeekSlotsFor: mWeekSlotsFor, mWeekSlots: mWeekSlots, mWeekPlace: mWeekPlace, mWeekNo: mWeekNo, mWeekOff: mWeekOff, yes: yes };
};
