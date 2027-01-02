/* Numbers in Train that told Blake something that was not so (2027-01-01,
 * from a coach's read of every screen: "I love all the statistics and the
 * charts but it sure feels really busy", and then, asked what to do first,
 * "Fix the wrong numbers").
 *
 *  1) Strength went up 7.9% for somebody whose strength never moved, because
 *     a block asks for fewer reps to spare each week and the sum read only
 *     the reps.
 *  2) Progress had 25 lifts up and none down in "4 weeks" while the Lifts
 *     list, also "in 4 weeks", had the same lifts falling.
 *  3) Sets added by the block asked for more reps than the tired set before
 *     them, and showed a Previous for sets that never happened.
 *  4) On New Year's Day the block calendar cut the end off every December
 *     date. */
module.exports = {
  name: 'Train: the numbers say what happened',
  async run(t) {
    const p = await t.fresh({ viewport: { width: 390, height: 844 } });

    /* A bench of 185, one session a week for four weeks, the plan asking 3,
       2, 1 then 0 to spare. `reps` is what was done; q what was logged. */
    const weeks = (reps, q, extra) => p.evaluate(({ reps, q, extra }) => {
      const _ = window.Train._, now = Date.now(), D = 864e5, wo = {};
      reps.forEach((r, w) => {
        const st = now - (24 - 7 * w) * D, rs = Array.isArray(r) ? r : [r, r, r];
        wo['x' + w] = { id: 'x' + w, st, en: st + 36e5, u: 'lb', ms: '', w: -1, d: -1, n: 'Upper', dl: extra && extra.dl === w ? 1 : 0,
          x: [{ e: (extra && extra.e) || 'bb-bench', pq: 3 - w, s: rs.map((n, j) => {
            const s = { w: extra && extra.w !== undefined ? extra.w : 185, r: n, t: st + j * 2e5 }, v = q && q[w] && q[w][j];
            if (Number.isFinite(v)) s.q = v;
            return s; }) }], sr: {}, fb: {} };
      });
      localStorage.setItem('bsc.macroWeights', JSON.stringify((extra && extra.scale) || {}));
      localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1, rq: 1 }, act: '', ms: {}, cx: {}, ax: {}, wo }));
      localStorage.removeItem('bsc.trainStamps');
      _.reload();
      const g = _.progress(now), l = _.lift4(_.liftLines(0, Infinity)[(extra && extra.e) || 'bb-bench']);
      return { idx: window.Train.strengthWeeks().map((k) => k.idx), up: g.up, flat: g.flat, down: g.down, ch: l && Math.round(l.ch * 1000) / 10 };
    }, { reps, q, extra });

    /* ---- 1. effort is not strength ---- */
    let r = await weeks([8, 9, 10, 11], [[3, 3, 3], [2, 2, 2], [1, 1, 1], [0, 0, 0]]);
    t.ok('the same strength done closer to failure each week is level, not up', r.idx.every((v) => v === 100) && r.flat === 1 && !r.up, JSON.stringify(r));
    r = await weeks([8, 9, 10, 11]);
    t.ok('with Spare left blank, the plan’s own reps to spare are taken', r.idx.every((v) => v === 100) && r.flat === 1, JSON.stringify(r));
    r = await weeks([8, 10, 12, 14], [[3, 3, 3], [2, 2, 2], [1, 1, 1], [0, 0, 0]]);
    t.ok('and real strength still shows: three more reps than effort explains is up', r.up === 1 && r.ch > 7 && r.ch < 9, JSON.stringify(r));
    r = await weeks([8, 8, 8, 8]);
    t.ok('the same reps with three fewer left is down, where the reps alone said level', r.down === 1, JSON.stringify(r));
    // one answer, on the last set: week one had four left where the plan said three, so the sets before it had one more as well
    r = await weeks([[9, 9, 9], 9, 10, 11], [[null, null, 4]]);
    const one = r.idx[1];
    r = await weeks([[9, 9, 9], 9, 10, 11]);
    t.ok('one answer on the last set speaks for the sets before it', one < r.idx[1], JSON.stringify({ one, blank: r.idx[1] }));
    r = await weeks([8, 9, 10, 5], null, { dl: 3 });
    t.ok('a deload is not a loss of strength', r.idx.length === 3 && !r.down, JSON.stringify(r));

    /* ---- a lift that lifts you, on a cut ---- */
    const scale = {};
    for (let i = 0; i < 28; i++) { const d = new Date(Date.now() - i * 864e5); scale[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = 190 + i / 4; }
    r = await weeks([8, 9, 10, 11], null, { e: 'pullup', w: 0, scale });
    t.ok('pull-ups hold level while you get lighter', r.flat === 1 && Math.abs(r.ch) < 0.5, JSON.stringify(r));
    r = await p.evaluate(() => { const f = (w) => window.Train._.trendE1({ e: 'pullup', pq: 2, s: [{ w, r: 8 }] }, { u: 'lb', bw: 190 }); return Math.round((f(15) / f(10) - 1) * 1000) / 10; });
    t.ok('five pounds more on the belt is a few per cent, not half again', r > 2 && r < 3, String(r));
    r = await p.evaluate(() => { const _ = window.Train._; return [_.trendE1({ e: 'as-pullup', s: [{ w: 60, r: 8 }] }, { u: 'lb' }), _.trendE1({ e: 'leg-press', s: [{ w: 0, r: 8 }] }, { u: 'lb' })]; });
    t.ok('help with no weigh-in, or a machine logged without its weight, is nothing to go on', r.join() === '0,0', r.join());

    /* ---- 2. one rule for "four weeks" ---- */
    await p.evaluate(() => {
      const _ = window.Train._, now = Date.now(), D = 864e5, wo = {};
      const plan = { 'bb-bench': [8, 9, 11, 13], 'bb-row': [12, 12, 11, 10], 'leg-press': [8, 9, 10, 11], 'lat-pd': [10, 11, 13, 15] };
      // and a block before it that ended stronger, which the list used to measure from
      [45, 38, 31].forEach((ago, w) => { const st = now - ago * D; wo['o' + w] = { id: 'o' + w, st, en: st + 36e5, u: 'lb', ms: '', w: -1, d: -1, n: 'Old', dl: w === 2 ? 1 : 0,
        x: Object.keys(plan).map((e) => ({ e, pq: 1, s: [{ w: 100, r: w === 2 ? 5 : 14, t: st }] })), sr: {}, fb: {} }; });
      [0, 1, 2, 3].forEach((w) => { const st = now - (23 - 7 * w) * D; wo['n' + w] = { id: 'n' + w, st, en: st + 36e5, u: 'lb', ms: '', w: -1, d: -1, n: 'New', dl: 0,
        x: Object.keys(plan).map((e) => ({ e, pq: 3 - w, s: [{ w: 100, r: plan[e][w], t: st }] })), sr: {}, fb: {} }; });
      localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1, rq: 1 }, act: '', ms: {}, cx: {}, ax: {}, wo }));
      localStorage.removeItem('bsc.trainStamps'); _.reload();
    });
    await p.click('.tab[data-view="train"]');
    await p.click('[data-t="sub"][data-v="progress"]');
    const box = await p.evaluate(() => { const e = document.querySelector('.tr-wkr-s .tr-wkv'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
    r = await p.evaluate(() => ({ pill: document.querySelector('.tr-chk-conf').textContent, big: document.querySelector('.tr-wkr-s .tr-kpi-val').textContent }));
    t.ok('the percent beside On track says what it is a percent of', /^● \d+% logged$/.test(r.pill), JSON.stringify(r));
    /* Four lifts done on one day each, all up the same: the line is up that
       much, not that much four times over. */
    r = await p.evaluate(() => {
      const _ = window.Train._, now = Date.now(), wo = {}, was = localStorage.getItem('bsc.train');
      ['bb-bench', 'bb-row', 'leg-press', 'lat-pd'].forEach((e, d) => [0, 1].forEach((w) => { const st = now - (12 - 7 * w - d) * 864e5;
        wo[e + w] = { id: e + w, st, en: st + 36e5, u: 'lb', ms: '', w: -1, d: -1, n: 'x', x: [{ e, pq: 2, s: [{ w: w ? 104 : 100, r: 10, t: st }] }], sr: {}, fb: {} }; }));
      localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1 }, act: '', ms: {}, cx: {}, ax: {}, wo })); localStorage.removeItem('bsc.trainStamps'); _.reload();
      const l = _.strLine(now - 28 * 864e5, now);
      localStorage.setItem('bsc.train', was); _.reload(); _.draw();
      return l.map((v) => Math.round(v * 10) / 10);
    });
    t.ok('four lifts each up 4% draw a line up 4%', r[0] === 100 && r[r.length - 1] === 104, r.join());
    await p.click('[data-t="sub"][data-v="history"]');
    await p.click('[data-t="sub"][data-v="lifts"]');
    const list = await p.evaluate(() => { const n = (c) => document.querySelectorAll('.tr-l-c.' + c).length; return { s: '▲' + n('up') + ' ●' + n('eq') + ' ▼' + n('dn'),
      said: [...document.querySelectorAll('.tr-l-c')].map((e) => e.textContent), note: /reps you had left/.test(document.querySelector('.tr-lifts-l .tr-note').textContent) }; });
    t.ok('the Lifts box and the Lifts list count the same lifts up, level and down', box === list.s && list.s === '▲2 ●1 ▼1', JSON.stringify({ box, list }));
    t.ok('the list says over how long, and how it counts', list.said.every((s) => / in 3 weeks$/.test(s)) && list.note, JSON.stringify(list));

    /* ---- 3. a set the block added ---- */
    const curl = (q) => p.evaluate((q) => {
      const _ = window.Train._, now = Date.now(), st = now - 7 * 864e5;
      const x = { e: 'seated-curl', pq: 2, s: [13, 13, 12].map((r, j) => ({ w: 37.5, r, t: st + j, ...(q ? { q: q[j] } : {}) })) };
      localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1 }, act: '', ms: {}, cx: {}, ax: {}, wo: { a: { id: 'a', st, en: st + 36e5, u: 'lb', ms: '', w: -1, d: -1, n: 'Legs', x: [x], sr: {}, fb: {} } } }));
      localStorage.removeItem('bsc.trainStamps'); _.reload();
      const lib = _.lib('seated-curl');
      const l = _.liveEx('seated-curl', 5, Object.assign({ rir: 2 }, _.target(lib, null, 0, 0, false, 2)));
      return { w: l.s.map((s) => s.tw), r: l.s.map((s) => s.tr), pb: l.s.map((s) => s.pb || 0) };
    }, q);
    r = await curl();
    t.ok('two sets added to 13, 13, 12 ask no more than the last of them', r.r[3] === r.r[2] && r.r[4] === r.r[2] && r.r[2] < r.r[0], JSON.stringify(r));
    t.ok('and are known to have no last time of their own', r.pb.join() === '0,0,0,1,1', JSON.stringify(r));
    await p.evaluate(() => { const st = window.Train._.state(); st.S.sub = 'block'; st.S.browse = false; window.Train._.draw(); });
    await p.click('[data-t="empty"]');
    await p.click('[data-t="addex"]');
    await p.click('.tr-pick[data-e="seated-curl"]');
    await p.click('[data-t="addset"][data-x="0"]');
    r = await p.evaluate(() => [...document.querySelectorAll('.tr-set .tr-prev')].map((e) => e.textContent));
    t.ok('so Previous is blank beside them, not a copy of the third', r.join('|') === '37.5 × 13|37.5 × 13|37.5 × 12|—', JSON.stringify(r));
    await p.close();

    /* ---- 4. last year's dates on the block calendar, at the narrowest ---- */
    const n = await t.fresh({ viewport: { width: 320, height: 700 } });
    r = await n.evaluate(() => {
      const _ = window.Train._, ms = _.build({ goal: 'grow', dpw: 4, kit: 'gym', lvl: 1, acc: 4, pri: [] }), wo = {}, y = new Date().getFullYear() - 1;
      ms.id = 'ny'; ms.n = 'New year';
      [0, 1, 2, 3].forEach((d) => { const st = new Date(y, 11, 20 + d, 9).getTime(), pl = _.plan(ms, 0, d);
        wo['d' + d] = { id: 'd' + d, st, en: st + 36e5, u: 'lb', ms: 'ny', w: 0, d, n: pl.n, x: pl.x.map((x) => ({ e: x.e, s: [{ w: 50, r: 10, t: st }] })), sr: {}, fb: {} }; });
      localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1 }, act: 'ny', ms: { ny: ms }, cx: {}, ax: {}, wo }));
      localStorage.removeItem('bsc.trainStamps'); _.reload(); _.state().S.gridAll = true;
      return y;
    });
    const year = r;
    await n.click('.tab[data-view="train"]');
    await n.evaluate(() => { const b = document.querySelector('[data-t="gridall"]'); if (b && !document.querySelector('.tr-gc.done')) b.click(); });
    r = await n.evaluate(() => [...document.querySelectorAll('.tr-gc.done')].map((c) => ({ s: c.textContent, a: c.getAttribute('aria-label'), cut: c.scrollWidth - c.clientWidth })));
    t.ok('a session done last year fits its box, day and all', r.length === 4 && r[0].s === '✓ Dec 20' && r.every((c) => c.cut <= 0), JSON.stringify(r));
    t.ok('and a screen reader still hears the year', r.length === 4 && r.every((c) => c.a.indexOf(String(year)) > 0), JSON.stringify(r));
    await n.close();
  }
};
