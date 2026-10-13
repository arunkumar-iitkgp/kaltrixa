/** Persistence: best scores per topic + player settings (AsyncStorage). */

import AsyncStorage from '@react-native-async-storage/async-storage'

const KEY = 'speedmath.v1'

const DEFAULT_SETTINGS = {
  roundLength: 10,
  timed: true,
  sound: true,
}

const emptyState = () => ({ bests: {}, played: {}, settings: { ...DEFAULT_SETTINGS } })

/** In-memory mirror so the rest of the app can read state synchronously. */
let cache = emptyState()

const normalize = (parsed) => ({
  bests: parsed?.bests ?? {},
  played: parsed?.played ?? {},
  settings: { ...DEFAULT_SETTINGS, ...(parsed?.settings ?? {}) },
})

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

/**
 * Record a finished round.
 * @returns {{state: object, isBest: boolean}}
 */
export function recordRound(topicId, { score, correct, total }) {
  const state = loadState()
  const previous = state.bests[topicId]
  const isBest = !previous || score > previous.score
  const played = { ...state.played, [topicId]: (state.played[topicId] ?? 0) + 1 }
  const bests = isBest
    ? { ...state.bests, [topicId]: { score, correct, total, at: Date.now() } }
    : state.bests
  return { state: save({ ...state, bests, played }), isBest }
}

export function resetProgress() {
  const state = loadState()
  return save({ ...state, bests: {}, played: {} })
}
