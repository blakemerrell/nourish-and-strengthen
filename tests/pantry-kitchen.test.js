/* The Pantry as it is used: gone through once, added to by saying, typing,
 * shopping and scanning, and asked after when things have gone off.
 *
 * Blake, 2026-12: "In the cook tab I need style and intuitive way to select
 * my pantry items". The screen is src/pantry.js and the rules are in
 * src/shelf.js ("what is in the house").
 *
 * What is worth holding down is less the screen than what it does to the
 * shopping. Bought flour is still there next month; bought chicken is this
 * week's dinner. Get that the wrong way round and the Walmart cart quietly
 * goes without the chicken, and nobody finds out until Tuesday. */
module.exports = {
  name: 'Pantry: the kitchen, filled and asked after',
  async run(t) {
    const names = { '00012345678905': 'Old El Paso Thick N Chunky Salsa', '00041196010152': 'Campbells Cream of Chicken Soup', '00070000000001': 'Honey Nut Cheerios', '00070000000002': 'Smuckers Strawberry Jam', '00070000000003': 'Rotel Diced Tomatoes & Green Chilies', '00070000000004': 'StarKist Chunk Light Tuna in Water' };
    const open = async (o) => {
      const p = await t.fresh(Object.assign({ viewport: { width: 390, height: 844 } }, o || {}));
      await p.context().route(/world\.openfoodfacts\.org/, (r) => {
        const code = (r.request().url().match(/product\/(\d+)/) || [])[1];
        const n = names[code.padStart(14, '0')];
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(n ? { status: 1, product: { product_name: n, brands: '', serving_size: '30 g', nutriments: n.indexOf('Soup') > 0 ? {} : { 'energy-kcal_100g': 30, proteins_100g: 1, fat_100g: 0, carbohydrates_100g: 6 } } } : { status: 0 }) });
      });
      await p.evaluate(() => { const e = document.getElementById('shareHint'); if (e) e.remove(); window.Hive.go('pantry'); });
      await p.waitForTimeout(150);
      return p;
    };
    const q = (p, f, a) => p.evaluate(f, a);
    const tap = async (p, s) => { await p.click(s); await p.waitForTimeout(60); };
    const have = (p, k) => q(p, (k) => window.Shelf.have(k), k);
    const at = (p) => q(p, () => ({ aisle: (document.querySelector('.pn-say') || {}).textContent, h: (document.getElementById('pnT') || {}).textContent, n: Number((document.querySelector('.pn-ft .pn-n b') || {}).textContent) }));
    const nights = (p, ids, was) => q(p, ({ ids }) => ids.forEach((id, i) => window.Store.addToDay(id, ['mon', 'tue', 'wed'][i], 1)), { ids });
    const line = (p, k) => q(p, (k) => { window.Hive.go('list'); const i = document.querySelector('#listBody [data-check="' + k + '"]'); return i ? { g: i.closest('.list-group').querySelector('.list-group-title').textContent, on: i.checked } : null; }, k);

    /* ---- a typical kitchen, gone through once ---- */
    let p = await open();
    t.ok('before it is set, one card asks, and the aisles and the field are there without it',
      await q(p, () => !!document.querySelector('.pn-kit') && !document.querySelector('.pn-n') && document.querySelectorAll('.pn-ais').length === 9 && !!document.getElementById('kitFind')));
    t.ok('and nothing is claimed for you: the chicken is not in until you have said so', !(await have(p, 'chicken_breast')));
    await tap(p, '[data-kit="setup"]');
    const a1 = await at(p);
    t.ok('it opens on the first of nine aisles, the everyday things ticked and a number of recipes at the foot', /Aisle 1 of 9/.test(a1.aisle) && a1.h === 'Meat and fish' && a1.n > 40 &&
      await q(p, () => document.querySelector('.pn-sheet [data-kitpill="chicken_breast"]').getAttribute('aria-pressed') === 'true'), JSON.stringify(a1));
    await tap(p, '.pn-sheet [data-kitpill="ground_beef"]');
    const a2 = await at(p);
    t.ok('taking one off takes its recipes off the number, there and then', a2.n < a1.n, a1.n + ' -> ' + a2.n);
    t.ok('and nothing is written until the aisle is left', !(await have(p, 'chicken_breast')));
    await tap(p, '[data-kit="next"]');
    t.ok('Next writes that aisle, and only that one', (await at(p)).h === 'Dairy and eggs' && await have(p, 'chicken_breast') && !(await have(p, 'ground_beef')) && !(await have(p, 'milk')));
    await p.keyboard.press('Escape');
    await p.waitForTimeout(120);
    t.ok('left part way, the card carries on from there, and an aisle only looked at is not written down',
      await q(p, () => !document.querySelector('.pn-sheet') && /Carry on, aisle 2 of 9/.test(document.querySelector('.pn-kit').textContent)) && !(await have(p, 'milk')));
    await tap(p, '[data-kit="setup"]');
    await tap(p, '.pn-sheet [data-kitpill="egg"]');
    await tap(p, '.pn-sheet .sheet-done');
    await p.waitForTimeout(120);
    t.ok('Finish later closes it too, and keeps the aisle that was being gone through', await q(p, () => !document.querySelector('.pn-sheet')) && await have(p, 'milk') && !(await have(p, 'egg')));
    await tap(p, '[data-kit="setup"]');
    t.ok('carrying on starts at that aisle', (await at(p)).h === 'Dairy and eggs');
    await tap(p, '[data-kit="prev"]');
    t.ok('and Back remembers the beef came off', await q(p, () => document.querySelector('.pn-sheet [data-kitpill="ground_beef"]').getAttribute('aria-pressed')) === 'false');
    for (let i = 0; i < 8; i++) await tap(p, '[data-kit="next"]');
    const last = await at(p);
    t.ok('the last aisle says so on its button', last.h === 'Seasonings' && await q(p, () => document.querySelector('[data-kit="next"]').textContent) === 'That’s my kitchen');
    await tap(p, '[data-kit="next"]');
    const set = await q(p, () => ({ set: window.Store.opt('kitset', false), n: Number(document.querySelector('#kitTop .pn-n b').textContent), truth: window.RECIPES.filter((r) => window.Shelf.canCook(r)).length, card: !!document.querySelector('.pn-kit'),
      toast: document.getElementById('mToast').textContent, rice: window.Shelf.have('rice_cooked') }));
    t.ok('the kitchen is set: the number leads, it is the true one, and the card is gone', set.set && set.n === set.truth && set.n === last.n && !set.card && set.toast.indexOf('You can cook ' + set.n + ' recipes') > 0, JSON.stringify(set));
    t.ok('rice in the cupboard is cooked rice to a recipe', set.rice);
    t.ok('and it outlives a reload', await (async () => { await p.reload(); await p.waitForTimeout(300); await q(p, () => window.Hive.go('pantry')); await p.waitForTimeout(100); return q(p, () => Number(document.querySelector('#kitTop .pn-n b').textContent)); })() === set.n);

    /* ---- what the number is for ---- */
    await tap(p, '[data-kit="cook"]');
    const shown = await q(p, () => ({ v: !document.getElementById('view-browse').classList.contains('hide'), n: parseInt(document.getElementById('browseCount').textContent, 10), sel: document.getElementById('pantrySel').value }));
    t.ok('tapped, it is those recipes and no others', shown.v && shown.n === set.n && shown.sel === 'now', JSON.stringify(shown));
    await q(p, () => window.Hive.go('pantry'));
    await p.waitForTimeout(80);
    const one = await q(p, () => { const b = document.querySelector('[data-kitone]'); return { k: b.dataset.kitone, plus: parseInt(b.querySelector('em').textContent.slice(1), 10) }; });
    await tap(p, '[data-kitone="' + one.k + '"]');
    const put = await q(p, (k) => ({ low: window.Store.low(k), have: window.Shelf.have(k), says: document.querySelector('[data-kitone="' + k + '"]').textContent }), one.k);
    t.ok('"Add one thing" puts it on the shopping list, not in the kitchen', put.low && !put.have && /on your list/.test(put.says), JSON.stringify(put));
    await q(p, (k) => window.Shelf.setHave(k, true), one.k);
    await p.waitForTimeout(80);
    t.ok('and once it is in, the number goes up by what it promised', await q(p, () => Number(document.querySelector('#kitTop .pn-n b').textContent)) === set.n + one.plus, JSON.stringify(one));

    /* ---- an aisle ---- */
    await tap(p, '[data-kitais="1"]');
    const order = () => q(p, () => [...document.querySelectorAll('.pn-ai .pn-it')].map((b) => b.dataset.kitpill).join());
    const was = await order();
    await tap(p, '.pn-ai [data-kitpill="milk"]');
    t.ok('tapped off in its aisle, it is out, and no row moved', !(await have(p, 'milk')) && await order() === was && await q(p, () => document.querySelector('.pn-ai [data-kitpill="milk"]').getAttribute('aria-pressed')) === 'false');
    t.ok('and the focus stays on it', await q(p, () => (document.activeElement.dataset || {}).kitpill) === 'milk');
    await tap(p, '.pn-ai [data-kitpill="milk"]');

    /* ---- said, or typed ---- */
    await p.fill('#kitFind', 'Two cans of pinto beans, some red onions, half and half, zucchinis and truffle oil');
    await p.waitForTimeout(60);
    const heard = await q(p, () => ({ foods: [...document.querySelectorAll('#kitHeard [data-kitpill]')].map((b) => b.dataset.kitpill + ':' + b.getAttribute('aria-pressed')), odd: [...document.querySelectorAll('#kitHeard [data-kitnew]')].map((b) => b.dataset.kitnew), go: (document.querySelector('[data-kit="addall"]') || {}).textContent }));
    t.ok('a sentence is the foods in it, what is already in ticked, and a food no recipe knows offered as your own',
      heard.foods.indexOf('pinto_beans:false') >= 0 && heard.foods.indexOf('onion:true') >= 0 && heard.foods.some((x) => /^zucchini:/.test(x)) && heard.odd.indexOf('truffle oil') >= 0 && !heard.foods.some((x) => /^oil:/.test(x)), JSON.stringify(heard));
    await p.press('#kitFind', 'Enter');
    await p.waitForTimeout(80);
    const added = await q(p, () => ({ pinto: window.Shelf.have('pinto_beans'), toast: document.getElementById('mToast').textContent, field: document.getElementById('kitFind').value }));
    t.ok('Done on the keyboard puts them in', added.pinto && /added\. You can cook \d+ recipes/.test(added.toast) && added.field === '', JSON.stringify(added));
    await tap(p, '[data-kitundo]');
    t.ok('and Undo takes back just those', !(await have(p, 'pinto_beans')) && await have(p, 'onion'));
    await p.fill('#kitFind', 'chicken');
    t.ok('one word is the foods it could be, the likeliest first', await q(p, () => document.querySelector('#kitHeard .pn-it').dataset.kitpill) === 'chicken_breast');
    /* The front of a name is not the food: spaghetti was the sauce, frozen
       berries were cranberry sauce and frozen vegetables were a juice. */
    const SAID = { spaghetti: 'pasta', 'frozen berries': '', 'frozen vegetables': '', '2% milk': 'milk', 'green peppers': 'bell_pepper', 'a can of cream of mushroom': 'cream_soup_mush', steak: 'flank_steak', 'strawberry jam': 'jam', 'oat milk': '', 'brown rice': 'rice_dry', 'greek yogurt': 'greek_yogurt', 'hot dogs': 'beef_frank', 'pork and beans': 'pork_and_beans' };
    const took = {};
    for (const w of Object.keys(SAID)) { await p.fill('#kitFind', w + ', zzqx'); took[w] = await q(p, () => (document.querySelector('#kitHeard [data-kitpill]') || { dataset: { kitpill: '' } }).dataset.kitpill); }
    t.ok('what people say is taken for what they mean, and what it is not sure of is offered as your own', JSON.stringify(took) === JSON.stringify(SAID), JSON.stringify(took));
    await p.fill('#kitFind', '');
    await tap(p, '[data-kit="mic"]');
    t.ok('the microphone opens the keyboard and says where its own is', await q(p, () => document.activeElement.id === 'kitFind' && /mic on your keyboard/.test(document.getElementById('kitHeard').textContent)));
    await p.context().close();

    /* ---- shopping fills it ---- */
    p = await open();
    await p.clock.setFixedTime(new Date(2026, 11, 14, 9, 0, 0));
    await p.reload(); await p.waitForTimeout(250);
    const dish = await q(p, () => { const r = window.RECIPES.find((r) => { const k = r.ingp.map((i) => i.k); return r.book === 2 && k.indexOf('ground_beef') >= 0 && k.indexOf('salsa') >= 0 && !r.ingp.some((i) => i.k === 'salsa' && i.o); }); return { id: r.id, name: r.name }; });
    await nights(p, [dish.id]);
    const beef0 = await line(p, 'ground_beef');
    t.ok('with nothing said of the kitchen, the beef and the salsa are both to be got', beef0 && !beef0.on && !(await line(p, 'salsa')).on, dish.name + JSON.stringify(beef0));
    await q(p, () => ['ground_beef', 'salsa'].forEach((k) => document.querySelector('#listBody [data-check="' + k + '"]').click()));
    await p.waitForTimeout(80);
    t.ok('ticked off at the shop, both are in the kitchen', await have(p, 'ground_beef') && await have(p, 'salsa'));
    t.ok('and stay ticked on the list, under the heading they were under', (await line(p, 'ground_beef')).on && (await line(p, 'ground_beef')).g === beef0.g && (await line(p, 'salsa')).on, JSON.stringify(await line(p, 'salsa')));
    await q(p, () => document.querySelector('#listBody [data-check="salsa"]').click());
    await p.waitForTimeout(60);
    t.ok('a tick taken back takes it back out', !(await have(p, 'salsa')) && !(await line(p, 'salsa')).on);
    await q(p, () => document.querySelector('#listBody [data-check="salsa"]').click());
    await q(p, () => window.Store.setOpt('kitset', true));

    /* The week after, the same dinner again. */
    await p.clock.setFixedTime(new Date(2026, 11, 21, 9, 0, 0));
    await p.reload(); await p.waitForTimeout(250);
    await nights(p, [dish.id]);
    const beef = await line(p, 'ground_beef'), salsa = await line(p, 'salsa');
    t.ok('next week the beef is asked for again, and the jar of salsa is not', beef && !beef.on && !/^In your kitchen/.test(beef.g) && (!salsa || /^In your kitchen/.test(salsa.g)), JSON.stringify({ beef, salsa }));

    /* ---- still have these? ---- */
    await q(p, () => window.Hive.go('pantry'));
    await p.waitForTimeout(80);
    const ask = await q(p, () => [...document.querySelectorAll('[data-kitask]')].map((b) => b.dataset.kitask + ':' + b.getAttribute('aria-pressed')));
    t.ok('the Pantry asks after what last week’s shopping left: the beef, guessed gone, and not the salsa', ask.indexOf('ground_beef:false') >= 0 && !ask.some((x) => /^salsa/.test(x)), ask.join());
    await tap(p, '[data-kitask="ground_beef"]');
    await tap(p, '[data-kit="asked"]');
    t.ok('said to be there after all, it is, and the question is not asked twice', await have(p, 'ground_beef') && await q(p, () => !document.querySelector('.pn-ask')));
    const enough = await line(p, 'ground_beef');
    t.ok('so the list says it is in, and asks whether it is enough', enough.on && /Enough for the week\?$/.test(enough.g), JSON.stringify(enough));
    await q(p, () => window.Hive.go('plan'));
    await p.waitForTimeout(80);
    t.ok('and Week’s Walmart button says it has been left out', await q(p, () => { const b = document.querySelector('.plan-wm-bar'); return !b || /Left out, you have them: [^.]*[Gg]round beef/.test(b.textContent); }), await q(p, () => (document.querySelector('.plan-wm-bar') || {}).textContent));
    await line(p, 'ground_beef');
    await q(p, () => document.querySelector('#listBody [data-check="ground_beef"]').click());
    await p.waitForTimeout(60);
    const again = await line(p, 'ground_beef');
    t.ok('unticked there, it is to be bought', again && !again.on && again.g === beef.g && !(await have(p, 'ground_beef')), JSON.stringify(again));
    await p.clock.setFixedTime(new Date(2026, 11, 29, 9, 0, 0));
    await q(p, () => window.Shelf.setHave('milk', true));
    await p.reload(); await p.waitForTimeout(250);
    await q(p, () => window.Hive.go('pantry'));
    await p.clock.setFixedTime(new Date(2027, 0, 6, 9, 0, 0));
    await p.reload(); await p.waitForTimeout(250);
    await q(p, () => window.Hive.go('pantry'));
    await p.waitForTimeout(80);
    t.ok('milk said to be in is asked after a week later, guessed still there', await q(p, () => (document.querySelector('[data-kitask="milk"]') || { getAttribute() {} }).getAttribute('aria-pressed')) === 'true');
    await p.context().close();

    /* ---- scanned, one after another ---- */
    p = await open({ hasTouch: true });
    await p.context().addInitScript(() => {
      window.__cam = { on: 0, off: 0 }; window.__code = '';
      navigator.mediaDevices.getUserMedia = () => { window.__cam.on++; const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = n++ % 2 ? '#fff' : '#000'; g.fillRect(0, 0, 64, 48); }, 50); const s = c.captureStream(10), t = s.getTracks()[0], stop = t.stop.bind(t); t.stop = () => { window.__cam.off++; stop(); }; return Promise.resolve(s); };
      window.BarcodeDetector = function () {};
      window.BarcodeDetector.prototype.detect = () => Promise.resolve(window.__code ? [{ rawValue: window.__code }] : []);
    });
    await p.reload(); await p.waitForTimeout(250);
    await q(p, () => window.Hive.go('pantry'));
    await tap(p, '[data-kit="scan"]');
    const show = async (code, sel) => { await q(p, (c) => { window.__code = c; }, code); await p.waitForFunction((s) => document.querySelector(s), sel, { timeout: 6000 }).catch(() => {}); };
    await show('012345678905', '#pnGot [data-kitpill="salsa"]');
    await show('041196010152', '#pnGot [data-kitpill="cream_soup_chx"]');
    const got = await q(p, () => ({ rows: [...document.querySelectorAll('#pnGot [data-kitpill]')].map((b) => b.dataset.kitpill + ':' + b.getAttribute('aria-pressed') + ':' + b.querySelector('small').textContent), cam: window.__cam }));
    t.ok('two packets in a row, one lens, each matched to a food and ticked, with the packet’s own name under it — and no calories needed',
      got.rows.length === 2 && /^cream_soup_chx:true:Campbells/.test(got.rows[0]) && /^salsa:true:Old El Paso/.test(got.rows[1]) && got.cam.on === 1 && got.cam.off === 0, JSON.stringify(got));
    t.ok('and both are in the kitchen', await have(p, 'salsa') && await have(p, 'cream_soup_chx'));
    await q(p, () => { window.__code = ''; });
    await tap(p, '#pnGot [data-kitpill="salsa"]');
    t.ok('a wrong guess comes off with a tap, and the lens stays open', !(await have(p, 'salsa')) && await q(p, () => window.__cam.off === 0 && !!document.querySelector('#scanRoot video')));
    await p.fill('#pnCode', '070000000001');
    await p.press('#pnCode', 'Enter');
    await p.waitForTimeout(300);
    t.ok('a packet that is no food here says so, is not taken for honey, and can be kept anyway', await q(p, () => /Honey Nut Cheerios/.test(document.getElementById('pnGot').textContent) && !!document.querySelector('#pnGot [data-kitnew]')), await q(p, () => document.getElementById('pnGot').textContent));
    for (const n of ['2', '3', '4']) { await p.fill('#pnCode', '07000000000' + n); await p.press('#pnCode', 'Enter'); await p.waitForTimeout(150); }
    const pk = await q(p, () => ['jam', 'strawberries', 'tuna', 'tomato_canned'].map((k) => k + ':' + window.Shelf.have(k)).join());
    t.ok('strawberry jam is jam, tuna in water is tuna, and tomatoes with chilies are asked about, not ticked', pk === 'jam:true,strawberries:false,tuna:true,tomato_canned:false' &&
      await q(p, () => /Tap if that’s what it is/.test((document.querySelector('#pnGot [data-kitpill="tomato_canned"]') || {}).textContent)), pk);
    await tap(p, '.pn-sheet .sheet-done');
    await p.waitForTimeout(120);
    t.ok('Done lets go of the camera', await q(p, () => window.__cam.off >= 1 && !document.querySelector('.pn-sheet')));
    await p.context().close();

    /* ---- small, and dark ---- */
    p = await open({ viewport: { width: 320, height: 568 }, colorScheme: 'dark', hasTouch: true });
    const fits = (sel) => q(p, (sel) => ({ wide: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll(sel + ' button')].filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44)).map((b) => b.textContent.slice(0, 20)),
      tiny: [...document.querySelectorAll(sel + ' *')].filter((e) => e.offsetParent && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent.slice(0, 20)) }), sel);
    const ok = (f) => f.wide <= 0 && !f.small.length && !f.tiny.length;
    const f1 = await fits('#view-pantry');
    await tap(p, '[data-kit="setup"]');
    const f2 = await fits('.pn-sheet'), foot = await q(p, () => Math.round(document.querySelector('[data-kit="next"]').getBoundingClientRect().bottom));
    for (let i = 0; i < 9; i++) await tap(p, '[data-kit="next"]');
    const f3 = await fits('#view-pantry');
    t.ok('at 320 wide nothing runs off, nothing is under a thumb’s size and nothing is too small to read', ok(f1) && ok(f2) && ok(f3) && foot <= 568, JSON.stringify([f1, f2, f3, foot]));
    await p.context().close();
  },
};
