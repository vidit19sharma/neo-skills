# Design directions

## Hero directions that tested well

| Direction | Look | Scripted |
|---|---|---|
| Session | Terminal window typing `whoami`, `cat role.txt`, `ls ~/projects` line by line | `--template session` |
| Masthead | 56px name, a hairline that draws in and ends in a pulsing heatmap cell, right-aligned stack index | `--template masthead` |
| Undergrowth | Radial green/teal bloom, film grain, slow orbit rings | No, hand-author it |

## Direction → config mapping

| Interview answer | Hero `--template` | Sections |
|---|---|---|
| Upgrade current | session | user's existing order, assets swapped |
| Terminal/hacker | session | neofetch + heatmap on, glyph style offered |
| Editorial minimal | masthead | neofetch off, ASCII off |

## Rejected, and why

- Flat box + faint grid + clip-art node graph + dead space: reads as a template
- Purple/blue gradient blobs: generic AI look
- Rainbow badge walls: noise, no signal
- "👋 Hi there": every profile has it
- capsule-render waves: dated, hosted, off-palette

## Section catalog and layout

- Content width is 846px.
- Neofetch (300) + heatmap (470) side by side in a two-column `<table>`.
- Monthly card (846, `render-activity.mjs`) full width directly under them: 12 month bars, best month highlighted, count-up total.
- Terminal CTA (846, `render-terminal.mjs`, only with `links.terminal`) under the monthly card, whole image wrapped in one `<a>`. It is a call to action with proof, not another terminal window: no titlebar in dark, the only loop is the LIVE dot (split) or the command beat (marquee).
  - `split` (default, 220 tall): `help` replay + real 20-week strip on the left, big "Open the terminal →", command pills and key hints on the right. Pick when the page has room for one more substantial card and the site is a selling point.
  - `marquee` (120 tall): one row, `$ try it live →`, six pills lighting up in turn with their output ghosted beneath, URL on the right. Pick when the page already feels long or animation-heavy.
  - `cta` (470×270, `--compact` 300 wide for the stack): CTA only, in the heatmap's slot beside neofetch. Pick when the heatmap is off (`sections.heatmap:false`; the monthly card and GitHub's own graph cover contributions); sits beside neofetch. Same gutter, mono and palette as neofetch; LIVE eyebrow aligned with neofetch's prompt, pills, and a bottom `<prompt> ~ %` line with a cursor as the bridge. Entrance ≤ 1.5 s, then only the dot and cursor move. Heatmap on → falls back to full-width `split`.
- About tile (`render-about.mjs`, 554×300 dark / 322 light, `--compact` 300 wide): `cat about.md` terminal beside the 276 ASCII portrait, composed into one `row-about` image (276 + 16 + 554 = 846) that stacks under 600px. Bullets that don't fit are dropped, type never shrinks; location/site stay in neofetch, the terminal link in the CTA. Default on once `assets/about.svg` exists (`sections.about_tile`).
- Project cards (`render-cards.mjs`, 423 wide = 415 visible + 8 px gutter alternating right/left, so a pair shows a 16 px gap; `--compact` 300): thumbnail pane, name, outcome line, tag pills, footer `★ n · language · link` (★ dropped at 0). One linked `<picture>` per project, anchors back to back: 2-up at 846, 1-up on phones; an odd last card sits alone on the left. `card_link: "repo"` (default) or `"demo"`.
- Projects fallback (no cards): 2 columns, 400px thumbnails, each with outcome line, tags, links.
- Stack: 8 badges max, or one skillicons line.
- Headings: `<h3>` only.

## Palette

Dark: `#0d1117` bg, `#161b22` surface, `#30363d` border, `#e6edf3` text, `#7d8590` muted, accent `#39d353` / `#26a641`.

Light heatmap scale: `#ebedf0` `#9be9a8` `#40c463` `#30a14e` `#216e39`.

All colours live in `scripts/_palettes.json`; never inline hex in a renderer.

### Light palettes

Set `light_theme` in the config. Every light card gets a tinted body, a titlebar strip, a 1 px border and ≥ 4.5:1 green text; bright green is for cursors, cells and bars only.

- `light` (Primer, default): `#f6f8fa` cards, `#1a7f37` prompt. Blends with GitHub's own chrome; the safe pick.
- `light-warm` (Solarized): `#fdf6e3` paper cards, olive `#3d6b16` prompt. Pick for a warm, printed, editorial feel.
- `light-cool` (Latte): `#eff1f5` lavender-grey cards, `#2e7d32` prompt. Pick when the user likes Catppuccin.

## Animation rules

- SMIL or CSS inside the SVG only. No JS.
- Entrances end held: `fill="freeze"` (SMIL) or `animation-fill-mode: forwards` (CSS).
- One looping micro-motion per asset, max.
- Typewriter: `clip-path: inset()` animated with `steps(n)`.
- Heatmap reveal: diagonal sweep, overshoot `cubic-bezier(.34,1.56,.64,1)`, each cell flashes green then settles to its real shade.
- Always include `@media (prefers-reduced-motion: reduce)` showing the final state.
- Every renderer takes `--static`: the settled end state with zero animation (for docs, OG images, motion-averse users).

## 3D ASCII wordmark (not implemented)

Aviva Shishta's recipe: voxelize the wordmark as a surface shell only (front/back caps + boundary walls), back-face cull, Lambert shading + depth fog, splat far→near into the character grid, then ship a 20-frame SMIL flipbook rocking ±11° yaw with 4° tilt (camera 6.0, focal 4.15, front-cap bias z=−0.6, tracking 0.14em, an even-stroke Futura-Bold-like face). Result ≈ 38 KB. He later removed it from his own profile; prefer the portrait unless the user asks for a wordmark.
