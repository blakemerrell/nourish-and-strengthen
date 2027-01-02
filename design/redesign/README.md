# The redesign: easier to use, just as powerful

Blake asked (2026-11-07): "If you were an Apple engineer and designer, how
would you design this?" — for the whole app. This folder is the plan that
came out of it, the mockups, and the status of each step. It is the shared
brief for every agent working on it (Claude Code, Antigravity, anyone else):
read it before starting a step, and update the **Status** table when you
start or finish one.

The rule over all of it: **cut clutter, not capability.** Every power
feature the app has today stays. What changes is that the one thing a
screen is for is obvious, and everything else is one tap away instead of
on screen all the time.

## Look at the mockups first

`screens/` holds pictures of the tap-through mockups (phone size, 390×844):

| Screen | What it shows |
|---|---|
| `app-1-today.png` | Today: next workout with Start, rings for calories and protein left, tonight's dinner, the shopping list |
| `app-2-cook-recipes.png` | Cook: search, one row of filter chips (not four dropdowns), recipes with their score and a + to plan |
| `app-3-cook-list.png` | Cook › List: the shopping list by aisle, tap to tick |
| `app-4-train.png` | Train: this week's four sessions, one plain sentence about effort, one Start button, Progress / History as rows |
| `app-5-workout.png` | The workout: one lift's card, the aim at the top ("125 lb × 10 · stop with 3 to spare"), big number cells, a big tick, rest timer as a bar at the bottom, the other lifts in an Up next list |
| `eat-1-day.png` | Eat: what's left at the top, meals in order, the meal happening now marked NOW with "You usually have" chips, planned dinner with "Ate it", a log bar always at the bottom |
| `eat-2-usual-tapped.png` | After one tap on a chip: the food is on lunch, with Undo in the toast |
| `eat-3-type-it.png` | The log bar opened: typed food read back as foods with − / + steppers and the effect on the day, one button to add |
| `eat-4-amount.png` | Tapping a logged food: big − / +, ½ · 1 · 1½ · 2, the macros as you change it, Remove / Done |

`mockups/` holds their source (`Main.dc.html` is the whole app,
`Eat.dc.html` the food-logging screen). They are written for Claude's
design canvas and need its runtime to run; read them as markup for the
exact copy, spacing and states. The live, clickable version is
https://claude.ai/artifact/8bmu2EX5DvW2QNB45cBVY5 (private to Blake).
Numbers in the mockups are a sample day, not real data.

The mockups use the phone's system font and a flatter look. **The look is
being decided** (Blake, 2026-11-20): he asked to see the Eat screen in the
app's own look (Source Serif 4 + Work Sans, warm cream) side by side with
the mockups' flatter look before choosing. Until he does, change structure
only: no restyling in either direction.

## What was wrong (the review, short)

1. **Too many places.** Six tabs across the top (Today, Recipes, Plan,
   Nourish, Strengthen, plus the logo) and two more hidden (List, Pantry).
2. **Many equal buttons per screen.** Recipes: four dropdowns, three
   buttons and a book picker before the first recipe. Nourish's foot:
   Rebalance, Sweep, Add meal and Fill side by side. A lift card: seven
   buttons.
3. **The answer is buried.** In a workout the question is "what do I
   lift?"; the answer was split across faint placeholders.
4. **Interruptions in the wrong place.** Weigh-in at the top of a
   workout; banners on Recipes and Plan.
5. **Paragraphs instead of clarity.** Screens that open with a paragraph
   explaining themselves.

## Non-Negotiable Preservation Invariants

Enforced by `tests/redesign-invariants.test.js` and audit gates across every step:

1. **Look 1 (Warm Editorial) stays permanently.** Do not replace `src/style.css` typography, warm paper/dark tokens, or plate colours in Step 6.
2. **Strengthen set row & rest timer (`src/train.js`) stay intact:**
   - Keep the **6-column set row**: `Set | Previous + Live Colored Plate Stack (plCell / stackHTML) | lb | Reps | Spare (Target RIR via rqSel) | ✓`. Never collapse set rows to 3 columns and never remove Target RIR (card cue or per-set `Spare` selector) or the inline barbell plate stack.
   - Keep the **inline divider line + centered rest timer pill** (`.tr-rdiv` / `.tr-rdiv-b`) between working sets. Tapping the pill may offer `−30s / +30s / Skip`; **Step `2d` (floating bottom rest bar) is dropped**.
3. **Cook → Shopping List → Automatic Walmart Cart (`src/walmart.js`, `src/list.js`, `src/today.js`) stays front-and-center:**
   - Keep the full Recipes / `Plan my week` → `buildList()` gram aggregation (`In your kitchen` subtraction + `From the storehouse` split) → `Mark what I have` → `Check the products ›` (`sh.wm` item-# overrides) → **Pinned `#0053E2` blue + `#FFC220` yellow spark `Add N items to Walmart cart`** (`walmart.com/sc/cart/addToCart?items=ID_QTY,...`) across **Today**, **Cook › Week**, and **Cook › List**. Never bury Walmart under `⋯`.
4. **Eat / Nourish logging & pin semantics (`src/myday.js`, `src/mydayparts.js`, `src/picksheet.js`):**
   - **Smart `eaten` split (2026-11-21 — Invisible Power pass)**: manual user adds (picker, `"What did you eat?"`, `"You usually have"` chips, barcode / custom food, saved meal log, Repeat a day) on today or past days count as **`eaten: 1` immediately** (no redundant checkboxes on manually logged meals, while remaining editable until the day closes); **Fill**, **Autofill**, **Everyday pins**, **Week dinners**, and **future days (`k > today`)** stay planned **`eaten: 0`** with per-row checkboxes until ticked.
   - Calm Eat cards keep each populated meal's 4 colored macro pills while removing card-level clutter (empty-card 4-button expansion wall, card-header `⚖` and `⊘`, superscript score leaves, shut-line droplets); `Autofill`, `Repeat a day`, and `Skip today` live cleanly inside the meal sheet `⋯`.
   - Clean meal sheet (PR 2, 2026-11-21): tuck permanent row lock buttons, split-into-foods buttons, and drink hydration toggles inside row `⋯`, remove `+8/+16 oz` water buttons and duplicate meal-sheet headers (`.msh-delta` and meal-mode `.msh-trh`), and show `Balance` only when useful (`>= 2` unlocked scalable foods or `>= 1` planned food).
   - Today & naming polish (PR 3, 2026-11-21): hide Today's weekly `measurementsCard` by default unless opted in via Share & Settings (`sh.tdBm`) or measurements already exist in `bsc.macroAm`; align Today & front-door card/action labels from `Nourish` / `Strengthen` / `Plan` to `Eat` / `Train` / `Cook`; add a subtle visible `Settings` button (`#settingsBtn`) beside the topbar skep (`#syncBtn`) with 0px overflow down to 320px.
   - Eat ultra-clean & Today macro pills (PR A, 2026-11-22): remove `.mcasc` over/under calorie chooser cards/pills so proportional redistribution runs silently via auto-coaching (`src/shares.js`); remove meal collapse state (`mv-1`), mini circles (`.mbds`), and `#macroViews` fold-all toggle so every populated meal stays open with its 4 macro pills; replace Today's Eating dual ring and 3 macro bars with the same 4 compact macro pills (`.td-caps`).
   - **The timeline is the one exception to the card rules above** (Blake, 2026-12: "What if I remove the meal cards completely", then "timeline feels right" and "Go"). With Settings › Eat screen on **Timeline** (`sh.eatLine`, this phone only, off until chosen) Eat has no meal cards: `src/dayline.js` draws one line, meals fold to a summary, and one thin bar stands in for the 4 pills. Its picker (`src/daypick.js`, one list and the meal at its foot, for the modes of `1b`), its food editor (`src/foodedit.js`) and its + button (`src/plusbtn.js`, for the log bar of `1d`) are exceptions with it, on the same switch. With it off, every rule above holds unchanged, and `tests/redesign-invariants.test.js` still enforces them.
   - Delete (`data-mdel`) removes from **today only**; only `Unpin` (`data-mpin`) removes an everyday pin (`#204`).
   - `Lock` (`data-mlock`) holds an item's amount during automatic `Balance` / `Rebalance` while still allowing manual `− / +` or typed edits.

## Step 7 — Eat as a timeline (Blake, 2026-12)

Mockup he tried and approved: https://claude.ai/artifact/BKpwk8tjSRQJDn1RxW8WFL
(private to Blake). What was decided:

- Food planned is faded; **one tap says it was eaten**. No boxes to tick.
- **The meal holds the time, not the food.** Lunch ticked at nine at night
  stays at half past twelve; a meal eaten before its time moves to now.
- **Calories left ignores what is only planned**, and says so beside it.
- Each step below goes in on its own, and he uses it before the next one.
  His wife's phone stays on the cards until they are both happy.
- **One + button** in the middle of the tabs in place of the log bar. A tap is
  the picker and does the whole job; hold and slide is a shortcut to scan
  (left) or to type or say (right).
- **One food editor** (`src/foodedit.js`), the same on the line, in the
  picker's list and in its basket: four amounts, the grams, Ate it, Remove,
  the star, and everything else in words behind the three dots.
- **One picker** (`src/daypick.js`) with the meals as tabs. A food goes on at
  the amount you last had, or one ordinary portion if you never have; only the
  suggestions are sized to the gap.
- **Nothing re-sizes by itself.** The old sheet re-fits the rest of the meal
  around each food; here that is Balance, and it is asked for.
- **Plan / Replan** is the one name for the app choosing food (it was Fill,
  Autofill and Try another).
- **The workout is on the line and carbs move around it** ("Put your workout on
  the timeline and move carbs around it. Sounds good"). Meals keep their
  calories and the day keeps its totals; only carbs and fat trade places.
  *Not lifting today* makes it a rest day, by the rule the app already had for
  a workout missed, which the mockup did not show.
- **Suggestions think like a coach** ("starting with vegetables. Good. I like
  that"): protein, a vegetable, carbs, then fat, and one vegetable on a lunch
  or dinner the app plans.
- **Other days are one tap from the date** (`src/daynav.js`): yesterday, today,
  tomorrow, then the calendar. They run in the order the line does; the mockup
  had tomorrow first.
- **Log first, goals later.** With no goals the top counts what was eaten and
  *Set my goals* stands where "This week" will be.

## Step 9 — Train, with less on the screen (Blake, 2027-01)

"I want you to take a visual pass on my training part of this app. Look at it
like a RP hypertrophy coach. And also clean up the user experience. I love
all the statistics and the charts but it sure feels really busy." A mockup
came first (https://claude.ai/artifact/FsC47LFyUYHczvgx35rP3S, private to
Blake), then he asked to be questioned on it. What he said:

- **His goal is to lose fat and keep muscle**, and the top of Progress should
  be progress towards the goal. His proof of it: the scale's trend, his
  lifts, his waist (he will measure weekly) and photos.
- **When he is off pace, suggest one change and let him decide.** Never move
  his targets for him.
- **In the gym he follows the plan from top to bottom**, so one exercise open
  and the rest folded is right. But he also holds an exercise and moves it,
  and swaps one on a busy day: both have to work from a folded row. The
  mockup had taken the handle away and hidden Swap; put them back.
- **Reps to spare** are hard to know on the first set and plain by the third
  or fourth. Ask once, after the last set; the boxes on the others stay, and
  stay optional.
- **What the app says about the time limit follows the goal.** On a cut,
  holding sets to fit an hour is the plan working, not a fault.
- **Lab is the one screen he had not opened in a month.** It goes a tap
  further in. Body, Recovery and Records stay near.
- **His wife** needs logging food to be easy and has hardly lifted. For her,
  an easy mode: a card an exercise, like the cards for choosing meals, with
  a picture of how it is done, a line of coaching and a place to log it.

The steps, one pull request each: **9a** the numbers that were wrong, first,
because a goal page built on them would mislead; **9b** the calmer workout;
**9c** Progress opens on the goal, with the repeats folded; **9d** easy mode,
mocked up before it is built. The rules above for the set row still hold in
all of them.

Blake added, 2027-01-02, while 9b was being built:

- **The rest pill goes on the active set only**, not between every pair of
  sets. It stays in the row of sets, and there is still no new bottom bar.
- **No stick figures.** "I'd rather just have the animated ones always
  available." The drawn figures are deleted; a picture that is not on the
  phone yet says so, and the block's pictures are fetched ahead.
- **Swap is back on the card**, on a folded row and at the open lift's foot.
  This undoes that one part of 2b.

9b ships in two parts: the workout in progress first, then the front of the
Workout tab (this week's boxes and today's session on top, the block under
them).

What the front of the Workout tab settled, where the mockup left it open:

- **A box opens its session under the boxes it is in**: the week's on the
  first card, the block's under the block. Looking at week 5 never moves
  today's Start.
- **The lit body stays**, as the last line of the block's card. Blake,
  2026-11-01: "One of the main graphics that motivates me is seeing the body
  map." The mockup had dropped it.
- **The day a week is finished, its boxes stay up, all ticked**, until the
  next morning.
- **Once in a while goes behind ⋯**: skip, an early easy week and the plan's
  reasons on the first card; details, training days and ending the block on
  the second.
- **Nourish's effect on the sets is one line**, "Sets climb slowly while you
  eat less", with the numbers and the undo behind *Why?*.

What the goal page settled, where his answers left it open:

- **One weight, one percent, one date.** The goal card reads Nourish's own
  sums (`Hive.goalNow`), the ones behind Eat's morning card, and the Body page
  and the lines under the map now read the card. There were three.
- **Muscle before speed.** The suggestions come in a coach's order
  (`advise` in `src/goal.js`): losing too fast, lifts sliding, protein, the
  target he already has, and only then a different number. Eat's morning card
  may still offer a lower number on a morning the goal page holds it back,
  because nothing on the Eat cards changes.
- **Answered is answered.** A change gets a week before anything else is
  asked; *Keep* is quiet for a week here and for the day on Eat.
- **The waist is asked for on Today** only on a weigh-in morning, of somebody
  with weight to lose who has never measured, with a × that is the switch in
  Share & settings. After the first one it shows as it always did.
- **"This week" is gone from How far back**: on Body, Recovery and the Lab it
  drew the same as This block. The week is its own fold.
- **The Lab has no pill**, only its line; the checks are on Recovery alone.
- The body map stays near the top (Blake, 2026-11-01: it "motivates me"), its
  list of muscles folded.

## The plan, in order

Small steps, one PR each, each one useful on its own. Ship the cheap,
high-value ones first; the 4-tab navigation switch (`Today · Cook · Eat · Train`)
with legacy hash redirects (`#recipes`, `#plan`, `#list`, `#pantry`, `#macros`, `#train`)
ships last.

### Step 1 — Eat (Blake uses this most)
- 1a. **"You usually have"** one-tap chips with Undo on the meal happening
  now. **Done: #200.**
- 1b. **RP-Style Inline Meal View & Separated Food Search** (`data-mode="meal" | "find" | "scan"` on `.msheet`):
  - **Mode transitions**:
    - Tapping a populated meal card (`.mtray-b[data-mopen]`) opens `data-mode="meal"`: per-meal `current / target` + `"N kcal left/over"` badge, every food row open simultaneously with 1-tap `🔒 Lock`, tappable `grams/servings` + `− / +` steppers, 1-tap `Split into N foods` badge on composite saved meals (`data-mexplode` + toast Undo), row `⋯` menu, and bottom `+ Add foods` | `Balance` | `Done` (food search list stays hidden until `+ Add foods` is tapped).
    - Tapping an empty meal (`items.length === 0`), a meal card's `+` icon (`.mtray-ib[data-mopen][data-madd="1"]`), `[data-msaved]`, or `addFood` / `eatOut` opens `data-mode="find"` (`#mpFind` visible).
    - Tapping `+ Add foods` from `meal` mode enters `find` mode (`S.mpFromMeal = true`) with `&lsaquo; Back to <Meal>`. Pressing Android Back, `&lsaquo; Back to <Meal>`, or `Done` returns to `meal` mode instead of closing the sheet. Deleting the last food via `data-mdel` while in `meal` mode stays calmly in `meal` mode (empty state + `+ Add foods`).
- 1c. **Quiet the foot + Smart Drift Banner**: one primary button (`Craft my plan` / `Fill` / `Mark all complete` / `Complete the day`); `Rebalance`, `Sweep` and `Add meal` move under `⋯`, plus a dismissible 1-line `"Meals are off target — tap to rebalance"` banner when earlier meals drift >10% from target.
- 1d. **Log bar & local scanner**: an always-there `"What did you eat?"` bar above the foot (`#198` typed meal parsing) plus camera button opening local Barcode scanner + Nutrition Facts manual entry (`src/camera.js`; cloud AI photo scan deferred).
- 1e. **Eat Day Header (`current / goal` + `left/over`)**: show both eaten/target and a highlighted `"N left/over"` badge side-by-side at the top of Eat.
- 1f. **My Foods & Routines Manager**: opened from `⋯` on Eat to manage `Everyday Pins`, `Saved Meals`, and `Custom Foods` in one sheet.

### Step 2 — Workout (Strengthen live logger)
- 2a. The **aim line** at the top of each lift card (preserving the 6-column set row, Target RIR `Spare` column, and live `plCell` barbell plate stack).
- 2b. Prune leftover duplicate inline buttons (`Warm`, `Swap`, `Note`, `Plates`, `Remove`) from `.tr-ex-a` at the bottom of the card (`#trPop` `⋯` already holds them from `#194`); **+ Set** and **− Set** stay.
- 2c. **Weigh-in** leaves the live workout into **Step 5 (Today)** (never remove until Today's morning weigh-in card lands; fall back to last logged bodyweight on weighted bodyweight lifts).
- ~~2d. Bottom rest bar~~ — **Dropped** (keep `.tr-rdiv` inline rest divider pill between sets; tapping the pill offers `−30s / +30s / Skip`).

### Step 3 — Train home
- Four boxes for this week above the collapsible full-block calendar (`#194`), one sentence about effort, one Start button.

### Step 4 — Cook
- Recipes, Plan, List and Pantry become one **Cook** tab (`Recipes | Week | List | Pantry`, four equal words since 2026-12), one row of filter chips + Filter sheet, **100% preserving `src/walmart.js` + `src/list.js` auto-cart & hash redirects**.

### Step 5 — Today
- Cards for morning weigh-in (old `2c`), next workout + Start, today's macros (`current / goal` + `left`) + Log food, tonight's dinner, and Shopping (`Add N items to Walmart cart` + `Open list`).

### Step 6 — 4-Tab Bottom Navigation (last)
- Four tabs at the bottom: **Today · Cook · Eat · Train**, preserving Look 1 and adding hash redirects from legacy tab routes.

## Status & File Ownership

Split ownership by file so agents work in parallel without merge collisions:
- **Claude**: owns the Eat follow-ups `1g`–`1k` (Blake, 2026-11-20: "Claude does them"), so `src/myday.js`, `src/mydayparts.js`, `src/picksheet.js` and the Eat parts of `src/app.js` / `src/style.css` are Claude's until those are merged. Also `src/train.js` (`2a`, `2b`, `3`).
- **Antigravity**: Steps `4–6` prep (`Cook`, `Today`, bottom nav) unless Blake reassigns; stay off the Eat files above until `1g`–`1k` are merged.

| Step | Status | Who | PR / Branch |
|---|---|---|---|
| 1a "You usually have" chips | Done | Claude | #200 |
| 1b Inline meal view & search split | Done | Antigravity | #206 |
| 1c Quiet foot + drift banner (banner removed in 1i) | Done | Antigravity | #207 |
| 1d Log bar + local scanner | Done | Antigravity | #208 |
| 1e Eat header (`current/goal` + `left`) | Done | Antigravity | #209 |
| 1f My Foods & Routines manager | Done | Antigravity | #210 |
| 1g "What's left" big at the top; week strip folds | Done | Claude | #219 |
| 1h Amount sheet: servings for recipes, grams for single foods | Done | Claude | #220 |
| 1i Remove the rebalance banner | Done | Claude | #214 |
| 1j Meal card header: ↻ moves under ⋯ (keep pills, ⚖, ⊘) | Done | Claude | #218 |
| 1k Chips count logged food, ticked or not (still add unticked) | Done | Claude | #216 |
| 2a Aim line (keep plates & RIR) | Done | Claude | #221 |
| 2b Prune duplicate `.tr-ex-a` buttons | Done | Claude | #222 |
| 2c Weigh-in to Today (with Step 5) | Bundled into 5 | | |
| 2d Bottom rest bar | Dropped | | Keep `.tr-rdiv` pill |
| 3 Train 4-box week summary | Done | Claude | #224 |
| 4 Cook (preserve Walmart flow) | Done | Antigravity | #215 |
| 5 Today (includes 2c weigh-in) | Done | Antigravity | #217 |
| 6 4-tab bottom bar (Look 1 kept) | Done | Antigravity | #223 |
| 7a Eat as a timeline, behind a switch | Done | Claude | #245 |
| 7b One + button (press and slide to scan, speak or type), the new picker and the one food editor | Done | Claude | #246, and a starred food leads on every tab #247 |
| 8a Cook › Pantry: a typical kitchen gone through by aisle, said, typed, scanned, and filled by ticking the list; Cook's four equal tabs | Done | Claude | #248 |
| 8b Cook › Recipes: one at a time as cards, and a short list for each meal (dinner the household's, the rest each person's own) | Done | Claude | #249 |
| 8c Cook › Week: a meal at a time, placed by hand or planned from the lists, and your own beside what is shared | Done | Claude | #250 |
| 8d Eat: a meal is at the time its name says, and one more or one fewer just for a day | Done | Claude | #250 |
| 7c Plan screen: looked over before it goes on the day, with Replan, size to fit, rebalance and clear | Done | Claude | #252 |
| 7d Coach: vegetables first, carbs around the workout, workout on the line | Done | Claude | #253 |
| 7e Yesterday, tomorrow and a first day | Done | Claude | #254 |
| 9a Train: the numbers say what happened | Done | Claude | #255 |
| 9b Train: a calmer workout, part one: the workout in progress | Done | Claude | #256 |
| 9b part two: the front of the Workout tab | Done | Claude | #257 |
| 9c Train: Progress opens on your goal | In review | Claude | |
| 9d Train: an easy mode for somebody new to lifting | Needs a mockup first | | |

## Decisions from Blake, 2026-11-20 (these override the 2026-11-19 list where they differ)

Asked by Claude after comparing the app on `main` with the mockups:

- **Look**: not settled; see the note under "Look at the mockups first".
- **Top of Eat**: lead with what's left, big (calories left, then P / C / F
  bars); the week strip folds into one tap. *(Replaces "show both" as the
  lead.)*
- **Log bar**: opening the full picker is fine; keep it.
- **Amounts**: depends on the food: recipes in servings with ½ · 1 · 1½ · 2,
  single foods in grams. Lock and the rest behind "More".
- **Rebalance banner**: remove it; Rebalance stays in the ☰ menu.
  *(Replaces the banner decision below.)*
- **Meal card controls**: he uses the four macro pills, ⚖ Balance and
  ⊘ Skip; ↻ Try another moves under ⋯.
- **"You usually have" chips**: count everything logged at that meal,
  ticked or not; a chip still adds the food unticked.

## Resolved decisions (2026-11-19)

- **Look 1 stays permanently** (`src/style.css` warm editorial cream/dark palette & fonts).
- **Separated Meal View vs Search** (`1b`): populated meals open cleanly on open inline RP rows (`Lock`, grams, `− / +`, `Split into foods`); search opens only for empty meals or `+ Add foods`.
- **Unchecked until eaten**: `M_ADDS_EATEN` stays off everywhere (habit chips, picker, scanner, `"What did you eat?"` bar).
- **Headers**: show both `current / goal` and `"N left"` together.
- **Rebalance banner**: show a quiet 1-line dismissible banner when meals drift off target.
- **Scanner**: local Barcode + Nutrition Facts label entry first (AI plate photo scan deferred).
- **Workout invariants**: keep Look 1, 6-column set row, Target RIR (`Spare`), live row plate stacks (`plCell`), and inline rest divider pill (`.tr-rdiv`; on the active set only since 2027-01-02).
- **Shopping invariants**: keep automatic Recipes → Aisle List → Pinned Blue/Spark Walmart Cart pipeline across Today, This week, and List.

## How to work on this (both agents)

- **Read `CLAUDE.md` first.** It is the repo's rulebook and applies to
  every agent, not just Claude: `src/` is ES5 (no `const`, `let`, arrow
  functions), no build step, no inline scripts (CSP), never hand-edit
  `data/*.js` or `AUDIT.md`, never bump a `?v=` version, comments are
  prose that explain why, commit messages are `Area: plain sentence`.
- **Where to work.** This plan was pushed on `claude/gallant-rubin-mbsbh7`.
  Once it is on `main`, build each step on its own branch off `main`
  (for example `redesign/1b-amount-sheet`), one step per PR, small enough
  to review on a phone. Two agents committing to one long-lived branch
  collide; one branch per step does not. Pull `main` before you start and
  merge it in before you push.
- **Tests come with the change.** Add a `tests/<name>.test.js` for the new
  behaviour (see `tests/macros-usual.test.js` for the shape), and run the
  suites you touch: `FAST=1 node tests/run.js macros today train` etc.
  Layout rules the suite enforces: tap targets ≥ 44 px, type ≥ 13 px,
  nothing wider than the phone at 320 px, dark mode via tokens.
- **Watch for the card's invisible door.** Meal cards have a full-card
  tap target (`.mtray-b::after`); anything new and clickable inside a
  card needs `position: relative; z-index: 1` or the tap opens the meal
  sheet instead (this bit #200).
- **The app updates itself** on phones from GitHub Pages once `main`
  deploys (about 20–25 minutes after a merge); the Android shell only
  needs a new Play build for things outside the web code.
- **Don't** run `node tests/run.js sync --live`, write to Firestore, or
  change `privacy/index.html` behaviour without Blake.
