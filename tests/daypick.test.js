/* The picker and the one food editor, with the day as a line (Blake,
 * 2026-12: "the meal and food picker is powerful but a mess!", then of the
 * mockup, "picker feels right, add the favorite star and menu").
 *
 * What is held to here:
 *   list    a tap adds a food and opens its amounts under it, at what you had
 *           last time; four amounts and the grams; nothing else moves
 *   meals   tabs along the top; the usual, yesterday's, or one the app makes
 *   basket  the meal as it stands, its Undo, Balance, and the rest in a menu
 *   swap    the same calories of something else, in the same place
 *   ways in searching, shelves, a restaurant, a barcode, a food typed in
 *
 * Part of the Nourish suite: tests/fixtures/nourish.js gives every page a plan. */
const { nourish, goDay } = require('./fixtures/nourish.js');

const TODAY = '2026-12-16';
const plate = (id, x, eaten, more) => Object.assign({ id, x, eaten }, more || {});

/* A fortnight of the same breakfast, and a today (the timeline's own test has the same). */
const seed = async (pg, o) => {
  await pg.clock.setFixedTime(new Date(2026, 11, 16, o.h, o.m || 0));
  await pg.evaluate((o) => {
    const p2 = (n) => (n < 10 ? '0' : '') + n;
    const key = (i) => { const d = new Date(); d.setDate(d.getDate() + i); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
    const f = (id, x) => ({ id, x, eaten: 1 });
    const days = {};
    if (o.hist !== false) for (let i = 1; i <= 14; i++) {
      days[key(-i)] = { b: [f('f:egg', 3), f('f:oats', 1)], l: [f(i % 3 ? 3 : 9, 1)], d: [f(i % 2 ? 51 : 27, 1)], s: [f('f:apple', 1)] };
    }
    days[key(0)] = o.today || {};
    Object.keys(o.days || {}).forEach((i) => { days[key(Number(i))] = o.days[i]; });
    localStorage.setItem('bsc.macroDays', JSON.stringify(days));
    if (o.noPlan) localStorage.removeItem('bsc.macroTargets');
    else localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
    localStorage.setItem('sh.eatLine', '1');
  }, o);
  await pg.reload();
  await pg.click('.tab[data-view="macros"]');
  await pg.waitForSelector('#macroSlots .tl');
  await pg.waitForTimeout(150);
};
const stored = (pg, k) => pg.evaluate((k) => (JSON.parse(localStorage.getItem('bsc.macroDays')) || {})[k] || {}, k || TODAY);
const ids = (list) => (list || []).map((x) => x.id + '*' + x.x).join(' ');
const tx = (pg, q) => pg.evaluate((q) => { const e = document.querySelector('#modalRoot ' + q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, q);
const rowOf = (id) => '#mpList .dp-r[data-dprow^="list|' + id + '|"]';
const wait = (pg, n) => pg.waitForTimeout(n || 120);

module.exports = nourish({
  name: 'The new picker: one list, one food editor, the meal at its foot',
  async suite(t) {
    const errs = [];
    const open = async (vp, extra) => {
      const pg = await t.fresh(Object.assign({ viewport: vp || { width: 390, height: 844 } }, extra || {}));
      pg.setDefaultTimeout(6000);
      pg.on('pageerror', (e) => errs.push(e.message));
      return pg;
    };
    let pg = await open(), d, was;

    /* ------------------------------------------------------------ one tap */
    await seed(pg, { h: 7, m: 5, today: {} });
    await pg.click('#plusBtn');
    await pg.waitForSelector('.dp-sheet');
    t.ok('the + opens on the next meal, with what it still wants', await tx(pg, '.dp-meals [aria-pressed="true"]') === 'Breakfast' && /^Calories504 left/.test(await tx(pg, '.dp-gs')), await tx(pg, '.dp-gs'));
    t.ok('and with it what you usually have, a meal the app can make, and foods that fit', await pg.evaluate(() => {
      const s = document.querySelector('#mpList').textContent;
      return /Usual/.test(s) && /Plan it/.test(s) && /Good for Breakfast/.test(s) && /Your usual foods/.test(s);
    }), await tx(pg, '#mpList'));
    t.ok('a food is offered at what you had last time', /3 whole · 150 g/.test(await tx(pg, rowOf('f:egg').replace('#modalRoot ', ''))), await tx(pg, rowOf('f:egg')));
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet').getAnimations().length);   // it has finished sliding up
    was = await pg.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, rowOf('f:egg'));
    await pg.click(rowOf('f:egg') + ' .dp-b');
    await wait(pg);
    d = await stored(pg);
    t.ok('one tap adds it, eaten, and opens its amounts under it', ids(d.b) === 'f:egg*3' && d.b[0].eaten === 1 && await pg.evaluate((q) => document.querySelectorAll(q + '.open [data-mset]').length === 4, rowOf('f:egg')), JSON.stringify(d.b));
    t.ok('and the row is where the thumb left it', Math.abs(await pg.evaluate((q) => document.querySelector(q).getBoundingClientRect().top, rowOf('f:egg')) - was) < 2,
      was + ' to ' + await pg.evaluate((q) => document.querySelector(q).getBoundingClientRect().top + ', open to ' + document.querySelector(q).getBoundingClientRect().bottom + ', foot at ' + document.querySelector('.dp-foot').getBoundingClientRect().top, rowOf('f:egg')));
    await pg.click(rowOf('f:egg') + ' [data-mset="b:0:2"]');
    await wait(pg);
    t.ok('a tap on 2 is two of them, the gauge and the foot both follow', ids((await stored(pg)).b) === 'f:egg*2' && /1 food/.test(await tx(pg, '.dp-foot')) && /140 kcal/.test(await tx(pg, '.dp-foot')) && /364 left/.test(await tx(pg, '.dp-gs')), await tx(pg, '.dp-foot') + await tx(pg, '.dp-gs'));

    /* grams, and a food added straight after: the first tap has to count */
    await pg.fill(rowOf('f:egg') + ' [data-fegin]', '125');
    await pg.click(rowOf('f:oats') + ' .dp-b');
    await wait(pg, 250);
    d = await stored(pg);
    t.ok('125 grams typed is two and a half eggs, and the tap that left the box added the oats', ids(d.b) === 'f:egg*2.5 f:oats*1', ids(d.b));
    t.ok('nothing re-sized itself around them', d.b[0].x === 2.5);
    await pg.fill(rowOf('f:oats') + ' [data-fegin]', 'x');
    await pg.keyboard.press('Enter');
    await wait(pg, 250);
    t.ok('a stray letter is not a weight: the food stays as it was', ids((await stored(pg)).b) === 'f:egg*2.5 f:oats*1' && await pg.inputValue(rowOf('f:oats') + ' [data-fegin]') === '80');
    await pg.click(rowOf('f:oats') + ' [data-fe="rm|b:1"]');
    await wait(pg);
    t.ok('Remove takes it off and its row is a plus again', ids((await stored(pg)).b) === 'f:egg*2.5' && !await pg.$(rowOf('f:oats') + '.on') && !!await pg.$(rowOf('f:oats')));

    /* what you say of one food holds for the next */
    await pg.click(rowOf('f:egg') + ' .dp-b');
    await wait(pg);
    await pg.click(rowOf('f:egg') + ' [data-fe="ate|b:0"]');
    await wait(pg);
    await pg.click(rowOf('f:oats') + ' .dp-b');
    await wait(pg);
    d = await stored(pg);
    t.ok('"Not eaten yet" on one food makes the next one planned too', d.b.length === 2 && d.b.every((x) => !x.eaten) && await pg.evaluate((q) => /Planned/.test(document.querySelector(q).textContent), rowOf('f:oats')), JSON.stringify(d.b));

    /* ---------------------------------------------------------- the basket */
    await pg.click('[data-dp="bag"]');
    await wait(pg);
    t.ok('the foot opens the meal: its name, its time, its two foods', /^Breakfast7:30 am/.test(await tx(pg, '.dp-bag')) && await pg.evaluate(() => document.querySelectorAll('.dp-bag .dp-r').length === 2), await tx(pg, '.dp-bag'));
    await pg.click('.dp-bag [data-dp="undo"]');
    await wait(pg);
    t.ok('Undo takes back the last thing done', ids((await stored(pg)).b) === 'f:egg*2.5' && !await pg.$('.dp-bag [data-dp="undo"]'), ids((await stored(pg)).b));
    await pg.click('.dp-bag [data-dpadd="bag|0"]');
    await wait(pg);
    await pg.click('.dp-bag [data-fe="more|b:0"]');
    await wait(pg);
    t.ok('behind a food\u2019s dots is the rest of what can be done to it, in words', /Swap for another food.*Move to another meal.*Lock the amount.*Add to Breakfast every day.*Food details/.test(await tx(pg, '.dp-bag .fe-mn')), await tx(pg, '.dp-bag .fe-mn'));
    await pg.click('.dp-bag [data-mpin="b:0"]');
    await wait(pg);
    t.ok('"Add to Breakfast every day" is kept, and said beside its name', await pg.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroSlots')).list.find((s) => s.k === 'b').pins.some((p) => p.id === 'f:egg')) && /Every day/.test(await tx(pg, '.dp-bag .dp-n')), await tx(pg, '.dp-bag'));
    await pg.click('.dp-bag [data-mfav="f:egg"]');
    await wait(pg);
    t.ok('the star is a favorite', await pg.getAttribute('.dp-bag [data-mfav="f:egg"]', 'aria-pressed') === 'true');
    await pg.click('[data-dpshelf="fav"]');
    await wait(pg);
    t.ok('and the star\u2019s own shelf has it', !!await pg.$(rowOf('f:egg')) && await pg.evaluate(() => document.querySelector('.dp-bag').hidden));
    await pg.click('.sheet-done');
    await wait(pg, 250);
    t.ok('Done goes back to the day, with the food on it', !await pg.$('.dp-sheet') && /Eggs/.test(await pg.textContent('#macroSlots')));

    /* -------------------------------------------------------- whole meals */
    pg = await open();
    await seed(pg, { h: 7, m: 5, today: {} });
    await pg.click('#plusBtn');
    await pg.click('[data-dpone="usual"]');
    await wait(pg);
    d = await stored(pg);
    t.ok('"Usual" puts the whole breakfast on, eaten, as it is the meal of the hour, and shows it', ids(d.b) === 'f:egg*3 f:oats*1' && d.b.every((x) => x.eaten) && /2 foods/.test(await tx(pg, '.dp-foot')) && await pg.evaluate(() => !document.querySelector('.dp-bag').hidden), JSON.stringify(d.b));
    await pg.click('[data-dpone="usual"]', { force: true }).catch(() => 0);
    await wait(pg);
    t.ok('and twice is not two breakfasts', (await stored(pg)).b.length === 2);
    await pg.click('.dp-bag [data-dp="undo"]');
    await wait(pg);
    t.ok('one Undo takes the whole meal off again', !((await stored(pg)).b || []).length);

    /* the meals are tabs */
    await pg.click('[data-dpslot="d"]');
    await wait(pg);
    t.ok('dinner is a tab away, its own numbers and foods with it', await tx(pg, '.dp-meals [aria-pressed="true"]') === 'Dinner' && /Good for Dinner/.test(await tx(pg, '#mpList')) && /on Dinner/.test(await tx(pg, '.dp-foot')));
    await pg.click('[data-dpone="plan"]');
    await pg.waitForFunction(() => /food/.test(document.querySelector('.dp-foot').textContent));
    d = await stored(pg);
    t.ok('"Plan it" has the app choose dinner, planned and not eaten', d.d.length > 0 && d.d.every((x) => !x.eaten), JSON.stringify(d.d));
    await pg.click('.dp-bag [data-dp="menu"]');
    await wait(pg);
    t.ok('the meal\u2019s own menu has the same word for it', /^Replan Dinner/.test(await tx(pg, '.dp-mn')) && /Repeat a day/.test(await tx(pg, '.dp-mn')) && /Skip Dinner today/.test(await tx(pg, '.dp-mn')), await tx(pg, '.dp-mn'));
    await pg.click('.dp-mn [data-mskip="d"]');
    await wait(pg, 250);
    t.ok('Skip says so at the foot', /Skipped/.test(await tx(pg, '.dp-foot')), await tx(pg, '.dp-foot') + ' ' + JSON.stringify((await stored(pg)).d));

    /* a meal of your own */
    await pg.click('[data-dpslot="l"]');
    await pg.click('.dp-meals [data-dp="meal"]');
    await wait(pg);
    await pg.fill('#dpMealIn', 'Second lunch');
    await pg.click('.dp-new [data-dpnew=""]');
    await wait(pg, 250);
    t.ok('a new meal joins the day after the one you were on, and is the one you are on', await tx(pg, '.dp-meals [aria-pressed="true"]') === 'Second lunch' &&
      /Lunch\s*Second lunch/.test(await tx(pg, '.dp-meals')) && await pg.evaluate(() => !/Second lunch/.test(localStorage.getItem('bsc.macroSlots') || '')), await tx(pg, '.dp-meals'));   // for that day only: tests/mealtoday.test.js

    /* -------------------------------------------------- finding something */
    pg = await open();
    await seed(pg, { h: 18, m: 30, today: { b: [plate('f:egg', 2, 1)], l: [plate(3, 1, 1)], d: [plate(310, 1, 0), plate('f:rice_cooked', 1, 0)] } });
    await pg.click('#plusBtn');
    await pg.click('[data-dpshelf="veg"]');
    await wait(pg);
    t.ok('the Veg shelf is vegetables', await pg.evaluate(() => { const r = [...document.querySelectorAll('#mpList .dp-r')]; return r.length > 5 && r.every((x) => /vegetable/.test(x.textContent)); }));
    /* Blake, the first day: "If I star something and then go to the protein tab
       I hope to see the starred items in that tab, and or other tabs." */
    const stars = ['f:egg', 'f:greek_yogurt', 'f:butter', 3];
    await pg.evaluate((ids) => ids.forEach((id) => { if (!window.Store.isFav(id)) window.Store.toggleFav(id); }), stars);
    const favs = async (shelf) => {
      await pg.click('[data-dpshelf="' + shelf + '"]');
      return pg.evaluate(() => { const o = []; let on = false; [...document.querySelectorAll('#mpList .mt-div, #mpList .dp-r')].forEach((e) => { if (e.matches('.mt-div')) on = /^Favorites/.test(e.textContent); else if (on) o.push(e.dataset.dprow.split('|')[1]); }); return o; });
    };
    const onP = await favs('protein'), eggP = await tx(pg, rowOf('f:egg')), onF = await favs('fat'), onV = await favs('veg'), onR = await favs('recipes');
    t.ok('what you starred leads the Protein tab: a food the storehouse does not stock, eggs, and a dish after them', onP.join() === 'f:greek_yogurt,f:egg,3', JSON.stringify(onP));
    t.ok('and a tab says how much of its own macro each food has', /g protein/.test(eggP) && !/fat/.test(eggP), eggP);
    t.ok('a starred food is on every tab it is a real source for, and on no other', onF.indexOf('f:egg') >= 0 && onF.indexOf('f:butter') >= 0 && onF.indexOf('f:greek_yogurt') < 0 && !onV.length && onR.join() === '3', JSON.stringify([onF, onV, onR]));
    await pg.evaluate((ids) => ids.forEach((id) => { if (window.Store.isFav(id)) window.Store.toggleFav(id); }), stars);
    await pg.click('[data-dpshelf="veg"]');
    await pg.fill('#mpFind', 'tuna');
    await wait(pg, 300);
    t.ok('typing looks through everything, whatever shelf you were on', await pg.getAttribute('[data-dpshelf=""]', 'aria-pressed') === 'true' && /tuna/i.test(await tx(pg, '#mpList .dp-r')), await tx(pg, '#mpList'));
    await pg.click('#mpList .dp-r .dp-b');
    await wait(pg);
    t.ok('and what you find goes on with a tap, the words still there', (await stored(pg)).d.length === 3 && await pg.inputValue('#mpFind') === 'tuna');
    await pg.click('[data-dp="clear"]');
    await wait(pg);
    t.ok('the × empties the box and brings the list back', await pg.inputValue('#mpFind') === '' && /Good for Dinner|Dinner is/.test(await tx(pg, '#mpList')));
    await pg.fill('#mpFind', '2 eggs and oats');
    await wait(pg, 300);
    t.ok('a meal said in words is heard as its foods', !!await pg.$('#mpList [data-mhdo]'), await tx(pg, '#mpList'));
    await pg.click('[data-dpshelf=""]');
    await wait(pg);
    await pg.click('#mpList [data-dpshelf="eatout"]');
    await wait(pg);
    t.ok('"Eating out" has the restaurants', await pg.evaluate(() => document.querySelectorAll('.dp-spots button').length > 5));

    /* --------------------------------------------------------------- swap */
    await pg.click('.sheet-done');
    await wait(pg, 250);
    await pg.click('[data-tlmeal="d"] [data-mamt$="|d:1"]');
    await wait(pg);
    await pg.click('#macroSlots [data-fe="more|d:1"]');
    await pg.click('#macroSlots [data-fe="swap|d:1"]');
    await wait(pg);
    t.ok('Swap asks what you had instead, on the same kind of food', /What did you have instead of Cooked rice/.test(await tx(pg, '.dp-sw')) && await pg.getAttribute('[data-dpshelf="carb"]', 'aria-pressed') === 'true' && !await pg.$(rowOf('f:rice_cooked')), await tx(pg, '#mpList'));
    await pg.fill('#mpFind', 'potato');
    await wait(pg, 300);
    const newId = await pg.evaluate(() => document.querySelector('#mpList .dp-r').dataset.dprow.split('|')[1]);
    await pg.click('#mpList .dp-r .dp-b');
    await wait(pg, 300);
    d = await stored(pg);
    t.ok('the new food takes its place, planned as it was, and you are back on the day with its amounts open', !await pg.$('.dp-sheet') && d.d.length === 3 && d.d[1].id === newId && !d.d[1].eaten && await pg.evaluate(() => !!document.querySelector('.tl-f.open [data-fegin="d:1"]')), JSON.stringify(d.d));
    const kc = await pg.evaluate(() => Number((/([\d,]+) kcal/.exec(document.querySelector('.tl-f.open .fe-mac') ? document.querySelector('.tl-f.open .fe-mac').textContent : '') || [])[1]) || 0);
    if (!kc) await pg.click('#macroSlots [data-fe="more|d:1"]');
    const k2 = await pg.evaluate(() => Number(/([\d,]+) kcal/.exec(document.querySelector('.tl-f.open .fe-mac').textContent)[1]));
    t.ok('for about the same calories (rice was 199)', Math.abs(k2 - 199) < 40, String(k2));
    await pg.click('[data-tlundo]');
    await wait(pg);
    t.ok('and Undo puts the rice back', (await stored(pg)).d[1].id === 'f:rice_cooked');

    /* had one thing and not the planned other: one tap */
    pg = await open();
    await seed(pg, { h: 18, m: 30, today: { d: [plate('f:rice_cooked', 1, 0)] } });
    await pg.click('#plusBtn');
    await pg.fill('#mpFind', 'corn tortilla');
    await wait(pg, 300);
    await pg.click('#mpList .dp-r .dp-b');
    await wait(pg);
    t.ok('a food eaten where another was planned offers to stand in for it', /Use instead of Cooked rice/.test(await tx(pg, '#mpList .dp-r.open')), await tx(pg, '#mpList .dp-r.open'));
    await pg.click('#mpList .fe-sw');
    await wait(pg);
    d = await stored(pg);
    t.ok('and one tap leaves only what you had', d.d.length === 1 && d.d[0].id !== 'f:rice_cooked' && d.d[0].eaten === 1, JSON.stringify(d.d));

    /* ------------------------------------------- another day, and no plan */
    await pg.click('.sheet-done');
    await wait(pg, 250);
    await goDay(pg, '2026-12-15');
    await pg.click('#plusBtn');
    t.ok('food going onto another day says which', await tx(pg, '.dp-date') === 'Yesterday' && !/Good for/.test(await tx(pg, '#mpList')) && !await pg.$('[data-dpone="plan"]'), await tx(pg, '.dp-top'));
    pg = await open();
    await seed(pg, { h: 7, m: 5, today: {}, hist: false, noPlan: 1 });
    await pg.click('#plusBtn');
    t.ok('with no plan and nothing logged there are common foods and plain totals, nothing "left"', /Common foods/.test(await tx(pg, '#mpList')) && !/left|over/.test(await tx(pg, '.dp-gs')), await tx(pg, '.dp-gs') + ' ' + await tx(pg, '#mpList'));
    await pg.click('#mpList .dp-r .dp-b');
    await wait(pg);
    t.ok('and a tap still logs', (await stored(pg)).b.length === 1);

    /* a food typed in comes back to the meal it is for */
    await pg.click('#mpList [data-mpnew]');
    await pg.waitForSelector('#nfName');
    await pg.fill('#nfName', 'Gran\u2019s soup');
    await pg.fill('#nfKcal', '200').catch(() => 0);
    for (const m of ['P', 'F', 'C']) await pg.fill('#nf' + m, '10').catch(() => 0);
    await pg.click('[data-nf="save"]');
    await wait(pg, 300);
    t.ok('a food typed in lands on the meal, open in the basket', (await stored(pg)).b.length === 2 && !!await pg.$('.dp-bag .dp-r.open') && /Gran/.test(await tx(pg, '.dp-bag .dp-r.open')), JSON.stringify((await stored(pg)).b) + await tx(pg, ''));

    /* --------------------------------------------- it fits, and it is legible */
    for (const [w, h, scheme] of [[320, 640, 'light'], [390, 844, 'dark']]) {
      const p = await open({ width: w, height: h }, { colorScheme: scheme });
      await seed(p, { h: 18, m: 30, today: { b: [plate('f:egg', 2, 1)], d: [plate(310, 1, 0), plate('f:rice_cooked', 1, 0)] } });
      await p.click('#plusBtn');
      const look = (what) => p.evaluate((what) => {
        const out = [], root = document.querySelector('.dp-sheet'), R = root.getBoundingClientRect();
        if (R.right > innerWidth + 1 || document.documentElement.scrollWidth > innerWidth) out.push('wider than the phone');
        root.querySelectorAll('button, .fe-w, select').forEach((b) => {
          const r = b.getBoundingClientRect();
          if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push('small: ' + (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
          if (r.right > innerWidth + 1 && !b.closest('.dp-meals, .dp-sh, .dp-wh, .mp-spots')) out.push('off the edge: ' + b.textContent.trim().slice(0, 40));
        });
        root.querySelectorAll('*').forEach((e) => {
          if (![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return;
          if (parseFloat(getComputedStyle(e).fontSize) < 12.95) out.push('type ' + getComputedStyle(e).fontSize + ': ' + e.textContent.trim().slice(0, 30));
          if (e.closest('.dp-gv, .dp-gl') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('cut off: ' + e.textContent);
        });
        return out.map((x) => what + ' ' + x);
      }, what);
      let bad = await look('list:');
      await p.click('#mpList .dp-r .dp-b');
      await wait(p);
      bad = bad.concat(await look('open:'));
      await p.click('[data-dp="bag"]');
      await p.click('.dp-bag [data-dpadd="bag|0"]');
      await p.click('.dp-bag [data-fe="more|d:0"]');
      await wait(p);
      bad = bad.concat(await look('basket:'));
      await p.click('[data-dpshelf="recipes"]');
      await wait(p);
      bad = bad.concat(await look('recipes:'));
      await p.click('.dp-meals [data-dp="meal"]');
      await wait(p);
      bad = bad.concat(await look('new meal:'));
      t.ok('at ' + w + ' wide, ' + scheme + ': taps are 44, type is 13 and up, nothing is cut off', !bad.length, [...new Set(bad)].join(' | '));
    }

    t.ok('no page errors', !errs.length, errs.join(' | '));
  }
});
