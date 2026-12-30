# DESIGN — Ruby-Study

Neobrutalist design system: thick ink borders, hard offset shadows, bold color,
heavy type, and a tactile "press" on every control. Light + dark themes plus a
system-follow option. The resolved theme is set as `data-theme` on `<html>`
before first paint (inline script in `index.html`) and managed at runtime by
`src/lib/theme.ts`; all tokens live in `src/app.css`.

## Palette

Built on a user-supplied scale — a dusty-red family with one teal accent. The
tint (light) and shade (dark) scales drive each theme's surfaces and ink, so
both modes stay inside the same warm/red family.

**Base (user-specified):**

| Role | Value | Use |
| --- | --- | --- |
| Main | `#b86567` | dusty brick red — primary actions, brand |
| Accent | `#65b8b7` | teal — active nav tab, secondary highlight |

- **Tints** (light scale): `#f7eeee` `#e2c5c6` `#caa0a1` `#b07d7e` `#8f6162`
- **Shades** (dark scale): `#9d484a` `#7e3a3b` `#5e2b2c` `#3f1d1d` `#1f0e0f`

**Theme mapping:**

| Token | Light | Dark |
| --- | --- | --- |
| `--bg` ground | `#e2c5c6` (tint) | `#3f1d1d` (shade) |
| `--surface` card | `#f7eeee` (lightest tint) | `#5e2b2c` (shade) |
| `--ink` text + borders | `#3f1d1d` (shade) | `#f7eeee` (tint) |
| `--muted` | `#7e3a3b` (shade) | `#caa0a1` (tint) |
| `--accent` | `#b86567` | `#b86567` |
| `--on-accent` | `#1f0e0f` | `#1f0e0f` |
| `--highlight` | `#65b8b7` | `#65b8b7` |
| `--on-highlight` | `#103938` | `#103938` |
| `--shadow` | `#3f1d1d` | `#1f0e0f` |

**Derived semantic colors** (functional, not brand). Main and Accent are
mid-tone, so they work as *fills* but not as small *text* on the ground;
success / warn / danger therefore get accessible per-mode variants. Every
foreground/background pair is verified ≥ 4.5:1 (WCAG AA) in both themes:

| Token | Light | Dark | Meaning |
| --- | --- | --- | --- |
| `--success` | `#2a5f45` | `#6fcf97` | ticked / done (green) |
| `--warn` | `#6a4d13` | `#e0b457` | weak / caution (ochre) |
| `--danger` | `#96333a` | `#e57376` | delete / errors (deep red, distinct from Main) |

Accessibility notes:

- `--on-accent` is near-black: white fails contrast on the mid-tone red
  `#b86567`; near-black passes (~4.5:1) and reads more neobrutalist.
- Links use `--ink`, not red — red text on the light ground is too low-contrast.
  Red is carried by the buttons/brand and the red-tinted grounds.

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

- **Buttons** — thick `--ink` border, hard `3px 3px 0` shadow, bold. The
  signature interaction is the press: `:active` shifts the control onto its
  shadow (`translate(2px,2px)`, shadow collapses to `1px`), ~60ms.
  `button.primary` fills `--accent` (red) with near-black text. Hover lifts 1px
  on hover-capable pointers only.
- **Cards** (`.card`, `.subject`, error items) — `--surface` fill, thick border,
  `4px 4px 0` shadow, `--radius` 10px.
- **Nav** — surface bar, 3px ink bottom border; the active tab fills
  `--highlight` (teal) with dark-teal text + border/shadow.
- **Inputs** — thick border, surface fill, `--accent` focus ring; checkboxes use
  `accent-color: --accent`.
- **Badges** — uppercase, 2px currentColor border, pill.

## Motion

One authored moment: the control press (shadow collapse + shift). Everything
else is state, not animation. `prefers-reduced-motion` drops the transform —
the shadow state still communicates the press.

## Preserved

Visual-world replacement only. Product truth is unchanged (see PRODUCT.md):
derived tick, derived PYQ%, offline-first SQLite + Neon sync, RLS isolation, no
hardcoded board / subject / chapter / exam date / pass mark.