/** Helpers for review after a wrong answer: short labels and cheat-sheet sections. */

const SUP = {
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
}

/** A short label for a missed item, e.g. "17²", "19 (prime)", "25%". */
export function missedLabel(question) {
  const display = question?.display
  if (!display) return question?.label ?? ''
  if (display.kind === 'plain') {
    return question.topic === 'primes' ? `${display.text} (prime)` : display.text
  }
  if (display.kind === 'power') {
    return `${display.base}${String(display.exp).replace(/\d/g, (d) => SUP[+d] ?? d)}`
  }
  if (display.kind === 'powerMissingExp') return `${display.base}? = ${display.value}`
  if (display.kind === 'powerMissingBase') return `? = ${display.value}`
  if (display.kind === 'fraction') return `${display.num}/${display.den}`
  if (display.kind === 'math') return display.text
  if (display.kind === 'figure') return display.name ?? question.label ?? ''
  return question.label ?? ''
}

/** Which cheat-sheet section matches a topic. */
export const CHEAT_SECTION = {
  squares: 'roots',
  cubes: 'roots',
  percentage: 'percentage',
  primes: 'primes',
  divisibility: 'divisibility',
  powers: 'powers',
  identities: 'identities',
  mensuration: 'mensuration',
  interest: 'interest',
}

export const cheatSectionFor = (topicId) => CHEAT_SECTION[topicId] ?? null
