/**
 * Compound-interest drill — the "multiply by 11" shortcut chart.
 *
 * One table (`CI_TABLE`) is the source of everything, the way the mensuration
 * shapes are: the chart, the prompts and the working all read it, so a printed
 * row can never disagree with the answer.
 *
 * The chart is Pascal's triangle read as multipliers. A sum that grows by R%
 * a year for n years is multiplied by
 *
 *     (1 + x)ⁿ = 1 + C(n,1)x + C(n,2)x² + … + C(n,n)xⁿ,   x = R/100
 *
 * so the row printed for n years is C(n,1), C(n,2) … C(n,n) — the numbers that
 * stand in front of x, x², x³ …, with the leading 1 dropped. Multiplying by 11
 * walks down the rows (1 → 11 → 121 → 1331 …), which is what makes the table
 * worth memorising.
 */

import { fmt } from './format.js'

/** Base time allowance: the row has to be recalled, then applied. */
export const INTEREST_SECONDS = 20

/** How far down the chart the drill goes. */
export const CI_YEARS = 6

/** The rows worth drilling (1 year is just "1"). */
const ROW_YEARS = [2, 3, 4, 5, 6]

const SUPERSCRIPT = { 1: '', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' }

function shuffle(list, rng = Math.random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/* ------------------------------------------------------------------ *
 * The chart
 * ------------------------------------------------------------------ */

/** n choose k — the number in column k of the row for n years. */
export function binomial(n, k) {
  if (k < 0 || k > n) return 0
  let value = 1
  for (let i = 1; i <= k; i += 1) value = (value * (n - k + i)) / i
  return Math.round(value)
}

/** The numbers the chart prints for `years` years: C(n,1) … C(n,n). */
export function ciRow(years) {
  return Array.from({ length: years }, (_, i) => binomial(years, i + 1))
}

/** A row the way it reads on the chart: `4, 6, 4, 1`. */
export const ciRowLabel = (row) => row.join(', ')

/** The chart itself — one entry per year, ready to render. */
export const CI_TABLE = Array.from({ length: CI_YEARS }, (_, i) => ({
  years: i + 1,
  coefficients: ciRow(i + 1),
}))

/** (1 + R/100)ⁿ — what the row is a shortcut for. */
export const ciFactor = (years, rate) => (1 + rate / 100) ** years

/** Just the growth: (1 + R/100)ⁿ − 1. */
export const ciGrowth = (years, rate) => ciFactor(years, rate) - 1

/** (1 + x)ⁿ written out: `1 + 3x + 3x² + x³`. */
export function expansion(years, letter = 'x') {
  const terms = ['1']
  for (let k = 1; k <= years; k += 1) {
    const coefficient = binomial(years, k)
    const power = `${letter}${SUPERSCRIPT[k]}`
    terms.push(coefficient === 1 ? power : `${coefficient}${power}`)
  }
  return terms.join(' + ')
}

/** The row's coefficients laid over a rate: `2 × 0.1 + 0.1²`. */
function growthExpansion(years, rate) {
  const x = decimal(rate / 100)
  return ciRow(years)
    .map((coefficient, i) => {
      const power = i === 0 ? x : `${x}${SUPERSCRIPT[i + 1]}`
      return coefficient === 1 ? power : `${coefficient} × ${power}`
    })
    .join(' + ')
}

/** A decimal without trailing zeros: 0.331, 1.2. */
function decimal(value) {
  return String(Math.round(value * 1e6) / 1e6)
}

/** The powers of 11 that build the rows, for the working. */
const POWERS_OF_11 = Array.from({ length: CI_YEARS }, (_, i) => 11 ** (i + 1))

/** `1 → 11 → 121 → 1331` — the run of 11s the chart is built from. */
const elevenChain = (years) => ['1', ...POWERS_OF_11.slice(0, years).map(String)].join(' → ')

/** What the cheat-sheet tab prints beside the chart. */
export const CI_TIP = [
  'The rows are the powers of 11: 1 → 11 → 121 → 1331 → 14641 → 161051 → 1771561.',
  'Drop the leading 1, and what is left multiplies x, x², x³ … where x = R/100.',
  'A number over 9 takes two digits: 14641 × 11 = 161051 reads as 1, 5, 10, 10, 5, 1.',
  '3 years at 10%: x = 0.1 → 3(0.1) + 3(0.01) + 0.001 = 0.331, so the sum grows by 33.1%.',
  'Two successive increases use the same trick: a + b + ab/100.',
]

/* ------------------------------------------------------------------ *
 * Question specs
 * ------------------------------------------------------------------ */

/**
 * Principals and years that keep the answer a whole number at 10% a year:
 * the growth is 0.21, 0.331 or 0.4641, so the principal has to absorb it.
 */
const INTEREST_CASES = [
  [1000, 2], [2000, 2], [5000, 2], [10000, 2],
  [1000, 3], [2000, 3], [5000, 3], [10000, 3],
  [10000, 4], [20000, 4],
]

/** Pairs of successive increases whose net change is a whole percentage. */
const SUCCESSIVE_CASES = [
  [10, 10], [10, 20], [20, 20], [10, 30], [20, 30], [10, 40],
  [25, 20], [50, 20], [20, 50], [25, 40], [50, 50], [10, 50],
]

/** Every spec the drill can deal — the tests walk this list. */
export function interestSpecs() {
  const specs = ROW_YEARS.map((years) => ({ variant: 'row', years }))
  for (let years = 2; years <= CI_YEARS; years += 1) {
    for (let term = 2; term <= years; term += 1) specs.push({ variant: 'coefficient', years, term })
  }
  for (const rate of [10, 20, 30, 40, 50]) specs.push({ variant: 'netRate', rate })
  for (const [principal, years] of INTEREST_CASES) specs.push({ variant: 'interest', principal, years })
  for (const [first, second] of SUCCESSIVE_CASES) specs.push({ variant: 'successive', first, second })
  return specs
}

/* ------------------------------------------------------------------ *
 * Builders
 * ------------------------------------------------------------------ */

/** Three wrong rows: read backwards, bumped, or borrowed from another year. */
function rowOptions(years) {
  const row = ciRow(years)
  const correct = ciRowLabel(row)
  const options = [correct]
  const add = (value) => {
    if (options.length < 4 && !options.includes(value)) options.push(value)
  }
  add(ciRowLabel([...row].reverse()))
  const bumped = [...row]
  bumped[1] += 1
  add(ciRowLabel(bumped))
  for (const other of shuffle(ROW_YEARS.filter((n) => n !== years))) add(ciRowLabel(ciRow(other)))
  return shuffle(options)
}

function rowQuestion(spec) {
  const { years } = spec
  const correct = ciRowLabel(ciRow(years))
  const lines = [
    `Multiplying by 11 walks down the chart: ${elevenChain(years)}`,
    `The row for ${years} years is the digits of ${11 ** years} with the leading 1 dropped.`,
  ]
  if (years >= 5) {
    lines.push('A number over 9 takes two digits: 14641 × 11 = 161051 → 1, 5, 10, 10, 5, 1.')
  }
  lines.push(`(1 + x)^${years} = ${expansion(years)}`)
  lines.push(`Row for ${years} years: ${correct}`)

  return {
    label: `Row for ${years} years`,
    display: { kind: 'plain', text: `${years} years` },
    promptText: `Which numbers does the shortcut chart print in the row for ${years} years?`,
    kind: 'choice',
    options: rowOptions(years),
    answer: correct,
    answerDisplay: correct,
    promptKey: `ci-row-${years}`,
    hint: 'The rows are the powers of 11 — read the digits, and split any number over 9 into its own column.',
    solution: lines,
    seconds: INTEREST_SECONDS,
  }
}

function coefficientQuestion(spec) {
  const { years, term } = spec
  const value = binomial(years, term)
  return {
    label: `Row for ${years} years`,
    display: { kind: 'math', text: `x^${term}` },
    promptText: `In the chart's row for ${years} years, which number stands in front of x${SUPERSCRIPT[term]}?`,
    kind: 'number',
    answer: value,
    answerDisplay: String(value),
    tolerance: 0,
    promptKey: `ci-coeff-${years}-${term}`,
    inputHint: 'the number from the row',
    hint: `Row for ${years} years: ${ciRowLabel(ciRow(years))} — count along to x${SUPERSCRIPT[term]}.`,
    solution: [
      `The row for ${years} years is ${ciRowLabel(ciRow(years))} — the numbers before x, x², x³ …`,
      `(1 + x)^${years} = ${expansion(years)}`,
      `x${SUPERSCRIPT[term]} sits in column ${term}, so the number in front of it is ${value}.`,
    ],
    seconds: INTEREST_SECONDS,
  }
}

function netRateQuestion(spec) {
  const { rate } = spec
  const x = rate / 100
  const growth = ciGrowth(2, rate)
  const net = Math.round(growth * 100)
  return {
    label: `Two years at ${rate}%`,
    display: { kind: 'plain', text: `2 years at ${rate}% a year` },
    promptText: `A sum grows by ${rate}% in the first year and again by ${rate}% in the second. What single percentage increase would do the same?`,
    kind: 'number',
    answer: net,
    answerDisplay: `${net}%`,
    tolerance: 0,
    promptKey: `ci-rate-2-${rate}`,
    inputHint: 'the percentage',
    hint: `Row for 2 years: ${ciRowLabel(ciRow(2))} → the growth is 2x + x², with x = ${rate}/100.`,
    solution: [
      `Row for 2 years: ${ciRowLabel(ciRow(2))} → growth = 2x + x², and x = ${rate}/100 = ${decimal(x)}`,
      `2 × ${decimal(x)} + ${decimal(x)}² = ${decimal(growth)}`,
      `Check: 100 grows to 100 × ${decimal(1 + x)}² = ${decimal(100 * ciFactor(2, rate))}`,
      `So the single increase is ${net}% (a plain ${rate + rate}% is wrong).`,
    ],
    seconds: INTEREST_SECONDS,
  }
}

function compoundInterestQuestion(spec) {
  const { principal, years } = spec
  const rate = 10
  const growth = ciGrowth(years, rate)
  const interest = Math.round(principal * growth)
  const amount = principal + interest
  return {
    label: `Compound interest · ${years} years`,
    display: { kind: 'plain', text: `P = ${fmt(principal)} · R = ${rate}% · n = ${years}` },
    promptText: `Find the compound interest on ${fmt(principal)} at ${rate}% a year for ${years} years.`,
    kind: 'number',
    answer: interest,
    answerDisplay: fmt(interest),
    tolerance: 0,
    promptKey: `ci-interest-${principal}-${years}`,
    inputHint: 'the interest',
    hint: `Row for ${years} years: ${ciRowLabel(ciRow(years))}, with x = ${rate}/100.`,
    solution: [
      `Row for ${years} years: ${ciRowLabel(ciRow(years))}, and x = ${rate}/100 = ${decimal(rate / 100)}`,
      `Growth = ${growthExpansion(years, rate)} = ${decimal(growth)}`,
      `${fmt(principal)} × ${decimal(growth)} = ${fmt(interest)}`,
      `So the compound interest is ${fmt(interest)} (the amount becomes ${fmt(amount)}).`,
    ],
    seconds: INTEREST_SECONDS + 6,
  }
}

function successiveQuestion(spec) {
  const { first, second } = spec
  const combined = ciFactor(1, first) * ciFactor(1, second)
  const net = Math.round((combined - 1) * 100)
  return {
    label: 'Successive percentage change',
    display: { kind: 'plain', text: `+${first}% then +${second}%` },
    promptText: `A number is increased by ${first}% and then by ${second}%. What single percentage increase would do the same?`,
    kind: 'number',
    answer: net,
    answerDisplay: `${net}%`,
    tolerance: 0,
    promptKey: `ci-successive-${first}-${second}`,
    inputHint: 'the percentage',
    hint: `Two successive increases: ${first} + ${second} + (${first} × ${second}) ÷ 100.`,
    solution: [
      `Two increases in a row use the same chart: a + b + ab/100`,
      `${first} + ${second} + (${first} × ${second}) ÷ 100 = ${net}`,
      `Check: 100 × ${decimal(1 + first / 100)} × ${decimal(1 + second / 100)} = ${decimal(100 * combined)}`,
      `So the net increase is ${net}%.`,
    ],
    seconds: INTEREST_SECONDS + 4,
  }
}

/* ------------------------------------------------------------------ *
 * Deck & builder — the shape questions.js expects of every topic
 * ------------------------------------------------------------------ */

export function interestDeck(rng = Math.random) {
  return shuffle(
    interestSpecs().map((spec) => ({ topic: 'interest', ...spec })),
    rng,
  )
}

export function interestQuestion(spec) {
  switch (spec.variant) {
    case 'row':
      return rowQuestion(spec)
    case 'coefficient':
      return coefficientQuestion(spec)
    case 'netRate':
      return netRateQuestion(spec)
    case 'interest':
      return compoundInterestQuestion(spec)
    default:
      return successiveQuestion(spec)
  }
}
