# Colour contrast — allígo (driver app and console)

One palette for both products, in `src/styles/index.css`. Checked with `python3 scripts/contrast.py` (every token pair below) and axe `color-contrast` on 40 screens of both apps (`scripts/_axe_contrast.mjs`).

- Text: **4.5:1** (WCAG 2.1 AA 1.4.3). UI edges and meaningful icons: **3:1** (1.4.11).
- Dividers (`line`), the sheet grabber and keyboard hints (`line-strong`) are decorative and not counted.
- `ink-3` is only for disabled text (exempt) and minor icons (3:1).

**130 pairs, 0 failing.**

Hover states: `scripts/hover-audit.mjs` hovers every button, link, option, row and label on 20 screens of both apps and measures each text against the background it has while hovered (556 samples, 0 failing), and how visible the hover step is (every tint ≥ 1.1:1 against its rest state).

| Kind | Foreground | Background | Ratio | Needs | Where |
|---|---|---|---|---|---|
| text | `ink` | `canvas` | 13.83:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `surface` | 14.44:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `soft` | 12.8:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `hover` | 12.01:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `pressed` | 10.95:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `selected` | 12.25:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `selected-hover` | 10.79:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `indigo-soft` | 11.8:1 | 4.5:1 | text on light surfaces |
| text | `ink` | `accent-bg` | 12.8:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `canvas` | 5.78:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `surface` | 6.03:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `soft` | 5.35:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `hover` | 5.02:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `pressed` | 4.57:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `selected` | 5.12:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `selected-hover` | 4.51:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `indigo-soft` | 4.93:1 | 4.5:1 | text on light surfaces |
| text | `ink-2` | `accent-bg` | 5.35:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `canvas` | 6.3:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `surface` | 6.57:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `soft` | 5.83:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `hover` | 5.47:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `pressed` | 4.99:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `selected` | 5.58:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `selected-hover` | 4.91:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `indigo-soft` | 5.37:1 | 4.5:1 | text on light surfaces |
| text | `danger` | `accent-bg` | 5.83:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `canvas` | 6.67:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `surface` | 6.97:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `soft` | 6.18:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `hover` | 5.79:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `pressed` | 5.28:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `selected` | 5.91:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `selected-hover` | 5.21:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `indigo-soft` | 5.69:1 | 4.5:1 | text on light surfaces |
| text | `alert-ink` | `accent-bg` | 6.18:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `canvas` | 5.78:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `surface` | 6.03:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `soft` | 5.35:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `hover` | 5.02:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `pressed` | 4.57:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `selected` | 5.12:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `selected-hover` | 4.51:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `indigo-soft` | 4.93:1 | 4.5:1 | text on light surfaces |
| text | `attn-neutral` | `accent-bg` | 5.35:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `canvas` | 13.83:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `surface` | 14.44:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `soft` | 12.8:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `hover` | 12.01:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `pressed` | 10.95:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `selected` | 12.25:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `selected-hover` | 10.79:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `indigo-soft` | 11.8:1 | 4.5:1 | text on light surfaces |
| text | `accent` | `accent-bg` | 12.8:1 | 4.5:1 | text on light surfaces |
| ui | `success` | `canvas` | 4.85:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `surface` | 5.06:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `soft` | 4.49:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `hover` | 4.21:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `pressed` | 3.84:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `selected` | 4.29:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `selected-hover` | 3.78:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `indigo-soft` | 4.14:1 | 3.0:1 | success green: icons and completed steps |
| ui | `success` | `accent-bg` | 4.49:1 | 3.0:1 | success green: icons and completed steps |
| ui | `ink-3` | `surface` | 3.81:1 | 3.0:1 | ink-3: disabled text / minor icons only |
| ui | `ink-3` | `canvas` | 3.65:1 | 3.0:1 | ink-3: disabled text / minor icons only |
| text | `#ffffff` | `counter` | 4.81:1 | 4.5:1 | «New» tag and unread counters |
| text | `ink` | `highlight` | 12.97:1 | 4.5:1 | search match |
| text | `indigo` | `indigo-tint` | 11.12:1 | 4.5:1 | landing device tags |
| ui | `success` | `success-bg` | 4.21:1 | 3.0:1 | success icon in its notice |
| ui | `success` | `surface` | 5.06:1 | 3.0:1 | completed step and its line (driver tracking) |
| ui | `#ffffff` | `success` | 5.06:1 | 4.5:1 | white check on a completed step |
| text | `#d1d2d8` | `stage` | 10.66:1 | 4.5:1 | white/80 on the stage (landing, showcase) |
| text | `#c6c7ce` | `stage` | 9.54:1 | 4.5:1 | white/75 on the stage (landing, showcase) |
| text | `#bbbcc4` | `stage` | 8.5:1 | 4.5:1 | white/70 on the stage (landing, showcase) |
| text | `accent` | `selected-hover` | 10.79:1 | 4.5:1 | active filter under the pointer |
| text | `ink` | `selected-hover` | 10.79:1 | 4.5:1 | selected row under the pointer |
| text | `ink-2` | `selected-hover` | 4.51:1 | 4.5:1 | secondary text, selected row under the pointer |
| text | `ink-2` | `pressed` | 4.57:1 | 4.5:1 | secondary text while pressed |
| text | `danger` | `danger-bg-pressed` | 4.52:1 | 4.5:1 | danger button pressed |
| text | `alert-ink` | `alert-bg` | 6.43:1 | 4.5:1 | tinted panel |
| text | `alert-ink` | `alert-bg-hover` | 6.05:1 | 4.5:1 | tinted panel |
| text | `ink` | `alert-bg` | 13.32:1 | 4.5:1 | tinted panel |
| text | `ink-2` | `alert-bg` | 5.56:1 | 4.5:1 | tinted panel |
| text | `danger` | `danger-bg` | 5.51:1 | 4.5:1 | tinted panel |
| text | `danger` | `danger-bg-hover` | 4.96:1 | 4.5:1 | tinted panel |
| text | `ink` | `danger-bg` | 12.09:1 | 4.5:1 | tinted panel |
| text | `ink-2` | `danger-bg` | 5.05:1 | 4.5:1 | tinted panel |
| text | `ink` | `success-bg` | 12.0:1 | 4.5:1 | tinted panel |
| text | `ink-2` | `success-bg` | 5.01:1 | 4.5:1 | tinted panel |
| text | `ink` | `info-bg` | 12.35:1 | 4.5:1 | tinted panel |
| text | `ink-2` | `info-bg` | 5.16:1 | 4.5:1 | tinted panel |
| text | `ink` | `#e6e8f0` | 11.8:1 | 4.5:1 | tinted panel |
| text | `ink-2` | `#e6e8f0` | 4.93:1 | 4.5:1 | tinted panel |
| text | `ink` | `#fff3c4` | 12.97:1 | 4.5:1 | tinted panel |
| text | `badge-received-fg` | `badge-received-bg` | 6.55:1 | 4.5:1 | status lozenge |
| text | `badge-review-fg` | `badge-review-bg` | 6.36:1 | 4.5:1 | status lozenge |
| text | `badge-assigned-fg` | `badge-assigned-bg` | 5.7:1 | 4.5:1 | status lozenge |
| text | `badge-onway-fg` | `badge-onway-bg` | 5.92:1 | 4.5:1 | status lozenge |
| text | `badge-waiting-fg` | `badge-waiting-bg` | 5.85:1 | 4.5:1 | status lozenge |
| text | `badge-here-fg` | `badge-here-bg` | 6.16:1 | 4.5:1 | status lozenge |
| text | `badge-done-fg` | `badge-done-bg` | 6.8:1 | 4.5:1 | status lozenge |
| text | `badge-cancelled-fg` | `badge-cancelled-bg` | 5.04:1 | 4.5:1 | status lozenge |
| text | `#ffffff` | `indigo` | 14.44:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `indigo-hover` | 11.44:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `danger` | 6.57:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `danger-hover` | 8.66:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `counter` | 4.81:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `success` | 5.06:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `badge-done-fg` | 9.37:1 | 4.5:1 | white text on fill |
| text | `#ffffff` | `#1b1f3b` | 16.08:1 | 4.5:1 | white text on fill |
| text | `#dedfe4` | `indigo` | 10.85:1 | 4.5:1 | white/85 on navy |
| text | `#d3d4db` | `indigo` | 9.77:1 | 4.5:1 | white/80 on navy |
| text | `#c8c9d2` | `indigo` | 8.76:1 | 4.5:1 | white/75 on navy |
| text | `#bdbec8` | `indigo` | 7.81:1 | 4.5:1 | white/70 on navy |
| text | `#ccccd3` | `#32354f` | 7.48:1 | 4.5:1 | white/75 on white/10 pill (landing «Advanced») |
| text | `#ffffff` | `#2d314b` | 12.71:1 | 4.5:1 | white on white/8 button (landing) |
| ui | `#ffffff` | `coral` | 3.35:1 | 3.0:1 | white «New» on coral |
| ui | `#ffffff` | `taxi` | 3.07:1 | 3.0:1 | white taxi icon |
| ui | `read` | `surface` | 3.42:1 | 3.0:1 | read ticks |
| ui | `alert` | `surface` | 5.17:1 | 3.0:1 | warning icon |
| ui | `coral` | `canvas` | 3.21:1 | 3.0:1 | map pin / logo bars |
| ui | `control` | `surface` | 3.69:1 | 3.0:1 | field / option / outline edge |
| ui | `control` | `canvas` | 3.53:1 | 3.0:1 | field edge on the page |
| ui | `control` | `soft` | 3.27:1 | 3.0:1 | off switch track on a panel |
| ui | `control` | `hover` | 3.07:1 | 3.0:1 | edge under the pointer bg |
| ui | `control-hover` | `hover` | 5.02:1 | 3.0:1 | edge under the pointer |
| ui | `control` | `alert-bg` | 3.4:1 | 3.0:1 | field on a warning panel |
| ui | `accent` | `surface` | 14.44:1 | 3.0:1 | checkbox / radio / focus |
| ui | `danger` | `surface` | 6.57:1 | 3.0:1 | danger outline / error edge |
| ui | `ink-2` | `surface` | 6.03:1 | 3.0:1 | secondary icons |
