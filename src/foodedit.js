/* The one food editor: the amounts, and everything else that can be done to a
 * food on a meal. Blake, 2026-12, of what gets in the way of logging:
 * "Setting amounts, Too many screens", and of the picker, "powerful but a
 * mess!". A food had three editors by then: the dial on the day, a row in the
 * meal's sheet with a menu of its own, and the food's page. Mockup he tried
 * and approved: https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
 *
 * This is drawn under the food's name wherever that food is: on the day as a
 * line (src/dayline.js), in the picker's list and in its basket
 * (src/daypick.js). So an amount, a move or a lock is learned once. Four
 * amounts and the grams on one line; what is done most under it (eaten,
 * Remove, the star); the rest behind the three dots, in words. The verbs that
 * were there before are the same verbs, answered where they always were
 * (app.js, mDayClick); the ones that are new are `data-fe`, here.
 *
 * Only with the day as a line (mTlOn). The cards keep their dial.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.foodedit(app) once, as it starts, and keeps what it gives back
 * under the same names. The recipes by id (BY_ID) are replaced as they
 * change, so the part reaches them through LIVE (tests/scope.test.js holds
 * the lists to each other). Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).foodedit = function (app) {
  'use strict';

  // what it reads of the app's, and (LIVE) what the app replaces as it goes: BY_ID
  var S = app.S;
  var keepingFocus = app.keepingFocus;
  var mBatchStrip = app.mBatchStrip;
  var mCanFav = app.mCanFav;
  var mDay = app.mDay;
  var mDialEst = app.mDialEst;
  var mDialFromX = app.mDialFromX;
  var mDialG = app.mDialG;
  var mDialUnit = app.mDialUnit;
  var mDoneAt = app.mDoneAt;
  var mDpSwap = app.mDpSwap;
  var mEditDay = app.mEditDay;
  var mIsFav = app.mIsFav;
  var mItemFluidOz = app.mItemFluidOz;
  var mOpenPicker = app.mOpenPicker;
  var mQuickX = app.mQuickX;
  var mDaySlots = app.mDaySlots;
  var mReadSlots = app.mReadSlots;
  var mServeG = app.mServeG;
  var mSkipped = app.mSkipped;
  var mTlEat = app.mTlEat;
  var mTlOn = app.mTlOn;
  var mTlSnap = app.mTlSnap;
  var mWeekOff = app.mWeekOff;
  var mTlSaid = app.mTlSaid;
  var mViewKey = app.mViewKey;
  var mXFromDial = app.mXFromDial;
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

  var I_STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2.6 2.3 4.7 5.2.75-3.75 3.65.9 5.15L10 14.4l-4.65 2.45.9-5.15L2.5 8.05l5.2-.75z"/></svg>';
  var I_DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></g></svg>';

  /* ------------------------------------------------------------ what it is */
  function slotOf(sk) { return mReadSlots().list.filter(function (s) { return s.k === sk; })[0] || null; }
  function pinned(sk, it) {
    var s = slotOf(sk);
    return !!(s && (s.pins || []).some(function (p) { return String(p.id) === String(it.id); }));
  }
  /* Beside a food's name: the two things that change what the app will do
     with it later. "Kept" (l: 1, the amount was set by hand) is not one of
     them any more: every amount here is, and nothing moves on its own. */
  function mFeMarks(sk, it) {
    return (it.l === 2 ? '<em class="fe-mk">Locked</em>' : '') + (pinned(sk, it) ? '<em class="fe-mk">Every day</em>' : '');
  }
  // the macro most of its calories are: what two foods have in common when one stands in for the other
  function mFeLead(r) {
    var m = (r && r.macro) || {}, v = { p: (m.p || 0) * 4, f: (m.f || 0) * 9, c: (m.c || 0) * 4 };
    return ['p', 'f', 'c'].sort(function (a, b) { return v[b] - v[a]; })[0];
  }
  function parts(r) {
    var live = (r.parts || []).filter(function (pt) { return LIVE.BY_ID[pt.id]; });
    return live.length > 1 || (live.length === 1 && live[0].x !== 1) ? live.length : 0;
  }

  /* The four amounts stay put while they are tried, so 2 does not slide out
     from under a thumb on its way to 3. They are worked out from the amount
     the food was at when its editor opened, one of each for the day and the
     picker, which can both be open on a food. */
  var from = { day: null, pick: null };
  function heldAt(where, id, x) {
    if (!from[where] || from[where].id !== id) from[where] = { id: id, x: x };
    return from[where].x;
  }
  function mFeShut() { from.day = from.pick = null; S.feMore = ''; }

  function mFeHTML(k, sk, i, where) {
    var it = (mDay(k)[sk] || [])[i], r = it && LIVE.BY_ID[it.id];
    if (!r) return '';
    var tag = esc(sk) + ':' + i, nm = esc(r.name), G = mDialG(r), key = where + '|' + k + '|' + sk + ':' + i;
    // eaten on a day that is closed is a record: it opens to be corrected, and only when asked
    var shut = !!(it.eaten && mDoneAt(k) > 0 && S.mEdit !== sk + ':' + i);
    var dis = shut ? ' disabled' : '', more = S.feMore === key || S.feMore === key + '|move';
    var box = G ? String(Math.round(it.x * G)) : String(mDialFromX(r, it.x));
    var unit = G ? 'g' : mDialUnit(r).replace(/^\u00d7 1 /, '');
    var four = mQuickX(r, it.x, heldAt(where, key + '|' + it.id, it.x));
    var twin = where === 'pick' && it.eaten ? standIn(k, sk, i) : -1;
    return '<div class="fe no-print" data-fetag="' + tag + '">' +
      '<div class="fe-q" role="group" aria-label="Amount of ' + nm + '">' + four.map(function (q) {
        return '<button type="button" data-mset="' + tag + ':' + q.x + '" aria-pressed="' + q.on + '"' + dis + '>' + q.t + '</button>';
      }).join('') +
        '<label class="fe-w">' + (mDialEst(r) ? '<i aria-hidden="true">~</i>' : '') + '<input type="text" inputmode="decimal" autocomplete="off" maxlength="7" data-fegin="' + tag + '" value="' + esc(box) + '"' + dis +
          ' aria-label="' + nm + ', in ' + (G ? 'grams' : esc(mDialUnit(r))) + '"><span>' + esc(unit) + '</span></label></div>' +
      '<div class="fe-as">' +
        (twin >= 0 ? '<button type="button" class="fe-sw" data-fe="inst|' + tag + ':' + twin + '">Use instead of ' + esc(LIVE.BY_ID[mDay(k)[sk][twin].id].name) + '</button>' : '') +
        (shut ? '<button type="button" data-medit="' + tag + '">Change it</button>' : '') +
        (k > todayKey() ? '' : '<button type="button" data-fe="ate|' + tag + '">' + (it.eaten ? 'Not eaten yet' : 'I ate it') + '</button>') +
        '<button type="button" data-fe="rm|' + tag + '" aria-label="Remove ' + nm + '">Remove</button>' +
        (mCanFav(r) ? '<button type="button" class="fe-star" data-mfav="' + esc(String(r.id)) + '" aria-pressed="' + mIsFav(r) + '" aria-label="Favorite ' + nm + '">' + I_STAR + '</button>' : '') +
        '<button type="button" class="fe-dots" data-fe="more|' + tag + '" aria-expanded="' + more + '" aria-label="More for ' + nm + '">' + I_DOTS + '</button></div>' +
      (more ? moreHTML(k, sk, i, it, r, S.feMore !== key) : '') + '</div>';
  }

  /* Behind the three dots, in words: what is done to a food now and then. It
     opens in place, under the food, and never covers what it is about. */
  function moreHTML(k, sk, i, it, r, move) {
    var tag = esc(sk) + ':' + i, m = r.macro || {}, slots = mDaySlots(), here = slotOf(sk), h = '';
    function b(attrs, t, sub) { h += '<button type="button" ' + attrs + '><span>' + t + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>'; }
    if (move) {
      slots.list.forEach(function (s) {
        if (s.k !== sk && !mSkipped(k, s.k)) b('data-mmoveto="' + tag + ':' + esc(s.k) + '"', 'Move to ' + esc(s.n));
      });
      return '<div class="fe-mn">' + (h || '<p class="fe-mac">There is no other meal to move it to.</p>') + '</div>';
    }
    if (S.mBatchOpen === sk + ':' + i) return '<div class="fe-mn">' + mBatchStrip(r, it, sk + ':' + i) + '</div>';
    var oz = mItemFluidOz(r, it.x), sg = !r.food && mServeG(r), n = parts(r), na = Math.round((m.na || 0) * it.x), fib = (m.fib || 0) * it.x;
    b('data-fe="swap|' + tag + '"', 'Swap for another food');
    b('data-fe="move|' + tag + '"', 'Move to another meal');
    b('data-fe="lock|' + tag + '"', it.l === 2 ? 'Unlock the amount' : 'Lock the amount', it.l === 2 ? '' : 'Balance and Plan leave it alone');
    if (here) b('data-mpin="' + tag + '"', pinned(sk, it) ? 'Stop adding it every day' : 'Add to ' + esc(here.n) + ' every day');
    if (n) b('data-mexplode="' + tag + '"', 'Split into its ' + n + ' foods');
    if (sg) b('data-mbatch="' + tag + '"', 'Weigh the batch', (sg.est ? 'About ' : '') + fmt(sg.g) + ' g a serving' + (sg.est ? ' until you do' : ', from your scale'));
    if (oz > 0) b('data-mhyd="' + tag + '"', (it.nh ? 'Count ' : 'Don\u2019t count ') + oz + ' oz as water');
    if (it.by === 'f') b('data-mdo="never:' + tag + '"', 'Don\u2019t pick this for me again', it.eaten ? '' : 'Plan puts something else here');
    if (r.food) b('data-mfood="' + esc(String(r.id)) + '" data-mx="' + it.x + '" data-mfslot="' + esc(sk) + '"', 'Food details');
    else b('data-open="' + esc(String(r.id)) + '" data-mx="' + it.x + '"', 'Open the recipe');
    return '<div class="fe-mn"><p class="fe-mac num">' + fmt((m.kcal || 0) * it.x) + ' kcal \u00b7 ' + fmt((m.p || 0) * it.x) + ' g protein \u00b7 ' + fmt((m.f || 0) * it.x) + ' g fat \u00b7 ' + fmt((m.c || 0) * it.x) + ' g carbs' +
      (fib >= 1 ? ' \u00b7 ' + fmt(fib) + ' g fiber' : '') + (na >= 100 ? ' \u00b7 ' + fmt(na) + ' mg sodium' : '') + '</p>' + h + '</div>';
  }

  /* A planned food still on the meal that this one, eaten, is standing in
     for: the same kind of food (mostly the same macro). Had the yogurt and
     not the eggs you planned? One tap says so. */
  function standIn(k, sk, i) {
    var its = mDay(k)[sk] || [], me = LIVE.BY_ID[its[i].id], at = -1;
    its.forEach(function (o, j) {
      var r = LIVE.BY_ID[o.id];
      if (at < 0 && j !== i && r && !o.eaten && mFeLead(r) === mFeLead(me)) at = j;
    });
    return at;
  }

  /* -------------------------------------------------------------- the taps */
  function redraw() {
    keepingFocus(function () { renderMacros(); if (S.macroPick) renderModal(); });
  }
  // what just opened, brought into view by no more than it needs
  function show(sel, focus) {
    var el = document.querySelector((S.macroPick ? '#modalRoot ' : '#macroSlots ') + sel), f = focus && el && el.querySelector('button');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
  }

  function mFeClick(e) {
    var b = e.target.closest('[data-fe]');
    if (!b || !mTlOn()) return false;
    var a = b.dataset.fe.split('|'), act = a[0], bits = a[1].split(':'), sk = bits[0], i = Number(bits[1]);
    var k = mViewKey(), it = (mDay(k)[sk] || [])[i], r = it && LIVE.BY_ID[it.id];
    if (!r) return true;
    var where = S.macroPick ? 'pick' : 'day', key = where + '|' + k + '|' + sk + ':' + i, u;
    if (act === 'more' || act === 'move') {
      S.mBatchOpen = '';
      S.feMore = act === 'move' ? key + '|move' : S.feMore === key || S.feMore === key + '|move' ? '' : key;
      redraw();
      if (S.feMore) show('.fe-mn', act === 'move');
      return true;
    }
    if (act === 'ate') {
      u = mTlSnap(k, [sk]);
      var on = !it.eaten;
      mTlEat(k, sk, i, on);
      // what you say of one food holds for the next ones you add on this visit (src/daypick.js)
      if (S.dp) S.dp.as = on ? 1 : 0;
      if (where === 'day') { S.mAmt = ''; S.tlOpen = k + '|' + sk; S.tlPop = on ? k + '|' + sk : ''; }
      redraw();
      if (where === 'day') mTlSaid('<b>' + esc(r.name) + '</b> ' + (on ? 'eaten.' : 'back to planned.'), u);
      return true;
    }
    if (act === 'rm' || act === 'inst') {
      u = mTlSnap(k, [sk]);
      var out = act === 'rm' ? i : Number(bits[2]);
      var gone = (mDay(k)[sk] || [])[out];
      mEditDay(k, function (day) { (day[sk] || []).splice(out, 1); });
      if (gone) mWeekOff(k, gone.id);             // or your week would show it again (src/weekmeals.js)
      S.mAmt = ''; mFeShut();
      if (where === 'day') S.tlOpen = k + '|' + sk;
      redraw();
      if (where === 'day') mTlSaid('<b>' + esc(r.name) + '</b> removed.', u);
      return true;
    }
    if (act === 'lock') {
      mEditDay(k, function (day) { var p = (day[sk] || [])[i]; if (p) p.l = p.l === 2 ? 0 : 2; });
      S.feMore = '';
      redraw();
      return true;
    }
    if (act === 'swap') {
      S.feMore = '';
      if (where === 'day') mOpenPicker(sk, 'home');
      mDpSwap(sk, i, where);
      return true;
    }
    return true;
  }

  /* ----------------------------------------------------------- a typed weight
     Kept when the box is left or Return is pressed. The day is saved at once
     and drawn a moment later, never while a finger is down: leaving the box
     is most often a tap on something else, and a redraw in between took that
     button away before the tap reached it. */
  var down = false, soon = 0;
  document.addEventListener('pointerdown', function () { down = true; }, true);
  document.addEventListener('pointerup', function () { down = false; }, true);
  document.addEventListener('pointercancel', function () { down = false; }, true);
  function redrawSoon() {
    clearTimeout(soon);
    soon = setTimeout(function () {
      if (down) { redrawSoon(); return; }
      if (S.view === 'macros') redraw();
    }, 80);
  }
  function number(s) {
    var v = String(s).replace(/,/g, '').replace(/([\u00bc-\u00be])/g, function (c) { return ' ' + ({ '\u00bc': '.25', '\u00bd': '.5', '\u00be': '.75' })[c]; });
    var m = /^\s*(\d*\.?\d*)?(?:\s+(\.\d+|(\d+)\s*\/\s*(\d+)))?\s*$/.exec(v.replace(/^\s*(\d+)\s*\/\s*(\d+)\s*$/, ' $1/$2'));
    if (!m) return parseFloat(v.replace(/[^0-9.]/g, ''));
    return (parseFloat(m[1]) || 0) + (m[3] ? Number(m[3]) / Number(m[4]) : parseFloat(m[2]) || 0);
  }
  function commit(box) {
    var bits = box.dataset.fegin.split(':'), k = mViewKey(), was = box.defaultValue;
    if (box.value.trim() === was) return;
    var its = mDay(k)[bits[0]] || [], r = its[Number(bits[1])] && LIVE.BY_ID[its[Number(bits[1])].id];
    var n = number(box.value), G = r && mDialG(r), x = !r || !(n > 0) ? 0 : G ? Math.round(n / G * 10000) / 10000 : mXFromDial(r, n);
    // an empty box or a stray letter is not a portion: the food stays as it was, and the box says so
    if (!(x > 0)) { box.value = was; return; }
    box.value = box.defaultValue = G ? String(Math.round(x * G)) : String(mDialFromX(r, x));
    mEditDay(k, function (day) {
      var it = day[bits[0]][Number(bits[1])];
      it.x = x;
      if (S.macroPick && !it.l) it.l = 1;
    });
  }
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (t && t.dataset && t.dataset.fegin !== undefined && t.select) t.select();
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!t || !t.dataset || t.dataset.fegin === undefined) return;
    if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); t.value = t.defaultValue; t.blur(); }
  }, true);
  document.addEventListener('focusout', function (e) {
    var t = e.target;
    if (!t || !t.dataset || t.dataset.fegin === undefined) return;
    commit(t);
    redrawSoon();
  });

  return { mFeHTML: mFeHTML, mFeMarks: mFeMarks, mFeLead: mFeLead, mFeShut: mFeShut, mFeClick: mFeClick };
};
