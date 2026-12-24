/**
 * UI token enforcement checks.
 * Run: node tests/ui-tokens.test.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = join(process.cwd(), 'src')
const hexRe = /#[0-9A-Fa-f]{3,8}\b/g

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walk(full))
    else if (/\.(js|jsx|ts|tsx)$/.test(entry)) out.push(full)
  }
  return out
}

const files = walk(root).filter((f) => !f.endsWith('theme.js'))
let failures = 0
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  // strip comments roughly
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const hexMatches = code.match(hexRe) || []
  if (hexMatches.length) {
    failures += hexMatches.length
    console.error(`${relative(process.cwd(), file)}: hardcoded hex ${hexMatches.join(', ')}`)
  }
  const radiusMatches = code.match(/border[A-Za-z]*Radius\s*:\s*\d+/g) || []
  if (radiusMatches.length) {
    failures += radiusMatches.length
    console.error(`${relative(process.cwd(), file)}: hardcoded border-radius ${radiusMatches.join(', ')}`)
  }
}
if (failures) {
  console.error(`\n${failures} hardcoded hex color(s) found outside src/theme.js`)
  process.exit(1)
}
console.log('No hardcoded hex colors outside src/theme.js ✓')