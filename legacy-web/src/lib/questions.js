/**
 * Question generation.
 *
 * Each topic builds a shuffled "deck" of specs; a spec is turned into a
 * Question the UI can render. Everything is derived from the reference tables
 * so the drills always stay inside the ranges the student is meant to memorise.
 */

import {
  CUBES,
  DIVISIBILITY_RULES,
  PERCENTAGE_CHART,
  POWER_TABLE,
  PRIMES,
  PRIME_LIMIT,
  RULE_BY_DIVISOR,
  SQUARES,
  factorOf,
  isPrime,
} from '../data/tables.js'
import { explainDivisibility } from './divisibility.js'
import { fmt } from './format.js'
import { IDENTITY_SECONDS, identityDeck, identityQuestion } from './identities.js'
import { INTEREST_SECONDS, interestDeck, interestQuestion } from './interest.js'
import { MENSURATION_SECONDS, mensurationDeck, mensurationQuestion } from './mensuration.js'

const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1))

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export const TOPICS = [
  {
    id: 'squares',
    name: 'Square Roots',
    icon: '√',
    blurb: 'Perfect squares and their roots, 1 → 50',
    seconds: 6,
    accent: 'sky',
  },
  {
    id: 'cubes',
    name: 'Cube Roots',
    icon: '∛',
    blurb: 'Perfect cubes and their roots, 1 → 30',
    seconds: 8,
    accent: 'violet',
  },
  {
    id: 'percentage',
    name: 'Percentage',
    icon: '%',
    blurb: 'Percentage → fraction (33.33% = 1/3, 25% = 1/4 …)',
    seconds: 10,
    accent: 'amber',
  },
  {
    id: 'primes',
    name: 'Prime Numbers',
    icon: '♠',
    blurb: 'Spotting primes from 1 → 100',
    seconds: 8,
    accent: 'emerald',
  },
  {
    id: 'divisibility',
    name: 'Divisibility Rules',
    icon: '÷',
    blurb: 'Rules for 2 → 25, cheatsheet style',
    seconds: 12,
    accent: 'rose',
  },
  {
    id: 'powers',
    name: 'Powers',
    icon: 'xⁿ',
    blurb: '2ⁿ to 9ⁿ — the powers you must know',
    seconds: 8,
    accent: 'orange',
  },
  {
    id: 'identities',
    name: 'Formulae & Identities',
    icon: '≡',
    blurb: 'The 12 algebraic identities — recall, spot, match, apply',
    seconds: IDENTITY_SECONDS,
    accent: 'teal',
  },
  {
    id: 'mensuration',
    name: 'Mensuration',
    icon: '▦',
    blurb: 'Area, perimeter & volume of 2D and 3D shapes — the figure is given',
    seconds: MENSURATION_SECONDS,
    accent: 'lime',
  },
  {
    id: 'interest',
    name: 'Compound Interest',
    icon: '↗',
    blurb: 'The multiply-by-11 chart — rows of coefficients for 1 to 6 years',
    seconds: INTEREST_SECONDS,
    accent: 'cyan',
  },
  {
    id: 'mixed',
    name: 'Mixed Challenge',
    icon: '⚡',
    blurb: 'Everything, shuffled together',
    seconds: 9,
    accent: 'indigo',
  },
]

export const TOPIC_MAP = Object.fromEntries(TOPICS.map((t) => [t.id, t]))

/* ------------------------------------------------------------------ *
 * Decks
 * ------------------------------------------------------------------ */

const squaresDeck = () =>
  shuffle(
    SQUARES.map(({ n, value }) => ({
      topic: 'squares',
      variant: Math.random() < 0.65 ? 'root' : 'square',
      n,
      value,
    })),
  )

const cubesDeck = () =>
  shuffle(
    CUBES.map(({ n, value }) => ({
      topic: 'cubes',
      variant: Math.random() < 0.65 ? 'root' : 'cube',
      n,
      value,
    })),
  )

/** Every percentage question shows a percentage and expects the fraction. */
const percentageDeck = () =>
  shuffle(PERCENTAGE_CHART.map((entry) => ({ topic: 'percentage', entry })))

const TRICKY_COMPOSITES = [
  1, 49, 77, 91, 87, 51, 57, 33, 39, 65, 85, 95, 63, 81, 27, 21, 15, 25, 35, 45, 55, 69, 75, 93, 99,
]

const primesDeck = () =>
  shuffle([
    ...TRICKY_COMPOSITES.map((n) => ({ topic: 'primes', variant: 'isPrime', n })),
    ...PRIMES.map((n) => ({ topic: 'primes', variant: 'isPrime', n })),
    ...shuffle(Array.from({ length: 95 }, (_, i) => i + 1))
      .slice(0, 14)
      .map((n) => ({ topic: 'primes', variant: 'next', n })),
    { topic: 'primes', variant: 'largestBelow' },
    ...shuffle([12, 20, 30, 40, 50, 60, 70, 80, 90]).map((n) => ({
      topic: 'primes',
      variant: 'smallestAbove',
      n,
    })),
    { topic: 'primes', variant: 'howMany' },
  ])

const divisibilityDeck = () =>
  shuffle(
    DIVISIBILITY_RULES.flatMap(({ d }) => [
      { topic: 'divisibility', d, variant: 'check' },
      { topic: 'divisibility', d, variant: 'check' },
      { topic: 'divisibility', d, variant: 'quotient' },
    ]),
  )

const powersDeck = () =>
  shuffle(
    POWER_TABLE.flatMap(({ base, rows }) =>
      rows.map(({ exp, value }) => {
        const roll = Math.random()
        const exhaust = exp === 1
        const variant = roll < 0.62 || exhaust ? 'power' : roll < 0.82 ? 'exponent' : 'base'
        return { topic: 'powers', variant, base, exp, value }
      }),
    ),
  )

const DECKS = {
  squares: squaresDeck,
  identities: identityDeck,
  cubes: cubesDeck,
  percentage: percentageDeck,
  primes: primesDeck,
  divisibility: divisibilityDeck,
  powers: powersDeck,
  mensuration: mensurationDeck,
  interest: interestDeck,
}

/** Deck for a topic id, including the shuffled combination for `mixed`. */
function deckFor(topicId) {
  if (topicId === 'mixed') {
    return shuffle(Object.values(DECKS).flatMap((build) => build()))
  }
  return DECKS[topicId]()
}

/* ------------------------------------------------------------------ *
 * Builders
 * ------------------------------------------------------------------ */

const secondsFor = (topicId) => TOPIC_MAP[topicId].seconds

function squaresQuestion(spec) {
  const { n, value, variant } = spec
  if (variant === 'root') {
    return {
      label: 'Square root',
      display: { kind: 'plain', text: `√${fmt(value)}` },
      promptText: `What is the square root of ${fmt(value)}?`,
      kind: 'number',
      answer: n,
      answerDisplay: String(n),
      promptKey: `sq-root-${value}`,
      inputHint: 'the whole number',
      hint: 'Which number multiplied by itself gives this?',
      solution: [`${fmt(value)} = ${n} × ${n}`, `√${fmt(value)} = ${n}`],
      seconds: secondsFor('squares'),
    }
  }
  return {
    label: 'Square',
    display: { kind: 'plain', text: `${n}²` },
    promptText: `What is ${n} squared?`,
    kind: 'number',
    answer: value,
    answerDisplay: fmt(value),
    promptKey: `sq-value-${n}`,
    inputHint: 'the square',
    hint: `${n} × ${n}`,
    solution: [`${n} × ${n} = ${fmt(value)}`],
    seconds: secondsFor('squares'),
  }
}

function cubesQuestion(spec) {
  const { n, value, variant } = spec
  if (variant === 'root') {
    return {
      label: 'Cube root',
      display: { kind: 'plain', text: `∛${fmt(value)}` },
      promptText: `What is the cube root of ${fmt(value)}?`,
      kind: 'number',
      answer: n,
      answerDisplay: String(n),
      promptKey: `cube-root-${value}`,
      inputHint: 'the whole number',
      hint: 'Which number multiplied by itself three times gives this?',
      solution: [`${fmt(value)} = ${n} × ${n} × ${n}`, `∛${fmt(value)} = ${n}`],
      seconds: secondsFor('cubes'),
    }
  }
  return {
    label: 'Cube',
    display: { kind: 'plain', text: `${n}³` },
    promptText: `What is ${n} cubed?`,
    kind: 'number',
    answer: value,
    answerDisplay: fmt(value),
    promptKey: `cube-value-${n}`,
    inputHint: 'the cube',
    hint: `${n} × ${n} × ${n}`,
    solution: [`${n} × ${n} × ${n} = ${fmt(value)}`],
    seconds: secondsFor('cubes'),
  }
}

function percentageQuestion(spec) {
  const { entry } = spec
  const { num, den, reduced, percent, percentLabel, mixedLabel, repeating } = entry

  // 100% is naturally answered with "1", so it does not demand a fraction form.
  const needsFraction = den !== 1

  return {
    label: 'Percentage → Fraction',
    display: { kind: 'plain', text: percentLabel },
    promptText: `Write ${percentLabel} as a fraction.`,
    kind: 'number',
    answer: num / den,
    answerDisplay: reduced,
    requireFraction: needsFraction,
    tolerance: 1e-9,
    promptKey: `pct-frac-${num}/${den}`,
    inputHint: needsFraction ? 'e.g. 1/3' : 'the whole number',
    hint: 'Percent means "out of 100" — simplify and you land on a fraction from the chart.',
    solution: repeating
      ? [
          `${percentLabel} = ${fmt(percent)}/100 ≈ ${reduced}`,
          `Exact form on the chart: ${mixedLabel} → ${reduced}`,
        ]
      : [
          `${percentLabel} = ${fmt(percent)}/100 = ${reduced}`,
          `Check: ${reduced} × 100 = ${percentLabel}`,
        ],
    seconds: secondsFor('percentage'),
  }
}

function primesQuestion(spec) {
  const topic = TOPIC_MAP.primes
  const seconds = topic.seconds

  if (spec.variant === 'isPrime') {
    const { n } = spec
    const prime = isPrime(n)
    const factor = prime ? null : factorOf(n)
    return {
      label: 'Prime number?',
      display: { kind: 'plain', text: `${fmt(n)}` },
      promptText: `Is ${fmt(n)} a prime number?`,
      kind: 'yesno',
      answer: prime ? 'yes' : 'no',
      answerDisplay: prime ? 'Yes — it is prime' : 'No — it is composite',
      promptKey: `prime-check-${n}`,
      inputHint: 'yes / no',
      hint: 'Test primes up to the square root only: 2, 3, 5, 7 …',
      solution: prime
        ? [`No prime up to √${n} (≈ ${Math.floor(Math.sqrt(n))}) divides ${fmt(n)}.`, `${fmt(n)} is prime.`]
        : n === 1
          ? ['1 has only one factor — itself.', '1 is neither prime nor composite.']
          : [`${fmt(n)} ÷ ${factor} = ${fmt(n / factor)}`, `So ${fmt(n)} = ${factor} × ${fmt(n / factor)} → composite.`],
      seconds,
    }
  }

  if (spec.variant === 'next') {
    const { n } = spec
    const next = PRIMES.find((p) => p > n)
    return {
      label: 'Next prime',
      display: { kind: 'plain', text: `after ${fmt(n)}` },
      promptText: `What is the next prime number after ${fmt(n)}?`,
      kind: 'number',
      answer: next,
      answerDisplay: String(next),
      promptKey: `prime-next-${n}`,
      inputHint: 'the prime number',
      hint: 'Check the odd numbers above it: 3, 7, 11, 13, 17, 19, 23, 29 …',
      solution: [`The primes just above ${fmt(n)} are ${PRIMES.filter((p) => p > n).slice(0, 3).map(fmt).join(', ')}`, `Answer: ${next}`],
      seconds,
    }
  }

  if (spec.variant === 'largestBelow') {
    const answer = PRIMES.filter((p) => p < 100).at(-1)
    return {
      label: 'Prime hunt',
      display: { kind: 'plain', text: 'largest prime < 100' },
      promptText: 'What is the largest prime number below 100?',
      kind: 'number',
      answer,
      answerDisplay: String(answer),
      promptKey: 'prime-largest-below-100',
      inputHint: 'the prime number',
      hint: '99 and 98 are composite — look at 97.',
      solution: ['99 = 9 × 11, 98 is even → composite.', `Answer: ${answer}`],
      seconds,
    }
  }

  if (spec.variant === 'smallestAbove') {
    const { n } = spec
    const answer = PRIMES.find((p) => p > n)
    return {
      label: 'Prime hunt',
      display: { kind: 'plain', text: `first prime > ${fmt(n)}` },
      promptText: `What is the smallest prime number greater than ${fmt(n)}?`,
      kind: 'number',
      answer,
      answerDisplay: String(answer),
      promptKey: `prime-smallest-above-${n}`,
      inputHint: 'the prime number',
      hint: 'Odd numbers ending in 1, 3, 7, 9 are the ones to test.',
      solution: [`Primes above ${fmt(n)}: ${PRIMES.filter((p) => p > n).slice(0, 3).map(fmt).join(', ')}`, `Answer: ${answer}`],
      seconds,
    }
  }

  // howMany
  const answer = PRIMES.filter((p) => p <= PRIME_LIMIT).length
  return {
    label: 'Prime count',
    display: { kind: 'plain', text: `1 → ${PRIME_LIMIT}` },
    promptText: `How many prime numbers are there from 1 to ${PRIME_LIMIT}?`,
    kind: 'number',
    answer,
    answerDisplay: String(answer),
    promptKey: 'prime-count-100',
    inputHint: 'how many',
    hint: 'Count them 2, 3, 5, 7 … up to 97.',
    solution: [`They are: ${PRIMES.join(', ')}`, `That is ${answer} primes.`],
    seconds: seconds + 6,
  }
}

function divisibilityQuestion(spec) {
  const { d, variant } = spec
  const rule = RULE_BY_DIVISOR[d]
  const seconds = secondsFor('divisibility')

  if (variant === 'quotient') {
    const k = randInt(Math.max(9, Math.ceil(150 / d)), Math.max(12, Math.floor(9000 / d)))
    const n = d * k
    const { steps } = explainDivisibility(n, d)
    return {
      label: `Dividing by ${d}`,
      display: { kind: 'plain', text: `${fmt(n)} ÷ ${d}` },
      promptText: `What is ${fmt(n)} ÷ ${d}?`,
      kind: 'number',
      answer: k,
      answerDisplay: fmt(k),
      promptKey: `div-quotient-${n}-${d}`,
      inputHint: 'the quotient',
      hint: rule.rule,
      solution: [`Rule for ${d}: ${rule.rule}`, `${rule.example}`, ...steps, `${fmt(n)} ÷ ${d} = ${fmt(k)}`],
      seconds,
    }
  }

  const divisible = Math.random() < 0.5
  let n
  if (divisible) {
    const k = randInt(Math.max(9, Math.ceil(150 / d)), Math.max(12, Math.floor(9000 / d)))
    n = d * k
  } else {
    const k = randInt(Math.max(9, Math.ceil(150 / d)), Math.max(12, Math.floor(9000 / d)))
    n = d * k + randInt(1, d - 1)
  }
  const { divisible: ok, steps } = explainDivisibility(n, d)

  return {
    label: `Divisible by ${d}?`,
    display: { kind: 'plain', text: `${fmt(n)} ÷ ${d}` },
    promptText: `Is ${fmt(n)} divisible by ${d}?`,
    kind: 'yesno',
    answer: ok ? 'yes' : 'no',
    answerDisplay: ok ? `Yes — ${fmt(n)} = ${d} × ${fmt(n / d)}` : `No — ${fmt(n)} ÷ ${d} leaves remainder ${n % d}`,
    promptKey: `div-check-${n}-${d}`,
    inputHint: 'yes / no',
    hint: `Rule for ${d}: ${rule.rule}`,
    solution: [`Rule for ${d}: ${rule.rule}`, `Cheatsheet example → ${rule.example}`, ...steps],
    seconds,
  }
}

function powersQuestion(spec) {
  const { base, exp, value, variant } = spec
  const seconds = secondsFor('powers')

  if (variant === 'exponent') {
    return {
      label: 'Find the power',
      display: { kind: 'powerMissingExp', base, value },
      promptText: `Which power of ${base} gives ${fmt(value)}?`,
      kind: 'number',
      answer: exp,
      answerDisplay: String(exp),
      promptKey: `power-exp-${base}-${value}`,
      inputHint: 'the exponent',
      hint: `${base} × ${base} × … — count the factors.`,
      solution: [`${base}^${exp} = ${fmt(value)}`, `Answer: exponent ${exp}`],
      seconds,
    }
  }

  if (variant === 'base') {
    return {
      label: 'Find the base',
      display: { kind: 'powerMissingBase', exp, value },
      promptText: `Which number to the power ${exp} gives ${fmt(value)}?`,
      kind: 'number',
      answer: base,
      answerDisplay: String(base),
      promptKey: `power-base-${exp}-${value}`,
      inputHint: 'the base',
      hint: 'Work backwards from the powers table.',
      solution: [`${base}^${exp} = ${fmt(value)}`, `Answer: base ${base}`],
      seconds,
    }
  }

  return {
    label: 'Power',
    display: { kind: 'power', base, exp },
    promptText: `What is ${base} to the power ${exp}?`,
    kind: 'number',
    answer: value,
    answerDisplay: fmt(value),
    promptKey: `power-value-${base}-${exp}`,
    inputHint: 'the value',
    hint: `${base} multiplied by itself ${exp} time${exp > 1 ? 's' : ''}.`,
    solution: [`${base}^${exp} = ${fmt(value)}`],
    seconds,
  }
}

const BUILDERS = {
  squares: squaresQuestion,
  identities: identityQuestion,
  cubes: cubesQuestion,
  percentage: percentageQuestion,
  primes: primesQuestion,
  divisibility: divisibilityQuestion,
  powers: powersQuestion,
  mensuration: mensurationQuestion,
  interest: interestQuestion,
}

/** Turn a deck spec into a renderable question. */
export function buildQuestion(spec) {
  const question = BUILDERS[spec.topic](spec)
  return {
    ...question,
    topic: spec.topic,
    topicName: TOPIC_MAP[spec.topic].name,
    accent: TOPIC_MAP[spec.topic].accent,
  }
}

/**
 * Build one round of `count` questions for a topic, avoiding repeats while the
 * deck lasts.
 */
export function buildRound(topicId, count) {
  const questions = []
  let deck = deckFor(topicId)
  let used = new Set()

  while (questions.length < count) {
    if (deck.length === 0) {
      deck = deckFor(topicId)
      used = new Set()
    }
    const spec = deck.pop()
    const question = buildQuestion(spec)
    if (used.has(question.promptKey)) continue
    used.add(question.promptKey)
    questions.push({ ...question, id: `${topicId}-${questions.length}-${question.promptKey}` })
  }
  return questions
}

/** Everything a round needs for scoring. */
export const ROUND_LENGTHS = [10, 15, 20, 30]
