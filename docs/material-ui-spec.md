# Material Design System — kaltrixa

Canonical spec for the app's UI. Applies to every screen and component.
`src/theme.js` is the single source of truth in code; this document is the
single source of truth for rules.

## 1. Principles

- Follow Material Design 3 (Material You). Use semantic color roles, not raw
  colors.
- One accent carries emphasis. Keep the 60-30-10 palette: sky background,
  ocean structure, coral action.
- Restraint over decoration: few colors, small radii, short transitions.
- Accessibility first: keyboard focus rings, 48 dp hit targets, contrast.

## 2. Color system

### 2.1 Roles (Material 3)

Light and dark schemes are defined in `src/theme.js` under `themes.light` and
`themes.dark`. Every component reads colors through `useTheme()`.

Roles: `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer`,
`secondary`, `onSecondary`, `secondaryContainer`, `onSecondaryContainer`,
`tertiary`, `onTertiary`, `tertiaryContainer`, `onTertiaryContainer`,
`error`, `onError`, `errorContainer`, `onErrorContainer`, `background`,
`onBackground`, `surface`, `onSurface`, `surfaceVariant`, `onSurfaceVariant`,
`outline`, `outlineVariant`, `surfaceContainerLowest`, `surfaceContainerLow`,
`surfaceContainer`, `surfaceContainerHigh`, `surfaceContainerHighest`,
`inverseSurface`, `inverseOnSurface`, `inversePrimary`, `shadow`, `scrim`.

### 2.2 Legacy aliases

Old names (`bg`, `panel`, `text`, `muted`, `border`, `accent`, `onAccent`,
`error`, etc.) remain as aliases to the roles above for migration. New code
must use the role names.

### 2.3 Rules

- No hardcoded hex outside `src/theme.js`.
- No `rgba(...)` literals in components; use `tint(color, alpha)` from
  `src/theme.js`.
- Minimum contrast: 4.5:1 for body text, 3:1 for large text and icons.
- Dark scheme must be supported; test both.

## 3. Typography

Material 3 type scale in `src/theme.js` as `typography` (display/headline/
title/body/label × large/medium/small). Legacy `TYPE` remains for migration.

Weights: 400 regular, 500 medium, 600 semibold, 700 bold. Font families:
IBM Plex Sans (UI), IBM Plex Mono (maths, timers, keypad).

Rules:
- Use a scale token; do not invent font sizes.
- Tabular numerals for metrics and timers (`TABULAR`).

## 4. Spacing

4 dp grid. Tokens in `src/theme.js` as `spacing` (0..16 steps, plus named
`xs`/`sm`/`md`/`lg`/`xl`/`xxl`). No raw spacing literals in components; use
a token or a multiple of 4.

## 5. Shape

Radii in `src/theme.js` as `shape`: `none` 0, `xs` 4, `sm` 8, `md` 12,
`lg` 16, `xl` 28, `full` 9999. Legacy `radii` aliases `shape`.

Web-facing CSS variables: `--radius-surface` (maps to `shape.md`) and
`--radius-pill` (maps to `shape.full`). Never hardcode `border-radius`; map every
corner to one of these tokens.

Every button, navigation pill, and interactive container must use the global
pill-radius token (`radii.pill` / `--radius-pill`). No component may fall back
to square edges or default radii.

Exception: trial membership access UI uses the surface radius
(`radii.md` / `--radius-surface`), not the pill radius.

Exception: pro membership and lifetime UI uses the surface radius
(`radii.md` / `--radius-surface`), not the pill radius.

## 6. Elevation / surfaces

Surface tiers: `surfaceContainerLowest` … `surfaceContainerHighest`.
Elevation levels 0-5 in `src/theme.js` as `elevation` (0, 1, 3, 6, 8, 12 dp).
Use tonal elevation (surface tint) on Android where possible; shadow on iOS/web.

Rules:
- Cards use `surfaceContainerLow` or `surface` + level 1.
- Modals/sheets use `surface` + level 3.
- No custom shadow literals.

## 7. Components (primitives in `src/ui.jsx`)

- `PrimaryButton`, `GhostButton`, `Chip`, `Card`, `Surface`, `IconButton`.
- All buttons: min height 48 dp, padding from spacing tokens, focus ring 2 dp
  accent, pressed opacity, disabled opacity 0.38.
- Cards: radius `shape.md` or `lg`, padding `spacing.md`/`lg`, elevation 1.
- Inputs: radius `shape.sm`, border `outline`, focus border `primary` 2 dp.

## 8. Interaction states

- hover: subtle background (highlight token).
- focus: 2 dp accent outline, never removed.
- pressed: opacity 0.7-0.85 or tonal overlay.
- disabled: opacity 0.38, no pointer events.
- Transitions: 100-200 ms opacity/color only; no scale or layout animation.

## 9. Accessibility

- Focus rings visible on keyboard navigation.
- Hit targets >= 48 × 48 dp.
- Contrast ratios per 2.3.
- `accessibilityRole`, `accessibilityLabel`, `accessibilityState` on controls.
- Reduced motion: respect system preference where animated.

## 10. Audit findings (current UI)

- All hex colors live in `src/theme.js` already (good).
- Raw spacing literals (padding/gap/minHeight numbers) are scattered across
  screens; migrate to `spacing`.
- One-off button/card styles are duplicated (HomeScreen primary button,
  AccountsScreen card, LoginScreen button); migrate to primitives.
- Dark mode is not supported; `userInterfaceStyle` is light. Add dark scheme
  and `useTheme`.
- Some components lack focus styles (BottomNav items, choice tiles in
  GameScreen, match tiles); add focus rings.
- TimerRing and ShapeFigure use raw dimensions; acceptable for SVG art but
  spacing around them should use tokens.
- `radii` values (6/8/12/24) differ from Material (4/8/12/16/28); migrate.

## 11. Exceptions / follow-ups

- SVG art dimensions in `ShapeFigure.jsx` stay as raw numbers (intrinsic art).
- Legacy aliases remain until all screens migrate; track removal.
- Full screen refactor is a follow-up task; primitives and tokens first.

## 12. Verification checklist (per UI task)

- [ ] No new hex outside `src/theme.js`.
- [ ] Spacing uses tokens or multiples of 4.
- [ ] Buttons/cards use primitives or documented tokens.
- [ ] Focus ring present on interactive elements.
- [ ] Hit targets >= 48 dp.
- [ ] States (hover/focus/pressed/disabled) consistent.
- [ ] Contrast checked in light and dark.
- [ ] Exceptions listed in PR/commit notes.