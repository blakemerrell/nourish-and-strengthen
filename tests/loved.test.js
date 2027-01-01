/* The recipes you love and the meals you love them for: Cook's first page,
 * the cards that fill it, and whose each list is.
 *
 * Blake, 2026-12: "pick recipes I love and will eat often and assign them to
 * meals I choose"; and of who chooses, one shared dinner and everybody's own
 * breakfast, lunch and snacks. src/loved.js.
 *
 * The screen is the smaller half of this. What is held down here is where an
 * answer goes: a dinner into the household's stars and ratings, where the
 * week already reads them, and a breakfast into your own record, so that one
 * person's oatmeal is not put on the other's list; and that nothing starred
 * or rated before there were lists was lost when they came. */
module.exports = {
  name: 'Cook: the recipes you love, a list for each meal',
  async run(t) {
    const q = (p, f, a) => p.evaluate(f, a);
    const tap = async (p, s) => { await p.click(s); await p.waitForTimeout(60); };
    const open = async (o, seed) => {
      const p = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 } }, o || {}));
      await q(p, (seed) => { localStorage.setItem('sh.shareHint', '1'); Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, JSON.stringify(seed[k]))); }, seed || null);
      await p.reload();
      await q(p, () => { const e = document.getElementById('shareHint'); if (e) e.remove(); document.querySelector('.tab[data-view="browse"]').click(); });
      await p.waitForTimeout(150);
      return p;
    };
    const card = (p) => q(p, () => { const c = document.querySelector('#lvCard'); return c ? c.querySelector('h3').textContent : ''; });
    const idOf = (p, n) => q(p, (n) => (window.RECIPES.find((r) => r.name === n) || {}).id, n);
    // a card is thrown before it is written, so the next one is waited for and not counted down to
    const answer = async (p, how) => {
      const was = await card(p);
      if (typeof how === 'string') await p.click('[data-lvact="' + how + '"]'); else await how();
      await p.waitForFunction((was) => { const c = document.querySelector('#lvCard'); return !c || (c.querySelector('h3').textContent !== was && !c.className.match(/go-/)); }, was);
      return idOf(p, was);
    };
    const said = (p, id) => q(p, (id) => ({ fav: window.Store.isFav(id), rate: window.Store.rating(id), mine: (JSON.parse(localStorage.getItem('bsc.mealLists') || '{}'))['r' + id], never: !!(JSON.parse(localStorage.getItem('bsc.macroNever') || '{}'))[String(id)] }), id);
    const names = (p) => q(p, () => [...document.querySelectorAll('.lv-rw .lv-m b')].map((e) => e.textContent));
    const tabs = (p) => q(p, () => [...document.querySelectorAll('#grid .lv-ml button')].map((e) => e.textContent).join('|'));
    const list = async (p, k) => { await tap(p, '#grid [data-lvmeal="' + k + '"]'); return names(p); };
    const toast = (p) => q(p, () => { const e = document.getElementById('mToast'); return e && !e.hidden ? e.textContent : ''; });

    /* ---- the first time ---- */
    let p = await open();
    t.ok('with nothing picked yet there are no lists to look at: the kitchen first, then the recipes, then the week, and the books below',
      await q(p, () => !!document.querySelector('#grid .pn-kit') && !document.querySelector('#grid .lv-ml') &&
        [...document.querySelectorAll('#grid .lv-st b')].map((e) => e.textContent).join('|') === 'Then pick the recipes you love|Then put them on your week' &&
        [...document.querySelectorAll('#grid .lv-go > span')].map((e) => e.textContent).join('|') === 'The books|Write your own|Print a book'));
    await tap(p, '.lv-st[data-lvact="deck"]');
    t.ok('the cards open on dinner, with the page behind them out of reach and the title said',
      await q(p, () => document.activeElement.id === 'pnT' && /dinners/.test(document.activeElement.textContent) && !!document.querySelector('.lv-deck [data-lvdeck="d"][aria-pressed="true"]')));
    const d1 = await answer(p, 'yes'), s1 = await said(p, d1);
    t.ok('a dinner loved is the household\u2019s star, and nothing is written down as only yours', s1.fav && !s1.mine, JSON.stringify(s1));
    const d2 = await answer(p, 'no'), s2 = await said(p, d2);
    t.ok('a dinner that is Not for me is the household\u2019s Not again, which the week has always kept to', s2.rate === -1 && !s2.fav && !s2.never, JSON.stringify(s2));
    await tap(p, '[data-lvact="undo"]');
    const s2b = await said(p, d2);
    t.ok('Undo takes the answer back and the card with it', s2b.rate === 0 && (await idOf(p, await card(p))) === d2, JSON.stringify(s2b));
    await tap(p, '[data-lvact="undo"]');
    t.ok('and the one before that', !(await said(p, d1)).fav && (await idOf(p, await card(p))) === d1);
    t.ok('with nothing left to undo, Undo is off', await q(p, () => document.querySelector('[data-lvact="undo"]').disabled));

    /* ---- swiped ---- */
    const swipe = (dx) => async () => {
      const b = await p.locator('#lvCard .lv-art').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y); await p.mouse.move(x + dx, y); await p.mouse.up();
    };
    const w1 = await answer(p, swipe(140)), w2 = await answer(p, swipe(-140));
    t.ok('swiped right is loved, and left is Not for me', (await said(p, w1)).fav && (await said(p, w2)).rate === -1);
    const held = await card(p);
    await swipe(50)();
    await p.waitForTimeout(600);
    t.ok('let go of halfway, the card goes back and nothing is said of it', (await card(p)) === held && !(await said(p, await idOf(p, held))).fav &&
      await q(p, () => !document.querySelector('#lvCard').style.transform));
    const k1 = await answer(p, () => p.keyboard.press('ArrowRight'));
    t.ok('the arrow keys answer too', (await said(p, k1)).fav);

    /* ---- which meals ---- */
    await tap(p, '#lvCard [data-lvput="l"]'); await tap(p, '#lvCard [data-lvput="d"]');
    const m1 = await answer(p, 'yes'), n1 = await said(p, m1);
    t.ok('a dinner put on Lunch alone is your own lunch, and not on the household\u2019s dinners', n1.mine === 'l' && !n1.fav && n1.rate === 0, JSON.stringify(n1));
    t.ok('and the next card starts from its own meal again', await q(p, () => [...document.querySelectorAll('#lvCard .pn-ch[aria-pressed="true"]')].map((b) => b.textContent).join() === 'Dinner'));
    await tap(p, '[data-lvdeck="b"]');
    const b1 = await answer(p, 'yes'), c1 = await said(p, b1);
    t.ok('a breakfast loved is yours alone', c1.mine === 'b' && !c1.fav && c1.rate === 0, JSON.stringify(c1));
    const b2 = await answer(p, 'no'), c2 = await said(p, b2);
    t.ok('and a breakfast that is Not for me is off your plans, not everybody\u2019s', c2.never && c2.rate === 0, JSON.stringify(c2));

    /* ---- a look at the recipe and back ---- */
    const look = await card(p);
    await tap(p, '#lvCard [data-lvact="see"]');
    await p.waitForSelector('.sheet-name');
    t.ok('See the recipe opens it over the cards', (await p.textContent('.sheet-name')) === look);
    await p.goBack(); await p.waitForSelector('#lvCard');
    t.ok('and back is the same card', (await card(p)) === look);
    await tap(p, '#lvCard [data-lvact="see"]'); await p.waitForSelector('.sheet-name');
    await tap(p, '.sheet-x'); await p.waitForSelector('#lvCard');
    t.ok('by the \u00d7 as well', (await card(p)) === look);
    const skipped = await answer(p, 'skip');
    t.ok('a card skipped is left alone', JSON.stringify(await said(p, skipped)) === JSON.stringify({ fav: false, rate: 0, never: false }));
    await tap(p, '.sheet-done');
    await p.waitForFunction(() => !document.querySelector('.lv-deck'));
    await p.waitForTimeout(100);
    t.ok('Done leaves the cards, and the page scrolls again', await q(p, () => document.body.style.overflow !== 'hidden'));
    await tap(p, '[data-lvact="deck"]');
    t.ok('and it is not the first card next time', (await idOf(p, await card(p))) !== skipped);
    await p.goBack(); await p.waitForFunction(() => !document.querySelector('.lv-deck'));

    /* ---- the lists ---- */
    const nameOf = (id) => q(p, (id) => window.RECIPES.find((r) => r.id === id).name, id);
    await p.reload(); await p.waitForTimeout(200);
    await tap(p, '.tab[data-view="browse"]');
    t.ok('the page is the lists now, kept through a reload: two dinners, a breakfast, a lunch',
      (await tabs(p)) === 'Breakfast|Lunch|Dinner|Snacks' && (await names(p)).sort().join() === [await nameOf(w1), await nameOf(k1)].sort().join() &&
      (await list(p, 'b')).join() === await nameOf(b1) && (await list(p, 'l')).join() === await nameOf(m1), (await names(p)).join());
    await list(p, 's');
    t.ok('a list with nothing on it asks for its cards', await q(p, () => /Pick the snacks you love/.test((document.querySelector('#grid .lv-inv') || {}).textContent)));
    await list(p, 'b');
    await tap(p, '.lv-rw .lv-m'); await p.waitForSelector('.sheet-name');
    t.ok('a row opens its recipe, which says what it is loved for',
      await q(p, () => [...document.querySelectorAll('.lv-on [data-lvon][aria-pressed="true"]')].map((b) => b.textContent).join()) === 'Breakfast');
    await tap(p, '.lv-on [data-lvon="b"]');
    t.ok('taken off its only meal there, the meals stay up to choose another', await q(p, () => document.querySelectorAll('.lv-on [data-lvon]').length === 4));
    await tap(p, '.lv-on [data-lvon="d"]');
    const mv = await said(p, b1);
    t.ok('and a breakfast for dinner is the household\u2019s, without a star that would put it on anybody\u2019s breakfasts', mv.rate === 2 && !mv.fav && mv.mine === '', JSON.stringify(mv));
    await tap(p, '.sheet-x'); await p.waitForFunction(() => !document.querySelector('.sheet-name'));
    t.ok('it has moved', (await list(p, 'b')).length === 0 && (await list(p, 'd')).indexOf(await nameOf(b1)) >= 0);

    /* ---- a recipe's menu ---- */
    const more = async (id) => { await tap(p, '[data-lvmore="' + id + '"]'); await p.waitForSelector('.lv-foot'); };
    await more(w1);
    await tap(p, '[data-lvact="off"]'); await p.waitForFunction(() => !document.querySelector('.lv-foot'));
    await p.waitForTimeout(100);
    t.ok('taken off the lists, it goes, and says so with a way back', (await names(p)).indexOf(await nameOf(w1)) < 0 && /Off your lists/.test(await toast(p)) && !(await said(p, w1)).fav, await toast(p));
    await tap(p, '[data-lvundo]');
    t.ok('Undo puts it back', (await names(p)).indexOf(await nameOf(w1)) >= 0 && (await said(p, w1)).fav);
    await more(w1);
    await tap(p, '[data-lvact="never"]'); await p.waitForFunction(() => !document.querySelector('.lv-foot'));
    await p.waitForTimeout(100);
    t.ok('Not for me, from the dinners, is the household\u2019s', (await said(p, w1)).rate === -1 && !(await said(p, w1)).fav);
    await tap(p, '[data-lvundo]');
    t.ok('and that is undone whole', (await said(p, w1)).rate === 0 && (await said(p, w1)).fav);
    await more(w1);
    await tap(p, '[data-lvact="week"]'); await p.waitForSelector('#cookRoot .sheet');
    await p.waitForTimeout(250);
    t.ok('Put it on the week asks which day, with nothing left open behind it',
      await q(p, (n) => document.getElementById('cookAddTitle').textContent === n && !document.querySelector('#modalRoot .sheet'), await nameOf(w1)));
    await tap(p, '#cookRoot [data-cooknext]');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    t.ok('and it is on one', await q(p, (id) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].filter((d) => window.Store.day(d).some((e) => e.id === id)).length === 1, w1));

    /* ---- the star, the filter, the books and back ---- */
    await p.fill('#search', 'pancake'); await p.waitForTimeout(250);
    t.ok('a search is cards, as before', await q(p, () => document.querySelectorAll('#grid .card').length > 0 && !document.querySelector('#grid .lv')));
    await tap(p, '#grid .card >> nth=0'); await p.waitForSelector('.sheet-name');
    const st = await q(p, () => document.querySelector('.sheet-name').textContent);
    await tap(p, '.sheet [data-fav]');
    const on = await q(p, () => [...document.querySelectorAll('.lv-on [data-lvon][aria-pressed="true"]')].map((b) => b.textContent).join());
    t.ok('a star on a recipe puts it on the meal it is written for, and says which', /^(Breakfast|Lunch|Dinner|Snacks)$/.test(on) && /On your /.test(await toast(p)), st + ': ' + on + ' / ' + await toast(p));
    await tap(p, '.sheet-x'); await p.waitForFunction(() => !document.querySelector('.sheet-name'));
    await tap(p, '.tab[data-view="browse"]');
    t.ok('Recipes, pressed again, is the way back to the lists', await q(p, () => !!document.querySelector('#grid .lv') && !document.getElementById('search').value));
    await tap(p, '[data-books="1"]');
    t.ok('the books are one tap in', await q(p, () => document.querySelectorAll('#grid .chap-card').length >= 17));
    await tap(p, '[data-books="0"]');
    t.ok('and one back out', await q(p, () => !!document.querySelector('#grid .lv')));
    await p.context().close();

    /* ---- what was starred and rated before there were lists ---- */
    const ids = await (async () => { const x = await t.fresh(); const r = await q(x, () => {
      const at = (s) => window.RECIPES.filter((r) => s.indexOf(r.book + '-' + r.secNum) >= 0).map((r) => r.id);
      return { b: at(['1-1'])[0], d: at(['2-3'])[0], d2: at(['2-3'])[1], p: at(['2-10'])[0] }; }); await x.context().close(); return r; })();
    p = await open(null, { 'bsc.favs': [ids.b, ids.d, ids.p], 'bsc.rate': { [ids.d2]: 2 } });
    t.ok('a dinner starred and one rated Favourite are both on Dinner', (await names(p)).length === 2, (await names(p)).join());
    t.ok('a breakfast starred is on Breakfast', (await list(p, 'b')).length === 1);
    t.ok('and a recipe that is not a meal is still saved, under Other, which is there only for that',
      (await tabs(p)) === 'Breakfast|Lunch|Dinner|Snacks|Other' && (await list(p, 'o')).length === 1);
    await list(p, 'b');
    await tap(p, '[data-lvmore="' + ids.b + '"]'); await tap(p, '[data-lvact="off"]');
    await p.waitForFunction(() => !document.querySelector('.lv-foot')); await p.waitForTimeout(100);
    const off = await said(p, ids.b);
    t.ok('taken off your breakfasts, the household\u2019s old star is left for whoever else it is theirs', off.mine === '' && off.fav, JSON.stringify(off));
    t.ok('and it is off yours', (await q(p, () => document.querySelectorAll('.lv-rw').length)) === 0);
    await p.context().close();

    /* ---- what is dealt ---- */
    p = await open(null, { 'bsc.rate': { [ids.d]: -1 } });
    await tap(p, '.lv-st[data-lvact="deck"]');
    const dealt = [];
    for (let i = 0; i < 24; i++) { dealt.push(await q(p, () => { const c = document.querySelector('#lvCard'); return { n: c.querySelector('h3').textContent, m: c.className.match(/lv-(ch|bf|pk|fi|me)/)[1] }; })); await tap(p, '[data-lvact="skip"]'); }
    t.ok('no two cards running are the same meat', dealt.every((x, i) => !i || x.m !== dealt[i - 1].m), dealt.map((x) => x.m).join());
    t.ok('and one the household said Not again to is not among them', dealt.every((x) => x.n !== '') && (await q(p, (id) => window.RECIPES.find((r) => r.id === id).name, ids.d)) && !dealt.some((x) => x.n === '') &&
      !(await q(p, ({ id, ns }) => ns.indexOf(window.RECIPES.find((r) => r.id === id).name) >= 0, { id: ids.d, ns: dealt.map((x) => x.n) })));
    await p.context().close();

    /* ---- on a small phone, and for a thumb ---- */
    for (const o of [{ viewport: { width: 320, height: 568 } }, { viewport: { width: 390, height: 844 }, colorScheme: 'dark' }]) {
      p = await open(o, { 'bsc.favs': [ids.b, ids.d, ids.p], 'bsc.rate': { [ids.d2]: 2 } });
      const small = (sel) => q(p, (sel) => {
        const r = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent && !e.closest('[inert]')).map((e) => ({ t: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), b: e.getBoundingClientRect(), f: parseFloat(getComputedStyle(e).fontSize) }));
        return { bad: r.filter((x) => x.b.height < 43.5 || x.b.width < 43.5 || x.f < 13 || x.b.right > innerWidth + 1 || x.b.left < -1).map((x) => x.t + ' ' + Math.round(x.b.width) + 'x' + Math.round(x.b.height) + ' ' + x.f), n: r.length, over: document.documentElement.scrollWidth - innerWidth };
      }, sel);
      const w = o.colorScheme || '320 px';
      const a = await small('#grid .lv button');
      t.ok('the lists at ' + w + ': every button a thumb can hit, nothing off the side', a.n > 8 && !a.bad.length && a.over <= 0, JSON.stringify(a));
      await tap(p, '[data-lvact="deck"]');
      const b = await small('.lv-deck button');
      const fit = await q(p, () => ({ foot: Math.round(document.querySelector('.lv-ac').getBoundingClientRect().bottom), h: innerHeight, h3: document.querySelector('#lvCard h3').getBoundingClientRect().bottom <= document.querySelector('#lvCard').getBoundingClientRect().bottom }));
      t.ok('the cards at ' + w + ' too, with the three answers on the screen', b.n >= 12 && !b.bad.length && fit.foot <= fit.h && fit.h3, JSON.stringify({ b, fit }));
      await p.context().close();
    }
  },
};
