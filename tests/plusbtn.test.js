/* The + in the middle of the tabs, with the day as a line (Blake, 2026-12:
 * "One button? With a pres and slide to scan or voice text or type?", then
 * "Keep the one button"). A tap is the picker. Held, it shows Scan and Type
 * or say: slide onto one, or let go and tap it. Driven by a real touch where
 * the finger matters, since a mouse sends its clicks in another order.
 *
 * Part of the Nourish suite: tests/fixtures/nourish.js gives every page a plan. */
const { nourish } = require('./fixtures/nourish.js');

module.exports = nourish({
  name: 'The + button: tap to log, hold and slide to scan or type',
  async suite(t) {
    const errs = [];
    const open = async (extra, on) => {
      const pg = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' }, extra || {}));
      pg.setDefaultTimeout(6000);
      pg.on('pageerror', (e) => errs.push(e.message));
      await pg.clock.setFixedTime(new Date(2026, 11, 16, 7, 5));
      await pg.evaluate((on) => {
        localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
        if (on) localStorage.setItem('sh.eatLine', '1');
      }, on !== false);
      await pg.reload();
      await pg.waitForSelector('.tab[data-view="macros"]');
      return pg;
    };
    const fan = (pg) => pg.evaluate(() => { const f = document.getElementById('plusFan'); return !!f && !f.hidden; });
    const mode = (pg) => pg.evaluate(() => { const s = document.querySelector('.dp-sheet'); return s ? s.dataset.mode : ''; });
    /* a finger: down on the +, along by dx, up. `hold` is how long it rests before it moves. */
    const finger = async (pg) => {
      const cdp = await pg.context().newCDPSession(pg), b = await pg.locator('#plusBtn').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      const send = (type, px) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] });
      return { down: () => send('touchStart', x), to: (dx) => send('touchMove', x + dx), up: () => send('touchEnd') };
    };

    let pg = await open(null, false);
    await pg.click('.tab[data-view="macros"]');
    t.ok('with the meal cards there is no +, and the bar of three is where it was', await pg.evaluate(() => {
      const b = document.getElementById('plusBtn');
      return (!b || !b.offsetWidth) && !!document.getElementById('macroLogBar').offsetWidth && document.querySelectorAll('.bottom-tabs .tab').length === 4;
    }));
    await pg.click('#settingsBtn');
    await pg.click('[data-sync="eatline"][data-v="1"]');
    t.ok('choosing the timeline puts it there, and the bar goes', await pg.evaluate(() => document.getElementById('plusBtn').offsetWidth === 60 && !document.getElementById('macroLogBar').offsetWidth));
    await pg.click('[data-sync="eatline"][data-v=""]');
    t.ok('and the cards bring the bar back', await pg.evaluate(() => !document.getElementById('plusBtn').offsetWidth && !!document.getElementById('macroLogBar').offsetWidth));

    pg = await open();
    t.ok('it is on every tab, in the middle, clear of the others', await pg.evaluate(() => {
      const p = document.getElementById('plusBtn').getBoundingClientRect();
      return Math.abs(p.left + 30 - innerWidth / 2) < 1 && [...document.querySelectorAll('.bottom-tabs .tab')].every((b) => { const r = b.getBoundingClientRect(); return r.right <= p.left + 1 || r.left >= p.right - 1; });
    }));
    await pg.tap('#plusBtn');
    await pg.waitForSelector('.dp-sheet');
    t.ok('from another tab, a tap goes to Eat and opens the picker', await pg.evaluate(() => !document.getElementById('view-macros').classList.contains('hide')) && await mode(pg) === 'find' && !await fan(pg));
    await pg.click('.sheet-done');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));

    /* held: the two come up, and stay up when it is let go in the middle */
    let f = await finger(pg);
    await f.down();
    await pg.waitForFunction(() => !document.getElementById('plusFan').hidden);
    await f.up();
    t.ok('held, it shows its two shortcuts and leaves them up', await fan(pg) && !await mode(pg) && await pg.evaluate(() => /Scan/.test(document.getElementById('plusFan').textContent) && /Type or say/.test(document.getElementById('plusFan').textContent)));
    await f.down(); await f.up();
    t.ok('a quick second tap is the × that puts them away, and opens nothing', !await fan(pg) && !await mode(pg));
    await pg.tap('#plusBtn');
    await pg.waitForSelector('.dp-sheet');
    t.ok('and the tap after that is a tap', await mode(pg) === 'find');
    await pg.click('.sheet-done');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));

    /* slid: right is typing, with the box ready; left is the camera */
    f = await finger(pg);
    await f.down(); await f.to(20); await f.to(60);
    await pg.waitForFunction(() => document.querySelector('#plusFan .on')).catch(() => 0);
    t.ok('slid to the right, Type or say is lit before you let go', await pg.evaluate(() => document.querySelector('[data-fan="type"]').classList.contains('on') && !document.querySelector('[data-fan="scan"]').classList.contains('on')));
    await f.up();
    await pg.waitForSelector('.dp-sheet');
    t.ok('and letting go puts the caret in the box, with a word about the mic', await pg.evaluate(() => document.activeElement.id === 'mpFind' && /mic/.test(document.getElementById('mpList').textContent)));
    await pg.click('.sheet-done');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));
    f = await finger(pg);
    await f.down(); await f.to(-20); await f.to(-60); await f.up();
    await pg.waitForSelector('.dp-sheet');
    t.ok('slid to the left, it is the scanner, saying which meal it is for', await mode(pg) === 'scan' && await pg.evaluate(() => /Adding to Breakfast/.test(document.querySelector('.dp-for').textContent) && !!document.getElementById('scanRoot') && !!document.getElementById('nfFind')));
    await pg.click('[data-mpmode="home"]');
    t.ok('and the list is one tap back', await mode(pg) === 'find');
    await pg.click('.sheet-done');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));
    f = await finger(pg);
    await f.down(); await f.to(60); await f.to(4); await f.up();
    t.ok('slid out and back again chooses nothing', await fan(pg) && !await mode(pg));
    await pg.tap('[data-fan="scan"]');
    await pg.waitForSelector('.dp-sheet');
    t.ok('and a tap on one of them does the same as the slide', await mode(pg) === 'scan' && !await fan(pg));
    await pg.click('.sheet-done');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));

    /* a mouse and a keyboard */
    await pg.focus('#plusBtn');
    await pg.keyboard.press('Enter');
    await pg.waitForSelector('.dp-sheet');
    t.ok('Return on it opens the picker', await mode(pg) === 'find');
    await pg.keyboard.press('Escape');
    await pg.waitForFunction(() => !document.querySelector('.dp-sheet'));
    t.ok('and Escape comes back to it', await pg.evaluate(() => document.activeElement.id === 'plusBtn'), await pg.evaluate(() => document.activeElement.outerHTML.slice(0, 90)));

    /* what else lives at the foot of the screen: the + stands out of the bar, and must not stand on it */
    pg = await open();
    await pg.evaluate(() => {
      const d = window.RECIPES.filter((r) => r.book === 2 && r.secNum === 3).slice(0, 3);
      ['mon', 'tue', 'wed'].forEach((day, i) => window.Store.addToDay(d[i].id, day, 1));
      window.Hive.go('where');
      const own = document.querySelector('[data-srcpick="own"]');
      if (own) own.click();
      window.Hive.go('list');
    });
    await pg.waitForSelector('#view-list .wm-btn');
    const wm = await pg.evaluate(() => {
      window.scrollTo(0, 200);
      const b = document.querySelector('#view-list .wm-btn').getBoundingClientRect(), p = document.getElementById('plusBtn').getBoundingClientRect();
      return { bar: Math.round(b.bottom), plus: Math.round(p.top) };
    });
    t.ok('the Walmart button is pinned clear above it', wm.bar <= wm.plus - 5, JSON.stringify(wm));
    await pg.click('.tab[data-view="train"]');
    await pg.getByText('Just log a workout').click();
    await pg.waitForFunction(() => !document.querySelector('.bottom-tabs').offsetHeight);
    t.ok('a workout full screen has neither the tabs nor the +', await pg.evaluate(() => !document.getElementById('plusBtn').offsetHeight));
    await pg.click('[data-t="minim"]');
    await pg.waitForFunction(() => !document.getElementById('trRest').classList.contains('hide'));
    const tr = await pg.evaluate(() => ({ bar: Math.round(document.getElementById('trRest').getBoundingClientRect().bottom), plus: Math.round(document.getElementById('plusBtn').getBoundingClientRect().top) }));
    t.ok('made small, its bar has the space over the tabs to itself', tr.bar <= tr.plus, JSON.stringify(tr));

    t.ok('no page errors', !errs.length, errs.join(' | '));
  }
});
