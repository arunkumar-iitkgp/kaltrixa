/** Shared palette, mirrored from the original web theme. */

export const COLORS = {
  bg: '#f6f1fd',
  bg2: '#fdfbff',
  panel: '#ffffff',
  panelSoft: 'rgba(255,255,255,0.86)',
  border: 'rgba(61,45,71,0.16)',
  text: '#3d2d47',
  muted: '#6f5c7c',
  ok: '#0f9b7a',
  bad: '#e8467c',
  accent: '#3380a6',
  shadow: '#3d2d47',
}

export const ACCENTS = {
  sky: '#1f86b3',
  violet: '#7c53d6',
  amber: '#b8790f',
  emerald: '#0f9b7a',
  rose: '#d9446a',
  orange: '#c2621f',
  teal: '#0f8f8f',
  lime: '#5f8f14',
  cyan: '#0e8fa8',
  indigo: '#5566d6',
}

export const accentOf = (name) => ACCENTS[name] ?? COLORS.accent

/** A translucent version of an accent, for soft fills. */
export const tint = (hex, alpha) => {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export const radii = { sm: 10, md: 14, lg: 18, pill: 999 }

export const fonts = {
  regular: { fontSize: 15, color: COLORS.text },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', color: COLORS.muted },
}
