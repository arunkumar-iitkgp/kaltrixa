# Mental Maths Arcade — Speed Maths & Reasoning

A browser game for drilling the mental-maths tables a student must have memorised:
square roots, cube roots, the fraction ↔ percentage chart, primes, divisibility
rules, powers and the twelve algebraic identities. Answers are **typed**, not
multiple choice, so it trains recall rather than recognition. Alongside the
drills there is a **seating-arrangement puzzle room**, where you place people
around a table until every clue holds.

## Drills

| Topic | Range | Sample question |
| --- | --- | --- |
| Square Roots | perfect squares of 1 → 50 (both directions) | `√1849` → 43 |
| Cube Roots | perfect cubes of 1 → 30 (both directions) | `∛21952` → 28 |
| Percentage | percentage → fraction, from the chart (1/2 … 10/11) | `33.33%` → `1/3`, `4.16%` → `1/24` |
| Prime Numbers | 1 → 100 | `Is 91 prime?` → no (7 × 13) |
| Divisibility Rules | 2 → 25, cheatsheet method | `Is 3,431 divisible by 7?` → yes |
| Powers | 2¹–2⁸, 3¹–3⁶, 4¹–4⁶, 5¹–5⁶, 6¹–6⁴, 7¹–7⁴, 8¹–8⁴, 9¹–9⁴ | `7⁴` → 2401 |
| Formulae & Identities | the twelve identities, four puzzle shapes | `(a − b)² = a² + b² − ▢` → `2ab` |
| Mensuration | area, perimeter, volume & surface area of 13 shapes, from the figure | rectangle 12 cm × 5 cm → area = `60` |
| Compound Interest | the multiply-by-11 chart (Pascal's rows for 1 → 6 years) | 4 years → `4, 6, 4, 1`; 3 years at 10% on 5,000 → `1,655` |
| Mixed Challenge | all of the above, shuffled | — |

There is also a **Seating Arrangement** puzzle room (see below) for the reasoning
half of the syllabus.

Every question shows the working afterwards:

- **Divisibility** — the rule and the cheatsheet example first (`Rule for 14:
  divisible by both 2 and 7` · `238 → even; 23 − 16 = 7 ✓`), then the same method
  applied step by step to the number that was asked.
- **Percentage** — the division by 100 and the exact form printed on the chart
  (`4.16% = 4.16/100 ≈ 1/24`, `exact form: 4 1/6 % → 1/24`).
- **Roots / powers / primes** — the multiplication or factorisation that proves it.
- **Identities** — the numeral and the full statement, then the substitution in
  numbers (`a³ + b³ = (a + b)³ − 3ab(a + b)` · `= 15³ − 3 × 56 × 15` · `= 341`).

## Formulae & Identities puzzles

The twelve standard identities (difference of two squares through the cube
forms) are the content of one topic, and a round mixes four shapes of puzzle
over it:

| Shape | What you do |
| --- | --- |
| **Complete the identity** | One piece of a right-hand side is blanked out — `(a + b)² = a² + b² + ▢` — and you pick it from four tiles (tap, or press 1–4) |
| **Spot the wrong step** | Three statements, exactly one false — the classic slips (`(a + b)² = a² + b²`, a flipped sign, a missing 2). Tap the false one |
| **Match the pairs** | Three identities split down the middle: tap a left side, then its right side, until all three pairs are made. Pairing order does not matter; only the right pairing passes |
| **Use the identity** | Given a couple of numbers, compute the rest the fast way: `a + b = 13, ab = 40 → a² + b²` (`169 − 80 = 89`), `194 × 206 → 39964`, `1,002²` in one line |

The table in `src/lib/identities.js` is the single source: the prompts, the
working and the proofs all read the same strings. A small expression evaluator
(`evalExpr`) evaluates them, which is how the tests **prove** rather than assume:

- every one of the twelve holds at every sampled point, and every "false step"
  line and every wrong tile really does break (`tests/logic.test.mjs`);
- every generated puzzle's answer is brute-forced from its own integers;
- in the browser test the answers are worked out *from what is on screen* — the
  tests never ask the app what the answer is.

## Mensuration

A figure is drawn and you find the area, perimeter, volume or surface area it
asks for — the answer is a whole number you type in.

- **Shapes:** square, rectangle, triangle, parallelogram, rhombus, trapezium
  and circle (2D); cube, cuboid, cylinder, cone, sphere and hemisphere (3D).
- **The figure is the question.** Each drawing is labelled with its dimensions
  (`l = 12 cm`, `r = 7 cm`, …); a cone's volume question shows `r` and `h`, its
  surface-area question also shows the slant height `l`. A second puzzle shape
  asks *which formula* gives the quantity — the figure is then lettered with
  `r`, `h`, `l` and the four formulae are drawn from the same table.
- **Whole-number answers with π = 22/7.** The dimension sets are chosen so the
  working lands exactly on an integer (`r = 7` → area `154`, cylinder
  `r = 7, h = 10` → volume `1,540`), the way school mensuration is set.
  `src/lib/mensuration.js` is the single source: the figure, the prompt and the
  working all read the same shape table, and the tests evaluate the readable
  formula (`π × r × r × h`) to prove it agrees with the answer.

The cheat sheet also has a **Mensuration** tab: every shape drawn small beside
its formulae.

## Compound interest — the multiply-by-11 chart

The compound-interest shortcut, drilled the way the mensuration figures are.

- **The chart is Pascal's triangle read as multipliers.** A sum that grows by R%
  a year for n years is multiplied by
  `(1 + x)ⁿ = 1 + C(n,1)x + C(n,2)x² + … + C(n,n)xⁿ` with `x = R/100`, so the row
  printed for n years is `C(n,1), C(n,2) … C(n,n)`. Multiplying by 11 walks down
  the rows — `1 → 11 → 121 → 1331 → 14641` — and a number over 9 takes two
  digits: `14641 × 11 = 161051` reads as `1, 5, 10, 10, 5, 1`.
- **Five kinds of question.** Read the row for n years off the chart (tap it),
  name the number in front of `x⁴` in a given row, turn two years at R% into the
  single equivalent increase (`2r + r²`), find the compound interest on a
  principal at 10% for 2 → 4 years, and net two successive increases
  (`a + b + ab/100`).
- **Whole-number answers.** The principals and the pairs of rates are chosen so
  every answer lands on an integer, and the working shows the row being applied
  (`Row for 3 years: 3, 3, 1` · `Growth = 3 × 0.1 + 3 × 0.1² + 0.1³ = 0.331` ·
  `5,000 × 0.331 = 1,655`). `src/lib/interest.js` is the single source — the
  chart, the prompts and the working all read one table — and the tests rebuild
  the rows from Pascal's triangle by addition, then check that each row really
  expands `(1 + R/100)ⁿ − 1` against the direct power.

The cheat sheet has a **Compound Interest** tab: the whole chart, years 1 → 6,
with the dots for the terms a year does not reach yet, and the arithmetic beside
it.

## Seating Arrangement puzzles

A second kind of practice: people around a table and a page of clues. You seat
everyone on the board, press **Check my seating**, and the site reports whether
every clue holds — marking the ones that do not.

- **Tables:** circle (4 → 8 people), triangle (3 or 6), square (4 or 8),
pentagon (5), hexagon (6), heptagon (7) and octagon (8). Seats are numbered 1 →
*n* clockwise from the top.
- **Everyone faces the centre**, so each person's left is clockwise. That is the
rule the clues use (`B is sitting second to the left of A` means B is two seats
clockwise from A).
- **Clues used:** *immediately / second / third to the left or right of*,
*sitting between X and Y*, *sitting opposite* (even tables), *exactly k people
between X and Y* and *not sitting next to*.
- **Every puzzle has exactly one answer up to rotation.** Puzzles are generated
to measure: clues are added until the seating is pinned down, redundant ones are
dropped and a couple more are added so the list reads like a real question.
Because the clues are all relative, a rotation of the answer is also correct —
which is how a reasoning answer is normally marked.
- **Reveal** shows one valid seating (it counts separately from solving), and
**New puzzle** deals a fresh one for the same table.

### A table inside a table

Pick **Table inside a table** for the two-circle version of the same puzzle: an
inner and an outer table, both numbered 1 → *n* clockwise from the top, with
inner seat 1 sitting directly inside outer seat 1.

- **Who is in which circle is given** (the people are listed in two groups), the
  way an exam question states it — the clues only have to place them.
- **Facing rules**, chosen per puzzle: *facing each other* (the outer circle
  faces the centre, the inner circle faces away, so every column is a pair
  looking at each other) or *facing away from each other* (the other way round,
  so every column is a pair back to back). A little arrow on every seat shows
  which way that person is facing.
- **Left and right are counted from the person the clue names**: someone facing
  the centre has their left hand clockwise, someone facing away has it
  anticlockwise. Left/right, *between*, *opposite* and *n apart* are all inside
  one circle; the one clue that lines the two circles up is *face to face* /
  *back to back*.
- **Shapes:** a circle inside a circle (3, 4 or 5 people in each), a triangle in
  a triangle (3 each), a square in a square (4 each) and a pentagon in a
  pentagon (5 each) — up to ten people.

## Features

- Ten drill modes with per-topic best scores kept in `localStorage`.
- **Speed mode** (per-question countdown, speed + streak bonuses) or **Practice
  mode** (no clock) · rounds of 10/15/20/30 questions.
- Hints that reveal the relevant rule, an in-round score/streak/progress bar, and a
  full end-of-round review with the working for every question.
- A cheat sheet modal containing the whole source material: the twelve
  identities, powers table, percentage chart, divisibility rules 2 → 25, squares
  to 50, cubes to 30, the 25 primes below 100, the mensuration figures and the
  compound-interest chart.
- Flexible answer entry: `1/3`, `2/6`, `33 1/3%`, `⅓`, `1 by 3`, `1,296`, `12.5`,
  `yes`/`no` are all understood. Because every percentage question asks for a
  fraction, the answer must be written as one —  `0.33` is not accepted in place of
  `1/3`. Identity tiles are answered by tapping them (or pressing 1–4), and a
  matching question is marked on the pairing you built, not on the order you built
  it in.`
- **Seating Arrangement** puzzle room: tap a person, tap a seat, and get told
  whether every clue holds — one table, or a table inside a table (see above).

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run preview  # serve the production bundle
```

## Checks

```bash
npm run lint          # oxlint
npm test              # 13,000+ logic checks (tables, generators, answer parsing, puzzles,
                      #   identity, mensuration and compound-interest proofs)
npm run test:browser  # end-to-end: drives the real UI in headless Chrome
```

`npm run test:browser` needs the dev server running (`npm run dev`) and Chrome
installed; override the paths with `CHROME_PATH` and `APP_URL` if needed.

## Layout

```
src/
  data/tables.js        reference tables (squares, cubes, powers, chart, rules, primes)
  lib/questions.js      question generators + deck/round builder per topic
  lib/identities.js     the twelve identities, evaluator, and the four puzzle builders
  lib/parse.js          answer parsing and checking
  lib/divisibility.js   cheatsheet-style working for any divisor 2 → 25
  lib/mensuration.js    the 13 shapes, their formulae, and the figure questions
  lib/interest.js       the multiply-by-11 chart, its rows and the interest questions
  lib/seating.js        seating puzzles: tables, clues, generator and checker
  lib/seatingRings.js   a table inside a table: two rings, facings, generator
  lib/storage.js        best scores + settings (localStorage)
  components/           HomeScreen, GameScreen, QuestionDisplay (incl. MathText),
                        ResultsScreen, CheatSheet, SeatingScreen, …
tests/                  logic tests + headless-browser end-to-end test
```
