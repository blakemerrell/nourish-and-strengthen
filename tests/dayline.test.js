/* The day as a line (Blake, 2026-12: "What if I remove the meal cards
 * completely", then "timeline feels right"): Eat as one timeline, chosen on
 * this phone in Settings and off until it is.
 *
 * What is held to here:
 *   off    nothing about Eat changes, and nothing new is written to a day
 *   on     meals in clock order; faded food is planned and one tap eats it;
 *          food caught up at night stays at its meal's time, and food eaten
 *          early moves its meal to now; a main meal that went by empty says so
 *   top    left means left to eat, the same as Today counts it
 *   times  moving a meal, "Every day", and a food that changes meals
 *
 * Part of the Nourish suite: tests/fixtures/nourish.js gives every page a plan. */
const { nourish, openPlan, goDay } = require('./fixtures/nourish.js');

const DAY = [2026, 11, 16];   // a Wednesday
const TODAY = '2026-12-16';

/* A fortnight of the same breakfast, and a today. `o.today` is the day's
   meals; `o.hist: false` is somebody who has never logged anything. */
const seed = async (pg, o) => {
  await pg.clock.setFixedTime(new Date(DAY[0], DAY[1], DAY[2], o.h, o.m || 0));
  await pg.evaluate((o) => {
    const p2 = (n) => (n < 10 ? '0' : '') + n;
    const key = (i) => { const d = new Date(); d.setDate(d.getDate() + i); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
    const f = (id, x, eaten) => ({ id, x, eaten });
    const days = {};
    if (o.hist !== false) for (let i = 1; i <= 14; i++) {
      days[key(-i)] = { b: [f('f:egg', 2, 1), f('f:oats', 1, 1)], l: [f(i % 3 ? 3 : 9, 1, 1)], d: [f(i % 2 ? 51 : 27, 1, 1)], s: [f('f:apple', 1, 1)] };
    }
    days[key(0)] = o.today || {};
    Object.keys(o.days || {}).forEach((i) => { days[key(Number(i))] = o.days[i]; });
    localStorage.setItem('bsc.macroDays', JSON.stringify(days));
    localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
    localStorage.removeItem('sh.eatHint');
    if (o.off) localStorage.removeItem('sh.eatLine'); else localStorage.setItem('sh.eatLine', '1');
  }, o);
  await pg.reload();
  await pg.click('.tab[data-view="macros"]');
  await pg.waitForSelector('#macroLeft .mleft');
  await pg.waitForTimeout(200);
};

const plate = (id, x, eaten, more) => Object.assign({ id, x, eaten }, more || {});
const planned = () => ({ b: [plate('f:egg', 2, 0), plate('f:oats', 1, 0)], l: [plate(3, 1, 0)], d: [plate(310, 1, 0), plate('f:rice_cooked', 1, 0)], s: [] });

/* The line as a person would read it: each stop's time, name and state. */
const line = (pg) => pg.evaluate(() => [...document.querySelectorAll('#macroSlots .tl > *')].map((e) => {
  const tx = (q) => { const x = e.querySelector(q); return x ? x.textContent.replace(/\s+/g, ' ').trim() : ''; };
  if (e.classList.contains('tl-now')) return 'NOW ' + tx('.tl-t');
  if (!e.classList.contains('tl-g')) return e.className.split(' ')[0];
  const how = e.classList.contains('tl-skip') ? 'skipped' : e.classList.contains('tl-hole') ? 'hole' : e.classList.contains('tl-part') ? 'part' : e.classList.contains('tl-plan') ? 'planned' : 'eaten';
  return tx('.tl-t') + ' ' + tx('.tl-hn b') + ' ' + how;
}));
const stored = (pg, k) => pg.evaluate((k) => (JSON.parse(localStorage.getItem('bsc.macroDays')) || {})[k] || {}, k || TODAY);
const left = (pg) => pg.evaluate(() => [...document.querySelectorAll('#macroLeft .mleft-k > b, #macroLeft .mleft-kt')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' '));
const toast = (pg) => pg.evaluate(() => { const t = document.getElementById('mToast'); return t && !t.hidden ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
const put = async (pg, sk, v) => {                       // set a meal's time the way a time box says it: a change, then you leave it
  await pg.evaluate(([sk, v]) => {
    const i = document.querySelector('[data-tltime="' + sk + '"]');
    i.focus(); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); i.blur();
  }, [sk, v]);
  await pg.waitForTimeout(500);
};

module.exports = nourish({
  name: 'Eat as a timeline: chosen in Settings, tap to eat, meals keep their time',
  async suite(t) {
    const errs = [];
    const open = async (vp, extra) => {
      const pg = await t.fresh(Object.assign({ viewport: vp || { width: 390, height: 844 } }, extra || {}));
      pg.setDefaultTimeout(6000);
      pg.on('pageerror', (e) => errs.push(e.message));
      return pg;
    };

    /* ------------------------------------------------------------- off */
    let pg = await open();
    await seed(pg, { h: 21, m: 15, today: planned(), off: 1 });
    t.ok('until it is chosen, Eat is the meal cards it always was',
      await pg.evaluate(() => !!document.querySelector('#macroSlots .mslot') && !document.querySelector('#macroSlots .tl') && !document.getElementById('macroSlim').innerHTML));
    await pg.click('#macroSlots [data-meat]', { force: true });
    await pg.waitForTimeout(200);
    t.ok('and ticking food there writes no time on it', !/"at"/.test(JSON.stringify(await stored(pg))), JSON.stringify(await stored(pg)));

    /* -------------------------------------------------- choosing it, and back */
    await pg.click('#settingsBtn');
    await pg.waitForSelector('[data-sync="eatline"]');
    t.ok('Settings has it, on Meal cards to begin with',
      await pg.getAttribute('[data-sync="eatline"][data-v=""]', 'aria-pressed') === 'true');
    await pg.click('[data-sync="eatline"][data-v="1"]');
    t.ok('one tap there changes Eat behind the sheet, and only on this phone',
      await pg.evaluate(() => !!document.querySelector('#macroSlots .tl') && !document.querySelector('#macroSlots .mslot') &&
        localStorage.getItem('sh.eatLine') === '1' && document.querySelector('[data-sync="eatline"][data-v="1"]').getAttribute('aria-pressed') === 'true'));
    await pg.click('[data-sync="eatline"][data-v=""]');
    t.ok('and one more puts the cards back', await pg.evaluate(() => !!document.querySelector('#macroSlots .mslot') && !document.querySelector('#macroSlots .tl')));

    /* ------------------------------------------------ catching up at night */
    await seed(pg, { h: 21, m: 15, today: { b: planned().b, l: planned().l, d: [], s: [] } });
    let L = await line(pg);
    t.ok('at a quarter past nine: breakfast and lunch planned at their own times, dinner went by empty, then Now',
      JSON.stringify(L.filter((x) => /\d/.test(x))) === JSON.stringify(['7:30 am Breakfast planned', '12:30 pm Lunch planned', '6:30 pm Dinner hole', 'NOW 9:15 pm']), JSON.stringify(L));
    t.ok('nothing eaten yet, so all of the day is left, and what is planned is named beside it',
      /^2,270 calories left of 2,270 · 675 planned$/.test(await left(pg)), await left(pg));
    await pg.click('[data-tldo="mark"]');
    await pg.waitForTimeout(150);
    let d = await stored(pg);
    t.ok('"I ate both meals" eats both', d.b.every((x) => x.eaten) && d.l.every((x) => x.eaten), JSON.stringify(d));
    L = await line(pg);
    t.ok('each stays at its own time, not at a quarter past nine', L[0] === '7:30 am Breakfast eaten' && L[1] === '12:30 pm Lunch eaten', JSON.stringify(L));
    t.ok('and now they come off what is left', /^1,595 calories left of 2,270$/.test(await left(pg)), await left(pg));
    await pg.click('[data-tlundo]');
    await pg.waitForTimeout(150);
    d = await stored(pg);
    t.ok('Undo puts both back to planned', d.b.concat(d.l).every((x) => !x.eaten), JSON.stringify(d));

    /* a meal that went by with nothing on it */
    await pg.click('.tl-hole [data-mskipgo="d"]');
    await pg.waitForTimeout(200);
    t.ok('"Skipped" says so on the line', (await line(pg)).includes('6:30 pm Dinner skipped'), JSON.stringify(await line(pg)));
    await pg.click('.tl-skip [data-mskip="d"]');
    await pg.waitForTimeout(200);
    t.ok('and "Put back" asks about it again', (await line(pg)).includes('6:30 pm Dinner hole'), JSON.stringify(await line(pg)));
    await pg.click('.tl-hole [data-mopen="d"]');
    await pg.waitForSelector('#modalRoot .sheet, #modalRoot .modal, #modalRoot > *');
    t.ok('"Add" opens the food search on that meal', await pg.evaluate(() => /dinner/i.test(document.getElementById('modalRoot').textContent)));
    await pg.keyboard.press('Escape');

    /* ---------------------------------------------------- one food, one meal */
    pg = await open();
    await seed(pg, { h: 7, m: 5, today: planned() });
    L = await line(pg);
    t.ok('in the morning Now comes first and the day is ahead of it', L[0] === 'NOW 7:05 am' && L.includes('7:30 am Breakfast planned') && L.includes('6:30 pm Dinner planned'), JSON.stringify(L));
    t.ok('the next meal lists its foods and the others fold to a line',
      await pg.evaluate(() => document.querySelectorAll('[data-tlmeal="b"] .tl-f').length === 2 && !document.querySelector('[data-tlmeal="l"] .tl-f') && !!document.querySelector('[data-tlmeal="l"] .tl-sum')));
    await pg.click('[data-tleat="b:0"]');
    await pg.waitForTimeout(150);
    d = await stored(pg);
    t.ok('one tap on a faded food eats that one and leaves the other', d.b[0].eaten === 1 && !d.b[1].eaten, JSON.stringify(d.b));
    L = await line(pg);
    t.ok('eaten before its time, breakfast moves to now', L[0] === '7:05 am Breakfast part' || L[1] === '7:05 am Breakfast part', JSON.stringify(L));
    t.ok('and the toast says which food and when', /Eggs? eaten, 7:05 am/.test(await toast(pg)), await toast(pg));
    await pg.click('[data-mamt$="|b:0"]');
    await pg.waitForTimeout(120);
    t.ok('a tap on eaten food opens its amounts, four and the grams, with the way back', await pg.evaluate(() => document.querySelectorAll('.tl-f.open [data-mset]').length === 4 && document.querySelector('.tl-f.open [data-fegin]').value === '100' && /Not eaten yet/.test(document.querySelector('.tl-f.open').textContent)));
    await pg.click('.tl-f.open [data-fe="ate|b:0"]');
    await pg.waitForTimeout(150);
    d = await stored(pg);
    t.ok('"Not eaten yet" puts it back, and breakfast with it to half past seven', !d.b[0].eaten && !/"at"/.test(JSON.stringify(d.b)) && (await line(pg)).includes('7:30 am Breakfast planned'), JSON.stringify([d.b, await line(pg)]));
    await pg.click('[data-tlate="l"]');
    await pg.waitForTimeout(150);
    d = await stored(pg);
    t.ok('a tap on a folded planned meal eats the whole of it', d.l.every((x) => x.eaten) && (await line(pg)).includes('7:05 am Lunch eaten'), JSON.stringify(await line(pg)));
    await pg.click('[data-tlunf="d"]');
    await pg.waitForTimeout(120);
    t.ok('the three dots open planned food without eating it', await pg.evaluate(() => document.querySelectorAll('[data-tlmeal="d"] .tl-f').length === 2) && (await stored(pg)).d.every((x) => !x.eaten));

    /* the day's detail opens under the card, so it has to count the same food */
    const cardP = await pg.evaluate(() => Number(document.querySelector('#macroSlim .mb-p + b').textContent));
    await pg.click('#macroLeft .tl-det');
    await pg.waitForTimeout(200);
    const trayP = await pg.evaluate(() => document.querySelector('[data-mptmacro="p"] .mpt-tt').textContent);
    t.ok('the day\u2019s detail counts what the card counts', cardP > 100 && trayP === cardP + ' left', cardP + ' against ' + trayP);
    const same = await pg.evaluate(() => ['p', 'f', 'c'].every((m) => document.querySelector('[data-mptmacro="' + m + '"] .mpt-tt').textContent.replace(/\D/g, '') === document.querySelector('#macroSlim .mb-' + m + ' + b').textContent.replace(/\D/g, '')));
    t.ok('to the gram, for all three', same);
    await pg.click('#macroLeft .tl-det');
    await pg.waitForTimeout(150);
    t.ok('and a second tap on the card shuts it', !await pg.$('[data-mptmacro="p"]'));

    /* ---------------------------------------------------- the same as Today */
    const mine = (await left(pg)).match(/^[\d,]+/)[0];
    await pg.click('.tab[data-view="today"]');
    await pg.waitForTimeout(300);
    const theirs = await pg.evaluate(() => (document.getElementById('view-today') || document.body).textContent.replace(/\s+/g, ' '));
    t.ok('the calories left are the ones Today shows', theirs.includes(mine), mine + ' in ' + theirs.slice(0, 300));

    /* ---------------------------------------------------------------- times */
    pg = await open();
    await seed(pg, { h: 13, m: 30, today: { b: [plate('f:egg', 2, 1), plate('f:oats', 1, 1)], l: [], d: planned().d, s: [] } });
    await put(pg, 'd', '19:15');
    d = await stored(pg);
    t.ok('dinner moved to a quarter past seven, on every food of it', d.d.every((x) => x.at === 1155) && (await line(pg)).includes('7:15 pm Dinner planned'), JSON.stringify([d.d, await line(pg)]));
    t.ok('with both its buttons whole, each on one line', await pg.evaluate(() => [...document.querySelectorAll('#mToast button')].length === 2 && [...document.querySelectorAll('#mToast button')].every((b) => b.getBoundingClientRect().height < 34)));
    t.ok('the toast offers to keep it there', /Every day/.test(await toast(pg)), await toast(pg));
    await pg.click('[data-tlday]');
    await pg.waitForTimeout(150);
    t.ok('"Every day" makes it dinner\u2019s usual time', await pg.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroSlots')).list.find((s) => s.k === 'd').at === 1155));
    await pg.reload();
    await pg.click('.tab[data-view="macros"]');
    await pg.waitForSelector('#macroSlots .tl');
    t.ok('and it is still there after the app is closed and opened', (await line(pg)).includes('7:15 pm Dinner planned'), JSON.stringify(await line(pg)));
    await put(pg, 'b', '14:45');
    t.ok('food already eaten cannot be moved to later than now', /later than now/.test(await toast(pg)) && (await line(pg))[0] === '7:30 am Breakfast eaten', await toast(pg));
    await put(pg, 'b', '09:10');
    t.ok('but it can be moved back', (await line(pg))[0] === '9:10 am Breakfast eaten', JSON.stringify(await line(pg)));
    await pg.click('[data-tlundo]');
    await pg.waitForTimeout(150);
    t.ok('and undone', (await line(pg))[0] === '7:30 am Breakfast eaten', JSON.stringify(await line(pg)));
    // the plan sheet writes every meal again: the usual time has to come through it
    await openPlan(pg);
    await pg.evaluate(() => document.querySelector('[data-mtarg="save"]').click());
    await pg.waitForTimeout(400);
    t.ok('saving the plan keeps a meal\u2019s usual time', await pg.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroSlots')).list.find((s) => s.k === 'd').at === 1155),
      await pg.evaluate(() => localStorage.getItem('bsc.macroSlots')));

    /* a food that changes meals takes its new meal's time, not the old one's */
    await pg.evaluate(() => { const r = document.getElementById('modalRoot'); if (r && r.firstChild) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    await seed(pg, { h: 13, m: 30, today: { b: [plate('f:egg', 2, 1, { at: 550 }), plate('f:oats', 1, 1, { at: 550 })], l: [], d: planned().d, s: [] } });
    await pg.click('[data-tlunf="b"]');
    await pg.waitForTimeout(120);
    await pg.click('[data-tlmeal="b"] .tl-foot .tl-quiet');            // "Options": the meal's own sheet
    await pg.waitForTimeout(300);
    t.ok('"Options" opens the meal itself in the picker, where Balance and the rest are', await pg.evaluate(() => /Balance/.test(document.querySelector('.dp-bag:not([hidden])').textContent)));
    await pg.click('#modalRoot [data-dpadd="bag|0"]');
    await pg.click('#modalRoot [data-fe="more|b:0"]');
    await pg.waitForTimeout(120);
    await pg.click('#modalRoot [data-fe="move|b:0"]');
    await pg.waitForTimeout(120);
    await pg.click('#modalRoot [data-mmoveto="b:0:l"]');
    await pg.waitForTimeout(200);
    d = await stored(pg);
    t.ok('a food moved from breakfast to lunch is at lunch\u2019s time; breakfast keeps its own', d.b.length === 1 && d.b[0].at === 550 && d.l.length === 1 && d.l[0].at !== 550 &&
      (await line(pg)).includes('12:30 pm Lunch eaten'), JSON.stringify([d.b, d.l, await line(pg)]));

    /* ----------------------------------------------- the usual, in one tap */
    pg = await open();
    await seed(pg, { h: 7, m: 5, today: {} });
    t.ok('an empty morning offers the usual breakfast under Now', /Usual breakfast/.test(await pg.textContent('#macroSlots')) && /446 kcal/.test(await pg.textContent('#macroSlots')), await pg.textContent('#macroSlots'));
    await pg.click('[data-tlus="b"]');
    await pg.waitForTimeout(150);
    d = await stored(pg);
    t.ok('one tap logs the whole of it, eaten', d.b.length === 2 && d.b.every((x) => x.eaten === 1) && (await line(pg)).some((x) => x === '7:05 am Breakfast eaten'), JSON.stringify(d.b));
    await pg.click('[data-tlundo]');
    await pg.waitForTimeout(150);
    t.ok('and Undo takes it off', !((await stored(pg)).b || []).length);

    /* No whole meal repeated: the single foods come up as chips, as they do on the cards. */
    const mixed = {};
    for (let i = 1; i <= 6; i++) mixed[-i] = { b: [plate('f:egg', 2, 1), plate(i % 2 ? 'f:oats' : 'f:apple', 1, 1), plate(20 + i, 1, 1)], l: [], d: [], s: [] };
    await seed(pg, { h: 7, m: 5, today: {}, hist: false, days: mixed });
    t.ok('with no meal repeated whole, the foods come up one by one instead', await pg.evaluate(() => {
      const c = [...document.querySelectorAll('#macroSlots [data-musual]')], n = document.querySelector('.tl-nowl').getBoundingClientRect();
      return c.length >= 2 && !document.querySelector('[data-tlus]') && c[0].getBoundingClientRect().left >= n.left - 2 && c[0].querySelector('.mtray-uchip-n').scrollWidth <= c[0].querySelector('.mtray-uchip-n').clientWidth + 1;
    }), await pg.evaluate(() => document.getElementById('macroSlots').innerHTML.slice(0, 700)));
    await pg.click('#macroSlots [data-musual]');
    await pg.waitForTimeout(200);
    t.ok('and one tap logs that food on the line, with the rest still offered', ((await stored(pg)).b || []).length === 1 && await pg.evaluate(() => !!document.querySelector('[data-tlmeal="b"] [data-musual]')), JSON.stringify(await stored(pg)));

    /* yesterday and tomorrow */
    await seed(pg, { h: 13, m: 30, today: planned(), days: { '-1': { b: [plate('f:egg', 2, 1)], l: [plate(3, 1, 0)], d: [], s: [] }, 1: planned() } });
    await goDay(pg, '2026-12-15');
    t.ok('yesterday counts what was eaten and calls the rest under, with no Now on it', /^2,130 calories under of 2,270$/.test(await left(pg)) && !(await line(pg)).some((x) => /NOW/.test(x)) &&
      /Yesterday/.test(await pg.textContent('#macroDateBtn')), (await left(pg)) + JSON.stringify(await line(pg)));
    await pg.click('[data-tlate="l"]');
    await pg.waitForTimeout(150);
    t.ok('and a meal ticked there keeps its own time', (await line(pg)).includes('12:30 pm Lunch eaten'), JSON.stringify(await line(pg)));
    await goDay(pg, '2026-12-17');
    t.ok('tomorrow says what is left to plan, and nothing on it can be eaten yet', /^1,008 calories left to plan of 2,270$/.test(await left(pg)) && await pg.evaluate(() => !document.querySelector('[data-tlate], [data-tleat]')), await left(pg));

    await seed(pg, { h: 21, today: {}, hist: false });
    t.ok('somebody who has logged nothing is not told they missed three meals', !(await line(pg)).some((x) => /hole/.test(x)) && /first food/i.test(await pg.textContent('#macroSlots')), await pg.textContent('#macroSlots'));

    /* ------------------------------------------------- other days, and scroll */
    await seed(pg, { h: 13, m: 30, today: planned() });
    await pg.evaluate(() => window.scrollTo(0, 500));
    await pg.waitForTimeout(250);
    t.ok('scrolled, the card gives way to one line with the same four numbers', await pg.evaluate(() => {
      const s = document.getElementById('macroSlim'), r = s.getBoundingClientRect(), bar = document.querySelector('.topbar').getBoundingClientRect();
      return s.classList.contains('on') && Math.abs(s.offsetTop - bar.bottom) < 2 && r.height <= 46 && /2,270 left/.test(s.textContent) && /Protein 180/.test(s.textContent);
    }), await pg.evaluate(() => document.getElementById('macroSlim').outerHTML));
    await pg.click('#macroSlim');
    await pg.waitForTimeout(700);
    t.ok('and a tap on it goes back up', await pg.evaluate(() => window.scrollY < 5 && !document.getElementById('macroSlim').classList.contains('on')));

    /* ------------------------------------------ meals only their names place
       Blake's own day, 2027-01, each meal three hours after the last from
       eight in the morning: "These meal times are wack. Why?" None of his six
       had a kind the clock knew. A kind is which recipes a meal draws from,
       and a meal can be Breakfast without being set to Breakfasts. */
    const egg = [plate('f:egg', 1, 0)];
    const named = async (pg, list, h, m) => {
      const slots = { list: list.map(([n, ty], i) => Object.assign({ k: 'k' + i, n, t: ty }, ty === 'x' ? { secs: ['1-1', '2-3', '1-4'] } : {})), names: {} }, today = {};
      slots.list.forEach((s) => { slots.names[s.k] = s.n; today[s.k] = egg; });
      await pg.evaluate((s) => localStorage.setItem('bsc.macroSlots', JSON.stringify(s)), slots);
      await seed(pg, { h: h || 0, m: m || 16, hist: false, today });
      return (await line(pg)).filter((x) => /planned$/.test(x)).map((x) => x.replace(' planned', ''));
    };
    pg = await open();
    const HIS = ['Wake Up', 'Breakfast', 'Snacks', 'Lunch', 'Dinner', 'Evening Snack'];
    const AT = ['6:15 am Wake Up', '7:30 am Breakfast', '10:00 am Snacks', '12:30 pm Lunch', '6:30 pm Dinner', '8:30 pm Evening Snack'];
    for (const ty of ['x', 's']) {
      L = await named(pg, HIS.map((n) => [n, ty]));
      t.ok('six meals ' + (ty === 'x' ? 'with sections of their own' : 'all left on "Snacks & drinks"') + ' are at the times their names say', JSON.stringify(L) === JSON.stringify(AT), JSON.stringify(L));
    }
    L = await named(pg, HIS.map((n, i) => [n, ['s', 'b', 's', 'l', 'd', 's'][i]]));
    t.ok('the same times as with kinds the clock does know', JSON.stringify(L) === JSON.stringify(AT), JSON.stringify(L));
    const WANT = ['6:15 am Morning snack', '7:30 am Breakfast', '12:30 pm Lunch', '3:30 pm Afternoon snack', '6:30 pm Dinner', '8:30 pm PM snack'];
    L = await named(pg, ['Morning snack', 'Breakfast', 'Lunch', 'Afternoon snack', 'Dinner', 'PM snack'].map((n) => [n, 's']));
    t.ok('the day as he would have it: morning snack, breakfast, lunch, afternoon snack, dinner, PM snack', JSON.stringify(L) === JSON.stringify(WANT), JSON.stringify(L));
    L = await named(pg, ['PM snack', 'Morning snack', 'Breakfast', 'Afternoon snack', 'Lunch', 'Dinner'].map((n) => [n, 's']));
    t.ok('listed in another order, a name still says when', JSON.stringify(L) === JSON.stringify(WANT), JSON.stringify(L));
    L = await named(pg, [['Breakfast', 'b'], ['Second breakfast', 's'], ['Lunch', 'l'], ['Pre-Workout', 's'], ['Dinner', 'd']]);
    t.ok('a second breakfast is after breakfast, and a workout snack stays where it was put', JSON.stringify(L) === JSON.stringify(['7:30 am Breakfast', '10:00 am Second breakfast', '12:30 pm Lunch', '3:30 pm Pre-Workout', '6:30 pm Dinner']), JSON.stringify(L));
    L = await named(pg, ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'].map((n) => [n, 's']));
    t.ok('meals with nothing to go by are spread over the day, not every three hours', L[0] === '7:30 am Meal 1' && L[3] === '8:30 pm Meal 4', JSON.stringify(L));
    // and the meal whose turn it is: it was Wake Up from midnight to midnight
    await named(pg, HIS.map((n) => [n, 'x']), 18, 45);
    await pg.click('#plusBtn');
    await pg.waitForTimeout(250);
    t.ok('+ at a quarter to seven in the evening opens on Dinner', await pg.evaluate(() => (document.querySelector('.dp-meals [aria-pressed="true"]') || {}).textContent) === 'Dinner',
      await pg.evaluate(() => (document.querySelector('.dp-meals') || {}).textContent));
    await pg.context().close();

    /* --------------------------------------------- it fits, and it is legible */
    for (const [w, h, scheme] of [[320, 640, 'light'], [390, 844, 'dark']]) {
      const p = await open({ width: w, height: h }, { colorScheme: scheme });
      await seed(p, { h: 19, m: 45, today: { b: [plate('f:egg', 2, 1), plate('f:oats', 1, 1)], l: [], d: planned().d, s: [plate('f:apple', 1, 0)] } });
      await p.click('[data-tlmeal="d"] [data-mamt]');
      await p.waitForTimeout(150);
      if (w === 390) t.ok('the four amounts and the grams are one line', await p.evaluate(() =>
        new Set([...document.querySelectorAll('.tl-f.open .fe-q > *')].map((e) => Math.round(e.getBoundingClientRect().top))).size === 1));
      const bad = await p.evaluate(() => {
        const out = [], root = document.getElementById('macroSlots');
        if (document.documentElement.scrollWidth > innerWidth) out.push('page is wider than the phone');
        root.querySelectorAll('button, label.tl-t, .fe-w').forEach((b) => {
          const r = b.getBoundingClientRect();
          if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push('small: ' + (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
          if (r.right > innerWidth + 1) out.push('off the edge: ' + b.textContent.trim().slice(0, 40));
        });
        root.querySelectorAll('*').forEach((e) => {
          if (![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return;
          if (parseFloat(getComputedStyle(e).fontSize) < 12.95) out.push('type ' + getComputedStyle(e).fontSize + ': ' + e.textContent.trim().slice(0, 30));
        });
        return out;
      });
      t.ok('at ' + w + ' wide, ' + scheme + ': taps are 44, type is 13 and up, nothing is cut off', !bad.length, bad.join(' | '));
    }

    t.ok('no page errors', !errs.length, errs.join(' | '));
  }
});
