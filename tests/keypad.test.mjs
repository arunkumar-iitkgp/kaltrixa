/**
 * Keypad checks: the pad itself, and the pad wired into the game screen.
 *
 * react-native cannot run under Node, so the JSX runtime, react (hooks),
 * react-native, react-native-svg and expo-audio are replaced with recording
 * stubs — the same module-hook trick as tests/sound.test.mjs — and every .jsx
 * file is compiled with Babel on the way in. The files that are read and run are
 * the real ones, so pressing a key here runs `pressPad` → `pressKey`/`pickOption`
 * → `submit`, exactly as it does on a phone; only the drawing is stubbed.
 *
 * Run: node tests/keypad.test.mjs
 */
import { registerHooks } from 'node:module'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import babel from '@babel/core'
import { ALL_KEYS, BACK, CLEAR, NO, YES, deadKeys } from '../src/lib/keypad.js'
import { TOPICS, buildRound } from '../src/lib/questions.js'
import { tint } from '../src/theme.js'

const ACCENT = '#3380a6'

/* Metro resolves require() for bundled assets; Node needs a stand-in. */
globalThis.require = (specifier) => specifier

/* ------------------------------------------------------------------ *
 * Stubs
 * ------------------------------------------------------------------ */

/** React's JSX runtime: elements are plain objects, so the tree can be walked. */
const JSX_RUNTIME = `
export const Fragment = 'Fragment'
const node = (type, props, key) => ({ type, props: { ...(props ?? {}) }, key })
export const jsx = (type, props, key) => node(type, props, key)
export const jsxs = (type, props, key) => node(type, props, key)
export const jsxDEV = (type, props, key) => node(type, props, key)
`

/** Just enough hooks to run one component: state survives a re-render. */
const REACT = `
const hooks = []
let cursor = 0
export const __reset = () => { cursor = 0 }
export const __remount = () => { cursor = 0; hooks.length = 0 }
export function useState(initial) {
  const i = cursor++
  if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial
  return [hooks[i], (next) => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next }]
}
export function useRef(initial) {
  const i = cursor++
  if (!(i in hooks)) hooks[i] = { current: initial }
  return hooks[i]
}
export const useMemo = (factory) => { cursor += 1; return factory() }
export const useCallback = (fn) => { cursor += 1; return fn }
export const useEffect = () => { cursor += 1 }
`

const REACT_NATIVE = `
export const View = 'View'
export const Text = 'Text'
export const Pressable = 'Pressable'
export const ScrollView = 'ScrollView'
export const TextInput = 'TextInput'
export const StyleSheet = { create: (sheet) => sheet, flatten: (sheet) => sheet, absoluteFill: {} }
`

const REACT_NATIVE_SVG = `
const host = (name) => name
export const Circle = 'Circle'
export const Ellipse = 'Ellipse'
export const Line = 'Line'
export const Path = 'Path'
export const Polygon = 'Polygon'
export const Rect = 'Rect'
export const Text = 'SvgText'
export default 'Svg'
`

const EXPO_AUDIO = `
export const state = { plays: [] }
export function createAudioPlayer(source) {
  return {
    source,
    seekTo: () => Promise.resolve(),
    play: () => { state.plays.push(source); return Promise.resolve() },
  }
}
`

const STUBS = {
  react: REACT,
  'react-native': REACT_NATIVE,
  'react-native-svg': REACT_NATIVE_SVG,
  'expo-audio': EXPO_AUDIO,
  'react/jsx-runtime': JSX_RUNTIME,
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in STUBS) return { url: `stub:${specifier}`, shortCircuit: true }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('stub:')) return { format: 'module', source: STUBS[url.slice(5)], shortCircuit: true }
    if (url.endsWith('.jsx')) {
      const filename = fileURLToPath(url)
      const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
        filename,
        sourceType: 'module',
        babelrc: false,
        configFile: false,
        plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }]],
      })
      return { format: 'module', source: code, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const React = await import('stub:react')
const { state: audio } = await import('stub:expo-audio')
const { default: AnswerPad } = await import('../src/components/AnswerPad.jsx')
const { default: GameScreen } = await import('../src/components/GameScreen.jsx')

let passed = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) passed += 1
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

const eq = (name, actual, expected) =>
  check(name, Object.is(actual, expected), `expected ${expected}, got ${actual}`)

/* ------------------------------------------------------------------ *
 * Walking an element tree
 * ------------------------------------------------------------------ */
const childrenOf = (element) => {
  const children = element.props?.children
  if (children == null) return []
  return Array.isArray(children) ? children : [children]
}

/** Host elements only — local components (PadKey, PrimaryButton…) are expanded. */
function flatten(node, out = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => flatten(child, out))
    return out
  }
  if (node == null || typeof node !== 'object') return out
  if (typeof node.type === 'function') return flatten(node.type(node.props), out)
  out.push(node)
  flatten(childrenOf(node), out)
  return out
}

/** Every string drawn anywhere in the tree. */
const strings = (node) => {
  if (typeof node === 'string') return [node]
  if (Array.isArray(node)) return node.flatMap(strings)
  if (!node || typeof node !== 'object') return []
  return strings(node.props?.children)
}

const drawn = (view) => strings(view).join(' ')
const buttons = (view) => view.filter((element) => element.type === 'Pressable')
const labelled = (view, label) => buttons(view).find((element) => element.props.accessibilityLabel === label)
const named = (view, label) => buttons(view).find((element) => strings(childrenOf(element)).includes(label))
const textOf = (element) =>
  childrenOf(element)
    .filter((child) => child && typeof child === 'object' && child.type === 'Text')
    .flatMap((child) => childrenOf(child))
    .filter((child) => typeof child === 'string')

/* ------------------------------------------------------------------ *
 * 1. The pad itself
 * ------------------------------------------------------------------ */
const renderPad = (props) => flatten(AnswerPad(props))
const keysOf = (props) => renderPad(props).filter((element) => element.type === 'Pressable')
const rowOf = (element) => flatten(childrenOf(element)).filter((child) => child.type === 'Pressable')

const pad = renderPad({ accent: ACCENT, disabledKeys: deadKeys({ kind: 'number' }), onKey: () => {} })
const [root, ...rest] = pad
const rows = rest.filter((element) => element.type === 'View')
const keys = rows.flatMap(rowOf)

eq('the pad is a stack of key rows', root.type, 'View')
eq('four number rows and a yes-no row', rows.length, 5)
eq('the number rows are three keys wide', rows.slice(0, 4).map((row) => rowOf(row).length).join(','), '3,3,3,3')
eq('the last row is three keys wide', rowOf(rows[4]).length, 3)
eq('the pad draws every key exactly once', keys.length, ALL_KEYS.length)
eq(
  'the number rows read 1 → 9, then back / 0 / clear',
  keys.slice(0, 12).map((key) => textOf(key)[0]).join(' '),
  '1 2 3 4 5 6 7 8 9 ⌫ 0 C',
)
eq('the last row is Y, N and slash', keys.slice(12).map((key) => textOf(key)[0]).join(' '), 'Y N /')

const captioned = keys.filter((key) => textOf(key).length > 1)
eq('only back, clear, Y, N and slash carry a caption', captioned.length, 5)
eq('the captions spell out what those keys do', captioned.map((key) => textOf(key)[1]).join(' '), 'back clear yes no slash')
eq(
  'every key announces itself',
  keys.map((key) => key.props.accessibilityLabel).join(' | '),
  'key 1 | key 2 | key 3 | key 4 | key 5 | key 6 | key 7 | key 8 | key 9 | backspace | key 0 | clear the answer | Y, answer yes | N, answer no | slash, divide',
)
check(
  'every key is a button',
  keys.every((key) => key.props.accessibilityRole === 'button'),
)

const pressed = []
const wired = keysOf({ accent: ACCENT, onKey: (key) => pressed.push(key) })
wired.forEach((key) => key.props.onPress())
eq('pressing the keys hands over 1 → 9, 0, back, clear, Y, N', pressed.join(' '), ALL_KEYS.join(' '))
check(
  'back, clear and the two answers hand over the right values',
  pressed[9] === BACK && pressed[11] === CLEAR && pressed[12] === YES && pressed[13] === NO && pressed[14] === '/',
  pressed.slice(9).join(','),
)
check(
  'every key can be drawn idle and pressed',
  keys.every((key) => {
    const style = key.props.style
    return typeof style === 'function' && Array.isArray(style({ pressed: false })) && Array.isArray(style({ pressed: true }))
  }),
)
check(
  'a pressed key is tinted with the topic colour',
  keys.every((key) => key.props.style({ pressed: true }).some((part) => part && part.backgroundColor === tint(ACCENT, 0.16))),
)

check(
  'the digits stay live whatever the question',
  keys.slice(0, 12).every((key) => key.props.disabled === false),
)
check(
  'Y and N are dimmed on a typed answer, and slash stays live',
  keys.slice(12, 14).every((key) => key.props.disabled === true && key.props.accessibilityState.disabled === true) &&
    keys[14].props.disabled === false,
)
check(
  'every key is live on a yes-no question',
  keysOf({ accent: ACCENT, disabledKeys: deadKeys({ kind: 'yesno' }), onKey: () => {} }).every(
    (key) => key.props.disabled === false,
  ),
)
const optionPad = keysOf({
  accent: ACCENT,
  disabledKeys: deadKeys({ kind: 'choice', options: ['a', 'b', 'c', 'd'] }),
  onKey: () => {},
})
eq(
  'on a four-option question only 1 → 4 are live',
  optionPad
    .filter((key) => !key.props.disabled)
    .map((key) => textOf(key)[0])
    .join(' '),
  '1 2 3 4',
)
check(
  'unusable keys are dimmed, never dropped',
  optionPad.length === ALL_KEYS.length && optionPad.filter((key) => key.props.disabled).length === ALL_KEYS.length - 4,
)
check('the pad is the same size whatever it is given', keysOf({ onKey: () => {} }).length === ALL_KEYS.length)

/* ------------------------------------------------------------------ *
 * 2. The pad inside the game screen
 * ------------------------------------------------------------------ */
const game = (question, topicId) => ({
  topic: TOPICS.find((topic) => topic.id === topicId),
  questions: [question],
  timed: false,
  onFinish: () => {},
  onQuit: () => {},
})

/** Fresh mount, then re-render after every press — as the phone would. */
const mount = (props) => {
  React.__remount()
  return flatten(GameScreen(props))
}
const redraw = (props) => {
  React.__reset()
  return flatten(GameScreen(props))
}
const tap = (view, label) => {
  const key = labelled(view, label) ?? named(view, label)
  if (!key) throw new Error(`no key labelled “${label}”`)
  key.props.onPress()
}
const answerBox = (view) => view.find((element) => element.type === 'TextInput')?.props.value
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

/* -- a typed answer -- */
const rootQuestion = buildRound('squares', 10).find((q) => q.kind === 'number')
let props = game(rootQuestion, 'squares')
let view = mount(props)
check('a typed-answer question shows the pad', Boolean(labelled(view, 'key 1')))
check('Y and N are dimmed there, because this answer is a number', labelled(view, 'Y, answer yes').props.disabled === true)
check('Enter waits until there is something to send', named(view, 'Enter').props.disabled === true)

for (const digit of String(rootQuestion.answer)) {
  tap(view, `key ${digit}`)
  view = redraw(props)
}
eq('the digits land in the answer box', answerBox(view), String(rootQuestion.answer))
check('Enter is offered once the answer is typed', named(view, 'Enter').props.disabled === false)

tap(view, 'key 7')
view = redraw(props)
tap(view, 'backspace')
view = redraw(props)
eq('backspace takes the last digit back off', answerBox(view).length, String(rootQuestion.answer).length)
tap(view, 'clear the answer')
view = redraw(props)
eq('clear wipes the box', answerBox(view), '')

for (const digit of String(rootQuestion.answer)) {
  tap(view, `key ${digit}`)
  view = redraw(props)
}
tap(view, 'Enter')
view = redraw(props)
await tick()
check('the answer typed on the pad is marked correct', drawn(view).includes('✓ Correct'), drawn(view).slice(0, 120))
check('the correct blip plays', String(audio.plays.at(-1)).endsWith('correct.wav'), String(audio.plays.at(-1)))
check('the pad steps out of the way while the answer is shown', !labelled(view, 'key 1'))

/* -- a wrong answer -- */
const wrongDigit = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find((d) => d !== String(rootQuestion.answer)[0])
props = game(rootQuestion, 'squares')
view = mount(props)
tap(view, `key ${wrongDigit}`)
view = redraw(props)
tap(view, 'Enter')
view = redraw(props)
await tick()
check('a wrong answer says so', drawn(view).includes('✗ Not quite'), drawn(view).slice(0, 120))
check('and shows the right one', drawn(view).includes(rootQuestion.answerDisplay))

/* -- a yes / no answer -- */
const yesNoQuestion = buildRound('divisibility', 10).find((q) => q.kind === 'yesno')
props = game(yesNoQuestion, 'divisibility')
view = mount(props)
check('a yes-no question leaves both answer keys live', labelled(view, 'Y, answer yes').props.disabled === false && labelled(view, 'N, answer no').props.disabled === false)
tap(view, yesNoQuestion.answer === 'yes' ? 'Y, answer yes' : 'N, answer no')
view = redraw(props)
await tick()
check('Y / N answer the question outright', drawn(view).includes('✓ Correct'), drawn(view).slice(0, 120))

/* -- an option question -- */
const choiceQuestion = buildRound('identities', 40).find((q) => q.kind === 'choice')
const optionIndex = choiceQuestion.options.indexOf(choiceQuestion.answer) + 1
props = game(choiceQuestion, 'identities')
view = mount(props)
check('an option question shows the pad too', Boolean(labelled(view, 'key 1')))
check('there is nothing to type there', answerBox(view) === undefined)
eq(
  'only the option numbers are live',
  buttons(view)
    .filter((key) => key.props.accessibilityLabel?.startsWith('key ') && !key.props.disabled)
    .map((key) => key.props.accessibilityLabel)
    .join(' '),
  choiceQuestion.options.map((_, i) => `key ${i + 1}`).join(' '),
)
tap(view, `key ${optionIndex}`)
view = redraw(props)
await tick()
check('the numbered key picks its option', drawn(view).includes('✓ Correct'), drawn(view).slice(0, 120))

/* -- match-the-pairs: no pad -- */
const matchQuestion = buildRound('identities', 40).find((q) => q.kind === 'match')
props = game(matchQuestion, 'identities')
view = mount(props)
check('a match-the-pairs question has no pad', !labelled(view, 'key 1'))
check('it keeps its own check button', Boolean(named(view, `Check my pairs (0/${matchQuestion.pairs.length})`)))

/* ------------------------------------------------------------------ *
 * Report
 * ------------------------------------------------------------------ */
console.log(`\n${passed} checks passed`)
if (failures.length) {
  console.error(`${failures.length} FAILED:`)
  failures.forEach((f) => console.error(`  ✗ ${f}`))
  process.exit(1)
}
console.log('All keypad checks passed ✓')
