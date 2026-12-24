import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { COLORS, TYPE, radii } from '../theme.js'
import { GhostButton, PrimaryButton } from '../ui.jsx'
import QuestionDisplay from './QuestionDisplay.jsx'

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

export default function ResultsScreen({ summary, isBest, onReplay, onHome }) {
  const { score, correct, total, history, duration, bestStreak, hints, time } = summary
  const accuracy = Math.round((correct / total) * 100)
  const avg = (time / total).toFixed(1)
  const [open, setOpen] = useState({})
  const missed = history.filter((item) => !item.correct)

  const verdict =
    accuracy === 100
      ? 'Flawless. You have these memorised.'
      : accuracy >= 80
        ? 'Strong round — keep pushing the speed.'
        : accuracy >= 50
          ? 'Good base. Review the misses below and go again.'
          : 'Revisit the cheat sheet, then try a practice round.'

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.shell}>
        <View style={styles.hero}>
          <View style={styles.head}>
            <Text style={styles.eyebrow}>{summary.topicName} · round complete</Text>
            <View style={styles.bubble}>
              <Text style={styles.bubbleScore}>{score}</Text>
              <Text style={styles.bubbleLabel}>points</Text>
            </View>
            {isBest && <Text style={styles.newBest}>★ New personal best</Text>}
            <Text style={styles.verdict}>{verdict}</Text>
          </View>
        </View>

        <View style={styles.sheet}>
          <View style={styles.statGrid}>
        <Stat label="Correct" value={`${correct}/${total}`} />
        <Stat label="Accuracy" value={`${accuracy}%`} />
        <Stat label="Avg / question" value={`${avg}s`} />
        <Stat label="Best streak" value={`${bestStreak}×`} />
        <Stat label="Round time" value={`${Math.round(duration)}s`} />
        <Stat label="Hints used" value={String(hints)} />
      </View>

      <View style={styles.actions}>
        <PrimaryButton label="↻ Play again" onPress={onReplay} style={{ flexGrow: 1 }} />
        <GhostButton label="Choose another topic" onPress={onHome} />
      </View>

      {missed.length > 0 && (
        <View style={styles.missedBox}>
          <Text style={styles.reviewHeading}>Missed questions</Text>
          {missed.map((item, i) => (
            <View key={i} style={styles.missedRow}>
              <Text style={styles.missedPrompt}>{item.question.promptText}</Text>
              <Text style={styles.missedAnswer}>
                Correct answer: <Text style={styles.missedStrong}>{item.question.answerDisplay}</Text>
                {item.raw?.trim()
                  ? `  ·  your answer: ${item.raw.trim()}`
                  : item.timedOut
                    ? '  ·  timed out'
                    : '  ·  skipped'}
              </Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.reviewHeading}>Review</Text>
      {history.map((item, i) => (
        <View key={i} style={[styles.row, { borderLeftColor: item.correct ? COLORS.text : COLORS.muted }]}>
          <Pressable onPress={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} style={styles.rowHead}>
            <Text style={[styles.rowMark, { color: item.correct ? COLORS.text : COLORS.muted }]}>
              {item.correct ? '✓' : item.timedOut ? '–' : '✗'}
            </Text>
            <View style={styles.rowPrompt}>
              <QuestionDisplay display={item.question.display} />
            </View>
            <Text style={styles.rowTime}>{item.elapsed.toFixed(1)}s</Text>
          </Pressable>
          <Pressable onPress={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}>
            <Text style={styles.rowAnswer}>
              {item.correct ? (
                item.question.answerDisplay
              ) : (
                <>
                  <Text style={styles.struck}>
                    {item.raw?.trim() ? item.raw.trim() : item.timedOut ? 'timed out' : 'skipped'}
                  </Text>
                  {'  → '}
                  <Text style={styles.answerStrong}>{item.question.answerDisplay}</Text>
                </>
              )}
            </Text>
          </Pressable>
          {open[i] && (
            <View style={styles.rowBody}>
              <Text style={styles.rowQuestion}>{item.question.promptText}</Text>
              {item.question.solution.map((line, j) => (
                <View key={j} style={styles.solutionRow}>
                  <Text style={styles.solutionNum}>{j + 1}.</Text>
                  <Text style={styles.solutionText}>{line}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.night },
  scroll: { paddingBottom: 0 },
  hero: { backgroundColor: COLORS.ocean, paddingVertical: 24, alignItems: 'center' },
  shell: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  sheet: { backgroundColor: COLORS.bg, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, marginTop: -22, padding: 16, paddingBottom: 48, gap: 14, minHeight: 420 },
  head: { alignItems: 'center', gap: 6 },
  eyebrow: { ...TYPE.label, color: COLORS.onOceanMuted },
  bubble: {
    width: 112,
    height: 112,
    borderRadius: radii.pill,
    backgroundColor: COLORS.oceanStrong,
    borderWidth: 1,
    borderColor: COLORS.oceanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleScore: { ...TYPE.metric, color: COLORS.onOcean },
  bubbleLabel: { ...TYPE.labelSmall, color: COLORS.onOceanMuted },
  newBest: { ...TYPE.subheading, color: COLORS.onOcean },
  verdict: { ...TYPE.body, color: COLORS.onOcean, textAlign: 'center' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 2,
  },
  statLabel: { ...TYPE.labelSmall, color: COLORS.muted },
  statValue: { ...TYPE.numeric, color: COLORS.text },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  reviewHeading: { ...TYPE.heading, color: COLORS.text },
  missedBox: {
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    padding: 12,
  },
  missedRow: { gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  missedPrompt: { ...TYPE.bodyStrong, color: COLORS.text },
  missedAnswer: { ...TYPE.caption, color: COLORS.muted },
  missedStrong: { ...TYPE.strong, color: COLORS.text },
  row: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowMark: { ...TYPE.heading },
  rowPrompt: { flex: 1, flexShrink: 1 },
  rowTime: { ...TYPE.monoSmall, color: COLORS.muted },
  rowAnswer: { ...TYPE.body, color: COLORS.text },
  answerStrong: { ...TYPE.strong },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  rowBody: { gap: 4, backgroundColor: COLORS.surface, borderRadius: radii.sm, padding: 10 },
  rowQuestion: { ...TYPE.bodySmall, color: COLORS.text, marginBottom: 2 },
  solutionRow: { flexDirection: 'row', gap: 8 },
  solutionNum: { ...TYPE.mono, color: COLORS.muted },
  solutionText: { ...TYPE.monoSmall, color: COLORS.text, flexShrink: 1 },
})
