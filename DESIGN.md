# DESIGN.md — Lucid

The design system for **Lucid**, an adaptive English communication coach.

Lucid has to hold two things at once: a **serious instrument** an adult will use to
work on how they speak, and a **daily habit** that feels rewarding enough to return to.
Everything below exists to keep those two in balance. When they conflict, the
instrument wins.

---

## 0. Design principles

1. **The learner's language is the hero.** Their sentence gets the largest type on
   the screen. Chrome recedes.
2. **One thing at a time.** A practice surface shows one exercise. Feedback arrives
   through progressive disclosure, never as a wall.
3. **Restraint over decoration.** Colour is a signal, not a texture. If an element
   does not encode state, progress, or action, it is neutral.
4. **Motion explains.** Animation shows cause and effect (this became that), or
   progression (you moved from here to here). Nothing animates for delight alone.
5. **Evidence over confetti.** The most rewarding moment in the product is a real
   number about the learner's own English, not a badge.

---

## 1. Typography

**Family.** `Inter` (variable), with a system fallback stack.
`--font-sans: "Inter var", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif`

There is no second family. No serif, no display face — a display face on a hero
number reads as off-brand decoration.

**Weights.** Only four are used: `400` body · `500` UI labels and de-emphasised
headings · `600` headings and values · `700` reserved for the hero figure and the
wordmark. Never `800`/`900`.

### Type scale

A 1.2-ish modular scale, tightened at display sizes. Sizes are `rem`; the root stays
at browser default so user text-size preferences scale everything.

| Token | Size / line-height | Tracking | Use |
|---|---|---|---|
| `display` | 2.5rem / 1.1 | -0.02em | Hero figure, diagnostic result headline. One per view. |
| `title-1` | 1.75rem / 1.2 | -0.02em | Page title |
| `title-2` | 1.375rem / 1.3 | -0.015em | Section title, card title |
| `title-3` | 1.125rem / 1.35 | -0.01em | Sub-section, list heading |
| `body-lg` | 1.0625rem / 1.6 | 0 | **Learner sentences, coach messages, exercise prompts** |
| `body` | 0.9375rem / 1.6 | 0 | Default UI text |
| `label` | 0.8125rem / 1.4 | 0 | Buttons, form labels, chips |
| `caption` | 0.75rem / 1.4 | 0.01em | Metadata, axis ticks, helper text |
| `overline` | 0.6875rem / 1.2 | 0.08em, uppercase | Section eyebrows. Used sparingly — max one per card. |

On viewports `< 380px` the display step drops to `2.125rem` and `title-1` to
`1.5rem`. Nothing else changes: body text never shrinks below `0.9375rem`.

### Readability rules

- Measure is capped at **68ch** for explanatory prose and **60ch** for learner
  sentences under comparison.
- Learner-produced language is always set in `body-lg`, never smaller than the UI
  around it. It is the content.
- Never centre a paragraph longer than one line.
- Numbers: proportional figures by default; `tabular-nums` **only** in columns that
  must align — table rows, axis ticks, streak counters that tick up.

---

## 2. Spacing system

A 4px base. Only these steps exist:

`0 · 1 (4px) · 2 (8px) · 3 (12px) · 4 (16px) · 5 (20px) · 6 (24px) · 8 (32px) · 10 (40px) · 12 (48px) · 16 (64px) · 20 (80px)`

Conventions:

| Context | Value |
|---|---|
| Icon ↔ its label | `2` (8px) |
| Inside a chip / small control | `2` × `3` |
| Inside a card | `5` mobile, `6` desktop |
| Between cards in a stack | `3` |
| Between sections | `8` mobile, `10` desktop |
| Page gutter | `4` mobile (16px), `6` tablet, `8` desktop |
| Bottom padding of scroll area on mobile | `20` (80px) — clears the tab bar |

Content max-widths: `--w-reading: 680px` · `--w-app: 1200px` · `--w-wide: 1400px`
(Progress analytics only).

---

## 3. Surface hierarchy

Four planes, no more. Elevation is carried by **background step + hairline border**,
not by shadow. Shadow appears on exactly two things: overlays and the primary CTA
in its pressed/resting state.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--plane` | Page background | `#fbfbfe` | `#08071b` |
| `--surface` | Cards, panels, list rows | `#ffffff` | `#111029` |
| `--surface-2` | Nested surfaces, inputs, table headers | `#f4f4fb` | `#181733` |
| `--surface-3` | Elevated: popovers, sheets, dialogs, tooltips, and the selected segment of a segmented control | `#ffffff` | `#1e1d3d` |
| `--surface-accent` | Selected / active learning state | `#eeedff` | `#201f52` |

A raised element must be **lighter than the plane it sits on in both themes**.
This is the one place a naive dark theme breaks: `--surface` is lighter than
`--surface-2` in light mode but *darker* in dark mode, so a selected segment
painted with `--surface` reads as selected on light and unselected on dark.
Anything that needs to read as raised against `--surface-2` uses `--surface-3`.

**Dark mode is designed, not inverted.** The dark plane is a desaturated
indigo-black drawn from the brand's text colour (`#050315`), so dark surfaces read
as the same brand family rather than neutral grey. Each dark surface step raises
lightness *and* slightly raises chroma, which is what keeps a dark UI from looking
muddy.

Overlay scrim: `rgba(5,3,21,0.45)` light · `rgba(2,2,10,0.65)` dark.

### Ink

| Token | Light | Dark | Contrast on `--surface` |
|---|---|---|---|
| `--ink` | `#050315` | `#f4f4fb` | 19.4 / 16.1 |
| `--ink-2` | `#4b4a63` | `#a9a7c4` | 7.9 / 7.4 |
| `--ink-3` | `#71708c` | `#82809f` | 4.8 / 4.6 |
| `--ink-inverse` | `#ffffff` | `#08071b` | — |

`--ink-3` is the floor. Nothing that carries meaning is set lighter than it.
Disabled text uses `--ink-3` at 60% *plus* a non-colour cue (the control is
non-interactive and labelled `aria-disabled`).

---

## 4. Brand colour

| Token | Value | Use |
|---|---|---|
| `--primary` | `#2f27ce` | Primary actions, active nav, progress fill |
| `--primary-hover` | `#271fb0` | |
| `--primary-soft` | `#dedcff` (light) / `#241d9e` (dark) | Selected chips, badges, wash behind stats |
| `--accent` | `#433bff` | Focus rings, live/recording state, series-1 in charts |
| `--secondary` | `#dedcff` | Quiet surfaces on brand, mascot fill |

Discipline: at most **one** primary-filled element per view region. Everything else
is neutral or `--primary-soft`. The palette is not sprayed across cards.

### Semantic colour

Status colours are reserved and never reused as a chart series or as decoration.
Every status is **icon + label + colour**, never colour alone.

| Role | Value | Meaning in Lucid |
|---|---|---|
| `--good` | `#0ca30c` | Correct; mistake eliminated; improving |
| `--warn` | `#fab219` | Unnatural but not wrong; drifting |
| `--serious` | `#ec835a` | Less precise; recurring pattern |
| `--critical` | `#d03b3b` | Grammatically incorrect; meaning at risk |

This mapping is doctrine, and it's a product decision as much as a visual one (see
§65 of the brief): **incorrect**, **unnatural**, **less precise** and
**stylistically optional** are four different things and get four different
treatments. A style suggestion never wears the red.

| Feedback class | Colour | Underline | Verb used |
|---|---|---|---|
| Incorrect | `--critical` | solid | "This is a grammar error" |
| Unnatural | `--warn` | wavy | "A native speaker would more likely say…" |
| Less precise | `--serious` | dotted | "There's a sharper word for this" |
| Optional polish | `--ink-3` | dotted, 50% | "Optional" |

---

## 5. Borders & separators

| Token | Value |
|---|---|
| `--border` | `rgba(5,3,21,0.10)` light · `rgba(255,255,255,0.10)` dark |
| `--border-strong` | `rgba(5,3,21,0.18)` light · `rgba(255,255,255,0.18)` dark |
| `--border-accent` | `color-mix(in oklab, var(--primary) 40%, transparent)` |

- Border width is **1px** everywhere. The only 2px stroke in the product is the
  focus ring and a selected card's ring.
- A separator inside a card is `--border` at full width minus the card padding.
- Never combine a border and a shadow on the same non-overlay element.

**Focus ring:** `0 0 0 2px var(--surface), 0 0 0 4px var(--accent)` — a 2px surface
gap then a 2px accent ring, so it reads on any plane. Always visible on
`:focus-visible`, never removed. Keyboard focus is never communicated by colour
change alone.

---

## 6. Radius system

Five tiers. No arbitrary values.

| Token | Value | Applies to |
|---|---|---|
| `--r-xs` | 6px | Chips, tags, inline code, small swatches |
| `--r-sm` | 10px | Buttons, inputs, list rows, tooltips |
| `--r-md` | 14px | Cards, panels, conversation bubbles |
| `--r-lg` | 20px | Sheets, dialogs, hero/practice surfaces |
| `--r-full` | 9999px | Avatars, streak pill, progress tracks, icon buttons |

Nesting rule: an inner radius is one tier below its parent. A `--r-md` card contains
`--r-sm` rows. Never the same radius nested inside itself.

---

## 7. Interaction states

Defined once, applied uniformly.

| State | Treatment |
|---|---|
| Default | Base surface + `--border` |
| Hover | Background steps toward `--surface-2`; on primary, `--primary-hover`. `120ms`. Pointer-only (`@media (hover:hover)`). |
| Pressed | `scale(0.985)` + background one step darker. `80ms`. |
| Selected | `--surface-accent` background + 2px `--border-accent` ring + a check or dot. Never colour-only. |
| Disabled | `opacity: .55`, `cursor: not-allowed`, `aria-disabled`, no hover response |
| Loading | Content replaced by a skeleton of the same geometry; the control keeps its width so nothing reflows. Labelled via `aria-busy` + a named status string. |
| Success | `--good` icon + label, a 220ms check-draw, background wash fades out over 900ms |
| Error | `--critical` 1px border + icon + message text below. Never a red glow. |
| Focus | The focus ring above. |

**Touch targets** are a minimum of **44 × 44 px**. Small-looking controls — icon
buttons, chips, the settings switch — get an invisible expanded hit area (padding
plus a negative margin), never a bigger visual element.

There is exactly **one documented exception**: the cells of the practice-calendar
heatmap, which are 13 px by convention and cannot be 44 px without destroying the
form. They are permitted because they are *supplementary* — every cell carries its
own `aria-label`, the same totals are stated in the summary line beneath the
calendar, and the per-session detail is reachable from the practice-history list.
Nothing in the product is only available by hitting one of those cells.

---

## 8. Motion system

| Token | Value | Use |
|---|---|---|
| `--dur-1` | 90ms | Press feedback, hover |
| `--dur-2` | 160ms | Chips, toggles, tooltips, small reveals |
| `--dur-3` | 240ms | Card enter, panel expand, tab change |
| `--dur-4` | 380ms | Route transition, sheet, feedback reveal |
| `--dur-5` | 700ms | Progress fills, count-ups, celebration |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | Things entering / expanding |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | Things moving between two states |
| Spring (soft) | `{ stiffness: 260, damping: 30 }` | Layout shifts, sheet, mascot |
| Spring (crisp) | `{ stiffness: 420, damping: 34 }` | Press, toggle, badge pop |

Rules:

- **Route transitions:** 12px vertical rise + fade at `--dur-4`. Forward and back use
  the same direction — this app is not a stack, and directional slide would imply
  a hierarchy that isn't there.
- **Feedback reveal:** the corrected sentence *morphs from* the learner's sentence
  position (shared layout animation) rather than appearing beside it. The motion
  carries the meaning "this became that".
- **Progress:** bars and rings fill from their previous value, never from zero, so
  the animation encodes the delta the learner just earned.
- **Count-ups** run once, on first reveal, at `--dur-5`, and only for numbers that
  changed.
- **Celebration:** one moment, ≤ 1.2s, no looping. Particles are capped at 18 and
  never cover text.
- **Never** animate: list items on every re-render, anything on scroll-into-view
  more than once, decorative background loops.

### Reduced motion

`@media (prefers-reduced-motion: reduce)` — all durations collapse to `1ms`,
transforms are dropped, springs become instant, celebration particles are replaced
by a static badge with the same copy. Nothing becomes unreachable and no information
is lost, because motion never carries information alone.

---

## 9. Iconography

**Lucide**, one system, no mixing. `1.5px` stroke at 20px and 24px; `2px` only at
16px so small icons don't turn grey. Icons are `--ink-2` unless they carry a status.
An icon never appears without either a text label or an `aria-label`.

Fixed vocabulary (an icon means one thing across the whole product):

`Sparkles` = AI-generated · `Mic` = speak · `PenLine` = write · `RotateCcw` = retry ·
`Layers` = review queue · `Flame` = streak · `Target` = goal/focus ·
`TrendingUp` = improvement · `BookOpen` = vocabulary · `MessagesSquare` = coach ·
`Wand2` = Say It Better · `CircleCheck` = correct · `TriangleAlert` = unnatural ·
`Info` = precision note.

---

## 10. Charts

Charts follow the data-viz method: pick the form, assign colour by job, **validate
with the script**, apply mark specs, add hover, accessibility pass.

### Palette (validated — `node validate_palette.js`, light surface `#ffffff`, dark `#111029`)

**Categorical**, fixed order, never cycled:

| Slot | Hue | Light | Dark |
|---|---|---|---|
| 1 | indigo (brand) | `#433bff` | `#7f76f0` |
| 2 | orange | `#eb6834` | `#dd6b34` |
| 3 | aqua | `#1baf7a` | `#1ea273` |
| 4 | yellow | `#eda100` | `#c98500` |

Result: all checks pass in both modes on the adjacent pairlist (worst adjacent CVD
ΔE 9.1 light, 8.8 dark; worst normal-vision ΔE 22.9 light, 19.6 dark). Light-mode
aqua (2.82:1) and yellow (2.17:1) sit below 3:1 on white — the **relief rule**
applies, so any chart using slots 3–4 ships direct labels or the table view.

**Series cap: 3.** Slots 1–3 validate under `--pairs all` in both modes (worst CVD
ΔE 9.2 light / 9.6 dark), which covers scatter and small multiples. A fourth series
is only used on adjacent-pair forms (stacks, grouped bars). A fifth series does not
exist: it folds into "Other" or the chart becomes small multiples.

**Sequential / ordinal — indigo, single hue** (practice-calendar intensity,
vocabulary-stage distribution, mastery ramps):

- Light: `#a49dfa · #7c72f7 · #5a4ff0 · #3d33d6 · #241d9e`
- Dark: `#3d33d6 · #5a4ff0 · #7c72f7 · #a49dfa · #c9c5fb`

Both validated `--ordinal`: monotone lightness, ΔL ≥ 0.06 per step, light end clears
2:1 against its own surface (2.39:1 light, 2.34:1 dark).

**Diverging** (skill movement since diagnostic): indigo ↔ orange with a neutral grey
midpoint (`#efeff6` light / `#252445` dark). Never a hue at the midpoint.

**Never a dual-axis chart.** Two measures of different scale become two charts, small
multiples, or an indexed series on a common base.

### Chrome & marks

| Role | Light | Dark |
|---|---|---|
| Gridline (hairline, solid) | `#ecebf4` | `#20203f` |
| Axis / baseline | `#d8d7e6` | `#2c2b4f` |
| Axis label ink | `--ink-3` | `--ink-3` |

- Column/bar ≤ 24px thick, 4px rounded data-end, square at the baseline.
- Line 2px, round join and cap. Area fill = series hue at 10%.
- Markers ≥ 8px diameter, with a **2px ring in the surface colour**.
- A **2px surface gap** separates touching marks — stacked segments and adjacent
  bars alike.
- Gridlines are horizontal only, solid, hairline, recessive. No vertical grid, ever.
- Value labels are **selective**: endpoint, extreme, or the one series the card is
  about. Never a number on every point.
- **Text never wears the series colour.** Identity comes from a swatch beside the
  label.
- Y ticks round to clean numbers; `tabular-nums`.

### Tooltip & hover

Every plotted chart is interactive. Line/area get a crosshair + tooltip on the
nearest x; bar/dot/cell get a per-mark tooltip. The hit target is larger than the
mark (a full-height invisible band per x on line charts). Tooltip is `--surface-3`,
`--r-sm`, 1px `--border`, `caption` labels, `label`-weight values, and it never
covers the mark it describes. On touch, tap toggles the tooltip; tapping elsewhere
dismisses.

### Mobile simplification

Below `640px`: tick count drops to 3–4, the x-axis labels thin to first/mid/last,
direct labels reduce to the endpoint only, and legends move below the plot as a
wrapping row. A chart never scrolls horizontally by accident — if it must scroll,
it lives in an `overflow-x:auto` container with a visible edge fade and the table
view stays available.

### Accessible charts

Every chart has: a real `<h*>` title, a text summary sentence beneath it (which is
what a screen reader gets), `role="img"` with an `aria-label` stating the trend and
the endpoints, and a **"View as table"** disclosure rendering the same data as a
semantic `<table>`. Nothing in a chart is available only by hover.

---

## 11. Responsive rules

Mobile-first. Breakpoints: `sm 640` · `md 768` · `lg 1024` · `xl 1280`.

| | Mobile (< 768) | Tablet (768–1023) | Desktop (≥ 1024) |
|---|---|---|---|
| Nav | Bottom tab bar, 5 items, safe-area padded | Bottom tab bar, wider gutters | Left sidebar, 7 items, persistent |
| Layout | Single column | Single column, wider | 2-column app shell; Progress uses a 12-col grid |
| Practice | One exercise, full-bleed card, sticky action bar | Same, centred to 680px | Same, centred; feedback opens in a right rail |
| Comparison (original → improved) | Stacked, vertical, with a connecting rule | Stacked | Side-by-side, aligned baselines |
| Charts | ~180px tall, simplified ticks | 220px | 260–320px, full ticks, richer tooltips |
| Coach | Full-screen conversation | Full-screen | Transcript + live feedback rail |

Mobile non-negotiables:

- Safe areas respected: `padding-bottom: max(1rem, env(safe-area-inset-bottom))` on
  the tab bar; `env(safe-area-inset-top)` on sticky headers.
- The primary action of any exercise sits in a sticky bottom bar within thumb reach,
  above the tab bar, and never under the keyboard.
- When the on-screen keyboard opens, the composer stays visible: layout uses
  `100dvh` and the scroll container tracks `visualViewport`.
- `overflow-x` is `clip` on the app shell. Long words in learner text use
  `overflow-wrap: anywhere`.
- Voice input is the largest control on any speaking surface.

---

## 12. Accessibility

- **Contrast:** body text ≥ 4.5:1, large text and UI boundaries ≥ 3:1. `--ink-3` on
  `--surface` is the lightest permitted meaningful ink (4.8:1 light / 4.6:1 dark).
- **Keyboard:** every interactive element reachable and operable; visible focus ring
  always; dialogs and sheets trap focus and restore it on close; `Esc` closes.
  Exercises support `Enter` to submit and `⌘/Ctrl + Enter` from a textarea.
- **Semantics:** landmarks (`header`/`nav`/`main`), one `h1` per route, lists are
  lists, buttons are buttons, live regions announce AI results (`aria-live="polite"`)
  and errors (`assertive`).
- **Screen readers:** every chart has a text summary and table view; the mascot is
  `aria-hidden` (it is decorative); recording state is announced, not just coloured.
- **Motion:** honours `prefers-reduced-motion`.
- **Voice is optional.** Every speaking exercise has a "Type instead" path with equal
  standing, and every audio asset has a transcript.
- **Text scaling:** the layout survives 200% zoom and OS text scaling; no fixed
  pixel heights on text containers.

---

## 13. Mascot

**Lumi** — a small, calm lamp-like character built from the brand's soft indigo. Not
an animal, not a face with big eyes. It appears in exactly five places:

1. Onboarding welcome
2. The diagnostic hand-off ("here's what I heard")
3. Session complete
4. A milestone celebration
5. The empty state of Coach

Everywhere else it is absent. It never sits in a corner watching, never reacts to
typing, never appears during a live exercise, and never speaks in a cartoon voice.
Its animation is a slow 2-frame breathing loop that stops entirely under reduced
motion. Maximum size 96px; on mobile 64px.

---

## 14. Component mapping

Which reference informs which surface. These are **patterns studied and rebuilt**,
not copied code — the implementation is our own, on our own tokens.

| Lucid element | Reference & what was taken |
|---|---|
| Practice action bar, session shell | **Watermelon UI** — focused product surfaces with a single sticky primary action; quiet toolbars |
| Say It Better multi-variant card | **Componentry** — expressive segmented reveal; one input, several outputs on tabs |
| Cards, chips, stat tiles, list rows | **Kokonut UI** — restrained Tailwind card composition, hairline borders over shadows |
| Sentence morph (yours → natural), feedback reveal, count-ups | **Motion Primitives** — shared-layout text transition, `AnimatedNumber`, `TextEffect` per-word reveal, `Disclosure` |
| Route transitions, sheets, gestures, layout shifts | **Motion** — `layout`/`layoutId`, `AnimatePresence`, drag-to-dismiss sheet |
| Streak pill pop, sheet drag, mic press | **React Spring** semantics, expressed via Motion springs — used only where a physical feel aids the gesture |
| Progress charts, calendar heatmap, weekly report | **Bklit** — analytics composition: hero figure + terse supporting series, generous whitespace |
| Diagnostic intro / celebration backdrop | **Haikei** — one soft SVG mesh, ≤ 8% opacity, on two screens total |
| Overall taste, spacing rhythm, editorial hierarchy | **Refero** — editorial layout discipline, type-led hierarchy |
| Palette source | **Realtime Colors** `050315 / fbfbfe / 2f27ce / dedcff / 433bff`, Inter |

Every effect must justify itself against §8. If it doesn't communicate progression,
hierarchy, cause-and-effect, success, or a state change, it is removed.

---

## 15. What this system forbids

- Gradient-filled cards, glassmorphism, glowing orbs, animated blobs
- Rainbow charts, dual axes, pie charts with more than 3 slices, donuts as decoration
- Emoji as UI iconography
- Full-width uppercase headings, letter-spaced body text
- More than one primary button in a view region
- Shadows on non-overlay surfaces
- Confetti for anything that isn't a genuine learning milestone
- Cartoon mascot reactions during a graded exercise
- "No data available"
