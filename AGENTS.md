# Agent instructions

This repository uses a persistent Material Design system.

## Canonical spec

Read `docs/material-ui-spec.md` before any UI work. It is the single source of
truth for colors, typography, spacing, shape, elevation, components, states, and
accessibility. Follow it for every UI change.

## Non-negotiable rules

- No hardcoded hex colors, raw spacing literals, border-radius values, or
  one-off button/card styles when a token or Material primitive exists. Use
  `src/theme.js` tokens (`--radius-surface`, `--radius-pill` on web) and the
  primitives in `src/ui.jsx`.
- Map every button, navigation pill, and interactive container to the global
  pill-radius token (`radii.pill` / `--radius-pill`). No component may fall
  back to square edges or default radii.
- Exception: trial membership access UI is not pill-shaped; use the surface
  radius (`radii.md` / `--radius-surface`) for it.
- Exception: pro membership and lifetime UI is not pill-shaped; use the surface
  radius (`radii.md` / `--radius-surface`) for it.
- Preserve keyboard focus rings, hit targets (48 dp minimum), and contrast ratios.
- Use consistent interaction states (hover, focus, pressed, disabled) and
  restrained transitions.
- Before finishing any UI task, verify every touched component against
  `docs/material-ui-spec.md` and list exceptions or follow-ups.

## Checks

- `npm test` runs logic checks.
- `npm run lint` runs Expo lint.
- `tests/ui-tokens.test.mjs` (when present) fails on hardcoded hex outside
  `src/theme.js`.