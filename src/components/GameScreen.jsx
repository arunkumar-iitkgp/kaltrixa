import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { matchedPairs } from '../lib/identities.js'
import { BACK, NO, SLASH, YES, deadKeys, pickOption, pressKey } from '../lib/keypad.js'
import { checkAnswer } from '../lib/parse.js'
import { cheatSectionFor } from '../lib/review.js'
import { sounds } from '../lib/sound.js'
import { COLORS, TYPE, TABULAR, radii, shape, tint } from '../theme.js'
import { GhostButton, PrimaryButton } from '../ui.jsx'
import AnswerPad from './AnswerPad.jsx'
import QuestionDisplay, { MathText } from './QuestionDisplay.jsx'
import TimerRing from './TimerRing.jsx'

const BASE_POINTS = 10
const MAX_SPEED_BONUS = 5

export default function GameScreen({ topic, questions, timed, onFinish, onQuit, onOpenCheatSheet }) {
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [pairs, setPairs] = useState({})
  const [activeLeft, setActiveLeft] = useState(null)
  const [phase, setPhase] = useState('asking')
  const [result, setResult] = useState(null)
  const [hintShown, setHintShown] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [clock, setClock] = useState(0)
  const [stats, setStats] = useState({ correct: 0, bestStreak: 0, hints: 0, time: 0 })

  const startedAt = useRef(0)
  const questionStart = useRef(0)
  const history = useRef([])

  const question = questions[index]
  const total = questions.length

  /* ---------------- picked and paired answers ---------------- */
  const isChoice = question.kind === 'choice'
  const isMatch = question.kind === 'match'
  /* Letters and words: typed on the keyboard, with no pad under the box. */
  const isText = question.kind === 'text'
  const matchedCount = Object.keys(pairs).length

  const ownerOf = (rightKey) => Object.keys(pairs).find((left) => pairs[left] === rightKey)

  const withoutPair = (leftKey) =>
    Object.fromEntries(Object.entries(pairs).filter(([key]) => key !== leftKey))

  const tapLeft = (key) => {
    setActiveLeft((current) => (current === key ? null : key))
    if (pairs[key]) setPairs(withoutPair(key))
  }

  const tapRight = (rightKey) => {
    const seated = ownerOf(rightKey)
    if (!activeLeft) {
      if (seated) setPairs(withoutPair(seated))
      return
    }
    setPairs((current) => {
      const next = Object.fromEntries(
        Object.entries(current).filter(([left, right]) => right !== rightKey && left !== activeLeft),
      )
      next[activeLeft] = rightKey
      return next
    })
    setActiveLeft(null)
  }

  const pairingSubmission = () =>
    question.pairs
      .filter((pair) => pairs[pair.key])
      .map((pair) => {
        const rhs = question.right.find((tile) => tile.key === pairs[pair.key])?.text ?? ''
        return `${pair.lhs} → ${rhs}`
      })
      .join(' | ')

  /* ---------------- question timer ---------------- */
  useEffect(() => {
    if (phase !== 'asking') return undefined
    const start = Date.now()
    questionStart.current = start
    if (startedAt.current === 0) startedAt.current = start
    const id = setInterval(() => setClock((Date.now() - start) / 1000), 100)
    return () => clearInterval(id)
  }, [phase, index])

  const submit = useCallback(
    (raw, { timedOut = false, skipped = false } = {}) => {
      if (phase !== 'asking') return
      const elapsed = (Date.now() - questionStart.current) / 1000
      const check = timedOut || skipped ? { correct: false } : checkAnswer(question, raw ?? input)

      const speedBonus =
        check.correct && timed && !hintShown
          ? Math.ceil((Math.max(0, question.seconds - elapsed) / question.seconds) * MAX_SPEED_BONUS)
          : 0
      const streakBonus = check.correct ? Math.min(streak, 5) * 2 : 0
      const points = check.correct ? BASE_POINTS + speedBonus + streakBonus : 0

      const nextStreak = check.correct ? streak + 1 : 0

      setScore((value) => value + points)
      setStreak(nextStreak)
      setStats((s) => ({
        ...s,
        correct: s.correct + (check.correct ? 1 : 0),
        bestStreak: Math.max(s.bestStreak, nextStreak),
        time: s.time + elapsed,
      }))

      setResult({
        correct: check.correct,
        timedOut,
        skipped,
        feedback: check,
        points,
        speedBonus,
        streakBonus,
        elapsed,
        raw: raw ?? input,
      })
      setPhase('feedback')
      history.current.push({ question, raw: raw ?? input, correct: check.correct, timedOut, skipped, elapsed, points })

      if (check.correct) sounds.correct()
      else if (timedOut) sounds.timeout()
      else sounds.wrong()
    },
    [phase, question, input, timed, hintShown, streak],
  )

  /* ---------------- timeout ---------------- */
  useEffect(() => {
    if (timed && phase === 'asking' && clock >= question.seconds) submit(input, { timedOut: true })
  }, [clock, phase, timed, question.seconds, submit, input])

  /* ---------------- keypad ---------------- */
  const pressPad = useCallback(
    (key) => {
      // Option questions: the numbered key picks the option it is printed against.
      if (isChoice) {
        const option = pickOption(key, question.options)
        if (option) submit(option)
        return
      }
      const pressed = pressKey(input, key)
      if (pressed.submit) submit(pressed.submit)
      else setInput(pressed.value)
    },
    [input, submit, isChoice, question.options],
  )

  /* Web keyboard: number keys, Y/N, Backspace and Enter answer the question. */
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
    const onKey = (event) => {
      if (phase !== 'asking' || event.metaKey || event.ctrlKey || event.altKey) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const dead = deadKeys(question)
      if (event.key === 'Enter') {
        if (isChoice) return
        event.preventDefault()
        if (isMatch) {
          if (matchedCount === question.pairs.length) submit(pairingSubmission())
          return
        }
        if (input.trim()) submit(input)
        return
      }
      if (event.key === 'Backspace') {
        event.preventDefault()
        if (!dead.includes(BACK)) pressPad(BACK)
        return
      }
      if (isText || isMatch) return
      if (event.key === SLASH && !dead.includes(SLASH)) {
        event.preventDefault()
        pressPad(SLASH)
        return
      }
      const lower = event.key.toLowerCase()
      if (lower === 'y' || lower === 'n') {
        const key = lower === 'y' ? YES : NO
        if (!dead.includes(key)) {
          event.preventDefault()
          pressPad(key)
        }
        return
      }
      if (/^[0-9]$/.test(event.key) && !dead.includes(event.key)) {
        event.preventDefault()
        pressPad(event.key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, question, isChoice, isMatch, isText, input, pairs, matchedCount, submit, pressPad])

  const next = useCallback(() => {
    if (index + 1 >= total) {
      sounds.finish()
      onFinish({
        topicId: topic.id,
        topicName: topic.name,
        score,
        correct: history.current.filter((h) => h.correct).length,
        total,
        history: history.current,
        duration: (Date.now() - startedAt.current) / 1000,
        bestStreak: stats.bestStreak,
        hints: stats.hints,
        time: stats.time,
      })
      return
    }
    setIndex((i) => i + 1)
    setClock(0)
    setInput('')
    setPairs({})
    setActiveLeft(null)
    setResult(null)
    setHintShown(false)
    setPhase('asking')
  }, [index, total, score, stats, topic, onFinish])

  const showHint = () => {
    if (hintShown) return
    setHintShown(true)
    setStats((s) => ({ ...s, hints: s.hints + 1 }))
  }

  const remaining = Math.max(0, question.seconds - clock)
  const cheatSection = cheatSectionFor(question.topic)
  const progressPct = useMemo(
    () => ((index + (phase === 'feedback' ? 1 : 0)) / total) * 100,
    [index, phase, total],
  )

  return (
    <View style={styles.page}>
      <View style={styles.hero}>
        <View style={styles.bar}>
          <GhostButton label="← Quit" onPress={onQuit} onDark />
          <View style={styles.progress}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>Score</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>Streak</Text>
            <Text style={styles.scoreValue}>{streak > 0 ? `${streak}×` : '—'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.sheet}>
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.meta}>
          <Text style={styles.count}>
            {topic.name} · Q{index + 1}/{total}
          </Text>
          {timed && <TimerRing seconds={remaining} total={question.seconds} timed />}
        </View>

        <Text style={styles.questionLabel}>{question.label}</Text>
        <Text style={styles.questionText}>{question.promptText}</Text>
        {question.display && (
          <View style={styles.prompt}>
            <QuestionDisplay display={question.display} />
          </View>
        )}

        {hintShown && phase === 'asking' && (
          <Text style={styles.hint}>
            <Text style={styles.hintStrong}>Hint: </Text>
            {question.hint}
          </Text>
        )}

        {phase === 'asking' ? (
          <View style={styles.asking}>
            {isChoice && (
              <View style={styles.choiceGrid}>
                {question.options.map((option, i) => (
                  <Pressable
                    key={option}
                    onPress={() => submit(option)}
                    style={({ pressed }) => [styles.choice, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.choiceIndex}>{i + 1}</Text>
                    <MathText text={option} style={styles.choiceText} />
                  </Pressable>
                ))}
              </View>
            )}

            {isMatch && (
              <View style={styles.matchBoard}>
                {['left', 'right'].map((side) => (
                  <View style={styles.matchCol} key={side}>
                    <Text style={styles.matchLabel}>{side === 'left' ? 'Left sides' : 'Right sides'}</Text>
                    {question[side].map((tile) => {
                      const taken = side === 'left' ? pairs[tile.key] : ownerOf(tile.key)
                      const active = side === 'left' && activeLeft === tile.key
                      return (
                        <Pressable
                          key={tile.key}
                          onPress={() => (side === 'left' ? tapLeft(tile.key) : tapRight(tile.key))}
                          style={({ pressed }) => [
                            styles.matchTile,
                            taken && { backgroundColor: COLORS.surface, borderColor: COLORS.muted },
                            active && { backgroundColor: tint(COLORS.accent, 0.16), borderColor: COLORS.accent },
                            pressed && { opacity: 0.75 },
                          ]}
                        >
                          <MathText text={tile.text} style={styles.matchText} />
                        </Pressable>
                      )
                    })}
                  </View>
                ))}
              </View>
            )}

            {!isChoice && !isMatch && (
              <TextInput
                style={styles.input}
                value={input}
                onChangeText={setInput}
                placeholder={question.inputHint ?? 'the answer'}
                placeholderTextColor={COLORS.muted}
                autoCapitalize={isText ? 'characters' : 'none'}
                autoCorrect={false}
                keyboardType="default"
                returnKeyType="done"
                onSubmitEditing={() => submit(input)}
              />
            )}

            {/* Every drill gets the pad except match-the-pairs, which is
                answered by tapping tiles. */}
            {!isMatch && !isText && (
              <AnswerPad
                accent={COLORS.muted}
                disabledKeys={deadKeys(question)}
                onKey={pressPad}
              />
            )}

            <View style={styles.answerRow}>
              {!isChoice && (
                <PrimaryButton
                  label={isMatch ? `Check my pairs (${matchedCount}/${question.pairs.length})` : 'Enter'}
                  onPress={() => submit(isMatch ? pairingSubmission() : input)}
                  disabled={isMatch ? matchedCount < question.pairs.length : !input.trim()}
                  style={{ flexGrow: 1 }}
                />
              )}
            </View>

            <View style={styles.tools}>
              {isChoice && <Text style={styles.toolNote}>tap an option, or press its number</Text>}
              {isMatch && <Text style={styles.toolNote}>tap a left tile, then its right side</Text>}
              {isText && <Text style={styles.toolNote}>spelling does not matter — the letters do</Text>}
              {!isChoice && !isMatch && !isText && (
                <Text style={styles.toolNote}>tap the keys, or tap the box to type</Text>
              )}
              <GhostButton label="Need a hint?" onPress={showHint} disabled={hintShown} />
              <GhostButton label="Show the answer" onPress={() => submit('', { skipped: true })} />
            </View>
          </View>
        ) : (
          <View style={[styles.feedback, { borderColor: result.correct ? COLORS.text : COLORS.muted }]}>
            <View style={styles.feedbackHead}>
              <Text style={[styles.feedbackBadge, { color: result.correct ? COLORS.text : COLORS.muted }]}>
                {result.correct ? '✓ Correct' : result.timedOut ? 'Time up' : '✗ Not quite'}
              </Text>
              {result.correct ? (
                <Text style={styles.feedbackPoints}>
                  +{result.points}
                  {result.speedBonus > 0 && <Text style={styles.feedbackSmall}> (speed +{result.speedBonus})</Text>}
                </Text>
              ) : (
                <Text style={[styles.feedbackPoints, { color: COLORS.muted }]}>+0</Text>
              )}
            </View>

            <Text style={styles.feedbackAnswer}>
              {result.correct ? (
                <>
                  Answer: <Text style={styles.answerStrong}>{question.answerDisplay}</Text>
                </>
              ) : (
                <>
                  Correct answer: <Text style={styles.answerStrong}>{question.answerDisplay}</Text>
                  {result.raw?.trim()
                    ? ` · you ${isChoice || isMatch ? 'picked' : 'typed'} ${result.raw.trim()}${
                        result.feedback?.needFraction ? ' (answer must be a fraction, e.g. 1/3)' : ''
                      }${result.feedback?.invalid ? ' (not a number)' : ''}`
                    : ''}
                </>
              )}
            </Text>

            {isMatch && !result.correct && (
              <Text style={styles.feedbackAnswer}>
                {matchedPairs(question, result.raw)} of {question.pairs.length} pairs are real pairs.
              </Text>
            )}

            <View style={styles.solution}>
              {question.solution.map((line, i) => (
                <View key={i} style={styles.solutionRow}>
                  <Text style={styles.solutionNum}>{i + 1}.</Text>
                  <Text style={styles.solutionText}>{line}</Text>
                </View>
              ))}
            </View>

            {!result.correct && cheatSection && onOpenCheatSheet && (
              <Pressable
                onPress={() => onOpenCheatSheet(cheatSection)}
                accessibilityRole="link"
                style={({ pressed }) => [styles.cheatLink, pressed && { opacity: 0.65 }]}
              >
                <Text style={styles.cheatLinkText}>Review this topic in the cheat sheet →</Text>
              </Pressable>
            )}

            <PrimaryButton
              label={index + 1 >= total ? 'See results →' : 'Next question →'}
              onPress={next}
            />
          </View>
        )}
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.night },
  hero: { paddingTop: 10, paddingBottom: 30, backgroundColor: COLORS.ocean },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 6,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  progress: { flex: 1, height: 6, borderRadius: shape.xs, backgroundColor: COLORS.track, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: shape.xs, backgroundColor: COLORS.accent },
  scoreBox: { alignItems: 'center', minWidth: 46 },
  scoreLabel: { ...TYPE.labelSmall, color: COLORS.onOceanMuted },
  scoreValue: { ...TYPE.subheading, ...TABULAR, color: COLORS.onOcean },
  sheet: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    marginTop: -20,
    overflow: 'hidden',
  },
  body: { padding: 16, paddingBottom: 48, gap: 10, width: '100%', maxWidth: 720, alignSelf: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 58 },
  count: { ...TYPE.label, color: COLORS.muted },
  questionLabel: { ...TYPE.label, color: COLORS.muted },
  questionText: { ...TYPE.heading, color: COLORS.text },
  prompt: { alignItems: 'center', paddingVertical: 8 },
  hint: {
    ...TYPE.body,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
    borderRadius: radii.md,
    padding: 10,
  },
  hintStrong: { ...TYPE.strong },
  asking: { gap: 12 },
  choiceGrid: { gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: radii.pill,
    backgroundColor: COLORS.panel,
    padding: 12,
  },
  choiceIndex: { ...TYPE.bodySmallStrong, ...TABULAR, color: COLORS.muted },
  choiceText: { ...TYPE.monoItem, color: COLORS.text, flexShrink: 1 },
  matchBoard: { flexDirection: 'row', gap: 10 },
  matchCol: { flex: 1, gap: 8 },
  matchLabel: { ...TYPE.labelSmall, color: COLORS.muted },
  matchTile: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.pill,
    backgroundColor: COLORS.panel,
    padding: 10,
    alignItems: 'center',
  },
  matchText: { ...TYPE.monoBody, color: COLORS.text },
  input: {
    ...TYPE.monoInput,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
  },
  cheatLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 12 },
  cheatLinkText: { ...TYPE.bodySmallStrong, color: COLORS.text, textDecorationLine: 'underline' },
  answerRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  tools: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  toolNote: { ...TYPE.caption, color: COLORS.muted },
  feedback: {
    borderWidth: 2,
    borderRadius: radii.lg,
    backgroundColor: COLORS.panel,
    padding: 16,
    gap: 10,
  },
  feedbackHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedbackBadge: { ...TYPE.heading },
  feedbackPoints: { ...TYPE.subheading, ...TABULAR, color: COLORS.text },
  feedbackSmall: { ...TYPE.caption, color: COLORS.muted },
  feedbackAnswer: { ...TYPE.body, color: COLORS.text },
  answerStrong: { ...TYPE.strong },
  solution: { gap: 4, backgroundColor: COLORS.surface, borderRadius: radii.md, padding: 12 },
  solutionRow: { flexDirection: 'row', gap: 8 },
  solutionNum: { ...TYPE.mono, color: COLORS.muted },
  solutionText: { ...TYPE.monoSmall, color: COLORS.text, flexShrink: 1 },
})
