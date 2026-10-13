/** Persistence: best scores per topic + player settings. */

const KEY = 'speedmath.v1'

const DEFAULT_SETTINGS = {
  roundLength: 10,
  timed: true,
  sound: true,
}

const emptyState = () => ({ bests: {}, played: {}, settings: { ...DEFAULT_SETTINGS } })

export function loadState() {
  if (typeof localStorage === 'undefined') return emptyState()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw)
    return {
      bests: parsed.bests ?? {},
      played: parsed.played ?? {},
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    }
  } catch {
    return emptyState()
  }
}

function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage unavailable (private mode) — the game still works */
  }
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
