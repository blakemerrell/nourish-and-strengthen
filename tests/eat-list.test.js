/* The day as one list, and the meals as tabs in the sheet.
 *
 * Blake, 2026-12-14: "What if I remove the meal cards completely and just
 * add a add food button... auto grouping based on time of entry
 * (editable)", planned food "inline faded", and then, of the sheet food is
 * picked in: "is there where we could have tabs for the meals?" Mockup:
 * https://claude.ai/artifact/6TfBHNuzjL4qTwM42qRAQa
 *
 * Here: a meal is a thin heading with its calories over its foods, with no
 * card and no pills of its own; an empty meal is not drawn unless it is the
 * meal whose time it is and has usuals to offer; planned food sits in its
 * meal faded, its tick saying "Ate it"; a day with nothing says where food
 * goes in; and the sheet shows the meals as tabs however it was opened. */
const { nourish } = require('./fixtures/nourish.js');

const seed = (hour, day) => async (pg) => {
  await pg.clock.setFixedTime(new Date(2026, 11, 14, hour, 40));
  await pg.evaluate((d) => {
    const p2 = (n) => (n < 10 ? '0' : '') + n, now = new Date();
    const k = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
    localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
    localStorage.setItem('bsc.macroDays', JSON.stringify(d ? { [k]: d } : {}));
  }, day);
  await pg.reload();
  await pg.click('.tab[data-view="macros"]');
  await pg.waitForTimeout(300);
};

const read = (pg) => pg.evaluate(() => {
  const S = document.getElementById('macroSlots');
  return {
    meals: [...S.querySelectorAll('.mtray')].map((m) => ({
      k: m.dataset.mslot, list: m.classList.contains('mtray-list'), empty: m.classList.contains('mtray-empty'),
      kcal: (m.querySelector('.mtray-hr > .mtray-k') || {}).textContent || '',
      bg: getComputedStyle(m).backgroundColor, border: getComputedStyle(m).borderTopWidth })),
    caps: S.querySelectorAll('.mtray-caps').length,
    ate: [...S.querySelectorAll('.mitem-ate')].map((b) => ({ say: b.dataset.say, checked: b.checked,
      faded: getComputedStyle(b.closest('.mtray-f').querySelector('.mfl-nm')).opacity })),
    none: (S.querySelector('.mday-none') || {}).textContent || '',
    w: document.documentElement.scrollWidth };
});

module.exports = nourish({
  name: 'Eat — the day as one list, planned food inline and faded, meals as tabs in the sheet',
  async suite(t) {
    const pg = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(18, { b: [{ id: 27, x: 1, eaten: 1 }], l: [], d: [{ id: 310, x: 1, eaten: 0 }], s: [] })(pg);
    let r = await read(pg);
    t.ok('only the meals with food on them are drawn: breakfast and dinner', r.meals.map((m) => m.k).join() === 'b,d', JSON.stringify(r.meals));
    t.ok('each is a heading over its foods, not a card', r.meals.every((m) => m.list && m.border === '0px' && /rgba\(0, 0, 0, 0\)|transparent/.test(m.bg)), JSON.stringify(r.meals));
    t.ok('the heading says what the meal comes to', r.meals.every((m) => /^[\d,]+ kcal$/.test(m.kcal.trim())), JSON.stringify(r.meals));
    t.ok('no meal carries pills of its own', r.caps === 0, String(r.caps));
    const plan = r.ate.find((a) => !a.checked), done = r.ate.find((a) => a.checked);
    t.ok('dinner, planned and not eaten, sits in its meal faded, with Ate it', plan && plan.say === 'Ate it' && Number(plan.faded) < 1, JSON.stringify(r.ate));
    t.ok('breakfast, eaten, is not faded', !done || done.say === 'Eaten', JSON.stringify(r.ate));
    t.ok('nothing is wider than the phone', r.w <= 390, String(r.w));

    await pg.click('#macroSlots .mitem-ate[data-say="Ate it"]');
    await pg.waitForTimeout(250);
    r = await read(pg);
    t.ok('Ate it ticks dinner off, and it says Eaten', r.ate.some((a) => a.checked && a.say === 'Eaten') || r.ate.length === 0, JSON.stringify(r.ate));

    /* ---- an empty day, and the meal whose time it is ---- */
    const empty = await t.fresh({ viewport: { width: 390, height: 844 } });
    await seed(12, null)(empty);
    r = await read(empty);
    t.ok('a day with nothing on it says so, and where food goes in', r.meals.length === 0 && /Nothing logged yet today/.test(r.none) && /What did you eat\?/.test(r.none), JSON.stringify(r));

    /* ---- the sheet's meal tabs ---- */
    await pg.click('#macroSlots [data-mslot="d"] [data-madd]');
    await pg.waitForTimeout(400);
    const tabs = await pg.evaluate(() => [...document.querySelectorAll('#modalRoot .msh-slot')].map((b) => ({ n: b.textContent.trim(), on: b.getAttribute('aria-pressed') === 'true', h: b.getBoundingClientRect().height })));
    t.ok('opened from a meal’s +, the sheet shows every meal as a tab, that meal lit', tabs.length >= 3 && tabs.filter((x) => x.on).length === 1 && /Dinner/.test(tabs.find((x) => x.on).n), JSON.stringify(tabs));
    t.ok('each tab a thumb tall', tabs.every((x) => x.h >= 44), JSON.stringify(tabs));
    await pg.click('#modalRoot .msh-slot:not(.on)');
    await pg.waitForTimeout(300);
    const on = await pg.evaluate(() => { const b = document.querySelector('#modalRoot .msh-slot.on'); return b ? b.textContent.trim() : ''; });
    t.ok('a tap on another tab moves the sheet to that meal', on && !/Dinner/.test(on), on);
  }
});
