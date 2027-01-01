/* A meal for one day (Blake, 2027-01: the number of meals is set in Settings
 * and when you start, but "should be able to change ad hoc when wanted";
 * asked whether that is for the day or for good: "Just that day").
 *
 * The + beside the meals in the food list adds one and skips one. What is
 * held down hardest is what it must not do: touch the meals of every day.
 * They are one list in storage that a dozen screens read and nine write, so
 * the plan is compared, whole, after each of the ways it gets written.
 *
 * src/dayflags.js (MEXTRA), mDaySlots in src/daystore.js, src/daypick.js. */
const { nourish, goDay } = require('./fixtures/nourish.js');

const TODAY = '2026-12-16', TOMORROW = '2026-12-17';
const plate = (id, x, eaten) => ({ id, x, eaten: eaten ? 1 : 0 });
const LIST = [['b', 'Breakfast', 'b', 25], ['l', 'Lunch', 'l', 30], ['d', 'Dinner', 'd', 35], ['s', 'Snacks', 's', 10]].map(([k, n, t, w]) => ({ k, n, t, w }));
const NAMES = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snacks' };
const wait = (pg, n) => pg.waitForTimeout(n || 150);
const ls = (pg, k) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
const tabs = (pg) => pg.evaluate(() => [...document.querySelectorAll('.dp-meals [data-dpslot]')].map((b) => (b.getAttribute('aria-pressed') === 'true' ? '*' : '') + b.textContent + (b.classList.contains('dp-off') ? ' (off)' : '')).join(', '));
const line = (pg) => pg.evaluate(() => [...document.querySelectorAll('#macroSlots .tl-g')].map((e) => [e.querySelector('.tl-t'), e.querySelector('.tl-hn b')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).join(' ') + (e.classList.contains('tl-skip') ? ' skipped' : '')));
const toast = (pg) => pg.evaluate(() => { const t = document.getElementById('mToast'); return t && !t.hidden ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
const seed = async (pg, o) => {
  await pg.clock.setFixedTime(new Date(2026, 11, 16, o.h || 15, 10));
  await pg.evaluate(([o, LIST, NAMES]) => {
    localStorage.setItem('bsc.macroSlots', JSON.stringify({ list: LIST, names: NAMES }));
    localStorage.setItem('bsc.macroDays', JSON.stringify(Object.assign({}, o.days, { '2026-12-16': o.today || {} })));
    localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
    ['bsc.macroExtra', 'bsc.macroSkip'].forEach((k) => localStorage.removeItem(k));
    if (o.extra) localStorage.setItem('bsc.macroExtra', JSON.stringify(o.extra));
    if (o.cards) localStorage.removeItem('sh.eatLine'); else localStorage.setItem('sh.eatLine', '1');
  }, [o, LIST, NAMES]);
  await pg.reload();
  await pg.click('.tab[data-view="macros"]');
  await wait(pg, 250);
};
const plus = async (pg) => { await pg.click('#plusBtn'); await wait(pg, 250); };
const panel = async (pg) => { await pg.click('.dp-meals [data-dp="meal"]'); await wait(pg); };
const named = async (pg, n) => { await panel(pg); await pg.fill('#dpMealIn', n); await pg.click('.dp-new [data-dpnew=""]'); await wait(pg, 200); };

module.exports = nourish({
  name: 'A meal for one day, and one fewer',
  async suite(t) {
    const day = () => ({ b: [plate('f:egg', 2, 1)], l: [plate(3, 1, 1)], d: [plate(51, 1, 0)] });
    const same = async (pg) => JSON.stringify(await ls(pg, 'bsc.macroSlots')) === JSON.stringify({ list: LIST, names: NAMES });
    let pg = await t.fresh({ viewport: { width: 390, height: 844 } });

    /* ------------------------------------------------------------ one more */
    await seed(pg, { today: day() });
    const before = await pg.evaluate(() => window.__macroLab.ask('d').plan.kcal);
    await plus(pg);
    await panel(pg);
    t.ok('+ beside the meals says it is for today, and offers what the day has not got', await pg.evaluate(() => {
      const x = document.querySelector('#mpList').textContent;
      return /Add a meal, just today/.test(x) && /Your usual meals stay as they are/.test(x) && !!document.querySelector('[data-dpnew^="Afternoon Snack"]') && !document.querySelector('[data-dpnew^="Lunch"]');
    }));
    await pg.click('[data-dpnew^="Afternoon Snack"]');
    await wait(pg, 200);
    t.ok('the meal joins the day where its name puts it, and is the one you are on', await tabs(pg) === 'Breakfast, Lunch, *Afternoon Snack, Dinner, Snacks', await tabs(pg));
    t.ok('and says it is only for today', await toast(pg) === 'Afternoon Snack added, just today.', await toast(pg));
    t.ok('the meals of every day are as they were', await same(pg), JSON.stringify(await ls(pg, 'bsc.macroSlots')));
    const ask = await pg.evaluate(() => ({ d: window.__macroLab.ask('d').plan.kcal, x: window.__macroLab.ask('xafternoonsnack').plan.kcal, all: window.__macroLab.read().meals.reduce((a, m) => a + window.__macroLab.ask(m.k).plan.kcal, 0) }));
    t.ok('its share comes out of the others, and the day is the same size', ask.x > 100 && ask.d < before && Math.abs(ask.all - 2270) < 2, JSON.stringify([before, ask]));
    await pg.click('#mpList .dp-fit .dp-r [data-dpadd], #mpList .dp-r [data-dpadd]');
    await wait(pg);
    await pg.click('.dp-done');
    await wait(pg, 500);
    t.ok('food on it is on the line in the afternoon', (await line(pg)).some((x) => /^\d:\d\d pm Afternoon Snack$/.test(x)) && (await line(pg)).findIndex((x) => /Afternoon/.test(x)) === 2, JSON.stringify(await line(pg)));
    const box = await pg.$('[data-tltime="xafternoonsnack"]');
    t.ok('its time can be changed', !!box);
    await pg.evaluate(() => { const i = document.querySelector('[data-tltime="xafternoonsnack"]'); i.focus(); i.value = '14:20'; i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); });
    await wait(pg, 300);
    t.ok('but not for every day, as it has none', /moved to 2:20 pm/.test(await toast(pg)) && !await pg.$('#mToast [data-tlday]'), await toast(pg));
    await goDay(pg, TOMORROW);
    await wait(pg, 250);
    await plus(pg);
    t.ok('tomorrow has its usual four', (await tabs(pg)).replace('*', '') === 'Breakfast, Lunch, Dinner, Snacks', await tabs(pg));
    await named(pg, 'Pre-Workout');
    t.ok('a meal added to tomorrow is that day\u2019s only', /that day only/.test(await toast(pg)) && Object.keys(await ls(pg, 'bsc.macroExtra')).sort().join() === TODAY + ',' + TOMORROW, await toast(pg) + JSON.stringify(await ls(pg, 'bsc.macroExtra')));
    await pg.click('.dp-done');
    await wait(pg, 500);
    await pg.click('[data-tldo="fill"]');
    await wait(pg, 300);
    t.ok('the Plan screen has a place for it', await pg.evaluate(() => [...document.querySelectorAll('.pd-m .pd-w b')].some((e) => e.textContent === 'Pre-Workout')));
    await pg.click('[data-pd="put"]');
    await wait(pg, 600);
    const planned = (await ls(pg, 'bsc.macroDays'))[TOMORROW] || {};
    t.ok('and planning the day plans for it too', (planned.xpreworkout || []).length > 0 && (planned.d || []).length > 0, JSON.stringify(Object.keys(planned).map((k) => k + planned[k].length)));
    t.ok('with the plan still as it was', await same(pg));

    /* ------------------------------------------------- what it is called */
    // a tortilla: a banana is what the coach says to a snack anyway (src/coach.js), so it is in the list above and says nothing
    await seed(pg, { today: day(), days: { '2026-12-12': { xpreworkout: [plate('f:tortilla', 1, 1)] } }, extra: { '2026-12-12': [{ k: 'xpreworkout', n: 'Pre-Workout', t: 's', a: 'l' }] } });
    await plus(pg);
    await named(pg, 'pre-workout');
    t.ok('a meal had on Saturday and again today is one meal, so it knows what you had', (await ls(pg, 'bsc.macroExtra'))[TODAY][0].k === 'xpreworkout' && await pg.evaluate(() => /Tortilla/i.test(document.querySelector('#mpList .dp-rec').textContent)),
      JSON.stringify(await ls(pg, 'bsc.macroExtra')));
    await named(pg, 'LUNCH');
    t.ok('a name the day has already is that meal', /\*Lunch/.test(await tabs(pg)) && (await ls(pg, 'bsc.macroExtra'))[TODAY].length === 1, await tabs(pg));
    await named(pg, '<b>Tea</b>');
    await named(pg, '\u{1F369}');
    await named(pg, 'Pre Workout!');
    const odd = (await ls(pg, 'bsc.macroExtra'))[TODAY];
    t.ok('any name will do, each its own meal and shown as it was typed', odd.length === 4 && new Set(odd.map((x) => x.k)).size === 4 && odd.every((x) => /^[a-z0-9]+$/.test(x.k)) && /<b>Tea<\/b>/.test(await tabs(pg)) && !await pg.$('.dp-meals [data-dpslot] b'), JSON.stringify(odd) + await tabs(pg));
    await panel(pg);
    await pg.click('.dp-new [data-dpnew=""]');
    await wait(pg);
    t.ok('no name is no meal', (await ls(pg, 'bsc.macroExtra'))[TODAY].length === 4);

    /* ------------------------------------------------------------ one fewer */
    await seed(pg, { today: day() });
    await plus(pg);
    await panel(pg);
    const less = () => pg.evaluate(() => [...document.querySelectorAll('.dp-less button')].map((b) => b.textContent.replace(/\s+/g, ' ')).join(', '));
    t.ok('the meals not eaten yet can be skipped, and say what is planned on them', await less() === 'Dinner1 food plannedSkip, SnacksSkip', await less());
    await pg.click('.dp-less [data-mskip="s"]');
    await wait(pg, 200);
    t.ok('skipped, its tab is struck out and the panel offers it back', /Snacks \(off\)/.test(await tabs(pg)) && /SnacksPut back/.test(await less()), await tabs(pg) + ' | ' + await less());
    await pg.click('.dp-less [data-mskip="s"]');
    await wait(pg, 200);
    t.ok('and back it comes', !/off/.test(await tabs(pg)) && !((await ls(pg, 'bsc.macroSkip')) || {})[TODAY], await tabs(pg));
    await pg.click('.dp-less [data-mskip="d"]');
    await wait(pg, 200);
    t.ok('a planned dinner skipped comes off with its food', /Dinner \(off\)/.test(await tabs(pg)) && !((await ls(pg, 'bsc.macroDays'))[TODAY].d || []).length && /Undo/.test(await toast(pg)), await tabs(pg) + await toast(pg));
    await pg.click('#mToast [data-mskipundo]');
    await wait(pg, 200);
    t.ok('and Undo brings both back, on the list too', !/off/.test(await tabs(pg)) && (await ls(pg, 'bsc.macroDays'))[TODAY].d.length === 1 && !((await ls(pg, 'bsc.macroSkip')) || {})[TODAY]);

    /* -------------------------------------------------- and off it comes */
    await seed(pg, { today: Object.assign(day(), { xlatesnack: [plate('f:apple', 1, 0)] }), extra: { [TODAY]: [{ k: 'xlatesnack', n: 'Late snack', t: 's', a: 'd' }] } });
    await plus(pg);
    await pg.click('[data-dpslot="xlatesnack"]');
    await wait(pg);
    await panel(pg);
    await pg.click('.dp-less [data-mskip="xlatesnack"]');
    await wait(pg, 250);
    t.ok('one added today is taken off, not left as "Skipped", and you are put on a meal the day has', !/Late snack/.test(await tabs(pg)) && /\*/.test(await tabs(pg)) && !((await ls(pg, 'bsc.macroExtra')) || {})[TODAY] && !((await ls(pg, 'bsc.macroSkip')) || {})[TODAY], await tabs(pg));
    t.ok('said so', /^Late snack taken off, and its food came off/.test(await toast(pg)), await toast(pg));
    await pg.click('#mToast [data-mskipundo]');
    await wait(pg, 250);
    t.ok('Undo puts it and its food back', /Late snack/.test(await tabs(pg)) && (await ls(pg, 'bsc.macroDays'))[TODAY].xlatesnack.length === 1, await tabs(pg));

    await pg.click('.dp-done');
    await wait(pg, 500);
    t.ok('Today has it among what is still to eat', await pg.evaluate(() => { window.Hive.go('today'); return /Late snack/.test(document.getElementById('todayRoot').textContent); }));
    await pg.evaluate(() => window.Hive.go('macros'));
    await wait(pg);

    /* ------------------------------------------- every way the plan is saved */
    const plan = async () => { const s = await ls(pg, 'bsc.macroSlots'); return JSON.stringify(s).indexOf('late') < 0 && s.list.length; };
    await pg.click('#macroMore');
    await pg.click('#macroAddMeal');
    await wait(pg);
    t.ok('the manager of every day\u2019s meals counts four', /Meals in your day \(4\)/.test(await pg.evaluate(() => document.getElementById('macroAddPop').textContent)) && !/Late snack/.test(await pg.evaluate(() => document.getElementById('macroAddPop').textContent)));
    await pg.click('#macroAddPop [data-mslotmove="d:1"]');
    await wait(pg);
    t.ok('moving a meal there does not save today\u2019s in', await plan() === 4, JSON.stringify(await ls(pg, 'bsc.macroSlots')));
    await pg.click('#macroAddPop [data-mslotpreset="5"]');
    await wait(pg);
    t.ok('nor does changing how many there are', await plan() === 5, JSON.stringify(await ls(pg, 'bsc.macroSlots')));
    await pg.click('#macroAddPop [data-maddpop="close"]');
    await pg.click('#macroMore');
    await pg.click('[data-mmore="plan"]');
    await wait(pg, 400);
    await pg.evaluate(() => { const f = document.querySelector('#modalRoot [data-mtmfold][aria-expanded="false"]'); if (f) f.click(); });
    await wait(pg);
    t.ok('My plan lists every day\u2019s meals and not today\u2019s', await pg.evaluate(() => { const v = [...document.querySelectorAll('#mtMeals input')].map((i) => i.value).join(); return /Dinner/.test(v) && !/Late snack/.test(v); }));
    await pg.evaluate(() => document.querySelector('#modalRoot [data-mtarg="save"]').click());
    await wait(pg, 400);
    t.ok('nor does saving My plan', await plan() === 5, JSON.stringify(await ls(pg, 'bsc.macroSlots')));
    t.ok('and today still has its late snack', (await line(pg)).some((x) => /Late snack/.test(x)), JSON.stringify(await line(pg)));
    await pg.context().close();

    /* ----------------------------------------------------- on the cards too */
    pg = await t.fresh({ viewport: { width: 390, height: 844 } });
    const X = { [TODAY]: [{ k: 'xlatesnack', n: 'Late snack', t: 's', a: 'd' }] };
    await seed(pg, { today: day(), extra: X, cards: true });
    const cards = () => pg.evaluate(() => [...document.querySelectorAll('#macroSlots [data-mslot]')].map((c) => c.dataset.mslot).join());
    t.ok('a phone on the cards has a card for it, after dinner', await cards() === 'b,l,d,xlatesnack,s', await cards());

    /* --------------------------------------------------- and the other phone */
    await pg.evaluate(() => { const st = JSON.parse(localStorage.getItem('bsc.myStamps') || '{}'); st.xm = { '2026-12-16': 5 }; localStorage.setItem('bsc.myStamps', JSON.stringify(st)); });
    await pg.reload();
    await wait(pg, 300);
    const sent = await pg.evaluate(() => (window.__macroLab.payload().xm || {})['2026_12_16'] || null);
    t.ok('a phone says what it has added', !!sent && JSON.stringify(sent.v) === JSON.stringify(X[TODAY]), JSON.stringify(sent));
    await seed(pg, { today: day(), cards: true });
    t.ok('with none, nothing is made up', await cards() === 'b,l,d,s', await cards());
    const got = await pg.evaluate(() => {
      const m = window.__macroLab, enc = '2026_12_16', at = Date.now();
      const on = (v, n) => { m.merge({ xm: { [enc]: { v, at: at + n } } }); return JSON.parse(localStorage.getItem('bsc.macroExtra') || '{}')['2026-12-16'] || null; };
      return {
        add: on([{ k: 'xlatesnack', n: 'Late snack', t: 's', a: 'd' }], 1000),
        bad: [[{ k: 'a"><img>', n: 'x', t: 's' }], [{ k: 'x1', n: 7, t: 's' }], 'late', [{ k: 'x1', n: 'x', t: 'zz' }], [null]].map((v, i) => JSON.stringify(on(v, 2000 + i))),
        long: on([{ k: 'xa', n: 'n'.repeat(200), t: 's', a: 5, z: 1 }], 3000),
        off: on([], 4000)
      };
    });
    t.ok('one added on another phone arrives', JSON.stringify(got.add) === JSON.stringify(X[TODAY]), JSON.stringify(got.add));
    t.ok('anything that is not a meal is left out', got.bad.every((x) => x === JSON.stringify(X[TODAY])), JSON.stringify(got.bad));
    t.ok('and only the parts of one that are its own are kept', JSON.stringify(got.long) === JSON.stringify([{ k: 'xa', n: 'n'.repeat(28), t: 's', a: '' }]), JSON.stringify(got.long));
    t.ok('taken off there, it comes off here', got.off === null, JSON.stringify(got.off));
    await pg.context().close();

    /* ------------------------------------------------- it fits, and is legible */
    pg = await t.fresh({ viewport: { width: 320, height: 640 }, colorScheme: 'dark' });
    await seed(pg, { today: day() });
    await plus(pg);
    await panel(pg);
    const bad = await pg.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push('wide');
      document.querySelectorAll('#mpList button, #mpList input').forEach((b) => { const r = b.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5 || r.right > innerWidth + 1) out.push(b.textContent.trim() + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
      document.querySelectorAll('#mpList *').forEach((e) => { if ([...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.95) out.push('type: ' + e.textContent.trim().slice(0, 30)); });
      return out;
    });
    t.ok('at 320 wide, in the dark, every button is a thumb high and nothing is cut off', !bad.length, bad.join(' | '));
  }
});
