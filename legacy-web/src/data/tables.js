/**
 * Reference tables for the speed-maths drills.
 *
 * Everything here is transcribed from the source material:
 *   - percentage chart (fractions 1/1 ... 10/11 with their percentages)
 *   - divisibility rules cheatsheet (2 to 25) incl. the worked example style
 *   - powers table (2^n ... 9^n)
 */

/* ------------------------------------------------------------------ *
 * Squares: 1 to 50
 * ------------------------------------------------------------------ */
export const SQUARES = Array.from({ length: 50 }, (_, i) => {
  const n = i + 1
  return { n, value: n * n }
})

/* ------------------------------------------------------------------ *
 * Cubes: 1 to 30
 * ------------------------------------------------------------------ */
export const CUBES = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1
  return { n, value: n * n * n }
})

/* ------------------------------------------------------------------ *
 * Powers: highest exponent asked for each base
 *   2 -> 2^1..2^8  3 -> 3^1..3^6  4 -> 4^1..4^6  5 -> 5^1..5^6
 *   6 -> 6^1..6^4  7 -> 7^1..7^4  8 -> 8^1..8^4  9 -> 9^1..9^4
 * ------------------------------------------------------------------ */
export const POWER_RANGES = { 2: 8, 3: 6, 4: 6, 5: 6, 6: 4, 7: 4, 8: 4, 9: 4 }

export const POWER_TABLE = Object.entries(POWER_RANGES).map(([base, maxExp]) => {
  const b = Number(base)
  return {
    base: b,
    rows: Array.from({ length: maxExp }, (_, i) => ({ exp: i + 1, value: b ** (i + 1) })),
  }
})

/* ------------------------------------------------------------------ *
 * Prime numbers 1 to 100 (sieve, so the list cannot drift)
 * ------------------------------------------------------------------ */
export const PRIME_LIMIT = 100

export const PRIMES = (() => {
  const sieve = Array.from({ length: PRIME_LIMIT + 1 }, () => true)
  sieve[0] = sieve[1] = false
  for (let i = 2; i * i <= PRIME_LIMIT; i += 1) {
    if (sieve[i]) for (let j = i * i; j <= PRIME_LIMIT; j += i) sieve[j] = false
  }
  return sieve.reduce((list, ok, n) => (ok ? [...list, n] : list), [])
})()

export const isPrime = (n) => Number.isInteger(n) && n >= 2 && PRIMES.includes(n)

/** Smallest factor of a composite number (used to explain prime checks). */
export function factorOf(n) {
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return d
  return n
}

/* ------------------------------------------------------------------ *
 * Percentage chart
 * ------------------------------------------------------------------ */
const TERMINATING_DENS = new Set([1, 2, 4, 5, 8, 10, 16, 20, 25, 40])

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b))

/** The chart prints repeating values truncated at 2 decimal places. */
const chartValue = (num, den) => {
  const exact = (num / den) * 100
  return TERMINATING_DENS.has(den) ? exact : Math.floor(exact * 100) / 100
}

const plain = (v) => String(Number(v.toFixed(4)))

const RAW_PERCENTAGES = [
  [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10],
  [1, 11], [1, 12], [1, 13], [1, 14], [1, 15], [1, 16], [1, 17], [1, 18], [1, 19], [1, 20],
  [1, 21], [1, 22], [1, 23], [1, 24], [1, 25], [1, 40],
  [3, 8], [5, 8],
  [4, 7], [5, 7],
  [2, 3], [4, 5], [3, 4],
  [5, 11], [7, 11], [10, 11],
  [4, 9], [7, 9],
]

export const PERCENTAGE_CHART = RAW_PERCENTAGES.map(([num, den]) => {
  const g = gcd(num, den)
  const exact = (num / den) * 100
  const show = chartValue(num, den)
  return {
    num,
    den,
    /** simplest form, e.g. 4/8 -> "1/2" */
    reduced: `${num / g}/${den / g}`,
    exact,
    /** what the chart prints, e.g. 33.33 for 1/3 */
    percent: show,
    percentLabel: `${plain(show)}%`,
    repeating: !TERMINATING_DENS.has(den),
    /** mixed-fraction form of the percentage, e.g. 33 1/3 % */
    mixedLabel: mixedPercentLabel(num, den),
  }
})

function mixedPercentLabel(num, den) {
  const value = (num / den) * 100
  const whole = Math.floor(value + 1e-9)
  const frac = value - whole
  if (frac < 1e-9) return `${whole}%`
  for (let d = 2; d <= 24; d += 1) {
    const numerator = Math.round(frac * d)
    if (numerator > 0 && Math.abs(numerator / d - frac) < 1e-9) return `${whole} ${numerator}/${d} %`
  }
  return `${plain(Math.floor(value * 100) / 100)}%`
}

/* ------------------------------------------------------------------ *
 * Divisibility rules 2 - 25 (cheatsheet order + example style)
 * ------------------------------------------------------------------ */
export const DIVISIBILITY_RULES = [
  { d: 2, rule: 'Last digit is even (0, 2, 4, 6, 8).', example: '1,358 → ends in 8 ✓' },
  { d: 3, rule: 'Sum of digits is divisible by 3.', example: '4,215 → 4+2+1+5 = 12 ✓' },
  { d: 4, rule: 'Last two digits divisible by 4 (or 00).', example: '7,316 → 16 ÷ 4 ✓' },
  { d: 5, rule: 'Last digit is 0 or 5.', example: '2,845 → ends in 5 ✓' },
  { d: 6, rule: 'Divisible by both 2 and 3.', example: '5,214 → even, digit sum 12 ✓' },
  {
    d: 7,
    rule: 'Double the last digit and subtract it from the rest; result divisible by 7 (repeat if needed).',
    example: '343 → 34 − 2×3 = 28 ✓',
  },
  { d: 8, rule: 'Last three digits divisible by 8 (or 000).', example: '5,816 → 816 ÷ 8 = 102 ✓' },
  { d: 9, rule: 'Sum of digits is divisible by 9.', example: '7,299 → 7+2+9+9 = 27 ✓' },
  { d: 10, rule: 'Last digit is 0.', example: '4,630 → ends in 0 ✓' },
  {
    d: 11,
    rule: '(Sum of digits in odd places) − (sum in even places) is 0 or a multiple of 11.',
    example: '2,816 → (2+1) − (8+6) = −11 ✓',
  },
  { d: 12, rule: 'Divisible by both 3 and 4.', example: '4,716 → sum 18, last two 16 ✓' },
  {
    d: 13,
    rule: 'Multiply last digit by 4 and add to the rest; result divisible by 13.',
    example: '598 → 59 + 4×8 = 91 = 7×13 ✓',
  },
  { d: 14, rule: 'Divisible by both 2 and 7.', example: '238 → even; 23 − 16 = 7 ✓' },
  { d: 15, rule: 'Divisible by both 3 and 5.', example: '765 → ends in 5, sum 18 ✓' },
  { d: 16, rule: 'Last four digits divisible by 16.', example: '3,808 → 3808 ÷ 16 = 238 ✓' },
  {
    d: 17,
    rule: 'Multiply last digit by 5 and subtract from the rest; result divisible by 17.',
    example: '289 → 28 − 5×9 = −17 ✓',
  },
  { d: 18, rule: 'Divisible by both 2 and 9.', example: '3,636 → even, sum 18 ✓' },
  {
    d: 19,
    rule: 'Multiply last digit by 2 and add to the rest; result divisible by 19.',
    example: '361 → 36 + 2×1 = 38 ✓',
  },
  { d: 20, rule: 'Last two digits are 00, 20, 40, 60 or 80.', example: '1,740 → ends in 40 ✓' },
  { d: 25, rule: 'Last two digits are 00, 25, 50 or 75.', example: '3,675 → ends in 75 ✓' },
]

export const RULE_BY_DIVISOR = Object.fromEntries(DIVISIBILITY_RULES.map((r) => [r.d, r]))

/** Tip printed at the bottom of the cheatsheet. */
export const DIVISIBILITY_TIP =
  'For a composite number, check two co-prime factors (e.g. 6 = 2×3, 12 = 3×4, 15 = 3×5).'
