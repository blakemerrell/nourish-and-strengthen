/* When a meal is: the hour each kind of meal opens (a meal of no fixed kind
 * takes its time from where it sits between the ones that have one), the
 * clock that is read against it, and the two questions the day asks of it:
 * whether food added now counts as eaten (it no longer does: M_ADDS_EATEN,
 * kept for the old rule), and whether today is far enough along to be given
 * a verdict.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.mealtime(app) once, as it starts, handing over what it reads of
 * the app's (named below; tests/scope.test.js holds the lists to each other),
 * and keeps mMealIs, mDayOrder, mSlotOpens, mNowMins, mAddsEaten and
 * mDayJudged under their own names. Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).mealtime = function (app) {
  'use strict';

  // what it reads of the app's
  var mDoneAt = app.mDoneAt;
  var mReadSlots = app.mReadSlots;
  var todayKey = app.todayKey;

  /* ------------------------------------------------------- when a meal is
   *
     Meals have never had times: a meal is a name, a kind and a share, and the
     order you put them in. But "is this meal happening yet" is a question the
     day has to answer twice now — whether food added to it was eaten, and
     whether today is far enough along to be judged — and both want a clock.
     So each kind carries the hour its meal opens, and a meal of no fixed kind
     takes its time from where it sits between the ones that have one.
   *
     A little early rather than late, because at a meal's own hour the usual
     act is logging it, not planning it: a breakfast added at half six is
     breakfast, and a lunch added at quarter past eleven is almost always lunch
     being eaten. Either way a wrong guess is one tap on the tick to put
     right. */
  var MMEAL_OPENS = { b: 5 * 60, l: 11 * 60, d: 17 * 60 };

  /* Which meal of the day one is: 'b', 'l' or 'd', and 's' for everything
     between them.
   *
     Its kind says, when it is one of those three, and otherwise its name
     does. The kind is really which recipes a meal draws from: one set to
     "Choose sections" has none, and a meal added in Settings starts out as
     "Snacks & drinks" whatever it is then called. Only the kind was read, so
     a day of Wake Up, Breakfast, Snacks, Lunch, Dinner and Evening Snack
     came out as six snacks: eight in the morning and every three hours
     after, dinner at eight, and Wake Up the meal whose turn it was all day.
     Blake, 2027-01: "These meal times are wack. Why?" */
  function mMealIs(s) {
    if (!s) return '';
    if (MMEAL_OPENS[s.t] !== undefined) return s.t;
    var n = String(s.n || '').toLowerCase();
    // a lunch snack is a snack, and a second breakfast is not at breakfast time
    if (/snack|\b(second|2nd|pre|post|before|after)\b/.test(n)) return 's';
    return /\b(breakfast|brunch)\b/.test(n) ? 'b' : /\blunch\b/.test(n) ? 'l' : /\b(dinner|supper)\b/.test(n) ? 'd' : 's';
  }

  /* The meals in the order the day has them, which is nearly always the order
     they are listed in. It is not when a name says otherwise: an Afternoon
     Snack listed above Lunch is still after it. Blake's own day, asked what
     he expected: "Morning snack, Breakfast, Lunch, Afternoon snack, Dinner,
     PM snack." A name that says nothing about when stays behind the meal it
     is listed after, and not behind one put there for the day (`only`,
     mDaySlots): an Afternoon Snack added beside Dinner took the plan's own
     Snacks up to the afternoon with it. */
  function mDayOrder(list) {
    var had = false, last = 0;
    return (list || []).map(function (s, i) {
      var m = mMealIs(s), n = String((s && s.n) || '').toLowerCase(), was = last, at;
      last = m === 'b' ? 1 : m === 'l' ? 3 : m === 'd' ? 5
        : /afternoon/.test(n) ? 4 : /evening|night|bedtime|dessert|\bpm\b/.test(n) ? 6
          : /wake|morning|\bam\b/.test(n) ? (had ? 2 : 0) : last;     // a morning snack listed after breakfast is between it and lunch
      at = last;
      if (s && s.only) last = was; else if (m === 'b') had = true;
      return { s: s, at: at, i: i };
    }).sort(function (a, b) { return a.at - b.at || a.i - b.i; }).map(function (x) { return x.s; });
  }

  /* Minutes after midnight that the meal at `i` in `list` opens.
   *
     The day's first meal is open from midnight, whatever it is called: the
     day has started. A snack or a meal of your own opens halfway between the
     timed meals either side of it — an afternoon snack between lunch and
     dinner is a two o'clock thing. One with no timed meal after it is the
     day's catch-all, which is what the default Snacks at the foot of the list
     is: open all day, because a snack logged at three was eaten at three. */
  function mSlotOpens(list, i) {
    if (!list || !list[i]) return 0;
    var me = list[i];
    list = mDayOrder(list);
    i = list.indexOf(me);
    if (i === 0) return 0;
    var own = MMEAL_OPENS[mMealIs(me)];
    if (own !== undefined) return own;
    var before = null, after = null, j;
    for (j = i - 1; j >= 0 && before === null; j--) {
      if (MMEAL_OPENS[mMealIs(list[j])] !== undefined) before = MMEAL_OPENS[mMealIs(list[j])];
    }
    for (j = i + 1; j < list.length && after === null; j++) {
      if (MMEAL_OPENS[mMealIs(list[j])] !== undefined) after = MMEAL_OPENS[mMealIs(list[j])];
    }
    if (before === null || after === null) return 0;
    return Math.round((before + after) / 2);
  }

  function mNowMins() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  /* Whether food added to meal `sk` of day `k` goes on as eaten.
   *
     Smart split (Blake, 2026-11-21): manually logging a food on today or a
     past day marks it eaten at once so normal food logging takes zero
     checkboxes. App-planned items (Fill, Autofill, Everyday pins, Week
     dinners) never come through here and stay planned (`eaten: 0`), and
     anything added to a future day stays planned too until ticked. Kept
     behind M_ADDS_EATEN in case a global toggle is ever wanted back. */
  var M_ADDS_EATEN = true;
  function mAddsEaten(k, sk) {
    if (!M_ADDS_EATEN) return 0;
    return k > todayKey() ? 0 : 1;
  }

  /* When today is far enough along to be judged: once dinner's time has come
     and gone — three hours after the last timed meal opens, which is eight in
     the evening on the default day, and eight too when no meal has a time. */
  function mDaySettled() {
    var list = mReadSlots().list, last = null;
    list.forEach(function (s) {
      var t = MMEAL_OPENS[mMealIs(s)];
      if (t !== undefined && (last === null || t > last)) last = t;
    });
    return mNowMins() >= (last === null ? 20 * 60 : last + 3 * 60);
  }

  /* Whether a day may be given a verdict — under, close, short on protein.
     A day behind you, yes. Today only once you have closed it or dinner is
     over: at half past one it said "under" and "131 g short on protein" about
     a day with dinner still to come, which is not a verdict but a count of
     what is left. Over stays over whenever it happens — that one is already
     a fact. Blake: "No verdict on today until it's closed or dinner time has
     passed." */
  function mDayJudged(k) {
    var today = todayKey();
    if (k < today) return true;
    if (k > today) return false;
    return mDoneAt(k) > 0 || mDaySettled();
  }

  return { mMealIs: mMealIs, mDayOrder: mDayOrder, mSlotOpens: mSlotOpens, mNowMins: mNowMins, mAddsEaten: mAddsEaten, mDayJudged: mDayJudged };
};
