/** Persistence: best scores, per-topic stats, daily streak, weak spots and settings (AsyncStorage). */

import AsyncStorage from '@react-native-async-storage/async-storage'

const KEY = 'speedmath.v1'

export const DAILY_GOALS = [20, 30, 50]

const DEFAULT_SETTINGS = {
  roundLength: 10,
  timed: true,
  sound: true,
  dailyGoal: 30,
  name: 'Arun Kumar',
}

const emptyStats = () => ({
  days: {},
  streak: { current: 0, best: 0, lastDay: null },
  weak: {},
  topics: {},
})

const normalizePro = (pro) => ({
  active: Boolean(pro?.active),
  plan: pro?.plan === 'monthly' || pro?.plan === 'lifetime' ? pro.plan : null,
  productId: typeof pro?.productId === 'string' ? pro.productId : null,
  expiresAt: typeof pro?.expiresAt === 'string' ? pro.expiresAt : null,
  uid: typeof pro?.uid === 'string' ? pro.uid : null,
})

const emptyPro = () => normalizePro(null)

const emptyState = () => ({ bests: {}, played: {}, settings: { ...DEFAULT_SETTINGS }, stats: emptyStats(), pro: emptyPro() })

/** In-memory mirror so the rest of the app can read state synchronously. */
let cache = emptyState()

const normalize = (parsed) => {
  const stats = parsed?.stats ?? {}
  return {
    bests: parsed?.bests ?? {},
    played: parsed?.played ?? {},
    settings: { ...DEFAULT_SETTINGS, ...(parsed?.settings ?? {}) },
    pro: normalizePro(parsed?.pro),
    stats: {
      days: stats.days ?? {},
      streak: { ...emptyStats().streak, ...(stats.streak ?? {}) },
      weak: stats.weak ?? {},
      topics: stats.topics ?? {},
    },
  }
}

/** Local calendar day, e.g. "2026-12-20". */
export const dayKey = (date = new Date()) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const previousDayKey = (date = new Date()) =>
  dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1))

/** Read the saved state from device storage once, at start-up. */
export async function initStorage() {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (raw) cache = normalize(JSON.parse(raw))
  } catch {
    /* storage unavailable — the game still works */
  }
  return { ...cache }
}

export function loadState() {
  return cache
}

function save(state) {
  cache = state
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {})
  return state
}

export function saveSettings(settings) {
  const state = loadState()
  return save({ ...state, settings: { ...state.settings, ...settings } })
}

/** Save the last verified Pro entitlement. Server verification still gates access. */
export function savePro(pro) {
  const state = loadState()
  return save({ ...state, pro: normalizePro(pro) }).pro
}

/**
 * Record a finished round: best score, topic accuracy/time, daily count,
 * day streak and missed items for the weak-spots line.
 *
 * @param {string} topicId
 * @param {{score:number, correct:number, total:number, time?:number, missed?:{label:string}[]}} result
 * @returns {{state: object, isBest: boolean}}
 */
export function recordRound(topicId, { score, correct, total, time = 0, missed = [] }) {
  const state = loadState()
  const now = new Date()
  const today = dayKey(now)

  const previous = state.bests[topicId]
  const isBest = !previous || score > previous.score
  const played = { ...state.played, [topicId]: (state.played[topicId] ?? 0) + 1 }
  const bests = isBest ? { ...state.bests, [topicId]: { score, correct, total, at: now.getTime() } } : state.bests

  /* topic totals: accuracy % and average seconds per question */
  const topic = state.stats.topics[topicId] ?? { attempted: 0, correct: 0, time: 0 }
  const topics = {
    ...state.stats.topics,
    [topicId]: {
      attempted: topic.attempted + total,
      correct: topic.correct + correct,
      time: topic.time + time,
    },
  }

  /* today's question count */
  const days = { ...state.stats.days, [today]: (state.stats.days[today] ?? 0) + total }

  /* day streak */
  const streak = { ...state.stats.streak }
  if (streak.lastDay !== today) {
    streak.current = streak.lastDay === previousDayKey(now) ? streak.current + 1 : 1
    streak.lastDay = today
    streak.best = Math.max(streak.best, streak.current)
  }

  /* most-missed items, keyed by label */
  const weak = { ...state.stats.weak }
  for (const item of missed) {
    const label = item?.label
    if (!label) continue
    const entry = weak[label] ?? { label, count: 0 }
    weak[label] = { label, count: entry.count + 1 }
  }

  const stats = { ...state.stats, days, streak, weak, topics }
  return { state: save({ ...state, bests, played, stats }), isBest }
}

export function resetProgress() {
  const state = loadState()
  return save({ ...state, bests: {}, played: {}, stats: emptyStats() })
}

/** Remove the cached Pro entitlement when the user signs out. */
export function clearAccountData() {
  return savePro({ active: false, plan: null, productId: null, expiresAt: null, uid: null })
}

/** Stats for one topic row: best score, accuracy %, average seconds per question. */
export function getTopicStats(state, topicId) {
  const topic = state?.stats?.topics?.[topicId]
  const best = state?.bests?.[topicId]?.score ?? null
  if (!topic || !topic.attempted) return { best, accuracy: null, avg: null }
  return {
    best,
    accuracy: Math.round((topic.correct / topic.attempted) * 100),
    avg: topic.time / topic.attempted,
  }
}

/** The small strip on the home screen: streak, today's count and weak spots. */
export function getHomeStats(state, now = new Date()) {
  const stats = state?.stats ?? emptyStats()
  const todayCount = stats.days?.[dayKey(now)] ?? 0
  const weakSpots = Object.values(stats.weak ?? {})
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((entry) => entry.label)
  return {
    streak: stats.streak?.current ?? 0,
    todayCount,
    dailyGoal: state?.settings?.dailyGoal ?? DEFAULT_SETTINGS.dailyGoal,
    weakSpots,
  }
}
