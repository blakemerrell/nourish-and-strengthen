/* The coach (redesign 7d, Blake 2026-12: "Put your workout on the timeline and
 * move carbs around it. Sounds good", and "Make suggestions think like a coach,
 * starting with vegetables. Good. I like that").
 *
 * What is held to here:
 *   the workout is on the line, at the time it usually starts or the one given
 *   carbs move toward the meals beside it; calories and the day's totals do not
 *   Not lifting today is a rest day, and can be put back
 *   a plan gives a lunch or a dinner a vegetable, one, and only where it chose
 *   the picker says what a meal still needs, in a coach's order
 *   the cards are what they were
 *
 * src/coach.js. */
const DAY = '2027-01-08', FRI = [2027, 0, 8];     // a Friday
const LIST = [['b', 'Breakfast', 'b', 25], ['l', 'Lunch', 'l', 25], ['d', 'Dinner', 'd', 30], ['s', 'PM snack', 's', 20]].map(([k, n, t, w]) => ({ k, n, t, w }));
const it = (id, x, eaten, more) => Object.assign({ id, x, eaten: eaten ? 1 : 0 }, more || {});
const ATE = { b: [it('f:egg', 3, 1), it('f:oats', 0.5, 1)] };

module.exports = {
  name: 'The coach: the workout on the line, carbs around it, vegetables first',
  async run(t) {
    const q = (p, f, a) => p.evaluate(f, a);
    const wait = (p, n) => p.waitForTimeout(n || 120);
    const tap = async (p, s) => { await p.click(s); await wait(p); };
    const ls = (p, k) => q(p, (k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
    const day = async (p) => ((await ls(p, 'bsc.macroDays')) || {})[DAY] || {};
    const skips = async (p) => ((await ls(p, 'bsc.macroSkip')) || {})[DAY] || [];
    const toast = (p) => q(p, () => { const e = document.getElementById('mToast'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
    const aims = (p) => q(p, () => ({ T: window.__macroLab.targets() }));
    /* `o.lift`: days lifted on (0 is Monday); `o.starts`: [days ago, hour,
       minute] for each workout behind you; `o.done`: today's, the same way. */
    const seed = async (p, o) => {
      await p.clock.setFixedTime(new Date(...FRI, o.h === undefined ? 7 : o.h, o.m || 10));
      await q(p, ([o, LIST, DAY]) => {
        const put = (k, v) => (v === null || v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)));
        put('bsc.macroSlots', { list: o.list || LIST, names: {} });
        put('bsc.macroTargets', { p: 180, f: 70, c: 200 });
        put('bsc.macroProfile', o.profile || { cyc: 0 });
        put('bsc.macroDays', Object.assign({}, o.days, { [DAY]: o.day || {} }));
        put('bsc.macroSkip', o.skip ? { [DAY]: o.skip } : null);
        put('bsc.macroTrained', null);
        if (o.cards) localStorage.removeItem('sh.eatLine'); else localStorage.setItem('sh.eatLine', '1');
        if (!o.lift) { put('bsc.train', null); return; }
        const _ = window.Train._, ms = _.build({ goal: 'grow', dpw: 4, kit: 'gym', lvl: 1, acc: 4, pri: [] }), wo = {};
        ms.id = 'b'; ms.n = 'Winter block'; ms.at = Date.now() - 3 * 864e5;
        const add = (id, n, [ago, h, m], min) => { const d = new Date(2027, 0, 8 - ago, h, m); wo[id] = { id, n, st: +d, en: +d + min * 6e4, x: [] }; };
        (o.starts || []).forEach((s, i) => add('w' + i, 'Push', s, 50));
        if (o.done) add('t', 'Upper A', o.done, 47);
        put('bsc.train', { pr: { u: 'lb', qz: 1, lvl: 1, ld: o.lift }, act: 'b', ms: { b: ms }, cx: {}, ax: {}, wo });
      }, [o, LIST, DAY]);
      await p.reload();
      await p.click('.tab[data-view="macros"]');
      await wait(p, 250);
    };
    // the line as it reads: each stop's time and name, and the workout's own words
    const line = (p) => q(p, () => [...document.querySelectorAll('#macroSlots .tl-g, #macroSlots .tl-now')].map((e) => (e.querySelector('.tl-t') || e).textContent.trim().split('\n')[0] + ' ' + (e.classList.contains('tl-now') ? 'NOW' : (e.querySelector('.tl-hn b') || {}).textContent)));
    const wo = (p) => q(p, () => { const e = document.querySelector('.tl-wo, .tl-woff'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; });
    const put = async (p, v) => {
      await q(p, (v) => { const i = document.querySelector('[data-tltime="wo"]'); i.focus(); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); }, v);
      await wait(p, 500);
    };
    // what each meal is asked for, as the picker says it
    const wants = async (p, names) => {
      const out = {};
      await tap(p, '#plusBtn');
      for (const n of names) {
        await tap(p, '[data-dpslot="' + LIST.find((s) => s.n === n).k + '"]');
        out[n] = await q(p, () => { const s = document.querySelector('.dp-sheet').innerText.replace(/\s+/g, ' '), g = (w) => Number((s.match(new RegExp(w + ' ([\\d,]+) left')) || [0, '-1'])[1].replace(',', '')); return { k: g('Calories'), p: g('Protein'), f: g('Fat'), c: g('Carbs') }; });
      }
      return out;
    };

    /* ------------------------------------------------ on the line, when */
    const FIVE = [[7, 17, 20], [14, 17, 10], [21, 17, 30], [28, 6, 0], [35, 17, 20]];
    let p = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 11 });
    t.ok('on a lifting day the workout is a stop on the line, at the time it usually starts', (await line(p)).some((x) => /^5:20 pm Upper/.test(x)), JSON.stringify(await line(p)));
    t.ok('and it says which meals have more carbs for it', /More carbs at Lunch and Dinner/.test(await wo(p)), await wo(p));
    t.ok('one early morning does not move the usual time', !/^2|^3|^4/.test((await wo(p))), await wo(p));
    await seed(p, { lift: [0, 1, 3], starts: FIVE, day: ATE, h: 11 });
    t.ok('and on a day you do not lift there is none', (await wo(p)) === '', await wo(p));
    await seed(p, { day: ATE, h: 11 });
    t.ok('nor for somebody who never picked lifting days', (await wo(p)) === '', await wo(p));
    await seed(p, { lift: [0, 1, 3, 4], starts: [], day: ATE, h: 11 });
    t.ok('with no workouts to go by, five in the afternoon', /^5:00 pm/.test(await wo(p)), await wo(p));
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: {}, h: 7 });
    t.ok('a day with nothing on it has the workout too', /5:20 pm Upper/.test(await wo(p)) && /Plan today/.test(await q(p, () => document.querySelector('#macroSlots').innerText)), await wo(p));
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, done: [0, 12, 40], day: Object.assign({ l: [it('f:chicken_breast', 2, 1)] }, ATE), h: 15 });
    t.ok('one you have done says so, at the time it was', /^12:40 pm Upper A 47 min Done/.test(await wo(p)), await wo(p));
    t.ok('and the carbs are around when it was', /More carbs at Dinner/.test(await wo(p)) && !/Lunch/.test(await wo(p)), await wo(p));
    t.ok('with nothing left to press on it', !await p.$('[data-tlwo], [data-tltime="wo"]'));

    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, done: [0, 12, 40], day: Object.assign({ l: [it('f:chicken_breast', 2, 1)], s: [it('f:banana', 1, 1)] }, ATE), h: 15 });
    t.ok('but not when dinner is all that is left: there is nowhere they came from', /Done$/.test(await wo(p)), await wo(p));

    /* ------------------------------------------------ carbs, and only carbs */
    const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'PM snack'];
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: {}, h: 6 });
    const T = (await aims(p)).T, A = await wants(p, MEALS);
    // the same day, divided by the meals' sizes and nothing else
    const B = Object.fromEntries(LIST.map((s) => [s.n, { k: (4 * T.p + 4 * T.c + 9 * T.f) * s.w / 100, p: T.p * s.w / 100, f: T.f * s.w / 100, c: T.c * s.w / 100 }]));
    const both = JSON.stringify([A, B]), sum = (o, m) => MEALS.reduce((a, n) => a + o[n][m], 0);
    t.ok('the meals either side of the workout are asked for more carbs', A.Lunch.c >= B.Lunch.c + 8 && A.Dinner.c >= B.Dinner.c + 8, both);
    t.ok('and less fat', A.Lunch.f < B.Lunch.f - 2 && A.Dinner.f < B.Dinner.f - 2, both);
    t.ok('the others the other way round', A.Breakfast.c < B.Breakfast.c - 8 && A['PM snack'].c < B['PM snack'].c - 8 && A.Breakfast.f > B.Breakfast.f + 2, both);
    t.ok('no meal’s calories or protein change', MEALS.every((n) => Math.abs(A[n].k - B[n].k) <= 1 && Math.abs(A[n].p - B[n].p) <= 1), both);
    t.ok('and the day adds up to what it did', Math.abs(sum(A, 'k') - sum(B, 'k')) <= 2 && ['p', 'f', 'c'].every((m) => Math.abs(sum(A, m) - sum(B, m)) <= 2), both);
    t.ok('and a meal beside it keeps three fifths of its fat', A.Lunch.f >= 0.6 * B.Lunch.f - 0.5 && A.Dinner.f >= 0.6 * B.Dinner.f - 0.5, both);

    /* ------------------------------------------------ its time, by hand */
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 9 });
    await put(p, '11:30');
    t.ok('a time tapped in moves the workout on the line', /^11:30 am Upper/.test(await wo(p)), await wo(p));
    t.ok('and the carbs with it', /More carbs at Breakfast|More carbs at Lunch/.test(await wo(p)) && !/Dinner/.test(await wo(p)), await wo(p));
    t.ok('said once, with Undo', /^Workout at 11:30 am\. More carbs at Lunch\. ?Undo/.test(await toast(p)), await toast(p));
    await tap(p, '[data-tlundo]');
    t.ok('and Undo puts it back', /^5:20 pm/.test(await wo(p)) && (await skips(p)).length === 0, await wo(p));
    await put(p, '18:15'); await put(p, '19:00');
    t.ok('one time is kept for a day, not two', (await skips(p)).join() === 'wo:t1140', JSON.stringify(await skips(p)));
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: Object.assign({ d: [it('f:chicken_breast', 1, 0)] }, ATE), h: 9 });
    await put(p, '12:00');
    t.ok('food already planned keeps its amounts, and the message says when it would change', /when you plan again\./.test(await toast(p)) && (await day(p)).d[0].x === 1, await toast(p));

    /* ------------------------------------------------ not lifting today */
    await seed(p, { lift: [0, 1, 3, 4], starts: [[7, 17, 20], [14, 17, 20], [8, 17, 20], [11, 17, 20], [10, 17, 20], [1, 17, 20], [3, 17, 20], [4, 17, 20]], day: ATE, h: 11, profile: { cyc: 25 } });
    const lifts = (await aims(p)).T.c;
    await tap(p, '[data-tlwo="open"]');
    t.ok('opened, the workout has one thing to press', (await q(p, () => [...document.querySelectorAll('.tl-wo .tl-foot button')].map((b) => b.textContent).join('|'))) === 'Not lifting today');
    await tap(p, '[data-tlwo="off"]');
    const rest = (await aims(p)).T.c, said0 = await toast(p);
    t.ok('off, it is a rest day: fewer carbs, and the message has both figures', rest < lifts && (await toast(p)).includes('from ' + lifts + ' to ' + rest + ' g'), lifts + ' ' + rest + ' ' + await toast(p));
    t.ok('it stays on the line with a way back', /Workout Not today Put back/.test(await wo(p)), await wo(p));
    await p.reload(); await p.click('.tab[data-view="macros"]'); await wait(p, 250);
    await tap(p, '[data-tlwo="on"]');
    t.ok('Put back is a lifting day again', (await aims(p)).T.c === lifts && /^5:20 pm Upper/.test(await wo(p)), await wo(p));
    t.ok('with nothing planned it does not ask for a plan', !/Plan again/.test(said0), said0);
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: Object.assign({ d: [it('f:chicken_breast', 1, 0)] }, ATE), h: 11 });
    await tap(p, '[data-tlwo="open"]'); await tap(p, '[data-tlwo="off"]');
    t.ok('with a dinner planned it says the meals want planning again, and leaves them alone', /Plan again to fit your meals to it\./.test(await toast(p)) && (await day(p)).d[0].x === 1, await toast(p));
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, done: [0, 9, 0], day: ATE, h: 11, skip: ['wo:off'] });
    t.ok('a workout you did outranks having said you would not', /Done/.test(await wo(p)), await wo(p));

    /* ------------------------------------------------ vegetables, in a plan */
    const veg = (p, id) => q(p, (id) => { const f = window.__macroLab.foods().find((x) => x.id === id); return !!(f && f.veg); }, id);
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 11 });
    await tap(p, '[data-tldo="fill"]');
    const sheet = await q(p, () => [...document.querySelectorAll('.pd-sheet .pd-m, .pd-sheet .pd-wo')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    t.ok('the Plan screen has the workout among the meals, in its place by time', /^Lunch/.test(sheet[0]) && /^Upper.*5:20 pm$/.test(sheet[1]) && /^Dinner/.test(sheet[2]), JSON.stringify(sheet));
    t.ok('and the carbs of the meals beside it', /g protein · \d+ g carbs/.test(sheet[0]) && /g protein · \d+ g carbs/.test(sheet[2]) && !/g carbs/.test(sheet[3]), JSON.stringify(sheet));
    let plans = 0, greens = 0, many = 0, kept = 0;
    for (let i = 0; i < 6; i++) {
      if (i) { await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 11, lists: null }); await tap(p, '[data-tldo="fill"]'); }
      for (let j = 0; j < i; j++) { await tap(p, '[data-pdre="l"]'); await tap(p, '[data-pdre="d"]'); }
      await tap(p, '[data-pd="put"]');
      const d = await day(p);
      for (const sk of ['l', 'd']) {
        plans++;
        const vs = [];
        for (const x of d[sk]) if (await veg(p, x.id)) vs.push(x);
        const dish = await q(p, (ids) => ids.some((id) => { const r = window.RECIPES.find((x) => x.id === id); if (!r) return false; const F = {}; window.__macroLab.foods().forEach((f) => { F[f.id] = f; });
          return r.ingp.reduce((a, g) => a + (F['f:' + g.k] && F['f:' + g.k].veg && !/onion|jalapeno/.test(g.k) ? g.g : 0), 0) / r.servN >= 65; }), d[sk].map((x) => x.id));
        if (dish || vs.length) greens++;
        if (vs.length > 1 || (dish && vs.some((x) => x.why === 'veg'))) many++;
        if (vs.every((x) => x.why !== 'veg' || x.x > 0)) kept++;
      }
    }
    t.ok('every lunch and dinner it plans has a vegetable', greens === plans, greens + ' of ' + plans);
    t.ok('one, and none beside a dish that has its own', many === 0 && kept === plans, many + ' of ' + plans);

    /* --------------------------------- and not where you chose the food */
    await seed(p, { day: Object.assign({ d: [it('f:chicken_breast', 1, 0), it('f:rice_cooked', 1, 0)] }, ATE), h: 11 });
    await tap(p, '[data-tldo="fill"]'); await tap(p, '[data-pd="put"]');
    t.ok('a dinner you planned yourself is not given one', (await day(p)).d.map((x) => x.id).join() === 'f:chicken_breast,f:rice_cooked', JSON.stringify((await day(p)).d));

    /* ------------------------------------------------ the picker's coach */
    const say = (p) => q(p, () => { const e = document.querySelector('.dp-fit .dp-say'); return e ? e.textContent : ''; });
    const lunch = async (p) => { await tap(p, '#plusBtn'); await tap(p, '[data-dpslot="l"]'); };
    const fits = (p) => q(p, () => [...document.querySelectorAll('.dp-fit [data-dpadd]')].map((b) => b.dataset.dpadd.split('|')[1]));
    await seed(p, { day: ATE, h: 12 });
    await tap(p, '#plusBtn');
    t.ok('an empty lunch is told what to aim for, in order', (await say(p)) === 'Aim for protein, a vegetable and carbs.', await say(p));
    let f = await fits(p);
    t.ok('and offered a dish, a protein and a vegetable', f.length === 3 && !/^f:/.test(f[0]) && await veg(p, f[2]), f.join());
    await seed(p, { day: Object.assign({ l: [it('f:chicken_breast', 2, 1)] }, ATE), h: 12 });
    await lunch(p);
    t.ok('with the protein on it, a vegetable comes first', /^Still needs a vegetable/.test(await say(p)) && await veg(p, (await fits(p))[0]), (await say(p)) + ' ' + await fits(p));
    await seed(p, { lift: [0, 1, 3, 4], starts: FIVE, day: Object.assign({ l: [it('f:chicken_breast', 2, 1), it('f:broccoli', 0.3, 1)] }, ATE), h: 12 });
    await lunch(p);
    t.ok('before a workout it says so, and it is carbs', (await say(p)) === 'Before lifting: carbs.', await say(p));
    await seed(p, { day: Object.assign({ l: [it('f:chicken_breast', 2, 1), it('f:rice_cooked', 1.25, 1)] }, ATE), h: 12 });
    await lunch(p);
    const full = await say(p), ff = await fits(p);
    t.ok('a full lunch without one is offered a vegetable, and nothing else', full === 'A vegetable would finish it.' && ff.length === 1 && await veg(p, ff[0]), full + ' ' + ff);
    await seed(p, { day: Object.assign({ l: [it('f:chicken_breast', 2, 1), it('f:rice_cooked', 3, 1)] }, ATE), h: 12 });
    await lunch(p);
    t.ok('and one that is over is offered nothing more', (await fits(p)).length === 0 && (await say(p)) === '', (await say(p)) + ' ' + await fits(p));
    await seed(p, { day: {}, h: 7 });
    await tap(p, '#plusBtn');
    f = await fits(p);
    t.ok('breakfast is not told to have one', !/vegetable/.test(await say(p)) && /protein/.test(await say(p)), await say(p));
    t.ok('nor offered salmon', !f.some((x) => /salmon|tuna|chicken_breast/.test(x)), f.join());

    /* --------------------------------------------------------- the cards */
    await seed(p, { cards: 1, lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 11 });
    const C = await q(p, () => ({ wo: !!document.querySelector('[data-tlwo], .tl-wo, .pd-wo'), t: document.querySelector('#view-macros').innerText }));
    t.ok('the cards have no workout stop and no word of any of it', !C.wo && !/More carbs at/.test(C.t));
    await p.click('#macroFill'); await wait(p, 300);
    t.ok('and Fill there adds no vegetable of its own', !Object.values(await day(p)).some((m) => Array.isArray(m) && m.some((x) => x.why === 'veg')), JSON.stringify(await day(p)));

    /* ------------------------------------------------------- 320, by hand */
    const s = await t.fresh({ viewport: { width: 320, height: 640 } });
    await seed(s, { lift: [0, 1, 3, 4], starts: FIVE, day: ATE, h: 11 });
    await tap(s, '[data-tlwo="open"]');
    const big = (p, sel) => q(p, (sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }), sel);
    const hits = (await big(s, '.tl-wo button, .tl-wo label'));
    t.ok('at 320 the workout’s own taps are 44 or more', hits.length === 3 && hits.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(hits));
    t.ok('and nothing runs off the side', await q(s, () => document.documentElement.scrollWidth <= innerWidth));
    await tap(s, '[data-tldo="fill"]');
    const wt = await big(s, '.pd-wo label');
    t.ok('nor on the Plan screen, where its time is one too', wt.length === 1 && wt[0][1] >= 44 && await q(s, () => { const e = document.querySelector('.pd-sheet'); return e.scrollWidth <= e.clientWidth + 1; }), JSON.stringify(wt));
    await q(s, () => { const i = document.querySelector('.pd-wo input'); i.focus(); i.value = '13:30'; i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); });
    await wait(s, 600);
    const moved = await q(s, () => [...document.querySelectorAll('.pd-sheet .pd-m, .pd-sheet .pd-wo')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    t.ok('changed there, the plan is worked out again around it', /1:30 pm/.test(moved[1]) && /^Upper/.test(moved[1]), JSON.stringify(moved));
  },
};
