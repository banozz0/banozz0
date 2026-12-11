#!/usr/bin/env node
// Writes the profile's SVGs into assets/: the header, one card per featured
// open-source repo, and the stats card. Live numbers come from `gh api`, so it
// runs the same on a laptop (gh login) and in Actions (GH_TOKEN).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const USER = "banozz0";
const NAME = "Banozz";
const HOOK = "I run a fleet of AI agents that ship the tools I wish existed.";
const TAGS = "macOS apps  ·  CLI tools  ·  agent tooling";

// The repos to feature, in README order. `credited` lists merged
// PRs by other authors that carry my work as co-author, which an author search
// cannot find.
const FEATURED = [
  { repo: "NousResearch/hermes-agent", file: "hermes", blurb: "Multi-profile gateway fix", credited: [161749] },
  { repo: "gastownhall/beads", file: "beads", blurb: "MCP comments and issue notes" },
  { repo: "maddada/Ghostex", file: "ghostex", blurb: "Bots, Kanban, agent dispatch and chat" },
];

const OUT = new URL("../assets/", import.meta.url);
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";
const C = { bg: "#0d1117", panel: "#161b22", line: "#30363d", text: "#e6edf3", dim: "#8b949e", a: "#8b5cf6", b: "#ef4444" };

const gh = (...args) => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8" }));
const graphql = (query) => gh("graphql", "-f", `query=${query}`).data;
const search = (q) => gh("-X", "GET", "search/issues", "-f", `q=${q}`, "-f", "per_page=100");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

async function avatar(url) {
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}s=96`);
  if (!res.ok) throw new Error(`avatar ${url}: ${res.status}`);
  const type = res.headers.get("content-type") || "image/png";
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}

const defs = `
  <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.a}"/><stop offset="1" stop-color="${C.b}"/>
  </linearGradient>`;

function header() {
  const W = 860, H = 210;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME}: ${esc(HOOK)}">
<style>
  .name { font: 800 64px ${FONT}; letter-spacing: -1.5px; }
  .hook { font: 500 19px ${MONO}; fill: ${C.text}; }
  .tags { font: 600 12px ${MONO}; fill: ${C.dim}; letter-spacing: 2px; }
  .cursor { animation: blink 1.1s steps(1) infinite; }
  .orb { animation: drift 14s ease-in-out infinite alternate; }
  .orb2 { animation-duration: 18s; animation-direction: alternate-reverse; }
  @keyframes blink { 50% { opacity: 0; } }
  @keyframes drift { to { transform: translate(60px, 18px); } }
  @media (prefers-reduced-motion: reduce) { .cursor, .orb { animation: none; } }
</style>
<defs>${defs}
  <linearGradient id="shine" x1="300" y1="0" x2="560" y2="0" gradientUnits="userSpaceOnUse" spreadMethod="reflect">
    <stop offset="0" stop-color="${C.a}"/><stop offset="0.5" stop-color="#d946ef"/><stop offset="1" stop-color="${C.b}"/>
    <animateTransform attributeName="gradientTransform" type="translate" values="-300 0; 300 0; -300 0" dur="10s" repeatCount="indefinite"/>
  </linearGradient>
  <radialGradient id="glowA"><stop offset="0" stop-color="${C.a}" stop-opacity=".35"/><stop offset="1" stop-color="${C.a}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowB"><stop offset="0" stop-color="${C.b}" stop-opacity=".25"/><stop offset="1" stop-color="${C.b}" stop-opacity="0"/></radialGradient>
  <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#ffffff" stroke-opacity=".045"/></pattern>
  <clipPath id="card"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <circle class="orb" cx="170" cy="40" r="220" fill="url(#glowA)"/>
  <circle class="orb orb2" cx="700" cy="190" r="240" fill="url(#glowB)"/>
  <rect width="${W}" height="${H}" fill="url(#grid)"/>
  <rect y="${H - 3}" width="${W}" height="3" fill="url(#accent)"/>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="none" stroke="${C.line}"/>
<text x="${W / 2}" y="98" text-anchor="middle" class="name" fill="url(#shine)">${NAME}</text>
<text x="${W / 2}" y="140" text-anchor="middle" class="hook"><tspan fill="${C.a}">❯ </tspan>${esc(HOOK)}<tspan class="cursor" fill="${C.b}">▍</tspan></text>
<text x="${W / 2}" y="176" text-anchor="middle" class="tags">${esc(TAGS.toUpperCase())}</text>
</svg>
`;
}

function repoCard(r) {
  const W = 860, H = 104;
  const unit = r.authored ? (r.merged === 1 ? "PR merged" : "PRs merged") : "fix co-authored";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(r.repo)}: ${r.merged} ${unit}, ${compact(r.stars)} stars">
<defs>${defs}
  <clipPath id="av"><circle cx="64" cy="52" r="26"/></clipPath>
  <clipPath id="card"><rect width="${W}" height="${H}" rx="14"/></clipPath>
</defs>
<g clip-path="url(#card)">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="5" height="${H}" fill="url(#accent)"/>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="13.5" fill="none" stroke="${C.line}"/>
<circle cx="64" cy="52" r="27.5" fill="none" stroke="${C.line}"/>
<image href="${r.avatar}" x="38" y="26" width="52" height="52" clip-path="url(#av)"/>
<text x="112" y="46" font-family="${FONT}" font-size="21" fill="${C.text}"><tspan fill="${C.dim}">${esc(r.owner)} / </tspan><tspan font-weight="700">${esc(r.name)}</tspan></text>
<text x="112" y="72" font-family="${FONT}" font-size="15" fill="${C.dim}">${esc(r.blurb)}</text>
<text x="598" y="${H / 2 + 6}" text-anchor="end" font-family="${MONO}" font-size="15" fill="${C.dim}"><tspan fill="#e3b341">★</tspan> ${compact(r.stars)}</text>
<line x1="626" y1="24" x2="626" y2="${H - 24}" stroke="${C.line}"/>
<text x="822" y="52" text-anchor="end" font-family="${FONT}" font-size="34" font-weight="800" fill="url(#accent)">${r.merged}</text>
<text x="822" y="76" text-anchor="end" font-family="${MONO}" font-size="12" letter-spacing="1" fill="${C.dim}">${unit.toUpperCase()}</text>
</svg>
`;
}

function statsCard(s) {
  const W = 860, H = 230, top = 34;
  const cols = [
    [compact(s.contributions), "contributions, past year"],
    [s.upstreamPrs, "PRs merged upstream"],
    [s.upstreamRepos, "open-source repos"],
  ];
  const colW = (W - 80) / cols.length;
  const nums = cols.map(([v, label], i) => {
    const x = 40 + colW * i + colW / 2;
    return `<text x="${x}" y="${top + 48}" text-anchor="middle" font-family="${FONT}" font-size="44" font-weight="800" fill="url(#accent)">${v}</text>
<text x="${x}" y="${top + 74}" text-anchor="middle" font-family="${MONO}" font-size="12" letter-spacing="1" fill="${C.dim}">${label.toUpperCase()}</text>`;
  }).join("\n");
  const seps = [1, 2].map((i) => `<line x1="${40 + colW * i}" y1="${top + 10}" x2="${40 + colW * i}" y2="${top + 78}" stroke="${C.line}"/>`).join("");
  // One bar per week since the first active one, scaled to the busiest week.
  const weeks = s.weeks.map((w) => w.n), max = Math.max(1, ...weeks), base = H - 26, span = 74;
  const bw = (W - 80) / weeks.length;
  const bars = weeks.map((n, i) => {
    const h = Math.max(2, Math.round((n / max) * span));
    return `<rect x="${(40 + i * bw).toFixed(1)}" y="${base - h}" width="${(bw - 3).toFixed(1)}" height="${h}" rx="1.5"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${s.contributions} contributions this year, ${s.upstreamPrs} PRs merged upstream across ${s.upstreamRepos} open-source repos">
<defs>${defs}
  <linearGradient id="bars" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${C.a}" stop-opacity=".55"/><stop offset="1" stop-color="${C.b}"/></linearGradient>
  <clipPath id="card"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${C.bg}"/></g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="none" stroke="${C.line}"/>
${nums}
${seps}
<g fill="url(#bars)">${bars}</g>
<line x1="40" y1="${base + 0.5}" x2="${W - 40}" y2="${base + 0.5}" stroke="${C.line}"/>
<text x="40" y="${H - 8}" font-family="${MONO}" font-size="11" fill="${C.dim}">${s.weeks[0].start.toUpperCase()}</text>
<text x="${W - 40}" y="${H - 8}" text-anchor="end" font-family="${MONO}" font-size="11" fill="${C.dim}">THIS WEEK</text>
</svg>
`;
}

// Weekly totals from the first week with any activity, at least 12 weeks.
function activeWeeks(weeks) {
  const all = weeks.map((w) => ({
    n: w.contributionDays.reduce((n, d) => n + d.contributionCount, 0),
    start: new Date(w.contributionDays[0].date).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
  }));
  const first = all.findIndex((w) => w.n > 0);
  return all.slice(Math.min(first < 0 ? 0 : first, all.length - 12));
}

async function main() {
  mkdirSync(OUT, { recursive: true });

  // Merged PRs I authored outside my own repos, plus PRs that co-credit me.
  const authored = search(`is:pr is:merged author:${USER} -user:${USER}`);
  const byRepo = new Map();
  for (const it of authored.items) {
    const repo = it.repository_url.replace("https://api.github.com/repos/", "");
    byRepo.set(repo, (byRepo.get(repo) || 0) + 1);
  }
  const credited = FEATURED.flatMap((f) => f.credited || []).length;

  const repos = [];
  for (const f of FEATURED) {
    const info = gh(`repos/${f.repo}`);
    const own = search(`is:pr is:merged author:${USER} repo:${f.repo}`).total_count;
    repos.push({
      ...f,
      owner: info.owner.login,
      name: info.name,
      stars: info.stargazers_count,
      merged: own + (f.credited?.length || 0),
      authored: own > 0,
      avatar: await avatar(info.owner.avatar_url),
    });
  }
  for (const r of repos) writeFileSync(new URL(`oss-${r.file}.svg`, OUT), repoCard(r));

  const cal = graphql(`{ user(login: "${USER}") { contributionsCollection { contributionCalendar {
    totalContributions weeks { contributionDays { date contributionCount } } } } } }`)
    .user.contributionsCollection.contributionCalendar;
  writeFileSync(new URL("stats.svg", OUT), statsCard({
    contributions: cal.totalContributions,
    upstreamPrs: authored.total_count + credited,
    upstreamRepos: new Set([...byRepo.keys(), ...FEATURED.filter((f) => f.credited).map((f) => f.repo)]).size,
    weeks: activeWeeks(cal.weeks),
  }));
  writeFileSync(new URL("header.svg", OUT), header());

  for (const r of repos) console.log(`oss-${r.file}.svg  ${r.merged} merged  ★${r.stars}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
