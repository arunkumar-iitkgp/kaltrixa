/**
 * Renders the little feedback blips the game plays into small WAV files so the
 * native app can play them without an audio-synthesis engine.
 *
 * Run: node scripts/gen-sounds.cjs
 */
const fs = require('fs')
const path = require('path')

const RATE = 22050

function envelope(t, duration) {
  // fast attack, exponential decay — mirrors the WebAudio version
  const attack = 0.01
  if (t < attack) return t / attack
  const k = (t - attack) / Math.max(0.0001, duration - attack)
  return Math.exp(-4 * k)
}

function tone({ frequency, duration, type = 'sine', gain = 0.5 }) {
  const n = Math.floor(RATE * duration)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE
    const phase = 2 * Math.PI * frequency * t
    let sample
    if (type === 'square') sample = Math.sin(phase) >= 0 ? 1 : -1
    else if (type === 'sawtooth') sample = 2 * ((frequency * t) % 1) - 1
    else sample = Math.sin(phase)
    out[i] = sample * gain * envelope(t, duration)
  }
  return out
}

/** Mixes notes (each with an offset) into one buffer. */
function mix(notes) {
  const total = Math.max(...notes.map((n) => (n.delay ?? 0) + n.duration)) + 0.03
  const buffer = new Float32Array(Math.floor(RATE * total))
  notes.forEach((note) => {
    const samples = tone(note)
    const start = Math.floor((note.delay ?? 0) * RATE)
    for (let i = 0; i < samples.length; i += 1) buffer[start + i] += samples[i]
  })
  return buffer
}

function toWav(samples) {
  const data = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    data.writeInt16LE(Math.round(clamped * 32767), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(RATE, 24)
  header.writeUInt32LE(RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

const SOUNDS = {
  correct: [
    { frequency: 660, duration: 0.1, gain: 0.35 },
    { frequency: 990, duration: 0.14, gain: 0.35, delay: 0.08 },
  ],
  wrong: [{ frequency: 220, duration: 0.22, type: 'square', gain: 0.28 }],
  timeout: [{ frequency: 180, duration: 0.3, type: 'sawtooth', gain: 0.25 }],
  tick: [{ frequency: 1200, duration: 0.04, gain: 0.18 }],
  finish: [
    { frequency: 523, duration: 0.16, gain: 0.32 },
    { frequency: 659, duration: 0.16, gain: 0.32, delay: 0.11 },
    { frequency: 784, duration: 0.16, gain: 0.32, delay: 0.22 },
    { frequency: 1046, duration: 0.16, gain: 0.32, delay: 0.33 },
  ],
}

const outDir = path.join(__dirname, '..', 'assets', 'sounds')
fs.mkdirSync(outDir, { recursive: true })
for (const [name, notes] of Object.entries(SOUNDS)) {
  const file = path.join(outDir, `${name}.wav`)
  fs.writeFileSync(file, toWav(mix(notes)))
  console.log(`${name}.wav`, fs.statSync(file).size, 'bytes')
}
