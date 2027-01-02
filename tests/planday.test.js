/* The Plan screen (redesign 7c, Blake 2026-12: "balance all macros in the
 * plan", "Rotate my favorites", and "Start the Plan screen next").
 *
 * What is held to here:
 *   nothing is written until Put it on my day, and all of it can be undone
 *   what you ate, locked, or planned yourself is not touched unless you ask
 *   your own list comes first and takes turns; Replan moves one meal only
 *   a plan lands on the day's numbers, in portions somebody would serve
 *   the cards keep Fill, Rebalance and Sweep: this is the Timeline's
 *
 * src/planday.js. */
const { goDay } = require('./fixtures/nourish.js');

const DAY = '2027-01-08', FRI = [2027, 0, 8];     // a Friday
const LIST = [['b', 'Breakfast', 'b', 25], ['l', 'Lunch', 'l', 25], ['d', 'Dinner', 'd', 30], ['s', 'Snacks', 's', 20]].map(([k, n, t, w]) => ({ k, n, t, w }));
const it = (id, x, eaten, more) => Object.assign({ id, x, eaten: eaten ? 1 : 0 }, more || {});
const back = (n) => { const d = new Date(2027, 0, 8 - n); const p = (v) => String(v).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const ATE = { b: [it('f:egg', 3, 1), it('f:oats', 0.5, 1)] };

module.exports = {
  name: 'The Plan screen: looked at first, then put on the day',
  async run(t) {
    const q = (p, f, a) => p.evaluate(f, a);
    const wait = (p, n) => p.waitForTimeout(n || 120);
    const tap = async (p, s) => { await p.click(s); await wait(p); };
    const ls = (p, k) => q(p, (k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
    const day = async (p, k) => ((await ls(p, 'bsc.macroDays')) || {})[k || DAY] || {};
    const words = (p, s) => q(p, (s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), s);
    const toast = (p) => q(p, () => { const e = document.getElementById('mToast'); return e && !e.hidden ? e.textContent : ''; });
    const seed = async (p, o) => {
      await p.clock.setFixedTime(new Date(...FRI, o.h === undefined ? 11 : o.h, o.m || 20));
      await q(p, ([o, LIST, DAY]) => {
        const put = (k, v) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)));
        put('bsc.macroSlots', { list: o.list || LIST, names: {} });
        put('bsc.macroTargets', o.goals === undefined ? { p: 180, f: 70, c: 200 } : o.goals);
        put('bsc.macroDays', Object.assign({}, o.days, { [DAY]: o.day || {} }));
        put('bsc.mealLists', o.lists || null);
        put('bsc.macroSkip', null);
        if (o.cards) localStorage.removeItem('sh.eatLine'); else localStorage.setItem('sh.eatLine', '1');
      }, [o, LIST, DAY]);
      await p.reload();
      await p.click('.tab[data-view="macros"]');
      await wait(p, 250);
    };
    const open = async (p) => { await tap(p, '#macroMore'); await tap(p, '#macroPlan'); await wait(p, 200); };
    // the sheet as it reads: each meal's name, and its foods with their amounts
    const plan = (p) => q(p, () => Object.fromEntries([...document.querySelectorAll('.pd-m')].map((m) => [m.querySelector('.pd-w b').textContent, [...m.querySelectorAll('.pd-f')].map((f) => f.innerText.replace(/\s+/g, ' ').trim())])));
    const say = async (p) => (await words(p, '.pd-say'))[0];
    const B = (await q(await t.fresh({}), () => window.RECIPES.filter((r) => !r.ext && r.macro && r.macro.p > 20).map((r) => ({ id: r.id, n: r.name, s: r.book + '-' + r.secNum, k: r.macro.kcal }))));
    const lun = B.filter((r) => r.s === '1-3').slice(0, 4);

    /* ------------------------------------------------ looked at, then put */
    let p = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(p, { day: ATE });
    await tap(p, '[data-tldo="fill"]');
    t.ok('Plan the rest opens the plan', /Plan the rest of today/.test((await words(p, '.pd-t'))[0]), JSON.stringify(await words(p, '.pd-t')));
    const first = await plan(p);
    t.ok('with every meal still to come, and the one you ate left out', Object.keys(first).join() === 'Lunch,Dinner,Snacks' && Object.values(first).every((m) => m.length > 0), JSON.stringify(first));
    t.ok('each food has its amount', Object.values(first).every((m) => m.every((f) => /\d|[¼½¾⅓⅔]/.test(f))), JSON.stringify(first));
    t.ok('and nothing is on the day yet', JSON.stringify(await day(p)) === JSON.stringify(ATE), JSON.stringify(await day(p)));
    await tap(p, '[data-pdfrom="usual"]');
    await tap(p, '[data-pdfrom="mine"]');
    t.ok('looking at another way in does not change this one', JSON.stringify(await plan(p)) === JSON.stringify(first));
    await q(p, () => window.__macroLab && window.dispatchEvent(new Event('resize')));
    await tap(p, '[data-pdre="d"]');
    const re = await plan(p);
    t.ok('Replan changes that meal', re.Dinner[0] !== first.Dinner[0], JSON.stringify([first.Dinner, re.Dinner]));
    t.ok('and no other, amounts and all', re.Lunch.join() === first.Lunch.join() && re.Snacks.join() === first.Snacks.join(), JSON.stringify([first, re]));
    t.ok('with the focus still on its button', await q(p, () => document.activeElement && document.activeElement.dataset.pdre === 'd'));
    await tap(p, '[data-pd="put"]');
    await wait(p, 300);
    const on = await day(p);
    t.ok('Put it on my day puts it there, planned and not eaten', ['l', 'd', 's'].every((k) => on[k] && on[k].length === re[{ l: 'Lunch', d: 'Dinner', s: 'Snacks' }[k]].length && on[k].every((i) => !i.eaten && i.by === 'f')), JSON.stringify(on));
    t.ok('what you ate is as it was', JSON.stringify(on.b) === JSON.stringify(ATE.b), JSON.stringify(on.b));
    t.ok('and none of the working is left on a plate', !/"(nu|was|x0|held|i|as|sk)":/.test(JSON.stringify(on)), JSON.stringify(on));
    t.ok('it says so, with Undo', /Planned 3 meals/.test(await toast(p)) && /Undo/.test(await toast(p)), await toast(p));
    t.ok('the sheet is gone', !(await p.$('.pd-sheet')));
    await tap(p, '#mToast [data-tlundo]');
    t.ok('Undo takes all of it off', JSON.stringify(await day(p)).replace(/,?"[lds]":\[\]/g, '') === JSON.stringify(ATE), JSON.stringify(await day(p)));

    /* ------------------------------------------- every way out, unwritten */
    for (const [how, out] of [['Cancel', () => tap(p, '.pd-sheet .dp-back')], ['Escape', () => p.keyboard.press('Escape')], ['the phone’s back', () => p.goBack()]]) {
      await tap(p, '[data-tldo="fill"]');
      await out();
      await wait(p, 250);
      t.ok(how + ' closes it and leaves the day alone', !(await p.$('.pd-sheet')) && !((await day(p)).d || []).length && !!(await p.$('#view-macros:not(.hide)')), JSON.stringify(await day(p)));
    }

    /* ------------------------------------------ it lands, in real portions */
    const offs = [], silly = [];
    for (const goals of [{ p: 180, f: 70, c: 200 }, { p: 120, f: 55, c: 150 }, { p: 205, f: 62, c: 80 }]) {
      for (let n = 0; n < 2; n++) {
        await seed(p, { h: 7, goals });
        await open(p);
        await tap(p, '[data-pd="put"]');
        const r = await q(p, () => {
          const L = window.__macroLab, d = L.read(), T = L.targets(), F = {};
          window.RECIPES.concat(L.foods()).forEach((x) => { F[x.id] = x; });
          return { off: Math.abs(d.tot.kcal - (4 * T.p + 4 * T.c + 9 * T.f)), p: T.p - d.tot.p,
            more: Math.max(...d.meals.map((m) => m.items.filter((i) => i.why).length)), its: d.meals.flatMap((m) => m.items.map((i) => ({ n: F[i.id].name, x: i.x, food: !!F[i.id].food, why: i.why || '', k: F[i.id].macro.kcal * i.x, p: 4 * F[i.id].macro.p * i.x }))) };
        });
        offs.push([Math.round(r.off), Math.round(r.p)]);
        if (r.more > 1) silly.push('a meal with ' + r.more + ' additions');
        r.its.forEach((i) => { if (!i.food && (i.x < 0.25 || i.x > 3 || i.p < 0.11 * i.k) || i.food && i.k < 20) silly.push(i); });
      }
    }
    t.ok('a whole day planned lands within 150 calories and 20 g of protein, whatever the goals', offs.every((o) => o[0] <= 150 && o[1] <= 20), JSON.stringify(offs));
    t.ok('every dish is a quarter of a serving to three, with protein in it, and nothing is a sprinkle', !silly.length, JSON.stringify(silly));

    /* ------------------------------------------- your own list, in turn */
    const lists = Object.fromEntries(lun.map((r) => ['r' + r.id, 'l']));
    const days = { [back(1)]: { l: [it(lun[0].id, 1, 1)] }, [back(9)]: { l: [it(lun[1].id, 1, 1)] }, [back(5)]: { l: [it(lun[2].id, 1, 1)] } };
    await seed(p, { day: ATE, lists, days });
    await open(p);
    const seen = [];
    for (let n = 0; n < 4; n++) { seen.push((await plan(p)).Lunch[0]); await tap(p, '[data-pdre="l"]'); }
    const order = [lun[3], lun[1], lun[2], lun[0]].map((r) => r.n);
    t.ok('My recipes goes through your own lunches, the one you have gone longest without first', order.every((n, i) => seen[i].indexOf(n) === 0), JSON.stringify([order, seen]));
    t.ok('and only then looks in the rest of the book', !order.includes((await plan(p)).Lunch[0].replace(/ [\d¼½¾].*$/, '')), JSON.stringify((await plan(p)).Lunch));

    /* ------------------------------------- partway through, nothing logged */
    await seed(p, { h: 15, days: { [back(1)]: ATE } });
    await open(p);
    t.ok('a breakfast and lunch gone by are not planned', Object.keys(await plan(p)).join() === 'Dinner,Snacks', JSON.stringify(await plan(p)));
    t.ok('their calories are left open, and it says whose they are', /kcal still open/.test(await say(p)) && /Nothing is logged for Breakfast and Lunch/.test(await say(p)), await say(p));

    /* --------------------------------------------------- usual, yesterday */
    const hist = {};
    for (let n = 1; n <= 6; n++) hist[back(n)] = { l: [it('f:chicken_breast', 1.5, 1), it('f:rice_cooked', 1, 1)], d: [it(B.filter((r) => r.s === '1-4')[n].id, 1.25, 1), it('f:rice_cooked', 0.5, 1)], s: [] };
    await seed(p, { day: ATE, days: hist });
    await open(p);
    await tap(p, '[data-pdfrom="usual"]');
    let now = await plan(p);
    t.ok('My usual is what you usually have', /^Chicken breasts/.test(now.Lunch[0]) && /^Cooked rice/.test(now.Lunch[1]), JSON.stringify(now));
    t.ok('and says so where there is not one', now.Dinner.length === 0 && /No usual here yet/.test((await words(p, '.pd-off')).join()), JSON.stringify(await words(p, '.pd-off')));
    await tap(p, '[data-pd="put"]');
    t.ok('and it is yours on the day, not the app’s guess', (await day(p)).l.slice(0, 2).every((i) => !i.by && !i.eaten), JSON.stringify(await day(p)));
    await tap(p, '#mToast [data-tlundo]');
    await open(p);
    await tap(p, '[data-pdfrom="yday"]');
    now = await plan(p);
    t.ok('Yesterday is yesterday’s, as it was', /^Chicken breasts 1 ½ cups/.test(now.Lunch[0]) && /1 ¼ servings/.test(now.Dinner[0]), JSON.stringify(now));
    await tap(p, '[data-pd="put"]');
    const yd = await day(p);
    t.ok('a food had at two meals is at both', yd.d.length === 2 && yd.d[1].id === 'f:rice_cooked', JSON.stringify(yd));
    t.ok('and goes on at the same amounts, not eaten', yd.l.map((i) => i.x).join() === '1.5,1' && yd.d[0].x === 1.25 && !yd.l.concat(yd.d).some((i) => i.eaten || i.by), JSON.stringify(yd));

    /* ------------------------------------------------- what the week has */
    const WK = 'd20270103', din = B.filter((r) => r.s === '2-3')[1];
    await seed(p, { day: ATE });
    await q(p, ([WK, id]) => window.Store.addToWeekDay(WK, 'fri', id, 1, false, 'd'), [WK, din.id]);
    await open(p);
    t.ok('the week’s dinner comes before any choosing', (await plan(p)).Dinner[0].indexOf(din.n) === 0, JSON.stringify([din.n, await plan(p)]));
    await tap(p, '[data-pd="put"]');
    await open(p);
    await tap(p, '[data-pd="clear"]');
    const lineNow = () => q(p, () => document.getElementById('macroSlots').textContent);
    t.ok('cleared, the week’s dinner does not come straight back', (await lineNow()).indexOf(din.n) < 0, await lineNow());
    await tap(p, '#mToast [data-tlundo]');
    t.ok('and Undo has it on the day again', (await day(p)).d.some((i) => i.id === din.id), JSON.stringify(await day(p)));
    await seed(p, { day: ATE });
    await open(p);
    await tap(p, '[data-pdre="d"]');
    t.ok('and can still be swapped', (await plan(p)).Dinner[0].indexOf(din.n) < 0, JSON.stringify(await plan(p)));
    await tap(p, '[data-pd="put"]');
    await open(p);
    await tap(p, '[data-pd="clear"]');
    t.ok('swapped for another, it is not offered again that day', (await q(p, () => document.getElementById('macroSlots').textContent)).indexOf(din.n) < 0);
    await open(p);
    t.ok('by the plan either', (await plan(p)).Dinner[0].indexOf(din.n) < 0, JSON.stringify(await plan(p)));
    await tap(p, '[data-pd="no"]');
    await q(p, ([WK, id]) => window.Store.removeFromWeekDay && window.Store.removeFromWeekDay(WK, 'fri', id), [WK, din.id]);

    /* ------------------------------------------- what you planned yourself */
    const mine = { b: ATE.b, l: [it('f:chicken_breast', 3, 0), it('f:rice_cooked', 0.5, 0)], s: [it('f:banana', 1, 0, { l: 1 })] };
    await seed(p, { day: mine });
    await open(p);
    t.ok('food already planned stays, and says so', /Already planned, so it stays/.test((await words(p, '.pd-m'))[0]) && /^Chicken breasts 3 cups/.test((await plan(p)).Lunch[0]), JSON.stringify(await words(p, '.pd-m')));
    await tap(p, '[data-pdsize="l"]');
    const sized = await plan(p);
    t.ok('and adds nothing to a meal you planned yourself', sized.Lunch.length === 2, JSON.stringify(sized));
    t.ok('Size to fit changes its amounts', sized.Lunch.join() !== 'Chicken breasts 3 cups 420 g,Cooked rice ½ cup 79 g' && /^Chicken breasts/.test(sized.Lunch[0]), JSON.stringify(sized));
    await tap(p, '[data-pdsize="l"]');
    t.ok('Keep as it was puts them back', (await plan(p)).Lunch.join() === 'Chicken breasts 3 cups 420 g,Cooked rice ½ cup 79 g', JSON.stringify(await plan(p)));
    /* Only your own planned meals left: sizing them is all there is to do, so that is what it opens on. */
    const dish = B.filter((r) => r.s === '1-4')[2];
    mine.d = [it(dish.id, 2.5, 0)];
    await seed(p, { day: mine });
    await open(p);
    t.ok('with nothing empty to plan, it opens on your plan sized, and has no starting points', !(await p.$('.pd-sheet .dp-sh')) && (await p.$$('[data-pdsize]')).length === 2 && /Keep as it was/.test((await words(p, '[data-pdsize="d"]'))[0]), JSON.stringify(await plan(p)));
    await tap(p, '[data-pdsize="d"]');
    await tap(p, '[data-pdsize="l"]');
    t.ok('kept as it was, there is nothing to put on the day', await q(p, () => document.querySelector('[data-pd="put"]').disabled) && /^Nothing to change/.test(await say(p)), await say(p));
    await tap(p, '[data-pd="size"]');
    await tap(p, '[data-pd="put"]');
    const sz = await day(p);
    t.ok('Rebalance what’s planned sizes it, and leaves what is locked or eaten', JSON.stringify(sz.s) === JSON.stringify(mine.s) && JSON.stringify(sz.b) === JSON.stringify(mine.b) && sz.l[0].id === 'f:chicken_breast' && sz.d[0].id === dish.id && (sz.l[0].x !== 3 || sz.d[0].x !== 2.5), JSON.stringify(sz));
    await tap(p, '#mToast [data-tlundo]');
    t.ok('and Undo has your amounts back', JSON.stringify((await day(p)).l) === JSON.stringify(mine.l) && JSON.stringify((await day(p)).d) === JSON.stringify(mine.d), JSON.stringify(await day(p)));

    /* ----------------------------------------------------------- cleared */
    const PINS = LIST.map((s) => (s.k === 'd' ? Object.assign({}, s, { pins: [{ id: 'f:milk', x: 1 }] }) : s));
    await seed(p, { list: PINS, day: Object.assign({}, mine, { d: [it('f:milk', 1), it(dish.id, 1)] }) });
    await open(p);
    await tap(p, '[data-pd="clear"]');
    await wait(p, 250);
    const cl = await day(p);
    t.ok('Sweep takes off the plan, and keeps what is eaten, locked or pinned', !(cl.l || []).length && cl.b.length === 2 && cl.s.length === 1 && cl.d.length === 1 && cl.d[0].id === 'f:milk', JSON.stringify(cl));
    await tap(p, '#mToast [data-tlundo]');
    t.ok('with an Undo, which Sweep never had', (await day(p)).l.length === 2 && (await day(p)).d.length === 2, JSON.stringify(await day(p)));
    /* Blake, 2027-01: "What happened to my sweep button to clear away a day
       when I want to reset?" It was only at the foot of the plan. */
    await tap(p, '#macroMore');
    t.ok('Sweep is in the menu by name', /^Sweep$/.test((await words(p, '#macroSweep'))[0]) && await q(p, () => { const b = document.getElementById('macroSweep').getBoundingClientRect(); return b.height >= 44 && b.bottom <= innerHeight; }), JSON.stringify(await words(p, '#macroSweep')));
    await tap(p, '#macroSweep');
    await wait(p, 200);
    t.ok('and does the same from there, without opening the plan', JSON.stringify(await day(p)) === JSON.stringify(cl) && !(await q(p, () => !!document.querySelector('.pd-sheet'))), JSON.stringify(await day(p)));
    t.ok('saying what is still there', /Swept/.test(await toast(p)) && /locked or pinned/.test(await toast(p)), await toast(p));
    await tap(p, '#macroMore');
    t.ok('with nothing left to sweep it is off', await q(p, () => document.getElementById('macroSweep').disabled));
    await p.keyboard.press('Escape');
    await tap(p, '#mToast [data-tlundo]');
    t.ok('and the same Undo', (await day(p)).l.length === 2 && (await day(p)).d.length === 2, JSON.stringify(await day(p)));
    await seed(p, { goals: null, day: { b: [it('f:egg', 3, 1)], l: [it('f:apple', 1)] } });
    await tap(p, '#macroMore');
    await tap(p, '#macroSweep');
    t.ok('it needs no goals, which the plan does', !((await day(p)).l || []).length && (await day(p)).b.length === 1, JSON.stringify(await day(p)));

    /* ------------------------------------------------------- other days */
    await seed(p, { day: ATE });
    await goDay(p, '2027-01-09');
    await open(p);
    t.ok('tomorrow is planned whole', /Plan tomorrow/.test((await words(p, '.pd-t'))[0]) && Object.keys(await plan(p)).length === 4, JSON.stringify(await words(p, '.pd-t')));
    await tap(p, '[data-pd="put"]');
    t.ok('and goes on tomorrow', ((await day(p, '2027-01-09')).d || []).length > 0 && /on tomorrow/.test(await toast(p)), await toast(p));

    /* ---------------------------------------------------- where it is not */
    await seed(p, { day: ATE });
    await tap(p, '#macroMore');
    const menu = () => q(p, () => ['macroPlan', 'macroRebal', 'macroSweep'].map((id) => +(document.getElementById(id).offsetParent !== null)).join(''));
    t.ok('with the Timeline on, one line in the menu plans and rebalances, and Sweep is its own', (await menu()) === '101', await menu());
    await seed(p, { day: ATE, cards: true });
    await tap(p, '#macroMore');
    t.ok('the cards keep Rebalance and Sweep', (await menu()) === '011', await menu());
    await seed(p, { goals: null });
    await open(p);
    t.ok('with no goals yet, it asks for those first', !(await p.$('.pd-sheet')) && !!(await p.$('#modalRoot .sheet')));

    /* --------------------------------------------- a small phone, by hand */
    for (const theme of ['light', 'dark']) {
      const s = await t.fresh({ viewport: { width: 320, height: 640 }, colorScheme: theme });
      await seed(s, { day: { b: mine.b, l: mine.l, s: mine.s } });
      await open(s);
      const bad = await q(s, () => {
        const out = [], sh = document.querySelector('.pd-sheet');
        sh.querySelectorAll('button').forEach((b) => { const r = b.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.push('small: ' + b.textContent); });
        sh.querySelectorAll('*').forEach((e) => { if (e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.95) out.push('type: ' + e.textContent); });
        sh.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 0.5 && !e.closest('.dp-sh')) out.push('wide: ' + e.className); });
        const tabs = sh.querySelector('.dp-sh'); if (tabs.scrollWidth > tabs.clientWidth + 1) out.push('tabs run off');
        return out;
      });
      t.ok('it holds at 320 px, ' + theme, !bad.length, JSON.stringify(bad));
      await tap(s, '[data-pd="no"]');
      await tap(s, '#macroMore');
      const m = await q(s, () => {
        const box = document.getElementById('macroMenu').getBoundingClientRect(), its = [...document.querySelectorAll('#macroMenu [role="menuitem"]')].filter((b) => b.offsetParent !== null);
        return { plan: its.some((b) => b.id === 'macroPlan'), low: Math.min(...its.map((b) => b.getBoundingClientRect().height)), bottom: box.bottom, right: box.right };
      });
      t.ok('and so does the menu it is opened from', m.plan && m.low >= 43.9 && m.bottom <= 641 && m.right <= 320.5, JSON.stringify(m));
      await s.close();
    }
  }
};
