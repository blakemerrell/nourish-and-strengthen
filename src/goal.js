/* The goal card: the first thing on Strengthen's Progress (window.TrainGoal).
 *
 * Blake, 2026-12-31, asked what belonged at the top of Progress: "what I
 * really need is progress towards my goal." His is losing fat and keeping
 * muscle, and he said what would prove it: the scale's trend, the lifts, the
 * waist, and photos. The page had opened on a week of tiles, a map of the
 * week's muscles and a list of other pages, 3,400 pixels of it, and nowhere
 * on it did it say how far along he was.
 *
 * So: how far, when, the four proofs, each with a mark and a way in, and at
 * most ONE change worth making when something is off. He decides (his words:
 * "Suggest one change, I decide"): nothing here moves a target until the
 * button is pressed, and Undo puts back exactly what was there.
 *
 * Two rules keep it honest:
 *  - The weight, the pace, the date and the number to eat come from Nourish
 *    (Hive.goalNow), which takes them from the same sums as the morning card
 *    on Eat. A second set worked out here would differ by a pound or a week,
 *    and two answers is none.
 *  - Keeping muscle comes before going faster. Lifts that are sliding are
 *    answered before a late date is, and a scale that has stopped while the
 *    waist comes in is not a stall.
 *
 * Not a part of app.js: src/train.js calls window.TrainGoal(app) once, as it
 * starts, hands it what it reads, and draws what it gives back (html, act,
 * fill). Loaded before train.js.
 */
window.TrainGoal = function (app) {
  'use strict';

  var S = app.S;
  var hive = app.hive;
  var esc = app.esc;
  var fin = app.fin;
  var fmtN = app.fmtN;
  var fmtBig = app.fmtBig;
  var dayKey = app.dayKey;
  var readLS = app.readLS;
  var writeLS = app.writeLS;
  var draw = app.draw;

  var LS = 'bsc.goalSay';        // what was last suggested, and what was said to it: this phone only
  var QUIET = 7, QUIET_BREAK = 21;
  var WAIST_DUE = 6;             // the same week as Today's tape (src/today.js)

  // ---- small words
  function at(k) { return new Date(k + 'T12:00:00'); }
  function daysFrom(k) { return Math.round((at(dayKey(new Date())) - at(k)) / 864e5); }
  function plusDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return dayKey(d); }
  function day(k) {
    var d = at(k), o = { month: 'short', day: 'numeric' };
    if (Math.abs(d - new Date()) > 300 * 864e5) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o).replace(' ', '\u00a0');   // "not Feb" at the end of a line, "22" on the next
  }
  function unit() { return app.unit() === 'kg' ? 'kg' : 'lb'; }
  function inU(lb) { return Math.round((unit() === 'kg' ? lb / 2.20462 : lb) * 10) / 10; }
  function wt(lb) { return fmtN(inU(lb)) + '\u00a0' + unit(); }
  // to the quarter, as it was typed: fmtN's one decimal made 36.75 a 36.8 nobody measured
  function inch(v) { return String(Math.round(v * 100) / 100) + '\u2033'; }
  function two(a) { return a.length > 1 ? a[0] + ' and ' + a[1] : a[0] || ''; }

  var TITLE = { cut: 'Losing fat, keeping muscle', gain: 'Building muscle slowly', keep: 'Holding your weight, getting stronger' };
  function kindOf(g) {
    if (!g || !g.goal) return '';
    /* The goal weight decides when there is one. Somebody who chose "lose
       steadily" last spring and has since typed a goal weight above today's
       is putting weight on, whatever the word still says. */
    if (g.goalLb && g.from && Math.abs(g.goalLb - g.from) >= 1) return g.goalLb < g.from ? 'cut' : 'gain';
    return g.goal === 'gain' ? 'gain' : g.goal === 'keep' ? 'keep' : 'cut';
  }

  /* Everything the card says, gathered once for a drawing of it. */
  function facts() {
    var h = hive(), g = null, c = app.checkin(), bd = [];
    try { g = h && h.goalNow ? h.goalNow() : null; } catch (e) { g = null; }
    try { bd = h && h.mBodyDays ? h.mBodyDays() : []; } catch (e) { bd = []; }
    var wa = bd.filter(function (d) { return d.bm && d.bm.wa > 0; }).map(function (d) { return { k: d.k, v: d.bm.wa }; });
    var kind = kindOf(g);
    /* The waist counts from the goal too: a tape from last winter's gain
       would call this cut's first inch something else. */
    var since = g && g.fromDay ? wa.filter(function (d) { return daysFrom(d.k) <= daysFrom(g.fromDay) + 7; }) : wa;
    if (since.length < 2) since = wa.slice(-Math.max(2, since.length));
    var last = wa.length ? wa[wa.length - 1] : null;
    return {
      g: g, c: c, nw: c.nw, p: c.prog, kind: kind, wa: wa, waSince: since, waLast: last,
      waDue: !last || daysFrom(last.k) >= WAIST_DUE,
      waCh: since.length > 1 ? Math.round((since[since.length - 1].v - since[0].v) * 100) / 100 : null
    };
  }
  // sliding as a whole, the rule the week's reads use: two sessions running, or more down than up
  function falling(p) { return p.n >= 2 && (p.fall.length > 0 || (p.down > p.up && p.down >= 2)); }
  function slipNames(f) {
    var e = f.p.fall.length ? f.p.fall : f.p.lifts.filter(function (l) { return l.ch < -0.02; }).map(function (l) { return l.e; }).reverse();
    return e.slice(0, 2).map(app.liftName);
  }
  /* The scale has stopped: under a seventh of a percent a week either way,
     over three weeks. Not one week's change, which is mostly water. */
  function flat(f) { return !!(f.g && f.g.three && f.g.now && Math.abs(f.g.rate) / f.g.now < 0.0015); }
  // a flat scale with the waist coming in and the lifts standing is fat going and muscle staying
  function recomp(f) {
    return f.kind === 'cut' && flat(f) && f.waCh !== null && f.waCh <= -0.5 && f.p.n >= 2 && !falling(f.p);
  }

  // the number a change lands on, which is the one the button says (Hive.kcalAt)
  function lands(n) { var h = hive(); return h && h.kcalAt ? h.kcalAt(n) : n; }

  /* ------------------------------------------------------ the one suggestion
   *
   * In the order a coach would take them, and the first that holds is the
   * only one said. What protects muscle, then what is not being done yet
   * (a lower number does nothing for somebody not eating to the one they
   * have), then the number itself. */
  function advise(f) {
    var g = f.g, nw = f.nw, p = f.p, w = nw && nw.w, cur = g && g.target;
    var loss = w && w.now > 0 && w.was > 0 && w.n >= 3 && w.m >= 3 ? (w.was - w.now) / w.was : null;
    var plan = nw && fin(nw.plan) ? nw.plan : null, slide = falling(p), names = slipNames(f);
    var who = names.length ? two(names) + (names.length > 1 ? ' are' : ' is') : 'Your lifts are';
    /* What was eaten, not only what was planned. Somebody given 2,205 who
       averages 1,840 was told to "eat 420 less" to get to 1,785, which is 55
       less than they eat; and raising a target nobody is eating up to
       changes nothing on the plate. */
    var ate = nw && nw.days >= 4 && nw.kcal > 0 && nw.target ? nw.kcal : null, eaten = ate !== null ? ate / nw.target : null;
    var short = eaten !== null && eaten < 0.9 && f.kind !== 'gain';
    var upTo = ate !== null ? 'You averaged ' + fmtBig(ate) + ' a day against ' + fmtBig(nw.target) + '. ' : '';
    if (f.c.guard && cur && short) {
      return { k: 'guard', go: 'macros', say: 'Open Eat', h: 'Eat up to your target',
        b: 'You\u2019re losing ' + app.pctSay(loss) + ' a week and ' + who.replace(/^Your/, 'your') + ' slipping. ' + upTo + 'Eating all of it protects the muscle.' };
    }
    if (f.c.guard && cur) {
      return { k: 'guard', to: f.c.guard.targetKcal, h: 'Eat ' + f.c.guard.addKcal + ' more a day',
        b: 'You\u2019re losing ' + app.pctSay(loss) + ' a week and ' + who.replace(/^Your/, 'your') + ' slipping. Coming down slower protects the muscle.' };
    }
    if (f.kind !== 'gain' && cur && loss !== null && loss >= 0.01 && (plan === null || loss > plan + 0.0025)) {
      if (short) {
        return { k: 'fast', go: 'macros', say: 'Open Eat', h: 'Eat up to your target',
          b: 'You\u2019re losing ' + app.pctSay(loss) + ' a week. ' + upTo + 'Past 1% a week, more of what comes off is muscle.' };
      }
      var more = Math.round((loss - Math.max(plan || 0, 0.0075)) * g.now * 3500 / 7 / 50) * 50;
      if (more >= 50) {
        return { k: 'fast', to: cur + more, h: 'Eat ' + fmtBig(more) + ' more a day',
          b: 'You\u2019re losing ' + app.pctSay(loss) + ' a week. Past 1%, more of what comes off is muscle.' };
      }
    }
    if (p.fall.length && p.n >= 2 && app.canEase()) {
      return { k: 'ease', t: 'deloadnow', say: 'Make it an easy week', h: 'Take the easy week early',
        b: who + ' down two workouts running. That\u2019s usually tiredness, and a week at half the sets lets it clear.' };
    }
    if (nw && nw.pDays >= 4 && nw.pDays - nw.hit >= 2) {
      return { k: 'protein', go: 'macros', say: 'Open Eat', h: 'Hit your protein every day',
        b: 'You got there ' + nw.hit + ' of ' + nw.pDays + ' days. ' + (f.kind === 'cut' ? 'It\u2019s what keeps the muscle on a cut, so it comes before changing calories.' : 'The lifting can\u2019t build without it.') };
    }
    /* More lifts going down than up, without two bad workouts running on any
       one: a week or two into a block that is only finding the weights again,
       and from the third it is the block outrunning the recovery. */
    if (slide && p.down > p.up && app.canEase() >= 3) {
      return { k: 'ease', t: 'deloadnow', say: 'Make it an easy week', h: 'Take the easy week early',
        b: p.down + ' lifts are down over four weeks and ' + (p.up || 'none') + (p.up === 1 ? ' is' : ' are') + ' up. A week at half the sets lets the tiredness clear.' };
    }
    var late = !!(g && g.off && g.off.way === 'late'), early = !!(g && g.off && g.off.way === 'early');
    if (!recomp(f) && cur && g.now) {
      /* No date is no pace to be late for, and Eat says nothing then. Three
         flat weeks on a cut is still a cut that has stopped. */
      var stalled = !g.per && f.kind !== 'keep' && g.three && g.n >= 14 &&
        (f.kind === 'cut' ? g.rate / g.now > -0.0015 : g.rate / g.now < 0.0005);
      if ((late || stalled) && eaten !== null && (f.kind === 'cut' ? eaten > 1.1 : eaten < 0.9)) {
        return { k: 'stick', go: 'macros', say: 'Open Eat', h: 'Hit the target you have first',
          b: upTo + 'A new number only helps once this one is being eaten.' };
      }
      /* Under the number a slower cut would ask for, by the log, and the
         scale says otherwise. A lower target is answered by eating what is
         logged already, so the log comes first. */
      if (f.kind === 'cut' && ate !== null && ((late && !g.off.hush && g.off.to < cur && ate < lands(g.off.to) - 50) || (stalled && short))) {
        return { k: 'log', go: 'macros', say: 'Open Eat', h: 'Log every bite for a week',
          b: 'Your log says ' + fmtBig(ate) + ' a day, and the scale is moving slower than that would. It\u2019s usually oils, drinks and tastes that never got written down, so find those before cutting more.' };
      }
      if (f.kind === 'cut' && slide) late = stalled = false;   // never less food while the lifts are going down
      if (late && !g.off.hush) {
        var less = g.off.to < cur, lt = lands(g.off.to), off = ate !== null && Math.abs(ate - cur) > cur * 0.05, gap = off ? Math.round((ate - lt) / 10) * 10 : 0;
        return { k: 'late', to: g.off.to, h: off ? 'Eat ' + fmtBig(lt) + ' a day' : 'Eat ' + fmtBig(Math.abs(cur - lt)) + (less ? ' less' : ' more') + ' a day',
          b: (g.arrive ? 'At this pace you get there ' + day(g.arrive) + ', not ' + day(g.goalBy) + '. ' : 'The scale isn\u2019t moving toward ' + wt(g.goalLb) + ' yet. ') +
            fmtBig(lt) + (g.off.capped ? (less ? ' is as low as it\u2019s safe to go. It brings the date closer, not all the way.' : ' is as much as your body can put to use. It brings the date closer, not all the way.')
              : ' a day brings it back.') +
            (off ? ' That\u2019s ' + (Math.abs(gap) < 30 ? 'about what you averaged last week.' : fmtBig(Math.abs(gap)) + (gap > 0 ? ' less' : ' more') + ' than the ' + fmtBig(ate) + ' you averaged last week.') : '') };
      }
      if (stalled && eaten !== null && (g.targetSet ? daysFrom(g.targetSet) >= 14 : true)) {
        var to = f.kind === 'cut' ? Math.max(g.floor || 0, cur - 150) : cur + 150;
        to = Math.round(to / 10) * 10;
        if (Math.abs(cur - to) >= 50) {
          return { k: 'late', to: to, h: 'Eat ' + fmtBig(Math.abs(cur - lands(to))) + (to < cur ? ' less' : ' more') + ' a day',
            b: 'The scale has been flat for three weeks while you ate to your target. A small step is enough to start it again.' };
        }
      }
      if (early && !g.off.hush && short && g.off.to > cur) {
        return { k: 'early', go: 'macros', say: 'Open Eat', h: 'Eat up to your target',
          b: 'You\u2019re ahead of ' + day(g.goalBy) + '. ' + upTo + 'There\u2019s room for all of it, and slower keeps more muscle.' };
      }
      if (early && !g.off.hush) {
        var up = g.off.to > cur, et = lands(g.off.to);
        return { k: 'early', to: g.off.to, h: (up ? 'You can eat ' : 'Eat ') + fmtBig(Math.abs(cur - et)) + (up ? ' more' : ' less') + ' a day',
          b: 'You\u2019re ahead of ' + day(g.goalBy) + '. ' + fmtBig(et) + ' still gets you there, and slower ' + (f.kind === 'cut' ? 'keeps more muscle.' : 'puts on less fat.') };
      }
    }
    var wks = nw && fin(nw.cutWeeks) ? nw.cutWeeks : 0;
    // and only where there is a cut to take a break from: what the body burns, well over what the plan allows
    if (f.kind === 'cut' && wks >= 10 && g.goalLb && g.now - g.goalLb > 2 && cur && nw.maint > cur + 150) {
      return { k: 'break', go: 'plan', say: 'Open my plan', h: 'Think about a break from the cut',
        b: 'This is week ' + wks + '. Two to four weeks at about ' + fmtBig(Math.round(nw.maint / 50) * 50) + ' a day makes the next stretch easier to keep.' };
    }
    return null;
  }

  /* What was last answered, while it still holds. A change gets a week
     before anything else is asked: the scale needs at least that long to
     show what it did, and a card with a new idea every morning is a nag.
     One thing breaks the quiet of a "Not now" \u2014 losing fast with the lifts
     going down, which is muscle. */
  function said(f) {
    var v = readLS(LS), g = f.g;
    if (!v || !v.on) return null;
    var age = daysFrom(v.on);
    if (age < 0) return null;
    if (v.did) return age < QUIET && g && g.target === v.at ? v : null;   // changed by hand since: theirs, and nothing of ours to undo
    return age < (v.k === 'break' ? QUIET_BREAK : QUIET) ? v : null;
  }
  function adviceHTML(f) {
    var v = said(f), a = v && v.did ? null : advise(f);
    if (v && v.did) {
      return '<div class="tr-go-one is-done" role="status"><p><b>You\u2019re now eating ' + fmtBig(v.at) + ' a day,</b> from ' + fmtBig(v.from) + '. Give it a week: the scale needs that long to answer.</p>' +
        (v.was ? '<div class="tr-go-acts"><button type="button" class="ghost" data-t="goundo">Undo</button></div>' : '') + '</div>';
    }
    if (a && v && !(a.k === 'guard' && v.k !== 'guard')) {
      return '<p class="tr-go-calm">Kept as it is. This looks again ' + esc(day(plusDays((v.k === 'break' ? QUIET_BREAK : QUIET) - daysFrom(v.on)))) + '.</p>';
    }
    if (a) {
      var main = a.to ? '<button type="button" class="tr-go-yes" data-t="goyes" data-v="' + a.k + '" data-kcal="' + a.to + '">Use ' + fmtBig(lands(a.to)) + '</button>'
        : a.t ? '<button type="button" class="tr-go-yes" data-t="' + a.t + '">' + esc(a.say) + '</button>'
        : '<button type="button" class="tr-go-yes" data-t="gogo" data-v="' + a.go + '">' + esc(a.say) + '</button>';
      return '<div class="tr-go-one" role="group" aria-label="One change to try"><span class="tr-go-k">One change to try</span>' +
        '<b class="tr-go-h3">' + esc(a.h) + '</b><p>' + esc(a.b) + '</p>' +
        '<div class="tr-go-acts">' + main + '<button type="button" class="ghost" data-t="gono" data-v="' + a.k + '"' + (a.to ? ' data-kcal="' + a.to + '"' : '') + '>' +
          (a.to && f.g && f.g.target ? 'Keep ' + fmtBig(f.g.target) : 'Not now') + '</button></div></div>';
    }
    return f.kind ? calmHTML(f) : '';
  }
  /* Nothing to change is an answer, and the one a coach gives most weeks.
     Only once there is enough to have judged it by. */
  function calmHTML(f) {
    var g = f.g, say = '';
    if (recomp(f)) say = 'Nothing to change. The scale is flat, but your waist is down ' + inch(-f.waCh) + ' and your lifts are holding: that\u2019s fat coming off.';
    else if (!g || !g.three || f.p.n < 2) return '';
    else if (falling(f.p)) return '';
    else if (g.per && (g.lateDays > 6 || !g.arrive)) say = 'Behind the date, and your target already makes up for it. Stay with it.';
    else say = 'Nothing to change this week.';
    return '<p class="tr-go-calm"><i aria-hidden="true">\u2713</i> ' + esc(say) + '</p>';
  }

  // ------------------------------------------------------------ how far along
  function whenSay(f) {
    var g = f.g;
    if (!g.now) return 'Weigh in tomorrow morning and this starts counting.';
    if (g.rate === null) return 'A few more mornings on the scale and your pace shows here.';
    if (g.arrive && g.goalBy && g.lateDays !== null) {
      return Math.abs(g.lateDays) <= 6 ? 'On track for ' + day(g.goalBy) + '.'
        : 'At this pace you get there ' + day(g.arrive) + '. Your date is ' + day(g.goalBy) + '.';
    }
    if (g.arrive) return 'At this pace you get there around ' + day(g.arrive) + '.';
    return flat(f) || !g.three ? 'The scale is holding still right now, so there\u2019s no date yet.'
      : (g.rate < 0) === (f.kind === 'cut') ? 'Moving the right way, too slowly yet to give a date.'
      : 'The scale is going the other way right now, so there\u2019s no date yet.';
  }
  function topHTML(f) {
    var g = f.g, k = f.kind, h = '', sub = '', bar = '', act = '';
    if (!k) {
      h = 'What are you working toward?';
      sub = 'Pick a goal and this page shows how close you are: the scale, your lifts, your waist and photos.';
      act = '<div class="tr-go-acts"><button type="button" class="tr-go-yes" data-t="gogo" data-v="plan">Set a goal</button></div>';
    } else if (k !== 'keep' && g.goalLb) {
      var sgn = k === 'cut' ? 1 : -1, done = g.now && g.from ? Math.round((inU(g.from) - inU(g.now)) * sgn * 10) / 10 : 0;
      var left = g.now ? Math.round((inU(g.now) - inU(g.goalLb)) * sgn * 10) / 10 : null;
      if (left === null) h = 'To ' + wt(g.goalLb);
      else if (left <= 0) { h = 'You\u2019re at your goal, ' + wt(g.goalLb); sub = 'Set the next one when you\u2019re ready.'; }
      else h = (done >= 0.5 ? fmtN(done) + ' ' + unit() + (k === 'cut' ? ' down, ' : ' up, ') : '') + fmtN(left) + (done >= 0.5 ? '' : ' ' + unit()) + ' to go';
      if (!sub) sub = whenSay(f);
      var pc = pct(g);
      if (pc !== null) {
        bar = '<div class="tr-go-bar" role="img" aria-label="' + pc + '% of the way from ' + esc(wt(g.from)) + ' to ' + esc(wt(g.goalLb)) + '"><i style="width:' + pc + '%"></i></div>' +
          '<div class="tr-go-ends"><span>' + esc(wt(g.from)) + (g.fromDay ? ', ' + esc(day(g.fromDay)) : '') + '</span><b>' + pc + '%</b><span>' + esc(wt(g.goalLb)) + '</span></div>';
      }
    } else if (!g.now) {
      h = 'Start with the scale';
      sub = 'A few mornings a week is enough to see a trend.';
    } else {
      var r = g.rate === null ? null : inU(g.rate);
      h = r === null || Math.abs(r) < 0.2 ? 'Holding at ' + wt(g.now) : wt(g.now) + ', ' + (r < 0 ? 'down ' : 'up ') + fmtN(Math.abs(r)) + ' a week';
      if (k !== 'keep') {
        sub = 'Add a goal weight and this shows how far along you are.';
        act = '<div class="tr-go-acts"><button type="button" class="ghost" data-t="gogo" data-v="plan">Add a goal weight</button></div>';
      }
    }
    return '<div class="tr-eyebrow tr-go-e"><span>' + (TITLE[k] || 'Your goal') + '</span>' +
        (k ? '<button type="button" class="tr-lnk" data-t="gogo" data-v="plan" aria-label="Change your goal">Change</button>' : '') + '</div>' +
      '<h2 class="tr-go-h">' + esc(h) + '</h2>' + (sub ? '<p class="tr-go-s">' + esc(sub) + '</p>' : '') + bar + act;
  }
  // the share of the way there, the one percent every page says
  function pct(g) {
    if (!g || !g.now || !g.from || !g.goalLb || Math.abs(g.from - g.goalLb) < 1) return null;
    return Math.max(0, Math.min(100, Math.round((g.from - g.now) / (g.from - g.goalLb) * 100)));
  }

  // -------------------------------------------------------- the four proofs
  var MARK = { good: ['\u2713', 'Going well'], look: ['!', 'Worth a look'], wait: ['\u00b7', 'Nothing to judge yet'] };
  function row(o) {
    var m = MARK[o.st];
    return '<div class="tr-go-row" data-go="' + o.id + '">' +
      '<button type="button" class="tr-go-b" data-t="' + o.t + '" data-v="' + o.v + '">' +
        '<i class="tr-go-m is-' + o.st + '" aria-hidden="true">' + m[0] + '</i>' +
        '<span class="tr-go-t"><span class="tr-go-n">' + esc(o.n) + '</span><b>' + esc(o.b) + '</b>' + (o.s ? '<small>' + esc(o.s) + '</small>' : '') +
          '<span class="vis-hidden">. ' + m[1] + '</span></span>' +
        (o.spk ? '<span class="tr-go-spk" aria-hidden="true">' + o.spk + '</span>' : '') +
        (o.btn ? '' : '<span class="tr-mrow-c" aria-hidden="true">\u203a</span>') +
      '</button>' + (o.btn || '') + '</div>';
  }
  function scaleRow(f) {
    var g = f.g, o = { id: 'scale', n: 'Scale', t: 'pgtab', v: 'body', st: 'wait', b: 'No weigh-ins yet', s: 'A few mornings a week is enough' };
    if (g && g.now) {
      var r = g.rate, pw = g.per !== null ? g.per : f.nw && fin(f.nw.plan) ? -f.nw.plan * g.now : null;
      o.b = wt(g.now) + (r === null ? '' : Math.abs(inU(r)) < (f.kind === 'keep' ? 0.2 : 0.1) ? ', holding' : ', ' + (r < 0 ? 'down ' : 'up ') + fmtN(Math.abs(inU(r))) + ' a week');
      o.s = g.stale > 3 ? 'Last weighed ' + day(g.last)
        /* A goal changed and a target typed by hand before it: the calories
           still point the old way, and "your plan is down 0.6" under a goal
           to gain reads as a bug in the card. */
        : pw !== null && Math.abs(inU(pw)) >= 0.1 && (f.kind === 'gain' ? pw < 0 : f.kind === 'cut' && pw > 0) ? 'Your calories are set to ' + (pw < 0 ? 'lose' : 'gain') + ' weight'
        : pw !== null && f.kind !== 'keep' && Math.abs(inU(pw)) >= 0.1 ? 'Your plan is ' + (pw < 0 ? 'down ' : 'up ') + fmtN(Math.abs(inU(pw))) + ' a week' : 'Seven-day average';
      if (r !== null && f.kind) {
        var sh = r / g.now, want = f.kind === 'keep' ? 0 : (pw || 0) / g.now;
        o.st = f.kind === 'cut' && sh <= -0.01 ? 'look'                                       // faster than muscle keeps up with
          : recomp(f) ? 'good'
          : g.lateDays !== null ? (g.lateDays > 6 ? 'look' : 'good')
          : Math.abs(sh - want) <= 0.0025 ? 'good' : 'look';
      }
      var ds = app.days(plusDays(-34), dayKey(new Date())), ys = [];
      // the seven days behind each morning: the trend, without the water
      ds.forEach(function (d, i) {
        if (i < 6) return;
        var v = ds.slice(i - 6, i + 1).map(function (x) { return x.w; }).filter(function (x) { return x > 0; });
        ys.push(v.length ? v.reduce(function (n, x) { return n + x; }, 0) / v.length : null);
      });
      o.spk = app.spkLine(ys);
    }
    return row(o);
  }
  function liftsRow(f) {
    var p = f.p, o = { id: 'lifts', n: 'Lifts', t: 'sub', v: 'lifts', st: 'wait', b: 'Not enough yet', s: 'Lifts done twice in four weeks count here' };
    if (p.n >= 2) {
      var held = p.up + p.flat, down = slipNames(f);
      /* On a cut, holding is the win, so it is counted with what went up.
         Anywhere else a lift that has not moved has not moved. */
      o.b = f.kind === 'cut' ? held + ' of ' + p.n + ' holding or up' : p.up + ' of ' + p.n + ' going up';
      o.s = p.down && down.length ? 'Slipping: ' + down.join(', ') : 'Over the last four weeks';
      o.st = falling(p) ? 'look' : f.kind === 'cut' || !p.up ? (held >= p.n * 0.7 ? 'good' : 'look') : 'good';
      o.spk = app.spkLine(app.strength(), { c: 'tr-spk-g' });
    }
    return row(o);
  }
  function waistRow(f) {
    var l = f.waLast, age = l ? daysFrom(l.k) : null;
    if (S.goWa) {
      return '<div class="tr-go-row tr-go-form" data-go="waist"><label for="trGoWa"><span class="tr-go-n">Waist at the navel, in inches</span>' +
          '<small>In the morning, before eating, without pulling the tape tight</small></label>' +
        '<div class="tr-go-in"><input type="text" id="trGoWa" inputmode="decimal" maxlength="5" autocomplete="off" placeholder="' + (l ? l.v : 'in') + '"' + (age === 0 ? ' value="' + l.v + '"' : '') + '>' +
          '<button type="button" class="tr-go-yes" data-t="gowasave">Save</button><button type="button" class="ghost" data-t="gowa">Cancel</button></div>' +
        '<p class="tr-go-err" id="trGoErr" role="alert">' + esc(S.goErr || '') + '</p></div>';
    }
    var o = { id: 'waist', n: 'Waist', t: 'opentrends', v: 'recomp', st: 'wait', b: 'Not measured yet', s: 'Shows fat coming off when the scale stalls' };
    if (l) {
      var ch = f.waCh, first = f.waSince[0];
      o.b = inch(l.v) + (ch === null ? '' : Math.abs(ch) < 0.25 ? ', holding' : ', ' + (ch < 0 ? 'down ' : 'up ') + inch(Math.abs(ch)));
      o.s = (ch === null ? 'First one ' + day(l.k) : 'Since ' + day(first.k)) +
        (f.waDue ? '. Due' + (f.g && f.g.last === dayKey(new Date()) ? ' today' : ' on your next weigh-in morning') : age === 0 ? '. Measured today' : '');
      if (ch !== null && f.kind) {
        o.st = f.kind === 'gain' ? (ch >= 1 ? 'look' : 'good') : ch >= 0.5 ? 'look' : f.kind === 'keep' || ch <= -0.25 ? 'good' : 'wait';
      }
      var ws = f.waSince.slice(-12).map(function (d) { return d.v; });
      if (ws.length > 2) o.spk = app.spkLine(ws);
    }
    if (f.waDue) { o.btn = '<button type="button" class="ghost tr-go-meas" data-t="gowa">Measure</button>'; o.spk = ''; }
    return row(o);
  }
  /* Photos live in the phone's own store (src/photos.js), which answers
     later than a drawing takes. The row is drawn from the last answer and put
     right, alone, when the new one comes. */
  var PH = null;
  function photoRow() {
    var mon = new Date().toLocaleDateString('en-US', { month: 'long' });
    var o = { id: 'photos', n: 'Photos', t: 'opentrends', v: 'recomp', st: 'wait', b: 'None yet', s: 'A front and a side, once a month. They stay on this phone.' };
    if (PH && PH.months.length) {
      var got = PH.front && PH.side ? 'Front and side' : PH.front ? 'Front' : PH.side ? 'Side' : '';
      o.b = got ? got + ', ' + mon : mon + '\u2019s not taken yet';
      o.st = PH.front && PH.side ? 'good' : 'wait';
      o.s = PH.months.length > 1 ? PH.months.length + ' months to compare, on this phone only' : 'Next month\u2019s goes beside this one. On this phone only.';
      if (PH.months.length === 1 && !got) o.s = 'Put it beside the first. On this phone only.';
    }
    return row(o);
  }
  function fill(root) {
    var ph = window.HHPhotos;
    if (!ph || !ph.state || !root || !root.querySelector('[data-go="photos"]')) return;
    ph.state().then(function (s) {
      PH = s;
      var el = document.querySelector('#trBody [data-go="photos"]');
      if (!el) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = photoRow();
      // nothing new is nothing touched: the row may have the focus
      if (tmp.firstChild.innerHTML !== el.innerHTML) el.innerHTML = tmp.firstChild.innerHTML;
    }).catch(function () { /* no store on this browser: the row says what photos are for */ });
  }
  document.addEventListener('hhphotos', function () { fill(document); });

  function html() {
    var f = facts();
    return '<div class="tr-card tr-goal" id="trGoal" aria-label="Your goal">' + topHTML(f) +
      '<div class="tr-go-rows">' + scaleRow(f) + liftsRow(f) + waistRow(f) + photoRow() + '</div>' +
      adviceHTML(f) + '</div>';
  }

  // ------------------------------------------------------------- the buttons
  function act(t, el) {
    var h = hive(), v = el.getAttribute('data-v'), n = Number(el.getAttribute('data-kcal')) || 0;
    if (t === 'gogo') {
      if (h && v === 'plan' && h.numbers) h.numbers();
      else if (h && h.go) h.go('macros');
      return true;
    }
    if (t === 'goyes') {
      var g0 = h && h.goalNow ? h.goalNow() : null, was = h && h.targetsWere ? h.targetsWere() : null;
      if (n > 0 && g0 && h.setKcal && h.setKcal(n)) {
        writeLS(LS, { k: v, did: 1, on: dayKey(new Date()), from: g0.target, at: h.goalNow().target, was: was });
      }
      draw();
      return true;
    }
    if (t === 'goundo') {
      var d = readLS(LS);
      if (d && d.did && d.was && h && h.targetsBack && h.targetsBack(d.was)) writeLS(LS, { k: d.k, on: dayKey(new Date()) });
      draw();
      return true;
    }
    if (t === 'gono') {
      writeLS(LS, { k: v, on: dayKey(new Date()) });
      if (n > 0 && (v === 'late' || v === 'early') && h && h.goalKeep) h.goalKeep(v, n);
      draw();
      return true;
    }
    if (t === 'gowa') {
      S.goWa = !S.goWa;
      S.goErr = '';
      draw();
      var i = document.getElementById('trGoWa');
      if (i) i.focus();
      return true;
    }
    if (t === 'gowasave') { saveWaist(); return true; }
    return false;
  }
  function saveWaist() {
    var i = document.getElementById('trGoWa'), h = hive();
    if (!i) return;
    var bad = h && h.saveWaist ? h.saveWaist(dayKey(new Date()), i.value) : 'That didn\u2019t save. Try it from Today.';
    if (bad) {
      // said beside the box, which keeps what was typed
      var e = document.getElementById('trGoErr');
      if (e) e.textContent = bad;
      i.focus();
      return;
    }
    S.goWa = false;
    draw();
  }

  /* Signed out, or the account gone: what was answered goes with the rest,
     and so does an Undo that would put one person's calories back into the
     next person's day. */
  function forget() {
    writeLS(LS, null);
    S.goWa = false;
    PH = null;
  }

  return { html: html, act: act, fill: fill, saveWaist: saveWaist, forget: forget, pct: pct, kindOf: kindOf,
    now: function () { var h = hive(); try { return h && h.goalNow ? h.goalNow() : null; } catch (e) { return null; } },
    // for the tests: the facts, and what would be said about them
    advise: advise, facts: facts };
};
