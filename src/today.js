/* Today: the one screen a busy person opens.
 *
 * Blake, on who the app is for: "a heavy user who loves to track food and eat
 * clean and workout... and a busy mom wanting to eat well, and get a simple
 * workout in... and anyone in between." Everything this screen shows already
 * lives somewhere else (tonight's dinner in Plan, the day in Nourish, the next
 * session in Strengthen, the list in Shop) and each card is a door into the
 * full tab. It keeps no data and writes none but one mark, the day tonight's
 * dinner was cooked (Store.cooked, the household's): it reads window.Hive.today() and
 * window.Train.today(), and its buttons call the same functions the full
 * tabs do.
 *
 * Ordered by the clock: before two in the afternoon the day ahead (food, then
 * the workout), from two on the evening (tonight's dinner first). One main
 * button, on the first card; every other one is a plain button.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  var ICON = {
    tonight: '<path d="M7 3v7a2 2 0 0 0 4 0V3"/><path d="M9 12v9"/><path d="M17 3c-1.8 1.2-2.6 3.4-2.6 6.2 0 2.2.9 3.6 2.6 3.8V21"/>',
    eating: '<path d="M5 20c0-8.5 6-15 15-15 0 9-6.5 15-14 15H5z"/><path d="M5 20l8-8"/>',
    workout: '<path d="M6.5 7v10"/><path d="M3.5 9.5v5"/><path d="M17.5 7v10"/><path d="M20.5 9.5v5"/><path d="M6.5 12h11"/>',
    shop: '<path d="M3 4h2.2l2.3 10.5h10.3l2-7.5H6.4"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>',
    week: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    swap: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v5h-5"/>',
    scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 9.5a5 5 0 0 1 7 0"/><path d="M12 9.5l1.4-1.8"/>'
  };
  function icon(k, cls) {
    return '<svg class="' + (cls || 'td-ic') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>';
  }

  /* A card: its label as a heading (the screen reader's list of headings is
     the list of cards), a line of its own on the right, then the body. */
  /* `go` makes the whole card a door to its tab: a tap anywhere on it that
     is not one of its own buttons goes there, and the corner says where. */
  var TAB = { macros: 'Eat', train: 'Train', plan: 'Cook', list: 'List' };
  var weighOdd = null, weighErr = '';
  function card(key, label, body, meta, go, done) {
    return '<section class="td-card' + (go ? ' td-go' : '') + (done ? ' td-fin' : '') + '" data-card="' + key + '"' +
        (go ? ' data-go="' + go + '"' : '') + ' aria-labelledby="td-' + key + '">' +
      '<div class="td-head"><span class="td-badge">' + (done ? CHECK : icon(key)) + '</span>' +
        '<h2 class="td-label" id="td-' + key + '">' + label + '</h2>' +
        (go ? '<button class="td-tab" data-td="go" data-go="' + go + '">' + TAB[go] + ' <span aria-hidden="true">\u203a</span></button>'
          : meta ? '<span class="td-meta">' + meta + '</span>' : '') + '</div>' +
      body + '</section>';
  }
  var CHECK = '<svg class="td-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function title(t) { return '<h3 class="td-title">' + t + '</h3>'; }
  function note(t) { return '<p class="td-note">' + t + '</p>'; }
  function facts(list) {
    list = list.filter(Boolean);
    return list.length ? '<p class="td-facts">' + list.map(esc).join(' <span aria-hidden="true">·</span> ') + '</p>' : '';
  }
  /* The main button on the first card, a plain one everywhere else. */
  function btn(main, act, label, extra) {
    return '<button class="' + (main ? 'btn-primary' : 'ghost') + ' td-btn" data-td="' + act + '"' + (extra || '') + '>' + label + '</button>';
  }
  function quiet(act, label) { return '<button class="nut-ask" data-td="' + act + '">' + label + '</button>'; }
  function acts(html) { return '<div class="td-acts">' + html + '</div>'; }

  // ---------------------------------------------------------------- tonight
  /* "Cook it" opened the recipe and marked nothing done, so the card asked
     all evening. Cooked it folds the card to one line for the rest of the
     day, as a finished workout's does. It is the household's word now, not
     this phone's: whoever cooked says so, and every phone in the kitchen
     sees "Dinner cooked" (Store.setCooked, kept on the week). Your own plate
     of it is ticked eaten in Nourish, and the sheet asks how it was. */
  function dayKey(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function cookedCard(t) {
    var say = t.rating === 2 ? ' \u00b7 \u2605 loved' : t.rating === 1 ? ' \u00b7 good' : t.rating === -1 ? ' \u00b7 not again' : '';
    return card('tonight', 'Dinner cooked', '<button class="td-doneline td-donebtn" data-td="rate" data-id="' + esc(t.id) + '" data-day="' + esc(t.day) + '">' +
      esc(t.name) + say + '</button>', '', '', true);
  }
  /* Your plate tonight, in the household's dinner: what Nourish has on your
     day for it, or the plate Plan my week works out for your plan. */
  function plateLine(pl) {
    if (!pl) return '';
    var x = pl.x, xs = x === 0.5 ? '\u00bd' : x % 1 === 0.5 ? Math.floor(x) + '\u00bd' : String(Math.round(x * 100) / 100);
    return '<p class="td-plate"><b>Your plate</b><span>' + xs + (x === 1 ? ' serving' : ' servings') + ' \u00b7 ' + fmt(pl.kcal) + ' cal \u00b7 ' + fmt(pl.p) + ' g protein</span></p>';
  }
  /* This morning's weight, first thing: inline 1-tap box before you've
     weighed, plus the header row that opens Nourish's morning sheet
     (sleep, steps, creatine, caffeine, or edit weight). */
  function weighLine(w) {
    if (!w) return '';
    var sub = w.done ? [w.avg ? w.avg + ' ' + w.unit + ' seven-day average' : '', w.week ? w.week + ' this week' : ''].filter(Boolean).join(' \u00b7 ')
      : [w.last ? 'last ' + w.last + ' ' + w.unit : '', w.week ? w.week + ' this week' : ''].filter(Boolean).join(' \u00b7 ');
    /* And the rest of the morning on a line of its own: what the check-in
       under the box was told (sleep, steps, creatine, caffeine). Done still
       means weighed — a morning off the scale must not wear a tick for
       having said how it slept, and a morning on it is not nagged into
       grey for the steps. Only sleep is asked after once you have weighed,
       because it is the one Review leans on hardest. */
    var am = w.am || (w.done && !w.slept ? 'How did you sleep?' : '');
    var row = '<button class="td-weigh' + (w.done ? ' done' : '') + '" data-td="weigh">' +
      '<span class="td-wbadge" aria-hidden="true">' + (w.done ? CHECK.replace('td-ic', 'td-fic') : icon('scale')) + '</span>' +
      '<span class="td-wt"><b>' + (w.done ? 'Weighed in \u00b7 ' + w.now + ' ' + w.unit : 'Weigh in') + '</b>' + (sub ? '<small>' + sub + '</small>' : '') +
        (am ? '<small class="td-am">' + esc(am) + '</small>' : '') + '</span>' +
      '<i aria-hidden="true">\u203a</i></button>';
    if (w.done) return row;
    var u = w.unit || 'lb';
    var ph = w.last ? String(w.last) : (u === 'kg' ? '85.0' : '185.0');
    var quick = '<form class="td-weigh-quick" data-tdform="weigh">' +
      '<input type="text" class="am-in td-weigh-in" id="tdWeightIn" inputmode="decimal" maxlength="6" autocomplete="off" ' +
        'data-tk="' + esc(w.tk || '') + '" data-unit="' + esc(u) + '" placeholder="' + esc(ph) + '" ' +
        'aria-label="Morning weight in ' + esc(u) + '"' + (weighOdd ? ' value="' + esc(String(weighOdd.v)) + '"' : '') + '>' +
      '<span class="td-weigh-u">' + esc(u) + '</span>' +
      (weighOdd
        ? '<button type="button" class="ghost td-weigh-save" data-td="weighforce">Save ' + esc(String(weighOdd.v)) + ' ' + esc(u) + '</button>'
        : '<button type="submit" class="ghost td-weigh-save" data-td="weighsave">Log weight</button>') +
      (weighOdd && weighOdd.ref ? '<small class="td-weigh-odd" role="status">Far from your ~' + esc(String(weighOdd.ref)) + ' ' + esc(u) + ' average \u2014 tap Save again to confirm.</small>' : '') +
      (weighErr ? '<small class="td-weigh-err" role="alert">' + esc(weighErr) + '</small>' : '') +
    '</form>';
    return row + quick;
  }
  /* ---- the morning ----
   * Blake, 2026-11-01, of the little sleep line under the weigh-in: "tiny and
   * unhelpful… this is a place to really show some cool stuff and it is
   * underwhelming." So the top of Today is one card for the whole morning:
   * the weigh-in as it was, three rings — sleep against eight hours, HRV and
   * resting heart rate against your own thirty-day normal — around one word
   * for how ready you are, the reasons in a sentence, and the week under
   * three of the numbers. The word, not a score out of a hundred: the data
   * says recovered, fair or low, and a number would claim more than that
   * (his choice, asked). The tray of everything else stays a tap away. */
  var READY = { good: ['Ready', 'Ready to train'], fair: ['Easier', 'Go a little easier'], low: ['Rest', 'Take it light today'] };
  function weekKeys(tk, n) {
    var out = [], d = new Date(tk + 'T12:00:00');
    for (var i = n - 1; i >= 0; i--) { var x = new Date(d); x.setDate(d.getDate() - i); out.push(dayKey(x)); }
    return out;
  }
  function sparkSVG(vals, cls) {
    var pts = [];
    vals.forEach(function (v, i) { if (typeof v === 'number' && isFinite(v)) pts.push([i, v]); });
    if (pts.length < 2) return '<span class="td-spk-none"></span>';
    var ys = pts.map(function (q) { return q[1]; }), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    var x = function (i) { return 2 + i * 96 / Math.max(1, vals.length - 1); }, y = function (v) { return 3 + (hi - v) / (hi - lo) * 18; };
    var d = pts.map(function (q, i) { return (i ? 'L' : 'M') + x(q[0]).toFixed(1) + ' ' + y(q[1]).toFixed(1); }).join(' ');
    var last = pts[pts.length - 1];
    return '<svg class="td-spk ' + cls + '" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/>' +
      '<circle cx="' + x(last[0]).toFixed(1) + '" cy="' + y(last[1]).toFixed(1) + '" r="2.4"/></svg>';
  }
  function ringsSVG(rings, word) {
    var size = 124, c = size / 2, out = '';
    rings.forEach(function (r, i) {
      var rad = c - 7 - i * 13, C = 2 * Math.PI * rad, f = Math.max(0.02, Math.min(1, r.f));
      out += '<circle cx="' + c + '" cy="' + c + '" r="' + rad + '" class="td-rg-bg"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + rad + '" class="td-rg ' + r.cls + '" stroke-dasharray="' + (f * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 ' + c + ' ' + c + ')"/>';
    });
    return '<svg class="td-rings" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' + out +
      '<text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle" class="td-rg-word">' + esc(word) + '</text></svg>';
  }
  function morningCard(d) {
    var w = d.weigh, v = d.vitals;
    if (!w && !v) return '';
    var tk = dayKey(d.date), keys = weekKeys(tk, 7), by = {};
    try {
      var pr = window.Hive.progress ? window.Hive.progress(keys[0], tk) : null;
      (pr ? pr.days : []).forEach(function (x) { by[x.k] = x; });
    } catch (e) { by = {}; }
    var HD = window.HealthData, hs = function (f) {
      var m = {};
      try { (HD && HD.series ? HD.series(f, keys[0], tk) : []).forEach(function (p) { m[p.k] = p.v; }); } catch (e) { /* none */ }
      return keys.map(function (k) { return m[k]; });
    };
    var sleepH = v && v.sleepH ? v.sleepH : (by[tk] && by[tk].sl) || null;
    var rings = [];
    if (sleepH) rings.push({ f: sleepH / 8, cls: 'td-rg-sl', k: 'Sleep' });
    if (v && v.hrv !== null && v.hrvNorm) rings.push({ f: v.hrv / v.hrvNorm, cls: 'td-rg-hrv', k: 'HRV' });
    if (v && v.rhr !== null && v.rhrNorm) rings.push({ f: v.rhrNorm / v.rhr, cls: 'td-rg-rhr', k: 'Resting HR' });
    if (rings.length < 3 && v && v.steps) rings.push({ f: v.steps / 8000, cls: 'td-rg-st', k: 'Steps' });
    var lvl = v && v.rec ? v.rec.level : null, rd = lvl ? READY[lvl] : null;
    var why = v && v.rec && v.rec.why && v.rec.why.length ? v.rec.why.join(', ') : '';
    var head = rd ? rd[1] : sleepH ? 'Good morning' : 'Good morning';
    var say = why ? why.charAt(0).toUpperCase() + why.slice(1) + '.' :
      sleepH ? 'Slept ' + slH(sleepH) + '. Connect a watch for heart rate and HRV, and this says how ready you are.' :
      'Weigh in and say how you slept, and this fills in.';
    var hero = rings.length ? '<div class="td-mhero">' + ringsSVG(rings.slice(0, 3), rd ? rd[0] : slH(sleepH || 0)) +
      '<div class="td-mhero-t"><b class="td-ready ' + (lvl || '') + '">' + esc(head) + '</b><span>' + esc(say) + '</span>' +
        '<span class="td-rg-key">' + rings.slice(0, 3).map(function (r) { return '<span><i class="' + r.cls + '"></i>' + esc(r.k) + '</span>'; }).join('') + '</span></div></div>' : '';
    // three numbers with their week: sleep, heart (HRV, else resting HR, else steps), weight
    var tiles = [];
    var slS = keys.map(function (k) { return by[k] && by[k].sl; });
    if (sleepH || slS.some(Boolean)) tiles.push(['Sleep', sleepH ? slH(sleepH) : '—', sparkSVG(slS, 'td-spk-sl')]);
    if (v && v.hrv !== null) tiles.push(['HRV', v.hrv + ' <small>ms</small>', sparkSVG(hs('hrv'), 'td-spk-hrv'), v.hrvNorm ? (v.hrv - v.hrvNorm >= 0 ? '+' : '−') + Math.abs(v.hrv - v.hrvNorm) + ' vs normal' : '']);
    else if (v && v.rhr !== null) tiles.push(['Resting HR', v.rhr + ' <small>bpm</small>', sparkSVG(hs('rhr'), 'td-spk-rhr'), v.rhrNorm ? (v.rhr - v.rhrNorm > 0 ? '+' : '−') + Math.abs(v.rhr - v.rhrNorm) + ' vs normal' : '']);
    else if (v && v.steps) tiles.push(['Steps', fmt(v.steps), sparkSVG(keys.map(function (k) { return by[k] && by[k].sy; }), 'td-spk-st')]);
    var wS = keys.map(function (k) { return by[k] && by[k].w; });
    if (w && (w.done || wS.some(Boolean))) tiles.push(['Weight', w.done ? String(w.now) : w.avg ? String(w.avg) : '—', sparkSVG(wS, 'td-spk-w'), w.week ? w.week + ' this week' : '']);
    var tilesHTML = tiles.length ? '<div class="td-mtiles">' + tiles.map(function (t) {
      return '<div class="td-mtile"><small>' + t[0] + '</small><b>' + t[1] + '</b>' + t[2] + (t[3] ? '<span>' + esc(t[3]) + '</span>' : '') + '</div>';
    }).join('') + '</div>' : '';
    return '<section class="td-morning" aria-label="Your morning">' + weighLine(w) + hero + tilesHTML + vitalsStrip(v) + '</section>';
  }
  function slH(h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { hh++; mm = 0; } return hh + 'h ' + (mm < 10 ? '0' : '') + mm + 'm'; }

  function readFlag(k) {
    try { return localStorage.getItem(k) === '1'; } catch (e) { return false; }
  }
  function writeFlag(k, on) {
    try { if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch (e) { /* private */ }
  }

  function vitalsStrip(v) {
    if (!v) return '';
    var open = readFlag('bsc.tdVitalsOpen');
    var rec = v.rec;
    var lvl = rec ? rec.level : 'fair';
    var badgeWord = rec ? (rec.sleepOnly ? (rec.word + ' (from sleep)') : rec.word) : '';
    var pills = [];
    if (v.fromYesterday) pills.push('Yesterday');
    if (v.rhr !== null) {
      var dr = v.rhrNorm !== null ? v.rhr - v.rhrNorm : 0;
      pills.push('<b>' + v.rhr + '</b> bpm RHR' + (v.rhrNorm !== null && dr !== 0 ? ' (' + (dr > 0 ? '+' : '') + dr + ')' : ''));
    }
    if (v.hrv !== null) {
      var dh = v.hrvNorm !== null ? v.hrv - v.hrvNorm : 0;
      pills.push('<b>' + v.hrv + '</b> ms HRV' + (v.hrvNorm !== null && dh !== 0 ? ' (' + (dh > 0 ? '+' : '') + dh + ')' : ''));
    }
    if (v.sleepH) pills.push('<b>' + (Math.round(v.sleepH * 10) / 10) + 'h</b> sleep');
    if (v.steps) pills.push('<b>' + (v.steps >= 1000 ? (Math.round(v.steps / 100) / 10) + 'k' : fmt(v.steps)) + '</b> steps');
    else if (v.actKcal) pills.push('<b>' + fmt(v.actKcal) + '</b> active cal');
    if (!pills.length && v.spanCount > 0) pills.push('<b>' + v.spanCount + 'd</b> Health Connect history');
    if (!pills.length) return '';

    var tray = '';
    if (open) {
      var st = v.sleepStages;
      var stBar = '';
      if (st) {
        var totM = (st.deep || 0) + (st.rem || 0) + (st.light || 0) + (st.awake || 0);
        if (totM > 0) {
          var fmtM = function (m) { var h = Math.floor(m / 60), r = m % 60; return h > 0 ? h + 'h ' + r + 'm' : r + 'm'; };
          var pDeep = Math.round((st.deep || 0) / totM * 100);
          var pRem = Math.round((st.rem || 0) / totM * 100);
          var pLight = Math.round((st.light || 0) / totM * 100);
          var pAwake = (st.awake || 0) > 0 ? Math.max(1, 100 - pDeep - pRem - pLight) : 0;
          stBar = '<div class="td-vt-block">' +
            '<div class="td-vt-hd"><span>Sleep Architecture' + (v.fromYesterday ? ' (yesterday)' : '') + '</span>' +
              '<span>' + fmtM((st.deep || 0) + (st.rem || 0) + (st.light || 0)) + ' asleep</span></div>' +
            '<div class="td-stage-bar" role="img" aria-label="Sleep stages breakdown">' +
              (pDeep > 0 ? '<i class="st-deep" style="width:' + pDeep + '%"></i>' : '') +
              (pRem > 0 ? '<i class="st-rem" style="width:' + pRem + '%"></i>' : '') +
              (pLight > 0 ? '<i class="st-light" style="width:' + pLight + '%"></i>' : '') +
              (pAwake > 0 ? '<i class="st-awake" style="width:' + pAwake + '%"></i>' : '') +
            '</div>' +
            '<div class="td-stage-leg">' +
              (st.deep ? '<span><b class="dot-deep"></b>Deep ' + fmtM(st.deep) + '</span>' : '') +
              (st.rem ? '<span><b class="dot-rem"></b>REM ' + fmtM(st.rem) + '</span>' : '') +
              (st.light ? '<span><b class="dot-light"></b>Light ' + fmtM(st.light) + '</span>' : '') +
              (st.awake ? '<span><b class="dot-awake"></b>Awake ' + fmtM(st.awake) + '</span>' : '') +
            '</div></div>';
        }
      }
      var cells = [];
      if (v.rhr !== null) cells.push('<div class="td-vt-cell"><small>Resting heart rate</small><b>' + v.rhr + ' bpm</b>' +
        '<span>' + (v.rhrNorm !== null ? 'your normal ' + v.rhrNorm + ' · lower = more rested' : 'Learning your normal') + '</span></div>');
      if (v.hrv !== null) cells.push('<div class="td-vt-cell"><small>HRV (heartbeat rhythm)</small><b>' + v.hrv + ' ms</b>' +
        // plain words (Blake, 2026-11-01: "What is HRV.... I need plain English")
        '<span>' + (v.hrvNorm !== null ? 'your normal ' + v.hrvNorm + ' · higher = more rested' : 'Learning your normal') + '</span></div>');
      if (v.actKcal !== null || v.totKcal !== null) {
        cells.push('<div class="td-vt-cell"><small>Watch Burn</small><b>' + (v.actKcal !== null ? fmt(v.actKcal) + ' act' : fmt(v.totKcal) + ' tot') + '</b>' +
          (v.totKcal !== null && v.actKcal !== null ? '<span>' + fmt(v.totKcal) + ' kcal total</span>' : '') + '</div>');
      }
      if (v.vo2 !== null || v.spo2 !== null || v.resp !== null) {
        var vs = [];
        if (v.vo2 !== null) vs.push('VO\u2082 ' + v.vo2);
        if (v.spo2 !== null) vs.push('SpO\u2082 ' + v.spo2 + '%');
        if (v.resp !== null) vs.push(v.resp + ' br/m');
        cells.push('<div class="td-vt-cell"><small>Cardio &amp; Resp</small><b>' + esc(vs[0]) + '</b>' +
          (vs.length > 1 ? '<span>' + esc(vs.slice(1).join(' \u00b7 ')) + '</span>' : '') + '</div>');
      }
      if (v.bodyFat !== null || v.leanShow !== null) {
        cells.push('<div class="td-vt-cell"><small>Scale Composition</small><b>' +
          (v.bodyFat !== null ? v.bodyFat + '% fat' : v.leanShow + ' ' + v.unit + ' lean') + '</b>' +
          (v.bodyFat !== null && v.leanShow !== null ? '<span>' + v.leanShow + ' ' + v.unit + ' lean mass</span>' : '') + '</div>');
      }
      var exHtml = '';
      if (v.ex && v.ex.length) {
        exHtml = '<div class="td-vt-ex">' + v.ex.slice(0, 3).map(function (x) {
          var meta = [x.min ? x.min + ' min' : '', x.hrAvg ? x.hrAvg + ' bpm avg' : '', x.kcal ? fmt(x.kcal) + ' kcal' : ''].filter(Boolean).join(' \u00b7 ');
          return '<div class="td-vt-exr"><span>\u231a <b>' + esc(x.title || x.type) + '</b></span><span>' + esc(meta) + '</span></div>';
        }).join('') + '</div>';
      }
      tray = '<div class="td-vitals-tray">' +
        (rec && rec.why && rec.why.length ? '<p class="td-vt-why">' + esc(rec.why.join(' \u00b7 ')) + '</p>' : '') +
        stBar +
        (cells.length ? '<div class="td-vt-grid">' + cells.join('') + '</div>' : '') +
        exHtml +
        '<div class="td-vt-foot"><button type="button" class="nut-ask td-vt-hublink" data-td="hub">Explore 120-day Biometrics &amp; Trends in Train \u203a</button></div>' +
      '</div>';
    }

    return '<section class="td-vitals' + (open ? ' open' : '') + '" aria-label="Morning readiness and watch vitals">' +
      '<div class="td-vitals-bar">' +
        '<button type="button" class="td-vitals-toggle" data-td="vitals" aria-expanded="' + (open ? 'true' : 'false') + '">' +
          /* In the morning card the rings and tiles already say these, so
             the row says what is behind it; the badge and the line are kept
             for a screen reader, which has no rings. */
          '<span class="td-vitals-more" aria-hidden="true">More from your watch</span>' +
          (badgeWord ? '<span class="td-rec-pill sr-only ' + lvl + '"><i class="td-rec-dot"></i>' + esc(badgeWord) + '</span>' : '') +
          '<span class="td-vitals-inline sr-only">' + pills.join(' <span aria-hidden="true">\u00b7</span> ') + '</span>' +
          '<span class="td-vitals-chev" aria-hidden="true">' + (open ? '\u25b4' : '\u25be') + '</span>' +
        '</button>' +
        '<button type="button" class="td-vitals-hub" data-td="hub" aria-label="Open 120-day Biometrics Hub">120-day trends \u203a</button>' +
      '</div>' + tray + '</section>';
  }

  function tonightCard(d, main) {
    var t = d.tonight, nx = d.next.map(function (n) { return n.day + ': ' + n.name; }).join(' · ');
    if (t && t.lo) {
      return card('tonight', 'Tonight', title(esc(t.name)) +
        note('Leftovers from yesterday. Nothing to cook or buy.') +
        acts(btn(main, 'open', 'See the recipe', ' data-id="' + esc(t.id) + '"')) +
        (nx ? '<p class="td-next">' + esc(nx) + '</p>' : ''), '', 'plan');
    }
    if (t) {
      return card('tonight', 'Tonight', title(esc(t.name)) +
        facts([t.time, t.x > 1 ? 'cooked ×' + t.x : '']) + (t.me ? '<p class="td-next">You: ' + esc(t.me) + ' instead</p>' : '') + plateLine(t.plate) +
        acts(btn(main, 'open', 'Cook it', ' data-id="' + esc(t.id) + '"') +
          '<button class="iconbtn td-swap" data-td="swap" data-id="' + esc(t.id) + '" data-day="' + esc(t.day) + '" aria-label="Swap ' + esc(t.name) + ' for another dinner">' +
          icon('swap', 'td-sic') + '</button>' +
          // data-tk: the day the card is about, as a meal's tick carries it
          '<button class="nut-ask" data-td="cooked" data-id="' + esc(t.id) + '" data-day="' + esc(t.day) + '" data-tk="' + dayKey(d.date) + '">Cooked it</button>') +
        (nx ? '<p class="td-next">' + esc(nx) + '</p>' : ''), '', 'plan');
    }
    if (d.planned) {
      return card('tonight', 'Tonight', title('Nothing planned tonight') +
        (nx ? '<p class="td-next">' + esc(nx) + '</p>' : '') +
        acts(btn(main, 'addtonight', 'Add a dinner') + quiet('plan', 'See the week')), '', 'plan');
    }
    return card('tonight', 'Dinners', title('Plan this week’s dinners') +
      note('A few questions, then dinners for the nights left this week, one shopping list and a Walmart cart.') +
      acts(btn(main, 'planweek', 'Plan my week')) + '<p class="td-small">About two minutes</p>');
  }

  // ----------------------------------------------------------------- eating
  function bar(name, have, want, unit, cls) {
    var pct = want > 0 ? Math.max(0, Math.min(100, Math.round(have / want * 100))) : 0;
    return '<div class="td-bar"><div class="td-bar-t"><span>' + name + '</span><span>' + fmt(have) + ' of ' + fmt(want) + unit + '</span></div>' +
      '<div class="td-meter ' + cls + '" role="meter" aria-label="' + name + '" aria-valuemin="0" aria-valuemax="' + Math.round(want) +
      '" aria-valuenow="' + Math.round(have) + '"><i style="width:' + pct + '%"></i></div></div>';
  }
  function eatPill(m, lbl, cls, have, want, unit) {
    var pct = want > 0 ? Math.max(0, Math.min(100, have * 100 / want)) : 0;
    var sl = m === 'kcal' ? Math.max(25, want * 0.08) : Math.max(5, want * 0.08);
    var st = m !== 'p' && have > want + sl ? 'over' : have >= want - sl && want > 0 ? 'on' : '';
    var name = m === 'kcal' ? 'Calories' : m === 'p' ? 'Protein' : m === 'f' ? 'Fat' : 'Carbs';
    return '<span class="mcap td-mcap ' + st + '" data-macro="' + m + '" data-want="' + Math.round(want) + '" role="meter" aria-label="' + name + '" aria-valuemin="0" aria-valuemax="' + Math.round(want) + '" aria-valuenow="' + Math.round(have) + '">' +
      '<span class="mcap-fl" style="width:' + pct.toFixed(1) + '%"></span>' +
      '<span class="mcap-t num"><i class="' + cls + '">' + lbl + '</i>' + fmt(have) + '<em>/' + fmt(want) + (unit || '') + '</em></span></span>';
  }
  function eatPillsHTML(e) {
    var k = eatPill('kcal', '\uD83D\uDD25', '', e.kcal.have, e.kcal.want, '');
    var p = eatPill('p', 'P', 'mb-p', e.p.have, e.p.want, 'g');
    var f = e.f ? eatPill('f', 'F', 'mb-f', e.f.have, e.f.want, 'g') : '';
    var c = e.c ? eatPill('c', 'C', 'mb-c', e.c.have, e.c.want, 'g') : '';
    return '<div class="mcaps td-caps" role="group" aria-label="Today\u2019s calories and macros">' +
      '<span class="mcaps-two">' + k + p + '</span>' +
      (f || c ? '<span class="mcaps-two">' + f + c + '</span>' : '') +
    '</div>';
  }
  /* A meal on Today: a circle to tick it eaten, what it is, its calories.
     Eaten ones fold into one green line; the rest stay open. */
  function mealRow(m, next, tk) {
    // data-tk: the day this card is about, so a tick after midnight lands on it
    return '<div class="td-meal"><button class="td-tick" data-td="eat" data-k="' + esc(m.k) + '" data-tk="' + esc(tk || '') + '" aria-label="' + esc(m.n) + ' eaten"></button>' +
      '<button class="td-mt" data-td="meal" data-k="' + esc(m.k) + '"><span class="td-ms">' + esc(m.n) + '</span><span class="td-mn">' + esc(m.name) +
        (next ? ' <span class="td-tag">next</span>' : '') + '</span></button>' +
      '<span class="td-kc">' + fmt(m.kcal) + ' cal</span></div>';
  }
  function eatenLine(ms) {
    var open = readFlag('bsc.tdEatenOpen');
    var n = ms.map(function (m) { return m.n.toLowerCase(); }), kc = 0, p = 0;
    ms.forEach(function (m) { kc += m.kcal; p += m.p; });
    var say = n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
    var list = open ? '<div class="td-eaten-list">' + ms.map(function (m) {
      return '<button type="button" class="td-eaten-item" data-td="meal" data-k="' + esc(m.k) + '">' +
        '<span><b>' + esc(m.n) + '</b> \u00b7 ' + esc(m.name) + '</span>' +
        '<span>' + fmt(m.kcal) + ' cal \u00b7 ' + fmt(m.p) + 'g P</span></button>';
    }).join('') + '</div>' : '';
    return '<div class="td-fold-wrap">' +
      '<div class="td-fold">' +
        CHECK.replace('td-ic', 'td-fic') +
        '<span><b>' + esc(say.charAt(0).toUpperCase() + say.slice(1)) + ' eaten</b><small>' + fmt(kc) + ' cal \u00b7 ' + fmt(p) + ' g protein</small></span>' +
        '<button type="button" class="td-fold-btn" data-td="eatenfold" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="' + (open ? 'Hide eaten meals' : 'Show eaten meals') + '"><i aria-hidden="true">' + (open ? '\u25b4' : '\u203a') + '</i></button></div>' +
      list + '</div>';
  }
  function eatingCard(e, main, hasStart) {
    if (!e.set) {
      return card('eating', 'Eating', title('Set your numbers') +
        note('Your height and weight, and Eat works out a calorie and protein target for you.') +
        acts(btn(main, 'numbers', 'Set my numbers') + quiet('addfood', 'Just log food for now')), '', 'macros');
    }
    var left = e.kcal.want - e.kcal.have, meals = e.meals || [];
    var pLeft = Math.round(e.p.want - e.p.have);
    var big = '<p class="td-big"><b>' + fmt(Math.abs(left)) + '</b> ' + (left >= 0 ? 'left today' : 'over today') +
      (e.training ? '<span class="td-lift">Lifting day</span>' : '') + '</p>';
    var curLine = '<p class="td-eat-cur"><span>' + fmt(e.kcal.have) + ' / ' + fmt(e.kcal.want) + ' kcal</span>' +
      ' <span aria-hidden="true">\u00b7</span> ' +
      '<span><b>' + fmt(Math.abs(pLeft)) + ' g</b> protein ' + (pLeft >= 0 ? 'to go' : 'over') + '</span></p>';
    var hero = '<div class="td-eat-nums">' + big + curLine + '</div>' + eatPillsHTML(e);
    var w = e.water;
    var wStrip = w ? '<div class="td-water"><span class="td-water-l">💧 <b>' + fmt(w.have) + '</b> / ' + fmt(w.want) + ' oz' +
      (w.caf > 0 ? ' <small>· ' + fmt(w.caf) + ' mg caf</small>' : '') + '</span>' +
      '<span class="td-water-btns">' +
        '<button type="button" class="td-wbtn" data-td="water" data-oz="8" data-tk="' + esc(e.key || '') + '" aria-label="Add 8 oz water">+8 oz</button>' +
        '<button type="button" class="td-wbtn" data-td="water" data-oz="16" data-tk="' + esc(e.key || '') + '" aria-label="Add 16 oz water">+16 oz</button>' +
        '<button type="button" class="td-wbtn" data-td="water" data-oz="24" data-tk="' + esc(e.key || '') + '" aria-label="Add 24 oz water">+24 oz</button>' +
        ((w.plain !== undefined ? w.plain : w.have) > 0 ? '<button type="button" class="td-wbtn td-wsub" data-td="water" data-oz="-8" data-tk="' + esc(e.key || '') + '" aria-label="Remove 8 oz water">−8</button>' : '') +
      '</span></div>' : '';
    if (!meals.some(function (m) { return !m.empty; })) {
      return card('eating', 'Eating', hero + title('Nothing planned yet') +
        note('Fill it from the recipes to your numbers, or add what you eat as you go.') +
        wStrip + acts(btn(main, 'fill', 'Fill my day') + btn(false, 'addfood', '+ Log food') + quiet('eatout', 'Eating out')), '', 'macros');
    }
    var eaten = meals.filter(function (m) { return m.eaten; }), open = meals.filter(function (m) { return !m.eaten && !m.empty; });
    return card('eating', 'Eating', hero + (eaten.length ? eatenLine(eaten) : '') +
      (open.length ? '<div class="td-meals">' + open.map(function (m, i) { return mealRow(m, i === 0, e.key); }).join('') + '</div>' : '') +
      wStrip + acts(btn(main && !hasStart, 'addfood', '+ Log food') +
        // only what the week has for you so far: the rest of the day is still to be planned
        (meals.every(function (m) { return m.empty || m.wk; }) ? quiet('fill', 'Plan the rest') : '') + quiet('eatout', 'Eating out')), '', 'macros');
  }

  // ---------------------------------------------------------------- workout
  /* This week's body map, small, under the workout: Blake's motivator,
     "I want to see the whole body light up green", where he looks first
     each morning. A tap anywhere on the card opens Strengthen, as before. */
  function litStrip(w) {
    var l = w && w.lit;
    if (!l || !l.of) return '';
    var all = l.n === l.of;
    // partway muscles counted too: after two hard days "0 of 11 lit" read as nothing done
    var part = !all && l.part ? l.part + ' more under way' : '';
    return '<div class="td-lit' + (all ? ' all-lit' : '') + '" role="img" aria-label="' + l.n + ' of ' + l.of + ' muscles lit this week' + (part ? ', ' + part : '') + '">' +
      '<span class="td-lit-figs" aria-hidden="true">' + l.front + l.back + '</span>' +
      '<span class="td-lit-say"><b>' + (all ? 'Whole body lit' : l.n + ' of ' + l.of + ' muscles lit') + '</b>' +
      (all ? 'Every muscle got its sets this week.' : part ? part + ' this week' : 'this week, from your hard sets') + '</span></div>';
  }
  function workoutCard(w, main) {
    if (!w) return '';
    if (w.live) {
      return card('workout', 'Workout', title('A workout is going') +
        acts(btn(main, 'train', 'Back to it')), '', 'train');
    }
    if (!w.block) {
      return card('workout', 'Workout', title('Find your program') +
        note('A plan for your week, at home or a gym, the time you have.') +
        acts(btn(main, 'train', 'Find my program')), '', 'train');
    }
    if (w.doneToday) {
      return card('workout', 'Workout done', '<p class="td-doneline">' + esc([w.doneName || 'Your workout', w.doneMins ? w.doneMins + ' min' : '',
          w.doneRecs ? '\ud83c\udfc5 ' + (w.doneRecs === 1 ? 'a new record' : w.doneRecs + ' new records') : ''].filter(Boolean).join(' \u00b7 ')) + '</p>' + litStrip(w),
        '', 'train', true);
    }
    if (w.finished) {
      return card('workout', 'Workout', title(esc(w.block) + ' is finished') +
        note('Every session done. Run it again, or build the next block.') +
        acts(btn(main, 'train', 'See the block')), '', 'train');
    }
    if (w.easy) {
      return card('workout', 'Workout', title('An easy day') +
        note('A walk, a ride, a swim: something easy that counts.') +
        acts(btn(main, 'train', 'Log it')), '', 'train');
    }
    /* A rest day: something easy rather than another session. Blake: "If
       it is a rest day, maybe add some suggested activity. 30 min walk.
       Golf, yoga, whatever... besides sneak in another workout." Your own
       sports first; one tap logs it in Strengthen's own activity log, and the
       card folds green. The next session is named, and Strengthen is a tap. */
    if (w.due > 0 && w.rest) {
      var r = w.rest;
      if (r.did.length) return restDoneCard(r);
      return card('workout', 'Workout \u00b7 rest day', title('Rest day: something easy') +
        note('Your muscles rebuild today. Something easy keeps you moving while they do.') +
        '<div class="td-acts-grid">' + r.sugg.map(function (a) {
          return '<button class="td-act" data-td="act" data-k="' + esc(a.k) + '"><b>' + esc(a.n) + '</b><span>' + (a.round ? 'a round' : a.min + ' min') + '</span></button>';
        }).join('') + '</div>' +
        acts(quiet('actnew', 'Something else')) +
        bar('Active minutes this week', r.mins, r.goal, '', 'td-act-bar') +
        '<p class="td-next">Next lift: ' + esc(w.name) + ', ' + esc(w.dueSay) + '</p>' + litStrip(w), '', 'train');
    }
    var lifts = (w.lifts || []).slice(0, 5).map(function (l) {
      return '<li><span>' + esc(l.name) + '</span><span>' + esc(l.say) + '</span></li>';
    }).join('');
    var more = (w.lifts || []).length > 5 ? '<li class="td-more"><span>+' + (w.lifts.length - 5) + ' more</span></li>' : '';
    var nLifts = (w.lifts || []).length;
    /* Lead with Start so the primary action sits above the fold, with the lift
       list tucked neatly behind a one-tap fold. */
    return card('workout', 'Workout', '<div class="td-wk-top"><div>' + title(esc(w.name)) +
      facts([w.week || '', w.mins ? 'About ' + w.mins + ' min' : '', nLifts + ' exercises']) + '</div></div>' +
      litStrip(w) +
      '<button class="btn-primary td-btn td-start" data-td="start">Start ' + esc(w.name) + '</button>' +
      (lifts ? '<details class="td-lifts-fold"><summary>See ' + nLifts + (nLifts === 1 ? ' exercise' : ' exercises') + '</summary><ol class="td-lifts">' + lifts + more + '</ol></details>' : ''), '', 'train');
  }

  // a rest day's activity, done: one green card, at the bottom
  function restDoneCard(r) {
    var said = r.did.map(function (a) { return a.n + ' ' + a.min + ' min'; }).join(' \u00b7 ');
    return card('workout', 'Rest day', '<p class="td-doneline">' + esc(said) + '</p>' +
      '<p class="td-small">Logged in Train \u00b7 ' + fmt(r.mins) + ' of ' + r.goal + ' active minutes this week</p>' +
      '<button class="nut-ask" data-td="actedit" data-id="' + esc(r.did[r.did.length - 1].id) + '">Change it</button>', '', 'train', true);
  }

  // --------------------------------------------------------------- shopping
  function shopCard(s) {
    if (!s.items) return '';
    var head = s.buy ? s.buy + (s.buy === 1 ? ' thing' : ' things') + ' to buy' : 'Nothing left to buy';
    return card('shop', 'Shopping', title(head) +
      facts([s.buy && s.usd >= 0.5 ? 'about $' + (s.usd < 10 ? s.usd.toFixed(2) : Math.round(s.usd)) : '',
        s.src ? s.src + ' from ' + s.srcName : '']) +
      (s.wm ? '<a class="wm-btn td-wm" href="' + esc(s.wm.href) + '" target="_blank" rel="noopener">' + s.wmMark +
        'Add ' + s.wm.n + (s.wm.n === 1 ? ' item' : ' items') + ' to Walmart cart</a>' : '') +
      acts(btn(false, 'list', 'Open the list')), '', 'list');
  }

  // -------------------------------------------------------------- this week
  function weekCard(d) {
    var T = window.Train, ld = T && T.liftDays ? T.liftDays() : null, hp = d.help || { d: true, w: true };
    var lifts = hp.w && !!(T && (ld || (d.workout && d.workout.block)));
    var mark = function (k) { return '<span class="td-mk td-' + k + '" aria-hidden="true"></span>'; };
    var cols = d.week.map(function (day) {
      var dinner = day.dinner ? (day.past ? 'done' : day.today ? 'now' : 'plan') : 'none';
      var lift = 'none';
      if (lifts) {
        var done = !!(T.trainedOn && (T.trainedOn(day.tk) || []).length);
        var planned = ld && ld.indexOf((day.dow + 6) % 7) >= 0;
        lift = done ? 'done' : day.today && planned ? 'now' : planned && !day.past ? 'plan' : 'rest';
      }
      return { day: day, dinner: dinner, lift: lift };
    });
    var head = cols.map(function (c) {
      return '<span class="td-wd' + (c.day.today ? ' today' : '') + '">' + c.day.letter + '<b>' + c.day.date + '</b></span>';
    }).join('');
    var row = function (label, key) {
      return '<span class="td-wl">' + label + '</span>' + cols.map(function (c) { return '<span class="td-wc">' + mark(c[key]) + '</span>'; }).join('');
    };
    /* Nothing planned and nothing lifted is no week to show yet. */
    if (cols.every(function (c) { return (!hp.d || c.dinner === 'none') && (c.lift === 'none' || c.lift === 'rest'); })) return '';
    var say = hp.d ? cols.filter(function (c) { return c.dinner !== 'none'; }).length + ' of 7 dinners planned'
      : cols.filter(function (c) { return c.lift === 'done'; }).length + ' workouts this week';
    return card('week', 'This week',
      '<div class="td-week" role="img" aria-label="' + esc(say) + '"><span class="td-wl"></span>' + head + (hp.d ? row('Dinner', 'dinner') : '') +
        (lifts ? row('Lift', 'lift') : '') + '</div>');
  }

  // ------------------------------------------------------------------ draw
  var DAYNAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* Somebody losing weight who has never taken a tape to it, on a morning
     they have weighed in: the one person the waist is worth asking for, and
     the one morning to ask. Blake, 2026-12-31: every week, the same morning
     as a weigh-in. It was off until found in Share & settings, and he had
     a goal for ten weeks without knowing the tape was there. */
  function askWaist(tk) {
    var g = null;
    try { g = window.Hive.goalNow ? window.Hive.goalNow() : null; } catch (e) { g = null; }
    return !!(g && g.goalLb && g.from && g.goalLb < g.from - 1 && g.last === tk && g.n >= 4);
  }
  function showBmCard(bDays, tk) {
    try {
      var pref = localStorage.getItem('sh.tdBm');
      if (pref === '1') return true;
      if (pref === '0') return false;
    } catch (e) { /* private */ }
    return !!(bDays && bDays.length) || askWaist(tk);
  }

  function measurementsCard(d) {
    if (!window.Hive || !window.Hive.mBodyDays) return '';
    var tk = dayKey(d.date);
    var bDays = window.Hive.mBodyDays();
    if (!showBmCard(bDays, tk)) return '';
    var last = bDays.length ? bDays[bDays.length - 1] : null;
    var lastKey = last ? last.k : null;
    var age = lastKey ? Math.round((new Date(tk + 'T12:00:00') - new Date(lastKey + 'T12:00:00')) / 864e5) : -1;
    var due = !lastKey || age >= 6;
    var doneToday = lastKey === tk;
    var open = readFlag('bsc.tdBmOpen');
    var lastBm = last ? last.bm : {};
    var say = doneToday ? 'Measured this morning ✓'
      : lastKey ? 'Last recorded ' + (age === 1 ? 'yesterday' : age + ' days ago') + (lastBm.wa ? ' · waist ' + lastBm.wa + '″' : '')
      : 'Once a week, same morning, before eating';
    // asked for, rather than switched on: says why, and can be told no
    var asked = !lastKey && askWaist(tk) && !readFlag('sh.tdBm');

    if (!open) {
      return '<section class="td-bm-bar' + (asked ? ' td-bm-ask' : '') + '" aria-label="Body measurements">' +
        '<div class="td-bm-head">' +
          '<span class="td-bm-ico" aria-hidden="true">📏</span>' +
          '<div class="td-bm-txt"><b>' + esc(asked ? 'Measure your waist' : say) + '</b><small>' + (asked ? 'Once a week, before eating. It shows fat coming off when the scale stalls.'
            : 'Weekly body measurements' + (due && !doneToday ? ' · due' : '')) + '</small></div>' +
          '<button type="button" class="am-tog td-bm-btn" data-td="bmopen">' + (doneToday ? 'Edit' : 'Measure') + '</button>' +
          (asked ? '<button type="button" class="sheet-x td-bm-close" data-td="bmhide" aria-label="Don’t ask for measurements">&times;</button>' : '') +
        '</div>' +
      '</section>';
    }

    var fields = [
      ['wa', 'Waist at the navel'],
      ['ch', 'Chest'],
      ['ar', 'Arm flexed'],
      ['th', 'Thigh']
    ];
    var curBm = (doneToday && lastBm) ? lastBm : {};
    var inputs = fields.map(function (f) {
      var v = curBm[f[0]] || '';
      var prev = (last && lastKey !== tk && lastBm[f[0]]) ? lastBm[f[0]] : '';
      return '<label class="am-bm"><span class="am-bm-l">' + f[1] + '</span>' +
        '<input type="text" class="am-in am-bm-in" id="tdBm_' + f[0] + '" inputmode="decimal" maxlength="5" autocomplete="off" value="' +
        v + '" placeholder="' + (prev || 'in') + '"></label>';
    }).join('');

    return '<section class="td-bm-bar td-bm-open" aria-label="Weekly body measurements">' +
      '<div class="td-bm-head">' +
        '<span class="td-bm-ico" aria-hidden="true">📏</span>' +
        '<div class="td-bm-txt"><b>Weekly body measurements' + (due && !doneToday ? ' · due' : '') + '</b>' +
        '<small>' + esc(say) + '</small></div>' +
        '<button type="button" class="sheet-x td-bm-close" data-td="bmclose" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div class="am-bm-grid">' + inputs + '</div>' +
      '<div class="am-bm-act">' +
        '<span class="am-bm-err" id="tdBmErr" role="alert"></span>' +
        '<button type="button" class="td-bmsave-btn" data-td="bmsave">' + (doneToday ? 'Update ✓' : 'Save measurements') + '</button>' +
      '</div>' +
    '</section>';
  }

  function render() {
    var root = document.getElementById('todayRoot');
    if (!root || !window.Hive || !window.Hive.today) return;
    var d = window.Hive.today();
    d.workout = window.Train && window.Train.today ? window.Train.today() : null;
    var evening = d.date.getHours() >= 14;
    /* The day ahead in the morning; the evening once it is afternoon. A
       workout already done steps back behind the rest. */
    var order = evening ? ['tonight', 'eating', 'workout'] : ['eating', 'workout', 'tonight'];
    /* A workout already done folds to one green card at the very bottom. */
    var doneW = d.workout && (d.workout.doneToday || (d.workout.due > 0 && d.workout.rest && d.workout.rest.did.length));
    if (doneW) order = order.filter(function (k) { return k !== 'workout'; });
    // and so does tonight's dinner, once it is cooked
    var doneT = !!(d.tonight && !d.tonight.lo && d.tonight.cooked);
    if (doneT) order = order.filter(function (k) { return k !== 'tonight'; });
    /* Only what this person asked for help with (the front door, or Share &
       settings): dinners and the shopping, eating, workouts. */
    var hp = d.help || { d: true, e: true, w: true };
    order = order.filter(function (k) { return k === 'tonight' ? hp.d : k === 'eating' ? hp.e : hp.w; });
    var hasStart = !!(hp.w && d.workout && d.workout.block && !d.workout.live && !doneW &&
      !d.workout.finished && !d.workout.easy && !(d.workout.due > 0 && d.workout.rest));
    var make = {
      tonight: function (main) { return tonightCard(d, main); },
      eating: function (main) { return eatingCard(d.eating, main, hasStart); },
      workout: function (main) { return workoutCard(d.workout, main); }
    };
    var first = true, html = '';
    order.forEach(function (k) {
      var h = make[k](first);
      if (h) { html += h; first = false; }
    });
    d.shop.wmMark = d.wmMark || '';
    html += (hp.d ? shopCard(d.shop) : '') + (hp.d || hp.w ? weekCard(d) : '') + (hp.e ? measurementsCard(d) : '') + (doneT && hp.d ? cookedCard(d.tonight) : '') +
      (doneW && hp.w ? workoutCard(d.workout, false) : '');
    var topBars = (hp.e || hp.w) ? morningCard(hp.e ? d : { date: d.date, weigh: null, vitals: d.vitals }) : '';
    root.innerHTML = '<div class="td-top"><div class="step-k">' + DAYNAME[d.date.getDay()] + ' · ' + MONTH[d.date.getMonth()] + ' ' + d.date.getDate() + '</div>' +
      '<h1 class="step-h td-h">Today</h1></div><div class="td-cards">' + topBars + html + '</div>';
  }

  function saveQuickWeight(force) {
    var box = document.getElementById('tdWeightIn');
    if (!box || !window.Hive || !window.Hive.weigh) return;
    var raw = String(box.value || '').trim().replace(',', '.');
    var v = parseFloat(raw);
    var u = box.getAttribute('data-unit') || 'lb';
    var tk = box.getAttribute('data-tk') || dayKey(new Date());
    if (!raw || !isFinite(v) || v <= 0 || v > (u === 'kg' ? 700 : 1500)) {
      weighErr = 'Enter a valid weight in ' + u + '.';
      weighOdd = null;
      render();
      var b2 = document.getElementById('tdWeightIn');
      if (b2) b2.focus();
      return;
    }
    var lb = u === 'kg' ? v * 2.20462 : v;
    var res = window.Hive.weigh(tk, lb, { force: !!force });
    if (res && res.odd) {
      weighErr = '';
      weighOdd = { v: Math.round(v * 10) / 10, ref: res.ref ? Math.round((u === 'kg' ? res.ref / 2.20462 : res.ref) * 10) / 10 : 0 };
      render();
      return;
    }
    weighOdd = null;
    weighErr = '';
    render();
  }

  /* The doors. Each is the same function the full tab runs. */
  document.addEventListener('submit', function (e) {
    if (!e.target || !e.target.closest) return;
    var f = e.target.closest('#todayRoot [data-tdform="weigh"]');
    if (!f) return;
    e.preventDefault();
    saveQuickWeight(false);
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !window.Hive) return;
    var b = e.target.closest('#todayRoot [data-td]');
    if (!b) {
      /* Anywhere else on a card that is a door: its tab. Not on a link, fold
         summary, or inline weigh-in form, and not when selecting text. */
      var c = e.target.closest('#todayRoot .td-go');
      if (c && !e.target.closest('a, summary, input, form') && !(window.getSelection && String(window.getSelection()))) window.Hive.go(c.getAttribute('data-go'));
      return;
    }
    var H = window.Hive, a = b.getAttribute('data-td'), id = b.getAttribute('data-id');
    if (a === 'go') { H.go(b.getAttribute('data-go')); return; }
    if (a === 'weighsave') { saveQuickWeight(false); return; }
    if (a === 'weighforce') { saveQuickWeight(true); return; }
    if (a === 'vitals') { writeFlag('bsc.tdVitalsOpen', !readFlag('bsc.tdVitalsOpen')); render(); return; }
    if (a === 'hub') { if (H.openHub) H.openHub(); else H.go('train'); return; }
    if (a === 'eatenfold') { writeFlag('bsc.tdEatenOpen', !readFlag('bsc.tdEatenOpen')); render(); return; }
    if (a === 'eat') { H.eat(b.getAttribute('data-k'), b.getAttribute('data-tk')); return; }
    if (a === 'water') { if (H.addWater) H.addWater(Number(b.getAttribute('data-oz')), b.getAttribute('data-tk')); return; }
    if (a === 'open') H.open(id);
    else if (a === 'swap') H.swap(id, b.getAttribute('data-day'));
    else if (a === 'cooked') H.cooked(id, b.getAttribute('data-day'), b.getAttribute('data-tk'));
    else if (a === 'rate') H.rate(id, b.getAttribute('data-day'));
    else if (a === 'weigh') H.weighOpen();
    else if (a === 'bmopen') { writeFlag('bsc.tdBmOpen', true); render(); return; }
    else if (a === 'bmhide') {
      // the same answer as its switch in Share & settings, which turns it back on
      try { localStorage.setItem('sh.tdBm', '0'); } catch (e) { /* private */ }
      render();
      return;
    }
    else if (a === 'bmclose') { writeFlag('bsc.tdBmOpen', false); render(); return; }
    else if (a === 'bmsave') {
      if (H.saveMeasurements) {
        var err = H.saveMeasurements(dayKey(new Date()));
        var errEl = document.getElementById('tdBmErr');
        if (err && errEl) { errEl.textContent = err; return; }
        writeFlag('bsc.tdBmOpen', false);
        render();
      }
      return;
    }
    else if (a === 'act') { if (window.Train && window.Train.logActivity) window.Train.logActivity(b.getAttribute('data-k')); render(); }
    else if (a === 'actnew') { H.go('train'); if (window.Train && window.Train.newActivity) window.Train.newActivity(); }
    else if (a === 'actedit') { H.go('train'); if (window.Train && window.Train.editActivity) window.Train.editActivity(id); }
    else if (a === 'meal') H.meal(b.getAttribute('data-k'));
    else if (a === 'planweek') H.planWeek();
    else if (a === 'addtonight') H.addTonight();
    else if (a === 'plan') H.go('plan');
    else if (a === 'numbers') H.numbers();
    else if (a === 'addfood') H.addFood();
    else if (a === 'eatout') H.eatOut();
    else if (a === 'fill') H.fill();
    else if (a === 'list') H.go('list');
    else if (a === 'start') { if (window.Train && window.Train.startToday) window.Train.startToday(); H.go('train'); }
    else if (a === 'train') H.go('train');
  });

  window.Today = { render: render };
})();
