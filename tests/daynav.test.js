/* Other days and a first day, with Eat as a timeline (Blake, 2026-12, step 7e
 * of design/redesign): the date at the top is a button with yesterday, today
 * and tomorrow under it, and somebody who has set no goals logs first.
 *
 * What is held to here:
 *   cards   keep the calendar over their date, and everything they said
 *   menu    three days and the calendar, marked where you are; one tap goes;
 *           Escape, a tap elsewhere and the ☰ beside it put it away
 *   picked  a date off the calendar goes there, and only inside the log's days
 *   first   no form in the way: what was eaten is counted, "Set my goals" is
 *           one button at the top, and nobody is told about a meal from
 *           before they came */
const { nourish } = require('./fixtures/nourish.js');

const it = (id, x, eaten) => ({ id, x, eaten });
const WEEK = {};
for (let i = 1; i <= 8; i++) WEEK['2027-01-0' + i] = { b: [it('f:egg', 3, 1), it('f:oats', 1, 1)], l: [it('f:chicken_breast', 1.5, 1)], d: i === 7 ? [] : [it('f:chicken_breast', 2, 1)] };
delete WEEK['2027-01-08'];
const LUNCH = { l: [it('f:chicken_breast', 1.5, 1), it('f:rice_cooked', 1, 1)] };
const GOALS = { p: 180, f: 70, c: 200 };

// A Friday, ten past twelve, and whatever is on the phone.
const seed = async (p, o) => {
  await p.clock.setFixedTime(new Date(2027, 0, 8, o.h || 12, 10));
  await p.evaluate((o) => {
    ['bsc.macroTargets', 'bsc.macroDays', 'bsc.macroProfile', 'bsc.macroSkip', 'sh.eatLine', 'sh.mweek'].forEach((k) => localStorage.removeItem(k));
    if (!o.cards) localStorage.setItem('sh.eatLine', '1');
    if (o.goals) localStorage.setItem('bsc.macroTargets', JSON.stringify(o.goals));
    localStorage.setItem('bsc.macroDays', JSON.stringify(o.days || {}));
  }, o);
  await p.reload();
  await p.click('.tab[data-view="macros"]');
  await p.waitForTimeout(250);
};
const tx = (p, q) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, q);
const at = (p) => tx(p, '#macroDateBtn .tl-dt b');
const up = (p) => p.evaluate(() => { const m = document.getElementById('macroDateMenu'); return !m.classList.contains('hide') && !m.classList.contains('dn-out'); });
const rows = (p) => p.evaluate(() => [...document.querySelectorAll('#macroDateMenu > *')].map((e) => (e.matches('[aria-current], .dn-on') ? '*' : '') + [...e.querySelectorAll('b, small')].map((x) => x.textContent).join(' ')));
const pick = async (p, k) => {
  await p.evaluate((k) => { const i = document.getElementById('dnPick'); i.focus(); i.value = k; i.dispatchEvent(new Event('change', { bubbles: true })); }, k);
  await p.waitForTimeout(150);
};
const visible = (p, q) => p.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, q);

module.exports = nourish({
  name: 'Eat as a timeline: yesterday, tomorrow and a first day',
  async suite(t) {
    const errs = [];
    const open = async (vp, more) => {
      const p = await t.fresh(Object.assign({ viewport: vp || { width: 390, height: 844 } }, more || {}));
      p.setDefaultTimeout(6000);
      p.on('pageerror', (e) => errs.push(e.message));
      return p;
    };
    const p = await open();

    /* ------------------------------------------------------------ the cards */
    await seed(p, { cards: 1, goals: GOALS, days: WEEK });
    t.ok('the cards keep the calendar over their date, and no menu', await visible(p, '#macroDate #macroDayPick') && !await visible(p, '#macroDateBtn') && await tx(p, '#macroDateTx') === 'Fri, Jan 8', await tx(p, '#macroDateTx'));
    await seed(p, { cards: 1 });
    t.ok('and say to a new person what they always said', /This is your day\./.test(await tx(p, '#macroFoot')) && await visible(p, '#macroWeek') && !await visible(p, '[data-mgoals]'), await tx(p, '#macroFoot'));

    /* ------------------------------------------------------------- the menu */
    await seed(p, { goals: GOALS, days: WEEK });
    t.ok('the date is a button that says the day, with the calendar box out of the way', await at(p) === 'Today' && !await visible(p, '#macroDate') &&
      await p.getAttribute('#macroDateBtn', 'aria-label') === 'Today, Fri, Jan 8. Change day', await p.getAttribute('#macroDateBtn', 'aria-label'));
    await p.click('#macroDateBtn');
    const r0 = await rows(p);
    t.ok('under it: yesterday, today and tomorrow with their dates, today marked, and the calendar', r0.join(' | ') === 'Yesterday Thu, Jan 7 | *Today Fri, Jan 8 | Tomorrow Sat, Jan 9 | Pick a date', r0.join(' | '));
    t.ok('the cursor goes to the day you are on', await p.evaluate(() => document.activeElement.getAttribute('aria-current')) === 'date' && await p.getAttribute('#macroDateBtn', 'aria-expanded') === 'true');
    const size = await p.evaluate(() => [...document.querySelectorAll('#macroDateBtn, #macroDateMenu > *, #dnPick')].map((e) => Math.round(e.getBoundingClientRect().height)));
    t.ok('and every row is a thumb high, the calendar box as tall as its row', size.every((h) => h >= 44), size.join());

    await p.click('[data-goday="2027-01-07"]');
    await p.waitForTimeout(150);
    t.ok('yesterday is one tap', await at(p) === 'Yesterday' && !await up(p) && /Dinner\s*Nothing logged/.test(await tx(p, '#macroSlots')), await tx(p, '#macroSlots'));
    t.ok('and the cursor is back on the date', await p.evaluate(() => document.activeElement.id) === 'macroDateBtn');
    await p.click('#macroDateBtn');
    await p.click('[data-goday="2027-01-09"]');
    await p.waitForTimeout(150);
    t.ok('tomorrow is one tap, to plan', await at(p) === 'Tomorrow' && /calories left to plan of 2,150/.test(await tx(p, '#macroLeft')) && await tx(p, '.tl-do') === 'Plan tomorrow', await tx(p, '#macroLeft'));
    await p.click('#macroDateBtn');
    await p.click('[data-goday="2027-01-08"]');
    await p.waitForTimeout(150);
    t.ok('and so is coming back', await at(p) === 'Today');

    for (const [how, go] of [['Escape', () => p.keyboard.press('Escape')], ['a tap on the page', () => p.mouse.click(195, 640)], ['the date again', () => p.click('#macroDateBtn')]]) {
      await p.click('#macroDateBtn');
      const was = await up(p);
      await go();
      await p.waitForTimeout(80);
      t.ok(how + ' puts it away, on the same day', was && !await up(p) && await at(p) === 'Today');
    }
    /* Safari gives a pressed button no cursor, so the one the menu had goes
       nowhere before the tap lands. */
    await p.click('#macroDateBtn');
    await p.evaluate(() => document.activeElement.blur());
    await p.waitForTimeout(80);
    t.ok('the cursor going nowhere leaves it up, for the tap that is coming', await up(p));
    await p.focus('#macroDateMenu button');
    await p.focus('#macroMore');
    await p.waitForTimeout(80);
    t.ok('the cursor going on to something else closes it', !await up(p));
    await p.click('#macroDateBtn');
    await p.click('#macroMore');
    t.ok('and the menu beside it takes its place', !await up(p) && await visible(p, '#macroMenu'));
    await p.keyboard.press('Escape');

    /* --------------------------------------------------------- a date picked */
    await p.click('#macroDateBtn');
    await pick(p, '2027-01-04');
    t.ok('a date picked goes there, and the menu is out of sight', await at(p) === 'Monday' && !await up(p) && await p.getAttribute('#macroDateBtn', 'aria-expanded') === 'false');
    t.ok('with its box still there, so an iPhone keeps its calendar up', await p.evaluate(() => document.activeElement.id) === 'dnPick');
    await p.evaluate(() => document.activeElement.blur());
    await p.waitForTimeout(80);
    t.ok('until it is left', await p.evaluate(() => document.getElementById('macroDateMenu').classList.contains('hide')));
    await p.click('#macroDateBtn');
    const r1 = await rows(p);
    t.ok('a day further off is marked on the calendar\'s row, by its date', r1[3] === '*Pick a date Mon, Jan 4' && !r1.slice(0, 3).some((x) => x[0] === '*'), r1.join(' | '));
    await pick(p, '2027-03-01');
    t.ok('and a date past the week ahead goes nowhere', await at(p) === 'Monday');
    await p.evaluate(() => document.activeElement.blur());

    /* A date typed in is a date at every key, so the menu waits for Enter. */
    await p.click('#macroDateBtn');
    await p.focus('#dnPick');
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(80);
    const typing = await up(p);
    await p.focus('#dnPick');
    await p.keyboard.press('Enter');
    t.ok('typing keeps the menu up, and Enter closes it', typing && !await up(p) && await p.evaluate(() => document.activeElement.id) === 'macroDateBtn');

    /* ----------------------------------------------------------- a first day */
    await seed(p, {});
    t.ok('with no goals the top counts what was eaten', /^0calories so far/.test((await tx(p, '#macroLeft')).replace(/\s*(?=calories)/, '')) && !/left|of 0/.test(await tx(p, '#macroLeft')), await tx(p, '#macroLeft'));
    t.ok('no sentence about goals and no week of empty capsules over the day', !/This is your day/.test(await tx(p, '#view-macros')) && !await visible(p, '#macroWeek'));
    t.ok('the line asks for a first food, and says goals can wait', /Log your first food\s*Tap \+ and type what you ate\. Goals can wait\./.test(await tx(p, '#macroSlots')), await tx(p, '#macroSlots'));
    const ways = await p.evaluate(() => [...document.querySelectorAll('#macroFold button, #macroSlots button')].filter((b) => b.getClientRects().length && /goals|plan/i.test(b.textContent)).map((b) => b.textContent).join());
    t.ok('"Set my goals" is the one way to them, at the top', ways === 'Set my goals', ways);

    await p.click('#plusBtn');
    await p.click('#mpList .dp-r .dp-b');
    await p.click('.dp-done');
    await p.waitForTimeout(250);
    const s0 = await tx(p, '#macroSlots'), c0 = await p.evaluate(() => Number(document.querySelector('#macroLeft .mleft-k b').textContent));
    t.ok('the + button, a food and Done, and it is logged and counted', /Lunch/.test(s0) && !/Log your first food/.test(s0) && c0 > 0 && (await p.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroDays'))['2027-01-08'].l[0].eaten)), s0 + ' ' + c0);

    await seed(p, { days: { '2027-01-08': LUNCH } });
    const s1 = await tx(p, '#macroSlots');
    t.ok('a first lunch is on the line, and nobody is told about a breakfast from before they came', /Lunch/.test(s1) && !/Breakfast|Nothing logged/.test(s1), s1);
    t.ok('and it is counted', /436\s*calories so far/.test(await tx(p, '#macroLeft')) && /Protein\s*52 g/.test(await tx(p, '#macroLeft')), await tx(p, '#macroLeft'));
    await seed(p, { h: 17, days: { '2027-01-08': Object.assign({ d: [it('f:egg', 3, 0)] }, LUNCH) } });
    t.ok('food planned is beside it, not in it', /436\s*calories so far · 210 planned/.test(await tx(p, '#macroLeft')), await tx(p, '#macroLeft'));
    await seed(p, { days: { '2027-01-07': LUNCH, '2027-01-08': LUNCH } });
    t.ok('from the second day a meal that went by is worth a word', /Breakfast\s*Nothing logged/.test(await tx(p, '#macroSlots')), await tx(p, '#macroSlots'));
    await seed(p, { goals: GOALS, days: { '2027-01-08': LUNCH } });
    t.ok('and with goals it is from the first', /Breakfast\s*Nothing logged/.test(await tx(p, '#macroSlots')) && /calories left/.test(await tx(p, '#macroLeft')), await tx(p, '#macroSlots'));

    await seed(p, {});
    await p.click('#macroDateBtn');
    await p.click('[data-goday="2027-01-09"]');
    await p.waitForTimeout(150);
    t.ok('tomorrow without goals does not offer to plan what it cannot', /calories planned/.test(await tx(p, '#macroLeft')) && /Nothing planned yet\s*Add what you already know\.$/.test(await tx(p, '#macroSlots')), await tx(p, '#macroSlots'));
    await p.click('[data-mgoals]');
    await p.waitForTimeout(250);
    t.ok('"Set my goals" opens the goals', await visible(p, '.mt-sheet'));

    /* ------------------------------------------------- narrow, and in the dark */
    for (const [w, more] of [[320, {}], [390, { colorScheme: 'dark' }]]) {
      const n = await open({ width: w, height: 700 }, more);
      await seed(n, { goals: GOALS, days: WEEK });
      await n.click('#macroDateBtn');
      const fit = await n.evaluate(() => { const m = document.getElementById('macroDateMenu').getBoundingClientRect(); return { l: m.left, r: m.right, w: innerWidth, over: document.documentElement.scrollWidth > innerWidth,
        cut: [...document.querySelectorAll('#macroDateMenu b, #macroDateMenu small, #macroDateBtn .tl-dt')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).length,
        small: [...document.querySelectorAll('#macroDateMenu b, #macroDateMenu small, #macroDateBtn small')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13).length }; });
      t.ok('at ' + w + (more.colorScheme ? ' in the dark' : '') + ' the menu is on the screen, whole and readable', fit.l >= 0 && fit.r <= fit.w && !fit.over && !fit.cut && !fit.small, JSON.stringify(fit));
      await seed(n, { h: 17, days: { '2027-01-08': Object.assign({ d: [it('f:egg', 3, 0)] }, LUNCH) } });
      const top = await n.evaluate(() => { const a = document.querySelector('[data-mgoals]').getBoundingClientRect(), b = document.querySelector('.mleft-so .mleft-k > b').getBoundingClientRect(), c = document.querySelector('.mleft-so .mleft-kt').getBoundingClientRect(), card = document.querySelector('.mleft-so').getBoundingClientRect();
        return { h: a.height, clear: b.right < a.left && c.top >= a.bottom - 6, inside: a.right <= card.right, over: document.documentElement.scrollWidth > innerWidth }; });
      t.ok('and so is the top without goals', top.h >= 44 && top.clear && top.inside && !top.over, JSON.stringify(top));
      await n.context().close();
    }
    t.ok('nothing threw', !errs.length, errs.join(' | '));
  },
});
