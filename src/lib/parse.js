/**
 * Answer parsing / checking.
 *
 * Players type answers, so be generous about *format* (1/3, 33 1/3%, "1 by 3",
 * 0.333…) while still being strict about the *mathematics*.
 *
 * Text answers (`kind: 'text'`) compare with case and spaces removed.
 */

const UNICODE_FRACTIONS = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4,
  '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6,
  '⅚': 5 / 6, '⅐': 1 / 7, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8,
  '⅞': 7 / 8, '⅑': 1 / 9, '⅒': 1 / 10,
}

const UNICODE_FRACTION_CHARS = Object.keys(UNICODE_FRACTIONS).join('')
// A global regex mutates lastIndex, which makes repeated .test() calls
// unreliable — so keep a separate non-global one for the membership test.
const UNICODE_FRACTION_ANY = new RegExp(`[${UNICODE_FRACTION_CHARS}]`)
const UNICODE_FRACTION_WITH_WHOLE = new RegExp(
  `(\\d+(?:\\.\\d+)?)?([${UNICODE_FRACTION_CHARS}])`,
  'g',
)

/** True when the raw input was written as a fraction rather than a decimal. */
export function looksLikeFraction(raw) {
  const s = String(raw ?? '')
  return /[/⁄]/.test(s) || UNICODE_FRACTION_ANY.test(s) || /\bby\b|\bover\b/i.test(s)
}

/**
 * Turn a typed answer into a number.
 * Understands: 43, 1,296, 12.5, 12.5%, 1/3, 33 1/3, 33⅓, "1 by 3", "3 over 4".
 * @returns {number|null} null when the text is not a number at all.
 */
export function parseNumeric(raw) {
  if (raw == null) return null
  let s = String(raw).trim().toLowerCase()
  if (!s) return null

  s = s
    .replace(/,/g, '')
    .replace(/%/g, '')
    .replace(/\bby\b|\bover\b/g, '/')
    .replace(/\band\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  // "33 1/3" -> mixed number (the space is what distinguishes it from "10/11")
  const mixed = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/)
  if (mixed) {
    const sign = mixed[1].startsWith('-') ? -1 : 1
    const den = Number(mixed[3])
    if (den === 0) return null
    return sign * (Math.abs(Number(mixed[1])) + Number(mixed[2]) / den)
  }

  // "1/3"
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/)
  if (frac) {
    const den = Number(frac[2])
    if (den === 0) return null
    return Number(frac[1]) / den
  }

  // "33⅓" / "⅓" / "1½"
  let converted = s
  let hasUnicode = false
  converted = converted.replace(UNICODE_FRACTION_WITH_WHOLE, (_, whole, ch) => {
    hasUnicode = true
    return String((whole ? Number(whole) : 0) + UNICODE_FRACTIONS[ch])
  })
  if (hasUnicode) {
    const v = Number(converted.replace(/\s+/g, ''))
    return Number.isFinite(v) ? v : null
  }

  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

/** Whitespace-free, sign-normalised form — so "−2ab", "- 2ab" and "-2ab" agree. */
const squash = (s) => String(s ?? '').replace(/\s+/g, '').replace(/[−–—]/g, '-').toLowerCase()

/**
 * Letters and words, squashed for comparison: case and spacing are the
 * student's business, the letters are ours. So "d w", "DW" and "D-W" agree.
 */
export const squashLetters = (text) =>
  String(text ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')

const YES = new Set(['y', 'yes', 'yeah', 'true', 't', 'divisible', 'is divisible', 'yes it is'])
const NO = new Set(['n', 'no', 'nope', 'false', 'f', 'not divisible', 'no it is not', 'indivisible'])

/** @returns {'yes'|'no'|null} */
export function parseYesNo(raw) {
  const s = String(raw ?? '').trim().toLowerCase().replace(/[.!,]/g, '')
  if (YES.has(s)) return 'yes'
  if (NO.has(s)) return 'no'
  if (/^(yes|y)\b/.test(s)) return 'yes'
  if (/^(no|n)\b/.test(s)) return 'no'
  return null
}

/**
 * @param {import('./questions.js').Question} question
 * @param {string} raw typed answer
 * @returns {{correct:boolean, empty?:boolean, invalid?:boolean, needFraction?:boolean, parsed?:any}}
 */
export function checkAnswer(question, raw) {
  const input = String(raw ?? '').trim()
  if (!input) return { correct: false, empty: true }

  if (question.kind === 'yesno') {
    const value = parseYesNo(input)
    if (value == null) return { correct: false, invalid: true }
    return { correct: value === question.answer, parsed: value }
  }

  // Pick-the-piece questions: the option the player tapped must be the right one.
  if (question.kind === 'choice') {
    const chosen = question.options.find((option) => squash(option) === squash(input))
    return { correct: chosen === question.answer, parsed: chosen ?? input }
  }

  // Match-the-pairs: order of the pairs does not matter, the pairing does.
  if (question.kind === 'match') {
    const segments = (text) =>
      String(text ?? '')
        .split('|')
        .map((piece) => squash(piece))
        .filter(Boolean)
        .sort()
    const given = segments(input)
    const wanted = segments(question.answer)
    return {
      correct: given.length === wanted.length && given.every((piece, i) => piece === wanted[i]),
    }
  }

  // Letter and word answers — the missing letters of a series, a coded word,
  // the word a code stands for. Case and spacing are forgiven, nothing else.
  if (question.kind === 'text') {
    const given = squashLetters(input)
    if (!given) return { correct: false, empty: true }
    const wanted = squashLetters(question.answer)
    const accepted = [wanted, ...(question.accepted ?? []).map(squashLetters)]
    return { correct: accepted.includes(given), parsed: given }
  }

  // A fraction question must be answered with a fraction: 0.33 is not 1/3.
  if (question.requireFraction && !looksLikeFraction(input)) {
    return { correct: false, needFraction: true }
  }

  const value = parseNumeric(input)
  if (value == null) return { correct: false, invalid: true }
  const tolerance = question.tolerance ?? 0
  return { correct: Math.abs(value - question.answer) <= tolerance, parsed: value }
}
