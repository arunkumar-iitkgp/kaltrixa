import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { COLORS, radii, tint } from '../theme.js'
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

  const verdict =
    accuracy === 100
      ? 'Flawless. You have these memorised. 🏆'
      : accuracy >= 80
        ? 'Strong round — keep pushing the speed. 💪'
        : accuracy >= 50
          ? 'Good base. Review the misses below and go again. 📘'
          : 'Revisit the cheat sheet, then try a practice round. 🧠'

  return (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.head}>
        <Text style={styles.eyebrow}>{summary.topicName} · round complete</Text>
        <View style={styles.bubble}>
          <Text style={styles.bubbleScore}>{score}</Text>
          <Text style={styles.bubbleLabel}>points</Text>
        </View>
        {isBest && <Text style={styles.newBest}>★ New personal best</Text>}
        <Text style={styles.verdict}>{verdict}</Text>
      </View>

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

      <Text style={styles.reviewHeading}>Review</Text>
      {history.map((item, i) => (
        <View key={i} style={[styles.row, { borderLeftColor: item.correct ? COLORS.ok : COLORS.bad }]}>
          <Pressable onPress={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} style={styles.rowHead}>
            <Text style={[styles.rowMark, { color: item.correct ? COLORS.ok : COLORS.bad }]}>
              {item.correct ? '✓' : item.timedOut ? '⏱' : '✗'}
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
                  <Text style={{ fontWeight: '700' }}>{item.question.answerDisplay}</Text>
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
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, gap: 14 },
  head: { alignItems: 'center', gap: 6 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: COLORS.muted },
  bubble: {
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: COLORS.panel,
    borderWidth: 2,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleScore: { fontSize: 34, fontWeight: '800', color: COLORS.text },
  bubbleLabel: { fontSize: 11, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 1 },
  newBest: { fontSize: 13, fontWeight: '700', color: '#b8790f' },
  verdict: { fontSize: 14, color: COLORS.text, textAlign: 'center' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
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
  statLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: COLORS.muted },
  statValue: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  actions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  reviewHeading: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  row: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowMark: { fontSize: 16, fontWeight: '800' },
  rowPrompt: { flex: 1, flexShrink: 1 },
  rowTime: { fontSize: 12, color: COLORS.muted },
  rowAnswer: { fontSize: 13.5, color: COLORS.text },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  rowBody: { gap: 4, backgroundColor: tint(COLORS.accent, 0.06), borderRadius: radii.sm, padding: 10 },
  rowQuestion: { fontSize: 13, color: COLORS.text, marginBottom: 2 },
  solutionRow: { flexDirection: 'row', gap: 8 },
  solutionNum: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  solutionText: { fontSize: 13, color: COLORS.text, flexShrink: 1 },
})
