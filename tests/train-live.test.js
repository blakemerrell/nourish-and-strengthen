/* A workout in progress, one lift open at a time.
 *
 * Blake, 2026-12: "I love all the statistics and the charts but it sure feels
 * really busy", and when asked how the gym screen should go: top to bottom,
 * one exercise open, so long as Swap stays one tap and a lift can still be
 * held and dragged from its row. And of the spare box: "it's really hard to
 * know in the first set sometimes, but the third or fourth set it's pretty
 * obvious", so it is asked once, after a lift's last set. Then, 2027-01-02:
 * the rest only on the set you are on, and no stick figures, "just the
 * animated ones always available." */

const BLOCK = require('./fixtures/block-seed.js');

// what the screen shows: each lift in order, o open or f folded, and what its row says
const screen = (p) => p.evaluate(() => {
  const L = window.Train._.state().LIVE, rows = [...document.querySelectorAll('#trBody .tr-ex')];
  return {
    map: rows.map((c) => (c.classList.contains('tr-ex-fold') ? 'f' : 'o')).join(''),
    es: L.x.map((x) => x.e),
    say: rows.map((c) => (c.querySelector('.tr-fold-s') || {}).textContent || ''),
    swap: rows.map((c) => !!c.querySelector('.tr-fold-sw')),
    done: L.x.map((x) => (x.done ? 1 : 0)).join(''),
  };
});

module.exports = {
  name: 'A workout in progress',
  async run(t) {
    const begin = async (opts, pr) => {
      const p = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 } }, opts || {}));
      await p.evaluate(BLOCK, { weeks: [[[0, 1], [1, 1], [2, 1], [3, 1]]] });
      await p.evaluate((pr) => {
        const T = JSON.parse(localStorage.getItem('bsc.train'));
        Object.assign(T.pr, { rq: 1 }, pr || {});
        localStorage.setItem('bsc.train', JSON.stringify(T)); window.Train._.reload();
      }, pr || {});
      await p.click('.tab[data-view="train"]');
      await p.click('#trBody [data-t="start"]');
      await p.waitForSelector('#trBody .tr-ex');
      return p;
    };
    // every set still to do on the open lift, ticked as its boxes ask
    const tickOpen = async (p, leave) => {
      for (let k = 0; k < 12; k++) {
        const left = await p.$$('#trBody .tr-ex:not(.tr-ex-fold) .tr-tick[aria-pressed="false"]');
        if (left.length <= (leave || 0)) return;
        await p.evaluate(() => {
          const b = document.querySelector('#trBody .tr-ex:not(.tr-ex-fold) .tr-tick[aria-pressed="false"]');
          const s = window.Train._.state().LIVE.x[+b.dataset.x].s[+b.dataset.s];
          if (!s.w && !s.tw && !s.pw) s.w = '50';
          if (!s.r && !s.tr && !s.pr) s.r = '10';
          b.click();
        });
      }
    };
    const live = (p, f) => p.evaluate(f);

    /* ---- it opens on the first lift, and the rest are a line each */
    let p = await begin();
    let s = await screen(p);
    const first = s.es.slice(), n = first.length;
    t.ok('a workout opens with the first lift open and the rest a line each', n >= 4 && s.map === 'o' + 'f'.repeat(n - 1), s.map);
    t.ok('a line says what the lift asks: its sets, and a weight or reps', s.say.slice(1).every((z) => /^\d+ sets? · .*\d/.test(z)), JSON.stringify(s.say));
    t.ok('and has Swap on it', s.swap.slice(1).every(Boolean), JSON.stringify(s.swap));
    let r = await live(p, () => {
      const c = document.querySelector('.tr-ex[data-xi="0"]');
      return { aim: (c.querySelector('.tr-aim') || {}).textContent || '', info: (c.querySelector('.tr-ex-info') || {}).textContent || '', note: !!c.querySelector('.tr-cue-bar'),
        sub: !!document.querySelector('.tr-live-h .tr-sub'), h: document.getElementById('trBody').scrollHeight };
    });
    t.ok('the open lift says its aim and the spare to leave, and why, in one place', /^Aim: .*stop with \d to spare/.test(r.aim), JSON.stringify(r));
    t.ok('and not the rep range, the rest or a bar for a note that isn’t there', !r.info && !r.note && !r.sub, JSON.stringify(r));
    t.ok('the whole workout is under two screens tall', r.h < 1688, r.h);

    /* ---- a row: Swap is one tap, and the lift swapped in stays a row */
    await p.click('.tr-ex-fold[data-xi="2"] .tr-fold-sw');
    await p.waitForSelector('#trainRoot .tr-pick');
    const to = await live(p, () => document.querySelector('#trainRoot .tr-pick[data-e]').dataset.e);
    await p.click(`#trainRoot .tr-pick[data-e="${to}"]`);
    s = await screen(p);
    t.ok('Swap on a row is one tap to the list, and the first lift is still the open one', s.es[2] === to && s.map === 'o' + 'f'.repeat(n - 1), JSON.stringify(s));

    /* ---- a row opens where it is tapped */
    await p.click('.tr-ex-fold[data-xi="1"] .tr-ex-n');
    s = await screen(p);
    r = await live(p, () => ({ f: !!document.activeElement.closest('.tr-ex[data-xi="1"]'), at: window.Train._.state().LIVE.x.map((x) => (x.at ? 1 : 0)).join('') }));
    t.ok('tap a row and it opens, and the other folds', s.map === 'fo' + 'f'.repeat(n - 2) && r.f, JSON.stringify({ s, r }));
    await p.reload();
    await p.waitForSelector('#trBody .tr-ex');
    t.ok('closed and opened again, the same lift is open', (await screen(p)).map === 'fo' + 'f'.repeat(n - 2));
    await p.click('.tr-ex-fold[data-xi="0"] .tr-ex-n');

    /* ---- the rest: one, on the set you are on */
    const pill = () => live(p, () => [...document.querySelectorAll('.tr-rdiv-b')].map((b) => b.id.replace('trrdiv-', '') + (b.classList.contains('is-ticking') ? ' ticking' : '')).join());
    t.ok('the rest is drawn once, under the set you are on', (await pill()) === '0-0', await pill());
    await p.click('.tr-tick[data-x="0"][data-s="0"]');
    await p.waitForTimeout(150);
    t.ok('ticked, it counts down right there', (await pill()) === '0-0 ticking', await pill());
    await p.click('#trRest [data-v="skip"]');
    await p.waitForTimeout(100);
    t.ok('and skipped, it moves to the next set', (await pill()) === '0-1', await pill());
    await p.click('.tr-tick[data-x="0"][data-s="1"]');
    await p.waitForTimeout(150);
    const mid = await pill();
    await live(p, () => { window.Train._.state().LIVE.rs.end = Date.now() - 200; });
    await p.waitForTimeout(1400);
    r = await live(p, () => { const s = window.Train._.state().LIVE.x[0].s; return s.filter((z) => z.t).length + ' of ' + s.length; });
    t.ok('and so it does when the rest runs out by itself', mid === '0-1 ticking' && (await pill()) === (r === '2 of 3' ? '' : '0-2'), JSON.stringify([mid, await pill(), r]));

    /* ---- the last set asks once, and the answer moves you on */
    t.ok('nothing is asked while sets are left', !(await p.$('.tr-lastq')));
    await tickOpen(p);
    await p.waitForTimeout(200);
    r = await live(p, () => {
      const q = document.querySelector('.tr-lastq'), bar = document.getElementById('trRest').getBoundingClientRect(), b = q && q.getBoundingClientRect();
      return { q: q ? q.textContent : '', n: document.querySelectorAll('.tr-lastq').length, seen: !!b && b.top >= 0 && b.bottom <= bar.top + 1,
        tall: q ? Math.min(...[...q.querySelectorAll('button')].map((z) => z.getBoundingClientRect().height)) : 0, fb: !!document.querySelector('.tr-fbc') };
    });
    t.ok('after the last set it asks how many more you could do, in view above the rest bar', r.n === 1 && /Last set: how many more could you do\?/.test(r.q) && r.seen && r.tall >= 44, JSON.stringify(r));
    t.ok('and nothing else is asked at the same time', !r.fb, JSON.stringify(r));
    s = await screen(p);
    t.ok('the lift stays open until you answer', s.map[0] === 'o', s.map);
    r = await live(p, () => (document.querySelector('.tr-ex-done-foot') || {}).textContent || '');
    t.ok('Done says what comes next', /Done/.test(r) && /Next: \S/.test(r), r);
    await p.click('[data-t="lastq"][data-v="2"]');
    s = await screen(p);
    r = await live(p, () => { const z = window.Train._.state().LIVE.x[0].s; return z.map((q) => (q.q === undefined || q.q === '' ? '-' : q.q)).join(''); });
    t.ok('the answer is kept on the last set alone, and the next lift opens', /^-+2$/.test(r) && s.map === 'fo' + 'f'.repeat(n - 2) && s.done[0] === '1', JSON.stringify({ r, s }));
    t.ok('the one just done says how it went', /^Done: ✓ \d+ sets · best /.test(s.say[0]) && !s.swap[0], s.say[0]);

    /* ---- part done and left: its row says so, and you come back to it */
    await tickOpen(p, 1);
    await p.click('.tr-ex-fold[data-xi="3"] .tr-ex-n');
    s = await screen(p);
    t.ok('left part way, a lift’s row says how far it got', /^\d+ of \d+ sets done$/.test(s.say[1]) && s.map[3] === 'o', JSON.stringify(s));
    await tickOpen(p);
    if (await p.$('[data-t="lastq"]')) await p.click('[data-t="lastq"][data-v="1"]');
    s = await screen(p);
    r = s.map.indexOf('o');
    t.ok('and the next one to open is one with sets left, never one that is done', r >= 0 && s.done[r] === '0' && s.done[3] === '1', JSON.stringify(s));

    /* ---- a set undone keeps the lift open */
    await p.click('.tr-ex-fold[data-xi="0"] .tr-ex-n');
    s = await screen(p);
    t.ok('a done lift opens again', s.map[0] === 'o', s.map);
    await p.click('.tr-tick[data-x="0"][data-s="0"]');
    s = await screen(p);
    t.ok('a set undone in it leaves it open, and not done', s.map[0] === 'o' && s.done[0] === '0', JSON.stringify(s));

    /* ---- everything done: Finish is where the last of it was */
    for (let k = 0; k < n + 4; k++) {
      const o = (await screen(p)).map.indexOf('o');
      if (o < 0) break;
      await tickOpen(p);
      if (await p.$('[data-t="lastq"]')) await p.click('[data-t="lastq"][data-v="1"]');
      else if (await p.$('.tr-ex-done-foot')) await p.click('.tr-ex-done-foot');
    }
    s = await screen(p);
    r = await live(p, () => (document.querySelector('.tr-alldone') || {}).textContent || '');
    t.ok('every lift done, all are rows, and Finish is there below them', s.map === 'f'.repeat(n) && /Finish workout/.test(r), JSON.stringify({ s, r }));
    await p.click('.tr-alldone [data-t="finish"]');
    await p.waitForSelector('#trainRoot [data-t="save"]');
    await p.click('#trainRoot [data-t="save"]');
    await p.waitForSelector('.tr-done');
    r = await live(p, () => { const w = Object.values(window.Train._.state().T.wo).sort((a, b) => b.st - a.st)[0]; return { x: w.x.length, at: JSON.stringify(w.x).indexOf('"at"') >= 0, q: w.x[0].s[w.x[0].s.length - 1].q }; });
    t.ok('saved with every lift, the spare you gave, and nothing of which one was open', r.x === n && !r.at && Number(r.q) >= 0, JSON.stringify(r));
    await p.close();

    /* ---- the question on the RPE scale, and when it is not asked */
    p = await begin({}, { eff: 'rpe' });
    await tickOpen(p);
    r = await live(p, () => [...document.querySelectorAll('.tr-lastq button')].map((b) => b.textContent + '=' + b.dataset.v).join());
    t.ok('on the RPE scale it asks for an RPE', r === '10=0,9=1,8=2,7=3,≤6=4', r);
    await p.close();
    p = await begin({}, { rq: 0 });
    await tickOpen(p);
    r = await live(p, () => ({ q: !!document.querySelector('.tr-lastq'), done: !!document.querySelector('.tr-ex-done-foot.is-ready, .is-ready') }));
    t.ok('with effort turned off nothing is asked, and Done is ready', !r.q && r.done, JSON.stringify(r));
    await p.close();
    p = await begin();
    await live(p, () => { const L = window.Train._.state().LIVE; L.x[0].s[0].q = '3'; L.x[0].s[L.x[0].s.length - 1].q = '1'; window.Train._.draw(); });
    await tickOpen(p);
    t.ok('the last set’s box filled in already, it is not asked again', !(await p.$('.tr-lastq')));
    await live(p, () => { const L = window.Train._.state().LIVE; L.dl = 1; L.x[0].s.forEach((z) => { z.q = ''; }); window.Train._.draw(); });
    t.ok('nor on an easy week', !(await p.$('.tr-lastq')));
    await p.close();

    /* ---- a pair opens together, and the drag */
    p = await begin();
    await live(p, () => { const L = window.Train._.state().LIVE; L.x[1].p = 1; L.x[2].p = 1; window.Train._.draw(); });
    await p.click('.tr-ex-fold[data-xi="2"] .tr-ex-n');
    s = await screen(p);
    t.ok('a pair opens together, whichever of the two you tap', s.map === 'foo' + 'f'.repeat(n - 3), s.map);
    await live(p, () => { const L = window.Train._.state().LIVE; delete L.x[1].p; delete L.x[2].p; window.Train._.draw(); });
    await p.close();

    // a real finger, so the browser's own scrolling has its say: a hold carries the row, a swipe scrolls past it
    p = await begin({ hasTouch: true, isMobile: true });
    const cdp = await p.context().newCDPSession(p);
    const finger = async (i, hold, dy) => {
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.evaluate((i) => document.querySelector(`.tr-ex-fold[data-xi="${i}"]`).scrollIntoView({ block: 'center' }), i);
      await p.waitForTimeout(150);
      const b = await (await p.$(`.tr-ex-fold[data-xi="${i}"] .tr-fold-n`)).boundingBox(), x = b.x + 20, y = b.y + b.height / 2, y0 = await p.evaluate(() => window.scrollY);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await p.waitForTimeout(hold);
      for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy * k / 10 }] }); await p.waitForTimeout(16); }
      const on = await live(p, () => document.getElementById('view-train').classList.contains('tr-reo'));
      const scrolled = Math.abs(await p.evaluate(() => window.scrollY) - y0);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(700);
      return { on, scrolled };
    };
    const was = (await screen(p)).es;
    r = await finger(3, 0, -120);
    s = await screen(p);
    t.ok('a swipe that starts on a row scrolls the page, and moves and opens nothing', !r.on && r.scrolled > 40 && s.es.join() === was.join() && s.map[0] === 'o', JSON.stringify({ r, s }));
    r = await finger(3, 520, 90);
    s = await screen(p);
    t.ok('hold a row anywhere, not only its handle, and it goes where you drag it', r.on && s.es.length === n && s.es.indexOf(was[3]) > 3 && s.map[0] === 'o', JSON.stringify({ r, was, now: s.es }));
    await p.close();

    /* ---- taking out the open one, and adding one */
    p = await begin();
    s = await screen(p);
    await p.click('.tr-ex[data-xi="0"] [data-t="expop"]');
    await p.click('#trPop [data-t="rmex"]');
    r = await screen(p);
    t.ok('the open lift taken out, the next one opens', r.es[0] === s.es[1] && r.map === 'o' + 'f'.repeat(n - 2), JSON.stringify(r));
    await p.close();

    /* ---- every lift open, for someone who would rather scroll */
    p = await begin({}, { fold: 0 });
    s = await screen(p);
    t.ok('Settings can have every lift open, as it was', s.map === 'o'.repeat(n), s.map);
    await p.click('#trTop [data-t="minim"]');
    await p.click('[data-t="settings"]');
    await p.click('[data-t="s-fold"][data-v="1"]');
    r = await live(p, () => ({ f: window.Train._.state().T.pr.fold, map: [...document.querySelectorAll('#trBody .tr-ex')].map((c) => (c.classList.contains('tr-ex-fold') ? 'f' : 'o')).join('') }));
    t.ok('and one at a time again, at once', r.f === 1 && r.map === 'o' + 'f'.repeat(n - 1), JSON.stringify(r));
    await p.close();

    /* ---- the picture: the animated one, big on a tap, still on Pause */
    p = await begin();
    await p.click('.tr-ex[data-xi="0"] button.tr-ex-thumb');
    await p.waitForSelector('#trainRoot img.tr-media');
    await p.waitForFunction(() => { const i = document.querySelector('#trainRoot img.tr-media'); return i && i.naturalWidth > 0; });
    t.ok('tap the small picture on a lift for the big one, moving', /art\/lifts\/.+\.gif$/.test(await live(p, () => document.querySelector('#trainRoot img.tr-media').getAttribute('src'))));
    await p.click('[data-t="expause"]');
    await p.waitForSelector('#trainRoot canvas.tr-media');
    r = await live(p, () => { const c = document.querySelector('canvas.tr-media'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 200 && d[i + 3]) ink++; return { ink, w: c.width, svg: !!document.querySelector('#trainRoot svg animate'), b: document.querySelector('[data-t="expause"]').textContent }; });
    t.ok('Pause holds the same picture still, where it used to draw a stick figure', r.ink > 500 && !r.svg && /Play/.test(r.b), JSON.stringify(r));
    await p.click('[data-t="expause"]');
    await p.waitForSelector('#trainRoot img.tr-media');
    t.ok('and Play sets it going again', !(await p.$('#trainRoot canvas.tr-media')));
    await p.click('.sheet-x');
    // the pictures of the whole block, put on the phone before they are needed
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await p.evaluate(() => window.Train._.draw());
    let kept = [];
    for (let k = 0; k < 60; k++) {
      kept = await p.evaluate(async () => {
        const T = window.Train._.state().T, ids = [...new Set(T.ms[T.act].days.flatMap((d) => d.s.map((x) => x.e)))];
        const hits = await Promise.all(ids.map((e) => caches.match(window.Train._.MEDIA[e].src)));
        return [ids.length, hits.filter(Boolean).length];
      });
      if (kept[0] === kept[1]) break;
      await p.waitForTimeout(600);
    }
    t.ok('every lift in the block has its picture on the phone, for a gym with no signal', kept[0] > n && kept[0] === kept[1], kept.join(' of '));
    await p.close();

    /* ---- small phones, the dark, and a thumb */
    for (const [w, dark] of [[320, false], [390, true]]) {
      p = await begin({ viewport: { width: w, height: 700 }, colorScheme: dark ? 'dark' : 'light' });
      await tickOpen(p);
      r = await live(p, () => {
        const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
        const bs = [...document.querySelectorAll('#trBody .tr-ex-fold button, #trBody .tr-lastq button, #trBody .tr-ex-a button, #trBody button.tr-ex-thumb')].filter(vis);
        const tx = [...document.querySelectorAll('#trBody .tr-ex *')].filter((e) => vis(e) && !e.closest('.tr-stk') && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()));
        return { wide: document.documentElement.scrollWidth, small: bs.filter((b) => { const q = b.getBoundingClientRect(); return q.height < 43.5 || q.width < 43.5; }).map((b) => b.className),
          tiny: tx.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.className + ':' + e.textContent.slice(0, 12)).slice(0, 5),
          cut: [...document.querySelectorAll('#trBody .tr-prev, #trBody .tr-fold-n, #trBody .tr-set-h span')].filter((e) => vis(e) && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent).slice(0, 5) };
      });
      t.ok(w + ' px wide' + (dark ? ', dark' : '') + ': nothing runs off or is cut short, no tap under 44 px, no type under 13 px', r.wide <= w && !r.small.length && !r.tiny.length && !r.cut.length, JSON.stringify(r));
      await p.close();
    }
  }
};
