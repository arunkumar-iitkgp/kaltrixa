import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { ROUND_LENGTHS, TOPICS } from '../lib/questions.js'
import { DAILY_GOALS, getHomeStats, getTopicStats } from '../lib/storage.js'
import { COLORS, TYPE, radii, shape } from '../theme.js'
import { Chip, GhostButton } from '../ui.jsx'
import BottomNav from './BottomNav.jsx'
import ProPanel from './ProPanel.jsx'

const GLYPHS = {
  squares: '√',
  cubes: '∛',
  percentage: '%',
  primes: 'P',
  divisibility: '÷',
  powers: 'xⁿ',
  identities: '≡',
  mensuration: '▦',
  interest: '↗',
  mixed: '∞',
}

const DESCRIPTIONS = {
  squares: 'Squares and roots, 1 → 50',
  cubes: 'Cubes and roots, 1 → 30',
  percentage: 'Fraction ↔ percentage chart',
  primes: 'Primes from 1 → 100',
  divisibility: 'Rules for 2 → 25',
  powers: 'Powers of 2 → 9',
  identities: 'The twelve algebraic identities',
  mensuration: 'Area, perimeter and volume of 13 shapes',
  interest: 'The multiply-by-11 chart, 1 → 6 years',
  mixed: 'Every topic, shuffled',
}

const formatAvg = (avg) => (avg == null ? '—' : `${avg.toFixed(1)}s`)

const greeting = () => {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function HomeScreen({
  bests,
  settings,
  stats,
  user,
  pro,
  onSettings,
  onStart,
  onOpenCheatSheet,
  onReset,
  onAccounts,
  settingsSheetOpen = false,
  onSettingsSheetChange,
}) {
  const controlled = typeof onSettingsSheetChange === 'function'
  const [localSheetOpen, setLocalSheetOpen] = useState(false)
  const sheetOpen = controlled ? settingsSheetOpen : localSheetOpen
  const setSheetOpen = controlled ? onSettingsSheetChange : setLocalSheetOpen

  const state = { bests, settings, stats }
  const { streak, todayCount, dailyGoal, weakSpots } = getHomeStats(state)
  const playerName = (settings?.name || 'Arun Kumar').trim() || 'Arun Kumar'
  const avatarInitial = playerName.charAt(0).toUpperCase()
  const goalPct = dailyGoal ? Math.min(100, Math.round((todayCount / dailyGoal) * 100)) : 0

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
    const onKey = (event) => {
      if (event.key !== 'Enter' || event.repeat || sheetOpen) return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      event.preventDefault()
      onStart('mixed')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen, onStart])

  const summary = `${settings.roundLength} questions · ${settings.timed ? 'Speed' : 'Practice'} · Sound ${
    settings.sound ? 'on' : 'off'
  }`

  const rows = TOPICS.filter((topic) => topic.id !== 'mixed')

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.shell}>
          <Text style={styles.appTitle}>kaltrixa</Text>
          <View style={styles.header}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{avatarInitial}</Text>
            </View>
            <View style={styles.headerText}>
              <Text style={styles.greet}>{greeting()}</Text>
              <Text style={styles.name}>{playerName}</Text>
            </View>
            <Pressable
              onPress={() => setSheetOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={({ pressed, focused }) => [styles.bell, pressed && { opacity: 0.7 }, focused && styles.focus]}
            >
              <Text style={styles.bellText}>⚙</Text>
            </Pressable>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Questions today</Text>
            <View style={styles.metricRow}>
              <Text style={styles.metricValue}>{todayCount}</Text>
              <Text style={styles.metricMuted}>/{dailyGoal}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${goalPct}%` }]} />
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{streak > 0 ? `${streak} day streak` : 'New start'}</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => onStart('mixed')}
              accessibilityRole="button"
              accessibilityLabel="Start practice, Mixed"
              style={({ pressed, focused }) => [styles.primary, pressed && { opacity: 0.85 }, focused && styles.focusOnAccent]}
            >
              <Text style={styles.primaryText}>Start practice</Text>
              <Text style={styles.primarySub}>Mixed</Text>
            </Pressable>
            <Pressable
              onPress={onOpenCheatSheet}
              accessibilityRole="button"
              style={({ pressed, focused }) => [styles.secondary, pressed && { opacity: 0.65 }, focused && styles.focus]}
            >
              <Text style={styles.secondaryText}>Cheat sheet</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Settings: ${summary}`}
            style={({ pressed, focused }) => [styles.settingsLine, pressed && { opacity: 0.7 }, focused && styles.focus]}
          >
            <Text style={styles.settingsText}>{summary}</Text>
            <Text style={styles.settingsEdit}>Edit</Text>
          </Pressable>


          <View style={styles.statsStrip}>
            <View style={styles.statsTop}>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {streak} <Text style={styles.statUnit}>{streak === 1 ? 'day' : 'days'}</Text>
                </Text>
                <Text style={styles.statLabel}>Current streak</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>
                  {todayCount}
                  <Text style={styles.statMuted}>/{dailyGoal}</Text>
                </Text>
                <Text style={styles.statLabel}>Questions today</Text>
              </View>
            </View>
            {weakSpots.length > 0 && (
              <View style={styles.weakRow}>
                <Text style={styles.weakLabel}>Weak spots</Text>
                <Text style={styles.weakText}>{weakSpots.join(' · ')}</Text>
              </View>
            )}
          </View>

          <Text style={styles.listHeading}>Topics</Text>
          <View style={styles.list}>
            {rows.map((topic, index) => {
              const ts = getTopicStats(state, topic.id)
              return (
                <Pressable
                  key={topic.id}
                  onPress={() => onStart(topic.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${topic.name}: ${DESCRIPTIONS[topic.id] ?? topic.blurb}`}
                  style={({ pressed, focused }) => [
                    styles.row,
                    index === 0 && styles.rowFirst,
                    pressed && { backgroundColor: COLORS.highlight },
                    focused && styles.rowFocused,
                  ]}
                >
                  <View style={styles.glyphBox}>
                    <Text style={styles.glyph}>{GLYPHS[topic.id] ?? '•'}</Text>
                  </View>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowName}>{topic.name}</Text>
                    <Text style={styles.rowDesc} numberOfLines={1}>
                      {DESCRIPTIONS[topic.id] ?? topic.blurb}
                    </Text>
                  </View>
                  <View style={styles.rowStats}>
                    <Text style={styles.rowStat}>
                      <Text style={styles.statKey}>Best </Text>
                      {ts.best == null ? '—' : ts.best}
                    </Text>
                    <Text style={styles.rowStat}>
                      <Text style={styles.statKey}>Acc </Text>
                      {ts.accuracy == null ? '—' : `${ts.accuracy}%`}
                    </Text>
                    <Text style={styles.rowStat}>
                      <Text style={styles.statKey}>Avg </Text>
                      {formatAvg(ts.avg)}
                    </Text>
                  </View>
                </Pressable>
              )
            })}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Type answers as 1/3, 33 1/3%, 1,296 or yes/no. Press Enter to start.
            </Text>
            <Pressable
              onPress={onReset}
              accessibilityRole="button"
              style={({ pressed, focused }) => [styles.reset, focused && styles.focus, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.resetText}>Reset progress</Text>
            </Pressable>

          </View>
        </View>
      </ScrollView>

      <BottomNav
        active="home"
        onHome={() => {}}
        onAccounts={onAccounts}
        onCheatSheet={onOpenCheatSheet}
        onSettings={() => setSheetOpen(true)}
      />

      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={styles.backdropTouch} onPress={() => setSheetOpen(false)} accessibilityLabel="close settings" />
          <View style={styles.sheetPanel}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Practice settings</Text>
              <GhostButton label="Done" onPress={() => setSheetOpen(false)} />
            </View>

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >

            <ProPanel pro={pro} />

            <View style={styles.sheetSection}>
              <Text style={styles.label}>Your name</Text>
              <TextInput
                value={settings?.name ?? 'Arun Kumar'}
                onChangeText={(text) => onSettings({ name: text })}
                placeholder="Your name"
                placeholderTextColor={COLORS.muted}
                style={styles.nameInput}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            <View style={styles.sheetSection}>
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

            <View style={styles.sheetSection}>
              <Text style={styles.label}>Mode</Text>
              <View style={styles.chips}>
                <Chip label="Speed" active={settings.timed} onPress={() => onSettings({ timed: true })} />
                <Chip label="Practice" active={!settings.timed} onPress={() => onSettings({ timed: false })} />
              </View>
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.label}>Sound</Text>
              <View style={styles.chips}>
                <Chip label="On" active={settings.sound} onPress={() => onSettings({ sound: true })} />
                <Chip label="Off" active={!settings.sound} onPress={() => onSettings({ sound: false })} />
              </View>
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.label}>Daily goal</Text>
              <View style={styles.chips}>
                {DAILY_GOALS.map((goal) => (
                  <Chip
                    key={goal}
                    label={`${goal} questions`}
                    active={(settings.dailyGoal ?? 30) === goal}
                    onPress={() => onSettings({ dailyGoal: goal })}
                  />
                ))}
              </View>
            </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 12 },
  shell: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, gap: 14 },
  appTitle: { ...TYPE.title, color: COLORS.text, textAlign: 'center', paddingTop: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: COLORS.ocean,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...TYPE.heading, color: COLORS.onOcean },
  headerText: { flex: 1, minWidth: 0, gap: 0, alignItems: 'center' },
  greet: { ...TYPE.caption, color: COLORS.muted },
  name: { ...TYPE.heading, color: COLORS.text, textAlign: 'center' },
  bell: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellText: { ...TYPE.subheading, color: COLORS.text },
  focus: { borderColor: COLORS.accent, borderWidth: 2 },
  focusOnAccent: { borderColor: COLORS.onAccent, borderWidth: 2 },
  metricCard: {
    backgroundColor: COLORS.panel,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  metricLabel: { ...TYPE.heading, color: COLORS.muted },
  metricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  metricValue: { ...TYPE.metric, color: COLORS.text },
  metricMuted: { ...TYPE.body, color: COLORS.muted },
  progressTrack: { height: 6, borderRadius: shape.xs, backgroundColor: COLORS.track, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: shape.xs },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 2,
  },
  pillText: { ...TYPE.captionStrong, color: COLORS.muted },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  primary: {
    flex: 1,
    minHeight: 52,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  primaryText: { ...TYPE.button, color: COLORS.onAccent },
  primarySub: { ...TYPE.caption, color: COLORS.onAccentMuted },
  secondary: {
    minHeight: 52,
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    backgroundColor: COLORS.panel,
  },
  secondaryText: { ...TYPE.buttonSmall, color: COLORS.text },
  settingsLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
  },
  settingsText: { ...TYPE.bodySmall, color: COLORS.text, flexShrink: 1 },
  settingsEdit: { ...TYPE.captionStrong, color: COLORS.muted },
  signInBlock: { gap: 6 },
  signInButton: {
    minHeight: 46,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  signInButtonText: { ...TYPE.button, color: COLORS.text },
  statsStrip: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
    padding: 12,
    gap: 10,
    overflow: 'hidden',
  },
  statsTop: { flexDirection: 'row', gap: 12 },
  statCell: { flex: 1, gap: 2 },
  statValue: { ...TYPE.numeric, color: COLORS.text },
  statUnit: { ...TYPE.caption, color: COLORS.muted },
  statMuted: { ...TYPE.caption, color: COLORS.muted },
  statLabel: { ...TYPE.caption, color: COLORS.muted },
  weakRow: {
    marginHorizontal: -12,
    marginBottom: -12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.highlight,
    gap: 2,
  },
  weakLabel: { ...TYPE.labelSmall, color: COLORS.text },
  weakText: { ...TYPE.mono, color: COLORS.text },
  listHeading: {
    ...TYPE.heading,
    color: COLORS.muted,
    marginTop: 2,
  },
  list: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  rowFirst: { borderTopWidth: 0 },
  rowFocused: { borderWidth: 2, borderColor: COLORS.accent },
  glyphBox: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { ...TYPE.subheading, color: COLORS.text, textAlign: 'center' },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowName: { ...TYPE.heading, color: COLORS.text },
  rowDesc: { ...TYPE.caption, color: COLORS.muted },
  rowStats: { alignItems: 'flex-end', gap: 1, minWidth: 72 },
  rowStat: { ...TYPE.monoSmall, color: COLORS.text },
  statKey: { ...TYPE.micro, color: COLORS.muted },
  footer: { gap: 8, paddingTop: 4 },
  footerText: { ...TYPE.caption, color: COLORS.muted },
  reset: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 12, borderRadius: radii.sm },
  resetText: { ...TYPE.buttonSmall, color: COLORS.muted },
  backdrop: { flex: 1, backgroundColor: COLORS.backdrop, justifyContent: 'flex-end' },
  backdropTouch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheetPanel: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    alignSelf: 'center',
    backgroundColor: COLORS.panel,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: 16,
    paddingBottom: 24,
    gap: 16,
  },
  sheetScroll: { flexGrow: 0 },
  sheetBody: { gap: 16 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  accountText: { flex: 1, minWidth: 0, gap: 2 },
  accountEmail: { ...TYPE.bodyStrong, color: COLORS.text },
  accountSub: { ...TYPE.caption, color: COLORS.muted },
  googleButton: {
    minHeight: 46,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  googleButtonText: { ...TYPE.button, color: COLORS.text },
  authError: { ...TYPE.caption, color: COLORS.error },

  sheetTitle: { ...TYPE.heading, color: COLORS.text },
  sheetSection: { gap: 8 },
  label: { ...TYPE.heading, color: COLORS.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nameInput: {
    ...TYPE.bodyLarge,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: radii.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
  },
})