import { Pressable, StyleSheet, Text, View } from 'react-native'
import { NO, NUMBER_ROWS, SLASH, YES, YES_NO_ROW, keyLabel } from '../lib/keypad.js'
import { COLORS, TYPE, radii, tint } from '../theme.js'

const ACCESSIBILITY = {
  back: 'backspace',
  clear: 'clear the answer',
  [YES]: 'Y, answer yes',
  [NO]: 'N, answer no',
  [SLASH]: 'slash, divide',
}

function PadKey({ value, accent, disabled, onPress }) {
  const { glyph, caption } = keyLabel(value)
  const label = ACCESSIBILITY[value] ?? `key ${glyph}`
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onPress(value)}
      style={({ pressed }) => [
        styles.key,
        { opacity: disabled ? 0.35 : 1 },
        pressed && { backgroundColor: tint(accent, 0.16), borderColor: accent },
      ]}
    >
      <Text style={[styles.glyph, caption && { color: accent }]}>{glyph}</Text>
      {caption && <Text style={styles.caption}>{caption}</Text>}
    </Pressable>
  )
}

/**
 * The keypad the answer is given on: digits 1 → 9, backspace, 0, clear, and the
 * Y / N pair. Every key is always drawn, so the pad looks the same from one
 * question to the next; the ones that cannot do anything here — Y / N on a typed
 * answer, the keys that are not option numbers on an option question — are
 * handed in (dimmed) rather than hidden. See `deadKeys` in lib/keypad.js.
 *
 * @param {string} accent colour of the topic being drilled
 * @param {string[]} disabledKeys keys that do nothing on this question
 * @param {(key: string) => void} onKey called with the pressed key
 */
export default function AnswerPad({ accent = COLORS.muted, disabledKeys = [], onKey }) {
  const dead = new Set(disabledKeys)
  return (
    <View style={styles.pad}>
      {NUMBER_ROWS.map((row, i) => (
        <View style={styles.row} key={i}>
          {row.map((value) => (
            <PadKey key={value} value={value} accent={accent} disabled={dead.has(value)} onPress={onKey} />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        {YES_NO_ROW.map((value) => (
          <PadKey key={value} value={value} accent={accent} disabled={dead.has(value)} onPress={onKey} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  pad: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1,
    height: 50,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: radii.md,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { ...TYPE.monoKey, color: COLORS.text },
  caption: { ...TYPE.microLabel, color: COLORS.muted },
})
