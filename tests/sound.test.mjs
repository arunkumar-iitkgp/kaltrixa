/**
 * Audio path checks for src/lib/sound.js.
 *
 * The native player (expo-audio) cannot run under Node, so it is replaced with a
 * recording stub via a module hook. That still verifies everything the app controls:
 * which sources get played, that a player is created once per sound and reused,
 * that muting suppresses playback, and that a failing native player never breaks
 * the game.
 *
 * Run: node tests/sound.test.mjs
 */
import { registerHooks } from 'node:module'

/* Metro resolves require() for bundled assets; Node needs a stand-in. */
globalThis.require = (specifier) => specifier

const STUB_SOURCE = `
export const state = { created: [], failPlay: false, failCreate: false, rejectSeek: false }
export function createAudioPlayer(source) {
  if (state.failCreate) throw new Error('native player unavailable')
  const player = {
    source,
    playCalls: 0,
    seeks: [],
    seekTo(position) {
      this.seeks.push(position)
      return state.rejectSeek ? Promise.reject(new Error('seek failed')) : Promise.resolve()
    },
    play() {
      this.playCalls += 1
      return state.failPlay ? Promise.reject(new Error('play failed')) : Promise.resolve()
    },
  }
  state.created.push(player)
  return player
}
`

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'expo-audio') return { url: 'stub:expo-audio', shortCircuit: true }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === 'stub:expo-audio') return { format: 'module', source: STUB_SOURCE, shortCircuit: true }
    return nextLoad(url, context)
  },
})

const { state } = await import('stub:expo-audio')
const { sounds, setMuted, unlockAudio } = await import('../src/lib/sound.js')

let passed = 0
const failures = []
const check = (name, ok, detail = '') => {
  if (ok) passed += 1
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

/** Let the fire-and-forget promise chain inside play() settle. */
const settle = () => new Promise((resolve) => setImmediate(resolve))

const bySource = (needle) => state.created.filter((p) => String(p.source).includes(needle))

/* ---------------------------------------------------------------- *
 * Playing creates a player and actually starts it
 * ---------------------------------------------------------------- */
check('no player is created until a sound is played', state.created.length === 0)

sounds.correct()
await settle()
await settle()

const correctPlayers = bySource('correct.wav')
check('playing "correct" creates exactly one player', correctPlayers.length === 1, `got ${correctPlayers.length}`)
check('the player is given the correct.wav source', correctPlayers[0]?.source === '../../assets/sounds/correct.wav', String(correctPlayers[0]?.source))
check('the player is rewound to the start before playing', correctPlayers[0]?.seeks[0] === 0, `seeks=${JSON.stringify(correctPlayers[0]?.seeks)}`)
check('play() is called exactly once', correctPlayers[0]?.playCalls === 1, `playCalls=${correctPlayers[0]?.playCalls}`)

/* ---------------------------------------------------------------- *
 * Players are cached per sound, not recreated
 * ---------------------------------------------------------------- */
sounds.correct()
sounds.correct()
await settle()
await settle()
check('replaying a cached sound does not build a new player', bySource('correct.wav').length === 1, `got ${bySource('correct.wav').length}`)
check('a replayed sound is rewound and played again', correctPlayers[0]?.playCalls === 3, `playCalls=${correctPlayers[0]?.playCalls}`)

/* ---------------------------------------------------------------- *
 * Every sound maps to its own asset
 * ---------------------------------------------------------------- */
sounds.wrong()
sounds.timeout()
sounds.tick()
sounds.finish()
await settle()
await settle()
check('all five sounds got their own player', state.created.length === 5, `got ${state.created.length}`)
for (const file of ['wrong.wav', 'timeout.wav', 'tick.wav', 'finish.wav']) {
  check(`"${file}" is played from its own asset`, bySource(file).length === 1, `got ${bySource(file).length}`)
}

/* ---------------------------------------------------------------- *
 * Muting
 * ---------------------------------------------------------------- */
setMuted(true)
const playCallsWhenMuted = state.created.reduce((total, p) => total + p.playCalls, 0)
sounds.correct()
sounds.wrong()
sounds.finish()
await settle()
await settle()
const playCallsWhileMuted = state.created.reduce((total, p) => total + p.playCalls, 0)
check('muting suppresses playback', playCallsWhileMuted === playCallsWhenMuted, `${playCallsWhenMuted} -> ${playCallsWhileMuted}`)
check('muting does not create extra players', state.created.length === 5, `got ${state.created.length}`)

setMuted(false)
sounds.tick()
await settle()
await settle()
check('unmuting restores playback', bySource('tick.wav')[0].playCalls === 2, `playCalls=${bySource('tick.wav')[0].playCalls}`)

/* ---------------------------------------------------------------- *
 * A broken native layer must never break the game
 * ---------------------------------------------------------------- */
state.failPlay = true
let threwSync = false
try {
  sounds.correct()
  sounds.finish()
} catch {
  threwSync = true
}
check('a rejecting play() does not throw synchronously', !threwSync)
await settle()
await settle()
await new Promise((resolve) => setTimeout(resolve, 20))
check('a rejecting play() is swallowed (no unhandled rejection, process alive)', true)
state.failPlay = false

state.rejectSeek = true
threwSync = false
try {
  sounds.wrong()
} catch {
  threwSync = true
}
check('a rejecting seekTo() does not throw synchronously', !threwSync)
await settle()
await settle()
await new Promise((resolve) => setTimeout(resolve, 20))
check('a rejecting seekTo() is swallowed', true)
state.rejectSeek = false

state.failCreate = true
threwSync = false
try {
  sounds.timeout()
} catch {
  threwSync = true
}
check('createAudioPlayer throwing does not escape into the UI', !threwSync)
state.failCreate = false

/* ---------------------------------------------------------------- *
 * Public API surface
 * ---------------------------------------------------------------- */
check('unlockAudio() exists and is a safe no-op', typeof unlockAudio === 'function' && unlockAudio() === undefined)
check('all five sound effects are exported', ['correct', 'wrong', 'timeout', 'tick', 'finish'].every((k) => typeof sounds[k] === 'function'))

/* ---------------------------------------------------------------- *
 * Report
 * ---------------------------------------------------------------- */
console.log(`\n${passed} audio checks passed`)
if (failures.length) {
  console.error(`${failures.length} FAILED:`)
  failures.forEach((f) => console.error(`  ✗ ${f}`))
  process.exit(1)
}
console.log('Sound module checks passed ✓')
