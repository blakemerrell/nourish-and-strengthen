/* A dish of the week's, taken off the day (Blake, 2027-01-01, with a picture
 * of a Friday at 9:16: "Tried to remove item from breakfast and it didn't go
 * away").
 *
 * What the week has for a meal shows on Eat while the meal is empty. Its dots
 * put it on the day, Remove took it off, and the empty meal showed it again.
 * Every button that takes a food off is tried here, on the timeline, in the
 * food list and on the cards, and so is every way back: a no that could not
 * be taken back would be the worse fault, a dinner gone from Eat with nothing
 * said.
 *
 * mWeekOff, src/weekmeals.js. */
const OATS = 46, FRI = '2027-01-01', WK = 'd20261227';
const LIST = [['x', 'Wake Up', 's', 15], ['b', 'Breakfast', 'b', 25], ['l', 'Lunch', 'l', 25], ['d', 'Dinner', 'd', 35]].map(([k, n, t, w]) => ({ k, n, t, w }));

module.exports = {
  name: 'A dish of the week’s, taken off the day',
  async run(t) {
    const q = (p, f, a) => p.evaluate(f, a);
    const wait = (p, n) => p.waitForTimeout(n || 150);
    const tap = async (p, s) => { await p.click(s); await wait(p); };
    const ls = (p, k) => q(p, (k) => JSON.parse(localStorage.getItem(k) || 'null'), k);
    const seed = async (p, o) => {
      await p.clock.setFixedTime(new Date(2027, 0, 1, 9, 16));
      await q(p, ([o, LIST, FRI]) => {
        localStorage.setItem('bsc.macroSlots', JSON.stringify({ list: LIST, names: {} }));
        localStorage.setItem('bsc.macroTargets', JSON.stringify(o.tight ? { p: 205, f: 62, c: 80 } : { p: 180, f: 70, c: 230 }));
        localStorage.setItem('bsc.macroDays', JSON.stringify({ [FRI]: o.day || {} }));
        localStorage.removeItem('bsc.macroSkip');
        if (o.cards) localStorage.removeItem('sh.eatLine'); else localStorage.setItem('sh.eatLine', '1');
      }, [o, LIST, FRI]);
      await p.reload();
      await wait(p, 250);
      await q(p, ([WK, OATS, dinner]) => { window.Store.setOwn(WK, 'fri', 'b', [{ id: OATS, x: 1 }]); if (dinner) window.Store.addToWeekDay(WK, 'fri', dinner, 1, false, 'd'); }, [WK, OATS, o.dinner || 0]);
      await p.click('.tab[data-view="macros"]');
      await wait(p, 250);
    };
    const ghost = (p, sk) => q(p, (sk) => { const e = document.querySelector('[data-tlwk="' + (sk || 'b') + '"]'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, sk);
    const day = async (p) => ((await ls(p, 'bsc.macroDays')) || {})[FRI] || {};
    const toast = (p) => q(p, () => { const e = document.getElementById('mToast'); return e && !e.hidden ? e.textContent : ''; });
    const redraw = (p) => q(p, () => { window.Hive.go('today'); window.Hive.go('macros'); });

    /* ---------------------------------------------------- his own morning */
    let p = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(p, { tight: true, day: { x: [{ id: 'f:banana', x: 2, eaten: 1 }] } });
    const g0 = await ghost(p);
    t.ok('a dish cut down to fit says how much of it is meant', /Cinnamon Raisin Protein Overnight Oats [¼½¾⅓⅔]/.test(g0), g0);
    t.ok('and says it to a screen reader too', /Overnight Oats, [¼½¾⅓⅔] serving, [\d]+ calories/.test(await q(p, () => document.querySelector('[data-tlwk="b"]').getAttribute('aria-label'))), await q(p, () => document.querySelector('[data-tlwk="b"]').getAttribute('aria-label')));
    await tap(p, '[data-tlwkopen="b"]');
    await tap(p, '#macroSlots [data-fe^="rm|"]');
    t.ok('removed from breakfast, it is gone', !(await ghost(p)) && !((await day(p)).b || []).length, await ghost(p));
    t.ok('and says so, with Undo', /Overnight Oats removed/.test(await toast(p)) && /Undo/.test(await toast(p)), await toast(p));
    await redraw(p);
    await wait(p);
    t.ok('it is still gone when you come back', !(await ghost(p)));
    t.ok('from Today as well', await q(p, () => { window.Hive.go('today'); const s = document.getElementById('todayRoot').textContent; window.Hive.go('macros'); return !/Overnight Oats/.test(s); }));
    t.ok('the week itself is as it was', await q(p, ([WK, OATS]) => window.Store.own(WK, 'fri', 'b').some((e) => e.id === OATS), [WK, OATS]));
    await p.reload();
    await p.click('.tab[data-view="macros"]');
    await wait(p, 250);
    t.ok('and after the app is shut and opened', !(await ghost(p)));
    await p.evaluate(() => { const b = document.querySelector('[data-tldo="fill"]'); if (b) b.click(); });
    await wait(p, 500);
    const filled = await day(p);
    t.ok('Plan the rest finds something else', (filled.b || []).length > 0 && !Object.values(filled).some((l) => Array.isArray(l) && l.some((i) => i.id === OATS)), JSON.stringify(filled));

    /* -------------------------------------------------------- and back */
    await seed(p, {});
    await tap(p, '[data-tlwkopen="b"]');
    await tap(p, '#macroSlots [data-fe^="rm|"]');
    await tap(p, '#mToast [data-tlundo]');
    t.ok('Undo puts it back on the day', ((await day(p)).b || []).length === 1 && !((await ls(p, 'bsc.macroSkip')) || {})[FRI], JSON.stringify([await day(p), await ls(p, 'bsc.macroSkip')]));
    await seed(p, {});
    await tap(p, '[data-tlwk="b"]');
    await tap(p, '#mToast [data-tlundo]');
    t.ok('“I ate it”, undone, is your week’s again and not a no', /Overnight Oats/.test(await ghost(p)), await ghost(p));
    await p.evaluate(() => document.querySelector('[data-tldo="fill"]').click());
    await wait(p, 500);
    await tap(p, '#mToast [data-tlundo]');
    t.ok('and so is a whole day planned and undone', /Overnight Oats/.test(await ghost(p)), await ghost(p));
    await tap(p, '[data-tlwkopen="b"]');
    await tap(p, '#macroSlots [data-fe^="rm|"]');
    await q(p, () => window.Hive.go('plan'));
    await q(p, ([WK, OATS]) => { window.Store.setOwn(WK, 'fri', 'b', []); window.Store.setOpt('kitset', true); window.Store.toggleFav(OATS); }, [WK, OATS]);
    await wait(p);
    await q(p, () => { const e = document.getElementById('shareHint'); if (e) e.remove(); });
    await tap(p, '[data-wkmeal="b"]');
    await tap(p, '[data-wkaim="fri"]');
    await tap(p, '[data-wkadd="' + OATS + '"]');
    await p.click('.tab[data-view="macros"]');
    await wait(p);
    t.ok('put on that day of the week again, it is offered again', /Overnight Oats/.test(await ghost(p)), await ghost(p));

    /* --------------------------------------- the other ways a food goes */
    await seed(p, {});
    await tap(p, '[data-tlwkopen="b"]');
    await p.click('#plusBtn');
    await wait(p, 250);
    await tap(p, '[data-dpslot="b"]');
    await tap(p, '[data-dp="bag"]');
    await tap(p, '.dp-bag [data-dpadd="bag|0"]');
    await tap(p, '#modalRoot [data-fe^="rm|"]');
    t.ok('from the food list it goes the same way', !((await day(p)).b || []).length && ((await ls(p, 'bsc.macroSkip')) || {})[FRI].join() === 'w:' + OATS, JSON.stringify([await day(p), await ls(p, 'bsc.macroSkip')]));
    if (!await p.$('.dp-bag [data-dp="undo"]')) await tap(p, '[data-dp="bag"]');
    await tap(p, '.dp-bag [data-dp="undo"]');
    t.ok('and Undo there brings it back', ((await day(p)).b || []).length === 1 && !((await ls(p, 'bsc.macroSkip')) || {})[FRI], JSON.stringify([await day(p), await ls(p, 'bsc.macroSkip')]));
    if (!await p.$('#modalRoot [data-fe^="rm|"]')) await tap(p, '.dp-bag [data-dpadd="bag|0"]');
    await tap(p, '#modalRoot [data-fe^="rm|"]');
    await p.click('.dp-done');
    await wait(p, 500);
    t.ok('it stays off the line too', !(await ghost(p)));

    await seed(p, {});
    await tap(p, '[data-tlwkopen="b"]');
    await tap(p, '#macroSlots [data-fe^="more|"]');
    await tap(p, '#macroSlots [data-fe^="swap|"]');
    await wait(p, 300);
    await p.fill('#mpFind', 'egg');
    await wait(p, 300);
    await tap(p, '#mpList [data-dpadd]');
    await wait(p, 500);
    const sw = (await day(p)).b || [];
    t.ok('swapped for something else, and that then removed, it does not come back', sw.length === 1 && sw[0].id !== OATS, JSON.stringify(sw));
    await tap(p, '#macroSlots [data-fe^="rm|"]');
    t.ok('not even then', !((await day(p)).b || []).length && !(await ghost(p)), await ghost(p));

    /* moved is not refused: on lunch now, and breakfast does not ask for it again either */
    await seed(p, {});
    await tap(p, '[data-tlwkopen="b"]');
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('bsc.macroDays')); d['2027-01-01'].l = d['2027-01-01'].b; d['2027-01-01'].b = []; localStorage.setItem('bsc.macroDays', JSON.stringify(d)); });
    await p.reload();
    await p.click('.tab[data-view="macros"]');
    await wait(p, 250);
    t.ok('moved to lunch it is on the day once', !(await ghost(p)) && !((await ls(p, 'bsc.macroSkip')) || {})[FRI]);

    /* a dish that was never the week’s leaves nothing behind it */
    await seed(p, { day: { l: [{ id: 'f:egg', x: 2, eaten: 0 }] } });
    await p.evaluate(() => { const b = document.querySelector('[data-tlmeal="l"] .tl-more, [data-tlmeal="l"] [data-mamt]'); b.click(); });
    await wait(p);
    await tap(p, '#macroSlots [data-fe^="rm|"]');
    t.ok('a food of your own removed is only removed', !((await day(p)).l || []).length && !(await ls(p, 'bsc.macroSkip')) || !Object.keys(await ls(p, 'bsc.macroSkip') || {}).length, JSON.stringify(await ls(p, 'bsc.macroSkip')));
    t.ok('and the week’s breakfast is still there', /Overnight Oats/.test(await ghost(p)));
    await p.context().close();

    /* ------------------------------------------------- a phone on the cards */
    p = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(p, { cards: true, day: { b: [{ id: OATS, x: 1, eaten: 0, by: 'w' }] } });
    await q(p, () => { const b = document.createElement('button'); b.dataset.mdel = 'b:0'; document.getElementById('macroSlots').appendChild(b); b.click(); });
    await wait(p);
    t.ok('off the cards, it is off Today as well', !((await day(p)).b || []).length && await q(p, () => { window.Hive.go('today'); return !/Overnight Oats/.test(document.getElementById('todayRoot').textContent); }));

    /* the other phone */
    const m = await q(p, ([FRI, OATS]) => {
      const M = window.__macroLab, enc = FRI.replace(/-/g, '_');
      const sent = (M.payload().sp || {})[enc];
      M.merge({ sp: { [enc]: { v: [], at: Date.now() + 1000 } } });
      return { sent: sent && sent.v, after: JSON.parse(localStorage.getItem('bsc.macroSkip') || '{}')[FRI] || null };
    }, [FRI, OATS]);
    t.ok('your other phone is told, and can tell this one it is back', JSON.stringify(m.sent) === JSON.stringify(['w:' + OATS]) && m.after === null, JSON.stringify(m));
    await p.context().close();
  }
};
