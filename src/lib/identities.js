/**
 * Formulae & identities drill.
 *
 * The twelve standard identities below are the whole content of the topic, and
 * every question is generated *from* that one table, so a puzzle can never
 * drift from the maths:
 *
 *   recall — one piece of a right-hand side is blanked out; pick the piece
 *   wrong  — three statements, exactly one false; tap the false one
 *   match  — three identities, pair each left side with its right side
 *   apply  — handed a couple of numbers, use the identity to get the rest
 *
 * `evalExpr` evaluates the very same strings the board shows, which is what
 * lets the tests *prove* each identity (not just trust it), prove every
 * distractor and every "false" line really is false, and brute-force every
 * generated answer from its own integers.
 *
 * Strings are written the way they read on screen: unicode ² ³ for powers and
 * − (U+2212) for minus. `evalExpr` reads those, so display and maths agree.
 */

import { fmt } from './format.js'

/** Extra seconds these questions need on top of the topic's own allowance. */
export const IDENTITY_SECONDS = 14

/** Extra seconds by puzzle shape — matching three pairs is not a 6-second job. */
const EXTRA_SECONDS = { recall: 2, wrong: 6, match: 14, apply: 6 }

export const IDENTITIES = [
  {
    id: 'diff-squares',
    numeral: 'I',
    name: 'the difference of two squares',
    vars: ['a', 'b'],
    lhs: 'a² − b²',
    rhs: '(a + b)(a − b)',
    recall: { template: '(a + b)(▢)', piece: 'a − b', distractors: ['a + b', 'a² − b²', 'a² + b²'] },
    wrong: '(a + b)(a + b)',
  },
  {
    id: 'sum-squared',
    numeral: 'II',
    name: 'the square of a sum',
    vars: ['a', 'b'],
    lhs: '(a + b)²',
    rhs: 'a² + b² + 2ab',
    recall: { template: 'a² + b² + ▢', piece: '2ab', distractors: ['ab', '4ab', '−2ab'] },
    wrong: 'a² + b²',
  },
  {
    id: 'diff-squared',
    numeral: 'III',
    name: 'the square of a difference',
    vars: ['a', 'b'],
    lhs: '(a − b)²',
    rhs: 'a² + b² − 2ab',
    recall: { template: 'a² + b² − ▢', piece: '2ab', distractors: ['ab', '4ab', 'a² − b²'] },
    wrong: 'a² − b²',
  },
  {
    id: 'sum-of-squares-pair',
    numeral: 'IV',
    name: 'the sum of the two squares',
    vars: ['a', 'b'],
    lhs: '(a + b)² + (a − b)²',
    rhs: '2(a² + b²)',
    recall: { template: '2(▢)', piece: 'a² + b²', distractors: ['a² − b²', 'ab', '2ab'] },
    wrong: '4ab',
  },
  {
    id: 'difference-of-squares-pair',
    numeral: 'V',
    name: 'the difference of the two squares',
    vars: ['a', 'b'],
    lhs: '(a + b)² − (a − b)²',
    rhs: '4ab',
    recall: { template: '▢', piece: '4ab', distractors: ['2ab', 'ab', '2(a² + b²)'] },
    wrong: '2(a² + b²)',
  },
  {
    id: 'three-squared',
    numeral: 'VI',
    name: 'the square of a three-term sum',
    vars: ['a', 'b', 'c'],
    lhs: '(a + b + c)²',
    rhs: 'a² + b² + c² + 2ab + 2bc + 2ca',
    recall: {
      template: 'a² + b² + c² + 2ab + 2bc + ▢',
      piece: '2ca',
      distractors: ['ca', '2abc', '3ca'],
    },
    wrong: 'a² + b² + c² + 2ab + 2bc',
  },
  {
    id: 'sum-cubed',
    numeral: 'VII',
    name: 'the cube of a sum',
    vars: ['a', 'b'],
    lhs: '(a + b)³',
    rhs: 'a³ + b³ + 3ab(a + b)',
    recall: {
      template: 'a³ + b³ + ▢',
      piece: '3ab(a + b)',
      distractors: ['3ab', 'ab(a + b)', '3a²b²'],
    },
    wrong: 'a³ + b³ + 3ab',
  },
  {
    id: 'diff-cubed',
    numeral: 'VIII',
    name: 'the cube of a difference',
    vars: ['a', 'b'],
    lhs: '(a − b)³',
    rhs: 'a³ − b³ − 3ab(a − b)',
    recall: {
      template: 'a³ − b³ − ▢',
      piece: '3ab(a − b)',
      distractors: ['3ab(a + b)', '3ab', '3ab(a − b)²'],
    },
    wrong: 'a³ − b³ + 3ab(a − b)',
  },
  {
    id: 'sum-cubes-factor',
    numeral: 'IX',
    name: 'the sum of two cubes',
    vars: ['a', 'b'],
    lhs: 'a³ + b³',
    rhs: '(a + b)(a² − ab + b²)',
    recall: {
      template: '(a + b)(▢)',
      piece: 'a² − ab + b²',
      distractors: ['a² + ab + b²', 'a² − 2ab + b²', 'a² + b²'],
    },
    wrong: '(a + b)(a² + ab + b²)',
  },
  {
    id: 'sum-cubes-from-cube',
    numeral: 'X',
    name: 'the sum of two cubes from (a + b)³',
    vars: ['a', 'b'],
    lhs: 'a³ + b³',
    rhs: '(a + b)³ − 3ab(a + b)',
    recall: {
      template: '(a + b)³ − ▢',
      piece: '3ab(a + b)',
      distractors: ['3ab(a − b)', '3ab', 'ab(a + b)'],
    },
    wrong: '(a + b)³ + 3ab(a + b)',
  },
  {
    id: 'diff-cubes-factor',
    numeral: 'XI',
    name: 'the difference of two cubes',
    vars: ['a', 'b'],
    lhs: 'a³ − b³',
    rhs: '(a − b)(a² + ab + b²)',
    recall: {
      template: '(a − b)(▢)',
      piece: 'a² + ab + b²',
      distractors: ['a² − ab + b²', 'a² + 2ab + b²', 'a² + b²'],
    },
    wrong: '(a − b)(a² − ab + b²)',
  },
  {
    id: 'diff-cubes-from-cube',
    numeral: 'XII',
    name: 'the difference of two cubes from (a − b)³',
    vars: ['a', 'b'],
    lhs: 'a³ − b³',
    rhs: '(a − b)³ + 3ab(a − b)',
    recall: {
      template: '(a − b)³ + ▢',
      piece: '3ab(a − b)',
      distractors: ['3ab(a + b)', '3ab', '3ab(a − b)³'],
    },
    wrong: '(a − b)³ − 3ab(a − b)',
  },
]

export const IDENTITY_MAP = Object.fromEntries(IDENTITIES.map((item) => [item.id, item]))

/** The statement as it reads on the board: `lhs = rhs`. */
export const statement = (identity, rhs = identity.rhs) => `${identity.lhs} = ${rhs}`

/* ------------------------------------------------------------------ *
 * A tiny expression evaluator
 * ------------------------------------------------------------------ */

/** ² ³ → ^2 ^3, − – — → -, × · → *, ÷ → /, whitespace dropped. */
function toAscii(text) {
  return String(text)
    .replace(/[−–—]/g, '-')
    .replace(/[×·⋅]/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
}

function tokenize(text) {
  const src = toAscii(text).replace(/\s+/g, '')
  const tokens = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/[0-9.]/.test(ch)) {
      let j = i
      while (j < src.length && /[0-9.]/.test(src[j])) j += 1
      const value = Number(src.slice(i, j))
      if (!Number.isFinite(value)) throw new Error(`Bad number in "${text}"`)
      tokens.push({ type: 'num', value })
      i = j
      continue
    }
    if (/[a-z]/i.test(ch)) {
      tokens.push({ type: 'var', name: ch.toLowerCase() })
      i += 1
      continue
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ type: ch })
      i += 1
      continue
    }
    throw new Error(`Unexpected "${ch}" in "${text}"`)
  }
  return tokens
}

/**
 * Evaluate an algebraic expression — `+ - * / ^`, parentheses, `a`/`b`/`c`,
 * and implicit multiplication (`2ab`, `3ab(a + b)`, `(a + b)(a − b)`).
 *
 * @param {string} text
 * @param {Record<string, number>} env values for the variables
 * @returns {number}
 */
export function evalExpr(text, env = {}) {
  const tokens = tokenize(text)
  let pos = 0
  const peek = () => tokens[pos]
  const expect = (type) => {
    const token = tokens[pos]
    if (!token || token.type !== type) throw new Error(`Expected "${type}" in "${text}"`)
    pos += 1
  }

  const parseExpr = () => {
    let value = parseTerm()
    while (peek() && (peek().type === '+' || peek().type === '-')) {
      const op = tokens[pos].type
      pos += 1
      const rhs = parseTerm()
      value = op === '+' ? value + rhs : value - rhs
    }
    return value
  }

  const parseTerm = () => {
    let value = parseUnary()
    for (;;) {
      const token = peek()
      if (!token) break
      if (token.type === '*' || token.type === '/') {
        pos += 1
        const rhs = parseUnary()
        value = token.type === '*' ? value * rhs : value / rhs
        continue
      }
      // Implicit multiplication: 2ab, 3ab(a + b), (a + b)(a − b).
      if (token.type === 'num' || token.type === 'var' || token.type === '(') {
        value *= parseUnary()
        continue
      }
      break
    }
    return value
  }

  const parseUnary = () => {
    if (peek() && (peek().type === '-' || peek().type === '+')) {
      const sign = tokens[pos].type === '-' ? -1 : 1
      pos += 1
      return sign * parseUnary()
    }
    return parsePower()
  }

  const parsePower = () => {
    const base = parseAtom()
    if (peek() && peek().type === '^') {
      pos += 1
      return base ** parseUnary()
    }
    return base
  }

  const parseAtom = () => {
    const token = peek()
    if (!token) throw new Error(`Unexpected end of "${text}"`)
    if (token.type === 'num') {
      pos += 1
      return token.value
    }
    if (token.type === 'var') {
      pos += 1
      if (!(token.name in env)) throw new Error(`No value for "${token.name}" in "${text}"`)
      return env[token.name]
    }
    if (token.type === '(') {
      pos += 1
      const value = parseExpr()
      expect(')')
      return value
    }
    throw new Error(`Unexpected "${token.type}" in "${text}"`)
  }

  const value = parseExpr()
  if (pos !== tokens.length) throw new Error(`Trailing input in "${text}"`)
  return value
}

/** Sample values per variable. Five distinct values already pin a polynomial of
 *  total degree ≤ 4; seven gives comfortable headroom for the cubic forms. */
const SAMPLE_VALUES = [-3, -1, 0, 1, 2, 3, 5]

function sampleEnvs(vars) {
  const envs = [{}]
  for (const name of vars) {
    const grown = []
    for (const env of envs) {
      for (const value of SAMPLE_VALUES) grown.push({ ...env, [name]: value })
    }
    envs.length = 0
    envs.push(...grown)
  }
  return envs
}

/**
 * Largest gap between the two sides over the sample grid, plus whether either
 * side failed to evaluate.
 * @returns {{error:boolean, worst:number, at:object|null}}
 */
export function statementGap(lhs, rhs, vars) {
  let worst = 0
  let at = null
  for (const env of sampleEnvs(vars)) {
    let left
    let right
    try {
      left = evalExpr(lhs, env)
      right = evalExpr(rhs, env)
    } catch {
      return { error: true, worst: Infinity, at: env }
    }
    const gap = Math.abs(left - right)
    if (gap > worst) {
      worst = gap
      at = env
    }
  }
  return { error: false, worst, at }
}

/** True when `lhs = rhs` holds at every sampled point — i.e. it is an identity. */
export function isIdentity(lhs, rhs, vars) {
  const { error, worst } = statementGap(lhs, rhs, vars)
  return !error && worst <= 1e-9
}

/** The first sample point that breaks `lhs = rhs`, or null when it holds. */
export function counterExample(lhs, rhs, vars) {
  const { error, worst, at } = statementGap(lhs, rhs, vars)
  if (error) return { broken: true, at }
  return worst > 1e-9 ? { broken: true, at } : { broken: false, at: null }
}

/* ------------------------------------------------------------------ *
 * Recall — complete the identity
 * ------------------------------------------------------------------ */

function recallQuestion(identity) {
  return {
    label: 'Complete the identity',
    display: { kind: 'math', text: `${identity.lhs} = ${identity.recall.template}` },
    promptText: 'Which piece completes the identity?',
    kind: 'choice',
    options: shuffle([identity.recall.piece, ...identity.recall.distractors]),
    answer: identity.recall.piece,
    answerDisplay: identity.recall.piece,
    promptKey: `id-recall-${identity.id}`,
    hint: `${identity.numeral} — ${identity.name}: ${statement(identity)}`,
    solution: [statement(identity), `${identity.numeral} · ${identity.name}`],
    seconds: IDENTITY_SECONDS + EXTRA_SECONDS.recall,
  }
}

/* ------------------------------------------------------------------ *
 * Spot the wrong step — three statements, one of them false
 * ------------------------------------------------------------------ */

function wrongStepQuestion(identity, rng = Math.random) {
  const others = shuffle(
    IDENTITIES.filter((item) => item.id !== identity.id),
    rng,
  ).slice(0, 2)

  const falseStatement = statement(identity, identity.wrong)
  const lines = shuffle([falseStatement, ...others.map((item) => statement(item))], rng)

  return {
    label: 'Spot the wrong step',
    // The three statements are the options, so there is nothing to show above.
    display: null,
    promptText: 'Which statement is NOT true?',
    kind: 'choice',
    options: lines,
    answer: falseStatement,
    answerDisplay: falseStatement,
    promptKey: `id-wrong-${identity.id}`,
    hint: 'Two of the three are straight from the table — check the signs and the 2s.',
    solution: [
      `False: ${falseStatement}`,
      `The identity is ${identity.numeral}: ${statement(identity)}`,
      `The other two lines are identities ${others.map((item) => item.numeral).sort().join(' and ')}.`,
    ],
    seconds: IDENTITY_SECONDS + EXTRA_SECONDS.wrong,
  }
}

/* ------------------------------------------------------------------ *
 * Match — pair each left side with its right side
 * ------------------------------------------------------------------ */

/** Pairings are written `left → right`, joined by " | " and compared as a set. */
export const pairingText = (pairs) => pairs.map((pair) => `${pair.lhs} → ${pair.rhs}`).join(' | ')

/** How many of the submitted pairs are real pairs. */
export function matchedPairs(question, raw) {
  const segments = String(raw ?? '')
    .split('|')
    .map((piece) => piece.trim())
    .filter(Boolean)
  return segments.filter((piece) =>
    question.pairs.some((pair) => `${pair.lhs} → ${pair.rhs}` === piece),
  ).length
}

/**
 * Three identities whose left sides *and* right sides are all different, so
 * there is exactly one way to pair them up.
 */
export function matchTriplets(rng = Math.random, wanted = 6) {
  const distinct = (items, field) => new Set(items.map((item) => item[field])).size === items.length
  const out = []
  const seen = new Set()

  for (let attempt = 0; attempt < 400 && out.length < wanted; attempt += 1) {
    const triplet = shuffle(IDENTITIES, rng).slice(0, 3)
    if (!distinct(triplet, 'lhs') || !distinct(triplet, 'rhs')) continue
    const key = triplet
      .map((item) => item.id)
      .sort()
      .join('+')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(triplet)
  }
  return out
}

function matchQuestion(triplet, rng = Math.random) {
  const pairs = triplet.map((item) => ({ key: item.id, lhs: item.lhs, rhs: item.rhs }))
  return {
    label: 'Match the pairs',
    // The board is the question — no separate prompt to render.
    display: null,
    promptText: 'Pair every left side with its right side.',
    kind: 'match',
    pairs,
    left: shuffle(pairs.map((pair) => ({ key: pair.key, text: pair.lhs })), rng),
    right: shuffle(pairs.map((pair) => ({ key: pair.key, text: pair.rhs })), rng),
    answer: pairingText(pairs),
    answerDisplay: pairingText(pairs),
    promptKey: `id-match-${pairs.map((pair) => pair.key).sort().join('+')}`,
    hint: 'Work out the degrees: a square has three terms, a cube has a cubed term in it.',
    solution: triplet.map((item) => `${item.numeral} · ${statement(item)}`),
    seconds: IDENTITY_SECONDS + EXTRA_SECONDS.match,
  }
}

/* ------------------------------------------------------------------ *
 * Apply — use the identity to compute
 * ------------------------------------------------------------------ */

const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1))

function shuffle(list, rng = Math.random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Numbers behind one "apply" question. Parallel to APPLY_KINDS. */
const APPLY_MAKERS = {
  // I — 97 × 103 = 100² − 3²
  product: () => ({ a: randInt(2, 20) * 10, b: randInt(1, 9) }),
  // II — (a + b)² and ab give a² + b²
  'sum-of-squares': () => ({ a: randInt(2, 15), b: randInt(2, 15) }),
  // IV — (a + b)² + (a − b)² = 2(a² + b²)
  'sum-of-pair': () => {
    const a = randInt(4, 20)
    return { a, b: randInt(1, a - 1) }
  },
  // V — (a + b)² − (a − b)² = 4ab
  'product-of-pair': () => {
    const a = randInt(4, 20)
    return { a, b: randInt(1, a - 2) }
  },
  // VII / X — (a + b)³ − 3ab(a + b)
  'sum-of-cubes': () => ({ a: randInt(2, 12), b: randInt(1, 11) }),
  // VIII / XII — (a − b)³ + 3ab(a − b)
  'diff-of-cubes': () => {
    const a = randInt(4, 14)
    return { a, b: randInt(1, a - 1) }
  },
  // VI — (a + b + c)² gives ab + bc + ca
  'three-squares': () => ({ a: randInt(1, 9), b: randInt(1, 9), c: randInt(1, 9) }),
  // II — (1000 + k)² in one line
  'perfect-square': () => ({ a: 1000, b: randInt(1, 9) }),
}

export const APPLY_KINDS = Object.keys(APPLY_MAKERS)

function applyBody(spec) {
  const { kind, a, b, c } = spec

  if (kind === 'product') {
    const sum = a + b
    const product = a - b
    const answer = sum * product
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `${fmt(product)} × ${fmt(sum)}` },
      promptText: 'Use the difference of two squares to work this out.',
      answer,
      answerDisplay: fmt(answer),
      hint: `I — a² − b² = (a + b)(a − b)`,
      solution: [
        `${fmt(product)} × ${fmt(sum)} = (${fmt(a)} − ${b})(${fmt(a)} + ${b})`,
        `= ${fmt(a)}² − ${b}² = ${fmt(a * a)} − ${b * b}`,
        `= ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'sum-of-squares') {
    const sum = a + b
    const product = a * b
    const answer = a * a + b * b
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a + b = ${sum},  ab = ${product}` },
      promptText: 'What is a² + b²?',
      answer,
      answerDisplay: fmt(answer),
      hint: `II — (a + b)² = a² + b² + 2ab`,
      solution: [
        `(a + b)² = a² + b² + 2ab`,
        `${sum}² = a² + b² + 2 × ${product}`,
        `a² + b² = ${sum * sum} − ${2 * product} = ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'sum-of-pair') {
    const sum = a + b
    const gap = a - b
    const answer = a * a + b * b
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a + b = ${sum},  a − b = ${gap}` },
      promptText: 'What is a² + b²?',
      answer,
      answerDisplay: fmt(answer),
      hint: `IV — (a + b)² + (a − b)² = 2(a² + b²)`,
      solution: [
        `(a + b)² + (a − b)² = 2(a² + b²)`,
        `${sum}² + ${gap}² = ${sum * sum} + ${gap * gap} = ${sum * sum + gap * gap}`,
        `a² + b² = ${sum * sum + gap * gap} ÷ 2 = ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'product-of-pair') {
    const sum = a + b
    const gap = a - b
    const answer = a * b
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a + b = ${sum},  a − b = ${gap}` },
      promptText: 'What is ab?',
      answer,
      answerDisplay: fmt(answer),
      hint: `V — (a + b)² − (a − b)² = 4ab`,
      solution: [
        `(a + b)² − (a − b)² = 4ab`,
        `${sum}² − ${gap}² = ${sum * sum} − ${gap * gap} = ${sum * sum - gap * gap}`,
        `4ab = ${sum * sum - gap * gap} → ab = ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'sum-of-cubes') {
    const sum = a + b
    const product = a * b
    const answer = a ** 3 + b ** 3
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a + b = ${sum},  ab = ${product}` },
      promptText: 'What is a³ + b³?',
      answer,
      answerDisplay: fmt(answer),
      hint: `VII — (a + b)³ = a³ + b³ + 3ab(a + b)`,
      solution: [
        `a³ + b³ = (a + b)³ − 3ab(a + b)`,
        `= ${sum}³ − 3 × ${product} × ${sum}`,
        `= ${fmt(sum ** 3)} − ${fmt(3 * product * sum)} = ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'diff-of-cubes') {
    const gap = a - b
    const product = a * b
    const answer = a ** 3 - b ** 3
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a − b = ${gap},  ab = ${product}` },
      promptText: 'What is a³ − b³?',
      answer,
      answerDisplay: fmt(answer),
      hint: `VIII — (a − b)³ = a³ − b³ − 3ab(a − b)`,
      solution: [
        `a³ − b³ = (a − b)³ + 3ab(a − b)`,
        `= ${gap}³ + 3 × ${product} × ${gap}`,
        `= ${fmt(gap ** 3)} + ${fmt(3 * product * gap)} = ${fmt(answer)}`,
      ],
    }
  }

  if (kind === 'three-squares') {
    const sum = a + b + c
    const squares = a * a + b * b + c * c
    const answer = a * b + b * c + c * a
    return {
      label: 'Use the identity',
      display: { kind: 'math', text: `a + b + c = ${sum},  a² + b² + c² = ${squares}` },
      promptText: 'What is ab + bc + ca?',
      answer,
      answerDisplay: fmt(answer),
      hint: `VI — (a + b + c)² = a² + b² + c² + 2ab + 2bc + 2ca`,
      solution: [
        `(a + b + c)² = a² + b² + c² + 2(ab + bc + ca)`,
        `${sum}² = ${squares} + 2(ab + bc + ca)`,
        `ab + bc + ca = (${sum * sum} − ${squares}) ÷ 2 = ${fmt(answer)}`,
      ],
    }
  }

  // perfect-square — II with a round thousand
  const value = a + b
  const answer = value * value
  return {
    label: 'Use the identity',
    display: { kind: 'math', text: `${fmt(value)}²` },
    promptText: `What is ${fmt(value)} squared?`,
    answer,
    answerDisplay: fmt(answer),
    hint: `II — (a + b)² = a² + 2ab + b²`,
    solution: [
      `${fmt(value)}² = (${fmt(a)} + ${b})²`,
      `= ${fmt(a)}² + 2 × ${fmt(a)} × ${b} + ${b}²`,
      `= ${fmt(a * a)} + ${fmt(2 * a * b)} + ${b * b} = ${fmt(answer)}`,
    ],
  }
}

/** Every "apply" question is answered with a plain number, typed in. */
function applyQuestion(spec) {
  return {
    kind: 'number',
    inputHint: 'the value',
    tolerance: 0,
    promptKey: `id-apply-${spec.kind}-${spec.a}-${spec.b}-${spec.c ?? ''}`,
    seconds: IDENTITY_SECONDS + EXTRA_SECONDS.apply,
    ...applyBody(spec),
  }
}

const APPLY = { topic: 'identities', variant: 'apply' }

/** One "apply" spec per kind, twice through, all from `APPLY_MAKERS`. */
function applySpecs() {
  const specs = []
  for (let round = 0; round < 2; round += 1) {
    for (const kind of APPLY_KINDS) {
      specs.push({ ...APPLY, ...APPLY_MAKERS[kind](), kind })
    }
  }
  return specs
}

/* ------------------------------------------------------------------ *
 * Deck & builder — the shape questions.js expects of every topic
 * ------------------------------------------------------------------ */

/** A full shuffled deck: recall, spot-the-wrong-step, match and apply. */
export function identityDeck(rng = Math.random) {
  return shuffle(
    [
      ...IDENTITIES.map((identity) => ({ topic: 'identities', variant: 'recall', identityId: identity.id })),
      ...IDENTITIES.map((identity) => ({ topic: 'identities', variant: 'wrong', identityId: identity.id })),
      ...matchTriplets(rng).map((triplet) => ({
        topic: 'identities',
        variant: 'match',
        ids: triplet.map((item) => item.id),
      })),
      ...applySpecs(),
    ],
    rng,
  )
}

/** Turn one spec into a renderable question. */
export function identityQuestion(spec, rng = Math.random) {
  if (spec.variant === 'recall') return recallQuestion(IDENTITY_MAP[spec.identityId])
  if (spec.variant === 'wrong') return wrongStepQuestion(IDENTITY_MAP[spec.identityId], rng)
  if (spec.variant === 'match') return matchQuestion(spec.ids.map((id) => IDENTITY_MAP[id]), rng)
  return applyQuestion(spec)
}
