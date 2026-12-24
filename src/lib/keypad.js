/**
 * On-screen answer keypad.
 *
 * Every drill that needs the keypad is answered off it: the digits 1 → 9 as a
 * 3×3 block, then backspace / 0 / clear, and a Y / N row for the yes-no topics. The layout and the key handling live here so they can be
 * checked without a renderer — `components/AnswerPad.jsx` only draws this.
 */

export const BACK = 'back'
export const CLEAR = 'clear'
export const YES = 'yes'
export const NO = 'no'
export const SLASH = '/'

/** Phone-style number grid: 1 → 9, then back / 0 / clear. */
export const NUMBER_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [BACK, '0', CLEAR],
]

/** The last row: Y answers "yes", N answers "no", and / types a fraction slash. */
export const YES_NO_ROW = [YES, NO, SLASH]

/** Every key, in layout order. */
export const ALL_KEYS = [...NUMBER_ROWS.flat(), ...YES_NO_ROW]

/**
 * What a key shows: the glyph on the face of the key, and, where the glyph is
 * not a digit, the word underneath it.
 */
export const KEY_LABELS = {
  [BACK]: { glyph: '⌫', caption: 'back' },
  [CLEAR]: { glyph: 'C', caption: 'clear' },
  [YES]: { glyph: 'Y', caption: 'yes' },
  [NO]: { glyph: 'N', caption: 'no' },
  [SLASH]: { glyph: '/', caption: 'slash' },
}

export const keyLabel = (key) => KEY_LABELS[key] ?? { glyph: key, caption: null }

const DIGIT = /^[0-9]$/
const OPTION_DIGIT = /^[1-9]$/

/**
 * Which keys do nothing on this question — `AnswerPad` draws those dimmed.
 *
 * On an option question only the numbers actually printed against the options
 * are live (option 1 → key "1"); on a typed answer Y and N are dead; on a
 * yes-no question everything is live.
 *
 * @param {{kind: string, options?: string[]}} question
 * @returns {string[]} keys that have nothing to do here
 */
export function deadKeys(question) {
  if (question?.kind === 'choice') {
    const live = new Set((question.options ?? []).map((_, i) => String(i + 1)))
    return ALL_KEYS.filter((key) => !live.has(key))
  }
  if (question?.kind === 'yesno') return []
  return [YES, NO]
}

/**
 * Press a number key on a question that offers numbered options.
 *
 * @param {string} key
 * @param {string[]} options
 * @returns {string|null} the option the key picks, or null when the key is not
 *   one of the options (0, back, clear, Y, N, or a number past the last option)
 */
export function pickOption(key, options) {
  if (!OPTION_DIGIT.test(String(key ?? ''))) return null
  const index = Number(key) - 1
  return index < (options ?? []).length ? options[index] : null
}

/**
 * Press one key.
 *
 * @param {string} value the answer typed so far
 * @param {string} key one of ALL_KEYS
 * @returns {{value: string, submit: string|null}} the new text, and — for Y and
 *   N — the answer to hand straight to `checkAnswer` (`submit` is null when the
 *   press only edits the text).
 */
export function pressKey(value, key) {
  const text = String(value ?? '')
  if (key === BACK) return { value: text.slice(0, -1), submit: null }
  if (key === CLEAR) return { value: '', submit: null }
  if (key === YES || key === NO) return { value: text, submit: key }
  if (DIGIT.test(key) || key === SLASH) return { value: text + key, submit: null }
  throw new Error(`unknown keypad key: ${key}`)
}
