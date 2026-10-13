import { useCallback, useMemo, useState } from 'react'
import {
  SHAPES,
  SHAPE_MAP,
  checkSeating,
  clampSeats,
  generatePuzzle,
  seatPositions,
  tableOutline,
} from '../lib/seating.js'
import {
  RING_CONFIGS,
  RING_SHAPE_MAP,
  RING_SHAPES,
  checkRingSeating,
  generateRingPuzzle,
  ringClampSeats,
  ringPositions,
} from '../lib/seatingRings.js'
import { sounds } from '../lib/sound.js'

const MODES = [
  { id: 'table', label: '◯ One table', blurb: 'One circle of people' },
  { id: 'rings', label: '◎ Table inside a table', blurb: 'Two circles, one inside the other' },
]

const DEFAULTS = {
  table: { shapeId: 'circle', seats: 6 },
  rings: { shapeId: 'circle', seats: 4 },
}

const TABLE_RADIUS = 0.36

export default function SeatingScreen({ onQuit }) {
  const [mode, setMode] = useState('table')
  const [shapeId, setShapeId] = useState(DEFAULTS.table.shapeId)
  const [seats, setSeats] = useState(DEFAULTS.table.seats)
  const [ringConfigId, setRingConfigId] = useState(null)
  const [puzzle, setPuzzle] = useState(() => generatePuzzle({ ...DEFAULTS.table }))
  const [placement, setPlacement] = useState(() => [new Array(DEFAULTS.table.seats).fill(null)])
  const [selected, setSelected] = useState(null)
  const [checked, setChecked] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [credited, setCredited] = useState(false)
  const [tally, setTally] = useState({ solved: 0, revealed: 0 })
  const [noPuzzle, setNoPuzzle] = useState(false)

  const shapeList = mode === 'rings' ? RING_SHAPES : SHAPES
  const shapeMap = mode === 'rings' ? RING_SHAPE_MAP : SHAPE_MAP
  const seatCounts = mode === 'rings' ? shapeMap[shapeId]?.perRing : shapeMap[shapeId]?.seatCounts

  const startPuzzle = useCallback((nextMode, nextShapeId, nextSeats, configId) => {
    const next =
      nextMode === 'rings'
        ? generateRingPuzzle({ shapeId: nextShapeId, perRing: nextSeats, configId })
        : generatePuzzle({ shapeId: nextShapeId, seats: nextSeats })
    if (!next) {
      setNoPuzzle(true)
      return
    }
    setNoPuzzle(false)
    setPuzzle(next)
    setPlacement(
      next.kind === 'rings'
        ? [new Array(next.seats).fill(null), new Array(next.seats).fill(null)]
        : [new Array(next.seats).fill(null)],
    )
    setSelected(null)
    setChecked(null)
    setRevealed(false)
    setCredited(false)
  }, [])

  const pickMode = (id) => {
    const fallback = DEFAULTS[id]
    const nextShapeId = SHAPE_MAP[fallback.shapeId] ? fallback.shapeId : 'circle'
    const nextSeats = id === 'rings' ? ringClampSeats(nextShapeId, fallback.seats) : fallback.seats
    setMode(id)
    setShapeId(nextShapeId)
    setSeats(nextSeats)
    setRingConfigId(null)
    startPuzzle(id, nextShapeId, nextSeats, null)
  }

  const pickShape = (id) => {
    const shape = mode === 'rings' ? RING_SHAPE_MAP[id] : SHAPE_MAP[id]
    const count = mode === 'rings' ? ringClampSeats(id, seats) : clampSeats(shape, seats)
    setShapeId(id)
    setSeats(count)
    startPuzzle(mode, id, count, ringConfigId)
  }

  const pickSeats = (count) => {
    setSeats(count)
    startPuzzle(mode, shapeId, count, ringConfigId)
  }

  const pickRingConfig = (id) => {
    setRingConfigId(id)
    startPuzzle(mode, shapeId, seats, id)
  }

  const isRingPuzzle = puzzle?.kind === 'rings'
  const ringOf = (name) => (isRingPuzzle ? puzzle.membership.get(name) : 0)

  const placeAt = (ring, column) => {
    if (!puzzle || revealed) return
    const next = placement.map((row) => [...row])
    const there = next[ring][column]
    if (there) {
      next[ring][column] = null
      setPlacement(next)
      setSelected(there)
      setChecked(null)
      return
    }
    if (!selected) return
    if (isRingPuzzle && ringOf(selected) !== ring) return
    const from = next[ringOf(selected)].indexOf(selected)
    if (from !== -1) next[ringOf(selected)][from] = null
    next[ring][column] = selected
    setPlacement(next)
    setSelected(null)
    setChecked(null)
  }

  const toggleSelected = (name) => {
    if (revealed) return
    setSelected((current) => (current === name ? null : name))
  }

  const runCheck = () => {
    if (!puzzle) return
    const result = isRingPuzzle ? checkRingSeating(puzzle, placement) : checkSeating(puzzle, placement[0])
    setChecked(result)
    if (result.solved) {
      sounds.correct()
      if (!credited) {
        setCredited(true)
        setTally((t) => ({ ...t, solved: t.solved + 1 }))
      }
    } else {
      sounds.wrong()
    }
  }

  const showAnswer = () => {
    if (!puzzle) return
    const answer = isRingPuzzle ? puzzle.solution : [puzzle.solution]
    setPlacement(answer.map((row) => [...row]))
    setChecked(isRingPuzzle ? checkRingSeating(puzzle, answer) : checkSeating(puzzle, answer[0]))
    setRevealed(true)
    setSelected(null)
    setCredited(true)
    setTally((t) => ({ ...t, revealed: t.revealed + 1 }))
  }

  const clear = () => {
    if (!puzzle) return
    setPlacement(placement.map((row) => row.map(() => null)))
    setSelected(null)
    setChecked(null)
    setRevealed(false)
  }

  const boards = useMemo(() => {
    if (!puzzle) return []
    if (puzzle.kind === 'rings') return ringPositions(puzzle.layout)
    return [
      {
        ring: 0,
        name: 'outer',
        facing: 'in',
        radius: TABLE_RADIUS,
        points: seatPositions(puzzle.seats).map((point, column) => ({ ...point, column })),
      },
    ]
  }, [puzzle])

  const placed = placement.flat()
  const filled = placed.filter(Boolean).length
  const solved = Boolean(checked?.solved)

  const poolFor = (ring) => {
    const names = isRingPuzzle ? puzzle.membershipRows[ring] : puzzle.layout?.people ?? puzzle.solution
    return names.filter((name) => !placed.includes(name))
  }

  const seatRows = isRingPuzzle ? 2 : 1
  const totalSeats = puzzle ? puzzle.seats * seatRows : 0

  const seatTop = (
    <header className="seat-top">
      <button type="button" className="ghost" onClick={onQuit}>
        ← Back
      </button>
      <span className="seat-title">
        Seating arrangement{puzzle ? ` · ${puzzle.shape.name}` : ''}
        {isRingPuzzle ? ' in a circle' : ''}
      </span>
      <div className="game-score">
        <span className="label">Solved</span>
        <strong>{tally.solved}</strong>
      </div>
      <div className="game-streak">
        <span className="label">Revealed</span>
        <strong>{tally.revealed > 0 ? tally.revealed : '—'}</strong>
      </div>
    </header>
  )

  if (!puzzle) {
    return (
      <div className="seat-page">
        {seatTop}
        <div className="seat-sheet">
          <p className="seat-kicker">Seating arrangement</p>
          <h1 className="seat-hero">{noPuzzle ? 'No puzzle could be built' : 'Building a puzzle…'}</h1>
          <button
            type="button"
            className="primary"
            onClick={() => startPuzzle(mode, shapeId, seats, ringConfigId)}
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  const shape = puzzle.shape

  return (
    <div className="seat-page">
      {seatTop}

      <div className="seat-sheet">
        <p className="seat-kicker">{isRingPuzzle ? 'Two circles' : 'Reasoning practice'}</p>
        <h1 className="seat-hero">{puzzle.title}</h1>
        <span className="seat-swash" aria-hidden="true" />
        <p className="seat-byline">
          {isRingPuzzle ? puzzle.config.label : 'Everyone faces the centre'}
        </p>
        <p className="seat-intro">
          {isRingPuzzle ? (
            <>
              {puzzle.config.blurb} The circles line up column by column, so seat 1 of the inner
              circle sits directly inside seat 1 of the outer one — the little arrow on each seat
              shows the way that person is facing. Read the clues, seat everyone, then press{' '}
              <strong>Check my seating</strong>.
            </>
          ) : (
            <>
              Read the clues, seat everyone on the board, then press{' '}
              <strong>Check my seating</strong>. Because the clues are all about who is on whose
              left, a rotation of the right seating counts as right.
            </>
          )}
        </p>
      </div>

      <div className="seat-sheet">
        <section className="seat-setup">
          <div className="setting-group">
            <span className="setting-label">Puzzle</span>
            <div className="chips">
              {MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`chip${mode === option.id ? ' active' : ''}`}
                  onClick={() => pickMode(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-group">
            <span className="setting-label">{isRingPuzzle ? 'Table shape' : 'Table'}</span>
            <div className="chips">
              {shapeList.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`chip${shapeId === option.id ? ' active' : ''}`}
                  onClick={() => pickShape(option.id)}
                >
                  {option.icon} {option.name}
                </button>
              ))}
            </div>
          </div>

          {seatCounts && seatCounts.length > 1 && (
            <div className="setting-group">
              <span className="setting-label">{isRingPuzzle ? 'People in each circle' : 'People'}</span>
              <div className="chips">
                {seatCounts.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`chip${seats === count ? ' active' : ''}`}
                    onClick={() => pickSeats(count)}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isRingPuzzle && (
            <div className="setting-group">
              <span className="setting-label">Facing</span>
              <div className="chips">
                {RING_CONFIGS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`chip${puzzle.config.id === option.id ? ' active' : ''}`}
                    onClick={() => pickRingConfig(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="seat-layout">
        <section className="seat-left">
          <div className="seat-frame">
            <div className="seat-board">
              <svg viewBox="0 0 100 100" className="seat-table" aria-hidden="true">
                {boards.map((ring) => {
                  const outline = tableOutline(shape, ring.radius)
                  const className = ring.ring ? 'inner-table' : undefined
                  return outline ? (
                    <polygon
                      key={ring.ring}
                      className={className}
                      points={outline.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                    />
                  ) : (
                    <circle
                      key={ring.ring}
                      className={className}
                      cx="50"
                      cy="50"
                      r={ring.radius * 100}
                    />
                  )
                })}
                <circle cx="50" cy="50" r={isRingPuzzle ? 3.5 : 7} className="seat-centre" />
              </svg>

              {boards.map((ring) =>
                ring.points.map((point) => {
                  const name = placement[ring.ring]?.[point.column] ?? null
                  const eligible =
                    !name && selected !== null && (!isRingPuzzle || ringOf(selected) === ring.ring)
                  return (
                    <button
                      key={`${ring.ring}-${point.column}`}
                      type="button"
                      data-ring={ring.ring}
                      data-column={point.column}
                      className={`seat${ring.ring ? ' inner' : ''}${name ? ' filled' : ''}${eligible ? ' target' : ''}`}
                      style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
                      onClick={() => placeAt(ring.ring, point.column)}
                      aria-label={`Seat ${point.column + 1} of the ${ring.name} circle${
                        name ? `, ${name}` : ', empty'
                      }`}
                    >
                      <span className="seat-face">{name ?? point.column + 1}</span>
                      {name && <span className="seat-num">{point.column + 1}</span>}
                      {isRingPuzzle && (
                        <span
                          className="seat-pip"
                          style={{ transform: `rotate(${point.facingDegrees}deg) translateY(-1.1rem)` }}
                        />
                      )}
                    </button>
                  )
                }),
              )}
            </div>
          </div>

          <p className="seat-note">
            {isRingPuzzle ? (
              <>
                Both circles are numbered 1 → {puzzle.seats} clockwise from the top, and inner seat
                1 sits directly inside outer seat 1. The outer circle faces{' '}
                <strong>{puzzle.layout.rings[0].facing === 'in' ? 'the centre' : 'away'}</strong> and
                the inner circle faces{' '}
                <strong>{puzzle.layout.rings[1].facing === 'in' ? 'the centre' : 'away'}</strong>, so
                left is clockwise for whoever faces the centre.
              </>
            ) : (
              <>
                Seats are numbered 1 → {puzzle.seats} clockwise from the top, and every
                person&rsquo;s <strong>left</strong> is <strong>clockwise</strong> ⟳.
              </>
            )}
          </p>

          <div className="seat-pool">
            <span className="setting-label">
              {isRingPuzzle ? 'Who sits in which circle' : 'People to seat'}
            </span>
            {isRingPuzzle ? (
              Array.from({ length: seatRows }, (_, ring) => {
                const names = poolFor(ring)
                return (
                  <div className="ring-pool" key={ring}>
                    <span className="ring-pool-label">{puzzle.layout.rings[ring].name} circle</span>
                    <div className="chips">
                      {names.length === 0 && <span className="topic-meta">Everyone is seated.</span>}
                      {names.map((name) => (
                        <button
                          key={name}
                          type="button"
                          className={`chip person-chip${selected === name ? ' active' : ''}`}
                          onClick={() => toggleSelected(name)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="chips">
                {filled === puzzle.seats && <span className="topic-meta">Everyone is seated.</span>}
                {poolFor(0).map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={`chip person-chip${selected === name ? ' active' : ''}`}
                    onClick={() => toggleSelected(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            <p className="topic-meta">
              {isRingPuzzle
                ? 'Tap a person, then a seat in their own circle. Tap a seated person to take them back.'
                : 'Tap a person, then tap a seat. Tap a seated person to take them back.'}
            </p>
          </div>
        </section>

        <section className="seat-right">
          <h2 className="seat-heading">
            Clues
            <span className="topic-meta">
              {filled}/{totalSeats} seats filled
            </span>
          </h2>

          <ol className="clue-list">
            {puzzle.clues.map((clue, index) => {
              const result = checked?.results[index]
              const state = result ? (result.ok === true ? 'ok' : result.ok === false ? 'bad' : '') : ''
              return (
                <li key={clue.key} className={state}>
                  <span className="clue-mark">
                    {state === 'ok' ? '✓' : state === 'bad' ? '✗' : index + 1}
                  </span>
                  <span className="clue-text">{clue.text}</span>
                </li>
              )
            })}
          </ol>

          <div className="seat-actions">
            <button type="button" className="primary" onClick={runCheck}>
              Check my seating
            </button>
            <button type="button" className="ghost" onClick={showAnswer}>
              Show the answer
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => startPuzzle(mode, shapeId, seats, ringConfigId)}
            >
              New puzzle
            </button>
            <button type="button" className="ghost" onClick={clear} disabled={filled === 0}>
              Clear
            </button>
          </div>

          <div className="seat-feedback" aria-live="polite">
            {solved && (
              <p className="seat-msg ok">
                <span className="seat-badge">✓ Correct</span> Every clue holds — that seating works.
                Any rotation of it is right too.
              </p>
            )}
            {checked && !solved && checked.complete && (
              <p className="seat-msg bad">
                <span className="seat-badge">✗ Not yet</span> {checked.failures.length}{' '}
                {checked.failures.length === 1 ? 'clue does' : 'clues do'} not hold — the ✗ ones
                above.
              </p>
            )}
            {checked && !checked.complete && (
              <p className="seat-msg">
                {filled} of {totalSeats} seats filled —{' '}
                {checked.unknown === checked.results.length
                  ? 'seat the people a clue mentions and it is ticked off straight away.'
                  : 'the ✓/✗ marks show which clues already hold for the people seated.'}
              </p>
            )}
            {revealed && (
              <>
                <p className="seat-msg">
                  <span className="seat-badge">Answer</span> One valid seating, clockwise from seat 1:
                </p>
                <div className="answer-rings">
                  {(isRingPuzzle ? puzzle.solution : [puzzle.solution]).map((row, ring) => (
                    <div className="answer-ring" key={ring}>
                      {isRingPuzzle && (
                        <span className="answer-ring-label">
                          {puzzle.layout.rings[ring].name} circle
                        </span>
                      )}
                      <p className="seat-answer">
                        {row.map((name, column) => (
                          <span key={name} className="seat-answer-item" data-ring={ring}>
                            <span className="seat-answer-num">{column + 1}</span>
                            {name}
                          </span>
                        ))}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {solved && (
            <button
              type="button"
              className="primary"
              onClick={() => startPuzzle(mode, shapeId, seats, ringConfigId)}
            >
              Next puzzle →
            </button>
          )}
        </section>
      </div>
    </div>
  )
}
