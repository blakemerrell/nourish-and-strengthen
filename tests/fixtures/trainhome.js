/* The Workout tab's front, reached the way a thumb reaches it since redesign
 * 9b (2027-01): this week and today's session on the first card, the block on
 * the second, everything else on the last. What you do once in a while went
 * behind each card's ⋯, and the other ways to train behind one line.
 *
 *   await homeAct(p, 'skip')     // the week's ⋯, then Skip this workout
 *   await homeAct(p, 'hbopen')   // the block's ⋯, then Details and notes
 *   await homeAct(p, 'ready')    // Train something else, then that row
 *   await logActivity(p, 'golfw') // Add a walk or other activity, then which */
const WEEK = ['planopen', 'skip', 'deloadnow'], BLOCK = ['hbopen', 'ldopen', 'endblock'];

async function homeAct(p, t) {
  if (WEEK.includes(t) || BLOCK.includes(t)) {
    await p.click(`#trBody [data-t="${WEEK.includes(t) ? 'wkpop' : 'blkpop'}"]`);
    await p.click(`#trPop [data-t="${t}"]`);
  } else {
    if (await p.$('#trBody [data-t="moretog"][aria-expanded="false"]')) await p.click('#trBody [data-t="moretog"]');
    await p.click(`#trBody .tr-more [data-t="${t}"]`);
  }
}

async function logActivity(p, kind) {
  await p.click('#trBody [data-t="axnew"]');
  await p.click(`#trainRoot [data-t="axk"][data-v="${kind}"]`);
}

module.exports = { homeAct, logActivity };
