/* Each set aimed from its own last time, at this week's reps to spare.
 *
 * Blake, 2026-12-13, pull-ups supersetted with seated rows: last time
 * BW x 13, 7, 6, and every set of this time said 14. "The suggested workout
 * reps doesn't seem to match its set", then "the target depends on that
 * week's target RIR". The 14 was one more than the best set, asked of all
 * three.
 *
 * Here: the best set keeps the lift's target; the others are what they did
 * last time, one more rep for each rep less to spare this week asks, one fewer
 * for each more; and once a set is done, the next moves by how far it landed
 * from its own aim. */
module.exports = {
  name: 'Set aims: each set from its own last time, at this week’s reps to spare',
  async run(t) {
    const p = await t.fresh({ viewport: { width: 390, height: 844 } });
    const r = await p.evaluate(() => {
      const _ = window.Train._, now = Date.now();
      const seed = (sets, pq) => {
        const wo = { o1: { id: 'o1', st: now - 3 * 864e5, en: now - 3 * 864e5 + 3600e3, u: 'lb', ms: '', w: -1, d: -1, n: 'Upper',
          x: [{ e: 'pullup', pq, s: sets }], sr: {}, fb: {} } };
        localStorage.setItem('bsc.train', JSON.stringify({ pr: { u: 'lb', qz: 1, lvl: 1 }, ms: {}, cx: {}, ax: {}, wo }));
        _.reload();
      };
      const make = (rir) => {
        const tg = _.target(_.lib('pullup'), null, 0, 0, false, rir);
        return _.liveEx('pullup', 3, Object.assign({}, tg, { rir }));
      };
      const reps = (x) => x.s.map((s) => s.tr);
      const out = {};
      // last time asked two to spare and logged none; this week asks one
      seed([{ w: 0, r: 13, t: 1 }, { w: 0, r: 7, t: 1 }, { w: 0, r: 6, t: 1 }], 2);
      out.down = reps(make(1));
      // the same sets, with the spare logged on each: set 2 went to failure
      seed([{ w: 0, r: 13, q: 1, t: 1 }, { w: 0, r: 7, q: 0, t: 1 }, { w: 0, r: 6, q: 1, t: 1 }], 1);
      out.logged = reps(make(1));
      // a week asking for more to spare than last time had
      seed([{ w: 0, r: 13, t: 1 }, { w: 0, r: 7, t: 1 }, { w: 0, r: 6, t: 1 }], 1);
      out.up = reps(make(3));
      // straight sets that held: nothing to change
      seed([{ w: 0, r: 10, t: 1 }, { w: 0, r: 10, t: 1 }, { w: 0, r: 10, t: 1 }], 2);
      out.even = reps(make(1));
      // no week's spare to read (a workout of your own): as before, the lift's target on every set
      seed([{ w: 0, r: 13, t: 1 }, { w: 0, r: 7, t: 1 }, { w: 0, r: 6, t: 1 }], 2);
      out.noRir = _.liveEx('pullup', 3, _.target(_.lib('pullup'), null, 0, 0, false)).s.map((s) => s.tr);

      // in the workout: the boxes say each set's own aim, and a set done moves the next
      seed([{ w: 0, r: 13, t: 1 }, { w: 0, r: 7, t: 1 }, { w: 0, r: 6, t: 1 }], 2);
      const L = { id: 'l1', st: now, n: 'Upper', u: 'lb', ms: '', w: -1, d: -1, dl: 0, rir: 1, x: [make(1)] };
      localStorage.setItem('sh.trainLive', JSON.stringify(L));
      _.reload();
      const S = () => _.state().LIVE;
      out.live = !!S();
      if (out.live) {
        out.ghost0 = [0, 1, 2].map((j) => _.ghost(0, j).r);
        const x = S().x[0];
        x.s[0].r = '14'; x.s[0].t = now;
        out.hit = _.ghost(0, 1).r;
        x.s[0].r = '12';
        out.short = _.ghost(0, 1).r;
        x.s[0].r = '15';
        out.beat = _.ghost(0, 1).r;
      }
      return out;
    });
    t.ok('13, 7, 6 at two to spare, this week one: 14, 8, 7', JSON.stringify(r.down) === '[14,8,7]', JSON.stringify(r.down));
    t.ok('a set logged with none to spare, in a week asking one, asks one fewer: 14, 6, 6', JSON.stringify(r.logged) === '[14,6,6]', JSON.stringify(r.logged));
    t.ok('a week asking two more to spare takes two off the back-off sets', r.up[1] === 5 && r.up[2] === 4, JSON.stringify(r.up));
    t.ok('straight sets that held keep the lift’s one target', r.even.every((v) => v === r.even[0]), JSON.stringify(r.even));
    t.ok('with no week’s spare to read, every set keeps the lift’s target, as before', r.noRir.every((v) => v === 14), JSON.stringify(r.noRir));
    if (r.live) {
      t.ok('in the workout the empty boxes say 14, 8, 7', JSON.stringify(r.ghost0) === '[14,8,7]', JSON.stringify(r.ghost0));
      t.ok('set one done at its 14: set two still asks its 8, not 14', r.hit === 8, String(r.hit));
      t.ok('two short on set one: set two asks two fewer', r.short === 6, String(r.short));
      t.ok('one over on set one: set two asks one more', r.beat === 9, String(r.beat));
    } else {
      t.ok('a live workout could be set up for the test', false, 'no LIVE after reload');
    }
  }
};
