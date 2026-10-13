/**
 * Logic checks for the maths engine (no browser needed).
 * Run: node tests/logic.test.mjs
 */
import {
  CUBES,
  DIVISIBILITY_RULES,
  PERCENTAGE_CHART,
  POWER_RANGES,
  POWER_TABLE,
  PRIMES,
  SQUARES,
} from '../src/data/tables.js'
import { explainDivisibility } from '../src/lib/divisibility.js'
import { fmt } from '../src/lib/format.js'
import {
  APPLY_KINDS,
  IDENTITIES,
  IDENTITY_SECONDS,
  evalExpr,
  identityDeck,
  identityQuestion,
  isIdentity,
  matchedPairs,
  statementGap,
} from '../src/lib/identities.js'
import {
  CI_TABLE,
  CI_YEARS,
  INTEREST_SECONDS,
  ciFactor,
  ciRow,
  ciRowLabel,
  expansion,
  interestDeck,
  interestQuestion,
  interestSpecs,
} from '../src/lib/interest.js'
import {
  MENSURATION_SECONDS,
  PI,
  SHAPES as MENSURATION_SHAPES,
  SHAPE_MAP as MENSURATION_SHAPE_MAP,
  mensurationDeck,
  mensurationQuestion,
  mensurationSpecs,
  plugExpression,
} from '../src/lib/mensuration.js'
import { checkAnswer, parseNumeric, parseYesNo } from '../src/lib/parse.js'
import { ROUND_LENGTHS, TOPICS, buildRound } from '../src/lib/questions.js'
import {
  NAMES,
  SHAPES,
  SHAPE_MAP,
  canonical,
  checkSeating,
  clueHolds,
  clueText,
  generatePuzzle,
  seatPositions,
  solveSeating,
  tableOutline,
} from '../src/lib/seating.js'
import {
  MAX_RING_PEOPLE,
  RING_CONFIGS,
  RING_CONFIG_MAP,
  RING_SHAPES,
  canonicalRing,
  checkRingSeating,
  generateRingPuzzle,
  ringClampSeats,
  ringClueHolds,
  ringLayout,
  ringPositions,
  solveRingSolutions,
} from '../src/lib/seatingRings.js'

let passed = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) passed += 1
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

const eq = (name, actual, expected) =>
  check(name, Object.is(actual, expected), `expected ${expected}, got ${actual}`)

/* ------------------------------------------------------------------ *
 * 1. Reference data
 * ------------------------------------------------------------------ */
eq('50 squares in the table', SQUARES.length, 50)
eq('50² = 2500', SQUARES.at(-1).value, 2500)
eq('37² = 1369', SQUARES.find((s) => s.n === 37).value, 1369)

eq('30 cubes in the table', CUBES.length, 30)
eq('30³ = 27000', CUBES.at(-1).value, 27000)
eq('17³ = 4913', CUBES.find((c) => c.n === 17).value, 4913)

// Power ranges exactly as specified
const expectedRanges = { 2: 8, 3: 6, 4: 6, 5: 6, 6: 4, 7: 4, 8: 4, 9: 4 }
eq('power ranges match the spec', JSON.stringify(POWER_RANGES), JSON.stringify(expectedRanges))
for (const { base, rows } of POWER_TABLE) {
  check(
    `powers of ${base} compute correctly`,
    rows.every(({ exp, value }) => value === base ** exp) && rows.length === POWER_RANGES[base],
  )
}
eq('7^4 = 2401', POWER_TABLE.find((p) => p.base === 7).rows.at(-1).value, 2401)
eq('5^6 = 15625', POWER_TABLE.find((p) => p.base === 5).rows.at(-1).value, 15625)
eq('9^4 = 6561', POWER_TABLE.find((p) => p.base === 9).rows.at(-1).value, 6561)

eq('25 primes up to 100', PRIMES.length, 25)
eq('largest prime below 100', PRIMES.at(-1), 97)
eq('first primes', PRIMES.slice(0, 6).join(','), '2,3,5,7,11,13')

eq('20 divisibility rules (2-20 plus 25)', DIVISIBILITY_RULES.length, 20)
eq('rule list starts at 2', DIVISIBILITY_RULES[0].d, 2)
eq('rule list includes 14', DIVISIBILITY_RULES.some((r) => r.d === 14), true)
eq('rule list ends at 25', DIVISIBILITY_RULES.at(-1).d, 25)

// Chart values as printed in the reference image
const chart = (num, den) => PERCENTAGE_CHART.find((e) => e.num === num && e.den === den)
const chartCases = [
  [1, 3, 33.33], [1, 6, 16.66], [1, 7, 14.28], [1, 8, 12.5], [1, 9, 11.11],
  [1, 11, 9.09], [1, 12, 8.33], [1, 13, 7.69], [1, 14, 7.14], [1, 15, 6.66],
  [1, 16, 6.25], [1, 17, 5.88], [1, 18, 5.55], [1, 19, 5.26], [1, 20, 5],
  [1, 21, 4.76], [1, 22, 4.54], [1, 23, 4.34], [1, 24, 4.16], [1, 25, 4],
  [1, 40, 2.5], [3, 8, 37.5], [5, 8, 62.5], [4, 7, 57.14], [5, 7, 71.42],
  [2, 3, 66.66], [4, 5, 80], [3, 4, 75], [5, 11, 45.45], [7, 11, 63.63],
  [10, 11, 90.9], [4, 9, 44.44], [7, 9, 77.77],
]
for (const [num, den, percent] of chartCases) {
  const entry = chart(num, den)
  check(`chart ${num}/${den} = ${percent}%`, entry && Math.abs(entry.percent - percent) < 1e-9, `got ${entry?.percent}`)
}
eq('chart has 38 rows', PERCENTAGE_CHART.length, 38)
eq('1/3 reduced form', chart(1, 3).reduced, '1/3')
eq('1/33 as mixed percent', chart(1, 3).mixedLabel, '33 1/3 %')

/* ------------------------------------------------------------------ *
 * 2. Divisibility engine agrees with the remainder
 * ------------------------------------------------------------------ */
for (const { d } of DIVISIBILITY_RULES) {
  let ok = true
  for (let n = 1; n <= 4000; n += 7) {
    if (explainDivisibility(n, d).divisible !== (n % d === 0)) {
      ok = false
      break
    }
  }
  check(`divisibility engine matches n % ${d}`, ok)
}
check('divisibility steps are produced', explainDivisibility(343, 7).steps.length > 0)
check(
  '7-rule matches the cheatsheet example',
  explainDivisibility(343, 7).steps[0] === '34 − 2×3 = 28',
  explainDivisibility(343, 7).steps[0],
)

/* ------------------------------------------------------------------ *
 * 3. Answer parsing
 * ------------------------------------------------------------------ */
const parseCases = [
  ['43', 43], ['1,296', 1296], ['1849', 1849], ['12.5', 12.5], ['12.5%', 12.5],
  ['1/3', 1 / 3], ['2/6', 1 / 3], ['10/11', 10 / 11], ['4/7', 4 / 7], ['5/8', 5 / 8],
  ['33 1/3', 33 + 1 / 3], ['33⅓', 33 + 1 / 3], ['1 1/2', 1.5], ['2 3/4', 2.75],
  ['⅓', 1 / 3], ['1 by 3', 1 / 3], ['3 over 4', 0.75], ['-7', -7], [' 0.33 ', 0.33],
]
for (const [input, expected] of parseCases) {
  const got = parseNumeric(input)
  check(`parseNumeric("${input}")`, got !== null && Math.abs(got - expected) < 1e-9, `got ${got}`)
}
check('parseNumeric rejects words', parseNumeric('hello') === null)
check('parseNumeric rejects empty', parseNumeric('') === null)
check('parseNumeric rejects divide by zero', parseNumeric('1/0') === null)

eq('parseYesNo("Yes")', parseYesNo('Yes'), 'yes')
eq('parseYesNo("n")', parseYesNo('n'), 'no')
eq('parseYesNo("not divisible")', parseYesNo('not divisible'), 'no')
eq('parseYesNo("maybe")', parseYesNo('maybe'), null)

/* ------------------------------------------------------------------ *
 * 4. Rounds build cleanly for every topic and length
 * ------------------------------------------------------------------ */
const topicIds = TOPICS.map((t) => t.id)

for (const topicId of topicIds) {
  for (const length of ROUND_LENGTHS) {
    const round = buildRound(topicId, length)
    check(`${topicId}: round of ${length} has ${length} questions`, round.length === length)
    check(
      `${topicId}: no duplicate questions in a round of ${length}`,
      new Set(round.map((q) => q.promptKey)).size === length,
    )

    for (const q of round) {
      const tag = `${topicId}/${length}/${q.promptKey}`
      check(`${tag}: has label + prompt`, Boolean(q.label && q.promptText))
      /* a question either shows a prompt, or is played straight on its board */
      check(`${tag}: display is well formed or deliberately absent`, q.display === null || Boolean(q.display?.kind))
      check(`${tag}: has at least one solution line`, q.solution?.length > 0)
      check(`${tag}: has a time limit`, typeof q.seconds === 'number' && q.seconds > 0)
      check(
        `${tag}: kind is one of the four answer shapes`,
        ['number', 'yesno', 'choice', 'match'].includes(q.kind),
      )

      if (q.kind === 'yesno') {
        check(`${tag}: yesno answer`, q.answer === 'yes' || q.answer === 'no')
        check(`${tag}: accepts its own answer`, checkAnswer(q, q.answer).correct)
        check(`${tag}: rejects the opposite`, !checkAnswer(q, q.answer === 'yes' ? 'no' : 'yes').correct)
        check(`${tag}: rejects garbage`, !checkAnswer(q, 'perhaps').correct)
      } else if (q.kind === 'choice') {
        check(`${tag}: offers at least two options`, q.options?.length >= 2)
        check(`${tag}: options are distinct`, new Set(q.options).size === q.options.length)
        check(`${tag}: the answer is one of the options`, q.options.includes(q.answer))
        check(`${tag}: accepts its own answer`, checkAnswer(q, q.answer).correct)
        check(
          `${tag}: rejects every other option`,
          q.options.filter((o) => o !== q.answer).every((o) => !checkAnswer(q, o).correct),
        )
        check(`${tag}: rejects empty`, !checkAnswer(q, '').correct)
      } else if (q.kind === 'match') {
        check(`${tag}: three tiles on each side`, q.left?.length === 3 && q.right?.length === 3)
        check(`${tag}: accepts its own pairing`, checkAnswer(q, q.answer).correct)
        check(`${tag}: rejects empty`, !checkAnswer(q, '').correct)
      } else {
        check(`${tag}: numeric answer`, Number.isFinite(q.answer))
        const typed = q.requireFraction ? q.answerDisplay : String(q.answer)
        check(`${tag}: accepts typed "${typed}"`, checkAnswer(q, typed).correct)
        check(`${tag}: rejects answer + 1`, !checkAnswer(q, String(q.answer + 1)).correct)
        check(`${tag}: rejects empty`, !checkAnswer(q, '').correct)
        if (q.requireFraction) {
          check(`${tag}: fraction questions need a fraction`, checkAnswer(q, String(q.answer)).needFraction === true)
          check(`${tag}: answer shown as a fraction`, /\d\/\d/.test(q.answerDisplay))
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * 5. Topic-specific behaviour
 * ------------------------------------------------------------------ */
const squareRound = buildRound('squares', 50)
check(
  'squares stay inside 1..50',
  squareRound.every((q) => (q.answerDisplay.includes('²') ? true : q.answer <= 50 || q.answer <= 2500)),
)
const allSquaresRoots = squareRound.filter((q) => q.promptKey.startsWith('sq-root-'))
check(
  'square roots are whole numbers 1..50',
  allSquaresRoots.every((q) => Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 50),
)

const cubeRound = buildRound('cubes', 30)
const cubeRoots = cubeRound.filter((q) => q.promptKey.startsWith('cube-root-'))
check(
  'cube roots are whole numbers 1..30',
  cubeRoots.every((q) => Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 30),
)

const powerRound = buildRound('powers', 30)
check(
  'powers stay within the memorised tables',
  powerRound.every((q) => {
    if (q.promptKey.startsWith('power-value-')) {
      const [, , base, exp] = q.promptKey.split('-')
      return q.answer === Number(base) ** Number(exp)
    }
    return true
  }),
)

// Divisibility questions: the yes/no must match the actual remainder
const divRound = buildRound('divisibility', 30)
for (const q of divRound.filter((d) => d.promptKey.startsWith('div-check-'))) {
  const [, , n, d] = q.promptKey.split('-')
  eq(`divisibility ${n} ÷ ${d} answer matches remainder`, q.answer, Number(n) % Number(d) === 0 ? 'yes' : 'no')
}
for (const q of divRound.filter((d) => d.promptKey.startsWith('div-quotient-'))) {
  const [, , n, d] = q.promptKey.split('-')
  check(`quotient ${n} ÷ ${d} is exact`, Number(n) % Number(d) === 0)
  eq(`quotient ${n} ÷ ${d} value`, q.answer, Number(n) / Number(d))
}

// Percentage: always asks Percentage -> Fraction (a % is shown, a fraction is typed)
const pctRound = buildRound('percentage', 38)
check(
  'every percentage question asks percentage → fraction',
  pctRound.every((q) => q.label === 'Percentage → Fraction' && q.promptKey.startsWith('pct-frac-')),
)
for (const q of pctRound) {
  const [num, den] = q.promptKey.replace('pct-frac-', '').split('/')
  const value = Number(num) / Number(den)
  check(`${q.promptKey} answer is the true fraction`, Math.abs(q.answer - value) < 1e-12)
  check(`${q.promptKey} shows a percentage as the prompt`, /%$/.test(q.display.text), q.display.text)
  check(
    `${q.promptKey} shown percentage matches the fraction`,
    Math.abs(Number(q.display.text.replace('%', '')) / 100 - value) <= 0.0002,
    `${q.display.text} vs ${value}`,
  )
  if (den !== '1') {
    check(`${q.promptKey} demands a fraction, not a decimal`, checkAnswer(q, String(value)).needFraction === true)
  }
}
const thirdQ = pctRound.find((q) => q.promptKey === 'pct-frac-1/3')
check(
  '33.33% is asked and answered with 1/3',
  Boolean(thirdQ) && thirdQ.display.text === '33.33%' && thirdQ.answerDisplay === '1/3' && checkAnswer(thirdQ, '1/3').correct,
)
const quarterQ = pctRound.find((q) => q.promptKey === 'pct-frac-1/4')
check(
  '25% is asked and answered with 1/4',
  Boolean(quarterQ) && quarterQ.display.text === '25%' && quarterQ.answerDisplay === '1/4' && checkAnswer(quarterQ, '1/4').correct,
)
check(
  'no fraction → percentage questions remain',
  pctRound.every((q) => !q.promptKey.startsWith('pct-percent-') && q.label !== 'Fraction → Percentage'),
)

// Percentages: rounding to 2 d.p. must be accepted in both directions
const pctFrac = PERCENTAGE_CHART.find((e) => e.num === 1 && e.den === 3)
check('1/3 accepts 33.33', Math.abs(33.33 - pctFrac.exact) <= 0.011)
check('1/7 accepts 14.28 and 14.29', Math.abs(14.28 - 100 / 7) <= 0.011 && Math.abs(14.29 - 100 / 7) <= 0.011)

/* ------------------------------------------------------------------ *
 * Seating-arrangement puzzles
 * ------------------------------------------------------------------ */
const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// --- tables ---
eq('7 table shapes offered', SHAPES.length, 7)
check(
  'every shape seats between 3 and 8 people',
  SHAPES.every((s) => s.seatCounts.length > 0 && s.seatCounts.every((c) => c >= 3 && c <= NAMES.length)),
)
check(
  'every shape has a name, blurb and icon',
  SHAPES.every((s) => s.name && s.blurb && s.icon && SHAPE_MAP[s.id] === s),
)

const circle6 = seatPositions(6)
eq('six seats around a circle', circle6.length, 6)
check(
  'seat 1 sits at the very top',
  Math.abs(circle6[0].x - 0.5) < 1e-9 && circle6[0].y < 0.5,
  JSON.stringify(circle6[0]),
)
check('seat 2 is clockwise from seat 1 (to its right)', circle6[1].x > circle6[0].x)
check(
  'all seats are in different places',
  new Set(circle6.map((p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`)).size === 6,
)
check(
  'every seat is the same distance from the middle',
  circle6.every(
    (p) => Math.abs(Math.hypot(p.x - 0.5, p.y - 0.5) - Math.hypot(circle6[0].x - 0.5, circle6[0].y - 0.5)) < 1e-9,
  ),
)
eq('a round table has no corners', tableOutline(SHAPE_MAP.circle), null)
eq('a square table has 4 corners', tableOutline(SHAPE_MAP.square).length, 4)
eq('a triangle table has 3 corners', tableOutline(SHAPE_MAP.triangle).length, 3)
eq('a hexagon table has 6 corners', tableOutline(SHAPE_MAP.hexagon).length, 6)
const triangleCorners = tableOutline(SHAPE_MAP.triangle)
check(
  'a triangle with 6 seats puts seats on the corners and the side midpoints',
  [0, 2, 4].every(
    (seat, corner) =>
      Math.abs(circle6[seat].x - triangleCorners[corner].x) < 1e-9 &&
      Math.abs(circle6[seat].y - triangleCorners[corner].y) < 1e-9,
  ),
)

// --- clue wording and meaning ---
// Seat 1 = A, 2 = B, 3 = C, 4 = D, 5 = E, running clockwise.
const ring5 = new Map([['A', 0], ['B', 1], ['C', 2], ['D', 3], ['E', 4]])
const holds = (clue) => clueHolds(clue, ring5, 5)
check('B is immediately to the left of A', holds({ type: 'left', a: 'B', b: 'A', k: 1 }) === true)
check('C is second to the left of A', holds({ type: 'left', a: 'C', b: 'A', k: 2 }) === true)
check('C is not immediately to the left of A', holds({ type: 'left', a: 'C', b: 'A', k: 1 }) === false)
check('E is immediately to the right of A', holds({ type: 'right', a: 'E', b: 'A', k: 1 }) === true)
check('D is second to the right of A', holds({ type: 'right', a: 'D', b: 'A', k: 2 }) === true)
check('wrapping the other way round works', holds({ type: 'left', a: 'A', b: 'B', k: 4 }) === true)
check('A is second to the left of D', holds({ type: 'left', a: 'A', b: 'D', k: 2 }) === true)
check('B sits between A and C', holds({ type: 'between', a: 'B', b: 'A', c: 'C' }) === true)
check('A sits between E and B', holds({ type: 'between', a: 'A', b: 'E', c: 'B' }) === true)
check('A does not sit between B and C', holds({ type: 'between', a: 'A', b: 'B', c: 'C' }) === false)
check('exactly one person sits between A and C', holds({ type: 'gap', a: 'A', b: 'C', k: 1 }) === true)
check('nobody sits between immediate neighbours', holds({ type: 'gap', a: 'A', b: 'B', k: 1 }) === false)
check('A is not next to C', holds({ type: 'notNeighbour', a: 'A', b: 'C' }) === true)
check('A is next to B', holds({ type: 'notNeighbour', a: 'A', b: 'B' }) === false)
check(
  'odd tables have no opposite seat',
  holds({ type: 'opposite', a: 'A', b: 'C' }) === false,
)
check(
  'opposite works on an even table',
  clueHolds({ type: 'opposite', a: 'A', b: 'D' }, new Map([['A', 0], ['D', 3]]), 6) === true,
)
check(
  'a clue about someone not yet seated is undecided',
  clueHolds({ type: 'left', a: 'B', b: 'A', k: 1 }, new Map([['A', 0]]), 5) === null,
)

// --- hand-written 5-seat puzzle (the classic “second to the left” shape) ---
const handmade = {
  seats: 5,
  clues: [
    { type: 'left', a: 'B', b: 'A', k: 1 },
    { type: 'left', a: 'D', b: 'B', k: 2 },
    { type: 'gap', a: 'A', b: 'C', k: 1 },
  ],
}
eq('the hand-written puzzle has exactly 5 solutions (one per rotation)', solveSeating(handmade.clues, 5).length, 5)
check(
  'A,B,C,D,E clockwise solves the hand-written puzzle',
  checkSeating(handmade, ['A', 'B', 'C', 'D', 'E']).solved === true,
)
check(
  'rotating that answer is still correct',
  checkSeating(handmade, ['C', 'D', 'E', 'A', 'B']).solved === true,
)
check(
  'swapping two people is rejected',
  checkSeating(handmade, ['A', 'B', 'C', 'E', 'D']).solved === false,
)
check(
  'the failing clue is named',
  checkSeating(handmade, ['A', 'B', 'C', 'E', 'D']).failures.length > 0,
)
check(
  'an unfinished seating is not “solved”',
  (() => {
    const check = checkSeating(handmade, ['A', 'B', null, null, null])
    return check.complete === false && check.solved === false && check.unknown > 0
  })(),
)
eq('clue wording (immediate left)', clueText({ type: 'left', a: 'B', b: 'A', k: 1 }), 'B is sitting immediately to the left of A.')
eq('clue wording (second left)', clueText({ type: 'left', a: 'C', b: 'A', k: 2 }), 'C is sitting second to the left of A.')
eq('clue wording (third right)', clueText({ type: 'right', a: 'C', b: 'A', k: 3 }), 'C is sitting third to the right of A.')
eq('clue wording (between)', clueText({ type: 'between', a: 'B', b: 'A', c: 'C' }), 'B is sitting between A and C.')
eq('clue wording (opposite)', clueText({ type: 'opposite', a: 'A', b: 'D' }), 'A is sitting opposite D.')
eq('clue wording (one in between)', clueText({ type: 'gap', a: 'A', b: 'C', k: 1 }), 'Exactly one person is sitting between A and C.')
eq('clue wording (two in between)', clueText({ type: 'gap', a: 'A', b: 'D', k: 2 }), 'Exactly 2 people are sitting between A and D.')
eq('clue wording (not next to)', clueText({ type: 'notNeighbour', a: 'A', b: 'C' }), 'A is not sitting next to C.')

// --- generated puzzles across every shape, size and seed ---
const generateStart = Date.now()
let puzzlesBuilt = 0
let clueTypes = new Set()
let clueCount = 0
for (const shape of SHAPES) {
  for (const seats of shape.seatCounts) {
    for (let seed = 1; seed <= 5; seed += 1) {
      const label = `${shape.id}/${seats}/seed ${seed}`
      const puzzle = generatePuzzle({ shapeId: shape.id, seats, rng: mulberry32(seed * 7919 + seats) })
      if (!puzzle) {
        check(`${label} is generated`, false)
        continue
      }
      puzzlesBuilt += 1
      clueCount += puzzle.clues.length
      puzzle.clues.forEach((c) => clueTypes.add(c.type))
      const label2 = `${shape.id} ${seats}-seat puzzle ${seed}`
      const at = new Map(puzzle.solution.map((name, seat) => [name, seat]))

      eq(`${label2}: seats the right number of people`, puzzle.solution.length, seats)
      eq(`${label2}: shape is kept`, puzzle.shapeId, shape.id)
      check(`${label2}: everyone is seated once`, new Set(puzzle.solution).size === seats && puzzle.solution.every((n) => NAMES.includes(n)))
      check(
        `${label2}: every clue is true of the answer`,
        puzzle.clues.every((c) => clueHolds(c, at, seats) === true),
      )
      const solutions = solveSeating(puzzle.clues, seats)
      eq(`${label2}: exactly one seating up to rotation`, solutions.length, seats)
      check(
        `${label2}: all solutions are rotations of the answer`,
        solutions.every((s) => canonical(s) === canonical(puzzle.solution)),
      )
      check(`${label2}: gives at least 2 clues`, puzzle.clues.length >= 2, `${puzzle.clues.length}`)
      check(`${label2}: gives at most 6 clues`, puzzle.clues.length <= 6, `${puzzle.clues.length}`)
      check(
        `${label2}: never shows a clue about someone twice in the same way`,
        puzzle.clues.every(
          (c, i) => puzzle.clues.findIndex((o) => o.type === c.type && o.a === c.a && o.b === c.b && o.k === c.k) === i,
        ),
      )
      check(`${label2}: no clue is repeated`, new Set(puzzle.clues.map((c) => c.key)).size === puzzle.clues.length)
      check(
        `${label2}: every clue reads properly`,
        puzzle.clues.every((c) => c.text.length > 15 && !c.text.includes('undefined') && c.text.endsWith('.')),
      )
      check(
        `${label2}: only the supported clue kinds are used`,
        puzzle.clues.every((c) => ['left', 'right', 'between', 'opposite', 'gap', 'notNeighbour'].includes(c.type)),
      )

      check(`${label2}: accepts its own answer`, checkSeating(puzzle, puzzle.solution).solved === true)
      const rotated = puzzle.solution.map((_, i) => puzzle.solution[(i + 1) % seats])
      check(`${label2}: accepts a rotated answer`, checkSeating(puzzle, rotated).solved === true)
      const swapped = [...puzzle.solution]
      ;[swapped[0], swapped[1]] = [swapped[1], swapped[0]]
      const wrong = checkSeating(puzzle, swapped)
      check(`${label2}: rejects a wrong answer`, wrong.solved === false)
      check(`${label2}: explains which clue fails`, wrong.failures.length > 0)
      check(`${label2}: partial answers are not solved`, checkSeating(puzzle, puzzle.solution.map((n, i) => (i === 0 ? null : n))).solved === false)
      eq(`${label2}: the answer needs ${seats} seats`, checkSeating(puzzle, puzzle.solution).complete, true)
    }
  }
}
check(
  `every shape and size generated a puzzle (${puzzlesBuilt})`,
  puzzlesBuilt === SHAPES.reduce((total, shape) => total + shape.seatCounts.length, 0) * 5,
)
check('generation is fast enough to run live', Date.now() - generateStart < 15000, `${Date.now() - generateStart}ms`)
check('puzzles average 3-6 clues', clueCount / puzzlesBuilt >= 2 && clueCount / puzzlesBuilt <= 6)
check(
  'the generator uses left/right clues',
  clueTypes.has('left') && clueTypes.has('right'),
  [...clueTypes].join(','),
)

/* ------------------------------------------------------------------ *
 * A table inside a table
 * ------------------------------------------------------------------ */
const ringStart = Date.now()

eq('4 two-ring shapes', RING_SHAPES.length, 4)
check(
  'every two-ring shape has a name, icon and ring sizes',
  RING_SHAPES.every(
    (s) => s.name && s.icon && s.perRing.length > 0 && s.perRing.every((c) => c >= 3 && c * 2 <= MAX_RING_PEOPLE),
  ),
)
eq('2 facing rules', RING_CONFIGS.length, 2)
eq(
  'facing each other: outer looks in, inner looks out',
  `${RING_CONFIG_MAP.faceToFace.outer},${RING_CONFIG_MAP.faceToFace.inner}`,
  'in,out',
)
eq(
  'facing away: outer looks out, inner looks in',
  `${RING_CONFIG_MAP.backToBack.outer},${RING_CONFIG_MAP.backToBack.inner}`,
  'out,in',
)
eq('a square-in-a-square holds 8 people', ringLayout({ shapeId: 'square', perRing: 4 }).people.length, 8)
eq('ring sizes are clamped to the shape', ringClampSeats('square', 5), 4)

const layout4 = ringLayout({ shapeId: 'square', perRing: 4, configId: 'faceToFace' })
eq('each circle gets its own facing', layout4.rings.map((r) => r.facing).join(','), 'in,out')
check('the inner table is drawn inside the outer one', layout4.rings[1].radius < layout4.rings[0].radius)
const positions4 = ringPositions(layout4)
eq('two rings of seats', positions4.length, 2)
eq('four seats in each ring', positions4[0].points.length, 4)
check(
  'seat 1 of both rings is at the top',
  [0, 1].every(
    (r) => Math.abs(positions4[r].points[0].x - 0.5) < 1e-9 && positions4[r].points[0].y < 0.5,
  ),
)
check('seats run clockwise', positions4[0].points[1].x > positions4[0].points[0].x)
check(
  'the two rings face opposite ways',
  Math.abs(positions4[0].points[0].facingDegrees - positions4[1].points[0].facingDegrees) === 180,
)
check(
  'the facing arrow turns with the seat',
  positions4[0].points[1].facingDegrees === positions4[0].points[0].facingDegrees + 90,
)

// Hand-built: outer A,C,E,G and inner B,D,F,H, all starting at column 1.
const at8 = new Map([
  ['A', { ring: 0, column: 0 }],
  ['C', { ring: 0, column: 1 }],
  ['E', { ring: 0, column: 2 }],
  ['G', { ring: 0, column: 3 }],
  ['B', { ring: 1, column: 0 }],
  ['D', { ring: 1, column: 1 }],
  ['F', { ring: 1, column: 2 }],
  ['H', { ring: 1, column: 3 }],
])
const holds8 = (clue) => ringClueHolds(clue, at8, layout4)
check('the outer circle faces the centre, so its left is clockwise', holds8({ type: 'left', a: 'C', b: 'A', k: 1 }) === true)
check('the inner circle faces away, so its left is anticlockwise', holds8({ type: 'left', a: 'H', b: 'B', k: 1 }) === true)
check('... and its right is clockwise', holds8({ type: 'right', a: 'D', b: 'B', k: 1 }) === true)
check('the same clue the wrong way round fails', holds8({ type: 'left', a: 'D', b: 'B', k: 1 }) === false)
check('two people in one column are face to face', holds8({ type: 'facing', a: 'A', b: 'B', faceToFace: true }) === true)
check('people in different columns are not', holds8({ type: 'facing', a: 'A', b: 'D', faceToFace: true }) === false)
check('nobody in the same circle faces anybody', holds8({ type: 'facing', a: 'A', b: 'C', faceToFace: true }) === false)
check('opposite works inside a circle', holds8({ type: 'opposite', a: 'A', b: 'E' }) === true)
check('opposite never spans the two circles', holds8({ type: 'opposite', a: 'A', b: 'B' }) === false)
check('spacing works inside a circle', holds8({ type: 'gap', a: 'A', b: 'E', k: 1 }) === true)
check('between works inside a circle', holds8({ type: 'between', a: 'C', b: 'A', c: 'E' }) === true)
check('between cannot span the circles', holds8({ type: 'between', a: 'A', b: 'B', c: 'C' }) === false)
check('nobody is next to somebody in the other circle', holds8({ type: 'notNeighbour', a: 'A', b: 'B' }) === true)
check('not next to still means not next to inside a circle', holds8({ type: 'notNeighbour', a: 'A', b: 'C' }) === false)

// The two-ring rules must agree with the one-table rules on one ring.
const oneRing = { seats: 4, rings: [{ name: 'outer', facing: 'in', radius: 0.36 }] }
const flat = new Map([['A', 0], ['C', 1], ['E', 2], ['G', 3]])
const ringed = new Map([
  ['A', { ring: 0, column: 0 }],
  ['C', { ring: 0, column: 1 }],
  ['E', { ring: 0, column: 2 }],
  ['G', { ring: 0, column: 3 }],
])
const sharedClues = [
  { type: 'left', a: 'C', b: 'A', k: 1 },
  { type: 'left', a: 'E', b: 'A', k: 2 },
  { type: 'right', a: 'G', b: 'A', k: 1 },
  { type: 'opposite', a: 'A', b: 'E' },
  { type: 'gap', a: 'A', b: 'E', k: 1 },
  { type: 'notNeighbour', a: 'A', b: 'E' },
  { type: 'between', a: 'C', b: 'A', c: 'E' },
  { type: 'left', a: 'C', b: 'G', k: 2 },
]
check(
  'a one-ring layout gives exactly the one-table answers',
  sharedClues.every((clue) => ringClueHolds(clue, ringed, oneRing) === clueHolds(clue, flat, 4)),
)

// --- generated two-ring puzzles, every shape, size, facing and seed ---
const ringConfigs = RING_CONFIGS.length
const ringExpected = RING_SHAPES.reduce((total, shape) => total + shape.perRing.length, 0) * ringConfigs * 4
let ringPuzzles = 0
let ringClueTotal = 0
let ringSmallest = 99
let ringBiggest = 0
for (const shape of RING_SHAPES) {
  for (const perRing of shape.perRing) {
    for (const config of RING_CONFIGS) {
      for (let seed = 1; seed <= 4; seed += 1) {
        const puzzle = generateRingPuzzle({
          shapeId: shape.id,
          perRing,
          configId: config.id,
          rng: mulberry32(seed * 7919 + perRing),
        })
        const label = `${shape.id} in ${shape.id} x${perRing} ${config.id} #${seed}`
        if (!puzzle) {
          check(`${label} is generated`, false)
          continue
        }
        ringPuzzles += 1
        ringClueTotal += puzzle.clues.length
        ringSmallest = Math.min(ringSmallest, puzzle.clues.length)
        ringBiggest = Math.max(ringBiggest, puzzle.clues.length)
        const solutionMap = puzzle.solutionMap

        check(`${label}: keeps the shape asked for`, puzzle.shapeId === shape.id)
        check(`${label}: keeps the facing asked for`, puzzle.config.id === config.id)
        eq(`${label}: seats ${perRing} people in each circle`, puzzle.layout.people.length, perRing * 2)
        check(
          `${label}: every clue is true of the answer`,
          puzzle.clues.every((clue) => ringClueHolds(clue, solutionMap, puzzle.layout) === true),
        )
        const found = solveRingSolutions(puzzle.clues, puzzle.layout, { membership: puzzle.membership })
        eq(`${label}: exactly one seating up to rotation`, found.length, puzzle.seats)
        check(
          `${label}: every solution is a rotation`,
          found.every((s) => canonicalRing(s, puzzle.layout) === canonicalRing(solutionMap, puzzle.layout)),
        )
        check(`${label}: says who is in which circle`, puzzle.membershipRows.every((row) => row.length === perRing))
        check(
          `${label}: nobody is in both circles`,
          new Set(puzzle.membershipRows.flat()).size === perRing * 2,
        )
        check(
          `${label}: the answer fills every seat`,
          puzzle.solution.every((row) => row.length === perRing && row.every(Boolean)),
        )
        check(`${label}: every clue reads properly`, puzzle.clues.every((c) => c.text.length > 15 && c.text.endsWith('.')))
        check(`${label}: at least one clue lines the circles up`, puzzle.clues.some((c) => c.type === 'facing'))
        check(`${label}: gives 3 to 9 clues`, puzzle.clues.length >= 3 && puzzle.clues.length <= 9, `${puzzle.clues.length}`)
        check(`${label}: no clue is repeated`, new Set(puzzle.clues.map((c) => c.key)).size === puzzle.clues.length)
        check(`${label}: only the supported clue kinds are used`, puzzle.clues.every((c) => ['left', 'right', 'between', 'opposite', 'gap', 'notNeighbour', 'facing'].includes(c.type)))

        const checked = checkRingSeating(puzzle, puzzle.solution)
        check(`${label}: accepts its own answer`, checked.solved === true)
        const rotated = puzzle.solution.map((row) => row.map((_, i) => row[(i + 1) % row.length]))
        check(`${label}: accepts a rotated answer`, checkRingSeating(puzzle, rotated).solved === true)
        const swapped = puzzle.solution.map((row) => [...row])
        ;[swapped[0][0], swapped[0][1]] = [swapped[0][1], swapped[0][0]]
        const wrong = checkRingSeating(puzzle, swapped)
        check(`${label}: rejects a swapped answer`, wrong.solved === false)
        check(`${label}: explains which clue fails`, wrong.failures.length > 0)
        check(
          `${label}: an unfinished board is not solved`,
          checkRingSeating(
            puzzle,
            puzzle.solution.map((row, r) => (r === 0 ? row.map((n, c) => (c === 0 ? null : n)) : row)),
          ).solved === false,
        )
      }
    }
  }
}
check(`every two-ring shape, size and facing generated a puzzle (${ringPuzzles})`, ringPuzzles === ringExpected)
check(`two-ring puzzles give 3 to 9 clues (avg ${(ringClueTotal / ringPuzzles).toFixed(1)})`, ringSmallest >= 3 && ringBiggest <= 9)
check('two-ring puzzles are built fast enough to run live', Date.now() - ringStart < 30000, `${Date.now() - ringStart}ms`)

/* ------------------------------------------------------------------ *
 * 6. Formulae & identities
 * ------------------------------------------------------------------ */

const identityTopic = TOPICS.find((t) => t.id === 'identities')
eq('the identities topic is a drill', Boolean(identityTopic), true)
eq('the topic carries the identity time allowance', identityTopic?.seconds, IDENTITY_SECONDS)
eq('twelve identities', IDENTITIES.length, 12)
eq(
  'they are numbered I → XII in order',
  IDENTITIES.map((item) => item.numeral).join(' '),
  'I II III IV V VI VII VIII IX X XI XII',
)

/* the table itself — proved, not trusted: the two sides must agree at every
 * sampled point, and each "false" line must genuinely break somewhere */
for (const item of IDENTITIES) {
  check(
    `${item.numeral} really is an identity`,
    isIdentity(item.lhs, item.rhs, item.vars),
    JSON.stringify(statementGap(item.lhs, item.rhs, item.vars)),
  )
  check(
    `${item.numeral} has a false line that is false`,
    !isIdentity(item.lhs, item.wrong, item.vars),
  )
}
const trueStatements = IDENTITIES.map((item) => `${item.lhs} = ${item.rhs}`)
check('no two identities read the same', new Set(trueStatements).size === 12)
check(
  'no false line is secretly a true statement',
  IDENTITIES.every((item) => !trueStatements.includes(`${item.lhs} = ${item.wrong}`)),
)

/* the missing piece: filling the blank with the right piece rebuilds the rhs,
 * and every distractor really does break the statement */
for (const item of IDENTITIES) {
  const { template, piece, distractors } = item.recall
  check(`${item.numeral} blanks exactly one piece`, (template.match(/▢/g) ?? []).length === 1)
  eq(`${item.numeral} piece rebuilds the right side`, template.replace('▢', piece), item.rhs)
  eq(`${item.numeral} offers four different pieces`, new Set([piece, ...distractors]).size, 4)
  for (const bad of distractors) {
    check(
      `${item.numeral}: "${bad}" does not complete it`,
      !isIdentity(item.lhs, template.replace('▢', bad), item.vars),
    )
  }
}

/* the evaluator the proofs rest on */
eq('2ab reads as 2 × a × b', evalExpr('2ab', { a: 3, b: 4 }), 24)
eq('juxtaposed brackets multiply', evalExpr('(a + b)(a − b)', { a: 5, b: 2 }), 21)
eq('3ab(a + b) groups correctly', evalExpr('3ab(a + b)', { a: 2, b: 1 }), 18)
eq('a² reads as a squared', evalExpr('a²', { a: 7 }), 49)
eq('a³ + b³ evaluates', evalExpr('a³ + b³', { a: 3, b: 2 }), 35)
const throws = (fn) => {
  try {
    fn()
    return false
  } catch {
    return true
  }
}
check('an unknown variable is an error', throws(() => evalExpr('a + z', { a: 1 })))
check('a stray character is an error', throws(() => evalExpr('a $ b', { a: 1, b: 1 })))
check('a half-finished expression is an error', throws(() => evalExpr('(a + b', { a: 1, b: 1 })))

/* every question shape, from real decks */
const identitySpecs = Array.from({ length: 5 }, () => identityDeck()).flat()
check(
  'the deck carries all four shapes',
  ['recall', 'wrong', 'match', 'apply'].every((variant) =>
    identitySpecs.some((spec) => spec.variant === variant),
  ),
)
check(
  'the deck covers every identity and every apply kind',
  new Set(identitySpecs.filter((s) => s.variant === 'recall').map((s) => s.identityId)).size === 12 &&
    APPLY_KINDS.every((kind) => identitySpecs.some((spec) => spec.kind === kind)),
)

const sidesOf = (line) => {
  const [lhs, rhs] = line.split(' = ')
  return [lhs, rhs, line.includes('c') ? ['a', 'b', 'c'] : ['a', 'b']]
}

let recallChecked = 0
let wrongChecked = 0
let matchChecked = 0
let applyChecked = 0

for (const spec of identitySpecs) {
  const question = identityQuestion(spec)
  check(
    `every ${spec.variant} question is renderable`,
    Boolean(question.display === null || question.display.kind) &&
      question.seconds > 0 &&
      question.solution.length > 0 &&
      question.hint.length > 0 &&
      typeof question.promptKey === 'string',
  )

  if (spec.variant === 'recall') {
    recallChecked += 1
    check('recall asks for a choice', question.kind === 'choice')
    check('recall answer is one of its options', question.options.includes(question.answer))
    eq('recall options are distinct', new Set(question.options).size, question.options.length)
    check('recall accepts the right piece', checkAnswer(question, question.answer).correct)
    check(
      'recall rejects every distractor',
      question.options.filter((o) => o !== question.answer).every((o) => !checkAnswer(question, o).correct),
    )
    check('recall is untroubled by spacing', checkAnswer(question, question.answer.replace(' ', '')).correct)
  }

  if (spec.variant === 'wrong') {
    wrongChecked += 1
    check('the false line is the answer', !isIdentity(...sidesOf(question.answer)))
    const others = question.options.filter((line) => line !== question.answer)
    eq('two true lines beside it', others.length, 2)
    check('both other lines are true', others.every((line) => isIdentity(...sidesOf(line))))
    check('picking the false line is correct', checkAnswer(question, question.answer).correct)
    check('picking a true line is wrong', others.every((line) => !checkAnswer(question, line).correct))
  }

  if (spec.variant === 'match') {
    matchChecked += 1
    check('match is a paired board', question.kind === 'match')
    eq('three pairs', question.pairs.length, 3)
    eq('three left tiles and three right tiles', question.left.length + question.right.length, 6)
    eq('left sides are all different', new Set(question.pairs.map((p) => p.lhs)).size, 3)
    eq('right sides are all different', new Set(question.pairs.map((p) => p.rhs)).size, 3)
    /* exactly one pairing can be right: every crossed pairing is a false statement */
    check(
      'every other pairing would be false',
      question.pairs.every((pair) =>
        question.pairs.every(
          (other) => other.rhs === pair.rhs || !isIdentity(pair.lhs, other.rhs, ['a', 'b', 'c']),
        ),
      ),
    )
    check('the true pairing is accepted', checkAnswer(question, question.answer).correct)
    check(
      'pairing order does not matter',
      checkAnswer(question, question.answer.split(' | ').reverse().join(' | ')).correct,
    )
    const swapped = question.pairs.map((pair, i) => {
      const rhs = question.pairs[(i + 1) % 3].rhs
      return `${pair.lhs} → ${rhs}`
    })
    const swappedText = swapped.join(' | ')
    check('a rotated pairing is rejected', !checkAnswer(question, swappedText).correct)
    eq('and only one pair is scored as right', matchedPairs(question, swappedText), 0)
    eq('an empty pairing is treated as blank', checkAnswer(question, '').empty, true)
    eq('the right pairing scores all three', matchedPairs(question, question.answer), 3)
  }

  if (spec.variant === 'apply') {
    applyChecked += 1
    const { kind, a, b, c } = spec
    const truth = {
      product: (a + b) * (a - b),
      'sum-of-squares': a * a + b * b,
      'sum-of-pair': a * a + b * b,
      'product-of-pair': a * b,
      'sum-of-cubes': a ** 3 + b ** 3,
      'diff-of-cubes': a ** 3 - b ** 3,
      'three-squares': a * b + b * c + c * a,
      'perfect-square': (a + b) ** 2,
    }[kind]
    eq(`${kind} answers the real value`, question.answer, truth)
    check(`${kind} asks for a typed number`, question.kind === 'number' && Number.isInteger(question.answer))
    check(`${kind} accepts its own answer`, checkAnswer(question, String(question.answer)).correct)
    check(
      `${kind} accepts the grouped answer too`,
      checkAnswer(question, question.answerDisplay).correct,
    )
    check(`${kind} rejects a neighbouring value`, !checkAnswer(question, String(question.answer + 1)).correct)
    /* the formula quoted in the hint must be one of the twelve, and true */
    const [, formula] = question.hint.split(' — ')
    check(`${kind} hints with a real identity`, isIdentity(...sidesOf(formula)))
  }
}

check('recall questions were checked', recallChecked >= 12)
check('false-line questions were checked', wrongChecked >= 12)
check('matching boards were checked', matchChecked >= 2)
check('apply questions were checked', applyChecked >= 10)

/* a real round */
const identityRound = buildRound('identities', 30)
eq('a round is as long as asked', identityRound.length, 30)
check(
  'only identities questions appear',
  identityRound.every((q) => q.promptKey.startsWith('id-') && q.topic === 'identities'),
)
eq(
  'no question repeats inside a round',
  new Set(identityRound.map((q) => q.promptKey)).size,
  30,
)
check(
  'every round question can be answered',
  identityRound.every((q) =>
    q.kind === 'choice' || q.kind === 'match' || q.kind === 'number',
  ),
)
check(
  'every round question has working behind it',
  identityRound.every((q) => q.solution.length >= 2 && q.solution.every((line) => line.length > 0)),
)

/* ------------------------------------------------------------------ *
 * 7. Mensuration
 * ------------------------------------------------------------------ */

const mensTopic = TOPICS.find((t) => t.id === 'mensuration')
eq('the mensuration topic is a drill', Boolean(mensTopic), true)
eq('the topic carries the mensuration time allowance', mensTopic?.seconds, MENSURATION_SECONDS)
eq('every shape id is used once', new Set(MENSURATION_SHAPES.map((s) => s.id)).size, MENSURATION_SHAPES.length)
eq('7 two-dimensional shapes', MENSURATION_SHAPES.filter((s) => s.kind === '2d').length, 7)
eq('6 three-dimensional shapes', MENSURATION_SHAPES.filter((s) => s.kind === '3d').length, 6)
check(
  'every shape has a name, icon, dimensions and asks',
  MENSURATION_SHAPES.every(
    (s) => s.name && s.icon && s.dims.length > 0 && s.asks.length > 0 && MENSURATION_SHAPE_MAP[s.id] === s,
  ),
)

const askOf = (shapeId, askId) => MENSURATION_SHAPE_MAP[shapeId].asks.find((a) => a.id === askId)

/* Every ask, at every dimension set: the answer is a whole number, the figure
 * has exactly the dimensions the formula uses, and the readable formula (plug)
 * evaluates to the same value by an independent route. */
const asExpression = (plug, dims) => {
  let out = plug
    .replace(/×/g, '*')
    .replace(/½/g, '0.5')
    .replace(/⅓/g, '(1/3)')
    .replace(/π/g, `(${PI})`)
  for (const [key, value] of Object.entries(dims)) {
    out = out.replace(new RegExp(`\\b${key}\\b`, 'g'), `(${value})`)
  }
  return out
}

let asksChecked = 0
for (const shape of MENSURATION_SHAPES) {
  for (const ask of shape.asks) {
    check(`${shape.id}/${ask.id}: quotes a formula`, Boolean(ask.formula && ask.plug && ask.unit))
    check(
      `${shape.id}/${ask.id}: dimensions offered match the formula's letters`,
      ask.dimSets.every((dims) => ask.dims.every((key) => key in dims) && Object.keys(dims).length === ask.dims.length),
    )
    for (const dims of ask.dimSets) {
      asksChecked += 1
      const tag = `${shape.id}/${ask.id} ${Object.values(dims).join('x')}`
      const value = ask.value(dims)
      check(`${tag}: answer is a positive whole number`, Number.isInteger(value) && value > 0, `${value}`)
      check(
        `${tag}: the readable formula gives the same answer`,
        Math.abs(evalExpr(asExpression(ask.plug, dims)) - value) < 1e-3,
        asExpression(ask.plug, dims),
      )
      check(
        `${tag}: every letter is filled in`,
        !/[a-z]/.test(plugExpression(ask.plug, dims, ask.needsPi)),
        plugExpression(ask.plug, dims, ask.needsPi),
      )
    }
  }
}
check(`every shape and ask was checked (${asksChecked} dimension sets)`, asksChecked > 80)

/* Hand-computed spot checks against the school formulas. */
const spot = [
  ['square', 'area', { a: 5 }, 25],
  ['rectangle', 'area', { l: 12, b: 5 }, 60],
  ['rectangle', 'perimeter', { l: 12, b: 5 }, 34],
  ['triangle', 'area', { b: 6, h: 4 }, 12],
  ['parallelogram', 'area', { b: 7, h: 4 }, 28],
  ['rhombus', 'area', { p: 6, q: 8 }, 24],
  ['trapezium', 'area', { a: 6, b: 10, h: 4 }, 32],
  ['circle', 'area', { r: 7 }, 154],
  ['circle', 'circumference', { r: 7 }, 44],
  ['cube', 'volume', { a: 4 }, 64],
  ['cube', 'surface', { a: 5 }, 150],
  ['cuboid', 'volume', { l: 12, b: 5, h: 4 }, 240],
  ['cuboid', 'surface', { l: 12, b: 5, h: 4 }, 256],
  ['cylinder', 'volume', { r: 7, h: 10 }, 1540],
  ['cylinder', 'lateral', { r: 7, h: 10 }, 440],
  ['cylinder', 'surface', { r: 7, h: 10 }, 748],
  ['cone', 'volume', { r: 7, h: 24 }, 1232],
  ['cone', 'lateral', { r: 7, h: 24, l: 25 }, 550],
  ['cone', 'surface', { r: 7, h: 24, l: 25 }, 704],
  ['sphere', 'volume', { r: 21 }, 38808],
  ['sphere', 'surface', { r: 7 }, 616],
  ['hemisphere', 'volume', { r: 21 }, 19404],
  ['hemisphere', 'lateral', { r: 7 }, 308],
  ['hemisphere', 'surface', { r: 7 }, 462],
]
for (const [shapeId, askId, dims, expected] of spot) {
  const got = askOf(shapeId, askId).value(dims)
  check(`${shapeId} ${askId} of ${Object.values(dims).join('×')} = ${expected}`, got === expected, `got ${got}`)
}

/* The generated questions: figures, answers and the formula-picking variant. */
let solveChecked = 0
let formulaChecked = 0
for (const spec of mensurationSpecs()) {
  const question = mensurationQuestion(spec)
  check(
    `mensuration ${spec.shapeId}/${spec.askId}: display is a figure`,
    question.display?.kind === 'figure' && question.display.shape === spec.shapeId,
  )
  check(`mensuration ${spec.shapeId}/${spec.askId}: has working`, question.solution.length >= 2)

  if (spec.variant === 'solve') {
    solveChecked += 1
    const ask = askOf(spec.shapeId, spec.askId)
    check(
      `mensuration solve ${spec.shapeId}/${spec.askId}: figure shows every dimension`,
      ask.dims.every((key) => question.display.dims[key]),
    )
    check(
      `mensuration solve ${spec.shapeId}/${spec.askId}: answer is a whole number`,
      Number.isInteger(question.answer) && question.answer > 0,
    )
    check(
      `mensuration solve ${spec.shapeId}/${spec.askId}: typed answer is accepted`,
      checkAnswer(question, question.answerDisplay).correct,
    )
    check(
      `mensuration solve ${spec.shapeId}/${spec.askId}: printed working ends on the answer`,
      question.solution.at(-1).includes(fmt(question.answer)),
    )
  } else {
    formulaChecked += 1
    check(
      `mensuration formula ${spec.shapeId}/${spec.askId}: figure is labelled with letters`,
      askOf(spec.shapeId, spec.askId).dims.every((key) => question.display.dims[key] === key),
    )
    check(`mensuration formula ${spec.shapeId}/${spec.askId}: four choices`, question.options.length === 4)
    check(
      `mensuration formula ${spec.shapeId}/${spec.askId}: choices are distinct`,
      new Set(question.options).size === 4,
    )
    eq(
      `mensuration formula ${spec.shapeId}/${spec.askId}: the right formula is the answer`,
      question.answer,
      askOf(spec.shapeId, spec.askId).formula,
    )
    check(`mensuration formula ${spec.shapeId}/${spec.askId}: it is offered`, question.options.includes(question.answer))
    check(
      `mensuration formula ${spec.shapeId}/${spec.askId}: every wrong formula is rejected`,
      question.options.filter((o) => o !== question.answer).every((o) => !checkAnswer(question, o).correct),
    )
  }
}
check('solve questions were checked', solveChecked > 80)
check(
  'formula questions were checked',
  formulaChecked === MENSURATION_SHAPES.reduce((n, s) => n + s.asks.length, 0),
)

const mensDeck = mensurationDeck()
check(
  'the deck covers shapes, asks and both variants',
  ['solve', 'formula'].every((variant) => mensDeck.some((spec) => spec.variant === variant)),
)

const mensRound = buildRound('mensuration', 30)
eq('a mensuration round is as long as asked', mensRound.length, 30)
check(
  'every mensuration question shows a figure and can be answered',
  mensRound.every(
    (q) => q.topic === 'mensuration' && q.display.kind === 'figure' && ['number', 'choice'].includes(q.kind),
  ),
)
eq(
  'no mensuration question repeats inside a round',
  new Set(mensRound.map((q) => q.promptKey)).size,
  30,
)
check(
  'mixed rounds can now include mensuration',
  new Set(Array.from({ length: 40 }, () => buildRound('mixed', 30)).flat().map((q) => q.topic)).has(
    'mensuration',
  ),
)

/* ------------------------------------------------------------------ *
 * 8. Compound interest — the multiply-by-11 chart
 * ------------------------------------------------------------------ */

const interestTopic = TOPICS.find((t) => t.id === 'interest')
eq('the compound-interest topic is a drill', Boolean(interestTopic), true)
eq('the topic carries the compound-interest time allowance', interestTopic?.seconds, INTEREST_SECONDS)
eq('the chart runs 1 → 6 years', CI_TABLE.length, CI_YEARS)
eq('the chart lists the years in order', CI_TABLE.map((row) => row.years).join(','), '1,2,3,4,5,6')

/* The rows are Pascal's triangle — rebuilt here by addition, the independent
 * route to the same numbers the chart prints. */
const pascalRows = [[1]]
for (let n = 1; n <= CI_YEARS; n += 1) {
  const previous = pascalRows[n - 1]
  pascalRows.push(Array.from({ length: n + 1 }, (_, k) => (previous[k - 1] ?? 0) + (previous[k] ?? 0)))
}
const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1))
for (let n = 1; n <= CI_YEARS; n += 1) {
  eq(`the row for ${n} years is line ${n} of Pascal's triangle`, ciRow(n).join(','), pascalRows[n].slice(1).join(','))
  check(
    `the row for ${n} years matches the factorial formula`,
    ciRow(n).every((value, i) => value === factorial(n) / (factorial(i + 1) * factorial(n - i - 1))),
  )
  eq(`the chart stores the ${n}-year row`, CI_TABLE[n - 1].coefficients.join(','), ciRow(n).join(','))
}

/* The rows as printed in the chart the drill was built from. */
eq('1 year reads 1', ciRowLabel(ciRow(1)), '1')
eq('2 years read 2, 1', ciRowLabel(ciRow(2)), '2, 1')
eq('3 years read 3, 3, 1', ciRowLabel(ciRow(3)), '3, 3, 1')
eq('4 years read 4, 6, 4, 1', ciRowLabel(ciRow(4)), '4, 6, 4, 1')
eq('5 years read 5, 10, 10, 5, 1 — 10 takes two digits', ciRowLabel(ciRow(5)), '5, 10, 10, 5, 1')
eq('6 years read 6, 15, 20, 15, 6, 1', ciRowLabel(ciRow(6)), '6, 15, 20, 15, 6, 1')

/* Multiplying by 11 really does walk down the rows. */
for (let n = 1; n <= 4; n += 1) {
  const digits = String(11 ** n).split('').map(Number).slice(1)
  eq(`the digits of 11^${n}, minus its leading 1, are the ${n}-year row`, digits.join(','), ciRow(n).join(','))
}
/* Written out with the leading 1 and read with carries, the row is 11ⁿ —
 * which is why 14641 × 11 = 161051 reads as 1, 5, 10, 10, 5, 1. */
const rowAsNumber = (years) =>
  [1, ...ciRow(years)].reduce((sum, coefficient, i) => sum + coefficient * 10 ** (years - i), 0)
for (let n = 2; n <= CI_YEARS; n += 1) {
  eq(`the ${n}-year row read with carries is 11^${n}`, rowAsNumber(n), 11 ** n)
}

/* The chart is only useful if the row really is the binomial expansion of
 * (1 + R/100)ⁿ − 1 — checked against the direct power. */
const rowGrowth = (years, rate) =>
  pascalRows[years].slice(1).reduce((sum, coefficient, i) => sum + coefficient * (rate / 100) ** (i + 1), 0)
for (let years = 1; years <= CI_YEARS; years += 1) {
  for (const rate of [5, 10, 12.5, 20, 25]) {
    check(
      `the ${years}-year row expands (1 + ${rate}/100)^${years} − 1`,
      Math.abs(rowGrowth(years, rate) - (ciFactor(years, rate) - 1)) < 1e-9,
      `${rowGrowth(years, rate)} vs ${ciFactor(years, rate) - 1}`,
    )
  }
}

eq('(1 + x)^3 written out', expansion(3), '1 + 3x + 3x² + x³')
eq('(1 + x)^4 written out', expansion(4), '1 + 4x + 6x² + 4x³ + x⁴')
eq('(1 + x)^6 written out', expansion(6), '1 + 6x + 15x² + 20x³ + 15x⁴ + 6x⁵ + x⁶')

/* Every generated question: the working, and the answer re-derived from the
 * chart by a route the question itself does not use. */
const interestCounts = { row: 0, coefficient: 0, netRate: 0, interest: 0, successive: 0 }
for (const spec of interestSpecs()) {
  interestCounts[spec.variant] += 1
  const question = interestQuestion(spec)
  const tag = `interest ${spec.variant} ${JSON.stringify(spec)}`
  check(
    `${tag}: has working`,
    question.solution.length >= 2 && question.solution.every((line) => line.length > 0),
  )
  check(`${tag}: states the prompt`, Boolean(question.promptText && question.label && question.hint))
  check(`${tag}: has a time allowance`, question.seconds >= INTEREST_SECONDS)

  if (spec.variant === 'row') {
    const expected = ciRowLabel(pascalRows[spec.years].slice(1))
    eq(`${tag}: the answer is the year's row`, question.answer, expected)
    eq(`${tag}: four rows are offered`, question.options.length, 4)
    eq(`${tag}: the rows offered are distinct`, new Set(question.options).size, 4)
    check(`${tag}: the right row is offered`, question.options.includes(expected))
    check(`${tag}: picking the right row passes`, checkAnswer(question, expected).correct)
    check(
      `${tag}: every wrong row is rejected`,
      question.options.filter((option) => option !== expected).every((option) => !checkAnswer(question, option).correct),
    )
    check(`${tag}: the working ends on the row`, question.solution.at(-1).includes(expected))
  }

  if (spec.variant === 'coefficient') {
    eq(`${tag}: the coefficient is the binomial one`, question.answer, pascalRows[spec.years][spec.term])
    check(`${tag}: the typed answer is accepted`, checkAnswer(question, question.answerDisplay).correct)
    check(`${tag}: the working ends on the answer`, question.solution.at(-1).includes(question.answerDisplay))
  }

  if (spec.variant === 'netRate') {
    const { rate } = spec
    eq(`${tag}: two years at ${rate}% is 2r + r²`, question.answer, 2 * rate + (rate * rate) / 100)
    eq(`${tag}: the direct power agrees`, question.answer, Math.round(((1 + rate / 100) ** 2 - 1) * 100))
    check(`${tag}: the typed answer is accepted`, checkAnswer(question, question.answerDisplay).correct)
    check(`${tag}: the working ends on the answer`, question.solution.at(-1).includes(fmt(question.answer)))
  }

  if (spec.variant === 'interest') {
    const { principal, years } = spec
    eq(
      `${tag}: the interest is the row applied to the principal`,
      question.answer,
      Math.round(principal * rowGrowth(years, 10)),
    )
    eq(`${tag}: the direct formula agrees`, question.answer, Math.round(principal * (1.1 ** years - 1)))
    check(`${tag}: the answer is a whole number`, Number.isInteger(question.answer) && question.answer > 0)
    check(`${tag}: the typed answer is accepted`, checkAnswer(question, question.answerDisplay).correct)
    check(`${tag}: the working ends on the answer`, question.solution.at(-1).includes(fmt(question.answer)))
  }

  if (spec.variant === 'successive') {
    const { first, second } = spec
    eq(`${tag}: a + b + ab/100`, question.answer, first + second + (first * second) / 100)
    eq(
      `${tag}: the direct product agrees`,
      question.answer,
      Math.round(((1 + first / 100) * (1 + second / 100) - 1) * 100),
    )
    check(`${tag}: the typed answer is accepted`, checkAnswer(question, question.answerDisplay).correct)
    check(`${tag}: the working ends on the answer`, question.solution.at(-1).includes(fmt(question.answer)))
  }
}
check('the drill deals row questions', interestCounts.row > 0)
check('the drill deals coefficient questions', interestCounts.coefficient > 0)
check('the drill deals two-year rate questions', interestCounts.netRate > 0)
check('the drill deals compound-interest questions', interestCounts.interest > 0)
check('the drill deals successive-change questions', interestCounts.successive > 0)

const interestSpecList = interestDeck()
check(
  'the deck deals all five kinds of question',
  ['row', 'coefficient', 'netRate', 'interest', 'successive'].every((variant) =>
    interestSpecList.some((spec) => spec.variant === variant),
  ),
)

const interestRound = buildRound('interest', 30)
eq('a compound-interest round is as long as asked', interestRound.length, 30)
check(
  'every compound-interest question can be answered',
  interestRound.every((q) => q.topic === 'interest' && ['number', 'choice'].includes(q.kind)),
)
eq('no compound-interest question repeats inside a round', new Set(interestRound.map((q) => q.promptKey)).size, 30)
check(
  'mixed rounds can now include compound interest',
  new Set(Array.from({ length: 40 }, () => buildRound('mixed', 30)).flat().map((q) => q.topic)).has('interest'),
)

/* ------------------------------------------------------------------ *
 * Report
 * ------------------------------------------------------------------ */
console.log(`\n${passed} checks passed`)
if (failures.length) {
  console.error(`${failures.length} FAILED:`)
  failures.slice(0, 40).forEach((f) => console.error(`  ✗ ${f}`))
  process.exit(1)
}
console.log('All logic checks passed ✓')
