/**
 * Applies the cheatsheet method for a divisor to a concrete number and returns
 * the working, step by step, in the same style as the reference sheet
 * (e.g. "343 → 34 − 2×3 = 28 ✓").
 */

import { fmt } from './format.js'

const digitsOf = (n) => String(Math.abs(n)).split('').map(Number)

const digitSum = (n) => digitsOf(n).reduce((a, b) => a + b, 0)

const yes = (ok) => (ok ? '✓' : '✗')

const lastDigits = (n, count) => Math.abs(n) % 10 ** count

/**
 * The "chop the last digit" family (7, 13, 17, 19): repeat until the number is
 * small enough to recognise.
 */
function chopLastDigit(n, { multiplier, sign, divisor }) {
  const steps = []
  let current = Math.abs(n)
  for (let i = 0; i < 3; i += 1) {
    const rest = Math.floor(current / 10)
    const last = current % 10
    const value = sign === 'minus' ? rest - multiplier * last : rest + multiplier * last
    steps.push(`${fmt(rest)} ${sign === 'minus' ? '−' : '+'} ${multiplier}×${last} = ${fmt(value)}`)
    current = value
    if (Math.abs(current) <= divisor * 4) break
  }
  const multiples = Math.floor(current / divisor)
  steps.push(
    Math.abs(current) % divisor === 0
      ? `${fmt(current)} = ${multiples} × ${divisor} ${yes(true)}`
      : `${fmt(current)} is not a multiple of ${divisor} ${yes(false)}`,
  )
  return steps
}

const compositeSteps = (n, parts) => parts

/**
 * @param {number} n the number being tested
 * @param {number} d the divisor (2 - 25)
 * @returns {{divisible: boolean, steps: string[]}} the working, in cheatsheet style
 */
export function explainDivisibility(n, d) {
  const abs = Math.abs(n)
  const last = abs % 10
  let steps = []

  switch (d) {
    case 2:
      steps = [`Last digit is ${last} → ${last % 2 === 0 ? 'even' : 'odd'} ${yes(last % 2 === 0)}`]
      break
    case 3: {
      const sum = digitSum(abs)
      steps = [
        `${digitsOf(abs).join(' + ')} = ${sum}`,
        `${sum} ÷ 3 = ${sum / 3} ${yes(sum % 3 === 0)}`,
      ]
      break
    }
    case 4: {
      const t = lastDigits(abs, 2)
      steps = [`Last two digits: ${String(abs).padStart(4, '0').slice(-2)} → ${t} ÷ 4 = ${t / 4} ${yes(t % 4 === 0)}`]
      break
    }
    case 5:
      steps = [`Last digit is ${last} → ${last === 0 || last === 5 ? '0 or 5' : 'not 0 or 5'} ${yes(last === 0 || last === 5)}`]
      break
    case 6: {
      const even = last % 2 === 0
      const sum = digitSum(abs)
      steps = [`Even? ${yes(even)}`, `Digit sum ${sum} → ÷ 3 = ${sum / 3} ${yes(sum % 3 === 0)}`]
      break
    }
    case 7:
      steps = chopLastDigit(abs, { multiplier: 2, sign: 'minus', divisor: 7 })
      break
    case 8: {
      const t = lastDigits(abs, 3)
      steps = [`Last three digits: ${t} → ${t} ÷ 8 = ${t / 8} ${yes(t % 8 === 0)}`]
      break
    }
    case 9: {
      const sum = digitSum(abs)
      steps = [
        `${digitsOf(abs).join(' + ')} = ${sum}`,
        `${sum} ÷ 9 = ${sum / 9} ${yes(sum % 9 === 0)}`,
      ]
      break
    }
    case 10:
      steps = [`Last digit is ${last} ${yes(last === 0)}`]
      break
    case 11: {
      const odd = digitsOf(abs).filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0)
      const even = digitsOf(abs).filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0)
      const diff = odd - even
      steps = [
        `Odd places: ${odd}   Even places: ${even}`,
        `${odd} − ${even} = ${fmt(diff)} → ${diff === 0 ? '0' : `${fmt(Math.abs(diff))}${diff % 11 === 0 ? ' is a multiple of 11' : ' is not a multiple of 11'}`} ${yes(diff % 11 === 0)}`,
      ]
      break
    }
    case 12:
      steps = [
        ...compositeSteps(abs, []),
        `Digit sum ${digitSum(abs)} → ÷ 3 = ${digitSum(abs) / 3} ${yes(digitSum(abs) % 3 === 0)}`,
        `Last two digits ${lastDigits(abs, 2)} → ÷ 4 = ${lastDigits(abs, 2) / 4} ${yes(lastDigits(abs, 2) % 4 === 0)}`,
      ]
      break
    case 13:
      steps = chopLastDigit(abs, { multiplier: 4, sign: 'plus', divisor: 13 })
      break
    case 14:
      steps = [
        `Even? ${yes(last % 2 === 0)}`,
        `7-rule: ${fmt(Math.floor(abs / 10))} − 2×${last} = ${fmt(Math.floor(abs / 10) - 2 * last)} ${yes((Math.floor(abs / 10) - 2 * last) % 7 === 0)}`,
      ]
      break
    case 15:
      steps = [
        `Last digit ${last} → ${last === 0 || last === 5 ? 'ends in 5 (or 0)' : 'does not end in 5 (or 0)'} ${yes(last === 0 || last === 5)}`,
        `Digit sum ${digitSum(abs)} → ÷ 3 = ${digitSum(abs) / 3} ${yes(digitSum(abs) % 3 === 0)}`,
      ]
      break
    case 16: {
      const t = lastDigits(abs, 4)
      steps = [`Last four digits: ${fmt(t)} → ${fmt(t)} ÷ 16 = ${fmt(t / 16)} ${yes(t % 16 === 0)}`]
      break
    }
    case 17:
      steps = chopLastDigit(abs, { multiplier: 5, sign: 'minus', divisor: 17 })
      break
    case 18: {
      const sum = digitSum(abs)
      steps = [`Even? ${yes(last % 2 === 0)}`, `Digit sum ${sum} → ÷ 9 = ${sum / 9} ${yes(sum % 9 === 0)}`]
      break
    }
    case 19:
      steps = chopLastDigit(abs, { multiplier: 2, sign: 'plus', divisor: 19 })
      break
    case 20: {
      const t = lastDigits(abs, 2)
      steps = [`Last two digits: ${String(abs).padStart(4, '0').slice(-2)} → ${[0, 20, 40, 60, 80].includes(t) ? 'ends in 00/20/40/60/80' : 'not 00/20/40/60/80'} ${yes([0, 20, 40, 60, 80].includes(t))}`]
      break
    }
    case 25: {
      const t = lastDigits(abs, 2)
      steps = [`Last two digits: ${String(abs).padStart(4, '0').slice(-2)} → ${[0, 25, 50, 75].includes(t) ? 'ends in 00/25/50/75' : 'not 00/25/50/75'} ${yes([0, 25, 50, 75].includes(t))}`]
      break
    }
    default:
      steps = [`${fmt(abs)} ÷ ${d} = ${fmt(abs / d)}`]
  }

  return { divisible: abs % d === 0, steps: steps.filter(Boolean) }
}
