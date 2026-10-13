import { Pressable, StyleSheet, Text } from 'react-native'
import { COLORS, radii, tint } from './theme.js'

export function PrimaryButton({ label, onPress, disabled, accent = COLORS.accent, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        styles.primary,
        { backgroundColor: accent, borderColor: tint(accent, 0.4), opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  )
}

export function GhostButton({ label, onPress, disabled, danger, style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        styles.ghost,
        { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text style={[styles.ghostText, danger && { color: COLORS.bad }]}>{label}</Text>
    </Pressable>
  )
}

export function Chip({ label, active, onPress, accent = COLORS.accent, style }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && { backgroundColor: tint(accent, 0.14), borderColor: accent },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      <Text style={[styles.chipText, active && { color: accent, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: 11,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {},
  primaryText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  ghost: { backgroundColor: 'rgba(255,255,255,0.72)', borderColor: COLORS.border },
  ghostText: { color: COLORS.text, fontWeight: '600', fontSize: 15 },
  chip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(255,255,255,0.72)',
    paddingVertical: 7,
    paddingHorizontal: 13,
  },
  chipText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
})
