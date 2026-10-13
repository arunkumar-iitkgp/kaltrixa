import { StyleSheet, Text, View } from 'react-native'
import { fmt } from '../lib/format.js'
import { COLORS } from '../theme.js'
import ShapeFigure from './ShapeFigure.jsx'

/** Unicode superscripts, so an exponent sits raised on every Android font. */
const SUP = {
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
  n: 'ⁿ', x: 'ˣ', '+': '⁺', '-': '⁻', '−': '⁻',
}

export const superscript = (text) => [...String(text)].map((c) => SUP[c] ?? c).join('')

/**
 * Renders maths as it is written on the board: `^2` becomes a superscript and
 * `▢` the blank box the player is filling in.
 */
export function MathText({ text, style, accent = COLORS.accent }) {
  const parts = String(text ?? '').split(/(\^[A-Za-z0-9+\-−]+|▢)/g)
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (!part) return null
        if (part.startsWith('^')) return superscript(part.slice(1))
        if (part === '▢') {
          return (
            <Text key={i} style={{ color: accent, fontWeight: '700' }} accessibilityLabel="the missing piece">
              ?
            </Text>
          )
        }
        return part
      })}
    </Text>
  )
}

/** Renders a question prompt from its structured `display` descriptor. */
export default function QuestionDisplay({ display, accent = COLORS.accent }) {
  if (!display) return null

  switch (display.kind) {
    case 'power':
      return (
        <Text style={styles.power}>
          {display.base}
          <Text style={{ color: accent }}>{superscript(display.exp)}</Text>
        </Text>
      )

    case 'powerMissingExp':
      return (
        <Text style={styles.power}>
          {display.base}
          <Text style={{ color: accent }}>?</Text>
          <Text style={styles.equals}>={fmt(display.value)}</Text>
        </Text>
      )

    case 'powerMissingBase':
      return (
        <Text style={styles.power}>
          <Text style={{ color: accent }}>?</Text>
          {superscript(display.exp)}
          <Text style={styles.equals}>={fmt(display.value)}</Text>
        </Text>
      )

    case 'fraction':
      return (
        <View style={styles.fraction}>
          <Text style={styles.fractionNum}>{display.num}</Text>
          <View style={[styles.fractionBar, { backgroundColor: COLORS.text }]} />
          <Text style={styles.fractionDen}>{display.den}</Text>
        </View>
      )

    case 'math':
      return <MathText text={display.text} accent={accent} style={styles.math} />

    case 'figure':
      return <ShapeFigure shape={display.shape} dims={display.dims} name={display.name} accent={accent} />

    default:
      return <Text style={styles.math}>{display.text}</Text>
  }
}

const styles = StyleSheet.create({
  power: { fontSize: 30, fontWeight: '700', color: COLORS.text },
  equals: { color: COLORS.muted, fontSize: 20 },
  math: { fontSize: 24, color: COLORS.text },
  fraction: { alignItems: 'center' },
  fractionNum: { fontSize: 26, fontWeight: '700', color: COLORS.text },
  fractionBar: { height: 2, width: 46, marginVertical: 3 },
  fractionDen: { fontSize: 26, fontWeight: '700', color: COLORS.text },
})
