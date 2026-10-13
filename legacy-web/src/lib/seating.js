/**
 * Seating-arrangement reasoning puzzles.
 *
 * `seats` people sit on `seats` numbered positions around a table (a circle, or
 * the corners/sides of a regular polygon), and *everyone faces the centre*. As
 * you look at the table from above the positions run clockwise, and for a
 * person facing the centre the left hand points clockwise, which is the rule
 * every clue below follows:
 *
 *   seat(X) = (seat(Y) + k) mod n   ⇔  "X is k-th to the left of Y"
 *   seat(X) = (seat(Y) − k) mod n   ⇔  "X is k-th to the right of Y"
 *   "k-th to the left/right" means k seats away, so k = 1 is the neighbour.
 *
 * Every clue is *relative*, so rotating a valid seating by one seat yields
 * another valid seating. A puzzle is therefore "solved" when the arrangement on
 * the board satisfies every clue — any rotation of it is accepted, exactly the
 * way the answer to a real reasoning problem is stated.
 */

/** Seats to fill. A single table uses up to 8; a table inside a table uses up
 *  to 6 in each ring, so twelve names are available. */
export const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L']

const ORDINALS = ['', 'immediately', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh']

export const SHAPES = [
  {
    id: 'circle',
    name: 'Circle',
    icon: '◯',
    vertices: 0,
    seatCounts: [4, 5, 6, 7, 8],
    blurb: 'Round table — 4 to 8 people',
    accent: 'sky',
  },
  {
    id: 'triangle',
    name: 'Triangle',
    icon: '△',
    vertices: 3,
    seatCounts: [3, 6],
    blurb: 'Triangular table — 3 or 6 people',
    accent: 'emerald',
  },
  {
    id: 'square',
    name: 'Square',
    icon: '◻',
    vertices: 4,
    seatCounts: [4, 8],
    blurb: 'Square table — 4 or 8 people',
    accent: 'amber',
  },
  {
    id: 'pentagon',
    name: 'Pentagon',
    icon: '⬠',
    vertices: 5,
    seatCounts: [5],
    blurb: 'Pentagonal table — 5 people',
    accent: 'violet',
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    icon: '⬡',
    vertices: 6,
    seatCounts: [6],
    blurb: 'Hexagonal table — 6 people',
    accent: 'indigo',
  },
  {
    id: 'heptagon',
    name: 'Heptagon',
    icon: '⬢',
    vertices: 7,
    seatCounts: [7],
    blurb: 'Seven-sided table — 7 people',
    accent: 'rose',
  },
  {
    id: 'octagon',
    name: 'Octagon',
    icon: '⬣',
    vertices: 8,
    seatCounts: [8],
    blurb: 'Eight-sided table — 8 people',
    accent: 'orange',
  },
]

export const SHAPE_MAP = Object.fromEntries(SHAPES.map((shape) => [shape.id, shape]))

const mod = (value, n) => ((value % n) + n) % n

/* ------------------------------------------------------------------ layout */

/** Normalised (0 → 1) square coordinates of every seat, seat 1 at the top. */
export function seatPositions(seats, radius = 0.36) {
  const points = []
  for (let i = 0; i < seats; i += 1) {
    const angle = ((-90 + (i * 360) / seats) * Math.PI) / 180
    points.push({ x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) })
  }
  return points
}

/** Corners of the table outline. With 2× as many seats as corners the extra
 *  seats land exactly on the sides' midpoints, which is how these tables are
 *  really laid out. */
export function tableOutline(shape, radius = 0.36) {
  if (!shape.vertices) return null
  const points = []
  for (let j = 0; j < shape.vertices; j += 1) {
    const angle = ((-90 + (j * 360) / shape.vertices) * Math.PI) / 180
    points.push({ x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) })
  }
  return points
}

export function clampSeats(shape, seats) {
  const wanted = Number(seats)
  if (shape.seatCounts.includes(wanted)) return wanted
  return shape.seatCounts[0]
}

/* ------------------------------------------------------------------- clues */

export function clueText(clue) {
  const { type, a, b, c, k } = clue
  switch (type) {
    case 'left':
      return k === 1
        ? `${a} is sitting immediately to the left of ${b}.`
        : `${a} is sitting ${ORDINALS[k]} to the left of ${b}.`
    case 'right':
      return k === 1
        ? `${a} is sitting immediately to the right of ${b}.`
        : `${a} is sitting ${ORDINALS[k]} to the right of ${b}.`
    case 'between':
      return `${a} is sitting between ${b} and ${c}.`
    case 'opposite':
      return `${a} is sitting opposite ${b}.`
    case 'gap':
      return k === 1
        ? `Exactly one person is sitting between ${a} and ${b}.`
        : `Exactly ${k} people are sitting between ${a} and ${b}.`
    case 'notNeighbour':
      return `${a} is not sitting next to ${b}.`
    // Two-ring puzzles only
    case 'facing':
      return clue.faceToFace
        ? `${a} is sitting directly face to face with ${b}.`
        : `${a} is sitting directly back to back with ${b}.`
    default:
      return ''
  }
}

/**
 * Does one clue hold for a partial seating?
 * @param {{type:string,a:string,b:string,c?:string,k?:number}} clue
 * @param {Map<string, number>} at person → seat index
 * @param {number} seats
 * @returns {boolean|null} null when the clue cannot be judged yet
 */
export function clueHolds(clue, at, seats) {
  const pa = at.get(clue.a)
  const pb = at.get(clue.b)
  if (pa === undefined || pb === undefined) return null

  if (clue.type === 'between') {
    const pc = at.get(clue.c)
    if (pc === undefined) return null
    return (
      (mod(pa + 1, seats) === pb && mod(pa - 1, seats) === pc) ||
      (mod(pa - 1, seats) === pb && mod(pa + 1, seats) === pc)
    )
  }

  const d = mod(pa - pb, seats) // seats from b to a, going clockwise
  switch (clue.type) {
    case 'left':
      return d === clue.k
    case 'right':
      return d === mod(-clue.k, seats)
    case 'opposite':
      return seats % 2 === 0 && d === seats / 2
    case 'gap':
      return d === clue.k + 1 || seats - d === clue.k + 1
    case 'notNeighbour':
      return seats > 3 && d !== 1 && d !== seats - 1
    default:
      return null
  }
}

const key = (clue) => [clue.type, clue.a, clue.b ?? '', clue.c ?? '', clue.k ?? ''].join('|')

/** Every true statement about an arrangement that is worth asking. */
function candidateClues(order, seats) {
  const at = new Map(order.map((name, seat) => [name, seat]))
  const out = []
  const maxK = Math.min(3, seats - 1)

  for (const a of order) {
    for (const b of order) {
      if (a === b) continue
      const d = mod(at.get(a) - at.get(b), seats)
      if (d >= 1 && d <= maxK) out.push({ type: 'left', a, b, k: d })
      const right = mod(at.get(b) - at.get(a), seats)
      if (right >= 1 && right <= maxK) out.push({ type: 'right', a, b, k: right })
      if (seats % 2 === 0 && d === seats / 2) out.push({ type: 'opposite', a, b })
      const gap = Math.min(d, seats - d) - 1
      if (gap >= 1 && gap <= 3) out.push({ type: 'gap', a, b, k: gap })
      if (seats > 3 && d !== 1 && d !== seats - 1) out.push({ type: 'notNeighbour', a, b })
    }
    const left = order[mod(at.get(a) + 1, seats)]
    const right = order[mod(at.get(a) - 1, seats)]
    out.push({ type: 'between', a, b: left, c: right })
  }

  const seen = new Set()
  return out.filter((clue) => {
    const k = key(clue)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/**
 * Count seatings that satisfy every clue, stopping once we pass `limit`.
 * The DFS places one person per seat and rejects a branch as soon as a clue
 * whose people are all placed is broken.
 */
function countSolutions(clues, seats, limit) {
  const names = NAMES.slice(0, seats)
  const at = new Map()
  let found = 0

  const consistent = () => clues.every((clue) => clueHolds(clue, at, seats) !== false)

  const dfs = (seat) => {
    if (found > limit) return
    if (seat === seats) {
      found += 1
      return
    }
    for (const name of names) {
      if (at.has(name)) continue
      at.set(name, seat)
      if (consistent()) dfs(seat + 1)
      at.delete(name)
    }
  }

  dfs(0)
  return found
}

/** Every seating that satisfies the clues (used by the tests and the solver). */
export function solveSeating(clues, seats) {
  const names = NAMES.slice(0, seats)
  const at = new Map()
  const placed = new Array(seats).fill(null)
  const out = []

  const consistent = () => clues.every((clue) => clueHolds(clue, at, seats) !== false)

  const dfs = (seat) => {
    if (seat === seats) {
      out.push([...placed])
      return
    }
    for (const name of names) {
      if (at.has(name)) continue
      at.set(name, seat)
      placed[seat] = name
      if (consistent()) dfs(seat + 1)
      at.delete(name)
      placed[seat] = null
    }
  }

  dfs(0)
  return out
}

/* -------------------------------------------------------------- generator */

function shuffle(list, rng) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** How many clues a puzzle of this size should show, once uniqueness is reached. */
const targetClues = (seats) => (seats <= 4 ? 3 : seats <= 6 ? 4 : 5)

/** Candidates weighed up against each other at every greedy step. */
const SHORTLIST = 20

/** While choosing, seatings are only counted this may times — enough to tell a
 *  promising clue from a weak one without paying for an exact count. */
const gradeLimit = (seats) => seats * 4

/** Hard cap on how many clues a puzzle may carry, however stubborn it is. */
const MAX_CLUES = 8

/**
 * Build a puzzle whose clues pin the seating down to a single rotation.
 *
 * Clues are added greedily — from a shortlist the clue that leaves the fewest
 * seatings is kept — and the search stops the moment the count drops to exactly
 * `seats`, i.e. the `seats` rotations of one arrangement. That keeps the clue
 * list short; a few more true clues are then padded on so the puzzle reads like
 * a real one.
 *
 * @returns {{shapeId:string, shape:object, seats:number, solution:string[],
 *            clues:object[], title:string}|null}
 */
export function generatePuzzle({ shapeId = 'circle', seats = 6, rng = Math.random } = {}) {
  const shape = SHAPE_MAP[shapeId] ?? SHAPE_MAP.circle
  const count = clampSeats(shape, seats)
  const target = targetClues(count)

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const order = shuffle(NAMES.slice(0, count), rng)
    const pool = shuffle(candidateClues(order, count), rng)
    const chosen = []
    let cursor = 0
    let unique = false

    while (!unique && chosen.length < MAX_CLUES && cursor < pool.length) {
      const shortlist = []
      while (shortlist.length < SHORTLIST && cursor < pool.length) {
        const clue = pool[cursor]
        cursor += 1
        if (!chosen.some((c) => key(c) === key(clue))) shortlist.push(clue)
      }
      if (!shortlist.length) break

      let best = shortlist[0]
      let bestCount = Infinity
      for (const clue of shortlist) {
        const total = countSolutions([...chosen, clue], count, gradeLimit(count))
        if (total < bestCount) {
          bestCount = total
          best = clue
        }
        if (bestCount === count) break
      }
      chosen.push(best)
      if (bestCount === count) unique = true
    }

    if (!unique) continue

    // Drop any clue the rest already imply, so the list stays as short as the
    // puzzle allows.
    for (let i = chosen.length - 1; i >= 0; i -= 1) {
      const trial = chosen.filter((_, index) => index !== i)
      if (countSolutions(trial, count, count) === count) chosen.splice(i, 1)
    }

    for (const clue of pool) {
      if (chosen.length >= target) break
      if (chosen.some((c) => key(c) === key(clue))) continue
      chosen.push(clue)
    }

    return {
      shapeId: shape.id,
      shape,
      seats: count,
      solution: order,
      clues: chosen.map((clue) => ({ ...clue, key: key(clue), text: clueText(clue) })),
      title: `${count} people around a ${shape.name.toLowerCase()}`,
    }
  }

  return null
}

/* --------------------------------------------------------------- checking */

/** Canonical rotation of an arrangement, so two answers can be compared. */
export function canonical(order) {
  const n = order.length
  let best = null
  for (let shift = 0; shift < n; shift += 1) {
    const rotated = order.map((_, i) => order[mod(i + shift, n)]).join(',')
    if (best === null || rotated < best) best = rotated
  }
  return best
}

/**
 * Mark a placement against every clue.
 * @param {object} puzzle
 * @param {(string|null)[]} placement names by seat
 */
export function checkSeating(puzzle, placement) {
  const at = new Map()
  placement.forEach((name, seat) => {
    if (name) at.set(name, seat)
  })

  const results = puzzle.clues.map((clue) => ({ clue, ok: clueHolds(clue, at, puzzle.seats) }))
  const complete = placement.filter(Boolean).length === puzzle.seats

  return {
    complete,
    solved: complete && results.every((r) => r.ok === true),
    results,
    failures: results.filter((r) => r.ok === false).map((r) => r.clue),
    unknown: results.filter((r) => r.ok === null).length,
  }
}

/** "Seat 1: A" … for the reveal. */
export function describeSeating(order) {
  return order.map((name, seat) => `Seat ${seat + 1}: ${name}`)
}

export function placementOf(order) {
  return [...order]
}
