import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { ROUND_LENGTHS, TOPICS } from '../lib/questions.js'
import { COLORS, accentOf, radii } from '../theme.js'
import { Chip, GhostButton, PrimaryButton } from '../ui.jsx'

export default function HomeScreen({
  bests,
  played,
  settings,
  onSettings,
  onStart,
  onOpenCheatSheet,
  onOpenSeating,
  onReset,
}) {
  return (
    <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>Speed Maths &amp; Reasoning Trainer</Text>
        <Text style={styles.h1}>
          Mental Maths <Text style={{ color: COLORS.accent }}>Arcade</Text>
        </Text>
        <Text style={styles.heroSub}>
          Squares &amp; roots to 50, cubes to 30, the fraction–percentage chart, primes to 100,
          divisibility rules 2 → 25, every power you must have on your fingertips, and the twelve
          algebraic identities — recalled, spotted, matched and applied.
        </Text>
        <View style={styles.heroActions}>
          <PrimaryButton label="⚡ Quick play · Mixed" onPress={() => onStart('mixed')} style={{ flexGrow: 1 }} />
          <GhostButton label="📖 Cheat sheet" onPress={onOpenCheatSheet} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Questions per round</Text>
        <View style={styles.chips}>
          {ROUND_LENGTHS.map((length) => (
            <Chip
              key={length}
              label={String(length)}
              active={settings.roundLength === length}
              onPress={() => onSettings({ roundLength: length })}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Mode</Text>
        <View style={styles.chips}>
          <Chip label="⏱ Speed (beat the clock)" active={settings.timed} onPress={() => onSettings({ timed: true })} />
          <Chip label="🧘 Practice (no timer)" active={!settings.timed} onPress={() => onSettings({ timed: false })} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Sound</Text>
        <View style={styles.chips}>
          <Chip
            label={settings.sound ? '🔊 On' : '🔇 Off'}
            active={settings.sound}
            onPress={() => onSettings({ sound: !settings.sound })}
          />
        </View>
      </View>

      <View style={styles.grid}>
        {TOPICS.map((topic) => {
          const best = bests[topic.id]
          const accent = accentOf(topic.accent)
          return (
            <Pressable
              key={topic.id}
              onPress={() => onStart(topic.id)}
              style={({ pressed }) => [
                styles.topicCard,
                { borderLeftColor: accent },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={styles.topicHead}>
                <Text style={[styles.topicIcon, { color: accent }]}>{topic.icon}</Text>
                <Text style={styles.topicName}>{topic.name}</Text>
              </View>
              <Text style={styles.topicBlurb}>{topic.blurb}</Text>
              <View style={styles.topicFoot}>
                {best ? (
                  <>
                    <Text style={[styles.topicBest, { color: accent }]}>Best {best.score}</Text>
                    <Text style={styles.topicMeta}>
                      {'  '}
                      {best.correct}/{best.total} correct
                    </Text>
                  </>
                ) : (
                  <Text style={styles.topicMeta}>Not played yet</Text>
                )}
                {played[topic.id] > 0 && (
                  <Text style={styles.topicMeta}> · {played[topic.id]} rounds</Text>
                )}
              </View>
              <Text style={[styles.topicCta, { color: accent }]}>
                {topic.id === 'mixed' ? 'Play all topics' : `Play ${topic.name}`} →
              </Text>
            </Pressable>
          )
        })}
      </View>

      <Text style={styles.heading}>
        Reasoning puzzles <Text style={styles.headingNote}>no clock — think it through</Text>
      </Text>
      <Pressable
        onPress={onOpenSeating}
        style={({ pressed }) => [styles.topicCard, { borderLeftColor: accentOf('indigo') }, pressed && { opacity: 0.8 }]}
      >
        <View style={styles.topicHead}>
          <Text style={[styles.topicIcon, { color: accentOf('indigo') }]}>◯</Text>
          <Text style={styles.topicName}>Seating Arrangement</Text>
        </View>
        <Text style={styles.topicBlurb}>
          A table of people and a page of clues — “C is second to the left of A”, “exactly one
          person sits between D and F”. Seat everyone and the app tells you whether every clue
          holds.
        </Text>
        <Text style={[styles.topicCta, { color: accentOf('indigo') }]}>Open puzzles →</Text>
      </Pressable>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Type your answers — 1/3, 33 1/3%, 1,296, yes/no all work. In the seating puzzles, tap a
          person and then a seat.
        </Text>
        <GhostButton label="Reset progress" danger onPress={onReset} />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, gap: 14 },
  hero: {
    backgroundColor: COLORS.panel,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 8,
  },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: COLORS.muted, textTransform: 'uppercase' },
  h1: { fontSize: 30, fontWeight: '800', color: COLORS.text },
  heroSub: { fontSize: 13.5, lineHeight: 20, color: COLORS.muted },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 6, flexWrap: 'wrap' },
  section: { gap: 8 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { gap: 10 },
  topicCard: {
    backgroundColor: COLORS.panel,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 5,
    padding: 14,
    gap: 4,
  },
  topicHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topicIcon: { fontSize: 22, fontWeight: '800' },
  topicName: { fontSize: 17, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  topicBlurb: { fontSize: 13, color: COLORS.muted, lineHeight: 18 },
  topicFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 2 },
  topicBest: { fontSize: 13, fontWeight: '700' },
  topicMeta: { fontSize: 12, color: COLORS.muted },
  topicCta: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  heading: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 6 },
  headingNote: { fontSize: 12, fontWeight: '500', color: COLORS.muted },
  footer: { gap: 12, marginTop: 4, alignItems: 'flex-start' },
  footerText: { fontSize: 12.5, color: COLORS.muted, lineHeight: 18 },
})
