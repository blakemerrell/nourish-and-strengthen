/* The foot of My Day: the one way into the plan sheet (mOpenTargets), and
 * the readout under the day, the bars that fold away and the pills they
 * fold into, built together because they are the same six numbers, with
 * the one sentence that says where the day stands (macroFootHTML). The
 * longer account is with the code.
 *
 * A part of app.js (Nourish) in a file of its own. app.js calls
 * HiveParts.dayfoot(app) once, as it starts, and keeps what it gives back
 * under the same names. Loaded before app.js.
 */
(window.HiveParts = window.HiveParts || {}).dayfoot = function (app) {
  'use strict';

  // what it reads of the app's
  var MPILL_TONE = app.MPILL_TONE;
  var MWEIGHTS = app.MWEIGHTS;
  var S = app.S;
  var dayKey = app.dayKey;
  var kcalOf = app.kcalOf;
  var keyDate = app.keyDate;
  var mAmOf = app.mAmOf;
  var mAssumed = app.mAssumed;
  var mBurn = app.mBurn;
  var mDayDone = app.mDayDone;
  var mDayJudged = app.mDayJudged;
  var mFibreIconStyle = app.mFibreIconStyle;
  var mFillPill = app.mFillPill;
  var mGymIconStyle = app.mGymIconStyle;
  var mIsTrainingDay = app.mIsTrainingDay;
  var mTlOn = app.mTlOn;
  var mPillDotsSVG = app.mPillDotsSVG;
  var mReadProfile = app.mReadProfile;
  var mSaltIconStyle = app.mSaltIconStyle;
  var mSkipped = app.mSkipped;
  var mTotals = app.mTotals;
  var mTrainedAt = app.mTrainedAt;
  var mVerdict = app.mVerdict;
  var mViewKey = app.mViewKey;
  var mWShow = app.mWShow;
  var mWUnit = app.mWUnit;
  var mWaterGoalOz = app.mWaterGoalOz;
  var mWaterOz = app.mWaterOz;
  var pushSheet = app.pushSheet;
  var rememberOpener = app.rememberOpener;
  var renderModal = app.renderModal;
  var todayKey = app.todayKey;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }

  /* The one way into the plan sheet. It was written inline in the weigh-in
     card's click handler, which was the only door there was; the bottom bar's
     button is a second, and a second copy of six lines is how two doors start
     opening onto slightly different rooms. */
  function mOpenTargets() {
    rememberOpener();
    S.macroTargOpen = true;
    pushSheet({ m: 1 });
    renderModal();
    var tf = $('mtGoalLb') || $('mtP');
    if (tf) tf.focus();
  }

  function mPillTrayHTML(k, day, targets, slots, tot, tK, fib, fibFloor, na, naCap, waterOz, goalOz) {
    var train = mIsTrainingDay ? mIsTrainingDay(k) : false;
    var trained = mTrainedAt ? mTrainedAt(k) > 0 : false;
    var bigDots = mPillDotsSVG ? mPillDotsSVG(80, 170, 5, 11, targets, tot) : '';
    var fibStyle = mFibreIconStyle ? mFibreIconStyle(fib, fibFloor) : '';
    var saltStyle = mSaltIconStyle ? mSaltIconStyle(na, naCap) : '';
    var gymStyle = mGymIconStyle ? mGymIconStyle(train, trained) : '';
    var vK = tot.all.kcal > 0 && tK > 0 ? mVerdict('kcal', tot.all.kcal, tK) : '';
    var fillPct = tK > 0 ? Math.min(100, Math.round(tot.all.kcal / tK * 100)) : 0;
    var fillBg = vK === 'over'
      ? 'background:linear-gradient(var(--pill-fire) 0 14%, var(--pill-fill) 14% 100%);'
      : 'background:var(--pill-fill);';

    var pr = mReadProfile ? mReadProfile() : {};
    var burnObj = mBurn ? mBurn(pr) : null;
    var estBurn = burnObj && burnObj.tdee ? Math.round(burnObj.tdee) : Math.round(tK || 2000);
    var done = mDayDone ? mDayDone(day) : false;
    var judged = mDayJudged ? mDayJudged(k) : done;
    var eatenKcal = Math.round(done ? tot.all.kcal : tot.eaten.kcal);
    var netKcal = eatenKcal - estBurn;
    var netStr = (netKcal > 0 ? '+' : netKcal < 0 ? '\u2212' : '') + Math.abs(netKcal).toLocaleString();

    var actPK = Math.max(0, (tot.all.p || 0) * 4);
    var actFK = Math.max(0, (tot.all.f || 0) * 9);
    var actCK = Math.max(0, (tot.all.c || 0) * 4);
    var actSumK = actPK + actFK + actCK;
    var pPct = actSumK > 0 ? Math.round(actPK / actSumK * 100) : 0;
    var fPct = actSumK > 0 ? Math.round(actFK / actSumK * 100) : 0;
    var cPct = actSumK > 0 ? Math.max(0, 100 - pPct - fPct) : 0;

    var tgtPK = Math.max(1, (targets.p || 0) * 4);
    var tgtFK = Math.max(1, (targets.f || 0) * 9);
    var tgtCK = Math.max(1, (targets.c || 0) * 4);
    var vP = mVerdict('p', tot.all.p, Math.max(1, targets.p));
    var vF = mVerdict('f', tot.all.f, Math.max(1, targets.f));
    var vC = mVerdict('c', tot.all.c, Math.max(1, targets.c));

    var macroTile = function (name, mKey, v, goal, barCol) {
      var g = Math.max(1, Math.round(goal));
      var got = Math.round(v || 0);
      var rem = g - got;
      var verd = mVerdict(mKey, v || 0, g);
      var tag = rem >= 0 ? rem.toLocaleString() + ' left' : Math.abs(rem).toLocaleString() + ' over';
      var col = verd === 'over' ? 'var(--pill-fire)' : rem < 0 ? 'var(--muted)' : barCol;
      var w = Math.min(100, Math.round((v || 0) / g * 100));
      var fillCol = verd === 'over' ? 'var(--pill-fire)' : barCol;
      var op = (0.35 + 0.65 * Math.min(1, (v || 0) / g)).toFixed(2);
      return '<div class="mpt-tile" data-mptmacro="' + esc(mKey) + '">' +
        '<div class="mpt-th"><span class="mpt-tn">' + esc(name) + '</span><span class="mpt-tt num" style="color:' + col + '">' + esc(tag) + '</span></div>' +
        '<div class="mpt-tv num"><b>' + got.toLocaleString() + '</b> / ' + g.toLocaleString() + ' g</div>' +
        '<div class="mpt-tb"><i style="width:' + w + '%;background:' + fillCol + ';opacity:' + op + '"></i></div>' +
      '</div>';
    };
    var floorTile = function (name, v, goal, unit) {
      var g = Math.max(1, goal);
      var p = v / g;
      var met = p >= 1;
      var tag = met ? 'met' : Math.round(g - v).toLocaleString() + ' short';
      var col = met ? 'var(--pill-p)' : 'var(--muted)';
      var w = Math.min(100, Math.round(p * 100));
      var op = (0.35 + 0.65 * Math.min(1, p)).toFixed(2);
      return '<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">' + esc(name) + '</span><span class="mpt-tt" style="color:' + col + '">' + esc(tag) + '</span></div>' +
        '<div class="mpt-tv num"><b>' + Math.round(v).toLocaleString() + '</b> / ' + Math.round(g).toLocaleString() + ' ' + esc(unit) + '</div>' +
        '<div class="mpt-tb"><i style="width:' + w + '%;background:var(--pill-p);opacity:' + op + '"></i></div>' +
      '</div>';
    };
    var ceilTile = function (name, v, cap, unit) {
      var c = Math.max(1, cap);
      var p = v / c;
      var col = p > 1 ? 'var(--pill-fire)' : p >= 0.8 ? 'var(--pill-amber)' : 'var(--muted)';
      var tag = p > 1 ? 'over' : p >= 0.8 ? 'near limit' : 'ok';
      var w = Math.min(100, Math.round(p * 100));
      return '<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">' + esc(name) + '</span><span class="mpt-tt" style="color:' + col + '">' + esc(tag) + '</span></div>' +
        '<div class="mpt-tv num"><b>' + Math.round(v).toLocaleString() + '</b> / ' + Math.round(c).toLocaleString() + ' ' + esc(unit) + '</div>' +
        '<div class="mpt-tb"><i style="width:' + w + '%;background:' + col + '"></i></div>' +
      '</div>';
    };

    var fuelHTML =
      macroTile('Protein', 'p', tot.all.p || 0, targets.p || 1, 'var(--pill-p)') +
      macroTile('Fat', 'f', tot.all.f || 0, targets.f || 1, 'var(--pill-f)') +
      macroTile('Carbs', 'c', tot.all.c || 0, targets.c || 1, 'var(--pill-c)') +
      floorTile('Fibre', fib, fibFloor || 20, 'g') +
      ceilTile('Sodium', na, naCap, 'mg') +
      floorTile('Water', waterOz, goalOz || 80, 'oz');

    // Meals breakdown: where the calories came from
    var mealRowsData = [];
    var maxMealK = 1;
    (slots && slots.list ? slots.list : []).forEach(function (s) {
      var sk = s.k;
      var items = day[sk] || [];
      var skipped = !items.length && mSkipped && mSkipped(k, sk);
      var subOne = {}; subOne[sk] = items;
      var subTot = items.length ? mTotals(subOne).all : { kcal: 0, p: 0, f: 0, c: 0 };
      var mK = Math.round(subTot.kcal);
      if (mK > maxMealK) maxMealK = mK;
      mealRowsData.push({
        name: s.n || 'Meal',
        kcal: mK,
        skipped: skipped,
        pK: Math.max(0, subTot.p * 4),
        fK: Math.max(0, subTot.f * 9),
        cK: Math.max(0, subTot.c * 4)
      });
    });

    var mealsSection = '<div class="mpt-sec">' +
      '<div class="mpt-sh">MEALS &middot; WHERE THE CALORIES CAME FROM</div>' +
      '<div class="mpt-meals">' +
        mealRowsData.map(function (m) {
          var wPct = m.kcal > 0 ? Math.max(6, Math.round(m.kcal / maxMealK * 100)) : 0;
          var sumM = m.pK + m.fK + m.cK || 1;
          return '<div class="mpt-mrow' + (m.skipped ? ' is-skip' : '') + '">' +
            '<span class="mpt-mn">' + esc(m.name) + '</span>' +
            '<span class="mpt-mbar-w">' +
              (m.kcal > 0
                ? '<span class="mpt-mbar" style="width:' + wPct + '%">' +
                    '<i style="flex:' + (m.pK / sumM).toFixed(3) + ';background:var(--pill-p)"></i>' +
                    '<i style="flex:' + (m.fK / sumM).toFixed(3) + ';background:var(--pill-f)"></i>' +
                    '<i style="flex:' + (m.cK / sumM).toFixed(3) + ';background:var(--pill-c)"></i>' +
                  '</span>'
                : '<span class="mpt-mbar-empty">' + (m.skipped ? 'skipped' : 'empty') + '</span>') +
            '</span>' +
            '<span class="mpt-mk num">' + (m.skipped ? '&mdash;' : m.kcal) + '</span>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>';

    // Move & Recover from real Health Connect / Check-in data only
    var tk = todayKey ? todayKey() : k;
    var daySteps = 0;
    if (k === tk && window.Health && window.Health.todaySteps) {
      daySteps = Number(window.Health.todaySteps()) || 0;
    }
    if (!daySteps && mAmOf && keyDate && dayKey) {
      var nx = keyDate(k);
      nx.setDate(nx.getDate() + 1);
      var nk = dayKey(nx);
      var nextAm = mAmOf(nk);
      if (nextAm && nextAm.sy > 0) daySteps = Number(nextAm.sy) || 0;
    }
    var stepGoal = Number(pr && pr.steps) > 0 ? Number(pr.steps) : 10000;
    var am = mAmOf ? mAmOf(k) : {};
    var sleepHrs = am && am.sl > 0 ? Number(am.sl) : 0;
    var dayW = MWEIGHTS && MWEIGHTS[k] > 0 ? MWEIGHTS[k] : 0;
    var moveTiles = [];
    if (daySteps > 0) {
      moveTiles.push('<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">Steps</span><span class="mpt-tt">' + Math.round(daySteps / stepGoal * 100) + '%</span></div>' +
        '<div class="mpt-tv num"><b>' + daySteps.toLocaleString() + '</b> / ' + stepGoal.toLocaleString() + '</div>' +
      '</div>');
    }
    /* The workout, from Strengthen rather than a tick (Blake, 2026-10-30:
       "Workout lifting day I feel should show some interesting stats from my
       workout today/plan for the day"). Done, it is the session in numbers:
       minutes, sets, the weight moved against the last time that workout
       was done, and the records it set. Not done yet, it is today's planned
       session as the block has it. It takes the grid's full width, because
       a workout is the one tile with more than one number to say. */
    var TR = window.Train;
    var ds = null, plan = null;
    try { ds = TR && TR.dayStats ? TR.dayStats(k) : null; } catch (e) { ds = null; }
    if (!ds && k === tk) {
      try { plan = TR && TR.today ? TR.today() : null; } catch (e) { plan = null; }
      if (plan && (!plan.name || plan.due > 0 || plan.finished || plan.easy)) plan = null;
    }
    if (ds) {
      var volSay = ds.volPct === null ? '' : (ds.volPct > 0 ? '+' : ds.volPct < 0 ? '\u2212' : '') + Math.abs(ds.volPct) + '%';
      moveTiles.push('<div class="mpt-tile mpt-wo" data-mwo="done">' +
        '<div class="mpt-th"><span class="mpt-tn">Workout</span><span class="mpt-tt" style="color:var(--pill-p)">done</span></div>' +
        '<div class="mpt-tv"><b>' + esc(ds.n) + '</b>' + (ds.mins ? ' <span class="mpt-wo-s">' + ds.mins + ' min</span>' : '') + '</div>' +
        '<div class="mpt-wo-stats">' +
          '<span><b class="num">' + ds.sets + '</b><i>sets</i></span>' +
          (volSay ? '<span><b class="num">' + volSay + '</b><i>weight moved vs last</i></span>'
            : '<span><b class="num">' + ds.vol.toLocaleString() + '</b><i>' + ds.u + ' moved</i></span>') +
          '<span><b class="num">' + ds.recs + '</b><i>' + (ds.recs === 1 ? 'record' : 'records') + '</i></span>' +
        '</div>' +
        (ds.top ? '<div class="mpt-wo-s">Best: ' + esc(ds.top.n) + ', est. max ' + ds.top.e1 + ' ' + ds.u + '</div>' : '') +
      '</div>');
    } else if (plan) {
      var lifts = plan.lifts || [];
      moveTiles.push('<div class="mpt-tile mpt-wo" data-mwo="plan">' +
        '<div class="mpt-th"><span class="mpt-tn">Workout</span><span class="mpt-tt" style="color:var(--muted)">planned</span></div>' +
        '<div class="mpt-tv"><b>' + esc(plan.name) + '</b>' + (plan.mins ? ' <span class="mpt-wo-s">~' + plan.mins + ' min</span>' : '') + '</div>' +
        '<div class="mpt-wo-s">' + (plan.week ? esc(plan.week) + ' \u00b7 ' : '') + lifts.length + (lifts.length === 1 ? ' lift' : ' lifts') + '</div>' +
        (lifts.length ? '<ul class="mpt-wo-l">' + lifts.slice(0, 3).map(function (l) {
          return '<li><span>' + esc(l.name) + '</span><span class="num">' + esc(l.say) + '</span></li>';
        }).join('') + (lifts.length > 3 ? '<li class="mpt-wo-more">and ' + (lifts.length - 3) + ' more</li>' : '') + '</ul>' : '') +
      '</div>');
    } else if (train || trained) {
      moveTiles.push('<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">Workout</span><span class="mpt-tt" style="color:' + (trained ? 'var(--pill-p)' : 'var(--muted)') + '">' + (trained ? 'logged' : 'planned') + '</span></div>' +
        '<div class="mpt-tv"><b>' + (trained ? 'Strength &check;' : 'Lifting day') + '</b></div>' +
      '</div>');
    }
    /* What the watch knows beyond steps and sleep (src/healthdata.js,
       2026-10-30): how recovered you are this morning, the night's stages,
       the calories the watch saw you burn moving, workouts it recorded that
       Strengthen did not (golf), and body fat when a scale measures it. */
    var HD = window.HealthData;
    var hd = HD ? HD.day(k) : {};
    var hm = function (m) { var h = Math.floor(m / 60), r = Math.round(m % 60); return h ? h + 'h' + (r ? ' ' + r + 'm' : '') : r + 'm'; };
    var rec = HD ? HD.recovery(k, sleepHrs) : null;
    if (rec && (typeof hd.rhr === 'number' || typeof hd.hrv === 'number')) {
      var rCol = rec.level === 'good' ? 'var(--pill-p)' : rec.level === 'fair' ? 'var(--pill-amber)' : 'var(--pill-fire)';
      moveTiles.push('<div class="mpt-tile mpt-wo" data-mrec="' + rec.level + '">' +
        '<div class="mpt-th"><span class="mpt-tn">Recovery</span><span class="mpt-tt" style="color:' + rCol + '">' + esc(rec.word.toLowerCase()) + '</span></div>' +
        '<div class="mpt-wo-s">' + esc(rec.why.join(' \u00b7 ')) + '</div>' +
      '</div>');
    }
    (HD ? HD.sessions(k) : []).forEach(function (e) {
      moveTiles.push('<div class="mpt-tile mpt-wo" data-mwatch="1">' +
        '<div class="mpt-th"><span class="mpt-tn">' + esc(e.type) + '</span><span class="mpt-tt">watch</span></div>' +
        '<div class="mpt-tv"><b>' + (e.title && e.title !== e.type ? esc(e.title) + '</b> <span class="mpt-wo-s">' + hm(e.min) + '</span>' : hm(e.min) + '</b>') + '</div>' +
        '<div class="mpt-wo-s">' + [
          e.hrAvg ? 'avg ' + e.hrAvg + ' bpm' + (e.hrMax ? ', peak ' + e.hrMax : '') : '',
          e.kcal ? e.kcal.toLocaleString() + ' kcal' : '',
          e.distM ? (Math.round(e.distM / 160.934) / 10) + ' mi' : ''
        ].filter(Boolean).join(' \u00b7 ') + '</div>' +
      '</div>');
    });
    if (sleepHrs > 0) {
      var sH = Math.floor(sleepHrs);
      var sM = Math.round((sleepHrs - sH) * 60);
      var stg = hd.sleepStages || null;
      moveTiles.push('<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">Sleep</span></div>' +
        '<div class="mpt-tv num"><b>' + sH + 'h' + (sM ? ' ' + sM + 'm' : '') + '</b></div>' +
        (stg && (stg.deep || stg.rem) ? '<div class="mpt-wo-s">' + [
          stg.deep ? 'deep ' + hm(stg.deep) : '', stg.rem ? 'REM ' + hm(stg.rem) : ''
        ].filter(Boolean).join(' \u00b7 ') + '</div>' : '') +
      '</div>');
    }
    if (hd.actKcal > 0) {
      moveTiles.push('<div class="mpt-tile" data-mact="1">' +
        '<div class="mpt-th"><span class="mpt-tn">Active</span><span class="mpt-tt">watch</span></div>' +
        '<div class="mpt-tv num"><b>' + Math.round(hd.actKcal).toLocaleString() + '</b> kcal</div>' +
        (hd.distM > 0 ? '<div class="mpt-wo-s">' + (Math.round(hd.distM / 160.934) / 10) + ' mi</div>' : '') +
      '</div>');
    }
    if (dayW > 0 && mWShow && mWUnit) {
      moveTiles.push('<div class="mpt-tile">' +
        '<div class="mpt-th"><span class="mpt-tn">Weight</span></div>' +
        '<div class="mpt-tv num"><b>' + esc(mWShow(dayW)) + ' ' + esc(mWUnit()) + '</b></div>' +
        (hd.bodyFat > 0 ? '<div class="mpt-wo-s">' + hd.bodyFat + '% body fat</div>' : '') +
      '</div>');
    }
    /* The full-width tiles first, so a lone half tile never leaves a hole
       beside a wide one; the halves pair up underneath. */
    moveTiles = moveTiles.filter(function (t) { return t.indexOf('mpt-wo') > 0; })
      .concat(moveTiles.filter(function (t) { return t.indexOf('mpt-wo') < 0; }));
    var moveSection = moveTiles.length
      ? '<div class="mpt-sec">' +
          '<div class="mpt-sh">MOVE &amp; RECOVER</div>' +
          '<div class="mpt-grid">' + moveTiles.join('') + '</div>' +
        '</div>'
      : '';

    return '<div class="mpill-tray" id="macroPillTray" role="region" aria-label="Selected day detail">' +
      '<div class="mpt-hero">' +
        '<div class="mpt-bigpill" aria-hidden="true">' +
          bigDots +
          '<div class="mpt-bigwell"><div class="mpt-bigfill" style="height:' + fillPct + '%;' + fillBg + '"></div></div>' +
          '<div class="mpt-bigicos">' +
            '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="' + fibStyle + '"><path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/></svg>' +
            '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="' + saltStyle + '"><rect x="3" y="3" width="18" height="18" rx="2.5"/><text x="12" y="15.6" text-anchor="middle" font-size="9.5" font-weight="800" stroke="none" fill="currentColor">Na</text><text x="6" y="8.4" font-size="4.6" font-weight="700" stroke="none" fill="currentColor">11</text></svg>' +
            '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="' + gymStyle + '"><path d="M3 12h18M6 8v8M18 8v8M3 10v4M21 10v4"/></svg>' +
          '</div>' +
        '</div>' +
        '<div class="mpt-bal">' +
          '<div class="mpt-sh">ENERGY BALANCE</div>' +
          '<div class="mpt-bal3">' +
            '<div><div class="mpt-bv num">' + eatenKcal.toLocaleString() + '</div><div class="mpt-bl">eaten</div></div>' +
            '<div><div class="mpt-bv num">' + estBurn.toLocaleString() + '</div><div class="mpt-bl">burned &middot; est.</div></div>' +
            '<div><div class="mpt-bv num" style="color:' + (netKcal <= 0 ? 'var(--pill-p)' : 'var(--pill-fire)') + '">&approx; ' + netStr + '</div><div class="mpt-bl">' + (judged ? 'net' : 'net so far') + '</div></div>' +
          '</div>' +
          '<div class="mpt-bl">Macro split &middot; actual vs target</div>' +
          '<div class="mpt-split-act">' +
            '<i style="flex:' + Math.max(1, actPK) + ';background:' + (vP === 'over' ? 'var(--pill-fire)' : 'var(--pill-p)') + '"></i>' +
            '<i style="flex:' + Math.max(1, actFK) + ';background:' + (vF === 'over' ? 'var(--pill-fire)' : 'var(--pill-f)') + '"></i>' +
            '<i style="flex:' + Math.max(1, actCK) + ';background:' + (vC === 'over' ? 'var(--pill-fire)' : 'var(--pill-c)') + '"></i>' +
          '</div>' +
          '<div class="mpt-split-tgt">' +
            '<i style="flex:' + tgtPK + ';background:var(--pill-p)"></i>' +
            '<i style="flex:' + tgtFK + ';background:var(--pill-f)"></i>' +
            '<i style="flex:' + tgtCK + ';background:var(--pill-c)"></i>' +
          '</div>' +
          '<div class="mpt-split-leg num">' +
            '<span style="color:var(--pill-p)">P ' + pPct + '%' + (vP === 'over' ? ' &middot; over' : '') + '</span>' +
            '<span style="color:' + (vF === 'over' ? 'var(--pill-fire)' : 'var(--pill-f)') + '">F ' + fPct + '%' + (vF === 'over' ? ' &middot; over' : '') + '</span>' +
            '<span style="color:' + (vC === 'over' ? 'var(--pill-fire)' : 'var(--pill-c)') + '">C ' + cPct + '%' + (vC === 'over' ? ' &middot; over' : '') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="mpt-sec">' +
        '<div class="mpt-sh">FUEL DETAIL</div>' +
        '<div class="mpt-grid">' + fuelHTML + '</div>' +
      '</div>' +
      mealsSection +
      moveSection +
    '</div>';
  }

  /* The top of the line for somebody who has set no goals: what they have
     eaten, counted, and the way to set some where "This week" will be. It was
     the sentence the cards have, "Set a goal...", over a week of empty
     capsules, with "Craft my plan" the one big button under that, so the first
     thing a new person was asked for was a form. Logging needs none of it.
     From the mockup Blake said "Go" to (2026-12): log first, goals can wait. */
  function soFar(day) {
    var k = mViewKey(), ahead = k > todayKey(), tot = mTotals(day), used = ahead ? tot.all : tot.eaten;
    var plan = k === todayKey() ? Math.round(tot.all.kcal - tot.eaten.kcal) : 0, kc = Math.round(used.kcal).toLocaleString();
    var of = [['p', 'Protein'], ['f', 'Fat'], ['c', 'Carbs']].map(function (m) { return [m[0], m[1], Math.round(used[m[0]] || 0)]; });
    return {
      head: '', foot: '', limits: '', pills: '',
      left: '<section class="mleft mleft-so" aria-label="' + (ahead ? 'What is planned' : 'What you have eaten') + '">' +
          '<div class="mleft-k"><b class="serif num">' + kc + '</b>' +
            '<span class="mleft-kt">' + (ahead ? 'calories planned' : k < todayKey() ? 'calories' : 'calories so far') +
              (plan > 0 ? '<small class="num"> \u00b7 <span class="tl-ah">' + plan.toLocaleString() + ' planned</span></small>' : '') + '</span>' +
            '<button type="button" class="mleft-wk" data-mgoals="1">Set my goals</button></div>' +
          '<div class="mleft-rows">' + of.map(function (m) {
            return '<div class="mleft-row" data-mleft="' + m[0] + '"><span class="mleft-rl"><span class="mleft-rk mb-' + m[0] + '">' + m[1] + '</span>' +
              '<span class="mleft-rv num"><b>' + m[2] + '</b> g</span></span></div>';
          }).join('') + '</div>' +
        '</section>',
      slim: '<span class="tl-sl"><b class="num">' + kc + '</b> kcal</span>' + of.map(function (m) {
        return '<span class="tl-sl"><i class="mb-' + m[0] + '">' + m[1] + '</i> <b class="num">' + m[2] + '</b></span>'; }).join('')
    };
  }

  /* Two pieces of the same readout, because they live in two boxes: the bars
     are inside the part of the card that folds away, and the pills are what
     it folds into, outside it. They are built together because they are the
     same six numbers and neither is worth computing twice. */
  function macroFootHTML(day, targets, slots) {
    /* The one sentence this tab never had.
     *
       Driven cold, every other tab in the app explains itself when it is
       empty — Plan says what a week is for, List says where its lines come
       from, Pantry says what the storehouse carries. My Day said "Craft your
       plan." here and "No plan yet. [Craft my plan]" a hundred pixels below,
       which is the same instruction twice and an explanation none. It is also
       the tab with the steepest ideas in it.
     *
       So: what this is, and what happens first. The second prompt goes — the
       card below carries the button, and the bottom bar's own button is now
       the third and loudest way in. */
    if (!targets.p && !targets.f && !targets.c) {
      if (mTlOn()) return soFar(day);
      /* `limits` spelled out rather than left off: the caller assigns it to
         innerHTML, and a missing key there writes the word "undefined"
         across the card. */
      return { head: '', foot: '<div class="macro-none">' +
        '<b>This is your day.</b> Set a goal — lose, hold or gain — and Nourish ' +
        'works out what to eat, drafts a day from the recipes you like, and ' +
        'keeps count as you tick things off.</div>', limits: '', pills: '' };
    }
    var tot = mTotals(day);
    var asm = mAssumed(day, targets, slots);

    /* Four bars, not three dials and a bar underneath. Calories are the
       fourth line of the same budget, and reading them off a different shape
       in a different place made the day two readouts instead of one.
     *
     * Colour says WHERE YOU STAND and shade says HOW MUCH IS ALREADY EATEN:
     *
     *   solid    eaten
     *   pale     planned, not yet eaten
     *   hatched  assumed, because that meal is still empty
     *   grey     nothing has claimed it
     *
     * ochre under target, green landed in the band, red past it. Protein's
     * band runs to 110% because protein is the one macro a cut wants you to
     * overshoot; fat and carbs turn at the line, and calories get two per
     * cent of rounding grace. The fit scorer has always judged them that way
     * and the readout must not contradict the thing filling the day. */
    /* Calories get the flame, not a fourth letter: P, F and C are the three
       things food is made of and the flame is what the three add up to. The
       row names itself "Calories" in words to a reader either way.
     *
       And calories are not the fourth of four equal lines. They are the
       headline \u2014 the one figure the day is steered by, and the sum the other
       three are components of. Four identical bars said the opposite: that
       protein and the whole day's energy are the same rank of fact. So the
       flame takes the top of the card at display size with a bar the full
       width of it, and P, F and C sit under it as three columns of one
       height. Same four numbers, in the shape of what they are. */
    var ROWS = [['kcal', '\uD83D\uDD25', 'Calories', ''], ['p', 'P', 'Protein', ' g'],
      ['f', 'F', 'Fat', ' g'], ['c', 'C', 'Carbs', ' g']];
    var tK = kcalOf(targets);
    /* What is left of each, signed: under is negative, over is positive. It
       is the one figure that adds the assumption in \u2014 an empty meal counted
       at its share \u2014 because "how far off will the day land" is the question
       it answers, where the bar's own number answers "what is on it". */
    var left = {};
    ROWS.forEach(function (row) {
      var m = row[0];
      var target = m === 'kcal' ? tK : targets[m];
      left[m] = Math.round((m === 'kcal' ? tot.all.kcal : tot.all[m]) + asm[m] - target);
    });
    function signed(v) { return (v > 0 ? '+' : '') + v; }
    function sign(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : 'nil'; }
    /* Each row's verdict and how full it is, kept as the bars are built so the
       folded pills can wear the same two. Folding the card must not change
       what the day is said to be — the pills are the same reading, a line
       high, not a second opinion. */
    var barState = {}, barPct = {};
    var barHTML = {};
    ROWS.forEach(function (row) {
      var m = row[0];
      var target = Math.max(1, m === 'kcal' ? tK : targets[m]);
      var ate = m === 'kcal' ? tot.eaten.kcal : tot.eaten[m];
      var plan = m === 'kcal' ? tot.all.kcal : tot.all[m];
      /* The number is what is ACTUALLY on the day; the hatched band beside it
         is what an empty meal is assumed to become. Adding the assumption
         into the figure made "how much have I got" unanswerable — you could
         not tell food from expectation. The delta below is where the two are
         added up, because that is the question it answers. */
      var full = Math.round(plan);
      /* And the colour follows that same number, not the assumption. A bar
         reading 0 / 180 has no business being green because four empty meals
         are expected to cover it — the state must describe the bar you are
         looking at. The assumption is the delta's job, and only the delta's. */
      var pct = 100 * plan / target;
      /* A band, not a line. The old rule turned red the moment a macro
         crossed its target by anything at all — two grams of fat on a
         sixty-one gram target drew the same alarm as being a quarter over on
         carbohydrate, which is not what either of those days is. Ten grams
         either side of a macro counts as landing on it; calories get
         MKCAL_OVER's six and a half per cent (it was three here once, and
         two before that), because ten calories is a rounding error rather
         than a tolerance.
       *
         Protein keeps its wider ceiling on top of that: it is the one macro
         a cut wants you to overshoot, so it holds on target to 110%. */
      /* Off the same constant as the verdict below it, or it quietly puts back
         the bug it is sitting above: at 3% a day at 102.5% of target counted as
         near and so drew green, while the strip — over at 2% — had already
         called it over. One threshold has to mean one threshold. */
      /* The rule lives in mVerdict now, where the summary sheet reads it too.
         It was written out here once and three other ways elsewhere, and a
         day at 105.5% was on the bar, "close" on the strip, and a red ring
         on the sheet — one question, three answers. */
      var state = mVerdict(m, plan, target);
      barState[m] = state;
      barPct[m] = Math.min(100, pct);
      var wAte = Math.min(100, 100 * ate / target);
      var wPlan = Math.min(100 - wAte, 100 * (plan - ate) / target);
      var num = '<span class="mb-num"><b>' + (m === 'kcal' ? full.toLocaleString() : full) +
        '</b> / ' + (m === 'kcal' ? tK.toLocaleString() + ' kcal' : targets[m] + esc(row[3])) +
        '</span>';
      /* The figures go INSIDE the bar, and the fill is the whole pill.
       *
         Blake's layout. The bar used to be a stripe under a caption, which
         gave the fill whatever width the numbers beside it did not want; as
         the pill it gets the entire card and reads as a quantity rather than
         as decoration under a line of text.
       *
         The words are drawn TWICE — once in ink and once in paper, the paper
         copy clipped at exactly the eaten edge — which is the only way a
         figure sitting on a partial fill stays legible at both ends. Clipped
         at `wAte` rather than at the end of the whole fill, because the
         planned band and the assumed hatching are both pale and ink is what
         reads on those.
       *
         Two bands, not three. Solid is eaten, pale is planned — food and
         intention, which are both things you have actually put on the day.
         The third used to hatch in what an EMPTY meal is assumed to become,
         and Blake, on the new pills: "I don't need the hash lines when
         blank. Just blank is fine." He is right that it was loud: on a
         morning it covered most of four bars, and it is the one band you
         cannot act on — there is nothing on that meal to nudge.
       *
         The assumption itself has not gone anywhere. It still lands in the
         delta, which is what the pills at the top of the day print, so an
         untouched day still says +316 rather than 600 short. See the note on
         `left` above: that figure is what the DAY will come to, and this bar
         is what is on it. */
      var words = '<span class="mb-k mb-' + m + '" aria-hidden="true">' + row[1] + '</span>' + num;
      var track = '<span class="mb-track" style="--f:' + wAte.toFixed(1) + '%">' +
          '<i class="mb-ate" style="width:' + wAte.toFixed(1) + '%"></i>' +
          '<i class="mb-plan" style="width:' + wPlan.toFixed(1) + '%"></i>' +
          '<span class="mb-w">' + words + '</span>' +
          '<span class="mb-w mb-on" aria-hidden="true">' + words + '</span>' +
        '</span>';
      /* What is left of the line, signed. It used to be printed beside every
         bar; three columns have no room for a third figure at a width a
         phone actually is, and the pills carry the same number visibly a
         line higher. So it stays in the markup, spoken rather than printed —
         which is also what keeps a reader who cannot see the fill told how
         far off the day is. */
      /* Said the way it reads: "495 to go", "+36 over". The minus stayed in
         the "to go" branch, so a screen reader heard "-495 to go". The signed
         figure rides along as data-d for anything that wants the arithmetic. */
      var delta = '<span class="mb-d ' + sign(left[m]) + ' vis-hidden" data-d="' + left[m] + '"><b>' +
        (left[m] > 0 ? signed(left[m]) : Math.abs(left[m])) + '</b>' + (left[m] > 0 ? ' over' : ' to go') + '</span>';
      var open = '<div class="' + (m === 'kcal' ? 'mhead' : 'mbrow') + ' ' + state +
        '" data-macro="' + m + '" data-state="' + state +
        '" data-eaten="' + Math.round(wAte) + '" data-planned="' +
        Math.round(Math.min(100, 100 * plan / target)) + '">';
      /* One shape for all four now: the pill IS the row. The headline is the
         same pill at display size, which is what keeps calories the headline
         without making them a different kind of object. */
      /* Calories as a ring, the macros stacked beside it. Blake, choosing A
         from the mockup: "I like the macro pills the way they are right now.
         Just stack them on the side of the ring." The ring fills to the
         target in the same two bands the pill had — eaten solid, planned
         pale — and what goes past the target runs on as a thin second lap
         through the middle of the band, ending in a dot, so a day over is
         still read as a full ring plus how far past it went. */
      if (m === 'kcal') {
        var R = 50, CIRC = 2 * Math.PI * R;
        var over = Math.max(0, Math.min(1, plan / target - 1));
        var arcOf = function (cls, from, len, w) {
          /* Always drawn, empty or not: the two bands are the ring's parts,
             and an empty day is a ring with nothing on it yet. */
          return '<circle class="' + cls + '" cx="58" cy="58" r="' + R + '" fill="none" stroke-width="' + w +
            '" stroke-dasharray="' + (len * CIRC / 100).toFixed(1) + ' ' + CIRC.toFixed(1) +
            '" stroke-dashoffset="' + (-from * CIRC / 100).toFixed(1) + '" transform="rotate(-90 58 58)"/>';
        };
        var endA = over * 2 * Math.PI;
        var ring = '<svg class="mring" viewBox="0 0 116 116" aria-hidden="true">' +
          '<circle class="mring-track" cx="58" cy="58" r="' + R + '" fill="none" stroke-width="11"/>' +
          arcOf('mb-ate', 0, wAte, 11) + arcOf('mb-plan', wAte, wPlan, 11) +
          (over > 0 ? arcOf('mring-over', 0, over * 100, 3.5) +
            '<circle class="mring-dot" cx="' + (58 + R * Math.sin(endA)).toFixed(1) + '" cy="' +
            (58 - R * Math.cos(endA)).toFixed(1) + '" r="4"/>' : '') +
          '</svg>';
        /* Just the figure and its target in the middle — no "left" or
           "over". Worked out from what is on the day, it disagreed with the
           folded pill, which counts an empty meal at its share: "969 left"
           over a pill saying 0 (review, 2026-09-28). The ring's arc and its
           second lap already say which side of the target the day is. */
        barHTML[m] = open + ring + '<span class="mring-c">' + num + '</span>' +
          '<span class="vis-hidden">' + row[2] + '</span>' + delta + '</div>';
        return;
      }
      barHTML[m] = open + track +
        '<span class="vis-hidden">' + row[2] + '</span>' + delta + '</div>';
    });
    var bars = '<div class="mdash">' + barHTML.kcal + '<div class="mbars3">' +
      barHTML.p + barHTML.f + barHTML.c + '</div></div>';

    /* A floor and a ceiling, not two more budgets — which is why they are a
       line rather than two more bars. Fibre is what makes a cut survivable
       and we come up short on it most days; sodium is half again over the
       guideline on a day this app fills, and it is also what moves the scale
       overnight without moving any fat. */
    var naCap = 2300;
    var fibFloor = Math.round(tK * 14 / 1000);          // 14 g per 1000 kcal
    var na = Math.round(tot.all.na), fib = Math.round(tot.all.fib);
    /* Fibre NEVER turns red. Over a floor is still good \u2014 there is no such
       thing as too much fibre on a cut \u2014 so the only two states are short
       and met.
     *
       Salt NEVER turns green. Staying under a ceiling is the default, not an
       achievement, so it is quiet until it is within a fifth of the cap,
       then it warns, then it is over. Green there would congratulate you for
       having eaten nothing in particular. */
    var fibState = fib >= fibFloor ? 'met' : 'short';
    var naState = na > naCap ? 'past' : na >= naCap * 0.8 ? 'near' : 'quiet';
    /* And that is the whole argument for why these two are not a row of the
       readout any more.
     *
       They were a pair of bars under the macros, which put five things in a
       column and invited you to read them as five budgets to fill. Salt is
       not a budget. Filling the protein bar is the day going right and
       filling the salt bar is the day going wrong, and drawing both the same
       way, always, in the same stack, is the readout arguing with itself.
     *
       So they are silent. Nothing is drawn while fibre clears its floor and
       salt is nowhere near its ceiling, which is most days and is exactly
       when there is nothing to do about either. When one goes off, one line
       appears and says which and by how much.
     *
       This is the rule the app already keeps a level down: a plate has no
       "on" chip, and the absence of one is what makes a chip mean something.
       A warning that is always on the screen is not a warning, it is
       furniture. */
    var limitLine = function (state, glyph, text, name) {
      return '<div class="mlim ' + state + '" data-lim="' + name + '">' +
        '<span class="mlim-g" aria-hidden="true">' + glyph + '</span>' +
        '<span class="mlim-t">' + text + '</span></div>';
    };
    var micro = '';
    /* A ceiling can be busted at lunch; a floor can only be missed at the
       end. So the two do not warn on the same schedule.
     *
       An empty day is short of fibre by the whole floor, and saying so is
       the most useless sentence this card could carry \u2014 of course it is, you
       have not eaten yet, and the rest of the day is precisely what fixes
       it. A day still carrying an empty meal is the same story less far
       along. So fibre holds its tongue until nothing is being assumed any
       more: every meal has something in it, the day is built, and a
       shortfall is now a finding rather than an unfinished sentence.
     *
       Salt has no such patience. Two thousand milligrams by lunch is worth
       knowing at lunch, while there are still meals left to choose. */
    if (fibState === 'short' && !asm.kcal) {
      micro += limitLine('short', '\uD83C\uDF3E', '<b>' + fib + ' g</b> fibre &middot; ' +
        (fibFloor - fib) + ' short of the floor', 'fib');
    }
    if (naState !== 'quiet') {
      micro += limitLine(naState, '\uD83E\uDDC2', '<b>' + na.toLocaleString() + ' mg</b> salt &middot; ' +
        (naState === 'past' ? 'over' : 'nearing') + ' the ' + naCap.toLocaleString() +
        ' ceiling', 'na');
    }

    /* The same six numbers folded into one row of pills, for when the page
       has scrolled and the bars would be eating the screen. Four signed
       deltas, then fibre and sodium against their floor and ceiling.
       Pressing the row scrolls back up to the bars it stands in for. */
    /* Each pill IS its own bar. Folded, the row used to give the gap and never
       the proportion — minus twenty-four reads the same whether you are five
       per cent off or half a day off, and four pills all reading "under" in
       the same grey say nothing about which one still has a third of the day
       in it.
     *
       There is no room to draw a bar beside the number: six of these only
       just fit a 375-wide phone. But a pill is already a rounded box with a
       background, so it does not need one drawn inside it — it fills left to
       right instead, and costs nothing. The fill is the PALE tone the open
       bars use for planned-not-eaten, because a solid one would win the
       contrast fight against the number sitting on it; and it stops at full,
       so over target fills the pill and lets the figure carry the overshoot,
       which is the rule the bars already follow.
     *
       Verdict and fill both come from the row above, so folding the card
       cannot change what the day is said to be.
     *
       And the denominators go. The fill says the proportion now, so "/2300"
       says it a second time — and dropping it is what buys every pill the
       same width, which is the point: six fills only compare by eye if the
       boxes match. The open bars keep both numbers. */
    var fillPill = function (cls, tone, pct, body) {
      return mFillPill('mpill ' + cls, tone, pct, body);
    };
    var TONE = MPILL_TONE;
    var pills = ROWS.map(function (row) {
      var m = row[0];
      return fillPill(sign(left[m]), TONE[barState[m]] || TONE.under, barPct[m] || 0,
        '<span class="mb-' + m + '">' + row[1] + '</span><b>' + signed(left[m]) + '</b>');
    }).join('') +
      fillPill('mpill-m ' + fibState, TONE[fibState], Math.min(100, 100 * fib / fibFloor),
        '🌾<b>' + fib + '</b>') +
      /* no thousands separator: the comma is four pixels, and four pixels is
         the difference between six pills fitting a 375-wide phone and a
         clipped sixth one, which reads as a bug */
      fillPill('mpill-m ' + naState, TONE[naState], Math.min(100, 100 * na / naCap),
        '🧂<b>' + na + '</b>');

    /* The bars are the door to their own history. Tapping the summary to see
       the detail costs no navigation and puts the two in the same place. */
    var vk = mViewKey ? mViewKey() : (todayKey ? todayKey() : '');
    var prHyd = mReadProfile ? mReadProfile() : {};
    var goalOz = mWaterGoalOz ? mWaterGoalOz(prHyd && prHyd.lb) : 80;
    var waterOz = mWaterOz ? mWaterOz(vk) : 0;
    var waterPct = goalOz > 0 ? Math.max(0, Math.min(100, Math.round(waterOz / goalOz * 100))) : 0;
    var dropFillH = +(20.4 * waterPct / 100).toFixed(2);
    var dropFillY = +(22.5 - dropFillH).toFixed(2);
    var trayOpen = !!S.mPillTrayOpen;
    /* With the day as a line (src/dayline.js), left means left to EAT. Food
       still planned is ahead of you, so it is named beside the number and
       drawn light in the bars, not taken off it: plan the whole day at seven
       and the card used to say 9 calories left with nothing eaten. It is how
       Today has always counted (app.js, `tot.eaten`), so the two tabs agree
       now. A day still to come has nothing eaten on it, and there the number
       is what is left to plan. */
    var line = mTlOn(), ahead = vk > todayKey(), past = vk < todayKey();
    var used = line && !ahead ? tot.eaten : tot.all;
    var trayHTML = '';
    if (trayOpen && line && !ahead) {
      // the day's detail opens under that card, so it counts the same food: what was eaten
      var ateDay = {};
      Object.keys(day).forEach(function (sk) { ateDay[sk] = (day[sk] || []).filter(function (it) { return it && it.eaten; }); });
      var ateTot = mTotals(ateDay);
      trayHTML = mPillTrayHTML(vk, ateDay, targets, slots, ateTot, tK, Math.round(ateTot.all.fib), fibFloor, Math.round(ateTot.all.na), naCap, waterOz, goalOz);
    } else if (trayOpen) trayHTML = mPillTrayHTML(vk, day, targets, slots, tot, tK, fib, fibFloor, na, naCap, waterOz, goalOz);
    var fullKcal = Math.round(used.kcal);
    var goalKcal = Math.round(tK);
    var remKcal = goalKcal - fullKcal;
    var remTx = remKcal >= 0
      ? remKcal.toLocaleString() + ' left'
      : Math.abs(remKcal).toLocaleString() + ' over';
    var remCls = remKcal < 0 ? ' over' : '';
    /* The calories and the filling water droplet on the right side of the
       day's box in the head row (index.html, #macroSum). Blake, 2026-10-30:
       "move the new water icon and the 22/100 oz text into a single water
       droplet pill that just shows me the percentage by fill on the right
       side of the 774/1,413 kcal text... pure fill. no text."
       Step 1e adds a compact highlighted "N left / over" badge right beside
       current / goal so you see both at a glance without opening the tray. */
    var dropSVG = '<svg class="mpillwk-drop" width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        '<defs>' +
          '<clipPath id="mHeadDropClip"><path d="M12 2.1C8 7.2 4.6 10.9 4.6 15.1a7.4 7.4 0 0 0 14.8 0C19.4 10.9 16 7.2 12 2.1z"/></clipPath>' +
          '<linearGradient id="mHeadDropGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#60a5fa"/></linearGradient>' +
        '</defs>' +
        '<path class="mpillwk-drop-well" d="M12 2.1C8 7.2 4.6 10.9 4.6 15.1a7.4 7.4 0 0 0 14.8 0C19.4 10.9 16 7.2 12 2.1z"/>' +
        '<rect class="mpillwk-drop-fill" clip-path="url(#mHeadDropClip)" x="3" y="' + dropFillY + '" width="18" height="' + (dropFillH + 2).toFixed(2) + '" fill="url(#mHeadDropGrad)"/>' +
        (waterPct > 3 && waterPct < 98 ? '<line clip-path="url(#mHeadDropClip)" x1="4" y1="' + dropFillY + '" x2="20" y2="' + dropFillY + '" stroke="#93c5fd" stroke-width="1" stroke-opacity="0.85"/>' : '') +
        '<path class="mpillwk-drop-rim" d="M12 2.1C8 7.2 4.6 10.9 4.6 15.1a7.4 7.4 0 0 0 14.8 0C19.4 10.9 16 7.2 12 2.1z" fill="none"/>' +
      '</svg>';
    var headBar = '<button type="button" class="mpillwk-hbtn" id="macroTrayHead" data-mpilltray="toggle" aria-expanded="' + (trayOpen ? 'true' : 'false') + '" aria-label="' + fullKcal.toLocaleString() + ' of ' + goalKcal.toLocaleString() + ' calories (' + remTx + '), ' + waterOz + ' of ' + goalOz + ' oz water (' + waterPct + '%). ' + (trayOpen ? 'Collapse day detail' : 'Open day detail') + '">' +
        '<span class="mpillwk-main">' +
          '<span class="mpillwk-k"><b class="serif num">' + fullKcal.toLocaleString() + '</b><span class="mpillwk-kt"> / ' + goalKcal.toLocaleString() + '<span class="mpillwk-ku"> kcal</span></span></span>' +
          '<span class="mpillwk-rem num' + remCls + '" data-rem="' + remKcal + '">' + remTx + '</span>' +
        '</span>' +
        '<span class="mpillwk-w' + (waterPct >= 100 ? ' is-full' : '') + '" role="button" tabindex="0" data-hydmodal="open" data-water-pct="' + waterPct + '" title="' + waterOz + ' / ' + goalOz + ' oz (' + waterPct + '%) — Water &amp; Drinks" aria-label="Water and Drinks, ' + waterOz + ' of ' + goalOz + ' oz (' + waterPct + '%)">' + dropSVG + '<span class="vis-hidden">' + waterOz + ' / ' + goalOz + ' oz</span></span>' +
      '</button>';
    /* There was a "Tap for day's detail" button here, a 44-pixel row of its
       own. Blake (2026-10-30): "I want to be able to tap and see the day's
       detail but I don't know if I need that word right there cuz it's
       taking up space." The kcal row above (#macroTrayHead) and the day's
       own pill on the strip both open the tray, so the words went and the
       row went with them; the head button keeps the aria-expanded and the
       label a listener needs. */
    var footHint = '<div class="mpillwk-a11y">' + bars + '</div>' +
    trayHTML;

    /* What's left, big (redesign 1g). Blake, 2026-11-20, asked what he looks
       at first when Eat opens, the week of capsules or how much is left:
       "What's left, big". The same arithmetic as the head's "N left" badge
       (target less everything on the day, eaten or still to eat, so the two
       never disagree, the review of 2026-09-28), at display size, then
       protein, fat and carbohydrate the same way, each a bar filled to what
       is on the day with the eaten part darker (the "have / target" figures
       are a tap away, in the day's tray). The week strip under it
       folds behind "This week" (src/myday.js) instead of leading the screen. */
    var leftRow = function (m, label) {
      var tg = Math.max(1, Math.round(targets[m] || 0)), have = tot.all[m] || 0, ate = tot.eaten[m] || 0;
      // rounded the way the day's detail rounds it, so 90.5 g is not 140 left here and 139 there
      var lft = line ? tg - Math.round(used[m] || 0) : Math.round(tg - have);
      return '<div class="mleft-row" data-mleft="' + m + '">' +
        '<span class="mleft-rl"><span class="mleft-rk mb-' + m + '">' + label + '</span>' +
          '<span class="mleft-rv num' + (lft < 0 ? ' over' : '') + '"><b>' + Math.abs(lft) + '</b> g ' + (lft < 0 ? 'over' : line && past ? 'under' : 'left') + '</span></span>' +
        '<span class="mleft-tr mb-' + m + '" aria-hidden="true">' +
          '<i class="mleft-pl" style="width:' + Math.min(100, Math.round(100 * have / tg)) + '%"></i>' +
          '<i class="mleft-at" style="width:' + Math.min(100, Math.round(100 * ate / tg)) + '%"></i></span>' +
      '</div>';
    };
    /* Folded unless he opened it on this phone: a reading of the screen, not
       of the day, so it stays here (sh.) and never goes to the account. */
    var weekOpen = false;
    try { weekOpen = localStorage.getItem('sh.mweek') === '1'; } catch (e) { /* no storage: folded */ }
    var kLeft = goalKcal - Math.round(used.kcal), kPlan = line && !ahead && !past ? Math.round(tot.all.kcal - tot.eaten.kcal) : 0;
    var kSay = kLeft < 0 ? 'calories over' : !line ? 'calories left' : past ? 'calories under' : ahead ? 'calories left to plan' : 'calories left';
    var leftHTML = '<section class="mleft" aria-label="What is left today">' +
        // the line's head has no "N of N kcal" button, so the card itself is the door to the day's detail
        (line ? '<button type="button" class="tl-det" data-mpilltray="toggle" aria-expanded="' + (trayOpen ? 'true' : 'false') + '" aria-label="' + (trayOpen ? 'Close day detail' : 'Open day detail') + '"></button>' : '') +
        '<div class="mleft-k"><b class="serif num' + (kLeft < 0 ? ' over' : '') + '">' + Math.abs(kLeft).toLocaleString() + '</b>' +
          '<span class="mleft-kt">' + kSay + '<small class="num"> of ' + goalKcal.toLocaleString() + (kPlan > 0 ? ' \u00b7 <span class="tl-ah">' + kPlan.toLocaleString() + ' planned</span>' : '') + '</small></span>' +
          '<button type="button" class="mleft-wk" data-mweekfold="1" aria-expanded="' + weekOpen + '" aria-controls="macroWeek">This week<svg viewBox="0 0 12 12" aria-hidden="true"><path d="' + (weekOpen ? 'M2.5 7.5 6 4l3.5 3.5' : 'M2.5 4.5 6 8l3.5-3.5') + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '</div>' +
        '<div class="mleft-rows">' + leftRow('p', 'Protein') + leftRow('f', 'Fat') + leftRow('c', 'Carbs') + '</div>' +
      '</section>';
    /* The same four, a line high, for when the card has scrolled away
       (#macroSlim, src/dayline.js). */
    var slim = !line ? '' : '<span class="tl-sl"><b class="num">' + Math.abs(kLeft).toLocaleString() + '</b> ' + kSay.replace('calories ', '') + '</span>' +
      [['p', 'Protein'], ['f', 'Fat'], ['c', 'Carbs']].map(function (m) {
        var v = Math.max(1, Math.round(targets[m[0]] || 0)) - Math.round(used[m[0]] || 0);
        return '<span class="tl-sl"><i class="mb-' + m[0] + '">' + m[1] + '</i> <b class="num">' + (v < 0 ? '+' : '') + Math.abs(v) + '</b></span>';
      }).join('');
    return {
      head: headBar,
      slim: slim,
      foot: footHint,
      left: leftHTML,
      /* Handed back separately, because the element it goes into is static
         markup in the page. A live region has to be on the page and watched
         BEFORE it gains content; building it here would mean a new region
         every redraw, and a screen reader announcing none of them. */
      limits: micro,
      pills: pills
    };
  }

  return { mOpenTargets: mOpenTargets, macroFootHTML: macroFootHTML };
};
