/* The front of the Workout tab (redesign 9b, 2027-01).
 *
 * Blake's: "I'd like to see my box calendar and my progress… not collapsed
 * and it's probably the top thing. And then when I click on a box the
 * exercises for that show below", and "it sure feels really busy". So: this
 * week's boxes and today's session first, the whole block under them, and
 * everything else a tap in. What a tap on each box opens is tested with the
 * calendar in tests/train.test.js; here it is the page as a whole — what
 * stands on it, what it says on which day, and that it reads on a small
 * phone, in the dark and at six days a week. */
const { homeAct } = require('./fixtures/trainhome.js');

/* A block with its first `done` sessions lifted, ending yesterday or today. */
async function seed(p, o) {
  await p.evaluate((a) => {
    const _ = window.Train._, ms = _.build(Object.assign({ goal: 'grow', dpw: 4, kit: 'gym', lvl: 1, acc: 4, pri: [] }, a.b));
    ms.id = 'fr'; ms.n = 'Upper and lower'; if (a.sk) ms.sk = a.sk;
    const wo = {}; let k = 0;
    for (let w = 0; w < 9 && k < a.done; w++) for (let d = 0; d < ms.days.length && k < a.done; d++, k++) {
      const st = Date.now() - (a.done - 1 - k) * 864e5 - (a.ago || 0) * 864e5 - 36e5, pl = _.plan(ms, w, d);
      wo['f' + k] = { id: 'f' + k, st, en: st + 30 * 6e4, u: 'lb', ms: 'fr', w, d, n: pl.n,
        x: pl.x.map((x) => ({ e: x.e, s: Array.from({ length: x.sets }, (z, j) => ({ w: 50, r: 10, t: st + 6e4 * (j + 1) })) })), sr: {}, fb: {} };
    }
    const ti = (new Date().getDay() + 6) % 7, ld = a.off.map((x) => (x + ti) % 7).sort();
    localStorage.setItem('bsc.train', JSON.stringify({ pr: Object.assign({ u: 'lb', qz: 1, lvl: 1, ld }, a.pr), act: 'fr', ms: { fr: ms }, cx: {}, ax: {}, wo }));
    localStorage.removeItem('bsc.trainStamps');
    _.reload(); _.draw();
  }, Object.assign({ b: {}, done: 0, off: [0, 1, 3, 4], pr: {} }, o));
  await p.click('.tab[data-view="train"]');
  await p.waitForTimeout(150);
}
const txt = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent : ''; }, sel);
const wk = (p) => p.evaluate(() => [...document.querySelectorAll('.tr-wkd')].map((x) => x.className.replace('tr-wkd', '').trim() || '-').join());

module.exports = { name: 'Workout tab: the front', async run(t) {
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  let p = await t.fresh({ viewport: { width: 390, height: 844 } }), r;
  await p.clock.setFixedTime(noon);

  // ---- a lifting day ----
  await seed(p, { done: 6, ago: 1 });
  r = await p.evaluate(() => {
    const on = (e) => e && e.offsetHeight > 0, top = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : -1; };
    return { cards: [...document.querySelectorAll('#trBody > .tr-card, #trBody > section')].map((c) => c.className), week: top('.tr-wkds'), start: top('#trSesh [data-t="start"]'),
      block: top('.tr-blk'), tabs: document.querySelector('.bottom-tabs').getBoundingClientRect().top,
      far: ['skip', 'deloadnow', 'endblock', 'hbopen', 'empty', 'ready', 'browse'].filter((k) => [...document.querySelectorAll('#trBody [data-t="' + k + '"]')].some(on)) };
  });
  t.ok('three cards: this week, the block, and everything else', r.cards.length === 3 && /tr-wkc/.test(r.cards[0]) && /tr-blk/.test(r.cards[1]) && /tr-more/.test(r.cards[2]), JSON.stringify(r.cards));
  t.ok('the week’s boxes, then Start, then the block, and Start is on the screen without scrolling', r.week > 0 && r.week < r.start && r.start < r.block && r.start + 44 < r.tabs, JSON.stringify(r));
  t.ok('what you do once in a while is not standing on the page', r.far.length === 0, r.far.join());
  r = await txt(p, '#trSesh');
  t.ok('the session is named, the week, and what to do in it', /^Upper BWeek 2 of 5\. Finish working sets with about 2 reps to spare\./.test(r), r.slice(0, 160));
  t.ok('how long is said once', (r.match(/about (an hour|\d+ min|\d h)/g) || []).length === 1, r);

  // the last session of a week says so; the block counts its weeks from there
  await seed(p, { done: 7, ago: 1 });
  r = [await txt(p, '#trSesh .tr-sub'), await txt(p, '.tr-blk .tr-sub')];
  t.ok('the week’s last session says what it finishes', /This one finishes the week: every muscle gets its sets\.$/.test(r[0]), r[0]);
  t.ok('and the block how many weeks are left after it', /7 of 20 workouts done\. 2 more hard weeks after this one, then an easy one\.$/.test(r[1]), r[1]);

  // ---- the day a week is finished ----
  await seed(p, { done: 8, off: [1, 2, 4, 5] });
  r = { wk: await wk(p), say: await txt(p, '#trSesh'), blk: await txt(p, '.tr-blk .tr-sub') };
  t.ok('the evening the week is done, its four boxes stay there ticked', r.wk === 'done,done,done,done', JSON.stringify(r));
  t.ok('and the card says it is finished, and what is next', /^Done for today ✓Week 2 is finished\. Up next: Upper A tomorrow\./.test(r.say), r.say.slice(0, 140));
  t.ok('the block says what is left before the easy week', /8 of 20 workouts done\. 2 hard weeks to go, then an easy one\.$/.test(r.blk), r.blk);
  await seed(p, { done: 8, ago: 1, off: [1, 2, 4, 5] });
  r = { wk: await wk(p), say: await txt(p, '#trSesh') };
  t.ok('the next day the boxes are the new week’s, and it is a rest day', r.wk === 'next,-,-,-' && /^Rest dayNext: Upper A tomorrow\./.test(r.say), JSON.stringify(r));
  t.ok('a rest day still lets you start, without the big button', await p.evaluate(() => { const b = document.querySelector('#trSesh [data-t="start"]'); return b && b.textContent === 'Start it anyway' && !b.classList.contains('btn-primary'); }));

  // ---- the easy week ----
  await seed(p, { done: 17, ago: 1 });
  r = [await txt(p, '#trSesh .tr-sub'), await txt(p, '.tr-blk .tr-sub')];
  t.ok('the easy week says what it asks', /^Deload week\. Half the sets, lighter, well short of failure\./.test(r[0]), r[0]);
  t.ok('and that it ends the block', /17 of 20 workouts done\. This easy week ends it\.$/.test(r[1]), r[1]);

  // ---- what went behind the two menus still does what it did ----
  await seed(p, { done: 5, ago: 1 });
  await homeAct(p, 'skip');
  r = await p.evaluate(() => ({ sk: (window.Train._.state().T.ms.fr.sk || []).join(), pop: !!document.querySelector('#trPop .tr-pop-card'), undo: !!document.querySelector('.tr-undo') }));
  t.ok('Skip this workout skips it, shuts the menu and offers Undo', r.sk === '1:1' && !r.pop && r.undo, JSON.stringify(r));
  t.ok('and its box says so', (await wk(p)) === 'done,skip,next,-', await wk(p));
  await homeAct(p, 'hbopen');
  r = await p.evaluate(() => ({ sub: window.Train._.state().S.sub, pop: !!document.querySelector('#trPop .tr-pop-card') }));
  t.ok('Details and notes goes to the block’s page, and the menu does not follow', r.sub === 'history' && !r.pop, JSON.stringify(r));
  await p.click('[data-t="sub"][data-v="block"]');
  await homeAct(p, 'deloadnow');
  await p.waitForTimeout(200);
  r = await p.evaluate(() => ({ dlg: (document.querySelector('#dialogRoot .dlg') || {}).textContent || '', pop: !!document.querySelector('#trPop .tr-pop-card') }));
  t.ok('an easy week now asks first', /deload|easy/i.test(r.dlg) && !r.pop, JSON.stringify(r));
  await p.evaluate(() => { const b = [...document.querySelectorAll('#dialogRoot button')].find((x) => /cancel|not now|keep|no/i.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(150);
  await homeAct(p, 'endblock');
  await p.waitForTimeout(200);
  r = await p.evaluate(() => ({ dlg: (document.querySelector('#dialogRoot .dlg') || {}).textContent || '', act: window.Train._.state().T.act }));
  t.ok('and so does End this block, with the block still there', r.dlg.length > 10 && r.act === 'fr', JSON.stringify(r));
  await p.close();

  // ---- small, dark, and many days ----
  for (const [say, o, s] of [
    ['at 320 px', { viewport: { width: 320, height: 640 } }, { done: 6, ago: 1 }],
    ['at 320 px, six days a week', { viewport: { width: 320, height: 640 } }, { b: { dpw: 6 }, done: 8, ago: 1, off: [0, 1, 2, 3, 4, 5] }],
    ['in the dark', { viewport: { width: 390, height: 844 }, colorScheme: 'dark' }, { done: 6, ago: 1 }],
  ]) {
    p = await t.fresh(o);
    await p.clock.setFixedTime(noon);
    await seed(p, s);
    await p.click('#trSesh [data-t="seshex"]');
    await p.click('#trBody [data-t="moretog"]');
    await p.click('.tr-gc.done');
    r = await p.evaluate(() => {
      // painted and read back, since the computed colours come as oklab() and lab() as often as rgb()
      const cx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const lum = (c) => { cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const v = [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const card = lum(getComputedStyle(document.querySelector('.tr-blk')).backgroundColor);
      const out = { wide: document.documentElement.scrollWidth - innerWidth, low: [], tiny: [], cut: [], pale: [] };
      document.querySelectorAll('#trBody button').forEach((b) => { if (b.offsetHeight && b.offsetHeight < 43.5) out.low.push(b.textContent.slice(0, 24) + ' ' + b.offsetHeight); });
      document.querySelectorAll('#trBody .tr-wkd *, #trBody .tr-sub, #trBody .tr-gh, #trBody .tr-gc, #trBody .tr-fold, #trBody .tr-snames *, .tr-mrow *').forEach((e) => {
        if (e.offsetHeight && parseFloat(getComputedStyle(e).fontSize) < 12.99) out.tiny.push(e.className + ' ' + getComputedStyle(e).fontSize); });
      // no name cut short, in the week's boxes or over the block's columns
      document.querySelectorAll('.tr-wkd, .tr-gh, .tr-headrow .tr-seg button').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) out.cut.push(e.textContent); });
      document.querySelectorAll('#trSesh .tr-sub, .tr-blk .tr-sub, .tr-wkd b, .tr-snames li').forEach((e) => { const l = lum(getComputedStyle(e).color), k = (Math.max(l, card) + 0.05) / (Math.min(l, card) + 0.05); if (k < 4.5) out.pale.push(e.textContent.slice(0, 20) + ' ' + k.toFixed(1)); });
      return out;
    });
    t.ok(say + ': nothing runs off the side, and no day’s name is cut', r.wide <= 0 && !r.cut.length, JSON.stringify(r));
    t.ok(say + ': every button is tall enough for a thumb, and nothing is small or pale', !r.low.length && !r.tiny.length && !r.pale.length, JSON.stringify(r));
    await p.close();
  }
} };
