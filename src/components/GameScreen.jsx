import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { matchedPairs } from '../lib/identities.js'
import { checkAnswer } from '../lib/parse.js'
import { sounds } from '../lib/sound.js'
import { COLORS, accentOf, radii, tint } from '../theme.js'
import { Chip, GhostButton, PrimaryButton } from '../ui.jsx'
import QuestionDisplay, { MathText } from './QuestionDisplay.jsx'
import TimerRing from './TimerRing.jsx'

const BASE_POINTS = 10
const MAX_SPEED_BONUS = 5

export default function GameScreen({ topic, questions, timed, onFinish, onQuit }) {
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

  const inputRef = useRef(null)
  const startedAt = useRef(0)
  const questionStart = useRef(0)
  const history = useRef([])

  const question = questions[index]
  const total = questions.length
  const accent = accentOf(question.accent)

  /* ---------------- picked and paired answers ---------------- */
  const isChoice = question.kind === 'choice'
  const isMatch = question.kind === 'match'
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

  /* ---------------- focus ---------------- */
  useEffect(() => {
    if (phase === 'asking' && !isChoice && !isMatch) {
      const id = setTimeout(() => inputRef.current?.focus(), 120)
      return () => clearTimeout(id)
    }
    return undefined
  }, [phase, index, isChoice, isMatch])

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
  const progressPct = useMemo(
    () => ((index + (phase === 'feedback' ? 1 : 0)) / total) * 100,
    [index, phase, total],
  )

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <GhostButton label="← Quit" onPress={onQuit} />
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: accent }]} />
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

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.meta}>
          <Text style={[styles.count, { color: accent }]}>
            {topic.name} · Q{index + 1}/{total}
          </Text>
          {timed && <TimerRing seconds={remaining} total={question.seconds} timed accent={question.accent} />}
        </View>

        <Text style={[styles.questionLabel, { color: accent }]}>{question.label}</Text>
        <Text style={styles.questionText}>{question.promptText}</Text>
        {question.display && (
          <View style={styles.prompt}>
            <QuestionDisplay display={question.display} accent={accent} />
          </View>
        )}

        {hintShown && phase === 'asking' && (
          <Text style={styles.hint}>
            <Text style={{ fontWeight: '700' }}>Hint: </Text>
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
                    style={({ pressed }) => [styles.choice, { borderColor: accent }, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.choiceIndex, { color: accent }]}>{i + 1}</Text>
                    <MathText text={option} accent={accent} style={styles.choiceText} />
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
                            taken && { backgroundColor: tint(COLORS.ok, 0.12), borderColor: COLORS.ok },
                            active && { backgroundColor: tint(accent, 0.16), borderColor: accent },
                            pressed && { opacity: 0.75 },
                          ]}
                        >
                          <MathText text={tile.text} accent={accent} style={styles.matchText} />
                        </Pressable>
                      )
                    })}
                  </View>
                ))}
              </View>
            )}

            {!isChoice && !isMatch && (
              <TextInput
                ref={inputRef}
                style={[styles.input, { borderColor: accent }]}
                value={input}
                onChangeText={setInput}
                placeholder={question.inputHint}
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="default"
                returnKeyType="done"
                onSubmitEditing={() => submit(input)}
              />
            )}

            <View style={styles.answerRow}>
              {!isChoice && (
                <PrimaryButton
                  label={isMatch ? `Check my pairs (${matchedCount}/${question.pairs.length})` : 'Enter'}
                  accent={accent}
                  onPress={() => submit(isMatch ? pairingSubmission() : input)}
                  disabled={isMatch ? matchedCount < question.pairs.length : !input.trim()}
                  style={{ flexGrow: 1 }}
                />
              )}
              {question.kind === 'yesno' && (
                <>
                  <Chip label="Yes" onPress={() => submit('yes')} accent={accent} />
                  <Chip label="No" onPress={() => submit('no')} accent={accent} />
                </>
              )}
            </View>

            <View style={styles.tools}>
              {isChoice && <Text style={styles.toolNote}>tap an option</Text>}
              {isMatch && <Text style={styles.toolNote}>tap a left tile, then its right side</Text>}
              <GhostButton label="Need a hint?" onPress={showHint} disabled={hintShown} />
              <GhostButton label="Show the answer" onPress={() => submit('', { skipped: true })} />
            </View>
          </View>
        ) : (
          <View style={[styles.feedback, { borderColor: result.correct ? COLORS.ok : COLORS.bad }]}>
            <View style={styles.feedbackHead}>
              <Text style={[styles.feedbackBadge, { color: result.correct ? COLORS.ok : COLORS.bad }]}>
                {result.correct ? '✓ Correct' : result.timedOut ? '⏱ Time up' : '✗ Not quite'}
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
                  Answer: <Text style={{ fontWeight: '700' }}>{question.answerDisplay}</Text>
                </>
              ) : (
                <>
                  Correct answer: <Text style={{ fontWeight: '700' }}>{question.answerDisplay}</Text>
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

            <PrimaryButton
              label={index + 1 >= total ? 'See results →' : 'Next question →'}
              accent={accent}
              onPress={next}
            />
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.panel,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  progress: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(61,45,71,0.10)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  scoreBox: { alignItems: 'center', minWidth: 46 },
  scoreLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: COLORS.muted, textTransform: 'uppercase' },
  scoreValue: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  body: { padding: 16, paddingBottom: 48, gap: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 58 },
  count: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  questionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  questionText: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  prompt: { alignItems: 'center', paddingVertical: 8 },
  hint: {
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: tint(COLORS.accent, 0.09),
    borderRadius: radii.md,
    padding: 10,
  },
  asking: { gap: 12 },
  choiceGrid: { gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    padding: 12,
  },
  choiceIndex: { fontSize: 13, fontWeight: '800' },
  choiceText: { fontSize: 18, color: COLORS.text, flexShrink: 1 },
  matchBoard: { flexDirection: 'row', gap: 10 },
  matchCol: { flex: 1, gap: 8 },
  matchLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted },
  matchTile: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    padding: 10,
    alignItems: 'center',
  },
  matchText: { fontSize: 15, color: COLORS.text },
  input: {
    borderWidth: 2,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    color: COLORS.text,
  },
  answerRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  tools: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  toolNote: { fontSize: 12, color: COLORS.muted },
  feedback: {
    borderWidth: 2,
    borderRadius: radii.lg,
    backgroundColor: COLORS.panel,
    padding: 16,
    gap: 10,
  },
  feedbackHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedbackBadge: { fontSize: 16, fontWeight: '800' },
  feedbackPoints: { fontSize: 15, fontWeight: '700', color: COLORS.ok },
  feedbackSmall: { fontSize: 12, color: COLORS.muted },
  feedbackAnswer: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  solution: { gap: 4, backgroundColor: '#f8f5fd', borderRadius: radii.md, padding: 12 },
  solutionRow: { flexDirection: 'row', gap: 8 },
  solutionNum: { fontSize: 13.5, fontWeight: '700', color: COLORS.muted },
  solutionText: { fontSize: 13.5, color: COLORS.text, flexShrink: 1 },
})
