#!/usr/bin/env node
// Offline self-test: synthetic data → every renderer → XML/HTML validation. No gh, no network.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SKILL, TEMPLATES, PALETTES } from "./_lib.mjs";
import { aboutBullets } from "./_about.mjs";

if (process.argv.includes("--help")) { console.log("Usage: node selftest.mjs   (offline; writes to $TMPDIR/neo-github-profile-selftest/)"); process.exit(0); }
const T = join(tmpdir(), "neo-github-profile-selftest");
rmSync(T, { recursive: true, force: true });
mkdirSync(join(T, "data"), { recursive: true });

// Config: example, minus demo URLs so render-shots stays on the SVG path.
const cfg = JSON.parse(readFileSync(join(TEMPLATES, "profile.config.example.json"), "utf8"));
cfg.projects.forEach((p) => delete p.demo);
cfg.sections.snake = true; cfg.sections.stats = "hosted";
writeFileSync(join(T, "profile.config.json"), JSON.stringify(cfg, null, 2));

// Deterministic 365-day calendar (LCG seed 42), ending "today" = 2026-10-31.
let s = 42; const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const counts = Array.from({ length: 365 }, () => (rnd() < 0.35 ? 0 : Math.floor(rnd() ** 2 * 20)));
const lvl = (c) => (c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4);
writeFileSync(join(T, "data/github.json"), JSON.stringify({
  user: cfg.user, fetched: "2026-10-31T00:00:00Z", total: counts.reduce((x, y) => x + y, 0), start: "2025-11-01",
  counts, levels: counts.map(lvl).join(""), streak: { current: 3, longest: 11 }, best: { date: "2026-03-14", count: Math.max(...counts) },
  languages: [{ name: "TypeScript", color: "#3178c6", bytes: 7000, pct: 70 }, { name: "Go", color: "#00ADD8", bytes: 2000, pct: 20 }, { name: "Shell", color: null, bytes: 1000, pct: 10 }],
}));
writeFileSync(join(T, "data/audit.json"), JSON.stringify({
  fetched: "2026-10-31T00:00:00Z",
  user: { login: cfg.user, name: cfg.name, bio: null, location: "SF", blog: "github.blog", followers: 9, following: 3, public_repos: 8 },
  repos: [{ name: "Hello-World", description: "My first <repo>", language: "Ruby", stargazers_count: 42, fork: false, topics: [] },
    { name: "linguist", description: null, language: "Ruby", stargazers_count: 7, fork: false, archived: false, topics: [], pushed_at: "2026-09-02T00:00:00Z" }],
  pinned: [], profile_repo: false, readme: null, readme_updated: null, workflows: [], gaps: ["no profile repo"],
  events: [
    { type: "PushEvent", repo: "octocat/Hello-World", commits: 2 }, { type: "PushEvent", repo: "octocat/Hello-World", commits: 3 },
    { type: "PullRequestEvent", repo: "a/c", action: "opened", title: null }, { type: "ReleaseEvent", repo: "octocat/linguist", title: "v1.0" },
    { type: "CreateEvent", repo: "octocat/new", ref_type: "repository" }, { type: "IssuesEvent", repo: "a/b", action: "opened", title: "Bug & \"quotes\"" },
  ],
}));

const results = [];
const run = (label, script, argv) => {
  try { execFileSync(process.execPath, [join(SKILL, "scripts", script), ...argv], { cwd: T, stdio: "pipe", env: { ...process.env, NGP_OFFLINE: "1" } }); return true; }
  catch (e) { results.push([label, false, String(e.stderr || e.message).trim().split("\n").slice(-3).join(" | ")]); return false; }
};
const artifacts = [];
const out = (label, script, argv, file) => { if (run(label, script, argv)) artifacts.push([label, file]); };

for (const style of ["square", "glyph"]) for (const theme of ["dark", "light"]) {
  const f = `assets/${style === "glyph" ? "heatmap-glyph" : "heatmap"}-${theme}.svg`;
  out(`heatmap ${style}/${theme}`, "render-heatmap.mjs", ["--data", "data/github.json", "--style", style, "--theme", theme, "--prompt", "mona & co@github", "--out", f], f);
}
out("hero session (default --out)", "render-hero.mjs", ["--config", "profile.config.json"], "assets/hero.svg");
out("hero session light", "render-hero.mjs", ["--config", "profile.config.json", "--theme", "light"], "assets/hero-light.svg");
out("hero masthead", "render-hero.mjs", ["--config", "profile.config.json", "--template", "masthead", "--out", "assets/hero-masthead.svg"], "assets/hero-masthead.svg");
out("neofetch (default --out)", "render-neofetch.mjs", ["--config", "profile.config.json", "--data", "data/github.json"], "assets/neofetch.svg");
out("neofetch light", "render-neofetch.mjs", ["--config", "profile.config.json", "--data", "data/github.json", "--theme", "light"], "assets/neofetch-light.svg");
if (run("shots", "render-shots.mjs", ["--config", "profile.config.json", "--audit", "data/audit.json"]))
  for (const p of cfg.projects) artifacts.push([`shot ${p.repo}`, `assets/shots/${p.repo}.svg`]);
out("readme", "build-readme.mjs", ["--config", "profile.config.json", "--data", "data/github.json", "--audit", "data/audit.json"], "README.md");
out("mock", "build-mock.mjs", ["--config", "profile.config.json", "--audit", "data/audit.json"], "mock.html");
// ASCII via --config (needs python3 + Pillow): synthesize one transparent PNG frame.
const hasPIL = (() => { try { execFileSync("python3", ["-c", "import PIL"], { stdio: "ignore" }); return true; } catch { return false; } })();
if (hasPIL) {
  execFileSync("python3", ["-c", "from PIL import Image, ImageDraw\nim=Image.new('RGBA',(64,64),(0,0,0,0));ImageDraw.Draw(im).ellipse((8,8,56,56),fill=(200,200,200,255));im.save('frame.png')"], { cwd: T });
  writeFileSync(join(T, "profile.config.json"), JSON.stringify({ ...cfg, frames: ["frame.png"], ascii: { cols: 20, rows: 12, row: 0.05, hold: 1 } }));
  for (const th of ["dark", "light"]) {
    const f = th === "light" ? "assets/ascii-portrait-light.svg" : "assets/ascii-portrait.svg";
    try { execFileSync("python3", [join(SKILL, "scripts/render-ascii.py"), "--config", "profile.config.json", "--theme", th], { cwd: T, stdio: "pipe" }); artifacts.push([`ascii --config ${th}`, f]); }
    catch (e) { results.push([`ascii --config ${th}`, false, String(e.stderr || e.message).trim().split("\n").at(-1)]); }
  }
} else console.log("SKIP  ascii --config (Pillow not installed)");
out("site", "build-site.mjs", ["--config", "profile.config.json", "--data", "data/github.json", "--audit", "data/audit.json",
  ...(hasPIL ? ["--ascii", "assets/ascii-portrait.svg"] : []), "--out", "site/index.html"], "site/index.html");

// ASCII → site pipeline: frame shape, geometry, CSS/JS hooks, missing-source fallback, attr-less derive.
const site = (svg, html) => spawnSync(process.execPath, [join(SKILL, "scripts/build-site.mjs"), "--config", "profile.config.json", "--ascii", svg, "--out", html],
  { cwd: T, encoding: "utf8", env: { ...process.env, NGP_OFFLINE: "1" } });
const konst = (html, k) => { const m = readFileSync(join(T, html), "utf8").match(new RegExp(`const ${k}=(.*);\\n`)); return m ? JSON.parse(m[1]) : undefined; };
const check = (label, fn) => { let err; try { err = fn(); } catch (e) { err = e.message; } results.push([label, !err, err || "ok"]); };
if (hasPIL) {
  const svgPath = join(T, "assets/ascii-portrait.svg"), svg = readFileSync(svgPath, "utf8");
  const dattr = Object.fromEntries([...svg.match(/<svg\b[^>]*>/)[0].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, +v]));
  check("ascii frames", () => {
    const F = konst("site/index.html", "FRAMES"), A = konst("site/index.html", "ASCII");
    if (!F?.length || F.length !== dattr.frames) return `frames ${F?.length} != data-frames ${dattr.frames}`;
    if (!F.every((f) => f.length === A.rows && f.every((l) => l.length === A.cols))) return "ragged frame rows";
    if (!F.flat().some((l) => /^ +\S/.test(l))) return "indentation lost (no row starts with space)";
    const want = { cols: dattr.cols, rows: dattr.rows, cellW: dattr["cell-w"], cellH: dattr["cell-h"] };
    return JSON.stringify(A) === JSON.stringify(want) ? null : `ASCII ${JSON.stringify(A)} != data-* ${JSON.stringify(want)}`;
  });
  check("ascii derive (no data-*)", () => {
    writeFileSync(join(T, "bare.svg"), svg.replace(/\sdata-[\w-]+="[^"]*"/g, ""));
    const r = site("bare.svg", "site/bare.html"); if (r.status) return r.stderr.trim();
    const A = konst("site/bare.html", "ASCII"), want = { cols: dattr.cols, rows: dattr.rows, cellW: dattr["cell-w"], cellH: dattr["cell-h"] };
    const bad = Object.keys(want).filter((k) => !A || Math.abs(A[k] - want[k]) > want[k] * 0.01);
    return bad.length ? `derived ${JSON.stringify(A)} vs ${JSON.stringify(want)}` : null;
  });
}
check("site mascot hooks", () => {
  const x = readFileSync(join(T, "site/index.html"), "utf8");
  return !/\.asc\{[^}]*white-space:pre[;}]/.test(x) ? ".asc lacks white-space:pre" : !x.includes("const ASCII=") ? "no ASCII constant" : !x.includes("fitAscii") ? "no fitAscii" : null;
});
check("site missing --ascii", () => {
  const r = site("nope/missing.svg", "site/noascii.html");
  if (r.status) return `exit ${r.status}`;
  if (!r.stderr.includes("warn: no ascii frames from nope/missing.svg; mascot disabled")) return "no warning";
  return JSON.stringify(konst("site/noascii.html", "FRAMES")) === "[]" ? null : "FRAMES not []";
});

// Light palettes: same content as dark, own data-theme, tinted card, readable green.
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const txt = (f) => readFileSync(join(T, f), "utf8");
const asciiRows = (x) => [...x.matchAll(/<text class="k[^>]*>(.*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const nfLabels = (x) => [...x.matchAll(/<text x="16" y="\d+" fill="[^"]+">(\w+)<\/text>/g)].map((m) => m[1]);
for (const name of Object.keys(PALETTES).filter((n) => n !== "dark")) {
  check(`light palette ${name}`, () => {
    const K = PALETTES[name], d = join("assets", name);
    const r = [
      run(`hero ${name}`, "render-hero.mjs", ["--config", "profile.config.json", "--theme", name, "--out", `${d}/hero-light.svg`]),
      run(`neofetch ${name}`, "render-neofetch.mjs", ["--config", "profile.config.json", "--data", "data/github.json", "--theme", name, "--out", `${d}/neofetch-light.svg`]),
      run(`heatmap ${name}`, "render-heatmap.mjs", ["--data", "data/github.json", "--theme", name, "--out", `${d}/heatmap-light.svg`]),
    ];
    if (r.includes(false)) return "render failed";
    const files = ["hero", "neofetch", "heatmap"].map((n) => `${d}/${n}-light.svg`);
    if (hasPIL) { execFileSync("python3", [join(SKILL, "scripts/render-ascii.py"), "--config", "profile.config.json", "--theme", name, "--out", `${d}/ascii-portrait-light.svg`], { cwd: T, stdio: "pipe" }); files.push(`${d}/ascii-portrait-light.svg`); }
    for (const f of files) artifacts.push([`${name} ${f.split("/").pop()}`, f]);
    const bad = files.find((f) => !txt(f).match(/<svg\b[^>]*>/)[0].includes(`data-theme="${name}"`));
    if (bad) return `${bad}: no data-theme="${name}"`;
    if (hasPIL && JSON.stringify(asciiRows(txt(`${d}/ascii-portrait-light.svg`))) !== JSON.stringify(asciiRows(txt("assets/ascii-portrait.svg")))) return "ascii rows differ from dark";
    const nl = nfLabels(txt(`${d}/neofetch-light.svg`));
    if (!nl.length || JSON.stringify(nl) !== JSON.stringify(nfLabels(txt("assets/neofetch.svg")))) return `neofetch labels differ: ${nl}`;
    if (K.card.toLowerCase() === "#ffffff") return "card is pure white";
    const cr = ratio(K.ac, K.card);
    return cr < 4.5 ? `ac on card ${cr.toFixed(2)}:1 < 4.5` : null;
  });
}
check("neofetch languages", () => {
  const x = readFileSync(join(T, "assets/neofetch.svg"), "utf8");
  return !x.includes(">Languages<") ? "no Languages row" : !["TypeScript", "Go", "Shell"].every((n) => x.includes(n)) ? "missing language names" :
    /width="18" height="10"/.test(x) ? "colour-swatch row still present" : !x.includes("#89e051") ? "null color not filled from table" : null;
});
check("neofetch audit fallback", () => {
  const d = JSON.parse(readFileSync(join(T, "data/github.json"), "utf8")); delete d.languages;
  writeFileSync(join(T, "data/nolang.json"), JSON.stringify(d));
  if (!run("neofetch fallback", "render-neofetch.mjs", ["--config", "profile.config.json", "--data", "data/nolang.json", "--audit", "data/audit.json", "--out", "assets/nf-fb.svg"])) return "render failed";
  return readFileSync(join(T, "assets/nf-fb.svg"), "utf8").includes("Ruby") ? null : "no Ruby from audit primary languages";
});
check("readme pictures + stack link", () => {
  const md = readFileSync(join(T, "README.md"), "utf8");
  const miss = ["hero", "ascii-portrait", "neofetch"].filter((n) => !md.includes(`<source media="(prefers-color-scheme: light)" srcset="assets/${n}-light.svg">`));
  return miss.length ? `no <picture> for ${miss}` : !/<a href="#-tech-stack"><img src="https:\/\/skillicons\.dev/.test(md) ? "stack image not wrapped in <a>" : null;
});
check("readme links.terminal", () => {
  const c = JSON.parse(readFileSync(join(T, "profile.config.json"), "utf8")); c.links.terminal = "https://octocat.github.io/";
  writeFileSync(join(T, "term.config.json"), JSON.stringify(c));
  if (!run("readme terminal", "build-readme.mjs", ["--config", "term.config.json", "--data", "data/github.json", "--out", "README-term.md"])) return "build failed";
  const md = readFileSync(join(T, "README-term.md"), "utf8");
  return !md.includes('<a href="https://octocat.github.io/?cmd=stack"><img') ? "stack not linked to ?cmd=stack" :
    !md.includes('⌨️ Try the interactive terminal → <a href="https://octocat.github.io">octocat.github.io</a></li>\n</ul>') ? "about bullet missing/not last" :
    !md.includes('<a href="https://octocat.github.io">live terminal</a>') ? "footer link missing" : null;
});
// Monthly activity card: every palette, 12 month labels, best month highlighted, count-up lands on data.total.
const D = JSON.parse(readFileSync(join(T, "data/github.json"), "utf8"));
for (const name of Object.keys(PALETTES)) check(`activity ${name}`, () => {
  const f = `assets/activity-${name}.svg`;
  if (!run(`activity ${name}`, "render-activity.mjs", ["--data", "data/github.json", "--theme", name, "--out", f])) return "render failed";
  artifacts.push([`activity ${name} svg`, f]);
  const x = txt(f), K = PALETTES[name], months = [...x.matchAll(/<text x="[\d.]+" y="166" fill="([^"]+)">(\w{3})<\/text>/g)];
  if (!x.match(/<svg\b[^>]*>/)[0].includes(`data-theme="${name}"`)) return "no data-theme";
  if (months.length !== 12) return `${months.length} month labels`;
  if (months.at(-1)[2] !== "Oct" || months[0][2] !== "Nov") return `months ${months[0][2]}..${months.at(-1)[2]}`;
  if (months.filter((m) => m[1] === K.ac2).length !== 1) return "best month not highlighted once";
  if (x.match(/<text class="z"[^>]*>(?:<set[^>]*\/>)?(\d+)<\/text>/)?.[1] !== String(D.total)) return "final count != data.total";
  return Buffer.byteLength(x) >= 12 * 1024 ? "activity >= 12 KB" : null;
});

// --static: zero animation, same visible text as the animated render.
const BANNED = /<animate|<set |@keyframes|animation:|clip-path:inset/;
const texts = (x) => [...x.matchAll(/<text\b(?![^>]*class="n")[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const k0Rows = (x) => [...x.matchAll(/<text class="k k0"[^>]*>(.*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const staticRows = (x) => [...x.matchAll(/<text x="6"[^>]*textLength[^>]*>(.*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const statics = [
  ["hero", "render-hero.mjs", ["--config", "profile.config.json"], null],
  ["masthead", "render-hero.mjs", ["--config", "profile.config.json", "--template", "masthead"], null],
  ["neofetch", "render-neofetch.mjs", ["--config", "profile.config.json", "--data", "data/github.json"], texts],
  ["heatmap", "render-heatmap.mjs", ["--data", "data/github.json"], null],
  ["heatmap glyph", "render-heatmap.mjs", ["--data", "data/github.json", "--style", "glyph"], null],
  ["activity", "render-activity.mjs", ["--data", "data/github.json"], texts],
];
for (const [label, script, argv, rows] of statics) check(`static ${label}`, () => {
  const a = `assets/st-${label.replace(" ", "-")}.svg`, s = a.replace(".svg", "-static.svg");
  if (!run(`anim ${label}`, script, [...argv, "--out", a]) || !run(`static ${label}`, script, [...argv, "--static", "--out", s])) return "render failed";
  artifacts.push([`static ${label} svg`, s]);
  const m = txt(s).match(BANNED);
  if (m) return `static output contains ${m[0]}`;
  return rows && JSON.stringify(rows(txt(s))) !== JSON.stringify(rows(txt(a))) ? "visible text differs from animated" : null;
});
if (hasPIL) check("static ascii", () => {
  execFileSync("python3", [join(SKILL, "scripts/render-ascii.py"), "--config", "profile.config.json", "--static", "--out", "assets/ascii-static.svg"], { cwd: T, stdio: "pipe" });
  artifacts.push(["static ascii svg", "assets/ascii-static.svg"]);
  const x = txt("assets/ascii-static.svg"), m = x.match(BANNED), r = staticRows(x);
  return m ? `static output contains ${m[0]}` : !r.length || JSON.stringify(r) !== JSON.stringify(k0Rows(txt("assets/ascii-portrait.svg"))) ? "rows differ from frame 0" : null;
});

check("readme monthly toggle", () => {
  const pic = '<source media="(prefers-color-scheme: light)" srcset="assets/activity-light.svg">';
  if (!txt("README.md").includes(pic)) return "no activity <picture> with sections.monthly default";
  const c = JSON.parse(txt("profile.config.json")); c.sections.monthly = false;
  writeFileSync(join(T, "nomonthly.config.json"), JSON.stringify(c));
  if (!run("readme nomonthly", "build-readme.mjs", ["--config", "nomonthly.config.json", "--data", "data/github.json", "--out", "README-nm.md"])) return "build failed";
  return txt("README-nm.md").includes("assets/activity") ? "activity present with monthly:false" : null;
});
// Terminal CTA card: both variants × every palette, static variant, README wiring.
const tcfg = JSON.parse(txt("profile.config.json")); tcfg.links.terminal = "https://octocat.github.io/";
writeFileSync(join(T, "tcta.config.json"), JSON.stringify(tcfg));
const TA = ["--config", "tcta.config.json", "--data", "data/github.json"];
for (const v of ["split", "marquee"]) {
  for (const name of Object.keys(PALETTES)) check(`terminal ${v} ${name}`, () => {
    const f = `assets/terminal-${v}-${name}.svg`;
    if (!run(`terminal ${v} ${name}`, "render-terminal.mjs", [...TA, "--variant", v, "--theme", name, "--out", f])) return "render failed";
    artifacts.push([`terminal ${v} ${name} svg`, f]);
    const x = txt(f), root = x.match(/<svg\b[^>]*>/)[0];
    if (!root.includes(`data-theme="${name}"`) || !root.includes(`data-variant="${v}"`)) return "no data-theme/data-variant";
    const miss = ["help", "whoami", "projects", "contributions", "mascot", "matrix", "octocat.github.io", "Open the interactive terminal"].filter((k) => !x.includes(k));
    return miss.length ? `missing ${miss}` : Buffer.byteLength(x) >= 16 * 1024 ? "terminal >= 16 KB" : null;
  });
  check(`static terminal ${v}`, () => {
    const s = `assets/terminal-${v}-static.svg`;
    if (!run(`static terminal ${v}`, "render-terminal.mjs", [...TA, "--variant", v, "--static", "--out", s])) return "render failed";
    artifacts.push([`static terminal ${v} svg`, s]);
    const m = txt(s).match(BANNED);
    return m ? `static output contains ${m[0]}` : null;
  });
}
check("readme terminal card", () => {
  if (txt("README.md").includes("assets/terminal")) return "card present without links.terminal";
  if (!run("readme tcta", "build-readme.mjs", ["--config", "tcta.config.json", "--data", "data/github.json", "--out", "README-tcta.md"])) return "build failed";
  const md = txt("README-tcta.md"), i = md.indexOf('<a href="https://octocat.github.io"><picture>');
  if (i < 0 || !md.includes('srcset="assets/terminal-light.svg"')) return "no <a href=terminal><picture> card";
  return !(md.indexOf("assets/activity.svg") < i && i < md.indexOf("Projects</h3>")) ? "card not between monthly and projects" : null;
});
check("terminal CMDS mirror site", () => {
  const site = readFileSync(join(TEMPLATES, "site.template.html"), "utf8"), r = readFileSync(join(SKILL, "scripts/render-terminal.mjs"), "utf8");
  const bad = [...r.match(/const CMDS = \[([\s\S]*?)\];/)[1].matchAll(/\["(\w+)", "([^"]+)"\]/g)].filter(([, c, d]) => !site.includes(`${c}: { d: "${d}"`)).map((m) => m[1]);
  return bad.length ? `descriptions differ from site: ${bad}` : null;
});
check("refresh.yml renders terminal", () => readFileSync(join(TEMPLATES, "refresh.yml"), "utf8").includes("render-terminal.mjs") ? null : "refresh.yml lacks render-terminal");
check("site canvas lifecycle", () => {
  const x = txt("site/index.html"), miss = ["IntersectionObserver", "ResizeObserver", "Math.min(2", "threshold: 0.4", "Infinity"].filter((k) => !x.includes(k));
  return miss.length ? `missing ${miss}` : null;
});
check("refresh.yml renders activity", () => {
  const y = readFileSync(join(TEMPLATES, "refresh.yml"), "utf8");
  return ["render-activity.mjs", "assets/activity.svg", "assets/activity-light.svg"].every((k) => y.includes(k)) ? null : "refresh.yml lacks render-activity";
});
check("site ?cmd= handler", () => {
  const x = readFileSync(join(T, "site/index.html"), "utf8");
  return /URLSearchParams\(location\.search\)\.get\("cmd"\)/.test(x) && /C\[dk\]\.hide/.test(x) ? null : "no validated cmd param handler";
});

// About: the hero already prints the tagline, so About repeats it only when the hero is off; data line from audit.
const aboutOf = (md) => md.slice(md.indexOf("👾 About"), md.indexOf("</ul>"));
check("readme about vs hero", () => {
  const on = aboutOf(txt("README.md"));
  if (on.includes(cfg.tagline) || on.includes(cfg.bio)) return "About repeats tagline/bio with hero on";
  if (!on.includes("📦 8 public repos · TypeScript, Go, Shell")) return "no audit data line";
  const c = JSON.parse(txt("profile.config.json")); c.sections.hero = "none";
  writeFileSync(join(T, "nohero.config.json"), JSON.stringify(c));
  if (!run("readme nohero", "build-readme.mjs", ["--config", "nohero.config.json", "--data", "data/github.json", "--audit", "data/audit.json", "--out", "README-nh.md"])) return "build failed";
  return aboutOf(txt("README-nh.md")).includes(`🌱 ${cfg.tagline}`) ? null : "tagline missing from About with hero none";
});
// Light thumbs: SVG thumbs get a -light twin; PNG thumbs stay one plain <img>; dark thumbs untouched.
check("shots light + readme", () => {
  const p0 = cfg.projects[0].repo, p1 = cfg.projects[1].repo, dark = txt(`assets/shots/${p0}.svg`);
  if (!run("shots light", "render-shots.mjs", ["--config", "profile.config.json", "--audit", "data/audit.json", "--theme", "light"])) return "render failed";
  for (const p of cfg.projects) artifacts.push([`shot ${p.repo} light`, `assets/shots/${p.repo}-light.svg`]);
  if (txt(`assets/shots/${p0}.svg`) !== dark) return "dark thumb changed";
  if (!txt(`assets/shots/${p0}-light.svg`).match(/<svg\b[^>]*>/)[0].includes('data-theme="light"')) return "light thumb lacks data-theme";
  writeFileSync(join(T, `assets/shots/${p1}.png`), "png");
  const ok = run("readme png", "build-readme.mjs", ["--config", "profile.config.json", "--audit", "data/audit.json", "--out", "README-png.md"]);
  rmSync(join(T, `assets/shots/${p1}.png`));
  if (!ok) return "build failed";
  const md = txt("README-png.md");
  if (!md.includes(`<source media="(prefers-color-scheme: light)" srcset="assets/shots/${p0}-light.svg"><img src="assets/shots/${p0}.svg"`)) return "no <picture> for SVG thumb";
  return md.includes(`"><img src="assets/shots/${p1}.png" width="400"`) && !md.includes(`${p1}-light`) ? null : "PNG thumb not a plain <img>";
});
// Light demo screenshots: <repo>-light.png → <picture>; --plan shows the theme-forcing tries; shot_light:false skips light.
check("png light shot + plan", () => {
  const p1 = cfg.projects[1].repo, d = join(T, "assets/shots");
  writeFileSync(join(d, `${p1}.png`), "png"); writeFileSync(join(d, `${p1}-light.png`), "png");
  const ok = run("readme png light", "build-readme.mjs", ["--config", "profile.config.json", "--out", "README-pngl.md"]);
  rmSync(join(d, `${p1}.png`)); rmSync(join(d, `${p1}-light.png`));
  if (!ok) return "build failed";
  if (!txt("README-pngl.md").includes(`<source media="(prefers-color-scheme: light)" srcset="assets/shots/${p1}-light.png"><img src="assets/shots/${p1}.png"`)) return "no <picture> for PNG + -light.png";
  const c = JSON.parse(txt("profile.config.json"));
  c.projects[0].demo = "https://example.com"; c.projects[1].demo = "https://example.org"; c.projects[1].shot_light = false;
  writeFileSync(join(T, "shots.config.json"), JSON.stringify(c));
  const r = spawnSync(process.execPath, [join(SKILL, "scripts/render-shots.mjs"), "--config", "shots.config.json", "--plan"], { cwd: T, encoding: "utf8" });
  if (r.status) return r.stderr.trim();
  const l = r.stdout.split("\n");
  if (!l.find((x) => x.startsWith(`${cfg.projects[0].repo}:`))?.includes("light [prefers-color-scheme, localStorage theme")) return "auto plan lacks localStorage tries";
  return l.find((x) => x.startsWith(`${p1}:`))?.includes("light skipped (shot_light:false)") ? null : "shot_light:false not skipped";
});
check("audit-redundancy", () => {
  const r = spawnSync(process.execPath, [join(SKILL, "scripts/audit-redundancy.mjs"), "--config", "profile.config.json"], { cwd: T, encoding: "utf8" });
  if (r.status) return `exit ${r.status}`;
  const miss = ["heatmap (auto-drop)", "monthly", "snake (auto-drop)", "GitHub graph (native)", '"sections.snake":false', '"sections.heatmap":false', "identity appears"].filter((k) => !r.stdout.includes(k));
  return miss.length ? `missing ${miss}` : null;
});
// Mobile stack: compact heatmap + composites (namespaced ids, both cards' text) + README <picture> wiring.
check("compose row + stack", () => {
  for (const th of ["dark", "light"])
    if (!run(`heatmap compact ${th}`, "render-heatmap.mjs", ["--data", "data/github.json", "--theme", th, "--compact", "--out", `assets/hm-sm-${th}.svg`])) return "compact render failed";
  const sm = txt("assets/hm-sm-dark.svg");
  if (!/^<svg[^>]*width="266"/.test(sm) || !["contributions", "streak", "best"].every((k) => sm.includes(`<text x="16" y=`) && sm.includes(k))) return "compact heatmap layout";
  const jobs = [["row", "row-stats.svg", "assets/neofetch.svg", "assets/heatmap-dark.svg"], ["stack", "row-stats-stack.svg", "assets/neofetch.svg", "assets/hm-sm-dark.svg"],
    ["row", "row-stats-light.svg", "assets/neofetch-light.svg", "assets/heatmap-light.svg"], ["stack", "row-stats-stack-light.svg", "assets/neofetch-light.svg", "assets/hm-sm-light.svg"],
    ["row", "dup.svg", "assets/neofetch.svg", "assets/neofetch-light.svg"]];
  for (const [l, o, x, y] of jobs) {
    if (!run(`compose ${o}`, "compose-row.mjs", ["--layout", l, "--out", `assets/${o}`, x, y])) return `compose ${o} failed`;
    artifacts.push([`compose ${o}`, `assets/${o}`]);
    const s = txt(`assets/${o}`), ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    if (new Set(ids).size !== ids.length) return `${o}: duplicate ids`;
    const dangling = [...s.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]).filter((i) => !ids.includes(i));
    if (dangling.length) return `${o}: dangling url(#${dangling[0]})`;
    if (!["whoami", o === "dup.svg" ? "neofetch — zsh" : "git contrib"].every((k) => s.includes(k))) return `${o}: child text missing`;
    const sels = [...s.matchAll(/<style>([^<]*)<\/style>/g)].flatMap((m) => [...m[1].replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "").replace(/@media[^{]*\{/g, "")
      .matchAll(/([^{}]+)\{/g)].flatMap((r) => r[1].split(",")));
    if (sels.some((x) => !/^\s*\.ngp\d+ /.test(x))) return `${o}: unscoped selector ${sels.find((x) => !/^\s*\.ngp\d+ /.test(x))}`;
  }
  const dim = (f) => txt(f).match(/<svg\b[^>]*width="([\d.]+)" height="([\d.]+)"/).slice(1).map(Number);
  const [nw, nh] = dim("assets/neofetch.svg"), [hw, hh] = dim("assets/hm-sm-dark.svg"), [W, H] = dim("assets/row-stats-stack.svg");
  if (W !== Math.max(nw, hw) || Math.abs(H - (nh + 16 + hh * (W / hw))) > 1) return `stack ${W}x${H} != scaled sum`;
  if (!run("compose fit", "compose-row.mjs", ["--fit", "846", "--out", "assets/row-fit.svg", "assets/neofetch.svg", "assets/heatmap-dark.svg"])) return "compose --fit failed";
  const [fw] = dim("assets/row-fit.svg"), fs = txt("assets/row-fit.svg");
  if (Math.abs(fw - 846) > 1 || !fs.includes('<g transform="scale(') || !["whoami", "git contrib"].every((k) => fs.includes(k))) return `--fit 846 gave width ${fw}`;
  if (!run("readme stack", "build-readme.mjs", ["--config", "profile.config.json", "--data", "data/github.json", "--out", "README-stack.md"])) return "build failed";
  const md = txt("README-stack.md");
  if (!md.includes('<source media="(prefers-color-scheme:dark) and (max-width: 600px)" srcset="assets/row-stats-stack.svg">') || md.includes("(prefers-color-scheme: dark) and")) return "no no-space compound stack source";
  if (md.includes('srcset="assets/neofetch.svg"')) return "neofetch table still present with stack";
  const c = JSON.parse(txt("profile.config.json")); c.sections.mobile_stack = false;
  writeFileSync(join(T, "nostack.config.json"), JSON.stringify(c));
  if (!run("readme nostack", "build-readme.mjs", ["--config", "nostack.config.json", "--data", "data/github.json", "--out", "README-ns.md"])) return "build failed";
  return txt("README-ns.md").includes("row-stats") ? "stack present with mobile_stack:false" : null;
});
// cta: CTA-only tile beside neofetch (heatmap off); compact twin for the stack; README placement + fallback.
const dimOf = (f) => txt(f).match(/<svg\b[^>]*width="([\d.]+)" height="([\d.]+)"/).slice(1).map(Number);
for (const th of ["dark", "light"]) for (const sm of [false, true]) check(`terminal cta ${th}${sm ? " compact" : ""}`, () => {
  const f = `assets/cta${sm ? "-sm" : ""}-${th}.svg`, sf = f.replace(".svg", "-static.svg"), xa = [...TA, "--variant", "cta", "--theme", th, ...(sm ? ["--compact"] : [])];
  if (!run(`cta ${f}`, "render-terminal.mjs", [...xa, "--out", f]) || !run(`cta static ${f}`, "render-terminal.mjs", [...xa, "--static", "--out", sf])) return "render failed";
  artifacts.push([`cta ${f}`, f], [`cta static ${sf}`, sf]);
  const x = txt(f), root = x.match(/<svg\b[^>]*>/)[0], [w, h] = dimOf(f);
  if (!root.includes('data-variant="cta"') || root.includes('data-compact="true"') !== sm) return "data-variant/data-compact";
  if (w !== (sm ? 300 : 470) || (!sm && h !== (th === "dark" ? 270 : 292)) || (sm && (h < 220 || h > 290))) return `size ${w}x${h}`;
  const miss = ["octocat.github.io", ...["help", "whoami", "projects", "contributions", "mascot", "matrix"].map((c) => `>${c}<`), cfg.handle_prompt, "Open the terminal →"].filter((k) => !x.includes(k));
  if (miss.length) return `missing ${miss}`;
  const m = txt(sf).match(BANNED);
  return m ? `static contains ${m[0]}` : Buffer.byteLength(x) >= 10 * 1024 ? "cta >= 10 KB" : texts(txt(sf)).join() !== texts(x).join() ? "static text differs" : null;
});
const ctaCfg = (name, heat, stack = true) => {
  const c = JSON.parse(txt("tcta.config.json")); c.terminal_variant = "cta"; c.sections.heatmap = heat; c.sections.mobile_stack = stack;
  writeFileSync(join(T, name), JSON.stringify(c));
  return spawnSync(process.execPath, [join(SKILL, "scripts/build-readme.mjs"), "--config", name, "--data", "data/github.json", "--out", name.replace(".config.json", ".md")], { cwd: T, encoding: "utf8", env: { ...process.env, NGP_OFFLINE: "1" } });
};
check("compose neofetch + cta", () => {
  for (const [l, o, b] of [["row", "row-cta.svg", "assets/cta-dark.svg"], ["stack", "row-cta-stack.svg", "assets/cta-sm-dark.svg"]]) {
    if (!run(`compose ${o}`, "compose-row.mjs", ["--layout", l, ...(l === "row" ? ["--fit", "846"] : []), "--out", `assets/${o}`, "assets/neofetch.svg", b])) return `compose ${o} failed`;
    artifacts.push([`compose ${o}`, `assets/${o}`]);
    const s = txt(`assets/${o}`), ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    if (new Set(ids).size !== ids.length) return `${o}: duplicate ids`;
    const sels = [...s.matchAll(/<style>([^<]*)<\/style>/g)].flatMap((m) => [...m[1].replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "").replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{/g)].flatMap((r) => r[1].split(",")));
    if (sels.some((x) => !/^\s*\.ngp\d+ /.test(x))) return `${o}: unscoped selector`;
    if (!["whoami", "Open the terminal", "ngp1-rise", "ngp1-blink"].every((k) => s.includes(k))) return `${o}: child text/keyframes missing`;
  }
  return Math.abs(dimOf("assets/row-cta.svg")[0] - 846) > 1 ? "row not fit to 846" : dimOf("assets/row-cta-stack.svg")[0] !== 300 ? "stack not 300 wide" : null;
});
check("readme cta beside neofetch", () => {
  const r = ctaCfg("cta.config.json", false);
  if (r.status) return r.stderr.trim();
  const md = txt("cta.md"), row = md.slice(md.indexOf("</table>"), md.indexOf("assets/activity.svg"));
  if (!row.includes('<a href="https://octocat.github.io" title="Open the interactive terminal"><picture>') || !row.includes("row-stats-stack.svg") || !row.includes('alt="neofetch card and link to the interactive terminal"')) return "no linked composite row";
  if (md.includes('width="846" alt="Open the interactive terminal') || /assets\/heatmap/.test(md)) return "full-width terminal or heatmap still present";
  if (ctaCfg("cta-ns.config.json", false, false).status) return "nostack build failed";
  const t = txt("cta-ns.md");
  return /<td width="300" valign="top"><picture>.*assets\/neofetch\.svg.*<\/td>\n<td width="470" valign="top"><a href="https:\/\/octocat\.github\.io" title="Open the interactive terminal"><picture>.*assets\/terminal-light\.svg/.test(t) && !t.includes("row-stats") ? null : "table fallback not [neofetch 300][terminal 470]";
});
check("readme cta + heatmap fallback", () => {
  const r = ctaCfg("ctah.config.json", "square");
  if (r.status) return r.stderr.trim();
  if (!r.stderr.includes("terminal_variant cta needs sections.heatmap:false")) return "no warning";
  return txt("ctah.md").includes('width="846" alt="Open the interactive terminal') ? null : "no full-width terminal fallback";
});
check("refresh.yml renders cta", () => ["--variant cta", "--compact --theme dark  --out assets/terminal-sm.svg", 'HEATMAP="$(node -p', "assets/terminal-sm$S.svg"].every((k) => readFileSync(join(TEMPLATES, "refresh.yml"), "utf8").includes(k)) ? null : "refresh.yml lacks cta render/compose");
check("refresh.yml composes row", () => ["compose-row.mjs", "--compact", "row-stats-stack", "--fit 846"].every((k) => readFileSync(join(TEMPLATES, "refresh.yml"), "utf8").includes(k)) ? null : "refresh.yml lacks compose-row");

// Mobile tiles: about.md tile, project cards, compact hero/activity, [ascii][about] composite, README wiring + fallbacks.
const rootOf = (f) => txt(f).match(/<svg\b[^>]*>/)[0];
const minFont = (x) => Math.min(...[...x.matchAll(/font-size(?:="|:)([\d.]+)/g)].map((m) => +m[1]));
const scoped = (s) => {
  const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  if (new Set(ids).size !== ids.length) return "duplicate ids";
  const sels = [...s.matchAll(/<style>([^<]*)<\/style>/g)].flatMap((m) => [...m[1].replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, "").replace(/@media[^{]*\{/g, "").matchAll(/([^{}]+)\{/g)].flatMap((r) => r[1].split(",")));
  return sels.find((x) => !/^\s*\.ngp\d+ /.test(x)) ? "unscoped selector" : null;
};
const AB = ["--config", "profile.config.json", "--audit", "data/audit.json", "--data", "data/github.json"];
for (const name of Object.keys(PALETTES)) check(`about ${name}`, () => {
  const S = name === "dark" ? "" : `-${name}`;
  for (const sm of [false, true]) {
    const f = `assets/about${sm ? "-sm" : ""}${S}.svg`, sf = f.replace(".svg", "-static.svg"), xa = [...AB, "--theme", name, ...(sm ? ["--compact"] : [])];
    if (!run(`about ${f}`, "render-about.mjs", [...xa, "--out", f]) || !run(`about static ${f}`, "render-about.mjs", [...xa, "--static", "--out", sf])) return "render failed";
    artifacts.push([`about ${f}`, f], [`about static ${sf}`, sf]);
    const r = rootOf(f), [w, h] = dimOf(f), n = +r.match(/data-bullets="(\d+)"/)?.[1];
    if (!r.includes(`data-theme="${name}"`) || !r.includes('data-variant="about"') || !r.includes(`data-compact="${sm}"`)) return `${f}: data-* attrs`;
    if (w !== (sm ? 300 : 554) || (!sm && h !== (PALETTES[name].frame ? 322 : 300))) return `${f}: size ${w}x${h}`;
    if (!(n >= 1 && n <= 5)) return `${f}: ${n} bullets`;
    if (txt(sf).match(BANNED) || texts(txt(sf)).join() !== texts(txt(f)).join()) return `${f}: static animated or text differs`;
  }
  return minFont(txt(`assets/about-sm${S}.svg`)) < 10 ? "compact font < 10" : null;
});
check("about bullets vs neofetch", () => {
  const on = aboutBullets({ config: cfg }), off = aboutBullets({ config: { ...cfg, sections: { ...cfg.sections, neofetch: false } } });
  if (on.length > 5 || off.length > 5) return "more than 5 bullets";
  if (on.some((b) => b.emoji === "📍")) return "location bullet with neofetch on";
  return off.some((b) => b.emoji === "📍" && b.text.includes(cfg.location)) ? null : "no location bullet with neofetch off";
});
// Cards: SVG thumb (from render-shots) + real PNG thumb (Pillow), 0-star footer, --only, static, size caps.
const cardAudit = JSON.parse(txt("data/audit.json"));
writeFileSync(join(T, "data/audit-cards.json"), JSON.stringify(cardAudit));
if (hasPIL) {
  mkdirSync(join(T, "shots-fx"), { recursive: true });
  writeFileSync(join(T, "shots-fx", `${cfg.projects[0].repo}.svg`), txt(`assets/shots/${cfg.projects[0].repo}.svg`));
  execFileSync("python3", ["-c", "from PIL import Image, ImageDraw\nim=Image.new('RGB',(1280,720),(30,60,90));ImageDraw.Draw(im).rectangle((100,100,900,500),fill=(240,200,80));im.save('shots-fx/" + cfg.projects[1].repo + ".png')"], { cwd: T });
}
for (const th of ["dark", "light"]) for (const sm of [false, true]) check(`cards ${th}${sm ? " compact" : ""}`, () => {
  const xa = ["--config", "profile.config.json", "--audit", "data/audit-cards.json", "--theme", th, ...(sm ? ["--compact"] : [])], S = `${sm ? "-sm" : ""}${th === "dark" ? "" : "-light"}`;
  if (!run(`cards ${th} ${sm}`, "render-cards.mjs", xa) || !run(`cards static ${th} ${sm}`, "render-cards.mjs", [...xa, "--static", "--out-dir", "cards-static"])) return "render failed";
  for (const [i, p] of cfg.projects.entries()) {
    const f = `assets/cards/${p.repo}${S}.svg`, x = txt(f), r = rootOf(f), [w] = dimOf(f);
    artifacts.push([`card ${p.repo}${S}`, f]);
    if (!r.includes(`data-theme="${th}"`) || !r.includes('data-variant="card"') || !r.includes(`data-compact="${sm}"`)) return `${f}: data-* attrs`;
    if (w !== (sm ? 300 : 423) || (!sm && !r.includes(`data-gutter="${i % 2 ? "left" : "right"}"`))) return `${f}: width ${w} / gutter`;
    if (Buffer.byteLength(x) >= 16 * 1024) return `${f}: SVG-thumb card >= 16 KB`;
    if (minFont(x) < 10) return `${f}: font < 10`;
    const stars = cardAudit.repos.find((q) => q.name === p.repo)?.stargazers_count || 0, foot = x.match(/<text x="16" y="\d+" font-size="10" fill="[^"]+">([^<]*)<\/text>/)?.[1] || "";
    if (stars ? !foot.startsWith(`★ ${stars}`) : foot.includes("★")) return `${f}: footer "${foot}" (stars ${stars})`;
    if (txt(join("cards-static", f.split("/").pop())).match(BANNED)) return `${f}: static output animated`;
  }
  if (!hasPIL) return null;
  if (!run(`cards png ${th} ${sm}`, "render-cards.mjs", [...xa, "--shots", "shots-fx", "--out-dir", "cards-fx"])) return "png-thumb render failed";
  const pf = `cards-fx/${cfg.projects[1].repo}${S}.svg`, px = txt(pf);
  artifacts.push([`card png ${pf}`, pf]);
  if (!px.includes('href="data:image/jpeg;base64,') || Buffer.byteLength(px) >= 200 * 1024) return `${pf}: no JPEG data URI or >= 200 KB`;
  return txt(`cards-fx/${cfg.projects[0].repo}${S}.svg`).includes('<svg class="th"') ? null : "SVG thumb not inlined as nested <svg>";
});
check("cards --only", () => {
  const p = cfg.projects[2].repo;
  if (!run("cards only", "render-cards.mjs", ["--config", "profile.config.json", "--audit", "data/audit-cards.json", "--only", p.toUpperCase(), "--out-dir", "cards-only"])) return "render failed";
  const got = readdirSync(join(T, "cards-only"));
  if (got.join() !== `${p}.svg`) return `wrote ${got}`;
  return spawnSync(process.execPath, [join(SKILL, "scripts/render-cards.mjs"), "--config", "profile.config.json", "--only", "nope", "--out-dir", "cards-only"], { cwd: T }).status ? null : "--only nope did not fail";
});
for (const [label, script, argv] of [["hero", "render-hero.mjs", ["--config", "profile.config.json", "--template", "session"]], ["activity", "render-activity.mjs", ["--data", "data/github.json", "--prompt", "mona@github"]]])
  for (const th of ["dark", "light"]) check(`${label} --compact ${th}`, () => {
    const f = `assets/${label}-sm${th === "dark" ? "" : "-light"}.svg`, sf = `assets/${label}-sm-${th}-static.svg`;
    if (!run(`${label} sm`, script, [...argv, "--theme", th, "--compact", "--out", f]) || !run(`${label} sm static`, script, [...argv, "--theme", th, "--compact", "--static", "--out", sf])) return "render failed";
    artifacts.push([`${label} sm ${th}`, f], [`${label} sm static ${th}`, sf]);
    const r = rootOf(f), [w] = dimOf(f);
    if (w !== 300 || !r.includes('data-compact="true"') || !r.includes(`data-theme="${th}"`)) return `attrs: width ${w}`;
    if (minFont(txt(f)) < 10) return `font ${minFont(txt(f))} < 10`;
    return txt(sf).match(BANNED) ? "static output animated" : null;
  });
if (hasPIL) check("compose ascii + about", () => {
  for (const [S, l] of [["", "row"], ["-light", "row"], ["", "stack"], ["-light", "stack"]]) {
    const o = `assets/row-about${l === "stack" ? "-stack" : ""}${S}.svg`;
    if (!run(`compose ${o}`, "compose-row.mjs", ["--layout", l, ...(l === "row" ? ["--fit", "846"] : []), "--out", o, `assets/ascii-portrait${S}.svg`, `assets/about${l === "stack" ? "-sm" : ""}${S}.svg`])) return `compose ${o} failed`;
    artifacts.push([`compose ${o}`, o]);
    const s = txt(o), bad = scoped(s);
    if (bad) return `${o}: ${bad}`;
    if (!s.includes("cat about.md") || !s.includes('class="k')) return `${o}: child content missing`;
    if (l === "row" ? Math.abs(dimOf(o)[0] - 846) > 1 : dimOf(o)[0] !== 300 && dimOf(o)[0] !== Math.max(dimOf(`assets/ascii-portrait${S}.svg`)[0], 300)) return `${o}: width ${dimOf(o)[0]}`;
  }
  return null;
});
const tilesMd = (name, mut = (c) => c) => {
  writeFileSync(join(T, `${name}.config.json`), JSON.stringify(mut(JSON.parse(txt("profile.config.json")))));
  return run(`readme ${name}`, "build-readme.mjs", ["--config", `${name}.config.json`, "--data", "data/github.json", "--audit", "data/audit-cards.json", "--out", `${name}.md`]) ? (artifacts.push([`readme ${name}`, `${name}.md`]), txt(`${name}.md`)) : null;
};
const projOf = (md) => md.slice(md.indexOf("Projects</h3>"), md.indexOf("<h3>", md.indexOf("Projects</h3>") + 5));
if (hasPIL) check("readme tiles", () => {
  const md = tilesMd("tiles");
  if (!md) return "build failed";
  if (!md.includes('<p align="center"><picture><source media="(prefers-color-scheme:dark) and (max-width: 600px)" srcset="assets/row-about-stack.svg"><source media="(max-width: 600px)" srcset="assets/row-about-stack-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/row-about.svg"><img src="assets/row-about-light.svg" width="846"')) return "no about-row <picture>";
  if (md.includes("👾 About") || md.indexOf("<table>") > -1 && md.indexOf("<table>") < md.indexOf("Projects</h3>")) return "about <table> still present";
  const pr = projOf(md), anchors = pr.match(/<a href="[^"]+" title="[^"]+"><picture>.*?<\/picture><\/a>/g) || [];
  if (anchors.length !== cfg.projects.length) return `${anchors.length} card anchors`;
  if (!pr.includes(`<p>${anchors.join("")}</p>`) || /<\/a>\s+<a/.test(pr)) return "whitespace between card anchors";
  if (anchors.some((a) => (a.match(/<source /g) || []).length !== 4)) return "card without 4 sources";
  if (!anchors.every((a, i) => a.includes(`<source media="(prefers-color-scheme:dark) and (max-width: 600px)" srcset="assets/cards/${cfg.projects[i].repo}-sm.svg" width="300">`) && a.includes(`<img src="assets/cards/${cfg.projects[i].repo}-light.svg" width="423"`))) return "mobile source / img not -sm / -light";
  if (/<table>|Live demo|>Source</.test(pr)) return "old projects table still present";
  if (!anchors[0].startsWith(`<a href="https://github.com/${cfg.user}/${cfg.projects[0].repo}" title="${cfg.projects[0].repo}">`)) return "card link not the repo";
  for (const n of ["hero", "activity"]) if (!md.includes(`<picture><source media="(prefers-color-scheme:dark) and (max-width: 600px)" srcset="assets/${n}-sm.svg"><source media="(prefers-color-scheme:light) and (max-width: 600px)" srcset="assets/${n}-sm-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/${n}.svg">`)) return `no mobile sources on ${n}`;
  const demo = tilesMd("tiles-demo", (c) => ((c.card_link = "demo"), (c.projects[0].demo = "https://example.com/x"), c));
  return demo?.includes('<a href="https://example.com/x" title="Hello-World — live demo"><picture>') && demo.includes(`<a href="https://github.com/${cfg.user}/${cfg.projects[1].repo}" title=`) ? null : "card_link demo";
});
if (hasPIL) check("readme tiles fallbacks", () => {
  const hide = (f, fn) => { const p = join(T, f), b = readFileSync(p); rmSync(p); try { return fn(); } finally { writeFileSync(p, b); } };
  const noCard = hide(`assets/cards/${cfg.projects[3].repo}-sm-light.svg`, () => tilesMd("fb-card"));
  if (!projOf(noCard).startsWith("Projects</h3>\n<table>\n<tr>") || projOf(noCard).includes("assets/cards/")) return "missing card did not fall back to the table";
  if (projOf(tilesMd("fb-off", (c) => ((c.sections.project_cards = false), c))).includes("assets/cards/")) return "project_cards:false still uses cards";
  const noRow = hide("assets/row-about.svg", () => tilesMd("fb-row"));
  if (!noRow.includes("👾 About") || noRow.includes("row-about")) return "missing row-about did not fall back to the table";
  if (!tilesMd("fb-tile", (c) => ((c.sections.about_tile = false), c)).includes("👾 About")) return "about_tile:false still uses the row";
  const noSm = hide("assets/hero-sm-light.svg", () => tilesMd("fb-hero"));
  return noSm.includes('<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/hero.svg"><source media="(prefers-color-scheme: light)" srcset="assets/hero-light.svg"><img src="assets/hero.svg"') && !noSm.includes("hero-sm") ? null : "hero without -sm-light not the plain <picture>";
});
check("refresh.yml renders about + activity -sm", () => ["render-about.mjs", "row-about", "row-about-stack", "--compact --out assets/activity-sm.svg"].every((k) => readFileSync(join(TEMPLATES, "refresh.yml"), "utf8").includes(k)) ? null : "refresh.yml lacks render-about / row-about / activity -sm");

// Validate: SVG via xml.dom.minidom; HTML/README via html.parser tag balance.
const PY = `
import sys, xml.dom.minidom
from html.parser import HTMLParser
VOID = {"area","base","br","col","embed","hr","img","input","link","meta","source","track","wbr"}
class P(HTMLParser):
    def __init__(s): super().__init__(); s.st=[]; s.err=None
    def handle_starttag(s,t,a):
        if t not in VOID: s.st.append(t)
    def handle_endtag(s,t):
        if t in VOID: return
        if not s.st or s.st[-1]!=t: s.err = s.err or f"unexpected </{t}> (open: {s.st[-3:]})"
        else: s.st.pop()
for f in sys.argv[1:]:
    try:
        if f.endswith(".svg"): xml.dom.minidom.parse(f)
        else:
            p=P(); p.feed(open(f,encoding="utf8").read()); p.close()
            if p.err or p.st: raise ValueError(p.err or f"unclosed {p.st}")
        print("OK", f)
    except Exception as e: print("ERR", f, str(e).replace(chr(10)," "))
`;
const files = artifacts.map(([, f]) => join(T, f));
let verdict = {};
const hasPy = (() => { try { execFileSync("python3", ["-c", "1"], { stdio: "ignore" }); return true; } catch { return false; } })();
if (hasPy) {
  for (const l of execFileSync("python3", ["-c", PY, ...files], { encoding: "utf8" }).trim().split("\n")) {
    const [st, f, ...rest] = l.split(" ");
    verdict[f] = st === "OK" ? null : rest.join(" ");
  }
} else for (const f of files) {
  const x = readFileSync(f, "utf8");
  verdict[f] = f.endsWith(".svg") ? ((x.match(/<svg[\s>]/g) || []).length === (x.match(/<\/svg>/g) || []).length ? null : "unbalanced <svg>") : null;
}
for (const [label, f] of artifacts) {
  const p = join(T, f);
  let err = existsSync(p) ? verdict[p] : "missing";
  if (!err && f === "README.md") {
    const md = readFileSync(p, "utf8");
    err = /<h[12][\s>]/i.test(md) ? "has <h1>/<h2>" : /\sstyle=/i.test(md) ? "inline style=" :
      !/<!--ACTIVITY:START-->[\s\S]*<!--ACTIVITY:END-->/.test(md) ? "no ACTIVITY markers" :
      !md.includes("<picture>") ? "theme=both but no <picture>" : md.includes("Bug &amp; &quot;quotes&quot;") ? null : "activity title not escaped";
  }
  if (!err && /\.(svg|md|html)$/.test(f)) {
    const x = readFileSync(p, "utf8");
    if (/no description/.test(x)) err = "contains 'no description'";
    else if (/&quot;&quot;|"" in /.test(x)) err = "contains empty quoted title";
    else if (f.endsWith(".svg") && /<animate|animation/.test(x) && !/prefers-reduced-motion/.test(x)) err = "animated SVG lacks prefers-reduced-motion";
  }
  if (!err && f === "mock.html") {
    const x = readFileSync(p, "utf8");
    err = !x.includes('name="color-scheme" content="dark light"') ? "no color-scheme meta" : !x.includes("(proposed)") ? "config bio not shown as proposed" :
      !/hosted stats cards and the snake/.test(x) ? "footer note ignores sections" : null;
  }
  if (!err && f === "site/index.html") {
    const x = readFileSync(p, "utf8");
    err = x.length >= 300 * 1024 ? "site >= 300 KB" : x.includes("{{") ? "template leftovers {{" :
      !["LIVE_DATA_URL", "escapeHtml", "<canvas"].every((k) => x.includes(k)) ? "missing LIVE_DATA_URL/escapeHtml/<canvas" :
      x.includes("My first <repo>") ? "unescaped '<' in embedded data" : null;
  }
  if (!err && f === "README.md" && !readFileSync(p, "utf8").includes("Opened a PR in")) err = "empty-title PR not rendered as 'Opened a PR in'";
  if (!err && f.endsWith("linguist.svg") && !/pushed Sep 2026/.test(readFileSync(p, "utf8"))) err = "no-description shot lacks 'pushed <Mon YYYY>'";
  results.push([label, !err, err || f]);
}
let failed = 0;
for (const [label, ok, info] of results) { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${label.padEnd(22)} ${info}`); }
console.log(`\n${results.length - failed}/${results.length} passed · artifacts in ${T}`);
process.exit(failed ? 1 : 0);
