/**
 * Material Design 3 (Material You) design tokens — single source of truth.
 *
 * Semantic color roles come in light and dark schemes (`themes.light`,
 * `themes.dark`). Components read the active scheme through `useTheme()`.
 * Legacy names (`COLORS`, `radii`, `TYPE`) remain as aliases for migration.
 */

export const FONTS = {
  sans: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
  bold: 'IBMPlexSans_700Bold',
  mono: 'IBMPlexMono_400Regular',
}

export const TABULAR = { fontVariant: ['tabular-nums'] }

export const tint = (hex, alpha) => {
  if (typeof hex !== 'string' || hex.startsWith('rgba')) return hex
  const value = hex.replace('#', '')
  if (value.length !== 6) return hex
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

/* ------------------------------------------------------------------ *
 * Spacing — 4 dp grid.
 * ------------------------------------------------------------------ */
export const spacing = {
  0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32,
  9: 36, 10: 40, 11: 44, 12: 48, 13: 52, 14: 56, 15: 60, 16: 64,
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48,
}

/* ------------------------------------------------------------------ *
 * Shape — radii in dp.
 * ------------------------------------------------------------------ */
export const shape = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 9999 }
export const radii = { ...shape, pill: shape.full }

/* ------------------------------------------------------------------ *
 * Elevation — levels in dp.
 * ------------------------------------------------------------------ */
export const elevation = { 0: 0, 1: 1, 2: 3, 3: 6, 4: 8, 5: 12 }

/* ------------------------------------------------------------------ *
 * Motion — restrained transitions.
 * ------------------------------------------------------------------ */
export const motion = {
  duration: { short: 100, medium: 200, long: 300, extraLong: 500 },
  easing: {
    standard: 'ease-in-out',
    emphasized: 'cubic-bezier(0.2,0,0,1)',
    decelerate: 'cubic-bezier(0,0,0,1)',
    accelerate: 'cubic-bezier(0.3,0,1,1)',
  },
}

/* ------------------------------------------------------------------ *
 * Typography — Material 3 type scale.
 * ------------------------------------------------------------------ */
const typeRole = (fontFamily, fontSize, lineHeight, letterSpacing, weight = '400') => ({
  fontFamily,
  fontSize,
  lineHeight,
  letterSpacing,
  fontWeight: weight,
})

export const typography = {
  displayLarge: typeRole(FONTS.bold, 57, 64, -0.25, '400'),
  displayMedium: typeRole(FONTS.bold, 45, 52, 0, '400'),
  displaySmall: typeRole(FONTS.bold, 36, 44, 0, '400'),
  headlineLarge: typeRole(FONTS.bold, 32, 40, 0, '400'),
  headlineMedium: typeRole(FONTS.bold, 28, 36, 0, '400'),
  headlineSmall: typeRole(FONTS.semibold, 24, 32, 0, '400'),
  titleLarge: typeRole(FONTS.bold, 22, 28, 0, '400'),
  titleMedium: typeRole(FONTS.semibold, 16, 24, 0.15, '500'),
  titleSmall: typeRole(FONTS.semibold, 14, 20, 0.1, '500'),
  bodyLarge: typeRole(FONTS.sans, 16, 24, 0.5, '400'),
  bodyMedium: typeRole(FONTS.sans, 14, 20, 0.25, '400'),
  bodySmall: typeRole(FONTS.sans, 12, 16, 0.4, '400'),
  labelLarge: typeRole(FONTS.medium, 14, 20, 0.1, '500'),
  labelMedium: typeRole(FONTS.medium, 12, 16, 0.5, '500'),
  labelSmall: typeRole(FONTS.medium, 11, 16, 0.5, '500'),
}

/* ------------------------------------------------------------------ *
 * Color schemes.
 * ------------------------------------------------------------------ */
const lightRoles = {
  primary: '#0E3B56',
  onPrimary: '#F5F8FA',
  primaryContainer: '#D6E4EE',
  onPrimaryContainer: '#00202F',
  secondary: '#3D6079',
  onSecondary: '#F5F8FA',
  secondaryContainer: '#D4E4ED',
  onSecondaryContainer: '#0F1D28',
  tertiary: '#FF6B5A',
  onTertiary: '#082333',
  tertiaryContainer: '#FFDAD4',
  onTertiaryContainer: '#3A0B06',
  error: '#9A3B2E',
  onError: '#F5F8FA',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  background: '#F0F7FA',
  onBackground: '#0E3B56',
  surface: '#F7FBFD',
  onSurface: '#0E3B56',
  surfaceVariant: '#DCE8EE',
  onSurfaceVariant: '#3D6079',
  outline: '#6B8AA0',
  outlineVariant: '#C9DCE6',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F5FAFD',
  surfaceContainer: '#F0F7FA',
  surfaceContainerHigh: '#EAF2F7',
  surfaceContainerHighest: '#E4EEF4',
  inverseSurface: '#0E3B56',
  inverseOnSurface: '#F0F7FA',
  inversePrimary: '#A8C8DA',
  shadow: '#000000',
  scrim: '#000000',
}

const darkRoles = {
  primary: '#A8C8DA',
  onPrimary: '#00202F',
  primaryContainer: '#164863',
  onPrimaryContainer: '#D6E4EE',
  secondary: '#B8CCD8',
  onSecondary: '#1A2A36',
  secondaryContainer: '#3D6079',
  onSecondaryContainer: '#D4E4ED',
  tertiary: '#FFB4A8',
  onTertiary: '#3A0B06',
  tertiaryContainer: '#5C1A14',
  onTertiaryContainer: '#FFDAD4',
  error: '#F2B8B5',
  onError: '#601410',
  errorContainer: '#8C1D18',
  onErrorContainer: '#F9DEDC',
  background: '#082333',
  onBackground: '#E4EEF4',
  surface: '#0E3B56',
  onSurface: '#E4EEF4',
  surfaceVariant: '#3D6079',
  onSurfaceVariant: '#B8CCD8',
  outline: '#8AA5B8',
  outlineVariant: '#3D6079',
  surfaceContainerLowest: '#041520',
  surfaceContainerLow: '#0A2A3F',
  surfaceContainer: '#0E3B56',
  surfaceContainerHigh: '#164863',
  surfaceContainerHighest: '#1E5575',
  inverseSurface: '#E4EEF4',
  inverseOnSurface: '#0E3B56',
  inversePrimary: '#0E3B56',
  shadow: '#000000',
  scrim: '#000000',
}

const lightLegacy = {
  bg: '#F0F7FA',
  night: '#F0F7FA',
  panel: '#F7FBFD',
  bg2: '#F0F7FA',
  ocean: '#0E3B56',
  oceanStrong: '#164863',
  night2: '#164863',
  text: '#0E3B56',
  muted: '#3D6079',
  border: '#164863',
  borderStrong: '#0E3B56',
  divider: 'rgba(22,72,99,0.20)',
  highlight: 'rgba(22,72,99,0.10)',
  track: '#082333',
  oceanBorder: 'rgba(245,248,250,0.35)',
  onOcean: '#F5F8FA',
  onOceanMuted: '#C9DCE6',
  nightText: '#F5F8FA',
  nightMuted: '#C9DCE6',
  accent: '#FF6B5A',
  onAccent: '#082333',
  onAccentMuted: 'rgba(8,35,51,0.85)',
  backdrop: 'rgba(14,59,86,0.45)',
}

const darkLegacy = {
  bg: '#082333',
  night: '#082333',
  panel: '#0E3B56',
  bg2: '#082333',
  ocean: '#A8C8DA',
  oceanStrong: '#164863',
  night2: '#164863',
  text: '#E4EEF4',
  muted: '#B8CCD8',
  border: '#3D6079',
  borderStrong: '#8AA5B8',
  divider: 'rgba(184,204,216,0.20)',
  highlight: 'rgba(184,204,216,0.10)',
  track: '#041520',
  oceanBorder: 'rgba(228,238,244,0.20)',
  onOcean: '#041520',
  onOceanMuted: '#8AA5B8',
  nightText: '#E4EEF4',
  nightMuted: '#B8CCD8',
  accent: '#FFB4A8',
  onAccent: '#3A0B06',
  onAccentMuted: 'rgba(228,238,244,0.85)',
  backdrop: 'rgba(4,21,32,0.65)',
}

export const themes = {
  light: { ...lightRoles, ...lightLegacy },
  dark: { ...darkRoles, ...darkLegacy },
}

/* Legacy single-scheme export (light) for existing screens. */
export const COLORS = themes.light
export const DARK_COLORS = themes.dark

/* Topic accents stay neutral. */
export const ACCENTS = {
  sky: COLORS.muted,
  violet: COLORS.muted,
  amber: COLORS.muted,
  emerald: COLORS.muted,
  rose: COLORS.muted,
  orange: COLORS.muted,
  teal: COLORS.muted,
  lime: COLORS.muted,
  cyan: COLORS.muted,
  indigo: COLORS.muted,
}

export const accentOf = (name) => ACCENTS[name] ?? COLORS.muted

/* Legacy type scale (unchanged for migration). */
export const TYPE = {
  display: { fontFamily: FONTS.bold, fontSize: 28, lineHeight: 34, letterSpacing: 0.5 },
  title: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 28, letterSpacing: 0.3 },
  heading: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  subheading: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  bodyLarge: { fontFamily: FONTS.sans, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  body: { fontFamily: FONTS.sans, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  bodyStrong: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  bodySmall: { fontFamily: FONTS.sans, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  bodySmallStrong: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  caption: { fontFamily: FONTS.sans, fontSize: 12, lineHeight: 18, letterSpacing: 0 },
  captionStrong: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0 },
  micro: { fontFamily: FONTS.sans, fontSize: 10, lineHeight: 14, letterSpacing: 0 },
  label: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.4, textTransform: 'uppercase' },
  labelSmall: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase' },
  microLabel: { fontFamily: FONTS.medium, fontSize: 9, lineHeight: 12, letterSpacing: 0.6, textTransform: 'uppercase' },
  badge: { fontFamily: FONTS.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  button: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, letterSpacing: 0.2 },
  buttonSmall: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 18, letterSpacing: 0.2 },
  metric: { ...TABULAR, fontFamily: FONTS.bold, fontSize: 34, lineHeight: 40, letterSpacing: 0 },
  numeric: { ...TABULAR, fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, letterSpacing: 0 },
  mono: { fontFamily: FONTS.mono, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  monoSmall: { fontFamily: FONTS.mono, fontSize: 12, lineHeight: 18, letterSpacing: 0 },
  monoBody: { fontFamily: FONTS.mono, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  monoItem: { fontFamily: FONTS.mono, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  monoInput: { fontFamily: FONTS.mono, fontSize: 20, lineHeight: 26, letterSpacing: 0 },
  monoKey: { fontFamily: FONTS.mono, fontSize: 21, lineHeight: 26, letterSpacing: 0 },
  monoMath: { fontFamily: FONTS.mono, fontSize: 22, lineHeight: 28, letterSpacing: 0 },
  monoMathLarge: { fontFamily: FONTS.mono, fontSize: 28, lineHeight: 34, letterSpacing: 0 },
  strong: { fontFamily: FONTS.bold },
  medium: { fontFamily: FONTS.medium },
}