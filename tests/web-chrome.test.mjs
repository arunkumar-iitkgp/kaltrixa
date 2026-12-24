/**
 * Does the Expo app actually run in Chrome? This drives the running web dev
 * server in a real Chrome over the DevTools protocol and exercises the UI, so
 * "it renders in Chrome" is measured instead of assumed. No extra dependencies:
 * node's WebSocket + fetch, and the same headless-Chrome harness the legacy-web
 * browser suite uses.
 *
 *   1. npx expo start --web --port 8081     (leave it running)
 *   2. node tests/web-chrome.test.mjs
 *
 * Env: APP_URL (default http://localhost:8081/), CDP_PORT, CHROME_PATH,
 * SHOT (screenshot path, default store-assets/web-preview.png),
 * SHEET_SHOT (default store-assets/cheatsheet-preview.png).
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const APP_URL = process.env.APP_URL ?? 'http://localhost:8081/'
const PORT = Number(process.env.CDP_PORT ?? 9334)
const SHOT = process.env.SHOT ?? 'store-assets/web-preview.png'
const SHEET_SHOT = process.env.SHEET_SHOT ?? 'store-assets/cheatsheet-preview.png'
const PROFILE = mkdtempSync(join(tmpdir(), 'mma-chrome-'))

const failures = []
let passed = 0

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1
    console.log(`  ✓ ${name}`)
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Read back a written PNG's header, so a screenshot is verified, not assumed. */
function pngHeader(file) {
  const buffer = readFileSync(file)
  return {
    valid: buffer.slice(1, 4).toString() === 'PNG',
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: buffer.length,
  }
}

/* ---------------- minimal CDP client ---------------- */
class CDP {
  constructor(socket) {
    this.socket = socket
    this.nextId = 0
    this.pending = new Map()
    this.sessionId = null
    this.exceptions = []
    this.consoleErrors = []
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) reject(new Error(JSON.stringify(message.error)))
        else resolve(message.result)
        return
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const d = message.params?.exceptionDetails ?? {}
        this.exceptions.push(d.exception?.description ?? d.text ?? 'unknown exception')
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
        this.consoleErrors.push(
          (message.params.args ?? []).map((a) => a.value ?? a.description ?? '').join(' '),
        )
      }
      if (message.method === 'Log.entryAdded' && message.params?.entry?.level === 'error') {
        this.consoleErrors.push(message.params.entry.text)
      }
    })
  }

  send(method, params = {}, sessionId = this.sessionId) {
    const id = ++this.nextId
    const payload = { id, method, params }
    if (sessionId) payload.sessionId = sessionId
    this.socket.send(JSON.stringify(payload))
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`CDP timeout: ${method}`))
      }, 30000)
    })
  }

  /** Run an expression in the page and return its value. */
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression: `(() => { ${expression} })()`,
      returnByValue: true,
      awaitPromise: true,
    })
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed')
    }
    return result.result.value
  }

  async waitFor(expression, { timeout = 20000, label = expression } = {}) {
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
      if (await this.evaluate(`return Boolean(${expression})`)) return true
      await sleep(100)
    }
    throw new Error(`timed out waiting for ${label}`)
  }

  /** True when the page contains `text` as visible text. */
  hasText(text) {
    return this.evaluate(`
      const wanted = ${JSON.stringify(text)}
      return [...document.querySelectorAll('div,span,input')].some((n) => {
        const r = n.getBoundingClientRect()
        return r.width > 0 && r.height > 0 && n.textContent.includes(wanted)
      })
    `)
  }

  async text() {
    return this.evaluate(`return document.body.innerText`)
  }

  /**
   * Press at a point with real mouse input, so react-native-web's responder
   * system sees a genuine press (a synthetic .click() would not reach it).
   */
  async press(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1,
    })
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    })
    await sleep(350)
    return true
  }

  /**
   * Scroll the element `finder` names into view, then click its centre. The
   * scroll matters: a phone-sized viewport puts most of the UI below the fold,
   * and a press outside the viewport lands on nothing.
   */
  async click(finder) {
    const found = await this.evaluate(`
      const el = ${finder}
      if (!el) return false
      el.scrollIntoView({ block: 'center', inline: 'center' })
      return true
    `)
    if (!found) return false
    await sleep(250)
    const box = await this.evaluate(`
      const el = ${finder}
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return null
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    `)
    if (!box) return false
    return this.press(box.x, box.y)
  }

  /** Click the deepest visible element carrying `text`. */
  clickText(text) {
    return this.click(`
      (() => {
        const wanted = ${JSON.stringify(text)}
        const nodes = [...document.querySelectorAll('div,span')]
          .filter((n) => n.textContent.includes(wanted))
        const exact = nodes.filter((n) => n.textContent.trim() === wanted)
        const pick = [...(exact.length ? exact : nodes)].reverse()
        return pick.find((n) => {
          const r = n.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }) ?? null
      })()
    `)
  }

  /** Click the element with an `aria-label` — how the keypad keys are named. */
  clickAria(label) {
    return this.click(`document.querySelector('[aria-label="' + ${JSON.stringify(label)} + '"]')`)
  }
}

async function connect() {
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      '--remote-allow-origins=*',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--window-size=420,900',
      '--autoplay-policy=no-user-gesture-required',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )

  let version
  for (let i = 0; i < 80; i += 1) {
    try {
      version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
      break
    } catch {
      await sleep(250)
    }
  }
  if (!version) throw new Error('Chrome DevTools endpoint never came up')

  const socket = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })

  const cdp = new CDP(socket)
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' }, null)
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true }, null)
  cdp.sessionId = sessionId
  await cdp.send('Runtime.enable')
  await cdp.send('Page.enable')
  await cdp.send('Log.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  })
  await cdp.send('Page.navigate', { url: APP_URL })

  return { cdp, chrome, socket }
}

async function main() {
  try {
    const ping = await fetch(APP_URL, { method: 'GET' })
    if (!ping.ok) throw new Error(`HTTP ${ping.status}`)
  } catch (error) {
    console.error(`The Expo web dev server is not answering at ${APP_URL} (${error.message}).`)
    console.error('Start it first:  npx expo start --web --port 8081')
    process.exit(1)
  }

  const { cdp, chrome, socket } = await connect()
  try {
    /* ---------- 1. the app boots and renders ---------- */
    await cdp.waitFor(`document.querySelectorAll('#root div').length > 40`, {
      label: 'the app to render into #root',
    })
    const home = await cdp.text()
    check('the page renders a React tree', (await cdp.evaluate(`return document.querySelectorAll('div').length`)) > 100)
    check('the home screen renders its title', home.includes('kaltrixa'))
    check('the home screen renders its actions', home.includes('Start practice') && home.includes('Cheat sheet'), home.slice(0, 80).replace(/\n/g, ' | '))
    check('the home screen renders the topic list', home.includes('Square Roots') && home.includes('Reset progress'))
    check(
      'home fits a 390px phone viewport',
      await cdp.evaluate(`return document.documentElement.scrollWidth <= window.innerWidth + 1`),
      await cdp.evaluate(`return document.documentElement.scrollWidth + ' vs ' + window.innerWidth`),
    )
    check('no uncaught exception while booting', cdp.exceptions.length === 0, cdp.exceptions[0] ?? '')
    check('no console errors while booting', cdp.consoleErrors.length === 0, cdp.consoleErrors[0] ?? '')

    mkdirSync(dirname(SHOT), { recursive: true })
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(SHOT, Buffer.from(shot.data, 'base64'))
    check('wrote a screenshot of the running app', true, SHOT)

    /* ---------- 2. the cheat sheet: eight categories, each one readable ---------- */
    // The marker is a string only that category renders, and — case-sensitively —
    // not one that appears in any header label or hint.
    const categories = [
      { name: 'Mensuration', marker: '2D shapes' },
      { name: 'Compound Interest', marker: 'Amount = P' },
      { name: 'Identities', marker: 'Identity' },
      { name: 'Powers', marker: 'Powers of 2' },
      { name: 'Percentage', marker: 'As mixed fraction' },
      { name: 'Divisibility', marker: 'Rule' },
      { name: 'Squares & Cubes', marker: 'n³' },
      { name: 'Primes 1–100', marker: 'primes between 1 and' },
    ]
    check('the cheat sheet button is there and clickable', await cdp.clickText('Cheat sheet'))
    await cdp.waitFor(`document.body.innerText.includes('Primes 1–100')`, { label: 'the cheat sheet' })
    const sheet = await cdp.text()
    check('the cheat sheet opens with all eight categories', categories.every((c) => sheet.includes(c.name)))

    /**
     * The sheet's own scroll container — the one scroller on the page holding
     * this list. Every reading below is scoped to it, because the home screen
     * behind the modal names several of the same topics: an unscoped query
     * measures that screen's cards, and 'Divisibility Rules' there contains the
     * marker 'Rule'.
     */
    const SHEET = `(() => {
      const nodes = [...document.querySelectorAll('div')].filter((n) => {
        const s = getComputedStyle(n)
        const scrollable = s.overflowY === 'auto' || s.overflowY === 'scroll'
        return scrollable && n.textContent.includes('Primes 1–100') && n.textContent.includes('Mensuration')
      })
      return nodes.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] ?? null
    })()`
    const sheetText = () => cdp.evaluate(`const sheet = ${SHEET}; return sheet ? sheet.textContent : ''`)
    check('the sheet has its own vertical scroll container', (await sheetText()).includes('Mensuration'))

    const shows = async (marker) => (await sheetText()).includes(marker)
    const stillShowing = async (except) => {
      const text = await sheetText()
      return categories.filter((c) => c.name !== except && text.includes(c.marker)).map((c) => c.name)
    }

    check('the first category is open on opening', await shows('2D shapes'))
    check(
      'the other seven are closed, with none of their content drawn',
      (await stillShowing('Mensuration')).length === 0,
      (await stillShowing('Mensuration')).join(', '),
    )

    // Collapse the lot, then measure the headers: the whole point of the
    // accordion is that all eight categories are readable at once.
    check('the open header can be tapped to close it', await cdp.clickText('Mensuration'))
    await sleep(400)
    check('leaving no category open', (await stillShowing(null)).length === 0, (await stillShowing(null)).join(', '))

    const layout = await cdp.evaluate(`
      const sheet = ${SHEET}
      if (!sheet) return { error: 'no sheet scroller' }
      const box = sheet.getBoundingClientRect()
      const out = {
        box: {
          top: Math.round(box.top), bottom: Math.round(box.bottom),
          left: Math.round(box.left), right: Math.round(box.right),
        },
        headers: {},
      }
      for (const name of ${JSON.stringify(categories.map((c) => c.name))}) {
        const el = [...sheet.querySelectorAll('div,span')].find((n) => n.textContent.trim() === name)
        if (!el) { out.headers[name] = null; continue }
        const r = el.getBoundingClientRect()
        out.headers[name] = {
          width: Math.round(r.width),
          left: Math.round(r.left), right: Math.round(r.right),
          top: Math.round(r.top), bottom: Math.round(r.bottom),
          truncated: el.scrollWidth > el.clientWidth + 1,
        }
      }
      return out
    `)
    check('the eight headers were all measurable', !layout.error, JSON.stringify(layout.box ?? layout))

    for (const { name } of categories) {
      const h = layout.headers?.[name]
      check(
        `${name}: its header is whole — not clipped sideways, not truncated`,
        Boolean(h) &&
          h.width > 60 &&
          h.left >= layout.box.left - 1 &&
          h.right <= layout.box.right + 1 &&
          !h.truncated,
        JSON.stringify(h),
      )
    }

    const tops = categories.map((c) => layout.headers?.[c.name]?.top).filter((t) => typeof t === 'number')
    check(
      'the eight categories are one vertical stack, in order',
      tops.length === categories.length && tops.every((t, i) => i === 0 || t > tops[i - 1]),
      tops.join(' < '),
    )
    if (tops.length === categories.length) {
      const lastBottom = layout.headers[categories[categories.length - 1].name].bottom
      check(
        'all eight categories fit on screen at once, none open',
        tops[0] >= layout.box.top - 1 && lastBottom <= layout.box.bottom + 1,
        `stack ${tops[0]} → ${lastBottom}, sheet ${layout.box.top} → ${layout.box.bottom}`,
      )
    }

    const sheetShot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(SHEET_SHOT, Buffer.from(sheetShot.data, 'base64'))
    const sheetPng = pngHeader(SHEET_SHOT)
    check(
      'wrote a screenshot of the accordion to look at',
      sheetPng.valid && sheetPng.width > 0 && sheetPng.height > 0,
      `${SHEET_SHOT}: ${JSON.stringify(sheetPng)}`,
    )

    // Back to a known state for the next two checks: Mensuration open.
    await cdp.clickText('Mensuration')
    await sleep(300)
    check('a category can be reopened once closed', await shows('2D shapes'))

    check('a second header is clickable', await cdp.clickText('Compound Interest'))
    await sleep(400)
    check('clicking a header expands its content', await shows('Amount = P'))
    check('and collapses the one that was open', !(await shows('2D shapes')))
    check(
      'and no other category leaks in with it',
      (await stillShowing('Compound Interest')).length === 0,
      (await stillShowing('Compound Interest')).join(', '),
    )

    const aria = await cdp.evaluate(`
      return {
        total: document.querySelectorAll('[aria-expanded]').length,
        open: document.querySelectorAll('[aria-expanded="true"]').length,
      }
    `)
    if (aria.total > 0) {
      check(
        'exactly one header reports itself expanded to assistive tech',
        aria.open === 1,
        JSON.stringify(aria),
      )
    } else {
      console.log('  (this react-native-web build exposes no aria-expanded on the web DOM)')
    }

    check('the open header can be tapped again', await cdp.clickText('Compound Interest'))
    await sleep(400)
    check('tapping the open header collapses it', !(await shows('Amount = P')))
    check('leaving no category open', (await stillShowing(null)).length === 0, (await stillShowing(null)).join(', '))
    const afterClose = await cdp.text()
    check(
      'and every one of the eight headers is still on screen',
      categories.every((c) => afterClose.includes(c.name)),
      categories.filter((c) => !afterClose.includes(c.name)).map((c) => c.name).join(', '),
    )

    const beforeCategories = cdp.exceptions.length
    for (const category of categories) {
      await cdp.clickText(category.name)
      await sleep(350)
      const own = await shows(category.marker)
      const others = await stillShowing(category.name)
      check(
        `${category.name}: opens its content and closes the others`,
        own && others.length === 0,
        `content ${own ? 'shown' : 'MISSING'}; still showing ${others.join(', ') || 'nothing'}`,
      )
    }
    check(
      'no category threw while rendering',
      cdp.exceptions.length === beforeCategories,
      cdp.exceptions[beforeCategories] ?? '',
    )

    /* ---------- 3. the sheet scrolls (the tall Mensuration category) ---------- */
    // Deterministic whatever the loop above left open: open another one first.
    await cdp.clickText('Identities')
    await sleep(300)
    await cdp.clickText('Mensuration')
    await sleep(300)
    const scroll = await cdp.evaluate(`
      const wanted = '2D shapes'
      const nodes = [...document.querySelectorAll('div')].filter((n) => {
        const s = getComputedStyle(n)
        const scrollable = s.overflowY === 'auto' || s.overflowY === 'scroll'
        return scrollable && n.textContent.includes(wanted)
      })
      if (!nodes.length) return { found: false }
      const box = nodes.sort((a, b) => b.scrollHeight - a.scrollHeight)[0]
      const overflow = box.scrollHeight - box.clientHeight
      box.scrollTop = 400
      return {
        found: true,
        overflow,
        moved: box.scrollTop,
        overflowY: getComputedStyle(box).overflowY,
      }
    `)
    check('the cheat sheet body is a vertical scroll container', scroll.found, JSON.stringify(scroll))
    check(
      'the cheat sheet content overflows it (so scrolling is needed)',
      scroll.found && scroll.overflow > 50,
      JSON.stringify(scroll),
    )
    check(
      'the cheat sheet actually scrolls',
      scroll.found && scroll.moved > 0,
      JSON.stringify(scroll),
    )

    await cdp.clickText('✕ Close')
    await sleep(500)
    check('the cheat sheet closes again', !(await cdp.hasText('Primes 1–100')))

    /* ---------- 4. a round starts, and the keypad answers it ---------- */
    check('the settings summary opens the settings sheet', await cdp.clickText('Edit'))
    check('the practice-mode chip is clickable', await cdp.clickText('Practice'))
    check('the settings sheet closes', await cdp.clickText('Done'))
    check('a topic row starts a round', await cdp.clickText('Square Roots'))
    try {
      await cdp.waitFor(`document.body.innerText.includes('Q1/')`, { label: 'the game screen' })
    } catch (error) {
      // Dump what the page holds instead, so a failure here is diagnosable.
      console.error('\n  the game screen never appeared; the page held:')
      console.error(`  ${(await cdp.text()).slice(0, 400).replace(/\n/g, ' | ')}`)
      console.error(`  exceptions: ${cdp.exceptions.slice(0, 1).join(' / ') || 'none'}`)
      throw error
    }
    const game = await cdp.text()
    check(
      'the game screen renders its header',
      /score/i.test(game) && /streak/i.test(game) && game.includes('Quit'),
      game.split('\n').slice(0, 5).join(' | '),
    )
    check(
      'the round is the square-roots topic',
      /square roots · Q1\//i.test(game),
      game.split('\n').find((l) => l.includes('Q1/')) ?? '',
    )
    check(
      'practice mode runs without a timer ring',
      (await cdp.evaluate(`return document.querySelectorAll('svg').length`)) === 0,
    )

    const keys = await cdp.evaluate(`
      return {
        digits: document.querySelectorAll('[aria-label^="key "]').length,
        back: !!document.querySelector('[aria-label="backspace"]'),
        clear: !!document.querySelector('[aria-label="clear the answer"]'),
        yes: !!document.querySelector('[aria-label="Y, answer yes"]'),
        no: !!document.querySelector('[aria-label="N, answer no"]'),
      }
    `)
    check('the answer keypad renders all ten digits', keys.digits === 10, JSON.stringify(keys))
    check('backspace and clear are on the pad', keys.back && keys.clear, JSON.stringify(keys))
    check('the yes / no keys are on the pad', keys.yes && keys.no, JSON.stringify(keys))

    const snap = () =>
      cdp.evaluate(`
        const inputs = [...document.querySelectorAll('input')].map((i) => i.value).join(',')
        return document.body.innerText + '||' + inputs
      `)
    const typed = () =>
      cdp.evaluate(`
        const input = [...document.querySelectorAll('input')].find((i) => {
          const r = i.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        })
        return input ? input.value : null
      `)

    const idle = await snap()
    await sleep(2500)
    check(
      'nothing moves on its own in practice mode (no clock, no auto-advance)',
      (await snap()) === idle,
    )

    await cdp.clickAria('key 7')
    await cdp.clickAria('key 3')
    check('keypad digits land in the answer box', (await typed()) === '73', `box holds ${JSON.stringify(await typed())}`)
    await cdp.clickAria('backspace')
    check('backspace removes one digit', (await typed()) === '7', `box holds ${JSON.stringify(await typed())}`)
    await cdp.clickAria('clear the answer')
    check('clear empties the box', (await typed()) === '', `box holds ${JSON.stringify(await typed())}`)

    await cdp.clickAria('key 7')
    check('the Enter button is clickable', await cdp.clickText('Enter'))
    await cdp.waitFor(`/Correct|Not quite|Time up/.test(document.body.innerText)`, {
      label: 'the answer to be marked',
    })
    check('answering is marked', /✓ Correct|✗ Not quite|Time up/.test(await cdp.text()))
    check('the next-question button is clickable', await cdp.clickText('Next question →'))
    await cdp.waitFor(`document.body.innerText.includes('Q2/')`, { label: 'question 2' })
    check('the round advances to question 2', /Q2\//.test(await cdp.text()))

    /* ---------- 5. quitting the round goes home ---------- */
    check('quitting the round goes home', await cdp.clickText('← Quit'))
    await cdp.waitFor(`document.body.innerText.includes('Cheat sheet')`, { label: 'the home screen' })

    check('no uncaught exception during the whole run', cdp.exceptions.length === 0, cdp.exceptions[0] ?? '')
    if (cdp.consoleErrors.length) {
      console.log(`\n  console errors seen (${cdp.consoleErrors.length}):`)
      cdp.consoleErrors.slice(0, 5).forEach((line) => console.log(`    · ${line.slice(0, 200)}`))
    }
  } finally {
    try {
      socket.close()
    } catch {
      /* ignore */
    }
    chrome.kill()
    await sleep(300)
    try {
      rmSync(PROFILE, { recursive: true, force: true })
    } catch {
      /* profile cleanup is best effort */
    }
  }

  console.log(`\n${passed} Chrome checks passed`)
  if (failures.length) {
    console.error(`${failures.length} FAILED:`)
    failures.forEach((f) => console.error(`  ✗ ${f}`))
    process.exit(1)
  }
  console.log('The app runs in Chrome ✓')
}

main().catch((error) => {
  console.error('Chrome test crashed:', error)
  process.exit(1)
})
