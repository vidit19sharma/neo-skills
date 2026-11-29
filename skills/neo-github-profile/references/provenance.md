# Provenance

Where each choice came from. Aviva Shishta's posts: [1](https://www.avivashishta.com/blog/build-animated-github-profile-readme) · [2](https://www.avivashishta.com/blog/3d-ascii-wordmark-svg-github-readme) · [3](https://www.avivashishta.com/blog/animate-github-contribution-graph-portfolio) · [4](https://www.avivashishta.com/blog/github-profile-readme-animated-svg-cards).

| Choice | Source | Why |
|---|---|---|
| Animation lives in SVG (CSS/SMIL), shown via `<img>` | Post 1 | GitHub strips JS and inline styles; SVG survives |
| GraphQL `contributionLevel`, not scraping | Post 3 + ours | Real GitHub shades, no invented buckets |
| Daily Action, `[skip ci]`, `concurrency` | Post 1 + our race incident | Fresh data; dispatch and push runs both auto-committed |
| One `<text>` per row, `xml:space`, `textLength` | Post 1 (`make_ascii_svg.py`) | Locks ASCII columns across fonts |
| SMIL `<set>` count-up | Post 4 | CSS cannot change text content |
| Site canvas: IO/RO, DPR cap, `t=Infinity` when hidden | Post 3 | No work off-screen, sharp on retina |
| No web fonts in SVG unless embedded | Post 4 | `<img>` SVGs cannot load external fonts |
| 3D ASCII wordmark not adopted | Post 2 | 38 KB, and he removed it himself |
| Session hero | User, after two rejected rounds | Masthead and Undergrowth read as templates |
| Project cards: thumbnail + outcome + tags | User | "Minimal" cards were rejected |
| Mascot frames, line-by-line typewriter | User request | Personality, readable motion |
| Square heatmap over glyph | User pick | Matches GitHub's own graph |
| Primer light over warm/cool | User pick | Blends with GitHub chrome |
| Pages terminal + `?cmd=` deep links | User | Interactive proof beyond the README |
| Light cards tinted + titlebar | Research: Solarized, Latte, Primer surfaces | White cards vanish; `#39d353` is 1.98:1 on white |
| Hosted stats dropped | Launch day: 503 | Committed SVGs never go down |
| Terminal CTA card (split default) | Ours | Proof (real strip, real `help`) beside one big action; motion settles |
| Redundancy pass + light demo shots | user review of v1.3 | heatmap/terminal-replay duplication and dark-only portfolio thumb were caught by the user, not the skill |
