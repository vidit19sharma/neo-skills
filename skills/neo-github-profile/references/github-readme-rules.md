# GitHub README rules

## Sanitizer

- Kept: `<img>`, `<picture>`, `<source>`, `<a>`, `<table>`, `<p align>`, `<h3>`, `<br>`, `<details>`, `width`/`height` attributes.
- Stripped: `<script>`, `<style>`, inline `style=`, event handlers, `<iframe>`, most `class` and `id` use.
- All motion must live inside SVG files embedded with `<img>`.

## Theming

Every self-rendered asset (hero, ASCII, neofetch, heatmap, monthly) needs both sources; a bare dark `<img>` stays dark in light mode.

Light cards need a tinted body + titlebar; pure white on white disappears.

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/hero.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/hero-light.svg">
  <img src="assets/hero.svg" width="846" alt="…">
</picture>
```

## Mobile stacking (verified 2026-11-29)

- `<source media>` survives the sanitizer verbatim, including `(max-width: 600px)` and compound queries, and the browser picks by viewport. Use it to swap a side-by-side row for a stacked composite (`compose-row.mjs`). The profile README column is only 308 px wide on a 390 px phone.
- GitHub wraps every `<picture>` in `<themed-picture>`. For users with a forced GitHub theme it overwrites any source whose media matches `(prefers-color-scheme: light|dark)` with an always-true query, which drops `and (max-width…)` and shows the mobile asset on desktop. The match needs the space after the colon, so compound sources must be written `(prefers-color-scheme:dark) and (max-width: 600px)`. Trade-off: on mobile those follow the OS scheme, not a forced GitHub theme.
- Nested `<image href="other.svg">` never loads inside an `<img>` SVG. Composites must inline children as nested `<svg>` with namespaced ids, CSS and keyframes.
- `<source width>` survives too, but it does not free table columns: a `<td width>` keeps its share, so About text next to the ASCII portrait stays ~182 px wide at 390 whatever the image size.
- Text-size budget: rendered px = font px × 308 / composite width. Keep mobile composites ≤ 300 wide (the heatmap uses `--compact`, two 27-week bands).
- Adjacent `<a><picture>` cards wrap by width — no whitespace between anchors; verified 2026-11-29. README column measured at **846 px** (1280 viewport) and **308 px** (390 viewport): two `width="423"` cards share one line at 1280 (same `top`), one per line at 390. The sanitizer wraps each `<picture>` in `<themed-picture>` and keeps the anchors inline inside one `<p>`.
- A `width` on `<img>` caps the rendered size only after `max-width:100%`: a 300-wide `-sm` source under `<img width="423">` stretches to the 308 column. `<source … width="300">` on the mobile sources keeps it at 300.

## Images and animation

- Images go through the camo proxy, which caches. Repo-relative paths update on commit.
- SVG SMIL and internal CSS animations play inside `<img>`. External fonts and scripts inside the SVG don't load; embed or use system fonts.
- SVG in `<img>` is sandboxed: no JS, no interaction (hover/click), no external requests. Only the internal `<style>`, CSS keyframes and SMIL run.
- CSS can't change text content. Count-ups need SMIL `<set>`/`<animate>` switching discrete `<text>` elements (see `render-activity.mjs`), or a static final value.
- Web fonts: no Google Fonts. Subset (`pyftsubset font.ttf --text-file=chars.txt --flavor=woff`) and embed as a base64 WOFF data URI. Check the font's internal name table; file names lie about italic/regular. The skill uses system mono, so this only matters for non-terminal designs.

## Layout quirks

- Tables always render cell borders. Plan for them.
- `<h1>`/`<h2>` draw underline rules. Use `<h3>`.

## Data and tokens

- Default `GITHUB_TOKEN` can't read your full `contributionsCollection`. Use a PAT with `read:user` stored as a repo secret.
- Private contributions only count if the user enables "Include private contributions" in profile settings.
- Daily counts don't sum to `totalContributions` (restricted contributions). Scale count-up animations to the total.
- Square-root any bar or column height so one huge day doesn't flatten the rest.

## Workflows

- Commit messages from the refresh Action include `[skip ci]` to avoid loops.
- Platane/snk needs its own workflow and an `output` branch.

## Pins

No write API. The user must pin repos by hand.
