/* The goal card at the top of Progress (src/goal.js; Blake, 2026-12-31).
 *
 * "What I really need is progress towards my goal." Lose fat, keep muscle,
 * proved by the scale, the lifts, the waist and photos; and when he is off
 * pace: "Suggest one change, I decide."
 *
 * Here: how far along and when, one weight and one percent on every page;
 * the four proofs; the waist typed where it is shown; which single change is
 * offered, and which is held back because it would cost muscle; nothing
 * moving until the button is pressed, and Undo; the same answer on Eat's
 * morning card; the week's numbers folded; and Today asking for the tape. */
const SEED = require('./fixtures/progress-seed.js');
const AT = new Date(2026, 9, 26, 7, 30, 0);
const txt = (p, sel) => p.evaluate((s) => (document.querySelector(s) || {}).textContent || '', sel);
const row = (p, id) => p.evaluate((i) => {
  const r = document.querySelector('#trGoal [data-go="' + i + '"]');
  return r && { b: (r.querySelector('b') || {}).textContent || '', s: (r.querySelector('.tr-go-t small') || {}).textContent || '',
    st: ((r.querySelector('.tr-go-m') || {}).className || '').replace(/^.*is-/, ''), spk: !!r.querySelector('.tr-spk') };
}, id);

async function open(t, errs, change, arg, o) {
  const p = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 } }, o || {}));
  p.on('pageerror', (e) => errs.push(e.message));
  await p.clock.setFixedTime(AT);
  await p.reload();
  await p.evaluate(SEED);
  if (change) await p.evaluate(change, arg);
  await p.reload();
  await p.waitForTimeout(600);
  await p.click('.tab[data-view="train"]');
  await p.click('.tr-seg [data-v="progress"]');
  await p.waitForTimeout(250);
  return p;
}
const targets = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroTargets')));

module.exports = {
  name: 'Goal: how far along, the four proofs, and one change to decide on',
  async run(t) {
    const errs = [];

    /* ---- the card, for a cut with no date ---- */
    let p = await open(t, errs);
    t.ok('Progress opens on the goal card, above everything else', await p.evaluate(() =>
      document.querySelector('#trSnapshotCard .tr-card').id === 'trGoal'));
    const top = await p.evaluate(() => {
      const g = window.Hive.goalNow();
      return { h: document.querySelector('.tr-go-h').textContent, s: document.querySelector('.tr-go-s').textContent, ends: document.querySelector('.tr-go-ends').textContent,
        w: document.querySelector('.tr-go-bar i').style.width, now: g.now, from: g.from, arrive: g.arrive, pct: window.Train._.goal.pct(g), eye: document.querySelector('.tr-go-e span').textContent };
    });
    const down = Math.round((top.from - top.now) * 10) / 10, left = Math.round((top.now - 180) * 10) / 10;
    t.ok('it says what the goal is, how far down, and how far to go', top.eye === 'Losing fat, keeping muscle' && top.h === down + ' lb down, ' + left + ' to go', JSON.stringify(top));
    t.ok('when he gets there at this pace, with no date of his own to be late for', /^At this pace you get there around /.test(top.s) && !!top.arrive, JSON.stringify(top));
    t.ok('and a bar from the start to the goal, with the percent', top.w === top.pct + '%' && top.ends.includes(top.pct + '%') && /180\u00a0lb$/.test(top.ends) && top.pct > 5 && top.pct < 60, JSON.stringify(top));

    let sc = await row(p, 'scale'), li = await row(p, 'lifts'), wa = await row(p, 'waist'), ph = await row(p, 'photos');
    t.ok('the scale: the seven-day average and its pace over three weeks, beside the plan’s, drawn',
      sc.b.startsWith(String(top.now)) && /, down [\d.]+ a week$/.test(sc.b) && /^Your plan is down [\d.]+ a week$/.test(sc.s) && sc.spk, JSON.stringify(sc));
    t.ok('the lifts: on a cut, holding counts as winning, and the one slipping is named', /^\d+ of \d+ holding or up$/.test(li.b) && /^Slipping: .*Press/.test(li.s) && li.spk, JSON.stringify(li));
    t.ok('the waist and photos say they are not there yet, and what for', wa.b === 'Not measured yet' && wa.st === 'wait' && ph.b === 'None yet' && /stay on this phone/.test(ph.s), JSON.stringify([wa, ph]));
    t.ok('each mark is said in words too, not only coloured', await p.evaluate(() =>
      [...document.querySelectorAll('#trGoal .tr-go-row')].every((r) => /(Going well|Worth a look|Nothing to judge yet)/.test((r.querySelector('.vis-hidden') || {}).textContent || ''))));

    // one weight, one percent, one date, on every page that says them
    const dir = await txt(p, '.tr-pg-dirb[data-v="body"]');
    await p.click('[data-go="scale"] [data-t="pgtab"]');
    await p.waitForTimeout(250);
    const body = await p.evaluate(() => ({ kid: document.querySelector('[data-pg="on-pace"]').textContent, y: scrollY }));
    const day = new Date(top.arrive + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    t.ok('the Body line, and the Body page the scale opens, say the card’s percent and the card’s date',
      dir.includes(top.pct + '% to 180') && body.kid.includes(top.pct + '%') && body.kid.includes('around ' + day) && top.s.replace(/\u00a0/g, ' ').includes(day), JSON.stringify([dir, body, top]));
    await p.click('[data-t="pgtab"][data-v="overview"]');

    /* ---- the waist, typed where it is shown ---- */
    await p.evaluate(() => { const am = JSON.parse(localStorage.getItem('bsc.macroAm')); am['2026-10-26'].bm = { ch: 42 }; localStorage.setItem('bsc.macroAm', JSON.stringify(am)); });
    await p.reload();
    await p.waitForTimeout(600);
    await p.click('.tab[data-view="train"]');
    await p.click('.tr-seg [data-v="progress"]');
    await p.click('[data-t="gowa"]');
    t.ok('Measure opens one box in the card, ready to type', await p.evaluate(() => document.activeElement && document.activeElement.id === 'trGoWa'));
    await p.fill('#trGoWa', '3');
    await p.click('[data-t="gowasave"]');
    t.ok('a number no waist is stays in the box, with what to enter', /between 10 and 80/.test(await txt(p, '#trGoErr')) && await p.evaluate(() => document.getElementById('trGoWa').value === '3'));
    await p.fill('#trGoWa', '36.75');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    wa = await row(p, 'waist');
    const bm = await p.evaluate(() => JSON.parse(localStorage.getItem('bsc.macroAm'))['2026-10-26']);
    t.ok('the waist is saved to this morning, said to the quarter inch, and the rest of the morning’s tape and check-in kept',
      wa.b === '36.75\u2033' && /Measured today/.test(wa.s) && bm.bm.wa === 36.75 && bm.bm.ch === 42 && bm.sl === 7.25, JSON.stringify([wa, bm]));
    t.ok('and it is not asked for again until the week is up', await p.evaluate(() => !document.querySelector('[data-t="gowa"]')));

    /* ---- the week in numbers, folded ---- */
    t.ok('the week’s numbers are one line until asked for', await p.evaluate(() => !document.querySelector('.tr-week') &&
      /\d workouts?, \d+ hard sets/.test(document.querySelector('[data-t="pgweek"]').textContent) && document.querySelector('[data-t="pgweek"]').getAttribute('aria-expanded') === 'false'));
    await p.click('[data-t="pgweek"]');
    await p.waitForTimeout(200);
    const wkOpen = await p.evaluate(() => ({ line: document.querySelector('[data-t="pgweek"]').textContent, track: (document.querySelector('.tr-week') || {}).textContent || '' }));
    t.ok('and open to the whole card, whose On track is the line’s', /(\d) of (\d) on track/.test(wkOpen.line) &&
      wkOpen.track.includes('On track ' + wkOpen.line.match(/(\d) of (\d) on track/).slice(1).join('/')), JSON.stringify(wkOpen).slice(0, 300));
    await p.click('[data-t="pgweek"]');
    t.ok('and fold away again', await p.evaluate(() => !document.querySelector('.tr-week')));
    t.ok('the checks are on Recovery alone, and its line says how many want a look', await p.evaluate(() => {
      if (document.querySelector('.tr-check')) return false;
      const say = document.querySelector('.tr-pg-dirb[data-v="recovery"]').textContent;
      document.querySelector('.tr-pg-dirb[data-v="recovery"]').click();
      const n = document.querySelectorAll('.tr-check.tr-look').length;
      return document.querySelectorAll('.tr-check').length > 0 && (n ? say.includes(n + ' check' + (n === 1 ? '' : 's') + ' to look at') : !/to look at/.test(say));
    }));

    /* ---- which one change, in a coach's order. advise() is asked directly,
       with facts a page could hold: each differs from the last by the one
       thing that should change the answer. ---- */
    const ask = (over) => p.evaluate((ov) => {
      const k = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const f = { kind: 'cut', wa: [], waSince: [], waLast: null, waDue: true, waCh: null,
        c: {},
        p: { n: 8, up: 4, flat: 3, down: 1, fall: [], lifts: [{ e: 'bb-bench', ch: -0.03 }] },
        nw: { w: { now: 190, was: 191, n: 7, m: 7 }, plan: 0.006, days: 7, kcal: 2200, target: 2200, hit: 7, pDays: 7, maint: 2700, cutWeeks: 4 },
        g: { goalLb: 180, goalBy: k(40), from: 200, now: 190, n: 60, rate: -1, three: true, per: -1.1, arrive: k(42), lateDays: 2, target: 2200, targetSet: '', floor: 1500, off: null } };
      Object.keys(ov).forEach((a) => { f[a] = f[a] && typeof f[a] === 'object' && !Array.isArray(f[a]) && ov[a] ? Object.assign({}, f[a], ov[a]) : ov[a]; });
      const a = window.Train._.goal.advise(f);
      return a ? { k: a.k, to: a.to || 0, h: a.h, b: a.b } : null;
    }, over);
    const late = { off: { way: 'late', to: 1950, capped: false, hush: false }, lateDays: 20 };
    t.ok('on pace with everything in hand, nothing is suggested', (await ask({})) === null);
    let a = await ask({ g: late });
    t.ok('late: Eat’s own number, as less to eat, and what it does', a.k === 'late' && a.to === 1950 && /^Eat 2\d\d less a day$/.test(a.h) && /brings it back/.test(a.b), JSON.stringify(a));
    t.ok('turned down on Eat this morning, it is not asked again here', (await ask({ g: { off: Object.assign({}, late.off, { hush: true }) } })) === null);
    a = await ask({ g: late, p: { up: 1, flat: 2, down: 5 } });
    t.ok('late with the lifts going down: never less food', !a || !a.to, JSON.stringify(a));
    a = await ask({ g: late, nw: { hit: 4 } });
    t.ok('late and short on protein: the protein first', a.k === 'protein' && /4 of 7 days/.test(a.b), JSON.stringify(a));
    a = await ask({ g: late, nw: { kcal: 2600 } });
    t.ok('late and eating well over the target he has: that target first, not a lower one', a.k === 'stick' && /2,600 a day against 2,200/.test(a.b), JSON.stringify(a));
    a = await ask({ nw: { w: { now: 190, was: 193, n: 7, m: 7 } } });
    t.ok('losing faster than 1% a week: more to eat, in fifties', a.k === 'fast' && a.to > 2200 && (a.to - 2200) % 50 === 0 && /Past 1%/.test(a.b), JSON.stringify(a));
    a = await ask({ c: { guard: { addKcal: 150, targetKcal: 2350 } }, nw: { w: { now: 190, was: 193, n: 7, m: 7 } }, p: { fall: ['bb-bench'] } });
    t.ok('that fast and the lifts slipping: 150 more, before anything else', a.k === 'guard' && a.to === 2350 && /Bench.* slipping/.test(a.b), JSON.stringify(a));
    a = await ask({ c: { guard: { addKcal: 150, targetKcal: 2350 } }, nw: { kcal: 1800, w: { now: 190, was: 193, n: 7, m: 7 } }, p: { fall: ['bb-bench'] } });
    t.ok('but eating well under the target he has, it is that target to eat up to: a higher one changes nothing on the plate',
      a.k === 'guard' && !a.to && /up to your target/.test(a.h) && /1,800 a day against 2,200/.test(a.b), JSON.stringify(a));
    a = await ask({ g: late, nw: { kcal: 2005 } });
    t.ok('late, and eating under target already: the number, against what he eats and not what he was given',
      a.k === 'late' && /^Eat 1,9\d\d a day$/.test(a.h) && /[56]0 less than the 2,005 you averaged/.test(a.b), JSON.stringify(a));
    a = await ask({ g: late, nw: { kcal: 1700 } });
    t.ok('late with a log already under the lower number: the log first, not less food', a.k === 'log' && !a.to && /1,700 a day/.test(a.b), JSON.stringify(a));
    const still = { per: null, goalBy: '', lateDays: null, arrive: '', rate: -0.05 };
    a = await ask({ g: still });
    t.ok('no date, and the scale flat for three weeks while eating to target: a small step', a.k === 'late' && a.to === 2050 && /flat for three weeks/.test(a.b), JSON.stringify(a));
    a = await ask({ g: still, nw: { kcal: 1850 } });
    t.ok('flat with a log well under target: the log, not a target still above what he says he eats', a.k === 'log', JSON.stringify(a));
    t.ok('the same flat scale with the waist coming in and the lifts standing is fat coming off: nothing', (await ask({ g: still, waCh: -0.75 })) === null);
    a = await ask({ g: Object.assign({}, still, { target: 1550, floor: 1500 }), nw: { target: 1550, kcal: 1540 } });
    t.ok('and the step never goes under the floor', a === null || a.to >= 1500, JSON.stringify(a));
    a = await ask({ g: { off: { way: 'early', to: 2400, capped: false, hush: false }, lateDays: -20 } });
    t.ok('early: room to eat more and still get there', a.k === 'early' && /^You can eat \d+ more a day$/.test(a.h) && /keeps more muscle/.test(a.b), JSON.stringify(a));
    a = await ask({ nw: { cutWeeks: 12 } });
    t.ok('twelve weeks into a cut with a way to go: a break, at what he burns', a.k === 'break' && /week 12/.test(a.b) && /2,700 a day/.test(a.b), JSON.stringify(a));
    t.ok('but not when the target is already about what he burns', (await ask({ nw: { cutWeeks: 12, maint: 2250 } })) === null);
    await p.context().close();

    /* ---- a date he is late for: the two tabs say one number, and he decides ---- */
    const dated = () => {
      const pr = JSON.parse(localStorage.getItem('bsc.macroProfile'));
      pr.goalBy = '2026-12-10'; pr.goalLb = 190; pr.goalFrom = 204;
      localStorage.setItem('bsc.macroProfile', JSON.stringify(pr));
      const T = JSON.parse(localStorage.getItem('bsc.train'));
      Object.values(T.wo).forEach((w) => w.x.forEach((x) => { if (x.e === 'bb-ohp') x.s.forEach((s) => { s.w = 125; }); }));
      localStorage.setItem('bsc.train', JSON.stringify(T));
      const d = JSON.parse(localStorage.getItem('bsc.macroDays'));
      Object.values(d).forEach((x) => { x.l[0].x = 2.2; x.d[0].x = 2; x.b[1].x = 1.5; x.d[1].x = 1.2; });
      localStorage.setItem('bsc.macroDays', JSON.stringify(d));
    };
    p = await open(t, errs, dated);
    const was = await targets(p);
    let off = await p.evaluate(() => ({ g: window.Hive.goalNow(), one: (document.querySelector('.tr-go-one') || {}).textContent || '', s: document.querySelector('.tr-go-s').textContent }));
    t.ok('with a date, both days are said', /^At this pace you get there .+\. Your date is Dec\s10\.$/.test(off.s), off.s);
    t.ok('and the change is Eat’s number, with the button to use it and one to keep what he has',
      off.g.off && off.g.off.way === 'late' && /One change to try/.test(off.one) && await p.evaluate((n) => Number(document.querySelector('[data-t="goyes"]').dataset.kcal) === n, off.g.off.to) && /Keep 2,310/.test(off.one), JSON.stringify(off));
    t.ok('nothing has moved by looking', JSON.stringify(await targets(p)) === JSON.stringify(was));
    const offered = (await txt(p, '[data-t="goyes"]')).replace(/\D/g, '');
    await p.click('[data-t="goyes"]');
    await p.waitForTimeout(150);
    let now = await targets(p);
    const kc = (x) => x.p * 4 + x.f * 9 + x.c * 4;
    t.ok('pressed, the target is the number on the button to the calorie, and protein is left alone',
      kc(now) === Number(offered) && kc(now) < kc(was) && now.p === was.p, JSON.stringify([offered, now]));
    t.ok('the card says what changed, and to give it a week', /You’re now eating [\d,]+ a day, from 2,310/.test(await txt(p, '.tr-go-one')) && !(await p.$('[data-t="goyes"]')), await txt(p, '.tr-go-one'));
    t.ok('signing out takes the answer and its Undo along: they hold this person’s calories', await p.evaluate(() => {
      const keep = {};
      ['bsc.goalSay', 'bsc.train', 'bsc.trainStamps'].forEach((k) => { keep[k] = localStorage.getItem(k); });
      window.Train.forget();
      const gone = !!keep['bsc.goalSay'] && !localStorage.getItem('bsc.goalSay');
      Object.keys(keep).forEach((k) => { if (keep[k]) localStorage.setItem(k, keep[k]); });
      window.Train._.reload(); window.Train._.draw();
      return gone;
    }));
    await p.click('[data-t="goundo"]');
    await p.waitForTimeout(150);
    now = await targets(p);
    t.ok('Undo puts back exactly the target there was', JSON.stringify(now) === JSON.stringify(was), JSON.stringify(now));
    t.ok('and leaves it alone for the week, saying when it will look again', /Kept as it is. This looks again Nov\s2\./.test(await txt(p, '.tr-go-calm')), await txt(p, '.tr-go-calm'));
    await p.clock.setFixedTime(new Date(2026, 10, 2, 7, 30, 0));
    await p.evaluate(() => window.Train._.draw());
    t.ok('a week on, the quiet is over', !/Kept as it is/.test(await txt(p, '#trGoal')));
    await p.context().close();

    p = await open(t, errs, dated);
    const n0 = await p.evaluate(() => window.Hive.goalNow().off.to);
    await p.click('[data-t="gono"]');
    await p.waitForTimeout(150);
    t.ok('Keep is the morning card’s Keep too: asked once, answered once', await p.evaluate((n) => { const g = window.Hive.goalNow(); return g.off && g.off.to === n && g.off.hush === true; }, n0) &&
      JSON.stringify(await targets(p)) === JSON.stringify(was));
    await p.context().close();

    /* ---- nothing set up, and a goal to gain in kilograms ---- */
    p = await open(t, errs, () => ['bsc.macroProfile', 'bsc.macroTargets', 'bsc.macroWeights', 'bsc.macroDays', 'bsc.macroAm', 'bsc.train'].forEach((k) => localStorage.removeItem(k)));
    t.ok('with nothing set, it asks for a goal and judges nothing', /What are you working toward\?/.test(await txt(p, '.tr-go-h')) && !(await p.$('.tr-go-one')) &&
      await p.evaluate(() => document.querySelectorAll('#trGoal .tr-go-m.is-wait').length === 4));
    await p.click('[data-t="gogo"][data-v="plan"]');
    await p.waitForTimeout(300);
    t.ok('and the button opens the plan, where goals are set', await p.evaluate(() => !!document.querySelector('.sheet [id^="mp"], .sheet [data-mpgoal], #macroProfile, .sheet')));
    await p.context().close();

    p = await open(t, errs, () => {
      const pr = JSON.parse(localStorage.getItem('bsc.macroProfile'));
      pr.goal = 'gain'; pr.goalLb = 215; pr.goalSet = '2026-09-14';
      localStorage.setItem('bsc.macroProfile', JSON.stringify(pr));
      const ws = JSON.parse(localStorage.getItem('bsc.macroWeights'));
      Object.keys(ws).sort().forEach((k, i) => { ws[k] = Math.round((200 + i * 0.07) * 10) / 10; });
      localStorage.setItem('bsc.macroWeights', JSON.stringify(ws));
      const T = JSON.parse(localStorage.getItem('bsc.train'));
      T.pr.u = 'kg';
      localStorage.setItem('bsc.train', JSON.stringify(T));
    });
    const gn = await p.evaluate(() => document.querySelector('#trGoal').textContent);
    li = await row(p, 'lifts'); sc = await row(p, 'scale');
    t.ok('a goal to gain counts up, in the unit his lifting is in, and only lifts going up count',
      /Building muscle slowly/.test(gn) && /[\d.]+ kg up, [\d.]+ to go/.test(gn) && / going up$/.test(li.b) && /\u00a0kg, up/.test(sc.b), JSON.stringify([li, sc]));
    t.ok('and calories still set for the old goal are said to be, not called his plan', /^Your calories are set to lose weight$/.test(sc.s) && sc.st === 'look', JSON.stringify(sc));
    await p.context().close();

    /* ---- photos: the row puts itself right when the phone’s store answers ---- */
    p = await open(t, errs, () => new Promise((ok) => {
      const rq = indexedDB.open('hh-photos', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('p');
      rq.onsuccess = () => { rq.result.close(); ok(); };
      rq.onerror = () => ok();
    }));
    const st = await p.evaluate(() => window.HHPhotos.state());
    t.ok('photos’ store says which months there are and whether this month’s two are in', Array.isArray(st.months) && st.front === false && st.side === false, JSON.stringify(st));
    await p.evaluate(() => {
      window.HHPhotos.state = () => Promise.resolve({ months: ['2026-09', '2026-10'], front: true, side: true });
      document.dispatchEvent(new Event('hhphotos'));
    });
    await p.waitForTimeout(100);
    ph = await row(p, 'photos');
    t.ok('and the row follows a photo being taken, without the page being drawn again', ph.b === 'Front and side, October' && ph.st === 'good' && /2 months to compare, on this phone only/.test(ph.s), JSON.stringify(ph));
    await p.context().close();

    /* ---- Today asks for the tape, once he has a goal and has weighed in ---- */
    p = await open(t, errs);
    await p.click('.tab[data-view="today"]');
    await p.waitForTimeout(250);
    t.ok('losing weight, weighed in this morning, never measured: Today asks for the waist', /Measure your waist/.test(await txt(p, '.td-bm-ask')), await txt(p, '.td-bm-bar'));
    await p.click('[data-td="bmhide"]');
    t.ok('and × is the switch in Share & settings, off', await p.evaluate(() => !document.querySelector('.td-bm-bar') && localStorage.getItem('sh.tdBm') === '0'));
    await p.evaluate(() => {
      localStorage.removeItem('sh.tdBm');
      const ws = JSON.parse(localStorage.getItem('bsc.macroWeights'));
      delete ws['2026-10-26'];
      localStorage.setItem('bsc.macroWeights', JSON.stringify(ws));
    });
    await p.reload();
    await p.waitForTimeout(600);
    await p.click('.tab[data-view="today"]');
    await p.waitForTimeout(250);
    t.ok('a morning with no weigh-in is not a morning to ask', !(await p.$('.td-bm-bar')));
    await p.context().close();

    /* ---- the smallest phone, both themes ---- */
    for (const dark of [false, true]) {
      p = await open(t, errs, dated, null, { viewport: { width: 320, height: 640 }, colorScheme: dark ? 'dark' : 'light' });
      await p.click('[data-t="gowa"]');
      const au = await p.evaluate(() => {
        const c = document.getElementById('trGoal'), box = c.getBoundingClientRect();
        const taps = [...c.querySelectorAll('button, input')].map((b) => b.getBoundingClientRect());
        const words = [...c.querySelectorAll('*')].filter((e) => !e.classList.contains('vis-hidden') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
        return { over: document.documentElement.scrollWidth - 320, h: Math.min(...taps.map((r) => r.height)), w: Math.min(...taps.map((r) => r.width)),
          font: Math.min(...words.map((e) => parseFloat(getComputedStyle(e).fontSize))), out: taps.filter((r) => r.left < box.left - 1 || r.right > box.right + 1).length };
      });
      t.ok('320 px, ' + (dark ? 'dark' : 'light') + ': nothing wider than the phone, every tap 44 px, every word 13 px',
        au.over <= 0 && au.h >= 43.5 && au.w >= 43.5 && au.font >= 12.95 && au.out === 0, JSON.stringify(au));
      await p.context().close();
    }
    t.ok('no page errors', errs.length === 0, errs.join(' | '));
  }
};
