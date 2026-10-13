/**
 * Mensuration drill — the 2D and 3D shape formulas.
 *
 * There is one table of shapes (`SHAPES`); every question is generated *from*
 * it, so a figure can never show a different shape from the formula it quotes.
 *
 * Each shape lists the dimensions it is drawn with and a set of things you can
 * be asked to find (area, perimeter, volume, surface area …). Every "ask"
 * carries two parallel descriptions of the same maths:
 *
 *   - `formula` — how it reads on the board (`πr²`, `2πr(r + h)`),
 *   - `plug`    — the same formula with explicit operations and single-letter
 *                 dimensions (`π × r × r × h`), which is what the working shows
 *                 and what the tests evaluate.
 *
 * The dimension sets are chosen so the answer is a whole number using
 * π = 22/7 — the way school mensuration is actually asked — so the answer is a
 * number the player types, not a formula they pick.
 */

import { fmt } from './format.js'

/** The value of π these questions use. */
export const PI = 22 / 7

/** Base time allowance; the working is longer than a square root. */
export const MENSURATION_SECONDS = 22

function shuffle(list, rng = Math.random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/* ------------------------------------------------------------------ *
 * The shape table
 * ------------------------------------------------------------------ */

export const SHAPES = [
  /* ------------------------------- 2D ------------------------------- */
  {
    id: 'square',
    name: 'Square',
    kind: '2d',
    icon: '▢',
    dims: ['a'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: 'a²',
        plug: 'a × a',
        unit: 'cm²',
        dims: ['a'],
        value: (d) => d.a * d.a,
        dimSets: [{ a: 3 }, { a: 5 }, { a: 7 }, { a: 8 }, { a: 12 }],
      },
      {
        id: 'perimeter',
        label: 'Perimeter',
        quantity: 'length',
        formula: '4a',
        plug: '4 × a',
        unit: 'cm',
        dims: ['a'],
        value: (d) => 4 * d.a,
        dimSets: [{ a: 3 }, { a: 5 }, { a: 7 }, { a: 9 }, { a: 11 }],
      },
    ],
  },
  {
    id: 'rectangle',
    name: 'Rectangle',
    kind: '2d',
    icon: '▭',
    dims: ['l', 'b'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: 'l × b',
        plug: 'l × b',
        unit: 'cm²',
        dims: ['l', 'b'],
        value: (d) => d.l * d.b,
        dimSets: [
          { l: 12, b: 5 },
          { l: 9, b: 7 },
          { l: 15, b: 8 },
          { l: 20, b: 11 },
          { l: 6, b: 13 },
        ],
      },
      {
        id: 'perimeter',
        label: 'Perimeter',
        quantity: 'length',
        formula: '2(l + b)',
        plug: '2 × (l + b)',
        unit: 'cm',
        dims: ['l', 'b'],
        value: (d) => 2 * (d.l + d.b),
        dimSets: [
          { l: 12, b: 5 },
          { l: 9, b: 7 },
          { l: 15, b: 8 },
          { l: 20, b: 11 },
          { l: 6, b: 13 },
        ],
      },
    ],
  },
  {
    id: 'triangle',
    name: 'Triangle',
    kind: '2d',
    icon: '△',
    dims: ['b', 'h'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: '½bh',
        plug: '½ × b × h',
        unit: 'cm²',
        dims: ['b', 'h'],
        value: (d) => 0.5 * d.b * d.h,
        dimSets: [
          { b: 6, h: 4 },
          { b: 10, h: 7 },
          { b: 8, h: 9 },
          { b: 12, h: 5 },
          { b: 14, h: 6 },
        ],
      },
    ],
  },
  {
    id: 'parallelogram',
    name: 'Parallelogram',
    kind: '2d',
    icon: '▱',
    dims: ['b', 'h'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: 'b × h',
        plug: 'b × h',
        unit: 'cm²',
        dims: ['b', 'h'],
        value: (d) => d.b * d.h,
        dimSets: [
          { b: 7, h: 4 },
          { b: 9, h: 6 },
          { b: 12, h: 5 },
          { b: 8, h: 7 },
          { b: 15, h: 3 },
        ],
      },
    ],
  },
  {
    id: 'rhombus',
    name: 'Rhombus',
    kind: '2d',
    icon: '◇',
    dims: ['p', 'q'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: '½ × p × q',
        plug: '½ × p × q',
        unit: 'cm²',
        dims: ['p', 'q'],
        value: (d) => 0.5 * d.p * d.q,
        dimSets: [
          { p: 6, q: 8 },
          { p: 10, q: 6 },
          { p: 12, q: 8 },
          { p: 16, q: 10 },
          { p: 14, q: 6 },
        ],
      },
    ],
  },
  {
    id: 'trapezium',
    name: 'Trapezium',
    kind: '2d',
    icon: '⏢',
    dims: ['a', 'b', 'h'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: '½(a + b)h',
        plug: '½ × (a + b) × h',
        unit: 'cm²',
        dims: ['a', 'b', 'h'],
        value: (d) => 0.5 * (d.a + d.b) * d.h,
        dimSets: [
          { a: 6, b: 10, h: 4 },
          { a: 8, b: 12, h: 5 },
          { a: 5, b: 9, h: 6 },
          { a: 7, b: 13, h: 8 },
          { a: 10, b: 14, h: 3 },
        ],
      },
    ],
  },
  {
    id: 'circle',
    name: 'Circle',
    kind: '2d',
    icon: '◯',
    dims: ['r'],
    asks: [
      {
        id: 'area',
        label: 'Area',
        quantity: 'area',
        formula: 'πr²',
        plug: 'π × r × r',
        unit: 'cm²',
        needsPi: true,
        dims: ['r'],
        value: (d) => PI * d.r * d.r,
        dimSets: [{ r: 7 }, { r: 14 }, { r: 21 }, { r: 28 }, { r: 35 }],
      },
      {
        id: 'circumference',
        label: 'Circumference',
        quantity: 'length',
        formula: '2πr',
        plug: '2 × π × r',
        unit: 'cm',
        needsPi: true,
        dims: ['r'],
        value: (d) => 2 * PI * d.r,
        dimSets: [{ r: 7 }, { r: 14 }, { r: 21 }, { r: 28 }, { r: 35 }],
      },
    ],
  },

  /* ------------------------------- 3D ------------------------------- */
  {
    id: 'cube',
    name: 'Cube',
    kind: '3d',
    icon: '⬛',
    dims: ['a'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: 'a³',
        plug: 'a × a × a',
        unit: 'cm³',
        dims: ['a'],
        value: (d) => d.a ** 3,
        dimSets: [{ a: 3 }, { a: 4 }, { a: 5 }, { a: 6 }, { a: 7 }],
      },
      {
        id: 'surface',
        label: 'Total surface area',
        quantity: 'surface',
        formula: '6a²',
        plug: '6 × a × a',
        unit: 'cm²',
        dims: ['a'],
        value: (d) => 6 * d.a * d.a,
        dimSets: [{ a: 3 }, { a: 4 }, { a: 5 }, { a: 6 }, { a: 7 }],
      },
    ],
  },
  {
    id: 'cuboid',
    name: 'Cuboid',
    kind: '3d',
    icon: '▣',
    dims: ['l', 'b', 'h'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: 'l × b × h',
        plug: 'l × b × h',
        unit: 'cm³',
        dims: ['l', 'b', 'h'],
        value: (d) => d.l * d.b * d.h,
        dimSets: [
          { l: 12, b: 5, h: 4 },
          { l: 8, b: 6, h: 5 },
          { l: 10, b: 7, h: 3 },
          { l: 15, b: 4, h: 6 },
          { l: 9, b: 5, h: 8 },
        ],
      },
      {
        id: 'surface',
        label: 'Total surface area',
        quantity: 'surface',
        formula: '2(lb + bh + hl)',
        plug: '2 × (l × b + b × h + h × l)',
        unit: 'cm²',
        dims: ['l', 'b', 'h'],
        value: (d) => 2 * (d.l * d.b + d.b * d.h + d.h * d.l),
        dimSets: [
          { l: 12, b: 5, h: 4 },
          { l: 8, b: 6, h: 5 },
          { l: 10, b: 7, h: 3 },
          { l: 15, b: 4, h: 6 },
          { l: 9, b: 5, h: 8 },
        ],
      },
    ],
  },
  {
    id: 'cylinder',
    name: 'Cylinder',
    kind: '3d',
    icon: '⬭',
    dims: ['r', 'h'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: 'πr²h',
        plug: 'π × r × r × h',
        unit: 'cm³',
        needsPi: true,
        dims: ['r', 'h'],
        value: (d) => PI * d.r * d.r * d.h,
        dimSets: [
          { r: 7, h: 5 },
          { r: 7, h: 10 },
          { r: 7, h: 15 },
          { r: 7, h: 20 },
          { r: 14, h: 10 },
        ],
      },
      {
        id: 'lateral',
        label: 'Curved surface area',
        quantity: 'surface',
        formula: '2πrh',
        plug: '2 × π × r × h',
        unit: 'cm²',
        needsPi: true,
        dims: ['r', 'h'],
        value: (d) => 2 * PI * d.r * d.h,
        dimSets: [
          { r: 7, h: 5 },
          { r: 7, h: 10 },
          { r: 7, h: 15 },
          { r: 7, h: 20 },
          { r: 14, h: 10 },
        ],
      },
      {
        id: 'surface',
        label: 'Total surface area',
        quantity: 'surface',
        formula: '2πr(r + h)',
        plug: '2 × π × r × (r + h)',
        unit: 'cm²',
        needsPi: true,
        dims: ['r', 'h'],
        value: (d) => 2 * PI * d.r * (d.r + d.h),
        dimSets: [
          { r: 7, h: 5 },
          { r: 7, h: 10 },
          { r: 7, h: 15 },
          { r: 7, h: 20 },
          { r: 14, h: 10 },
        ],
      },
    ],
  },
  {
    id: 'cone',
    name: 'Cone',
    kind: '3d',
    icon: '▲',
    dims: ['r', 'h', 'l'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: '⅓πr²h',
        plug: '⅓ × π × r × r × h',
        unit: 'cm³',
        needsPi: true,
        dims: ['r', 'h'],
        value: (d) => (1 / 3) * PI * d.r * d.r * d.h,
        dimSets: [
          { r: 7, h: 24 },
          { r: 21, h: 20 },
          { r: 21, h: 28 },
          { r: 14, h: 48 },
          { r: 7, h: 12 },
        ],
      },
      {
        id: 'lateral',
        label: 'Curved surface area',
        quantity: 'surface',
        formula: 'πrl',
        plug: 'π × r × l',
        unit: 'cm²',
        needsPi: true,
        dims: ['r', 'h', 'l'],
        value: (d) => PI * d.r * d.l,
        dimSets: [
          { r: 7, h: 24, l: 25 },
          { r: 21, h: 20, l: 29 },
          { r: 21, h: 28, l: 35 },
          { r: 14, h: 48, l: 50 },
        ],
      },
      {
        id: 'surface',
        label: 'Total surface area',
        quantity: 'surface',
        formula: 'πr(l + r)',
        plug: 'π × r × (l + r)',
        unit: 'cm²',
        needsPi: true,
        dims: ['r', 'h', 'l'],
        value: (d) => PI * d.r * (d.l + d.r),
        dimSets: [
          { r: 7, h: 24, l: 25 },
          { r: 21, h: 20, l: 29 },
          { r: 21, h: 28, l: 35 },
          { r: 14, h: 48, l: 50 },
        ],
      },
    ],
  },
  {
    id: 'sphere',
    name: 'Sphere',
    kind: '3d',
    icon: '●',
    dims: ['r'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: '(4/3)πr³',
        plug: '(4/3) × π × r × r × r',
        unit: 'cm³',
        needsPi: true,
        dims: ['r'],
        value: (d) => (4 / 3) * PI * d.r ** 3,
        dimSets: [{ r: 21 }, { r: 42 }, { r: 63 }],
      },
      {
        id: 'surface',
        label: 'Surface area',
        quantity: 'surface',
        formula: '4πr²',
        plug: '4 × π × r × r',
        unit: 'cm²',
        needsPi: true,
        dims: ['r'],
        value: (d) => 4 * PI * d.r * d.r,
        dimSets: [{ r: 7 }, { r: 14 }, { r: 21 }],
      },
    ],
  },
  {
    id: 'hemisphere',
    name: 'Hemisphere',
    kind: '3d',
    icon: '◗',
    dims: ['r'],
    asks: [
      {
        id: 'volume',
        label: 'Volume',
        quantity: 'volume',
        formula: '(2/3)πr³',
        plug: '(2/3) × π × r × r × r',
        unit: 'cm³',
        needsPi: true,
        dims: ['r'],
        value: (d) => (2 / 3) * PI * d.r ** 3,
        dimSets: [{ r: 21 }, { r: 42 }, { r: 63 }],
      },
      {
        id: 'lateral',
        label: 'Curved surface area',
        quantity: 'surface',
        formula: '2πr²',
        plug: '2 × π × r × r',
        unit: 'cm²',
        needsPi: true,
        dims: ['r'],
        value: (d) => 2 * PI * d.r * d.r,
        dimSets: [{ r: 7 }, { r: 14 }, { r: 21 }],
      },
      {
        id: 'surface',
        label: 'Total surface area',
        quantity: 'surface',
        formula: '3πr²',
        plug: '3 × π × r × r',
        unit: 'cm²',
        needsPi: true,
        dims: ['r'],
        value: (d) => 3 * PI * d.r * d.r,
        dimSets: [{ r: 7 }, { r: 14 }, { r: 21 }],
      },
    ],
  },
]

/** Every dimension set is chosen to give a whole number, so the answer a
 *  player types is an integer. The float arithmetic behind π = 22/7 lands a
 *  hair under the integer (38,807.999…), so each ask rounds its own value. */
for (const shape of SHAPES) {
  for (const ask of shape.asks) {
    const raw = ask.value
    ask.value = (dims) => Math.round(raw(dims))
  }
}

export const SHAPE_MAP = Object.fromEntries(SHAPES.map((shape) => [shape.id, shape]))

/* ------------------------------------------------------------------ *
 * Working
 * ------------------------------------------------------------------ */

/** Fill a formula's dimensions in: `½ × (a + b) × h` → `½ × (6 + 10) × 4`. */
export function plugExpression(plug, dims, needsPi = false) {
  let out = plug
  const keys = Object.keys(dims).sort((x, y) => y.length - x.length)
  for (const key of keys) out = out.replace(new RegExp(`\\b${key}\\b`, 'g'), String(dims[key]))
  if (needsPi) out = out.replace(/π/g, '22/7')
  return out
}

/** Everything the tests need to re-derive an answer, in one place. */
export function mensurationSpecs() {
  const specs = []
  for (const shape of SHAPES) {
    for (const ask of shape.asks) {
      for (const dims of ask.dimSets) {
        specs.push({ variant: 'solve', shapeId: shape.id, askId: ask.id, dims })
      }
      specs.push({ variant: 'formula', shapeId: shape.id, askId: ask.id })
    }
  }
  return specs
}

const askOf = (shape, askId) => shape.asks.find((ask) => ask.id === askId)

const dimKey = (dims) => Object.values(dims).join('x')

const secondsFor = (ask, shape) =>
  MENSURATION_SECONDS + (ask.needsPi ? 6 : 0) + (shape.kind === '3d' ? 3 : 0)

/** The figure — the same dimensions, as the labels the drawing prints. */
function figureDisplay(shape, dims) {
  return {
    kind: 'figure',
    shape: shape.id,
    name: shape.name,
    dims: Object.fromEntries(Object.entries(dims).map(([key, value]) => [key, `${value} cm`])),
  }
}

function solveQuestion(spec) {
  const shape = SHAPE_MAP[spec.shapeId]
  const ask = askOf(shape, spec.askId)
  const value = ask.value(spec.dims)
  const plugged = plugExpression(ask.plug, spec.dims, ask.needsPi)
  const lines = [`${ask.label} = ${ask.formula}`]
  if (ask.needsPi) lines.push('Use π = 22/7.')
  lines.push(`${plugged} = ${fmt(value)}`)

  return {
    label: `${ask.label} of a ${shape.name.toLowerCase()}`,
    display: figureDisplay(shape, spec.dims),
    promptText: `Find the ${ask.label.toLowerCase()} of this ${shape.name.toLowerCase()}.${
      ask.needsPi ? ' (take π = 22/7)' : ''
    }`,
    kind: 'number',
    answer: value,
    answerDisplay: fmt(value),
    tolerance: 0,
    promptKey: `mens-solve-${shape.id}-${ask.id}-${dimKey(spec.dims)}`,
    inputHint: `the ${ask.label.toLowerCase()} in ${ask.unit}`,
    hint: `${ask.label} of a ${shape.name.toLowerCase()} = ${ask.formula}`,
    solution: lines,
    seconds: secondsFor(ask, shape),
  }
}

/** Three wrong formulas for the same quantity, always from the same table. */
function formulaOptions(shape, ask) {
  const all = SHAPES.flatMap((s) => s.asks)
  const distractors = []
  const add = (formula) => {
    if (distractors.length < 3 && formula !== ask.formula && !distractors.includes(formula)) {
      distractors.push(formula)
    }
  }
  all
    .filter((item) => item.quantity === ask.quantity)
    .forEach((item) => add(item.formula))
  /* Small pools (length has only a few) fall back to the whole table. */
  shuffle(all).forEach((item) => add(item.formula))
  return shuffle([ask.formula, ...distractors])
}

function formulaQuestion(spec) {
  const shape = SHAPE_MAP[spec.shapeId]
  const ask = askOf(shape, spec.askId)
  const letters = Object.fromEntries(ask.dims.map((key) => [key, key]))

  return {
    label: 'Which formula?',
    display: { kind: 'figure', shape: shape.id, name: shape.name, dims: letters },
    promptText: `Which formula gives the ${ask.label.toLowerCase()} of a ${shape.name.toLowerCase()}?`,
    kind: 'choice',
    options: formulaOptions(shape, ask),
    answer: ask.formula,
    answerDisplay: ask.formula,
    promptKey: `mens-formula-${shape.id}-${ask.id}`,
    hint: 'Match the letters to the picture — and mind the squares, halves and thirds.',
    solution: [
      `${ask.label} of a ${shape.name.toLowerCase()} = ${ask.formula}`,
      `The figure shows the dimensions to put into that formula.`,
    ],
    seconds: MENSURATION_SECONDS,
  }
}

/* ------------------------------------------------------------------ *
 * Deck & builder — the shape questions.js expects of every topic
 * ------------------------------------------------------------------ */

export function mensurationDeck(rng = Math.random) {
  return shuffle(
    mensurationSpecs().map((spec) => ({ topic: 'mensuration', ...spec })),
    rng,
  )
}

export function mensurationQuestion(spec) {
  return spec.variant === 'formula' ? formulaQuestion(spec) : solveQuestion(spec)
}
