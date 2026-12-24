/**
 * Render checks for the cheat sheet (src/components/CheatSheet.jsx).
 *
 * The eight categories are an accordion: every category is a full-width header
 * you can read at a glance, opening one closes the others, and tapping the open
 * one closes it. So this file checks three things:
 *
 *   1. the sheet's body sits in a vertical ScrollView inside a sheet that clamps
 *      its own height — without either half the bottom of a category is
 *      unreachable (a ScrollView only scrolls when its parent bounds it);
 *   2. all eight headers are always drawn, each as one button;
 *   3. at most one category is open, its content lands inside that scroller, and
 *      opening a different one closes the first.
 *
 * react-native cannot run under Node, so the JSX runtime, react (hooks),
 * react-native and react-native-svg are replaced with recording stubs — the same
 * module-hook trick as tests/sound.test.mjs and tests/keypad.test.mjs — and the
 * .jsx file is compiled with Babel on the way in. The component under test is the
 * real one; only the drawing is stubbed.
 *
 * Run: node tests/cheatsheet.test.mjs
 */
import { registerHooks } from 'node:module'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import babel from '@babel/core'

const JSX_RUNTIME = `
export const Fragment = 'Fragment'
const node = (type, props, key) => ({ type, props: { ...(props ?? {}) }, key })
export const jsx = (type, props, key) => node(type, props, key)
export const jsxs = (type, props, key) => node(type, props, key)
export const jsxDEV = (type, props, key) => node(type, props, key)
`

const REACT = `
const hooks = []
let cursor = 0
export const __remount = () => { cursor = 0; hooks.length = 0 }
export const __redraw = () => { cursor = 0 }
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
export const Modal = 'Modal'
export const StyleSheet = { create: (sheet) => sheet, flatten: (sheet) => sheet, absoluteFill: {} }
`

const REACT_NATIVE_SVG = `
export const Circle = 'Circle'
export const Ellipse = 'Ellipse'
export const Line = 'Line'
export const Path = 'Path'
export const Polygon = 'Polygon'
export const Rect = 'Rect'
export const Text = 'SvgText'
export default 'Svg'
`

const STUBS = {
  react: REACT,
  'react-native': REACT_NATIVE,
  'react-native-svg': REACT_NATIVE_SVG,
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
const { default: CheatSheet } = await import('../src/components/CheatSheet.jsx')

let passed = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) passed += 1
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

const eq = (name, actual, expected) =>
  check(name, Object.is(actual, expected), `expected ${expected}, got ${actual}`)

/* ------------------------------------------------------------------ *
 * Walking the element tree
 * ------------------------------------------------------------------ */
const childrenOf = (element) => {
  const children = element.props?.children
  if (children == null) return []
  return Array.isArray(children) ? children : [children]
}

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

const strings = (node) => {
  if (typeof node === 'string') return [node]
  if (typeof node === 'number') return [String(node)]
  if (Array.isArray(node)) return node.flatMap(strings)
  if (!node || typeof node !== 'object') return []
  return strings(node.props?.children)
}

const drawn = () => flatten(CheatSheet({ onClose: () => {} }))
const ofType = (view, type) => view.filter((element) => element.type === type)
const scrollViews = (view) => ofType(view, 'ScrollView')
const verticalScroller = (view) => scrollViews(view).find((element) => !element.props.horizontal)
const blocksInside = (element) => flatten(childrenOf(element)).length
const labelOf = (element) => strings(childrenOf(element)).join('').trim()
/** Every string drawn, with runs of whitespace collapsed so piecewise text still matches. */
const allText = (view) => strings(view).join(' ').replace(/\s+/g, ' ')

/** Every accordion header, in the order they are drawn. */
const headers = (view) =>
  ofType(view, 'Pressable').filter(
    (element) =>
      element.props.accessibilityRole === 'button' &&
      element.props.accessibilityState &&
      'expanded' in element.props.accessibilityState,
  )
const openHeaders = (view) =>
  headers(view).filter((element) => element.props.accessibilityState?.expanded === true)
const openNames = (view) => openHeaders(view).map(labelOf)

/** What each category shows when it is the open one — one distinctive string each. */
const CATEGORIES = [
  { name: 'Mensuration', marker: '2D shapes' },
  { name: 'Compound Interest', marker: 'Amount = P' },
  { name: 'Identities', marker: 'Identity' },
  { name: 'Powers', marker: 'Powers of 2' },
  { name: 'Percentage', marker: 'As mixed fraction' },
  { name: 'Divisibility', marker: 'Example' },
  { name: 'Squares & Cubes', marker: 'n³' },
  { name: 'Primes 1–100', marker: 'primes between 1 and' },
]

const markerOf = (view, category) => allText(view).includes(category.marker)

/** Press a header by category name, the way a finger would. */
function pressHeader(name) {
  React.__redraw()
  const header = headers(drawn()).find((element) => labelOf(element).includes(name))
  if (!header) throw new Error(`the sheet has no header labelled ${name}`)
  header.props.onPress()
}

/* ------------------------------------------------------------------ *
 * A modal whose body is the one vertical scroller
 * ------------------------------------------------------------------ */
const view = drawn()
check('the sheet is a modal', ofType(view, 'Modal').length === 1)
eq('exactly one scroller, and it is the vertical one', scrollViews(view).length, 1)
check(
  'nothing scrolls sideways any more (the clipped chip strip is gone)',
  scrollViews(view).every((element) => !element.props.horizontal),
)

const scroller = verticalScroller(view)
check('the body is a ScrollView', Boolean(scroller))

const sheet = ofType(view, 'View').find((element) => element.props.style?.maxHeight)
check('the sheet clamps its own height, so the body can scroll inside it', Boolean(sheet), 'no maxHeight on the sheet')
if (sheet && scroller) {
  const kids = childrenOf(sheet)
  eq('the sheet holds the head and the scroller', kids.length, 2)
  check(
    'the body scroller is the sheet’s last child, not the content itself',
    kids[kids.length - 1] === scroller,
    kids.map((k) => String(k.type)).join(', '),
  )
}

/* ------------------------------------------------------------------ *
 * All eight categories are headers, and only one is open
 * ------------------------------------------------------------------ */
const headerList = headers(view)
eq('every category is drawn as a header button', headerList.length, CATEGORIES.length)
for (const category of CATEGORIES) {
  check(
    `${category.name}: its header is always visible, expanded or not`,
    headerList.some((element) => labelOf(element).includes(category.name)),
  )
}
check(
  'the headers carry no clipped or abbreviated labels',
  headerList.every((element) => labelOf(element).length > 4),
)
check(
  'each header says whether it is expanded (for screen readers)',
  headerList.every((element) => typeof element.props.accessibilityState?.expanded === 'boolean'),
)

eq('one category is open when the sheet opens', openHeaders(view).length, 1)
check('and it is the first one', openNames(view)[0]?.includes('Mensuration'), openNames(view).join(', '))
check('the open category renders its content', markerOf(view, CATEGORIES[0]))
check(
  'the seven closed categories render nothing',
  CATEGORIES.slice(1).every((category) => !markerOf(view, category)),
  CATEGORIES.slice(1).filter((c) => markerOf(view, c)).map((c) => c.name).join(', '),
)

check(
  'the open category’s content is inside the vertical scroller',
  blocksInside(scroller) >= 4,
  `${blocksInside(scroller)} blocks inside the scroller`,
)

/* ------------------------------------------------------------------ *
 * Opening one closes the others
 * ------------------------------------------------------------------ */
const counts = []
for (const [index, category] of CATEGORIES.entries()) {
  let detail = ''
  let ok = false
  try {
    // Open a different category first, so this one is certainly closed whatever
    // the previous iteration left open — then this press has to open it.
    pressHeader(CATEGORIES[(index + 1) % CATEGORIES.length].name)
    pressHeader(category.name)
    React.__redraw()
    const fresh = drawn()
    const stillOpen = openNames(fresh)
    const leaked = CATEGORIES.filter((other) => other.name !== category.name && markerOf(fresh, other))
    const blocks = blocksInside(verticalScroller(fresh))
    counts.push(`${category.name} ${blocks}`)
    ok =
      stillOpen.length === 1 &&
      stillOpen[0].includes(category.name) &&
      markerOf(fresh, category) &&
      leaked.length === 0 &&
      blocks >= 4
    detail =
      `open: ${stillOpen.join(', ') || 'none'}` +
      `; blocks ${blocks}` +
      (leaked.length ? `; still showing ${leaked.map((c) => c.name).join(', ')}` : '') +
      (markerOf(fresh, category) ? '' : '; its own content is missing')
  } catch (error) {
    detail = `threw ${error.message}`
    counts.push(`${category.name} threw`)
    React.__remount()
  }
  check(`${category.name}: opening it closes the others and shows its content`, ok, detail)
}

console.log(`      per category: ${counts.join(', ')}`)

/* ------------------------------------------------------------------ *
 * Tapping the open header closes it
 * ------------------------------------------------------------------ */
try {
  const last = CATEGORIES[CATEGORIES.length - 1]
  // Open it from a known state: some other category open, then this one.
  pressHeader(CATEGORIES[0].name)
  pressHeader(last.name)
  React.__redraw()
  check(
    'the category is open before the closing tap',
    openNames(drawn())[0]?.includes(last.name),
    openNames(drawn()).join(', ') || 'none open',
  )
  pressHeader(last.name)
  React.__redraw()
  const closed = drawn()
  eq('tapping the open header leaves nothing open', openHeaders(closed).length, 0)
  check(
    'nothing is left rendering its content',
    CATEGORIES.every((category) => !markerOf(closed, category)),
  )
  eq(
    'all eight headers are still on screen with nothing open',
    headers(closed).length,
    CATEGORIES.length,
  )

  pressHeader('Compound Interest')
  React.__redraw()
  const reopened = drawn()
  check('another category can be opened straight after', markerOf(reopened, CATEGORIES[1]))
  check('and it is the only one open', openNames(reopened).length === 1, openNames(reopened).join(', '))
} catch (error) {
  check('tapping the open header closes it', false, `threw ${error.message}`)
}

/* ------------------------------------------------------------------ *
 * Report
 * ------------------------------------------------------------------ */
console.log(`\n${passed} checks passed`)
if (failures.length) {
  console.error(`${failures.length} FAILED:`)
  failures.forEach((f) => console.error(`  ✗ ${f}`))
  process.exit(1)
}
console.log('All cheat sheet checks passed ✓')
