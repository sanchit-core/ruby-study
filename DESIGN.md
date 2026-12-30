# DESIGN — Ruby-Study

Neobrutalist design system: thick ink borders, hard offset shadows, bold
saturated color, heavy type, and a tactile "press" on every control. Light and
dark themes plus a system-follow option. The resolved theme is set as
`data-theme` on `<html>` before first paint (inline script in `index.html`) and
managed at runtime by `src/lib/theme.ts`; tokens live in `src/app.css`.

## Palette

User-chosen base — a red family with one cool ice-blue accent. The grounds are
red-tinted, so the whole app carries a warm ambiance.

| Role | Light | Dark | Source |
| --- | --- | --- | --- |
| Ground `--bg` | `hsl(359 14% 81%)` pale blush | `hsl(359 37% 21%)` deep maroon | user "Light" / "Dark" |
| Primary `--accent` | `hsl(359 37% 56%)` dusty brick red | same | user "Main" |
| Highlight `--highlight` | `hsl(221.5 37% 95%)` pale ice blue | same | user "Accent" |

Derived to support the base and stay accessible:

- `--surface` — card fill: lighter blush (light) / lighter maroon (dark).
- `--ink` — text + borders: near-black maroon (light) / pale blush (dark).
- `--muted` — secondary text, kept ≥4.5:1 on the ground.
- `--on-accent` — near-black. White fails contrast on the mid-tone red; black
  passes and reads more neobrutalist anyway.
- `--on-highlight` — dark navy on the pale blue.
- Semantic — `--success` green (ticked), `--warn` ochre (weak), `--danger` deep
  red (delete / errors). Danger is deliberately deeper and more saturated than
  the Main red so a primary action and a destructive one never read the same.
- `--shadow` — the ink color (light) / deeper maroon (dark) for hard offsets.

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
  shadow (`translate(2px,2px)`, shadow collapses to `1px`), ~60ms. `button.primary`
  fills `--accent`. Hover lifts 1px on hover-capable pointers only.
- **Cards** (`.card`, `.subject`, error items) — `--surface` fill, thick border,
  `4px 4px 0` shadow, `--radius` 10px.
- **Nav** — surface bar, 3px ink bottom border; the active tab fills
  `--highlight` (ice blue) with navy text + border/shadow.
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