# DESIGN — Ruby-Study

Neobrutalist design system, done loud: thick ink borders, hard offset shadows,
vivid saturated colour, heavy type, and a tactile "press" on every control.
Light + dark themes plus a system-follow option. The resolved theme is set as
`data-theme` on `<html>` before first paint (inline script in `index.html`) and
managed at runtime by `src/lib/theme.ts`; all tokens live in `src/app.css`.

## Palette

Two loud accents on a neutral ground. Main red is the dominant colour — brand,
active tab, primary buttons — carried on every screen. Teal is demoted to the
secondary/hover accent.

**Brand (user-pinned):**

| Role | Value | Use |
| --- | --- | --- |
| Main | `#e4032e` | vivid red — brand wordmark, active nav tab, `button.primary` |
| Accent | `#00d9c0` | vivid teal — nav tab hover, secondary highlight |

**Theme mapping:**

| Token | Light | Dark | Notes |
| --- | --- | --- | --- |
| `--bg` ground | `#fffcf6` | `#141414` | bright warm-white / clean neutral dark |
| `--surface` card | `#ffffff` | `#1f1f1f` | card, lighter than ground |
| `--ink` text + borders | `#141414` | `#f7f2e9` | near-black / warm white (black won't show on dark) |
| `--muted` | `#555555` | `#b8b0a4` | secondary text, field labels |
| `--accent` | `#e4032e` | `#e4032e` | same loud red both modes |
| `--on-accent` | `#ffffff` | `#ffffff` | white on red (4.8:1, AA) |
| `--highlight` | `#00d9c0` | `#00d9c0` | same loud teal both modes |
| `--on-highlight` | `#141414` | `#141414` | black on teal |
| `--shadow` | `#141414` | `#4a443d` | hard offset — pure black vanishes on a dark ground |

**Derived semantic colors** (functional, not brand):

| Token | Light | Dark | Meaning |
| --- | --- | --- | --- |
| `--success` | `#067a46` | `#2ecc71` | ticked / done (green) |
| `--warn` | `#b35c00` | `#ffa733` | weak / caution (orange) |
| `--danger` | `#c1121f` | `#ff4757` | delete / errors (deep red, distinct from Main) |

Accessibility rules that shaped the palette:

- Red carries the brand as *fill*, not as small text — red-on-light-ground text
  is too low-contrast, so links stay `--ink` and the red lives on buttons, the
  brand wordmark and the active tab.
- On the dark ground, `--shadow` is warm grey `#4a443d` and `--ink` flips to
  warm white so borders stay visible.
- Semantic pairs are verified ≥ 4.5:1 (WCAG AA) in both themes
  (`/tmp/opencode/contrast.mjs` script; re-run after palette changes).

## Theming

- Preference `light` | `dark` | `system`, stored per-device in `localStorage`
  (`ruby-study-theme`). Default `system`.
- `system` follows `prefers-color-scheme` and live-tracks OS changes.
- Toggled in Settings → Appearance (segmented control).

## Type

- UI / body: heavy system grotesque stack, tight headings (-0.01em), 800 h1.
- Data, numbers and labels: system mono with tabular numerals (`.mono`) —
  measurement, not decoration.

## Components

- **Buttons** — thick `--ink` border (`--border: 3px`), hard `3px 3px 0`
  shadow, bold, `--radius: 8px`. The signature interaction is the press:
  `:active` shifts the control onto its shadow (`translate(2px,2px)`, shadow
  collapses to `1px`), ~60ms. Hover lifts 1px on hover-capable pointers only.
  `button.primary` fills `--accent` (red) with white text.
- **`.link`** — chrome-free bold underlined affordance, ink-coloured; opacity
  on press instead of shadow shift.
- **Cards** (`.card`, subject cards, error items) — `--surface` fill, thick
  border, `4px 4px 0` shadow, `--radius` 8px.
- **Nav** — surface bar, 3px ink bottom border. Brand wordmark is red 800.
  Tabs are muted; hover fills teal with black text (teal *text* on the ground
  fails AA, so teal is always a fill here); the active tab fills red with white
  text, ink border and a 2px hard shadow — red on every screen.
- **Inputs** — thick border, surface fill, red focus ring
  (`outline: 3px solid --accent`); checkboxes/radios use `accent-color: --accent`.
- **Fields (`.field`)** — small muted label (`.field-label`, 0.78rem/600) sits
  *above* the control, never a cramped in-field placeholder. Rows that mix
  labelled fields with plain inputs use `align-items: flex-end` so the inputs
  bottom-align and the labels sit above. `.pyq-inline` + `.grow` keep grouped
  controls (PYQ correct / total / %) on one line beneath their label.
- **Badges** — uppercase, 2px currentColor border, pill.
- **Subject pages** — Chapters is master-detail: a list of clickable subject
  cards (name, exam date, "X/Y ticked") → drill into a subject page with a
  back link, its own progress, chapters and add-chapter controls.

## Motion

One authored moment: the control press (shadow collapse + shift). Everything
else is state, not animation. `prefers-reduced-motion` drops the transform —
the shadow state still communicates the press.

## Preserved

Visual-world replacement only. Product truth is unchanged (see PRODUCT.md):
derived tick, derived PYQ%, offline-first SQLite + Neon sync, RLS isolation, no
hardcoded board / subject / chapter / exam date / pass mark.