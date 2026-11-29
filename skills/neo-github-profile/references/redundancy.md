# Redundancy pass

Run after Build, before the mockup: `node <skill>/scripts/audit-redundancy.mjs --config profile.config.json`. It prints the table, the auto-resolutions and the questions; it never edits the config.

| Dataset | Tiles |
|---|---|
| Identity | hero, neofetch, About, ASCII |
| Contributions (last year) | heatmap, monthly, snake, GitHub's own graph under the README, terminal `split` strip |
| Languages | neofetch bar, stack icons |
| Projects | project cards, pinned repos |
| Terminal link | About bullet, footer, CTA/`split` card, stack-icon link |

## Rules

1. **Twice at most.** A dataset may appear at most twice on the page. GitHub's native graph and pins always count as one each; they cannot be removed.
2. **Strict subsets resolve without asking.**
   - snake ⊂ monthly → `sections.snake: false`
   - heatmap vs monthly → keep one, default monthly (`sections.heatmap: false`)
   - `split` replay pane ⊂ neofetch + monthly → `terminal_variant: "cta"` (needs the heatmap off; it takes the heatmap's slot)
3. **Both unique → ask.** One grill-me-style question per remaining overlap, with a recommended default, a "keep all" option and a "combine" option where a composite exists (neofetch + CTA in one row). Portrait (ASCII) and prose (About) count as unique even though they sit under Identity.
4. **Record.** Write the answers into `profile.config.json` (`sections`, `terminal_variant`), rebuild, and list each decision in the mockup message ("dropped snake: subset of monthly").

Tiles marked `fixed` (About bullet, stack-icon link) have no toggle; they count but are not offered for removal.
