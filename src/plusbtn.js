/* The one button food is logged from, with the day as a line. It takes the
 * place of the bar under the cards (a search box, a microphone and a camera
 * side by side) and sits in the middle of the tabs, on every tab. Blake,
 * 2026-12: "One button? With a pres and slide to scan or voice text or
 * type?", and of the mockup, "Keep the one button":
 * https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
 *
 * A tap opens the picker, and that is the whole job: everything is in there.
 * Holding it is only a shortcut. It shows two choices with their names, Scan
 * on the left and Type or say on the right: slide onto one and let go, or let
 * go first and tap one, so nobody has to know the slide to use them.
 *
 * A part of app.js in a file of its own. app.js calls HiveParts.plusbtn(app)
 * once, as it starts. Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).plusbtn = function (app) {
  'use strict';

  var mPlusGo = app.mPlusGo;           // 'home', 'scan' or 'type': where a tap or a slide leads
  var mTlOn = app.mTlOn;

  var HOLD = 280, OPEN = 16, PICK = 26;  // ms held, and px slid to bring the two up and to be on one
  var hold = null, up = false, noClick = false, btn = null, fan = null;

  function buzz(n) { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* not on this phone */ } }
  function light(w) { Array.prototype.forEach.call(fan.querySelectorAll('[data-fan]'), function (x) { x.classList.toggle('on', x.dataset.fan === w); }); }
  function show(on) {
    up = on;
    fan.hidden = !on;
    light('');
    btn.classList.toggle('open', on);
    btn.setAttribute('aria-label', on ? 'Close' : 'Log food');
    btn.setAttribute('aria-expanded', String(on));
    if (on) buzz(10);
  }
  function go(w) { show(false); mPlusGo(w); }

  function build() {
    var nav = document.querySelector('.bottom-tabs');
    if (!nav) return;
    fan = document.createElement('div');
    fan.id = 'plusFan';
    fan.hidden = true;
    fan.innerHTML = '<i class="fan-bg"></i>' +
      '<button type="button" data-fan="scan"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 9v6M11 9v6M13.5 9v6M16 9v6"/></svg></i><span>Scan</span></button>' +
      '<button type="button" data-fan="type"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M4 12h6M4 17h5"/><rect x="15" y="4.5" width="4.6" height="8.5" rx="2.3"/><path d="M12.8 11a4.5 4.5 0 0 0 9 0M17.3 15.6V19"/></svg></i><span>Type or say</span></button>';
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'plusBtn';
    btn.setAttribute('aria-label', 'Log food');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    nav.appendChild(fan);
    nav.appendChild(btn);

    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('pointerdown', function (e) {
      if (e.button || !e.isPrimary) return;
      /* Up already, it is a ×, and it shuts as the finger lifts: a quick
         second tap after a hold may bring no click at all. */
      if (up) { hold = { shut: true }; return; }
      hold = { x: e.clientX, sel: '', open: false, t: setTimeout(function () { if (hold && !hold.shut) { hold.open = true; show(true); } }, HOLD) };
      try { btn.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ }
    });
    btn.addEventListener('pointermove', function (e) {
      if (!hold || hold.shut) return;
      var dx = e.clientX - hold.x;
      if (!hold.open && Math.abs(dx) > OPEN) { clearTimeout(hold.t); hold.open = true; show(true); }   // a quick flick need not wait
      if (!hold.open) return;
      var w = dx < -PICK ? 'scan' : dx > PICK ? 'type' : '';
      if (w !== hold.sel) { hold.sel = w; light(w); if (w) buzz(6); }
    });
    btn.addEventListener('pointerup', function (e) {
      if (!hold) return;
      var o = hold;
      hold = null;
      if (o.shut) { show(false); noClick = true; return; }
      clearTimeout(o.t);
      if (!o.open) return;                       // a plain tap: the click does it
      noClick = true;
      if (!o.sel) return;                        // let go in the middle: they stay up to be tapped
      /* An iPhone raises the keyboard only from the end of a touch, and that
         comes just after this. */
      if (e.pointerType !== 'touch') { go(o.sel); return; }
      var ran = false, run = function () {
        if (ran) return;
        ran = true;
        btn.removeEventListener('touchend', run);
        go(o.sel);
      };
      btn.addEventListener('touchend', run);
      setTimeout(run, 60);
    });
    btn.addEventListener('pointercancel', function () {
      if (!hold) return;
      clearTimeout(hold.t);
      if (hold.open) show(false);
      hold = null;
    });
    btn.addEventListener('click', function (e) {
      // the click that ends a hold is not a tap; one from the keyboard (detail 0) always is
      if (noClick && e.detail) { noClick = false; return; }
      if (up) { show(false); return; }
      mPlusGo('home');
    });
    fan.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fan]');
      if (b) go(b.dataset.fan);
      else if (!noClick) show(false);
    });
    document.addEventListener('pointerdown', function () { noClick = false; }, true);   // a new touch is a new tap: never swallowed
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && up) { show(false); btn.focus(); } });
  }

  /* There when the line is, on every tab; gone with it. Called as each view
     is drawn, and when the setting changes. */
  function mPlusSync() {
    var on = mTlOn();
    if (on && !btn) build();
    if (up) show(false);
    document.body.classList.toggle('has-plus', on && !!btn);
  }

  return { mPlusSync: mPlusSync };
};
