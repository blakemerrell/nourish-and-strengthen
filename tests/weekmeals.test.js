/* The week, by meal: seven days of one meal at a time, the short list under
 * them that it is planned from, and the same week as Eat and Today see it.
 *
 * Blake, 2026-12: "pick recipes I love and will eat often and assign them to
 * meals I choose". src/weekmeals.js, and the week's `own` in src/sync.js.
 *
 * Two things are held down harder than the rest. Whose a meal is: dinner goes
 * in the household's plan, and a breakfast, or a dinner "just for me", in
 * this person's corner of the week, with the one list buying for all of it.
 * And that looking is not eating: the week shows through on Eat, faded, and
 * nothing is written on the day until it is tapped. */
module.exports = {
  name: 'The week by meal, and the lists it is planned from',
  async run(t) {
    const q = (p, f, a) => p.evaluate(f, a);
    const tap = async (p, s) => { await p.click(s); await p.waitForTimeout(80); };
    const WED = new Date(2026, 11, 16, 7, 5, 0), WK = 'd20261213', NEXT = 'd20261220';   // a Wednesday; its week, and the one after
    const open = async (o, seed) => {
      const p = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 } }, o || {}));
      await p.clock.setFixedTime(WED);
      await q(p, (seed) => { localStorage.setItem('sh.shareHint', '1'); localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 })); Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(seed[k]))); }, seed || null);
      await p.reload();
      await p.waitForTimeout(200);
      return p;
    };
    /* Eight dinners and three breakfasts loved, and the week after this one on
       show: every day of it is still to come. */
    const love = (p, at) => q(p, ([at, next]) => {
      const S = window.Store, sec = (x) => window.RECIPES.filter((r) => r.book + '-' + r.secNum === x).map((r) => r.id);
      const out = { d: sec('2-3').slice(2, 6).concat(sec('1-4').slice(2, 6)), b: sec('1-1').slice(0, 3) };
      S.batch(() => { S.setOpt('kitset', true); out.d.concat(out.b).forEach((id) => S.toggleFav(id)); });
      const e = document.getElementById('shareHint'); if (e) e.remove();
      window.Hive.go('plan');
      if (at) S.setWeek(next);
      return out;
    }, [at !== 0, NEXT]);
    const days = (p) => q(p, () => [...document.querySelectorAll('#planGrid .cal-day')].map((d) => ({
      names: [...d.querySelectorAll('.day-item-name b')].map((b) => b.textContent), aim: d.classList.contains('aim'), line: (d.querySelector('.wk-e, .day-empty') || {}).textContent || '' })));
    const plan = (p, wk) => q(p, (wk) => { const out = {}; ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((d) => { const l = window.Store.dayOf(wk, d); if (l.length) out[d] = l; }); return out; }, wk || NEXT);
    const own = (p, d, m, wk) => q(p, ([wk, d, m]) => window.Store.own(wk, d, m), [wk || NEXT, d, m]);
    const toast = (p) => q(p, () => { const e = document.getElementById('mToast'); return e && !e.hidden ? e.textContent : ''; });
    const word = (p) => q(p, () => (document.querySelector('.wk-tb') || {}).textContent);
    const acts = (p) => q(p, () => [...document.querySelectorAll('[data-dsact]')].map((b) => b.dataset.dsact).join());
    const nameOf = (p, id) => q(p, (id) => window.RECIPES.find((r) => r.id === id).name, id);

    /* ---- nothing chosen yet ---- */
    let p = await open();
    await q(p, () => window.Hive.go('plan'));
    t.ok('with no dinners chosen yet, the tray offers to pick some, and any recipe meanwhile',
      (await word(p)) === 'Pick some' && await q(p, () => document.querySelectorAll('.wk-c').length === 1 && !!document.querySelector('.wk-any[data-addday="wed"]')));
    await tap(p, '[data-wkact="deck"]');
    t.ok('and it opens the cards on dinner', await q(p, () => !!document.querySelector('.lv-deck [data-lvdeck="d"][aria-pressed="true"]')));
    await p.context().close();

    /* ---- a dish, then the next day ---- */
    p = await open();
    const L = await love(p);
    await p.waitForTimeout(150);
    let d = await days(p);
    t.ok('the week opens on dinner, its first empty day is the one waiting, and your dinners are under it',
      d.length === 7 && d[0].aim && d[0].line === 'Tap a dish below' && d.slice(1).every((x) => !x.aim && x.line === 'Nothing yet') &&
      await q(p, () => document.querySelectorAll('.wk-c[data-wkadd]').length) === 8 && (await word(p)) === 'Plan', JSON.stringify(d));
    const first = await q(p, () => Number(document.querySelector('.wk-c[data-wkadd]').dataset.wkadd));
    await tap(p, '.wk-c[data-wkadd]');
    d = await days(p);
    t.ok('a tap on a dish puts it on that day, and the next empty one is waiting',
      (await plan(p)).sun[0].id === first && d[1].aim && !d[0].aim && /on Sunday/.test(await toast(p)) && (await word(p)) === 'Plan the rest', JSON.stringify(d));
    await tap(p, '[data-wkundo]');
    t.ok('Undo takes it off again', !Object.keys(await plan(p)).length);
    await tap(p, '[data-wkaim="thu"]');
    await tap(p, '[data-wkadd="' + L.d[1] + '"]');
    t.ok('a day you tap first is the one it goes on', (await plan(p)).thu[0].id === L.d[1] && (await days(p))[0].aim);
    t.ok('and its card says where it is', await q(p, (id) => { const c = document.querySelector('[data-wkadd="' + id + '"]'); return c.classList.contains('on') && c.querySelector('small').textContent; }, L.d[1]) === 'On Thu');

    /* ---- Plan, and back ---- */
    await tap(p, '[data-wkact="plan"]');
    let w = await plan(p), ids = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((k) => w[k] && w[k][0].id);
    t.ok('Plan fills the days with nothing on them from your own dinners and leaves Thursday as it was',
      ids.every((id) => L.d.indexOf(id) >= 0) && ids[4] === L.d[1] && /Planned 6 dinners from your 8/.test(await toast(p)), JSON.stringify(ids));
    t.ok('with eight to choose from, none comes twice', new Set(ids).size === 7, JSON.stringify(ids));
    await tap(p, '[data-wkundo]');
    t.ok('Undo puts the week back to the one dinner you placed', JSON.stringify(Object.keys(await plan(p))) === '["thu"]');
    await tap(p, '[data-wkact="plan"]');
    const w1 = await plan(p);
    t.ok('with every night full the same button is Replan', (await word(p)) === 'Replan');
    await tap(p, '[data-wkact="plan"]');
    const w2 = await plan(p), moved = Object.keys(w1).filter((k) => w1[k][0].id !== w2[k][0].id).length;
    t.ok('and it plans the week again, still one dinner a night', moved >= 4 && Object.keys(w2).length === 7 && Object.keys(w2).every((k) => w2[k].length === 1), JSON.stringify({ moved, w2 }));
    await tap(p, '[data-wkundo]');
    t.ok('Undo brings back every night of the week before it', JSON.stringify(Object.values(await plan(p)).map((l) => l.map((e) => e.id))) === JSON.stringify(Object.values(w1).map((l) => l.map((e) => e.id))));

    await tap(p, '[data-wkact="plan"]');
    await tap(p, '#planGrid [data-dayopen][data-day="sun"]');
    t.ok('a dish opened while the message is still up is not opened under it', (await toast(p)) === '' && await q(p, () => !!document.querySelector('.dsh-sheet')));
    await tap(p, '.dsh-sheet .sheet-x');

    /* ---- moving ---- */
    const sun = (await plan(p)).sun[0].id, tue = (await plan(p)).tue[0].id;
    await tap(p, '#planGrid [data-dayopen][data-day="sun"]');
    await tap(p, '[data-dsact="move"]');
    t.ok('Move picks the dish up: the tray asks for a day, and every day takes it',
      await q(p, () => /^Tap a day for/.test(document.querySelector('.wk-th b').textContent) && document.querySelectorAll('#planGrid [data-wkput]').length === 7));
    await tap(p, '[data-wkput="tue"]');
    w = await plan(p);
    t.ok('put down on a night that had one, the two change places', w.tue.length === 1 && w.tue[0].id === sun && w.sun.length === 1 && w.sun[0].id === tue, JSON.stringify({ sun: w.sun, tue: w.tue }));
    await tap(p, '#planGrid [data-dayopen][data-day="sun"]');
    await tap(p, '[data-dsact="move"]');
    await tap(p, '[data-wkact="drop"]');
    t.ok('Cancel puts it down where it was', (await plan(p)).sun[0].id === tue && !(await q(p, () => document.querySelector('[data-wkput]'))));

    /* ---- just me ---- */
    const listN = () => q(p, () => Number((document.getElementById('planSum').textContent.match(/(\d+)\s*items/) || [])[1]));
    const n0 = await listN();
    await tap(p, '#planGrid [data-dayopen][data-day="mon"]');
    const shared = (await plan(p)).mon[0].id, a1 = await acts(p);
    await tap(p, '[data-dsact="me"]');
    t.ok('Just me opens the recipes, and says whose plan changes', await q(p, () => document.querySelector('.ad-sheet .sheet-eyebrow').textContent === 'Just you, Monday' && /Only your plan/.test(document.querySelector('.ad-me').textContent)));
    const mine = await q(p, (s) => { const r = window.RECIPES.find((x) => x.book === 1 && x.secNum === 3); const i = document.getElementById('adFind'); i.value = r.name; i.dispatchEvent(new Event('input', { bubbles: true })); return r.id; });
    await p.waitForTimeout(150);
    await tap(p, '#adList [data-adadd="' + mine + '"]');
    const me = await own(p, 'mon', 'd');
    t.ok('the household’s dinner stays as it was, and yours is only yours',
      (await plan(p)).mon.length === 1 && (await plan(p)).mon[0].id === shared && me.length === 1 && me[0].id === mine, JSON.stringify({ a1, me }));
    t.ok('the night says what you are having instead, and what it needs is on the list',
      await q(p, (n) => document.querySelector('#planGrid [data-day="mon"] .wk-me').textContent === 'You: ' + n + ' instead', await nameOf(p, mine)) && (await listN()) > n0, n0 + ' -> ' + await listN());
    await tap(p, '#planGrid [data-dayopen][data-day="mon"]');
    await tap(p, '[data-dsact="meoff"]');
    t.ok('and Back to the shared dinner is one tap', !(await own(p, 'mon', 'd')).length && !(await q(p, () => document.querySelector('.wk-me'))) && (await listN()) === n0);

    /* ---- your breakfasts ---- */
    const before = JSON.stringify(await plan(p));
    await tap(p, '[data-wkmeal="b"]');
    t.ok('Breakfast is a week of its own, empty, over your breakfasts', (await days(p)).every((x) => !x.names.length) && await q(p, () => document.querySelector('.wk-th b').textContent === 'Your breakfasts' && document.getElementById('planMyWeek').classList.contains('hide')));
    await tap(p, '[data-wkact="plan"]');
    const bf = [];
    for (const k of ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']) bf.push((await own(p, k, 'b')).map((e) => e.id).join());
    t.ok('planned from three, they take turns, and never the same two mornings running',
      bf.every((id) => L.b.indexOf(Number(id)) >= 0) && bf.every((id, i) => !i || id !== bf[i - 1]), bf.join());
    t.ok('and the household’s dinners are untouched', JSON.stringify(await plan(p)) === before);
    const buys = await listN();
    t.ok('the one list buys for them too', buys > n0, n0 + ' -> ' + buys);
    await tap(p, '#planGrid [data-dayopen][data-day="tue"]');
    t.ok('a breakfast’s own sheet says whose it is and asks nothing about anybody else', await q(p, () => /your breakfast$/.test(document.querySelector('.dsh-sheet .sheet-eyebrow').textContent)) && (await acts(p)) === 'open,swap,move,add,remove', await acts(p));
    await tap(p, '[data-wkstep="1"]');
    t.ok('its servings can be changed on the sheet', (await own(p, 'tue', 'b'))[0].x === 2 && await q(p, () => document.querySelector('.td-step b').textContent === '2'));
    await tap(p, '[data-wkstep="-1"]'); await tap(p, '[data-wkstep="-1"]');
    t.ok('down to a half', (await own(p, 'tue', 'b'))[0].x === 0.5);
    await tap(p, '[data-dsact="remove"]');
    t.ok('taken off, the day is empty and the one waiting', !(await own(p, 'tue', 'b')).length && (await days(p))[2].aim);
    await tap(p, '#planGrid [data-dayopen][data-day="mon"]');
    const every = Number(bf[1]);
    await tap(p, '[data-dsact="every"]');
    t.ok('the same thing on every empty day is one tap', (await own(p, 'tue', 'b'))[0].id === every);
    await q(p, (wk) => { ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((k) => window.Store.setOwn(wk, k, 'b', [])); }, NEXT);
    await p.waitForTimeout(80);
    t.ok('with none of them left, the list is the dinners’ again', (await listN()) === n0, (await listN()) + ' / ' + n0);
    t.ok('no errors on the way', !p.errs || !p.errs.length, JSON.stringify(p.errs));
    await p.context().close();

    /* ---- how much of it is bought ----
     * Counted over the week and not by the bowl: seven mornings of a recipe
     * that makes four is two batches. Checked against the same recipe cooked
     * that many times on the household's plan, by what the list says. */
    p = await open();
    const list = () => q(p, () => { window.Hive.go('list'); return [...document.querySelectorAll('.list-row')].map((e) => e.textContent).sort().join('|'); });
    const buy = [];
    for (const servN of [1, 2, 4]) {
      const r = await q(p, ([wk, servN]) => {
        const r = window.RECIPES.find((x) => (x.book === 1 && (x.secNum === 1 || x.secNum === 2)) && Number(x.servN) === servN);
        if (!r) return null;
        window.Store.clearPlan();
        ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((d) => window.Store.setOwn(wk, d, 'b', [{ id: r.id, x: 1 }]));
        return { id: r.id, x: Math.ceil(7 / servN * 2) / 2 };
      }, [WK, servN]);
      if (!r) continue;
      await p.waitForTimeout(80);
      const a = await list();
      await q(p, (r) => { window.Store.clearPlan(); window.Store.addToDay(r.id, 'sat', r.x); }, r);
      await p.waitForTimeout(80);
      buy.push({ servN, x: r.x, same: a === await list(), n: a.length });
    }
    t.ok('seven mornings of one breakfast buy the batches that make seven servings, and no more',
      buy.length >= 2 && buy.every((b) => b.same && b.n > 20), JSON.stringify(buy));
    t.ok('and Clear week takes your breakfasts with it', !(await own(p, 'mon', 'b', WK)).length);
    await p.context().close();

    /* ---- pancakes for dinner ---- */
    p = await open();
    const pan = await q(p, () => {
      window.Store.setOpt('kitset', true);
      const r = window.RECIPES.find((x) => x.book === 1 && x.secNum === 1);
      window.Hive.go('plan');
      return { id: r.id, name: r.name };
    });
    await tap(p, '[data-addday="wed"]');
    await p.fill('#adFind', pan.name);
    await p.waitForTimeout(150);
    await tap(p, '#adList [data-adadd="' + pan.id + '"]');
    d = await days(p);
    t.ok('a breakfast put on dinner is that night’s dinner: on the page for dinner, counted, and the next night is waiting',
      d[3].names.join() === pan.name && d[4].aim && /1 of 7/.test(await q(p, () => document.getElementById('planSum').textContent)) && (await plan(p, WK)).wed[0].m === 'd', JSON.stringify(d));
    await q(p, () => window.Hive.go('macros'));
    await p.waitForTimeout(150);
    t.ok('and Eat has it at dinner and not at breakfast', await q(p, () => !document.querySelector('[data-tlwk="b"]')));
    await p.context().close();

    /* ---- meals that are only Breakfast and Dinner by name ----
       Somebody who chose the sections each meal draws from, or left them all
       on "Snacks & drinks": the family's casserole was going on Wake Up. */
    for (const ty of ['x', 's']) {
      const list = [['w', 'Wake Up'], ['m', 'Breakfast'], ['n', 'Snacks'], ['o', 'Lunch'], ['p', 'Dinner'], ['q', 'Evening Snack']].map(([k, n]) => Object.assign({ k, n, t: ty }, ty === 'x' ? { secs: ['1-1', '2-3', '1-4', '1-3'] } : {}));
      p = await open(null, { 'bsc.macroSlots': { list, names: {} } });
      await q(p, () => localStorage.setItem('sh.eatLine', '1'));
      await p.reload();
      await p.waitForTimeout(200);
      await q(p, (wk) => {
        const S = window.Store, one = (x, i) => window.RECIPES.filter((r) => r.book + '-' + r.secNum === x)[i].id;
        S.addToDay(one('2-3', 0), 'wed', 1); S.setOwn(wk, 'wed', 'b', [{ id: one('1-1', 1), x: 1 }]); S.setOwn(wk, 'wed', 'l', [{ id: one('1-3', 2), x: 1 }]); S.setOwn(wk, 'wed', 's', [{ id: one('1-1', 3), x: 1 }]);
        window.Hive.go('macros');
      }, WK);
      await p.waitForTimeout(200);
      const on = await q(p, () => [...document.querySelectorAll('.tl-fromwk')].map((g) => (g.querySelector('.tl-hn b') || g.querySelector('b')).textContent.trim()).join());
      t.ok((ty === 'x' ? 'with sections of your own' : 'with every meal a snack by kind') + ', the week still goes on the meals it was planned for, and a snack on Snacks', on === 'Breakfast,Snacks,Lunch,Dinner', on);
      await p.context().close();
    }

    /* ---- what Eat makes of it ---- */
    p = await open(null, { 'bsc.pantryNew': {} });
    await q(p, () => localStorage.setItem('sh.eatLine', '1'));
    await p.reload();
    await p.waitForTimeout(200);
    const E = await q(p, (wk) => {
      const S = window.Store, sec = (x) => window.RECIPES.filter((r) => r.book + '-' + r.secNum === x);
      const din = sec('2-3')[0], bre = sec('1-1')[1];
      S.addToDay(din.id, 'wed', 2); S.setOwn(wk, 'wed', 'b', [{ id: bre.id, x: 1 }]);
      const e = document.getElementById('shareHint'); if (e) e.remove();
      window.Hive.go('macros');
      return { din: din.id, bre: bre.id, dinN: din.name, breN: bre.name };
    }, WK);
    await p.waitForTimeout(200);
    const today = () => q(p, () => JSON.parse(localStorage.getItem('bsc.macroDays') || '{}')['2026-12-16'] || {});
    const ghosts = () => q(p, () => [...document.querySelectorAll('.tl-fromwk')].map((g) => g.textContent));
    let g = await ghosts();
    t.ok('the day shows what the week has for it, faded: your breakfast, and the dinner', g.length === 2 && g[0].indexOf(E.breN) >= 0 && g[1].indexOf(E.dinN) >= 0, JSON.stringify(g));
    t.ok('and looking has written nothing on it', Object.values(await today()).every((l) => !Array.isArray(l) || !l.length), JSON.stringify(await today()));
    await q(p, ([id, to]) => { window.Store.removeFromDay(id, 'wed'); window.Store.addToDay(to, 'wed', 1); }, [E.din, await q(p, () => window.RECIPES.filter((r) => r.book === 2 && r.secNum === 3)[1].id)]);
    await p.waitForTimeout(150);
    g = await ghosts();
    t.ok('the other phone changes the dinner, and the day follows', g.length === 2 && g[1].indexOf(E.dinN) < 0, JSON.stringify(g));
    await tap(p, '[data-tlwk="b"]');
    let now = await today();
    t.ok('a tap is I ate it', now.b && now.b.length === 1 && now.b[0].id === E.bre && !!now.b[0].eaten && (await ghosts()).length === 1, JSON.stringify(now));
    await tap(p, '[data-tlwkopen="d"]');
    now = await today();
    t.ok('its dots put the dinner on the day, still to be eaten, and open it', now.d && now.d.length === 1 && !now.d[0].eaten && !(await ghosts()).length, JSON.stringify(now));
    await p.context().close();

    /* ---- and Today ---- */
    p = await open();
    const T = await q(p, (wk) => {
      const S = window.Store, sec = (x) => window.RECIPES.filter((r) => r.book + '-' + r.secNum === x);
      const din = sec('2-3')[0], bre = sec('1-1')[1], me = sec('1-3')[1];
      S.addToDay(din.id, 'wed', 1); S.setOwn(wk, 'wed', 'b', [{ id: bre.id, x: 1 }]); S.setOwn(wk, 'wed', 'd', [{ id: me.id, x: 1 }]);
      window.Hive.go('today');
      return { din: din.name, bre: bre.name, me: me.name, breId: bre.id };
    }, WK);
    await p.waitForTimeout(200);
    const rows = () => q(p, () => [...document.querySelectorAll('.td-meal .td-mn')].map((e) => e.textContent));
    const r0 = await rows();
    t.ok('Today lists your breakfast and your own dinner, and the household’s dinner says which is yours',
      r0.length === 2 && r0[0].indexOf(T.bre) === 0 && r0[1].indexOf(T.me) === 0 &&
      await q(p, ([din, me]) => { const s = document.getElementById('view-today').textContent; return s.indexOf(din) >= 0 && s.indexOf('You: ' + me + ' instead') >= 0; }, [T.din, T.me]), JSON.stringify(r0));
    await tap(p, '.td-tick[data-k="b"]');
    now = await today();
    t.ok('the tick there is I ate it as well', now.b && now.b[0].id === T.breId && !!now.b[0].eaten, JSON.stringify(now));
    await p.context().close();

    /* ---- narrow, and dark ---- */
    for (const o of [{ viewport: { width: 320, height: 640 } }, { viewport: { width: 320, height: 640 }, colorScheme: 'dark' }]) {
      p = await open(o);
      await love(p);
      await tap(p, '[data-wkact="plan"]');
      await p.waitForTimeout(120);
      const fit = await q(p, () => {
        const small = [...document.querySelectorAll('#view-plan button')].filter((b) => b.offsetParent).filter((b) => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 30; }).map((b) => (b.id || b.className) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height));
        const over = [...document.querySelectorAll('#planGrid *, #planTray .wk-th *, .wk-sub *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName);
        return { wide: document.documentElement.scrollWidth - innerWidth, small, over };
      });
      t.ok('at 320 wide' + (o.colorScheme ? ', in the dark,' : '') + ' nothing runs off the side and every button is a thumb high', fit.wide <= 0 && !fit.small.length && !fit.over.length, JSON.stringify(fit));
      await p.context().close();
    }
  }
};
