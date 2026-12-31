/* The new picker's other ways in and out: the camera, a meal said in words, a
 * day repeated, a meal saved, and the phone's own Back. What each of these
 * does is held to by its own test on the old sheet (scan, heard, keepmeal,
 * macros-copyday…); here it is that they still lead somewhere right from the
 * new one: food lands on the meal, and you are shown it there.
 *
 * Part of the Nourish suite: tests/fixtures/nourish.js gives every page a plan. */
const { nourish } = require('./fixtures/nourish.js');

const TODAY = '2026-12-16';
const plate = (id, x, eaten) => ({ id, x, eaten });

/* A camera that is a canvas, as in tests/scan.test.js: a real stream, so a light left on shows. */
const CAM = `(function(){
  window.__cam = { asked: 0, streams: [] };
  navigator.mediaDevices.getUserMedia = function () {
    window.__cam.asked++;
    return new Promise(function (ok) { setTimeout(function () {
      var c = document.createElement('canvas'); c.width = 64; c.height = 48;
      var g = c.getContext('2d'), n = 0;
      setInterval(function () { g.fillStyle = (n++ % 2) ? '#fff' : '#000'; g.fillRect(0, 0, 64, 48); }, 50);
      var s = c.captureStream(10); window.__cam.streams.push(s); ok(s);
    }, 60); });
  };
  window.BarcodeDetector = function () {};
  window.BarcodeDetector.prototype.detect = function () { return Promise.resolve(window.__code ? [{ rawValue: window.__code }] : []); };
})();`;

module.exports = nourish({
  name: 'The new picker, its other ways in and out',
  async suite(t) {
    const errs = [];
    const open = async (today, h) => {
      const pg = await t.fresh({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      pg.setDefaultTimeout(6000);
      pg.on('pageerror', (e) => errs.push(e.message));
      await pg.context().addInitScript(CAM);
      await pg.context().route(/world\.openfoodfacts\.org/, (r) => r.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ status: 1, product: { product_name: 'Test bar', brands: 'Test', serving_size: '30 g', nutriments: { 'energy-kcal_100g': 400, proteins_100g: 30, fat_100g: 10, carbohydrates_100g: 45 } } }) }));
      await pg.clock.setFixedTime(new Date(2026, 11, 16, h || 18, 30));
      await pg.evaluate((o) => {
        const days = {};
        for (let i = 1; i <= 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { b: [{ id: 'f:egg', x: 2, eaten: 1 }], l: [], d: [{ id: 51, x: 1, eaten: 1 }, { id: 'f:rice_cooked', x: 1, eaten: 1 }], s: [] }; }
        days[o.k] = o.today;
        localStorage.setItem('bsc.macroDays', JSON.stringify(days));
        localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 }));
        localStorage.setItem('sh.eatLine', '1');
      }, { k: TODAY, today });
      await pg.reload();
      await pg.click('.tab[data-view="macros"]');
      await pg.waitForSelector('#macroSlots .tl');
      return pg;
    };
    const stored = (pg) => pg.evaluate((k) => JSON.parse(localStorage.getItem('bsc.macroDays'))[k] || {}, TODAY);
    const tx = (pg, q) => pg.evaluate((q) => { const e = document.querySelector('#modalRoot ' + q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, q);
    const live = (pg) => pg.evaluate(() => window.__cam.streams.filter((s) => s.getTracks().some((x) => x.readyState === 'live')).length);
    const gone = (pg) => pg.waitForFunction(() => !document.querySelector('.dp-sheet'));
    const bagUp = (pg) => pg.waitForFunction(() => { const b = document.querySelector('.dp-bag'); return b && !b.hidden; });
    const two = () => ({ b: [], l: [], d: [plate(51, 1, 1), plate('f:rice_cooked', 1, 1)], s: [] });

    /* ------------------------------------------------------------- the camera */
    let pg = await open({});
    await pg.click('#plusBtn');
    await pg.click('.dp-find [data-mpmode="scan"]');
    await pg.waitForFunction(() => window.__cam.streams.length === 1 && document.querySelector('#scanRoot video'));
    await pg.evaluate(() => window.Store.toggleFav(3));                 // anything that redraws the app
    await pg.waitForTimeout(200);
    t.ok('the scanner is drawn once: a redraw from elsewhere does not ask for the camera again', await pg.evaluate(() => window.__cam.asked) === 1 && await live(pg) === 1);
    await pg.evaluate(() => { window.__code = '028400090896'; });
    await pg.waitForSelector('#nfName');
    t.ok('a code read opens its label, and the camera is off', /Test bar/.test(await pg.inputValue('#nfName')) && await live(pg) === 0);
    await pg.click('[data-nf="save"]');
    await bagUp(pg);
    let d = await stored(pg);
    t.ok('saved, it is on the meal, and the sheet shows it there with its amounts', (d.d || []).length === 1 && /Test bar/.test(await tx(pg, '.dp-bag .dp-r.open')) && await tx(pg, '.dp-meals [aria-pressed="true"]') === 'Dinner', JSON.stringify(d));
    await pg.click('.dp-find [data-mpmode="scan"]');
    await pg.waitForFunction(() => window.__cam.asked === 2).catch(() => 0);
    await pg.evaluate(() => { window.__code = ''; });
    await pg.click('.sheet-done');
    await gone(pg);
    await pg.waitForTimeout(200);
    t.ok('Done from the scanner leaves no camera on', await live(pg) === 0);

    /* ------------------------------------------------------ said in words */
    pg = await open({});
    await pg.click('#plusBtn');
    await pg.fill('#mpFind', '2 eggs and a cup of oats');
    await pg.waitForSelector('#mpList [data-mhdo]');
    t.ok('a meal in words is taken apart into its foods', /egg/i.test(await tx(pg, '#mpList')) && /oat/i.test(await tx(pg, '#mpList')));
    await pg.click('#mpList [data-mhdo="all"]');
    await pg.waitForTimeout(400);
    d = await stored(pg);
    t.ok('added all at once, on the meal', (d.d || []).length === 2 && d.d.every((x) => x.eaten), JSON.stringify(d));

    /* ------------------------------------------------------- repeat a day */
    pg = await open({});
    await pg.click('[data-tlmeal="d"] [data-mopen="d"], [data-mopen="d"]').catch(async () => { await pg.click('#plusBtn'); });
    await pg.waitForSelector('.dp-sheet');
    await pg.click('[data-dp="bag"]');
    await pg.click('.dp-bag [data-dp="menu"]');
    await pg.click('.dp-mn [data-mfrom]');
    await pg.waitForSelector('[data-mcopy]');
    await pg.click('[data-mcopy]');
    await pg.waitForTimeout(400);
    d = await stored(pg);
    t.ok('Repeat a day copies that day\u2019s dinner onto this one', (d.d || []).map((x) => x.id).join() === '51,f:rice_cooked', JSON.stringify(d));
    t.ok('and comes back to the picker, the meal showing', !!await pg.$('.dp-sheet') && await pg.evaluate(() => !document.querySelector('.dp-bag').hidden), await tx(pg, ''));

    /* --------------------------------------------- a meal kept, both ways */
    pg = await open(two());
    await pg.click('#plusBtn');
    await pg.click('[data-dpslot="d"]').catch(() => 0);
    await pg.click('[data-dp="bag"]');
    await pg.click('.dp-bag [data-dp="menu"]');
    await pg.click('.dp-mn [data-mkeep]');
    await pg.waitForTimeout(250);
    t.ok('"Save as one food" asks for its name', /name/i.test(await pg.evaluate(() => document.getElementById('modalRoot').innerHTML)) && !await pg.$('.dp-sheet'));
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(300);
    t.ok('and leaving it is back in the picker, on the same meal', await tx(pg, '.dp-meals [aria-pressed="true"]') === 'Dinner', await tx(pg, ''));
    if (await pg.evaluate(() => document.querySelector('.dp-bag').hidden)) await pg.click('[data-dp="bag"]');
    if (!await pg.$('.dp-mn')) await pg.click('.dp-bag [data-dp="menu"]');
    await pg.click('.dp-mn [data-dp="recipe"]');
    await pg.waitForTimeout(300);
    t.ok('"Save as a recipe" opens the recipe editor with its foods as the ingredients', await pg.evaluate(() => { const v = [...document.querySelectorAll('#modalRoot textarea')].map((x) => x.value).join('\n'); return /rice/i.test(v) && /1 cup/.test(v); }), await pg.evaluate(() => [...document.querySelectorAll('#modalRoot textarea, #modalRoot input')].map((x) => x.id + '=' + x.value).join(' | ')));
    t.ok('and the meal is as it was', (await stored(pg)).d.length === 2);

    /* --------------------------------------------------- out again, by Back */
    pg = await open(two());
    await pg.click('#plusBtn');
    await pg.waitForSelector('.dp-sheet');
    await pg.goBack();
    await gone(pg);
    t.ok('the phone\u2019s Back shuts the picker and stays on Eat', await pg.evaluate(() => !!document.querySelector('#macroSlots .tl') && !document.getElementById('view-macros').classList.contains('hide')));
    await pg.click('[data-tlunf="d"]');
    await pg.click('[data-tlmeal="d"] [data-mamt$="|d:1"]');
    await pg.click('#macroSlots [data-fe="more|d:1"]');
    await pg.click('#macroSlots [data-fe="swap|d:1"]');
    await pg.click('.dp-sw [data-dp="swapx"]');
    await gone(pg);
    t.ok('a swap from the day, thought better of, goes back to the day', (await stored(pg)).d.length === 2);

    /* ------------------------------------------------ a redraw under a thumb */
    await pg.click('#plusBtn');
    await pg.click('[data-dpshelf="recipes"]');
    await pg.evaluate(() => { document.getElementById('mpList').scrollTop = 700; });
    const r0 = await pg.evaluate(() => document.getElementById('mpList').scrollTop);
    await pg.evaluate(() => window.Store.toggleFav(3));
    await pg.waitForTimeout(200);
    t.ok('the list stays where it was scrolled to when something else redraws', r0 > 300 && await pg.evaluate(() => document.getElementById('mpList').scrollTop) === r0);

    /* The keyboard covers the page and does not shrink it, so what can be seen
       is told to the app by visualViewport; here by a stand-in for it. */
    pg = await t.fresh({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    pg.on('pageerror', (e) => errs.push(e.message));
    await pg.context().addInitScript(() => {
      const v = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { value: v });
      window.__kb = (h) => { v.height = h; v.dispatchEvent(new Event('resize')); };
    });
    await pg.evaluate(() => { localStorage.setItem('bsc.macroTargets', JSON.stringify({ p: 180, f: 70, c: 230 })); localStorage.setItem('sh.eatLine', '1'); });
    await pg.reload();
    await pg.click('.tab[data-view="macros"]');
    await pg.click('#plusBtn');
    await pg.click('#mpFind');
    await pg.evaluate(() => window.__kb(500));
    const look = () => pg.evaluate(() => { const q = (s) => document.querySelector('.dp-sheet ' + s); return { h: document.querySelector('.dp-sheet').offsetHeight, foot: q('.dp-foot').offsetHeight, shelves: q('.dp-sh').offsetHeight, gauges: q('.dp-gs').offsetHeight, list: q('.dp-list').offsetHeight }; });
    let v = await look();
    t.ok('with the keyboard up for a search, the sheet is what is left over it, and the list has the shelves\u2019 and the foot\u2019s room', v.h === 500 && !v.foot && !v.shelves && v.gauges > 30 && v.list > 280, JSON.stringify(v));
    await pg.fill('#mpFind', 'oats');
    await pg.click('#mpList .dp-r .dp-b');
    t.ok('a result tapped with the keyboard still up is the one that goes on: nothing moves under the finger', /^Oats/.test(await tx(pg, '#mpList .dp-r.open')), await tx(pg, '#mpList .dp-r.on'));
    await pg.click('#mpList .dp-r.open [data-fegin]');
    v = await look();
    const inSight = await pg.evaluate(() => { const b = document.querySelector('[data-fegin]:focus').getBoundingClientRect(); return b.top > 0 && b.bottom < document.querySelector('.dp-foot').getBoundingClientRect().top; });
    t.ok('for a weight the foot is there, so Done is in reach, and the box is in sight', v.h === 500 && v.foot > 40 && inSight, JSON.stringify(v));
    await pg.evaluate(() => { document.activeElement.blur(); window.__kb(844); });
    v = await look();
    t.ok('and with the keyboard gone it is the whole screen again', v.h === 844 && v.foot > 40 && v.shelves > 40, JSON.stringify(v));

    t.ok('no page errors', !errs.length, errs.join(' | '));
  }
});
