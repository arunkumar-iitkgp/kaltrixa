/** Tiny feedback blips, played from the pre-rendered WAV assets in assets/sounds. */

import { createAudioPlayer } from 'expo-audio'

let muted = false
const players = {}

const SOURCES = {
  correct: require('../../assets/sounds/correct.wav'),
  wrong: require('../../assets/sounds/wrong.wav'),
  timeout: require('../../assets/sounds/timeout.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  finish: require('../../assets/sounds/finish.wav'),
}

function play(name) {
  if (muted) return
  try {
    let player = players[name]
    if (!player) {
      player = createAudioPlayer(SOURCES[name])
      players[name] = player
    }
    player.seekTo(0).then(() => player.play()).catch(() => {})
  } catch {
    /* audio unavailable — the game still works */
  }
}

export function setMuted(value) {
  muted = value
}

export const sounds = {
  correct: () => play('correct'),
  wrong: () => play('wrong'),
  timeout: () => play('timeout'),
  tick: () => play('tick'),
  finish: () => play('finish'),
}

/** Kept for API parity with the web build — nothing to unlock on native. */
export function unlockAudio() {}
