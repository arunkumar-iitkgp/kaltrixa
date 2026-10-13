import { useCallback, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Svg, { Circle, Polygon } from 'react-native-svg'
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
import { COLORS, radii, tint } from '../theme.js'
import { Chip, GhostButton, PrimaryButton } from '../ui.jsx'

const MODES = [
  { id: 'table', label: '◯ One table', blurb: 'One circle of people' },
  { id: 'rings', label: '◎ Table inside a table', blurb: 'Two circles, one inside the other' },
]

const DEFAULTS = {
  table: { shapeId: 'circle', seats: 6 },
  rings: { shapeId: 'circle', seats: 4 },
}

const TABLE_RADIUS = 0.36
const MAT = '#f7eaff'
const MAT_DEEP = '#eee0fb'
const TEAL = '#3380a6'
const POP = '#ff6bfe'

export default function SeatingScreen({ onQuit }) {
  const { width } = useWindowDimensions()
  const boardSize = Math.min(360, Math.max(220, width - 64))
  const seatSize = Math.max(34, Math.round(boardSize * 0.125))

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

  const top = (
    <View style={styles.top}>
      <GhostButton label="← Back" onPress={onQuit} />
      <Text style={styles.topTitle} numberOfLines={1}>
        Seating arrangement{puzzle ? ` · ${puzzle.shape.name}` : ''}
        {isRingPuzzle ? ' in a circle' : ''}
      </Text>
      <View style={styles.topStat}>
        <Text style={styles.topLabel}>Solved</Text>
        <Text style={styles.topValue}>{tally.solved}</Text>
      </View>
      <View style={styles.topStat}>
        <Text style={styles.topLabel}>Revealed</Text>
        <Text style={styles.topValue}>{tally.revealed > 0 ? tally.revealed : '—'}</Text>
      </View>
    </View>
  )

  if (!puzzle) {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        {top}
        <View style={styles.sheet}>
          <Text style={styles.kicker}>Seating arrangement</Text>
          <Text style={styles.hero2}>{noPuzzle ? 'No puzzle could be built' : 'Building a puzzle…'}</Text>
          <PrimaryButton
            label="Try again"
            onPress={() => startPuzzle(mode, shapeId, seats, ringConfigId)}
          />
        </View>
      </ScrollView>
    )
  }

  const shape = puzzle.shape

  return (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      {top}

      <View style={styles.sheet}>
        <Text style={styles.kicker}>{isRingPuzzle ? 'Two circles' : 'Reasoning practice'}</Text>
        <Text style={styles.hero2}>{puzzle.title}</Text>
        <Text style={styles.byline}>{isRingPuzzle ? puzzle.config.label : 'Everyone faces the centre'}</Text>
        <Text style={styles.intro}>
          {isRingPuzzle
            ? `${puzzle.config.blurb} The circles line up column by column, so seat 1 of the inner circle sits directly inside seat 1 of the outer one — the little arrow on each seat shows the way that person is facing. Read the clues, seat everyone, then press Check my seating.`
            : 'Read the clues, seat everyone on the board, then press Check my seating. Because the clues are all about who is on whose left, a rotation of the right seating counts as right.'}
        </Text>
      </View>

      <View style={styles.sheet}>
        <Text style={styles.label}>Puzzle</Text>
        <View style={styles.chips}>
          {MODES.map((option) => (
            <Chip key={option.id} label={option.label} active={mode === option.id} accent={TEAL} onPress={() => pickMode(option.id)} />
          ))}
        </View>

        <Text style={styles.label}>{isRingPuzzle ? 'Table shape' : 'Table'}</Text>
        <View style={styles.chips}>
          {shapeList.map((option) => (
            <Chip
              key={option.id}
              label={`${option.icon} ${option.name}`}
              active={shapeId === option.id}
              accent={TEAL}
              onPress={() => pickShape(option.id)}
            />
          ))}
        </View>

        {seatCounts && seatCounts.length > 1 && (
          <>
            <Text style={styles.label}>{isRingPuzzle ? 'People in each circle' : 'People'}</Text>
            <View style={styles.chips}>
              {seatCounts.map((count) => (
                <Chip key={count} label={String(count)} active={seats === count} accent={TEAL} onPress={() => pickSeats(count)} />
              ))}
            </View>
          </>
        )}

        {isRingPuzzle && (
          <>
            <Text style={styles.label}>Facing</Text>
            <View style={styles.chips}>
              {RING_CONFIGS.map((option) => (
                <Chip
                  key={option.id}
                  label={option.label}
                  active={puzzle.config.id === option.id}
                  accent={TEAL}
                  onPress={() => pickRingConfig(option.id)}
                />
              ))}
            </View>
          </>
        )}
      </View>

      <View style={styles.frame}>
        <View style={[styles.board, { width: boardSize, height: boardSize }]}>
          <Svg viewBox="0 0 100 100" width={boardSize} height={boardSize} style={StyleSheet.absoluteFill}>
            {boards.map((ring) => {
              const outline = tableOutline(shape, ring.radius)
              const fill = ring.ring ? MAT : MAT
              return outline ? (
                <Polygon
                  key={ring.ring}
                  points={outline.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                  fill={fill}
                  stroke="rgba(61,45,71,0.22)"
                  strokeWidth={0.9}
                />
              ) : (
                <Circle key={ring.ring} cx={50} cy={50} r={ring.radius * 100} fill={fill} stroke="rgba(61,45,71,0.22)" strokeWidth={0.9} />
              )
            })}
            <Circle cx={50} cy={50} r={isRingPuzzle ? 3.5 : 7} fill="#ffffff" stroke="rgba(61,45,71,0.18)" strokeWidth={0.6} />
          </Svg>

          {boards.map((ring) =>
            ring.points.map((point) => {
              const name = placement[ring.ring]?.[point.column] ?? null
              const eligible = !name && selected !== null && (!isRingPuzzle || ringOf(selected) === ring.ring)
              return (
                <Pressable
                  key={`${ring.ring}-${point.column}`}
                  onPress={() => placeAt(ring.ring, point.column)}
                  style={[
                    styles.seat,
                    {
                      width: seatSize,
                      height: seatSize,
                      borderRadius: seatSize / 2,
                      left: `${point.x * 100}%`,
                      top: `${point.y * 100}%`,
                      marginLeft: -seatSize / 2,
                      marginTop: -seatSize / 2,
                      backgroundColor: name ? TEAL : eligible ? '#fff8ff' : '#ffffff',
                      borderColor: name ? TEAL : eligible ? POP : 'rgba(61,45,71,0.22)',
                      borderStyle: eligible ? 'dashed' : 'solid',
                    },
                  ]}
                >
                  <Text style={[styles.seatFace, { color: name ? '#ffffff' : eligible ? POP : COLORS.muted }]} numberOfLines={1}>
                    {name ?? point.column + 1}
                  </Text>
                  {name && <Text style={styles.seatNum}>{point.column + 1}</Text>}
                  {isRingPuzzle && (
                    <View
                      style={[
                        styles.pip,
                        { transform: [{ rotate: `${point.facingDegrees}deg` }, { translateY: -seatSize * 0.42 }] },
                      ]}
                    />
                  )}
                </Pressable>
              )
            }),
          )}
        </View>
      </View>

      <Text style={styles.note}>
        {isRingPuzzle ? (
          <>
            Both circles are numbered 1 → {puzzle.seats} clockwise from the top, and inner seat 1
            sits directly inside outer seat 1. The outer circle faces{' '}
            <Text style={styles.strong}>{puzzle.layout.rings[0].facing === 'in' ? 'the centre' : 'away'}</Text> and the
            inner circle faces{' '}
            <Text style={styles.strong}>{puzzle.layout.rings[1].facing === 'in' ? 'the centre' : 'away'}</Text>.
          </>
        ) : (
          <>
            Seats are numbered 1 → {puzzle.seats} clockwise from the top, and every person's{' '}
            <Text style={styles.strong}>left</Text> is <Text style={styles.strong}>clockwise</Text> ⟳.
          </>
        )}
      </Text>

      <View style={styles.pool}>
        <Text style={styles.label}>{isRingPuzzle ? 'Who sits in which circle' : 'People to seat'}</Text>
        {isRingPuzzle ? (
          Array.from({ length: seatRows }, (_, ring) => {
            const names = poolFor(ring)
            return (
              <View key={ring} style={{ gap: 6 }}>
                <Text style={styles.poolLabel}>{puzzle.layout.rings[ring].name} circle</Text>
                <View style={styles.chips}>
                  {names.length === 0 && <Text style={styles.meta}>Everyone is seated.</Text>}
                  {names.map((name) => (
                    <Chip
                      key={name}
                      label={name}
                      active={selected === name}
                      accent={TEAL}
                      onPress={() => toggleSelected(name)}
                    />
                  ))}
                </View>
              </View>
            )
          })
        ) : (
          <View style={styles.chips}>
            {filled === puzzle.seats && <Text style={styles.meta}>Everyone is seated.</Text>}
            {poolFor(0).map((name) => (
              <Chip key={name} label={name} active={selected === name} accent={TEAL} onPress={() => toggleSelected(name)} />
            ))}
          </View>
        )}
        <Text style={styles.meta}>
          {isRingPuzzle
            ? 'Tap a person, then a seat in their own circle. Tap a seated person to take them back.'
            : 'Tap a person, then tap a seat. Tap a seated person to take them back.'}
        </Text>
      </View>

      <View style={styles.sheet}>
        <View style={styles.cluesHead}>
          <Text style={styles.heading}>Clues</Text>
          <Text style={styles.meta}>
            {filled}/{totalSeats} seats filled
          </Text>
        </View>

        {puzzle.clues.map((clue, index) => {
          const result = checked?.results[index]
          const state = result ? (result.ok === true ? 'ok' : result.ok === false ? 'bad' : '') : ''
          return (
            <View key={clue.key} style={styles.clue}>
              <Text style={[styles.clueMark, state === 'ok' && { color: COLORS.ok }, state === 'bad' && { color: COLORS.bad }]}>
                {state === 'ok' ? '✓' : state === 'bad' ? '✗' : index + 1}
              </Text>
              <Text style={[styles.clueText, state === 'ok' && { color: COLORS.ok }, state === 'bad' && { color: COLORS.bad }]}>
                {clue.text}
              </Text>
            </View>
          )
        })}

        <View style={styles.actions}>
          <PrimaryButton label="Check my seating" onPress={runCheck} />
          <GhostButton label="Show the answer" onPress={showAnswer} />
          <GhostButton label="New puzzle" onPress={() => startPuzzle(mode, shapeId, seats, ringConfigId)} />
          <GhostButton label="Clear" onPress={clear} disabled={filled === 0} />
        </View>

        <View style={styles.feedback}>
          {solved && (
            <Text style={[styles.msg, { color: COLORS.ok }]}>
              <Text style={styles.badge}>✓ Correct</Text> Every clue holds — that seating works. Any rotation of it is right too.
            </Text>
          )}
          {checked && !solved && checked.complete && (
            <Text style={[styles.msg, { color: COLORS.bad }]}>
              <Text style={[styles.badge, { color: COLORS.bad }]}>✗ Not yet</Text> {checked.failures.length}{' '}
              {checked.failures.length === 1 ? 'clue does' : 'clues do'} not hold — the ✗ ones above.
            </Text>
          )}
          {checked && !checked.complete && (
            <Text style={styles.msg}>
              {filled} of {totalSeats} seats filled —{' '}
              {checked.unknown === checked.results.length
                ? 'seat the people a clue mentions and it is ticked off straight away.'
                : 'the ✓/✗ marks show which clues already hold for the people seated.'}
            </Text>
          )}
          {revealed && (
            <>
              <Text style={styles.msg}>
                <Text style={styles.badge}>Answer</Text> One valid seating, clockwise from seat 1:
              </Text>
              {(isRingPuzzle ? puzzle.solution : [puzzle.solution]).map((row, ring) => (
                <View key={ring} style={{ gap: 4 }}>
                  {isRingPuzzle && <Text style={styles.poolLabel}>{puzzle.layout.rings[ring].name} circle</Text>}
                  <View style={styles.answerRow}>
                    {row.map((name, column) => (
                      <View key={name} style={styles.answerItem}>
                        <Text style={styles.answerNum}>{column + 1}</Text>
                        <Text style={styles.answerName}>{name}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}
        </View>

        {solved && (
          <PrimaryButton label="Next puzzle →" onPress={() => startPuzzle(mode, shapeId, seats, ringConfigId)} />
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 14, paddingBottom: 48, gap: 12 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 10,
  },
  topTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },
  topStat: { alignItems: 'center', minWidth: 44 },
  topLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: COLORS.muted },
  topValue: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  sheet: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 10,
  },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', color: COLORS.muted },
  hero2: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  byline: { fontSize: 13, fontWeight: '700', color: TEAL },
  intro: { fontSize: 13.5, lineHeight: 19, color: COLORS.muted },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  frame: {
    alignItems: 'center',
    backgroundColor: COLORS.panel,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  board: { position: 'relative', backgroundColor: '#fdfaff', borderRadius: 10 },
  seat: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatFace: { fontSize: 15, fontWeight: '800' },
  seatNum: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    minWidth: 16,
    paddingHorizontal: 3,
    borderRadius: 999,
    backgroundColor: COLORS.text,
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
  },
  pip: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: POP },
  note: { fontSize: 12.5, lineHeight: 18, color: COLORS.muted, textAlign: 'center' },
  strong: { fontWeight: '700', color: COLORS.text },
  pool: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  poolLabel: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.muted },
  cluesHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  clue: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  clueMark: { fontSize: 14, fontWeight: '800', color: COLORS.muted, minWidth: 16 },
  clueText: { fontSize: 13.5, color: COLORS.text, flexShrink: 1, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  feedback: { gap: 8 },
  msg: { fontSize: 13.5, lineHeight: 19, color: COLORS.text },
  badge: { fontWeight: '800', color: COLORS.ok },
  answerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  answerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: tint(TEAL, 0.1),
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  answerNum: { fontSize: 10, fontWeight: '800', color: TEAL },
  answerName: { fontSize: 13, fontWeight: '700', color: COLORS.text },
})
