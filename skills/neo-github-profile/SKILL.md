---
name: neo-github-profile
description: "Use when the user mentions a GitHub profile README, their GitHub profile, an animated README, a contribution graph or heatmap, a neofetch card, an ASCII portrait, pinned repos, a profile audit, or asks to make their GitHub look professional."
allowed-tools: [Read, Write, Edit, Bash, Glob, Grep, AskUserQuestion]
---

# Neo GitHub Profile

Turns a GitHub login into an animated profile README from live data. Principle: **real data, repo-committed assets, mockup before ship**.

## Prerequisites

`gh auth status` OK, Node ≥ 18, `python3` (Pillow optional), `npx playwright` (optional, screenshots).

`<skill>` = this skill's path. Omit `--out`: defaults match `build-readme.mjs`.

## Process

1. **Audit.** `node <skill>/scripts/audit.mjs --user <login>` then `node <skill>/scripts/fetch-contributions.mjs --user <login>`. See `references/audit.md`.
2. **Interview.** REQUIRED SUB-SKILL: grill-me style, one question at a time, each with a recommended default; tree in `references/interview.md`. Ask for ASCII frames (mascot, logo, photo; else avatar, GitHub mark or wordmark). Fill `profile.config.json` from `<skill>/templates/profile.config.example.json`.
3. **Selftest.** Run `node <skill>/scripts/selftest.mjs` once per machine.
4. **Build assets.** Direction: `references/design-directions.md`.
   ```bash
   C="--config profile.config.json" D="--data data/github.json" A="--audit data/audit.json"
   LIGHT=$(node -p 'require("./profile.config.json").light_theme||"light"')
   for t in dark "$LIGHT"; do   # theme dark: skip light
     node <skill>/scripts/render-neofetch.mjs $C $D $A --theme $t
     node <skill>/scripts/render-heatmap.mjs $D --theme $t
     python3 <skill>/scripts/render-ascii.py $C --theme $t
     node <skill>/scripts/render-terminal.mjs $C $D --theme $t   # links.terminal set; heatmap off: --variant cta, plus --compact
     node <skill>/scripts/render-shots.mjs $C --theme $t   # one-time; dark run shoots demos light+dark
     for x in "" --compact; do   # mobile -sm twin
       node <skill>/scripts/render-hero.mjs $C --theme $t $x
       node <skill>/scripts/render-activity.mjs $D --theme $t $x
       node <skill>/scripts/render-about.mjs $C $D $A --theme $t $x
       node <skill>/scripts/render-cards.mjs $C $A --theme $t $x
     done
   done
   ```
   Mobile stack (default on): run the `templates/refresh.yml` compose steps. Every row is images; tables never stack.
5. **Redundancy pass.** `audit-redundancy.mjs`; apply auto-resolutions, ask the rest one at a time (`references/redundancy.md`).
6. **Mockup.**
   ```bash
   node <skill>/scripts/build-readme.mjs $C $D $A
   node <skill>/scripts/build-mock.mjs $C $A --screenshot mock.png --delay 8
   ```
   Show it settled and mid-animation (`--delay 1.5`); iterate until approved. Load `impeccable` (+ `ui-ux-pro-max`) before designing any tile or theme; rounds without them were rejected.
7. **Recommend.** Give tiered advice using `references/recommendations.md`.
8. **Ship.** **HARD GATE: never write to GitHub until the user says yes to a mockup they have seen.** Commit `README.md`, `profile.config.json`, `assets/`, `data/`, `scripts/`, `.github/workflows/` to `<user>/<user>`; not `frames/` or `mock.*`. No SSH keys? Push over HTTPS (`gh auth setup-git`). Run `refresh.yml` once; confirm green. Bio: `gh api -X PATCH /user -f bio="..."` only with explicit consent. Pins have no write API; tell the user what to pin.
9. **Pages terminal (optional).** Last interview question; only after step 8 is live (it reads its data): `references/site.md`. Same HARD GATE: show `site/index.html` locally first.

Sanitizer details: `references/github-readme-rules.md`; rationale: `references/provenance.md`.

## Quick reference

| Artifact | Script | Key flags | Output |
|---|---|---|---|
| Audit, contributions | `audit.mjs`, `fetch-contributions.mjs` | `--user` | `data/audit.json`, `data/github.json` |
| Heatmap | `render-heatmap.mjs` | `--data --style square\|glyph --theme --prompt --compact` | `assets/heatmap[-glyph]-<dark\|light>.svg` |
| Mobile stack | `compose-row.mjs` | `--layout row\|stack --fit 846 --out` | `assets/row-{stats,about}[-stack][-light].svg` |
| Palettes | `scripts/_palettes.json` | `--theme dark\|light\|light-warm\|light-cool`; any light writes `-light`; `--static` = no motion | config `light_theme` |
| Monthly card | `render-activity.mjs` | `--data --theme --prompt --compact` | `assets/activity[-sm][-light].svg` |
| About tile | `render-about.mjs` | `--config --data --audit --theme --compact` | `assets/about[-sm][-light].svg` |
| Project cards | `render-cards.mjs` | `--config --audit --theme --compact --only`; config `card_link` | `assets/cards/<repo>[-sm][-light].svg` |
| Terminal CTA | `render-terminal.mjs` | `--config --data --variant split\|marquee\|cta --compact --theme` | `assets/terminal[-sm][-light].svg` |
| ASCII portrait | `render-ascii.py` | `--config` (or PNGs) `--theme` `--cols --rows --row --hold` | `assets/ascii-portrait[-light].svg` |
| Hero | `render-hero.mjs` | `--config --template session\|masthead --theme --compact` | `assets/hero[-sm][-light].svg` |
| Neofetch card | `render-neofetch.mjs` | `--config --data --audit --theme` | `assets/neofetch[-light].svg` |
| Project thumbnails | `render-shots.mjs` | `--config --theme --plan`; config `shot_light` | `assets/shots/<repo>[-light].(png\|svg)` |
| Redundancy | `audit-redundancy.mjs` | `--config` | table + questions |
| README | `build-readme.mjs` | `--config --data --audit` | `README.md` |
| Activity block | `update-activity.mjs` | `--user --readme` | edits `README.md` |
| Mockup | `build-mock.mjs` | `--screenshot --delay --color-scheme` | `mock.html` |
| Terminal site | `build-site.mjs` | `references/site.md` | `site/index.html` |
| Daily refresh | `templates/refresh.yml` | cron, `[skip ci]` | `.github/workflows/` |

## Common mistakes

- Bare `<img>` on GitHub links to itself; wrap icon rows.
- Project cards need a thumbnail, outcome line, tags and links; "minimal" cards get rejected.
- Hosted stat widgets 402 or go down; commit SVGs instead.
- `<h1>`/`<h2>` add underline rules; use `<h3>`.
- Inline `style=` is stripped.
- GitHub tables always draw cell borders; design with them.
- Compound `<source media>`: write `(prefers-color-scheme:dark) and (max-width: 600px)` unspaced; GitHub rewrites the spaced form.
- Heatmap colors come from `contributionLevel`, never invented buckets.
- A "0 day streak" looks bad; show the longest.
- Photos render fine at 66×48; flat mascots need edge sampling (default).
- Animated SVGs need a `prefers-reduced-motion` fallback.
- HTML `<pre>` lacks SVG's `textLength`/`xml:space`: measure the font and lock the cell aspect.
- The site reads committed JSON via raw.githubusercontent.com, never the GitHub API (no tokens or rate limits).
- Playwright MCP blocks `file://` (serve with `python3 -m http.server`) and defaults to light; with `theme: both`, screenshot both schemes (`--color-scheme`).
- Case-insensitive macOS + legacy `Assets/`: `git add` stores new `assets/` files under the old name, breaking links. Stage lowercase paths (`git update-index --add --cacheinfo`) or rename first.
- Shoot every `demo` light and dark; force the site's theme (`localStorage`/toggle) when it ignores `prefers-color-scheme`.
- One dataset, many tiles: contributions showed four times (heatmap, monthly, snake, GitHub's graph); the terminal card replayed neofetch. Run the redundancy pass before the mockup.
- Verify on github.com after shipping: hosted widgets fail; skillicons renders unknown ids blank.

## Red flags

- Pushing to `<user>/<user>` without an approved mockup
- Changing the bio without asking
- Any fake or placeholder number in an asset
- More than one looping animation per asset
- Adding a hosted widget "just for now"
