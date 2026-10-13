/**
 * Seating puzzles on two tables — a circle inside a circle, a triangle inside a
 * triangle, a square inside a square, a pentagon inside a pentagon, a hexagon
 * inside a hexagon.
 *
 * Both rings hold the same number of seats and line up *column by column*:
 * inner seat 1 sits directly inside outer seat 1, and each ring is numbered
 * 1 → n clockwise from the top.
 *
 * A whole ring faces the same way, and the puzzle fixes which:
 *
 *   "Facing each other" — the outer ring looks at the centre and the inner ring
 *   looks away, so the two people in every column are staring at each other.
 *   "Facing away"       — the other way round, so every column is a pair with
 *   their backs to each other.
 *
 * As in the exam question, the puzzle *tells* the solver who is in which circle
 * (they are shown in two groups), so the clues only have to place them:
 *
 *   - left / right / between / opposite / 1-2-3 apart, all inside one circle;
 *   - "face to face" / "back to back", which is the one clue that lines the two
 *     circles up with each other;
 *
 * and left and right are counted from the person named in the clue: someone
 * facing the centre has their left hand clockwise, someone facing away has it
 * anticlockwise.
 *
 * A puzzle is "solved" when the seating satisfies every clue. Rotating the
 * whole arrangement by a seat gives another correct answer, and every generated
 * puzzle has exactly one answer up to that rotation.
 */
import { NAMES, SHAPE_MAP, clueText } from './seating.js'

export const RING_CONFIGS = [
  {
    id: 'faceToFace',
    label: 'Facing each other',
    outer: 'in',
    inner: 'out',
    blurb:
      'The outer circle faces the centre and the inner circle faces away, so the two people in every column are looking straight at each other.',
  },
  {
    id: 'backToBack',
    label: 'Facing away from each other',
    outer: 'out',
    inner: 'in',
    blurb:
      'The outer circle faces away from the centre and the inner circle faces it, so the two people in every column have their backs to each other.',
  },
]

export const RING_CONFIG_MAP = Object.fromEntries(RING_CONFIGS.map((c) => [c.id, c]))

const RING_SHAPE_SPECS = [
  { id: 'circle', perRing: [3, 4, 5], blurb: 'A circle inside a circle — 3, 4 or 5 people in each' },
  { id: 'triangle', perRing: [3], blurb: 'A triangle inside a triangle — 3 people in each' },
  { id: 'square', perRing: [4], blurb: 'A square inside a square — 4 people in each' },
  { id: 'pentagon', perRing: [5], blurb: 'A pentagon inside a pentagon — 5 people in each' },
]

export const RING_SHAPES = RING_SHAPE_SPECS.map((spec) => ({
  ...SHAPE_MAP[spec.id],
  perRing: spec.perRing,
  blurb: spec.blurb,
}))

export const RING_SHAPE_MAP = Object.fromEntries(RING_SHAPES.map((shape) => [shape.id, shape]))

/** Above this many people the search stops being instant on every click. */
export const MAX_RING_PEOPLE = 10

const mod = (value, n) => ((value % n) + n) % n

/** Someone facing the centre has their left hand clockwise. */
const leftStep = (facing) => (facing === 'in' ? 1 : -1)

const OUTER_RADIUS = 0.4
const INNER_RADIUS = 0.21

export function ringClampSeats(shapeId, perRing) {
  const shape = RING_SHAPE_MAP[shapeId] ?? RING_SHAPE_MAP.circle
  const wanted = Number(perRing)
  return shape.perRing.includes(wanted) ? wanted : shape.perRing[0]
}

/**
 * @returns {{shape:object, shapeId:string, seats:number, config:object,
 *            rings:{name:string, facing:string, radius:number}[],
 *            people:string[]}}
 */
export function ringLayout({ shapeId = 'circle', perRing = 3, configId = 'faceToFace' } = {}) {
  const shape = RING_SHAPE_MAP[shapeId] ?? RING_SHAPE_MAP.circle
  const config = RING_CONFIG_MAP[configId] ?? RING_CONFIGS[0]
  const seats = ringClampSeats(shape.id, perRing)
  return {
    shape,
    shapeId: shape.id,
    seats,
    config,
    rings: [
      { name: 'outer', facing: config.outer, radius: OUTER_RADIUS },
      { name: 'inner', facing: config.inner, radius: INNER_RADIUS },
    ],
    people: NAMES.slice(0, seats * 2),
  }
}

/** Seat positions per ring, plus the angle each person looks along. */
export function ringPositions(layout) {
  return layout.rings.map((ring, index) => {
    const points = []
    for (let column = 0; column < layout.seats; column += 1) {
      const degrees = -90 + (column * 360) / layout.seats
      const angle = (degrees * Math.PI) / 180
      points.push({
        x: 0.5 + ring.radius * Math.cos(angle),
        y: 0.5 + ring.radius * Math.sin(angle),
        column,
        /** Rotation for the little arrow showing which way this person faces. */
        facingDegrees: degrees + 90 + (ring.facing === 'in' ? 180 : 0),
      })
    }
    return { ring: index, name: ring.name, facing: ring.facing, radius: ring.radius, points }
  })
}

/* ------------------------------------------------------------------- clues */

const clueKey = (clue) =>
  [clue.type, clue.a, clue.b ?? '', clue.c ?? '', clue.k ?? ''].join('|')

/**
 * Does one clue hold for a partial seating?
 * @param {object} clue
 * @param {Map<string, {ring:number, column:number}>} at
 * @param {object} layout
 * @returns {boolean|null} null when the clue cannot be judged yet
 */
export function ringClueHolds(clue, at, layout) {
  const n = layout.seats
  const pa = at.get(clue.a)
  const pb = at.get(clue.b)
  if (!pa || !pb) return null
  const facingOf = (place) => layout.rings[place.ring].facing

  switch (clue.type) {
    case 'left':
    case 'right': {
      const step = leftStep(facingOf(pb))
      const delta = mod(pa.column - pb.column, n)
      return clue.type === 'left' ? delta === mod(step * clue.k, n) : delta === mod(-step * clue.k, n)
    }
    case 'between': {
      const pc = at.get(clue.c)
      if (!pc) return null
      if (pa.ring !== pb.ring || pa.ring !== pc.ring) return false
      const one = mod(pa.column + 1, n) === pb.column && mod(pa.column - 1, n) === pc.column
      const two = mod(pa.column - 1, n) === pb.column && mod(pa.column + 1, n) === pc.column
      return one || two
    }
    case 'opposite':
      return n % 2 === 0 && pa.ring === pb.ring && mod(pa.column - pb.column, n) === n / 2
    case 'gap': {
      if (pa.ring !== pb.ring) return false
      const d = mod(pa.column - pb.column, n)
      return d === clue.k + 1 || n - d === clue.k + 1
    }
    case 'notNeighbour': {
      if (pa.ring !== pb.ring) return true
      const d = mod(pa.column - pb.column, n)
      return d !== 1 && d !== n - 1
    }
    case 'facing':
      return pa.ring !== pb.ring && pa.column === pb.column
    default:
      return null
  }
}

/** Every true statement about a two-ring arrangement that is worth asking. */
function candidateRingClues(seating, layout) {
  const n = layout.seats
  const maxK = Math.min(3, n - 1)
  const people = layout.people.map((name) => ({ name, ...seating.get(name) }))
  const out = []

  for (const a of people) {
    for (const b of people) {
      if (a.name === b.name) continue

      if (a.ring !== b.ring) {
        // The one clue that ties the two circles together.
        if (a.column === b.column) {
          out.push({
            type: 'facing',
            a: a.name,
            b: b.name,
            faceToFace: layout.config.id === 'faceToFace',
          })
        }
        continue
      }

      const step = leftStep(layout.rings[b.ring].facing)
      const left = mod(step * (a.column - b.column), n)
      if (left >= 1 && left <= maxK) out.push({ type: 'left', a: a.name, b: b.name, k: left })
      const right = mod(-step * (a.column - b.column), n)
      if (right >= 1 && right <= maxK) out.push({ type: 'right', a: a.name, b: b.name, k: right })

      const d = mod(a.column - b.column, n)
      if (n % 2 === 0 && d === n / 2) out.push({ type: 'opposite', a: a.name, b: b.name })
      const gap = Math.min(d, n - d) - 1
      if (gap >= 1 && gap <= 3) out.push({ type: 'gap', a: a.name, b: b.name, k: gap })
      if (d !== 1 && d !== n - 1) out.push({ type: 'notNeighbour', a: a.name, b: b.name })
    }

    const ringMates = people.filter((p) => p.ring === a.ring)
    const leftMate = ringMates.find((p) => p.column === mod(a.column + 1, n))
    const rightMate = ringMates.find((p) => p.column === mod(a.column - 1, n))
    if (leftMate && rightMate) {
      out.push({ type: 'between', a: a.name, b: leftMate.name, c: rightMate.name })
    }
  }

  const seen = new Set()
  return out.filter((clue) => {
    const k = clueKey(clue)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/* ------------------------------------------------------------------ search */

/** Every (ring, column) a given person may take. */
function slotsFor(name, layout, membership) {
  const ring = membership ? membership.get(name) : null
  const rings = ring === null || ring === undefined ? layout.rings.map((_, i) => i) : [ring]
  const slots = []
  for (const index of rings) {
    for (let column = 0; column < layout.seats; column += 1) slots.push({ ring: index, column })
  }
  return slots
}

const clueNames = (clue) => [clue.a, clue.b, clue.c].filter(Boolean)

/**
 * Get a search ready: who to place first, which slots each person may take, and
 * which clues each person has to answer for.
 *
 * The order matters more than anything else — a person is only judged on the
 * clues they take part in, so seating people who share clues next to each other
 * lets the search throw a branch away as early as possible. Without this a
 * twelve-person puzzle takes minutes instead of milliseconds.
 */
function prepare(clues, layout, anchor, membership) {
  const byPerson = new Map(layout.people.map((name) => [name, []]))
  for (const clue of clues) {
    for (const name of clueNames(clue)) byPerson.get(name)?.push(clue)
  }

  const order = anchor ? [anchor] : []
  const placed = new Set(order)
  const left = layout.people.filter((name) => name !== anchor)
  while (left.length) {
    let bestAt = 0
    let bestScore = -Infinity
    for (let i = 0; i < left.length; i += 1) {
      const mine = byPerson.get(left[i])
      const linked = mine.filter((clue) =>
        clueNames(clue).some((name) => name !== left[i] && placed.has(name)),
      ).length
      const score = linked * 10 + mine.length
      if (score > bestScore) {
        bestScore = score
        bestAt = i
      }
    }
    const chosen = left.splice(bestAt, 1)[0]
    order.push(chosen)
    placed.add(chosen)
  }

  return {
    order,
    byPerson,
    slots: new Map(layout.people.map((name) => [name, slotsFor(name, layout, membership)])),
  }
}

/**
 * Count seatings that satisfy every clue, stopping once `limit` is reached.
 *
 * When `anchor` is given that person's column is fixed to 0. Rotating a valid
 * seating by one seat always gives another valid one, so each family of
 * rotations has exactly one member with the anchor in column 0 — which makes
 * "the puzzle is unique up to rotation" read simply as "the count is 1".
 */
export function countRingSolutions(
  clues,
  layout,
  { limit = Infinity, anchor = null, membership = null } = {},
) {
  const at = new Map()
  const taken = new Set()
  const { order, byPerson, slots } = prepare(clues, layout, anchor, membership)
  let found = 0

  const dfs = (index) => {
    if (found >= limit) return
    if (index === order.length) {
      found += 1
      return
    }
    const name = order[index]
    const pinned = anchor !== null && name === anchor
    for (const slot of slots.get(name)) {
      if (pinned && slot.column !== 0) continue
      const key = `${slot.ring}:${slot.column}`
      if (taken.has(key)) continue
      at.set(name, slot)
      taken.add(key)
      const ok = byPerson.get(name).every((clue) => ringClueHolds(clue, at, layout) !== false)
      if (ok) dfs(index + 1)
      at.delete(name)
      taken.delete(key)
    }
  }

  dfs(0)
  return found
}

/** Every seating that satisfies the clues, as `Map<name, {ring, column}>`. */
export function solveRingSolutions(clues, layout, { membership = null } = {}) {
  const at = new Map()
  const taken = new Set()
  const { order, byPerson, slots } = prepare(clues, layout, null, membership)
  const out = []

  const dfs = (index) => {
    if (index === order.length) {
      out.push(new Map(at))
      return
    }
    const name = order[index]
    for (const slot of slots.get(name)) {
      const key = `${slot.ring}:${slot.column}`
      if (taken.has(key)) continue
      at.set(name, slot)
      taken.add(key)
      const ok = byPerson.get(name).every((clue) => ringClueHolds(clue, at, layout) !== false)
      if (ok) dfs(index + 1)
      at.delete(name)
      taken.delete(key)
    }
  }

  dfs(0)
  return out
}

/** Which circle each person ended up in, outer first. */
export function ringMembership(seating, layout) {
  return layout.rings.map((_, index) =>
    layout.people.filter((name) => seating.get(name).ring === index),
  )
}

export function membershipMap(rows) {
  const map = new Map()
  rows.forEach((names, ring) => names.forEach((name) => map.set(name, ring)))
  return map
}

/** Names by column, per ring. */
export function ringSolutionRows(seating, layout) {
  return layout.rings.map((_, index) => {
    const row = new Array(layout.seats).fill(null)
    for (const name of layout.people) {
      const place = seating.get(name)
      if (place.ring === index) row[place.column] = name
    }
    return row
  })
}

/** Rotation-independent signature of a seating, for comparing two answers. */
export function canonicalRing(seating, layout) {
  const n = layout.seats
  let best = null
  for (let shift = 0; shift < n; shift += 1) {
    const rows = layout.rings.map((_, index) => {
      const row = new Array(n)
      for (const name of layout.people) {
        const place = seating.get(name)
        if (place.ring === index) row[mod(place.column - shift, n)] = name
      }
      return row.join(',')
    })
    const signature = rows.join('|')
    if (best === null || signature < best) best = signature
  }
  return best
}

/* --------------------------------------------------------------- generator */

function shuffle(list, rng) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const targetClues = (people) => (people <= 6 ? 3 : people <= 8 ? 4 : 5)
/** Ten people genuinely need a few more clues than six; this is only a runaway
 *  guard — the pruning pass trims the set back. */
const MAX_CLUES = 12
/** How long the picky chooser may spend before the quick path takes over. */
const GREEDY_BUDGET = 120
/** While choosing, seatings are only counted this far. Stopping as soon as half
 *  a dozen turns up is what keeps the search instant — the winning set is then
 *  checked exactly, once. */
const GREEDY_LIMIT = 6
/** Candidates weighed against each other at each step. Judging every true clue
 *  every time is what made the bigger tables crawl; the best of a few dozen is
 *  near enough, and the final set is checked exactly either way. */
const SAMPLE = 56

function randomSeating(layout, rng) {
  const seating = new Map()
  const taken = new Set()
  for (const name of shuffle(layout.people, rng)) {
    const ring = Math.floor(rng() * layout.rings.length)
    let column = Math.floor(rng() * layout.seats)
    let guard = 0
    while (taken.has(`${ring}:${column}`) && guard < 200) {
      column = (column + 1) % layout.seats
      guard += 1
    }
    taken.add(`${ring}:${column}`)
    seating.set(name, { ring, column })
  }
  return seating
}

/**
 * Pick clues the patient way: repeatedly add the true clue that leaves the
 * fewest seatings standing. Gives short, nicely interlocked puzzles, but on a
 * ten-seat table it can take a second — so it is on a clock.
 * @returns {object[]|null}
 */
function greedyClues(pool, layout, anchor, membership, deadline) {
  const chosen = []
  let current = Infinity
  let cursor = 0

  while (chosen.length < MAX_CLUES) {
    if (Date.now() > deadline) return null
    const shortlist = []
    while (shortlist.length < SAMPLE && cursor < pool.length) {
      const clue = pool[cursor]
      cursor += 1
      if (!chosen.some((c) => clueKey(c) === clueKey(clue))) shortlist.push(clue)
    }
    if (!shortlist.length) return null

    let best = null
    let bestCount = current
    for (const clue of shortlist) {
      const total = countRingSolutions([...chosen, clue], layout, {
        anchor,
        limit: GREEDY_LIMIT,
        membership,
      })
      if (total < bestCount) {
        bestCount = total
        best = clue
        if (bestCount === 1) break
      }
    }
    if (!best) return null
    chosen.push(best)
    current = bestCount
    if (bestCount === 1) return chosen
  }
  return null
}

/**
 * The quick path: line each circle up with one face-to-face clue, then walk
 * round each circle linking person to person. Always pins the seating down, and
 * costs nothing to build whatever the size of the table.
 * @returns {object[]|null}
 */
function chainClues(layout, seating, rng) {
  const n = layout.seats
  const maxK = Math.min(3, n - 1)
  const at = (name) => seating.get(name)
  const ofRing = (ring) => layout.people.filter((name) => at(name).ring === ring)
  const firstOf = (ring) => ofRing(ring).find((name) => at(name).column === 0)

  const outerFirst = firstOf(0)
  const innerFirst = firstOf(1)
  if (!outerFirst || !innerFirst) return null

  const clues = [
    {
      type: 'facing',
      a: outerFirst,
      b: innerFirst,
      faceToFace: layout.config.id === 'faceToFace',
    },
  ]

  for (const ring of [0, 1]) {
    const step = leftStep(layout.rings[ring].facing)
    const chain = [firstOf(ring), ...shuffle(ofRing(ring).filter((name) => name !== firstOf(ring)), rng)]
    for (let i = 1; i < chain.length; i += 1) {
      const from = chain[i - 1]
      const to = chain[i]
      const away = at(to).column - at(from).column
      const left = mod(step * away, n)
      const right = mod(-step * away, n)
      if (left >= 1 && left <= maxK) clues.push({ type: 'left', a: to, b: from, k: left })
      else if (right >= 1 && right <= maxK) clues.push({ type: 'right', a: to, b: from, k: right })
      else return null
    }
  }
  return clues
}

/**
 * Build a two-ring puzzle whose clues pin the seating down to a single rotation.
 * @returns {object|null}
 */
export function generateRingPuzzle({
  shapeId = 'circle',
  perRing = 3,
  configId = null,
  rng = Math.random,
} = {}) {
  const config = configId
    ? RING_CONFIG_MAP[configId] ?? RING_CONFIGS[0]
    : RING_CONFIGS[Math.floor(rng() * RING_CONFIGS.length)]
  const layout = ringLayout({ shapeId, perRing, configId: config.id })
  const anchor = layout.people[0]
  const target = targetClues(layout.people.length)
  const shapeWord = layout.shape.name.toLowerCase()

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const seating = randomSeating(layout, rng)
    const membershipRows = ringMembership(seating, layout)
    const membership = membershipMap(membershipRows)
    const pool = shuffle(candidateRingClues(seating, layout), rng)
    const pins = (clues) =>
      countRingSolutions(clues, layout, { anchor, limit: 2, membership }) === 1

    let chosen = greedyClues(pool, layout, anchor, membership, Date.now() + GREEDY_BUDGET)
    // Only the chooser counted a handful of seatings at a time, so confirm the
    // set really does pin one arrangement before handing it to a player.
    if (chosen && !pins(chosen)) chosen = null
    if (!chosen) chosen = chainClues(layout, seating, rng)
    if (chosen && !pins(chosen)) chosen = null
    // Last resort: every true clue about this table, which always pins it.
    if (!chosen) chosen = pool
    if (!pins(chosen)) continue

    // Drop any clue the others already imply, so the list stays short.
    for (let i = chosen.length - 1; i >= 0; i -= 1) {
      const trial = chosen.filter((_, index) => index !== i)
      if (pins(trial)) chosen.splice(i, 1)
    }

    for (const clue of pool) {
      if (chosen.length >= target) break
      if (chosen.some((c) => clueKey(c) === clueKey(clue))) continue
      chosen.push(clue)
    }

    return {
      kind: 'rings',
      shapeId: layout.shapeId,
      shape: layout.shape,
      layout,
      config,
      seats: layout.seats,
      membershipRows,
      membership,
      solution: ringSolutionRows(seating, layout),
      solutionMap: seating,
      clues: chosen.map((clue) => ({ ...clue, key: clueKey(clue), text: clueText(clue) })),
      title: `${layout.people.length} people, a ${shapeWord} inside a ${shapeWord}`,
    }
  }

  return null
}

/* --------------------------------------------------------------- checking */

/**
 * Mark a placement against every clue.
 * @param {object} puzzle
 * @param {(string|null)[][]} placement names by column, per ring
 */
export function checkRingSeating(puzzle, placement) {
  const { layout } = puzzle
  const at = new Map()
  placement.forEach((row, ring) => {
    row.forEach((name, column) => {
      if (name) at.set(name, { ring, column })
    })
  })

  const placed = placement.flat().filter(Boolean)
  const complete =
    placement.length === layout.rings.length &&
    placement.every((row) => row.length === layout.seats) &&
    placed.length === layout.people.length &&
    new Set(placed).size === layout.people.length

  const results = puzzle.clues.map((clue) => ({ clue, ok: ringClueHolds(clue, at, layout) }))
  return {
    complete,
    solved: complete && results.every((r) => r.ok === true),
    results,
    failures: results.filter((r) => r.ok === false).map((r) => r.clue),
    unknown: results.filter((r) => r.ok === null).length,
  }
}

/** "outer circle: E, B, C, F" — for the reveal. */
export function describeRingSeating(puzzle) {
  return puzzle.solution.map(
    (row, index) => `${puzzle.layout.rings[index].name} circle: ${row.join(', ')}`,
  )
}
