/** Tiny WebAudio blips — no assets, no dependencies. */

let ctx = null
let muted = false

function audio() {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? window.webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function setMuted(value) {
  muted = value
}

function blip({ frequency, duration = 0.12, type = 'sine', gain = 0.05, delay = 0 }) {
  if (muted) return
  const context = audio()
  if (!context) return
  const start = context.currentTime + delay
  const osc = context.createOscillator()
  const amp = context.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.01)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(amp).connect(context.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export const sounds = {
  correct: () => {
    blip({ frequency: 660, duration: 0.1 })
    blip({ frequency: 990, duration: 0.14, delay: 0.08 })
  },
  wrong: () => {
    blip({ frequency: 220, duration: 0.22, type: 'square', gain: 0.04 })
  },
  timeout: () => {
    blip({ frequency: 180, duration: 0.3, type: 'sawtooth', gain: 0.035 })
  },
  tick: () => {
    blip({ frequency: 1200, duration: 0.04, gain: 0.02 })
  },
  finish: () => {
    ;[523, 659, 784, 1046].forEach((frequency, i) =>
      blip({ frequency, duration: 0.16, delay: i * 0.11 }),
    )
  },
}

/** Called on the first user gesture so the browser unlocks audio. */
export function unlockAudio() {
  audio()
}
