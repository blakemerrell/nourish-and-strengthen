/* Going to another day, with the day as a line (src/dayline.js). The date at
 * the top is a button: yesterday, today and tomorrow are one tap under it, and
 * "Pick a date" is the phone's own calendar, which is all the date used to be.
 *
 * The days worth going to are nearly always the two beside this one: last
 * night's dinner that was never logged, and tomorrow, planned the evening
 * before. On the calendar each of those was a grid of a month to find a number
 * in, and behind "This week" it was a strip to open first. From the mockup
 * Blake said "Go" to (2026-12):
 * https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
 *
 * The cards keep the calendar over their date, as they were (index.html,
 * #macroDate); which of the two is on the screen is .tl-on's, in style.css.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.daynav(app) once, as it starts, and keeps what it gives back
 * under the same names:
 *   mGoDay    go to a day, if the log has room for it; the cards' calendar
 *             asks the same
 *   mDayBtn   the date button, in words, as the day is drawn (src/myday.js)
 * Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).daynav = function (app) {
  'use strict';

  // what it reads of the app's
  var S = app.S;
  var dayKey = app.dayKey;
  var keyDate = app.keyDate;
  var mEarliestKey = app.mEarliestKey;
  var mLatestKey = app.mLatestKey;
  var mLongDate = app.mLongDate;
  var mViewKey = app.mViewKey;
  var renderMacros = app.renderMacros;
  var todayKey = app.todayKey;

  var DAYS = [[-1, 'Yesterday'], [0, 'Today'], [1, 'Tomorrow']];       // the way the line runs: what came first at the top
  var btn = document.getElementById('macroDateBtn'), menu = document.getElementById('macroDateMenu');
  var typed = false;

  function mGoDay(k) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k < mEarliestKey() || k > mLatestKey()) return;
    S.macroDate = k === todayKey() ? null : k;
    S.mEdit = '';
    renderMacros();
  }

  function mDayBtn(word, date, badge) {
    if (!btn) return;
    btn.innerHTML = badge + '<span class="tl-dt"><b class="serif">' + word +
      '<svg class="dn-v" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></b>' +
      '<small>' + date + '</small></span>';
    btn.setAttribute('aria-label', word + ', ' + date + '. Change day');
  }

  function html() {
    var at = mViewKey(), near = false;
    return DAYS.map(function (o) {
      var d = keyDate(todayKey()), k, on;
      d.setDate(d.getDate() + o[0]);
      k = dayKey(d); on = k === at; near = near || on;
      return '<button type="button" data-goday="' + k + '"' + (on ? ' aria-current="date"' : '') + '><b>' + o[1] + '</b><small>' + mLongDate(k) + '</small></button>';
    }).join('') +
      /* The calendar is a real date box laid clear over the row, as the time
         boxes on the line are: a tap on the row is a tap on the box, and every
         phone opens its own calendar for that. */
      '<label' + (near ? '' : ' class="dn-on"') + '><b>Pick a date</b>' + (near ? '' : '<small>' + mLongDate(at) + '</small>') +
        '<input type="date" id="dnPick" min="' + mEarliestKey() + '" max="' + mLatestKey() + '" value="' + at + '"></label>';
  }
  function shown() { return !menu.classList.contains('hide'); }
  function show(on, back) {
    var was = shown(), to;
    if (on) menu.innerHTML = html();
    menu.classList.toggle('hide', !on);
    menu.classList.remove('dn-out');
    btn.setAttribute('aria-expanded', String(!!on));
    typed = false;
    if (on && !was) { to = menu.querySelector('[aria-current]') || menu.querySelector('button'); if (to) to.focus(); }
    if (!on && was && back) btn.focus();
  }
  if (!btn || !menu) return { mGoDay: mGoDay, mDayBtn: mDayBtn };

  btn.addEventListener('click', function () { show(!shown()); });
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-goday]');
    if (b) { show(false, true); if (b.dataset.goday !== mViewKey()) mGoDay(b.dataset.goday); return; }
    // a phone opens its calendar for a tap on the box; a desktop browser only for its small icon
    if (e.target.id === 'dnPick' && e.target.showPicker) { try { e.target.showPicker(); } catch (err) { /* the box itself is the way in */ } }
  });
  /* A date picked goes there at once, and the menu is out of the way to see
     it. Out of sight and not yet gone: an iPhone's calendar stays up after a
     tap on a day, and taking away the box under it would shut it halfway
     through turning the month. It goes when the box is left. A date being
     typed keeps the menu, since each key is a date of its own. */
  menu.addEventListener('change', function (e) {
    if (e.target.id !== 'dnPick') return;
    mGoDay(e.target.value);
    if (!typed) { menu.classList.add('dn-out'); btn.setAttribute('aria-expanded', 'false'); }
  });
  menu.addEventListener('keydown', function (e) {
    if (e.target.id === 'dnPick' && e.key !== 'Enter') typed = true;
    if (e.key === 'Escape' || (e.key === 'Enter' && e.target.id === 'dnPick')) { e.preventDefault(); e.stopPropagation(); show(false, true); }
  });
  /* Left with Tab, or the calendar put down. Asked a moment later and only
     while the page has the cursor: a phone that lays its calendar over the
     page takes the cursor off the box too, and that is not leaving it. Nor is
     the cursor going nowhere: Safari gives a pressed button none, so closing
     for that took the menu away between the press and the tap it was for. */
  menu.addEventListener('focusout', function () {
    setTimeout(function () {
      var a = document.activeElement;
      if (shown() && document.hasFocus() && !menu.contains(a) && (a !== document.body || menu.classList.contains('dn-out'))) show(false);
    }, 0);
  });
  // caught on the way down, since the ☰ beside it keeps its click to itself
  document.addEventListener('click', function (e) {
    if (shown() && !menu.contains(e.target) && !btn.contains(e.target)) show(false);
  }, true);

  return { mGoDay: mGoDay, mDayBtn: mDayBtn };
};
