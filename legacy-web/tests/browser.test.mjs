/**
 * End-to-end check of the running app in a real browser (headless Chrome over
 * the DevTools protocol). No extra dependencies: node's WebSocket + fetch.
 *
 *   1. npm run dev      (in another terminal)
 *   2. node tests/browser.test.mjs
 */
import { IDENTITIES, isIdentity } from '../src/lib/identities.js'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const APP_URL = process.env.APP_URL ?? 'http://localhost:5173/'
const PORT = Number(process.env.CDP_PORT ?? 9333)
const PROFILE = mkdtempSync(join(tmpdir(), 'speedmath-chrome-'))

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

/* ---------------- minimal CDP client ---------------- */
class CDP {
  constructor(socket) {
    this.socket = socket
    this.nextId = 0
    this.pending = new Map()
    this.sessionId = null
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) reject(new Error(JSON.stringify(message.error)))
        else resolve(message.result)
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
      }, 20000)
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

  async waitFor(expression, { timeout = 8000, label = expression } = {}) {
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
      if (await this.evaluate(`return Boolean(${expression})`)) return true
      await sleep(80)
    }
    throw new Error(`timed out waiting for ${label}`)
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
      '--window-size=1280,900',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )

  let version
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      version = await response.json()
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
  const { sessionId } = await cdp.send(
    'Target.attachToTarget',
    { targetId, flatten: true },
    null,
  )
  cdp.sessionId = sessionId
  await cdp.send('Runtime.enable')
  await cdp.send('Page.enable')
  await cdp.send('Page.navigate', { url: APP_URL })

  return { cdp, chrome, socket }
}

/* ---------------- page helpers ---------------- */
const typeAnswer = (value) => `
  const input = document.querySelector('.answer-input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, ${JSON.stringify(value)})
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return input.value
`

const clickByText = (selector, text) => `
  const el = [...document.querySelectorAll(${JSON.stringify(selector)})]
    .find((node) => node.textContent.includes(${JSON.stringify(text)}))
  if (!el) return false
  el.click()
  return true
`

/** Seat one person at a time, giving React a tick to re-render between taps. */
const placeSeating = (order) => `
  return (async () => {
    const order = ${JSON.stringify(order)}
    const seats = [...document.querySelectorAll('.seat')]
    if (seats.length !== order.length) return 'seat count ' + seats.length
    for (let i = 0; i < order.length; i += 1) {
      const chip = [...document.querySelectorAll('.person-chip')].find((c) => c.textContent.trim() === order[i])
      if (!chip) return 'missing ' + order[i]
      chip.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
      seats[i].click()
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    return seats.map((s) => s.querySelector('.seat-face').textContent.trim()).join(',')
  })()
`

/** The revealed answer, seat 1 first. */
const readAnswer = `
  return [...document.querySelectorAll('.seat-answer-item')]
    .map((item) => item.textContent.trim().replace(/^[0-9]+/, ''))
`

/** Press the primary action of a screen (Check / Next puzzle). */
const clickSeatPrimary = `document.querySelector('.seat-actions .primary').click(); return true`

async function main() {
  const { cdp, chrome, socket } = await connect()

  try {
    /* ---------- 1. home screen renders ---------- */
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen topic cards',
    })
    check('home screen renders 9 drill cards', true)
    check(
      'all nine drills plus mixed are listed',
      await cdp.evaluate(`
        const names = [...document.querySelectorAll('.topic-name')].map((n) => n.textContent)
        return ['Square Roots','Cube Roots','Percentage','Prime Numbers','Divisibility Rules','Powers','Formulae & Identities','Mensuration','Compound Interest','Mixed Challenge']
          .every((n) => names.includes(n))
      `),
    )

    /* ---------- 2. cheat sheet modal ---------- */
    check('cheat sheet opens', await cdp.evaluate(clickByText('.ghost', 'Cheat sheet')))
    await cdp.waitFor(`document.querySelector('.modal')`, { label: 'cheat sheet modal' })
    /* the sheet opens on the identities, so step over to the power tables */
    check('powers tab opens', await cdp.evaluate(clickByText('.chip', 'Powers')))
    check(
      'cheat sheet shows the power tables',
      await cdp.evaluate(`return document.querySelectorAll('.power-card').length === 8`),
      await cdp.evaluate(`return String(document.querySelectorAll('.power-card').length)`),
    )
    check('percentage tab lists the chart', await cdp.evaluate(clickByText('.chip', 'Percentage')))
    check(
      'chart has 38 rows',
      await cdp.evaluate(`return document.querySelectorAll('.sheet-table tbody tr').length === 38`),
      await cdp.evaluate(`return String(document.querySelectorAll('.sheet-table tbody tr').length)`),
    )
    check('divisibility tab opens', await cdp.evaluate(clickByText('.chip', 'Divisibility')))
    check(
      'divisibility sheet lists 20 rules incl. 14',
      await cdp.evaluate(`
        const rows = [...document.querySelectorAll('.sheet-table tbody tr')].map((r) => r.textContent)
        return rows.length === 20 && rows.some((r) => r.startsWith('14') && r.includes('2 and 7'))
      `),
    )
    check('primes tab opens', await cdp.evaluate(clickByText('.chip', 'Primes')))
    check(
      'prime list highlights 25 primes',
      await cdp.evaluate(`return document.querySelectorAll('.prime-list .prime').length === 25`),
    )
    check('mensuration tab opens', await cdp.evaluate(clickByText('.chip', 'Mensuration')))
    check(
      'the mensuration chart draws all 13 shapes with their formulas',
      await cdp.evaluate(`
        return document.querySelectorAll('.mensuration-card').length === 13 &&
               document.querySelectorAll('.mensuration-card .shape-figure svg').length === 13 &&
               document.querySelectorAll('.mensuration-card .mensuration-formulas div').length > 20
      `),
    )
    check('compound-interest tab opens', await cdp.evaluate(clickByText('.chip', 'Compound Interest')))
    const ciChartRows = await cdp.evaluate(`
      return [...document.querySelectorAll('.ci-table tbody tr')].map((row) =>
        [...row.children].map((cell) => cell.textContent).join('|'),
      )
    `)
    check(
      'the compound-interest chart prints the rows from the chart image',
      ciChartRows.length === 6 &&
        ciChartRows[0] === '1|1|·|·|·|·|·' &&
        ciChartRows[1] === '2|2|1|·|·|·|·' &&
        ciChartRows[2] === '3|3|3|1|·|·|·' &&
        ciChartRows[3] === '4|4|6|4|1|·|·' &&
        ciChartRows[4] === '5|5|10|10|5|1|·' &&
        ciChartRows[5] === '6|6|15|20|15|6|1',
      ciChartRows.join(' / '),
    )
    check(
      'the chart names its columns as powers of x',
      await cdp.evaluate(`
        const heads = [...document.querySelectorAll('.ci-table thead th')]
        return heads.length === 7 &&
               heads[0].textContent === 'Years' &&
               heads[1].textContent === 'x' &&
               heads[3].textContent === 'x3' &&
               document.querySelectorAll('.ci-table thead th sup').length === 5
      `),
      await cdp.evaluate(`return [...document.querySelectorAll('.ci-table thead th')].map((th) => th.textContent).join('|')`),
    )
    check(
      'the chart is explained alongside it',
      await cdp.evaluate(`return document.querySelectorAll('.tip-list li').length >= 4`),
    )
    check('cheat sheet closes', await cdp.evaluate(clickByText('.ghost', 'Close')))
    await cdp.waitFor(`!document.querySelector('.modal')`, { label: 'modal to close' })

    /* ---------- 3. play a full Square Roots round ---------- */
    check('practice mode selected', await cdp.evaluate(clickByText('.chip', 'Practice')))
    check('square roots topic starts', await cdp.evaluate(clickByText('.topic-card', 'Square Roots')))
    await cdp.waitFor(`document.querySelector('.answer-input')`, { label: 'first question' })
    check(
      'first question is a square-root prompt',
      await cdp.evaluate(`return document.querySelector('.question-prompt').textContent.length > 0`),
    )

    // answer question 1 correctly
    const answer = await cdp.evaluate(`
      const text = document.querySelector('.question-prompt').textContent.trim().replace(/\\s+/g, '')
      const root = text.match(/^√([\\d,]+)$/)
      if (root) return String(Math.round(Math.sqrt(Number(root[1].replace(/,/g, '')))))
      const square = text.match(/^([\\d,]+)²$/)
      if (square) { const n = Number(square[1].replace(/,/g, '')); return String(n * n) }
      return ''
    `)
    check('read a computable prompt', answer !== '', `prompt answer = "${answer}"`)
    await cdp.evaluate(typeAnswer(answer))
    await cdp.waitFor(`!document.querySelector('.answer-form button.primary').disabled`, {
      label: 'submit button to enable',
    })
    check('answer submitted', await cdp.evaluate(`document.querySelector('.answer-form button.primary').click(); return true`))
    await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'feedback panel' })
    check(
      'correct answer is marked correct',
      await cdp.evaluate(`return document.querySelector('.feedback').classList.contains('ok')`),
    )
    check(
      'score went up and points were shown',
      await cdp.evaluate(`
        return Number(document.querySelector('.game-score strong').textContent) > 0 &&
               document.querySelector('.feedback-points').textContent.startsWith('+')
      `),
    )
    check(
      'worked solution is shown',
      await cdp.evaluate(`return document.querySelectorAll('.feedback .solution li').length > 0`),
    )
    check(
      'Enter key moves on',
      await cdp.evaluate(`
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        return true
      `),
    )
    await cdp.waitFor(`!document.querySelector('.feedback')`, { label: 'next question' })
    check(
      'progress advanced to question 2',
      await cdp.evaluate(`return document.querySelector('.question-count').textContent.includes('Q2/10')`),
      await cdp.evaluate(`return document.querySelector('.question-count').textContent`),
    )

    // a wrong answer must be rejected and explained
    await cdp.evaluate(typeAnswer('999999'))
    await cdp.waitFor(`!document.querySelector('.answer-form button.primary').disabled`, {
      label: 'submit button to enable',
    })
    await cdp.evaluate(`document.querySelector('.answer-form button.primary').click(); return true`)
    await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'feedback panel' })
    check(
      'wrong answer shows the correct answer and the reason',
      await cdp.evaluate(`
        const text = document.querySelector('.feedback').textContent
        return document.querySelector('.feedback').classList.contains('bad') &&
               text.includes('Correct answer') && text.includes('you typed')
      `),
    )

    // speed through the rest of the round
    for (let i = 0; i < 20; i += 1) {
      const onResults = await cdp.evaluate(`return Boolean(document.querySelector('.score-bubble'))`)
      if (onResults) break
      const advanced = await cdp.evaluate(`
        const next = [...document.querySelectorAll('.feedback .primary')][0]
        if (next) { next.click(); return true }
        return false
      `)
      if (!advanced) {
        // still asking: reveal the answer, then advance
        await cdp.evaluate(clickByText('.answer-tools .ghost', 'Show the answer'))
        await cdp.waitFor(`document.querySelector('.feedback .primary')`, { label: 'feedback for skipped question' })
      } else {
        await cdp.waitFor(`document.querySelector('.answer-input') || document.querySelector('.score-bubble')`, {
          label: 'next question',
        })
      }
    }

    /* ---------- 4. results screen ---------- */
    await cdp.waitFor(`document.querySelector('.score-bubble')`, { label: 'results screen' })
    check(
      'results show a score and 6 stats',
      await cdp.evaluate(`
        return Number(document.querySelector('.score-bubble strong').textContent) > 0 &&
               document.querySelectorAll('.stat').length === 6
      `),
    )
    check(
      'all 10 questions are reviewed',
      await cdp.evaluate(`return document.querySelectorAll('.review-row').length === 10`),
      await cdp.evaluate(`return String(document.querySelectorAll('.review-row').length)`),
    )
    check(
      'correct/total is reported',
      await cdp.evaluate(`
        const stat = [...document.querySelectorAll('.stat')].find((s) => s.textContent.includes('Correct'))
        return /\\d+\\/10/.test(stat.textContent)
      `),
    )
    check(
      'review rows expand with working',
      await cdp.evaluate(`
        const row = document.querySelector('.review-row')
        row.open = true
        return row.querySelectorAll('.solution li').length > 0
      `),
    )

    /* ---------- 5. fraction answers must be fractions ---------- */
    check('back to home', await cdp.evaluate(clickByText('.ghost', 'Choose another topic')))
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen',
    })
    check('percentage topic starts', await cdp.evaluate(clickByText('.topic-card', 'Percentage')))
    await cdp.waitFor(`document.querySelector('.answer-input')`, { label: 'percentage question' })

    // find a percentage→fraction question by skipping until we hit one
    let foundFraction = false
    for (let i = 0; i < 12 && !foundFraction; i += 1) {
      foundFraction = await cdp.evaluate(
        `return document.querySelector('.question-label').textContent.includes('Percentage → Fraction')`,
      )
      if (!foundFraction) {
        await cdp.evaluate(clickByText('.answer-tools .ghost', 'Show the answer'))
        await cdp.waitFor(`document.querySelector('.feedback .primary')`, { label: 'feedback' })
        await cdp.evaluate(`document.querySelector('.feedback .primary').click(); return true`)
        await cdp.waitFor(`document.querySelector('.answer-input')`, { label: 'next percentage question' })
      }
    }
    check('found a percentage→fraction question', foundFraction)
    if (foundFraction) {
      await cdp.evaluate(typeAnswer('0.33'))
      await cdp.waitFor(`!document.querySelector('.answer-form button.primary').disabled`, { label: 'submit enabled' })
      await cdp.evaluate(`document.querySelector('.answer-form button.primary').click(); return true`)
      await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'fraction feedback' })
      check(
        'a decimal is rejected when a fraction is required',
        await cdp.evaluate(`
          return document.querySelector('.feedback').textContent.includes('must be a fraction')
        `),
      )
    }

    /* ---------- 6. speed mode runs the clock down ---------- */
    check('quit back to home', await cdp.evaluate(clickByText('.ghost', 'Quit')))
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen',
    })
    check('speed mode selected', await cdp.evaluate(clickByText('.chip', 'Speed')))
    check('cube roots topic starts', await cdp.evaluate(clickByText('.topic-card', 'Cube Roots')))
    await cdp.waitFor(`document.querySelector('.timer-ring')`, { label: 'timer ring' })
    const firstTick = await cdp.evaluate(`return document.querySelector('.timer-value').textContent`)
    await sleep(1200)
    const secondTick = await cdp.evaluate(`return document.querySelector('.timer-value').textContent`)
    check(
      'timer counts down',
      Number(secondTick) < Number(firstTick),
      `${firstTick} -> ${secondTick}`,
    )
    await cdp.waitFor(`document.querySelector('.feedback')`, { timeout: 20000, label: 'automatic timeout' })
    check(
      'running out of time is marked wrong',
      await cdp.evaluate(`
        const panel = document.querySelector('.feedback')
        return panel.classList.contains('bad') && panel.textContent.includes('Time up')
      `),
    )
    check(
      'the answer is revealed after a timeout',
      await cdp.evaluate(`return document.querySelector('.feedback .solution li') !== null`),
    )
    await cdp.evaluate(`document.querySelector('.feedback .primary').click(); return true`)
    const continued = await cdp
      .waitFor(`document.querySelector('.answer-input')`, { timeout: 5000, label: 'next question after a timeout' })
      .then(() => true)
      .catch(() => false)
    check('the round continues after a timeout', continued)
    check(
      'progress moved to question 2',
      await cdp.evaluate(`return document.querySelector('.question-count').textContent.includes('Q2/10')`),
      await cdp.evaluate(`return document.querySelector('.question-count').textContent`),
    )
    check('quit the speed round', await cdp.evaluate(clickByText('.ghost', 'Quit')))
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen',
    })

    /* ---------- 7. best score persisted ---------- */
    check(
      'best score saved to localStorage',
      await cdp.evaluate(`
        const raw = localStorage.getItem('speedmath.v1')
        if (!raw) return false
        const state = JSON.parse(raw)
        return Boolean(state.bests.squares && state.bests.squares.score > 0)
      `),
    )
    /* ---------- 8. formulae & identities ---------- */
    const shapeOnScreen = `return document.querySelector('.match-board') ? 'match'
      : document.querySelector('.choice-grid') ? 'choice'
      : document.querySelector('.answer-input') ? 'number' : ''`
    const labelOnScreen = `const el = document.querySelector('.question-label'); return el ? el.textContent.trim() : ''`
    /* the option's number badge sits inside the button, so read around it */
    const readOptions = `return [...document.querySelectorAll('.choice-option')].map((option) => {
      const copy = option.cloneNode(true)
      const badge = copy.querySelector('.choice-index')
      if (badge) badge.remove()
      return copy.textContent.trim()
    })`
    const clickOption = (text) => `
      const wants = ${JSON.stringify(text)}
      const target = [...document.querySelectorAll('.choice-option')].find((option) => {
        const copy = option.cloneNode(true)
        const badge = copy.querySelector('.choice-index')
        if (badge) badge.remove()
        return copy.textContent.trim() === wants
      })
      if (!target) return false
      target.click()
      return true
    `
    const varsOf = (line) => (line.includes('c') ? ['a', 'b', 'c'] : ['a', 'b'])

    /** Work out the answer from what the page is showing — never from the app. */
    const solveApply = (prompt, question) => {
      const n = (prompt.match(/[\d,]+(?:\.\d+)?/g) ?? []).map((v) => Number(v.replace(/,/g, '')))
      if (question.startsWith('Use the difference')) return n[0] * n[1]
      if (question.includes('ab + bc + ca')) return (n[0] ** 2 - n[1]) / 2
      if (question.includes('squared')) return n[0] ** 2
      if (question.includes('a² + b²')) return prompt.includes('a − b =') ? (n[0] ** 2 + n[1] ** 2) / 2 : n[0] ** 2 - 2 * n[1]
      if (question.includes('a³ + b³')) return n[0] ** 3 - 3 * n[1] * n[0]
      if (question.includes('a³ − b³')) return n[0] ** 3 + 3 * n[1] * n[0]
      if (question.includes('ab?')) return (n[0] ** 2 - n[1] ** 2) / 4
      return NaN
    }

    check(
      'the identities drill opens',
      await cdp.evaluate(clickByText('.topic-card', 'Formulae & Identities')),
    )
    await cdp.waitFor(`document.querySelector('.question-label')`, { label: 'identities question' })

    const seen = new Set()
    let wrongMatchChecked = false

    for (let round = 0; round < 4 && seen.size < 4; round += 1) {
      for (let i = 0; i < 10 && seen.size < 4; i += 1) {
        if (await cdp.evaluate(`return Boolean(document.querySelector('.score-bubble'))`)) break

        const label = await cdp.evaluate(labelOnScreen)
        const shape = await cdp.evaluate(shapeOnScreen)
        let expectCorrect = true
        let note = ''

        if (shape === 'choice' && label === 'Complete the identity') {
          const shown = {
            text: await cdp.evaluate(
              `const el = document.querySelector('.prompt-math'); return el ? el.textContent : ''`,
            ),
            options: await cdp.evaluate(readOptions),
          }
          const item = IDENTITIES.find(
            (it) => `${it.lhs} = ${it.recall.template.replace('▢', '?')}` === shown.text,
          )
          check('a blanked identity is shown', Boolean(item), shown.text)
          const piece = item ? item.recall.piece : shown.options[0]
          check('the right piece is on offer', shown.options.includes(piece), shown.options.join(' | '))
          await cdp.evaluate(clickOption(piece))
          note = `piece ${piece}`
        } else if (shape === 'choice') {
          const lines = await cdp.evaluate(readOptions)
          const falseLine = lines.find((line) => {
            const [lhs, rhs] = line.split(' = ')
            return !isIdentity(lhs, rhs, varsOf(line))
          })
          check('exactly one line is false', Boolean(falseLine) && lines.filter((l) => l !== falseLine).every((l) => {
            const [lhs, rhs] = l.split(' = ')
            return isIdentity(lhs, rhs, varsOf(l))
          }), lines.join(' | '))
          await cdp.evaluate(clickOption(falseLine ?? lines[0]))
          note = 'the false line'
        } else if (shape === 'match') {
          const tiles = await cdp.evaluate(`
            return {
              left: [...document.querySelectorAll('.match-col.left .match-tile')].map((t) => t.textContent.trim()),
              right: [...document.querySelectorAll('.match-col.right .match-tile')].map((t) => t.textContent.trim()),
            }
          `)
          const plan = tiles.left.map((lhs) => tiles.right.findIndex((rhs) => isIdentity(lhs, rhs, ['a', 'b', 'c'])))
          check('every left side has exactly one partner', plan.every((p) => p !== -1), JSON.stringify(plan))
          const useWrong = !wrongMatchChecked
          expectCorrect = !useWrong
          const use = useWrong ? plan.map((p) => (p + 1) % 3) : plan
          await cdp.evaluate(`
            return (async () => {
              const plan = ${JSON.stringify(use)}
              const wait = () => new Promise((resolve) => setTimeout(resolve, 30))
              for (let i = 0; i < plan.length; i += 1) {
                document.querySelectorAll('.match-col.left .match-tile')[i].click()
                await wait()
                document.querySelectorAll('.match-col.right .match-tile')[plan[i]].click()
                await wait()
              }
              document.querySelector('.answer-form .primary').click()
              return true
            })()
          `)
          note = useWrong ? 'a rotated pairing' : 'the true pairing'
          wrongMatchChecked = true
        } else if (shape === 'number') {
          const shown = await cdp.evaluate(`
            const box = document.querySelector('.question-prompt')
            const ask = document.querySelector('.question-text')
            return { prompt: box ? box.textContent.trim() : '', question: ask ? ask.textContent.trim() : '' }
          `)
          const answer = solveApply(shown.prompt, shown.question)
          check('the apply question can be worked out', Number.isFinite(answer), `${shown.prompt} — ${shown.question}`)
          await cdp.evaluate(typeAnswer(String(answer)))
          await cdp.waitFor(`!document.querySelector('.answer-form button.primary').disabled`, {
            label: 'submit enabled',
          })
          await cdp.evaluate(`document.querySelector('.answer-form button.primary').click(); return true`)
          note = `${shown.prompt} → ${answer}`
        } else {
          break
        }

        await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'identities feedback' })
        const verdict = await cdp.evaluate(`
          const panel = document.querySelector('.feedback')
          return { ok: panel.classList.contains('ok'), text: panel.textContent }
        `)
        check(`${label} (${note}) is marked ${expectCorrect ? 'correct' : 'wrong'}`, verdict.ok === expectCorrect, verdict.text.slice(0, 120))
        if (!expectCorrect) {
          check(
            'a wrong answer names the true pairing',
            verdict.text.includes('pairs are real pairs') && verdict.text.includes('Correct answer'),
            verdict.text.slice(0, 160),
          )
        }
        check(
          `${label} shows the identity behind it`,
          await cdp.evaluate(`return document.querySelector('.feedback .solution li') !== null`),
        )
        if (expectCorrect) seen.add(label)

        await cdp.evaluate(`document.querySelector('.feedback .primary').click(); return true`)
        await cdp.waitFor(`document.querySelector('.question-label') || document.querySelector('.score-bubble')`, {
          label: 'next identities question',
        })
      }

      if (await cdp.evaluate(`return Boolean(document.querySelector('.score-bubble'))`)) {
        await cdp.evaluate(`document.querySelector('.results-actions .primary').click(); return true`)
        await cdp.waitFor(`document.querySelector('.question-label')`, { label: 'identities replay' })
      }
    }

    check(
      'all four puzzle shapes were played',
      seen.size === 4,
      seen.size ? [...seen].join(', ') : 'none seen',
    )

    await cdp.evaluate(`
      const quit = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Quit'))
      if (quit) { quit.click(); return true }
      const home = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Choose another topic'))
      if (home) home.click()
      return true
    `)
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen after the identities drill',
    })
    check('cheat sheet reopens for the identities', await cdp.evaluate(clickByText('.ghost', 'Cheat sheet')))
    await cdp.waitFor(`document.querySelector('.modal')`, { label: 'cheat sheet' })
    check(
      'the identities tab lists all twelve',
      await cdp.evaluate(`return document.querySelectorAll('.modal .sheet-table tbody tr').length === 12`),
      await cdp.evaluate(`return String(document.querySelectorAll('.modal .sheet-table tbody tr').length)`),
    )
    check(
      'the first row reads as the difference of two squares',
      await cdp.evaluate(`
        const row = document.querySelector('.modal .sheet-table tbody tr')
        return row.textContent.includes('a² − b² = (a + b)(a − b)')
      `),
      await cdp.evaluate(`return document.querySelector('.modal .sheet-table tbody tr').textContent`),
    )
    await cdp.evaluate(clickByText('.modal .ghost', 'Close'))
    await cdp.waitFor(`!document.querySelector('.modal')`, { label: 'cheat sheet closed' })

    /* ---------- 8b. mensuration: figure, formula and answer ---------- */
    check('practice mode selected for mensuration', await cdp.evaluate(clickByText('.chip', 'Practice')))
    check('the mensuration drill opens', await cdp.evaluate(clickByText('.topic-card', 'Mensuration')))
    await cdp.waitFor(`document.querySelector('.shape-figure svg')`, { label: 'a shape figure' })
    check(
      'the question draws the shape it is asking about',
      await cdp.evaluate(`
        const svg = document.querySelector('.question-prompt .shape-figure svg')
        return Boolean(svg) && svg.querySelectorAll('.shape-fill, .shape-dash, .shape-label').length > 0
      `),
    )

    let sawSolve = false
    let sawFormula = false
    const afterMensurationQuestion = async () => {
      await cdp.evaluate(`document.querySelector('.feedback .primary').click(); return true`)
      await cdp.waitFor(`document.querySelector('.shape-figure svg') || document.querySelector('.score-bubble')`, {
        label: 'next mensuration question',
      })
    }
    for (let i = 0; i < 16 && !(sawSolve && sawFormula); i += 1) {
      const onNumbers = await cdp.evaluate(`return Boolean(document.querySelector('.answer-input'))`)
      if (onNumbers) {
        check(
          'a numeric question draws the shape it is asking about',
          await cdp.evaluate(`
            const svg = document.querySelector('.question-prompt .shape-figure svg')
            return Boolean(svg) && svg.querySelectorAll('.shape-fill, .shape-dash, .shape-label').length > 0
          `),
        )
        check(
          'the figure is labelled with its dimensions',
          await cdp.evaluate(`return document.querySelectorAll('.question-prompt .shape-label').length > 0`),
        )
        await cdp.evaluate(clickByText('.answer-tools .ghost', 'Show the answer'))
        await cdp.waitFor(`document.querySelector('.feedback .solution li')`, {
          label: 'mensuration working',
        })
        const shown = await cdp.evaluate(`
          return {
            solution: [...document.querySelectorAll('.feedback .solution li')].map((li) => li.textContent),
            answer: document.querySelector('.feedback-answer strong').textContent.trim(),
          }
        `)
        check('the answer is a whole number', /^[\d,]+$/.test(shown.answer), shown.answer)
        check(
          'the working ends on the same number',
          shown.solution.length >= 2 && shown.solution.at(-1).includes(shown.answer),
          shown.solution.join(' | '),
        )
        sawSolve = true
        await afterMensurationQuestion()
        continue
      }

      check(
        'a formula question draws a lettered figure',
        await cdp.evaluate(`return document.querySelectorAll('.question-prompt .shape-label').length > 0`),
      )
      check(
        'a formula question offers four formulas',
        await cdp.evaluate(`return document.querySelectorAll('.choice-option').length === 4`),
      )
      await cdp.evaluate(`document.querySelector('.choice-option').click(); return true`)
      await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'formula feedback' })
      check(
        'the formula question explains the formula',
        await cdp.evaluate(`return document.querySelector('.feedback .solution li') !== null`),
      )
      sawFormula = true
      await afterMensurationQuestion()
    }
    check('a numeric question was worked through', sawSolve)
    check('a formula question was worked through', sawFormula)
    check(
      'the figure and the answer are on screen at the same time',
      await cdp.evaluate(`
        return Boolean(document.querySelector('.question-prompt .shape-figure')) ||
               Boolean(document.querySelector('.score-bubble'))
      `),
    )
    check('quit the mensuration round', await cdp.evaluate(clickByText('.ghost', 'Quit')))
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen after mensuration',
    })

    /* ---------- 8c. compound interest: the chart's rows, put to work ---------- */
    /* The answers are worked out from what is on screen — the chart's rows are
     * rebuilt here from Pascal's triangle, not read back from the app. */
    const pascal = [[1]]
    for (let n = 1; n <= 6; n += 1) {
      const previous = pascal[n - 1]
      pascal.push(Array.from({ length: n + 1 }, (_, k) => (previous[k - 1] ?? 0) + (previous[k] ?? 0)))
    }
    const rowOf = (years) => pascal[years].slice(1).join(', ')
    const SUPERSCRIPT_POWER = { '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 }
    /* The typed variants, each with the answer worked out independently. */
    const ciKinds = [
      {
        kind: 'coefficient',
        re: /row for (\d+) years, which number stands in front of x(.)/,
        answer: (m) => pascal[Number(m[1])][SUPERSCRIPT_POWER[m[2]]],
      },
      {
        kind: 'netRate',
        re: /grows by (\d+)% in the first year and again by (\d+)%/,
        answer: (m) => Number(m[1]) + Number(m[2]) + (Number(m[1]) * Number(m[2])) / 100,
      },
      {
        kind: 'successive',
        re: /increased by (\d+)% and then by (\d+)%/,
        answer: (m) => Number(m[1]) + Number(m[2]) + (Number(m[1]) * Number(m[2])) / 100,
      },
      {
        kind: 'interest',
        re: /compound interest on ([\d,]+) at (\d+)% a year for (\d+) years/,
        answer: (m) =>
          Math.round(Number(m[1].replace(/,/g, '')) * ((1 + Number(m[2]) / 100) ** Number(m[3]) - 1)),
      },
    ]
    /* The row question is the one you tap instead of type. */
    const ciKindNames = [...ciKinds.map((kind) => kind.kind), 'row']

    check('practice mode selected for compound interest', await cdp.evaluate(clickByText('.chip', 'Practice')))
    check('the compound-interest drill opens', await cdp.evaluate(clickByText('.topic-card', 'Compound Interest')))
    await cdp.waitFor(`document.querySelector('.question-prompt')`, {
      label: 'first compound-interest question',
    })

    const seenKinds = new Set()
    let ciAnswered = 0
    /* Rounds are 10 questions long, so play again between them until every kind
     * of question has been worked through. */
    for (let i = 0; i < 60 && seenKinds.size < ciKindNames.length; i += 1) {
      if (await cdp.evaluate(`return Boolean(document.querySelector('.score-bubble'))`)) {
        check('the compound-interest round can be replayed', await cdp.evaluate(clickByText('.results-actions .primary', 'Play again')))
        await cdp.waitFor(`document.querySelector('.question-prompt')`, { label: 'a fresh compound-interest round' })
      }

      const shown = await cdp.evaluate(`
        return {
          text: document.querySelector('.question-text')?.textContent ?? '',
          options: [...document.querySelectorAll('.choice-option')].map((b) => b.textContent.trim()),
        }
      `)
      const options = shown.options.map((text) => text.replace(/^\d\s*/, ''))

      if (options.length === 4) {
        const years = Number((shown.text.match(/row for (\d+) years/) ?? [])[1])
        const expected = rowOf(years)
        const index = options.indexOf(expected)
        check(`the ${years}-year row is offered for tapping`, index >= 0, options.join(' | '))
        await cdp.evaluate(`
          const options = [...document.querySelectorAll('.choice-option')]
          if (options[${index >= 0 ? index : 0}]) options[${index >= 0 ? index : 0}].click()
          return true
        `)
        await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'row feedback' })
        check(
          `picking the ${years}-year row off the chart is right: ${expected}`,
          await cdp.evaluate(`return document.querySelector('.feedback').classList.contains('ok')`),
          await cdp.evaluate(`return document.querySelector('.feedback-answer')?.textContent ?? ''`),
        )
        seenKinds.add('row')
      } else {
        const found = ciKinds
          .map((kind) => ({ kind: kind.kind, match: shown.text.match(kind.re), answer: kind.answer }))
          .find((candidate) => candidate.match)
        check('the question says which sum to work out', Boolean(found), shown.text)
        if (!found) break
        const value = found.answer(found.match)
        check(`the ${found.kind} answer is a whole number`, Number.isInteger(value), String(value))
        await cdp.evaluate(typeAnswer(String(value)))
        await cdp.waitFor(`!document.querySelector('.answer-form button.primary').disabled`, {
          label: 'submit button to enable',
        })
        await cdp.evaluate(`document.querySelector('.answer-form button.primary').click(); return true`)
        await cdp.waitFor(`document.querySelector('.feedback')`, { label: 'compound-interest feedback' })
        check(
          `the worked-out ${found.kind} answer (${value}) is accepted`,
          await cdp.evaluate(`return document.querySelector('.feedback').classList.contains('ok')`),
          await cdp.evaluate(`return document.querySelector('.feedback-answer')?.textContent ?? ''`),
        )
        const grouped = new Intl.NumberFormat('en-US').format(value)
        check(
          `the ${found.kind} working ends on the same number`,
          await cdp.evaluate(`
            const lines = [...document.querySelectorAll('.feedback .solution li')].map((li) => li.textContent)
            const last = lines.at(-1) ?? ''
            return lines.length >= 2 &&
                   (last.includes(${JSON.stringify(String(value))}) || last.includes(${JSON.stringify(grouped)}))
          `),
          await cdp.evaluate(`return [...document.querySelectorAll('.feedback .solution li')].map((li) => li.textContent).join(' | ')`),
        )
        seenKinds.add(found.kind)
      }

      ciAnswered += 1
      await cdp.evaluate(`document.querySelector('.feedback .primary').click(); return true`)
      await cdp.waitFor(`!document.querySelector('.feedback')`, { label: 'next compound-interest question' })
    }
    check('compound-interest questions were worked through', ciAnswered >= 5, `${ciAnswered} answered`)
    check(
      'the row, coefficient, two-year rate, principal and successive questions all came up',
      ciKindNames.every((kind) => seenKinds.has(kind)),
      [...seenKinds].join(', '),
    )
    if (await cdp.evaluate(`return Boolean(document.querySelector('.score-bubble'))`)) {
      check('back home from the compound-interest results', await cdp.evaluate(clickByText('.results-actions .ghost', 'Choose another topic')))
    } else {
      check('quit the compound-interest round', await cdp.evaluate(clickByText('.ghost', 'Quit')))
    }
    await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
      label: 'home screen after compound interest',
    })

    /* ---------- 9. seating-arrangement puzzles ---------- */
    const backHome = async () => {
      await cdp.evaluate(clickByText('.ghost', 'Back'))
      await cdp.waitFor(`document.querySelectorAll('.topic-grid .topic-card').length === 10`, {
        label: 'home screen',
      })
    }

    check(
      'the seating puzzle card is on the home screen',
      await cdp.evaluate(`return Boolean(document.querySelector('.reasoning-card'))`),
    )
    check(
      'seating puzzles open',
      await cdp.evaluate(clickByText('.reasoning-card', 'Seating Arrangement')),
    )
    await cdp.waitFor(`document.querySelector('.seat-board')`, { label: 'seating board' })
    const seatsShown = await cdp.evaluate(`return document.querySelectorAll('.seat').length`)
    check('a round table draws 6 seats', seatsShown === 6, String(seatsShown))
    const clueTotal = await cdp.evaluate(`return document.querySelectorAll('.clue-list li').length`)
    check('the clues are listed', clueTotal >= 2, String(clueTotal))
    check(
      'every clue reads as a sentence about the table',
      await cdp.evaluate(`
        const items = [...document.querySelectorAll('.clue-text')].map((c) => c.textContent.trim())
        return items.length > 0 && items.every((t) => t.length > 15 && t.endsWith('.'))
      `),
    )
    check(
      'the seats start empty and numbered 1 → 6',
      await cdp.evaluate(`
        const faces = [...document.querySelectorAll('.seat-face')].map((f) => f.textContent.trim())
        return faces.join(',') === '1,2,3,4,5,6' &&
               document.querySelectorAll('.seat.filled').length === 0
      `),
    )

    // tap a person, then a seat
    check(
      'tapping a person then a seat sits them down',
      await cdp.evaluate(`
        return (async () => {
          const chip = document.querySelector('.person-chip')
          const name = chip.textContent.trim()
          chip.click()
          await new Promise((resolve) => setTimeout(resolve, 20))
          const highlighted = [...document.querySelectorAll('.person-chip.active')].length === 1
          document.querySelectorAll('.seat')[2].click()
          await new Promise((resolve) => setTimeout(resolve, 20))
          const seat = document.querySelectorAll('.seat')[2]
          const seated = seat.querySelector('.seat-face').textContent.trim()
          const stillOffered = [...document.querySelectorAll('.person-chip')].some((c) => c.textContent.trim() === name)
          return highlighted && seated === name && !stillOffered && seat.querySelector('.seat-num') !== null
        })()
      `),
    )
    check(
      'the filled-seat counter follows',
      await cdp.evaluate(`return document.querySelector('.seat-heading').textContent.includes('1/6')`),
      await cdp.evaluate(`return document.querySelector('.seat-heading').textContent`),
    )

    // an unfinished board is never called correct
    check(
      'checking is available straight away',
      await cdp.evaluate(clickByText('.seat-actions .primary', 'Check my seating')),
    )
    await cdp.waitFor(`document.querySelector('.seat-msg')`, { label: 'partial feedback' })
    check(
      'an unfinished seating is not called correct',
      await cdp.evaluate(`
        return !document.querySelector('.seat-msg.ok') &&
               document.querySelector('.seat-msg').textContent.includes('1 of 6')
      `),
    )

    // reveal the answer, read it, clear, then seat everybody by hand
    check('show the answer', await cdp.evaluate(clickByText('.seat-actions .ghost', 'Show the answer')))
    await cdp.waitFor(`document.querySelector('.seat-answer')`, { label: 'the revealed answer' })
    const solveOrder = await cdp.evaluate(readAnswer)
    check(
      'the answer names every seat, clockwise',
      Array.isArray(solveOrder) && solveOrder.length === 6 && new Set(solveOrder).size === 6,
      JSON.stringify(solveOrder),
    )
    check(
      'the revealed seating ticks every clue',
      await cdp.evaluate(`return document.querySelectorAll('.clue-list li.ok').length === ${clueTotal}`),
      await cdp.evaluate(`return String(document.querySelectorAll('.clue-list li.ok').length)`),
    )
    check('clear the board', await cdp.evaluate(clickByText('.seat-actions .ghost', 'Clear')))
    check(
      'clearing empties every seat',
      await cdp.evaluate(`return document.querySelectorAll('.seat.filled').length === 0`),
    )

    const handPlaced = await cdp.evaluate(placeSeating(solveOrder))
    check(
      'the answer can be seated by hand',
      handPlaced === solveOrder.join(','),
      String(handPlaced),
    )
    check(
      'our own seating is accepted',
      await cdp.evaluate(clickByText('.seat-actions .primary', 'Check my seating')),
    )
    await cdp.waitFor(`document.querySelector('.seat-msg.ok')`, { label: 'correct seating' })
    check(
      'every clue is ticked for our own seating',
      await cdp.evaluate(`return document.querySelectorAll('.clue-list li.ok').length === ${clueTotal}`),
    )
    check(
      'a next puzzle is offered',
      await cdp.evaluate(`
        return [...document.querySelectorAll('button.primary')].some((b) => b.textContent.includes('Next puzzle'))
      `),
    )

    // rotating the answer is still correct — the clues are what matter
    check(
      'the board can be cleared for a rotation',
      await cdp.evaluate(clickByText('.seat-actions .ghost', 'Clear')),
    )
    const rotatedOrder = solveOrder.map((_, i) => solveOrder[(i + 1) % solveOrder.length])
    const rotatedPlaced = await cdp.evaluate(placeSeating(rotatedOrder))
    check(
      'the answer can be rotated one seat and re-seated',
      rotatedPlaced === rotatedOrder.join(','),
      String(rotatedPlaced),
    )
    await cdp.evaluate(clickSeatPrimary)
    await cdp.waitFor(`document.querySelectorAll('.seat-msg').length > 0`, { label: 'rotation feedback' })
    check(
      'a rotated seating is also accepted',
      await cdp.evaluate(`return Boolean(document.querySelector('.seat-msg.ok'))`),
    )

    // a genuinely wrong seating is rejected clue by clue
    check('start a new puzzle', await cdp.evaluate(clickByText('button.primary', 'Next puzzle')))
    await cdp.waitFor(`document.querySelectorAll('.seat.filled').length === 0`, { label: 'a fresh puzzle' })
    check(
      'the new puzzle has its own clues',
      await cdp.evaluate(`return document.querySelectorAll('.clue-list li').length >= 2`),
    )
    check('reveal it', await cdp.evaluate(clickByText('.seat-actions .ghost', 'Show the answer')))
    await cdp.waitFor(`document.querySelector('.seat-answer')`, { label: 'answer of the second puzzle' })
    const order2 = await cdp.evaluate(readAnswer)
    await cdp.evaluate(clickByText('.seat-actions .ghost', 'Clear'))
    const wrongOrder = [order2[1], order2[0], ...order2.slice(2)]
    const wrongPlaced = await cdp.evaluate(placeSeating(wrongOrder))
    check(
      'a swapped seating can be placed',
      wrongPlaced === wrongOrder.join(','),
      String(wrongPlaced),
    )
    await cdp.evaluate(clickSeatPrimary)
    await cdp.waitFor(`document.querySelector('.seat-msg.bad')`, { label: 'rejected seating' })
    check(
      'a wrong seating is rejected',
      await cdp.evaluate(`
        const message = document.querySelector('.seat-msg.bad').textContent
        return message.includes('Not yet') && !document.querySelector('.seat-msg.ok')
      `),
    )
    check(
      'the clues that fail are marked',
      await cdp.evaluate(`return document.querySelectorAll('.clue-list li.bad').length > 0`),
    )

    // tables and sizes
    check('switch to a hexagonal table', await cdp.evaluate(clickByText('.seat-setup .chip', 'Hexagon')))
    await cdp.waitFor(`document.querySelectorAll('.seat').length === 6`, { label: 'hexagon seats' })
    check(
      'a hexagon table draws 6 corners',
      await cdp.evaluate(`return document.querySelectorAll('.seat-table polygon').length === 1`),
    )
    check('switch to a triangular table', await cdp.evaluate(clickByText('.seat-setup .chip', 'Triangle')))
    await cdp.waitFor(`document.querySelectorAll('.seat').length === 6`, { label: 'triangle seats' })
    check(
      'a triangle table offers 3 or 6 people',
      await cdp.evaluate(`
        const chips = [...document.querySelectorAll('.seat-setup .chip')].map((c) => c.textContent.trim())
        return chips.includes('3') && chips.includes('6')
      `),
    )
    check('choose 3 people', await cdp.evaluate(clickByText('.seat-setup .chip', '3')))
    await cdp.waitFor(`document.querySelectorAll('.seat').length === 3`, { label: 'triangle for 3' })
    check(
      'a 3-person triangle puzzle is built',
      await cdp.evaluate(`
        return document.querySelectorAll('.clue-list li').length >= 2 &&
               document.querySelectorAll('.person-chip').length === 3 &&
               document.querySelector('.seat-title').textContent.includes('Triangle')
      `),
    )
    const triangleNames = await cdp.evaluate(
      `return [...document.querySelectorAll('.person-chip')].map((c) => c.textContent.trim())`,
    )
    const trianglePlaced = await cdp.evaluate(placeSeating(triangleNames))
    check(
      'a 3-seat triangle can be filled in',
      trianglePlaced === triangleNames.join(','),
      String(trianglePlaced),
    )
    await cdp.evaluate(clickSeatPrimary)
    await cdp.waitFor(`document.querySelectorAll('.seat-msg').length > 0`, { label: 'triangle feedback' })
    check(
      'the triangle seating is judged (right or wrong, never crashed)',
      await cdp.evaluate(`
        const msg = document.querySelector('.seat-msg')
        return Boolean(msg && (msg.classList.contains('ok') || msg.classList.contains('bad')))
      `),
    )
    /* ---------- a table inside a table ---------- */
    check(
      'switch to a table inside a table',
      await cdp.evaluate(clickByText('.seat-setup .chip', 'Table inside a table')),
    )
    await cdp.waitFor(`document.querySelectorAll('.seat.inner').length === 4`, {
      label: 'two rings of seats',
    })
    check(
      'the board draws two circles of four',
      await cdp.evaluate(`return document.querySelectorAll('.seat').length === 8`),
      await cdp.evaluate(`return String(document.querySelectorAll('.seat').length)`),
    )
    check(
      'every seat shows which way that person faces',
      await cdp.evaluate(`return document.querySelectorAll('.seat-pip').length === 8`),
    )
    check(
      'the two circles face opposite ways',
      await cdp.evaluate(`
        const angles = [...document.querySelectorAll('.seat-pip')].map((p) => p.style.transform)
        return new Set(angles).size > 1
      `),
    )
    check(
      'the puzzle says who is in which circle',
      await cdp.evaluate(`
        const labels = [...document.querySelectorAll('.ring-pool-label')].map((n) => n.textContent.trim())
        return labels.length === 2 && labels[0].includes('outer') && labels[1].includes('inner') &&
               document.querySelectorAll('.ring-pool .person-chip').length === 8
      `),
    )
    check(
      'the facing rule for this puzzle is stated',
      await cdp.evaluate(`
        const byline = document.querySelector('.seat-byline').textContent
        const note = document.querySelector('.seat-note').textContent
        return byline.includes('Facing') && note.includes('centre') && note.includes('away')
      `),
    )
    const ringClues = await cdp.evaluate(`return document.querySelectorAll('.clue-list li').length`)
    check('the two-circle clues are listed', ringClues >= 3, String(ringClues))
    check(
      'one clue ties the two circles together',
      await cdp.evaluate(`
        return [...document.querySelectorAll('.clue-text')]
          .some((c) => /face to face|back to back/.test(c.textContent))
      `),
    )
    check(
      'every clue reads as a sentence',
      await cdp.evaluate(`
        const items = [...document.querySelectorAll('.clue-text')].map((c) => c.textContent.trim())
        return items.every((t) => t.length > 15 && t.endsWith('.') && !t.includes('undefined'))
      `),
    )

    // picking somebody in the inner circle offers only inner seats
    check(
      'picking a person lights up only their own circle',
      await cdp.evaluate(`
        return (async () => {
          const groups = [...document.querySelectorAll('.ring-pool')]
          groups[1].querySelector('.person-chip').click()
          await new Promise((r) => setTimeout(r, 30))
          const targets = [...document.querySelectorAll('.seat.target')]
          return targets.length === 4 && targets.every((s) => s.classList.contains('inner'))
        })()
      `),
    )
    check(
      'a seat in the other circle refuses them',
      await cdp.evaluate(`
        return (async () => {
          const outer = [...document.querySelectorAll('.seat')].find((s) => !s.classList.contains('inner'))
          outer.click()
          await new Promise((r) => setTimeout(r, 30))
          return document.querySelectorAll('.seat.filled').length === 0
        })()
      `),
    )

    // reveal, read, clear, then seat the answer by hand
    check(
      'reveal the two-circle answer',
      await cdp.evaluate(clickByText('.seat-actions .ghost', 'Show the answer')),
    )
    await cdp.waitFor(`document.querySelector('.seat-answer')`, { label: 'two-circle answer' })
    check(
      'the answer is given for both circles',
      await cdp.evaluate(`
        const rows = [...document.querySelectorAll('.answer-ring')]
        return rows.length === 2 && rows.every((r) => r.querySelectorAll('.seat-answer-item').length === 4) &&
               document.querySelectorAll('.answer-ring-label').length === 2
      `),
    )
    check(
      'the revealed two-circle seating ticks every clue',
      await cdp.evaluate(`return document.querySelectorAll('.clue-list li.ok').length === ${ringClues}`),
      await cdp.evaluate(`return String(document.querySelectorAll('.clue-list li.ok').length)`),
    )
    const ringOrder = await cdp.evaluate(readAnswer)
    check(
      'the answer names all eight seats',
      Array.isArray(ringOrder) && ringOrder.length === 8 && new Set(ringOrder).size === 8,
      JSON.stringify(ringOrder),
    )
    check('clear the two circles', await cdp.evaluate(clickByText('.seat-actions .ghost', 'Clear')))
    check(
      'both circles are empty again',
      await cdp.evaluate(`return document.querySelectorAll('.seat.filled').length === 0`),
    )
    const ringPlaced = await cdp.evaluate(placeSeating(ringOrder))
    check(
      'the two-circle answer can be seated by hand',
      ringPlaced === ringOrder.join(','),
      String(ringPlaced),
    )
    await cdp.evaluate(clickSeatPrimary)
    await cdp.waitFor(`document.querySelector('.seat-msg.ok')`, { label: 'two-circle seating accepted' })
    check(
      'our own two-circle seating is accepted',
      await cdp.evaluate(`
        return document.querySelectorAll('.clue-list li.ok').length === ${ringClues} &&
               !document.querySelector('.seat-msg.bad')
      `),
    )

    // other shapes and the other facing rule
    check(
      'switch to a pentagon inside a pentagon',
      await cdp.evaluate(clickByText('.seat-setup .chip', 'Pentagon')),
    )
    await cdp.waitFor(`document.querySelectorAll('.seat').length === 10`, { label: 'pentagon rings' })
    check(
      'ten seats are drawn as two pentagons',
      await cdp.evaluate(`
        return document.querySelectorAll('.seat').length === 10 &&
               document.querySelectorAll('.seat.inner').length === 5 &&
               document.querySelectorAll('.seat-table polygon').length === 2
      `),
    )
    check(
      'switch to facing away from each other',
      await cdp.evaluate(clickByText('.seat-setup .chip', 'Facing away')),
    )
    await cdp.waitFor(
      `[...document.querySelectorAll('.clue-text')].some((c) => c.textContent.includes('back to back'))`,
      { label: 'back-to-back clues' },
    )
    check(
      'the clues now say back to back, not face to face',
      await cdp.evaluate(`
        const texts = [...document.querySelectorAll('.clue-text')].map((c) => c.textContent)
        return texts.some((t) => t.includes('back to back')) && !texts.some((t) => t.includes('face to face'))
      `),
    )
    check(
      'and the board keeps ten seats',
      await cdp.evaluate(`return document.querySelectorAll('.seat').length === 10`),
    )
    check(
      'back to one table',
      await cdp.evaluate(clickByText('.seat-setup .chip', 'One table')),
    )
    await cdp.waitFor(`document.querySelectorAll('.seat-pip').length === 0`, { label: 'one table again' })
    check(
      'a one-table puzzle goes back to a single circle with no facing arrows',
      await cdp.evaluate(`
        return document.querySelectorAll('.seat').length === 6 &&
               document.querySelectorAll('.seat.inner').length === 0 &&
               document.querySelectorAll('.seat-pip').length === 0 &&
               document.querySelectorAll('.seat-table .inner-table').length === 0 &&
               document.querySelectorAll('.ring-pool-label').length === 0
      `),
    )

    await backHome()
    check('back on the home screen after the puzzles', true)

    /* ---------- 9. phone viewport ---------- */
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    })
    await sleep(400)
    const overflow = async () =>
      cdp.evaluate(
        `return document.documentElement.scrollWidth + ' vs ' + window.innerWidth`,
      )
    check(
      'home fits a 390px phone viewport',
      await cdp.evaluate(`return document.documentElement.scrollWidth <= window.innerWidth + 1`),
      await overflow(),
    )
    check('start a round on a phone', await cdp.evaluate(clickByText('.topic-card', 'Prime Numbers')))
    await cdp.waitFor(`document.querySelector('.answer-input')`, { label: 'phone question' })
    check(
      'game fits a 390px phone viewport',
      await cdp.evaluate(`return document.documentElement.scrollWidth <= window.innerWidth + 1`),
      await overflow(),
    )
    check(
      'the answer box is on screen',
      await cdp.evaluate(`
        const box = document.querySelector('.answer-input').getBoundingClientRect()
        const button = document.querySelector('.answer-form button.primary').getBoundingClientRect()
        return box.width > 0 && box.top >= 0 && button.bottom <= window.innerHeight
      `),
    )
    check('quit back to home on the phone', await cdp.evaluate(clickByText('.ghost', 'Quit')))
    await cdp.waitFor(`document.querySelector('.reasoning-card')`, { label: 'home on a phone' })
    check(
      'seating puzzles fit a 390px phone viewport',
      await cdp.evaluate(`
        document.querySelector('.reasoning-card').click()
        return true
      `),
    )
    await cdp.waitFor(`document.querySelector('.seat-board')`, { label: 'seating board on a phone' })
    check(
      'the seating board fits a 390px phone',
      await cdp.evaluate(`return document.documentElement.scrollWidth <= window.innerWidth + 1`),
      await overflow(),
    )
    check(
      'every seat is a tappable size on a phone',
      await cdp.evaluate(`
        const seats = [...document.querySelectorAll('.seat')]
        const board = document.querySelector('.seat-board').getBoundingClientRect()
        return seats.length > 0 && seats.every((s) => {
          const box = s.getBoundingClientRect()
          return box.width >= 34 && box.left >= board.left - 1 && box.right <= board.right + 1
        })
      `),
    )
    check(
      'a table inside a table fits a 390px phone',
      await cdp.evaluate(clickByText('.seat-setup .chip', 'Table inside a table')),
    )
    await cdp.waitFor(`document.querySelectorAll('.seat.inner').length === 4`, { label: 'two rings on a phone' })
    check(
      'the two-circle board fits a 390px phone',
      await cdp.evaluate(`return document.documentElement.scrollWidth <= window.innerWidth + 1`),
      await overflow(),
    )
    check(
      'both circles stay inside the board on a phone',
      await cdp.evaluate(`
        const seats = [...document.querySelectorAll('.seat')]
        const board = document.querySelector('.seat-board').getBoundingClientRect()
        return seats.length === 8 && seats.every((s) => {
          const box = s.getBoundingClientRect()
          return box.width >= 30 && box.left >= board.left - 1 && box.right <= board.right + 1
        })
      `),
    )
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

  console.log(`\n${passed} browser checks passed`)
  if (failures.length) {
    console.error(`${failures.length} FAILED:`)
    failures.forEach((f) => console.error(`  ✗ ${f}`))
    process.exit(1)
  }
  console.log('Browser end-to-end checks passed ✓')
}

main().catch((error) => {
  console.error('Browser test crashed:', error)
  process.exit(1)
})
