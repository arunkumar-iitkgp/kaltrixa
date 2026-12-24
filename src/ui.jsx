import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from './hooks/useTheme.js'
import { elevation, radii, shape, spacing, typography } from './theme.js'

export function PrimaryButton({ label, onPress, disabled, style, accessibilityLabel }) {
  const colors = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed, focused }) => [
        styles.base,
        { backgroundColor: colors.primary, borderColor: colors.primary, minHeight: 48 },
        pressed && !disabled && { opacity: 0.85 },
        disabled && { opacity: 0.38 },
        focused && { borderColor: colors.onPrimary, borderWidth: 2 },
        style,
      ]}
    >
      <Text style={[typography.labelLarge, { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  )
}

export function GhostButton({ label, onPress, disabled, danger, onDark, style, accessibilityLabel }) {
  const colors = useTheme()
  const fg = onDark ? colors.onPrimary : colors.onSurface
  const border = onDark ? colors.outlineVariant : colors.outline
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed, focused }) => [
        styles.base,
        {
          backgroundColor: 'transparent',
          borderColor: border,
          minHeight: 48,
        },
        pressed && !disabled && { opacity: 0.7 },
        disabled && { opacity: 0.38 },
        focused && { borderColor: colors.primary, borderWidth: 2 },
        style,
      ]}
    >
      <Text
        style={[
          typography.labelLarge,
          { color: danger ? colors.error : fg },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  )
}

export function Chip({ label, active, onPress, style, accessibilityLabel }) {
  const colors = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      style={({ pressed, focused }) => [
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.surface,
          borderColor: active ? colors.primary : colors.outline,
          minHeight: 40,
        },
        pressed && { opacity: 0.75 },
        focused && { borderColor: colors.primary, borderWidth: 2 },
        style,
      ]}
    >
      <Text style={[typography.labelMedium, { color: active ? colors.onPrimary : colors.onSurface }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export function Card({ children, style, elevationLevel = 1 }) {
  const colors = useTheme()
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.outlineVariant,
          ...shadowFor(elevationLevel, colors.shadow),
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

export function Surface({ children, level = 0, style }) {
  const colors = useTheme()
  const bg =
    level === 0
      ? colors.surface
      : level === 1
        ? colors.surfaceContainerLow
        : level === 2
          ? colors.surfaceContainer
          : level === 3
            ? colors.surfaceContainerHigh
            : colors.surfaceContainerHighest
  return <View style={[{ backgroundColor: bg }, style]}>{children}</View>
}

export function IconButton({ icon, onPress, disabled, accessibilityLabel, style }) {
  const colors = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed, focused }) => [
        styles.iconButton,
        pressed && !disabled && { opacity: 0.7 },
        disabled && { opacity: 0.38 },
        focused && { borderColor: colors.primary, borderWidth: 2 },
        style,
      ]}
    >
      <Text style={[typography.titleMedium, { color: colors.onSurface }]}>{icon}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
  },
  chip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[3],
    justifyContent: 'center',
    minWidth: 40,
  },
  card: {
    borderRadius: shape.md,
    borderWidth: 1,
    padding: spacing[4],
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
})

function shadowFor(level, shadowColor) {
  if (level <= 0) return {}
  const elevationDp = elevation[level] ?? level
  return {
    elevation: elevationDp,
    shadowColor,
    shadowOffset: { width: 0, height: Math.max(1, Math.round(elevationDp / 2)) },
    shadowOpacity: 0.12,
    shadowRadius: elevationDp,
  }
}
