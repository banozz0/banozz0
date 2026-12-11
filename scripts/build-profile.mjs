#!/usr/bin/env node
// Writes the profile's images into assets/ (each in a -dark and a -light
// version) and the merged-PR list between the README's prs markers. Live
// numbers come from `gh api`, so it runs the same on a laptop (gh login) and in
// Actions (GH_TOKEN). The look follows pilotformac.com: Geist and Unbounded, a
// brush stroke drawn under each heading.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const USER = "banozz0";
const HOOK = "Tools for people who live on the keyboard.";

const SHIPPED = [
  { repo: "easy-cd", icon: "folder", type: "cli tool", text: "Type ecd, pick a folder, press Enter: your shell is there." },
  { repo: "hermes-context", icon: "gauge", type: "macOS app", text: "Every Hermes agent in the menu bar: how full its context is, and what it's doing." },
  { repo: "telegram-tools", icon: "plane", type: "cli tool", text: "The Telegram jobs that are oddly hard: empty a topic, export a thread, edit your bot." },
  { repo: "discord-tools", icon: "chat", type: "cli tool", text: "Same idea for your Discord bot: channels, threads, search, export." },
];
const UPSTREAM = { repo: "maddada/Ghostex", text: "Bots, Kanban, agent dispatch and chat in an agent-first terminal." };

const ROOT = new URL("../", import.meta.url);
const OUT = new URL("assets/", ROOT);
const THEMES = {
  dark: { text: "#f2f2f2", dim: "#8d8d93", card: "#000000", line: "#2a2a2e", tile: "#161618", tileLine: "#2e2e33", logoT: "#1c1c1f", logoB: "#ffffff" },
  light: { text: "#0a0a0a", dim: "#5f6168", card: "#ffffff", line: "#e3e3e6", tile: "#f4f4f5", tileLine: "#dedee2", logoT: "#ffffff", logoB: "#0a0a0a" },
};
const ACCENT = "#7b5cff";

const gh = (...args) => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8" }));
const search = (q, page = 1) => gh("-X", "GET", "search/issues", "-f", `q=${q}`, "-f", "per_page=100", "-f", `page=${page}`);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

// --- shared pieces -----------------------------------------------------------

const font = (file, family) =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${file}.woff2`, ROOT)).toString("base64")}) format('woff2');}`;
const FONTS = {
  light: font("geist-300", "G3"), body: font("geist-400", "G4"), bold: font("geist-600", "G6"),
  mono: font("geistmono-400", "GM"), wide: font("unbounded-700", "UB"),
};
const BRUSH = [...readFileSync(new URL("brush.svg", import.meta.url), "utf8").matchAll(/<path d="([^"]+)"[^>]*fill-opacity="([^"]+)"/g)]
  .map(([, d, o]) => ({ d, o }));

const MOTION = `
  .rise { opacity: 0; animation: rise .7s cubic-bezier(.2,.7,.2,1) forwards; }
  .draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 1.1s cubic-bezier(.6,0,.2,1) forwards; }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) { .rise, .draw { animation: none; opacity: 1; stroke-dashoffset: 0; } }`;

function svg({ w, h, label, fonts, css = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>${fonts.map((f) => FONTS[f]).join("")}${MOTION}${css}</style>
${body}
</svg>
`;
}

let clipId = 0;
// Pilot's brush stroke, revealed left to right like its section headings.
function brush(x, y, w, h, delay = 0.2) {
  const id = `b${clipId++}`;
  return `<clipPath id="${id}"><rect x="${x - 2}" y="${y - 4}" width="0" height="${h + 8}">
  <animate attributeName="width" from="0" to="${w + 4}" begin="${delay}s" dur=".9s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".6 0 .2 1"/></rect></clipPath>
<g clip-path="url(#${id})"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 400 40" preserveAspectRatio="none">${BRUSH.map((p) => `<path d="${p.d}" fill="${ACCENT}" fill-opacity="${p.o}"/>`).join("")}</svg></g>`;
}

const cardFrame = (w, h, t) => `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="18" fill="${t.card}" stroke="${t.line}"/>`;
const pill = (xRight, y, text, t) => {
  const w = text.length * 7.2 + 20;
  return { w, svg: `<rect x="${xRight - w}" y="${y}" width="${w}" height="24" rx="12" fill="${t.tile}" stroke="${t.tileLine}"/>
<text x="${xRight - w / 2}" y="${y + 16}" text-anchor="middle" font-family="GM" font-size="12" fill="${t.dim}">${esc(text)}</text>` };
};
const pills = (xRight, y, texts, t) => {
  let x = xRight, out = "";
  for (const s of texts) { const p = pill(x, y, s, t); out += p.svg; x -= p.w + 8; }
  return out;
};

// Line icons drawn stroke by stroke (24-unit grid).
const ICONS = {
  folder: ["M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z", "M9 13.5h6", "M12.5 11l2.5 2.5-2.5 2.5"],
  gauge: ["M4.6 17A8.5 8.5 0 1 1 19.4 17", "M12 13.5l4-4.5", "M10.8 13.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0"],
  plane: ["M21 4L3 11l6.5 2.5L21 4z", "M21 4l-4 15-7.5-5.5", "M9.5 13.5V19l3-3"],
  chat: ["M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z", "M8.5 10h.01", "M12 10h.01", "M15.5 10h.01"],
};
function iconTile(name, x, y, s, t, delay) {
  const k = (s / 24) * 0.58, o = s * 0.21;
  const paths = ICONS[name].map((d, i) =>
    `<path class="draw" pathLength="1" style="animation-delay:${(delay + i * 0.25).toFixed(2)}s" d="${d}"/>`).join("");
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.26}" fill="${t.tile}" stroke="${t.tileLine}"/>
<g transform="translate(${x + o} ${y + o}) scale(${k})" fill="none" stroke="${t.text}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</g>`;
}

function pilotLogo(x, y, s, t) {
  const sq = [[242, 242, ACCENT], [534, 242, t.logoB], [242, 534, t.logoB], [534, 534, t.logoB]];
  return `<g transform="translate(${x} ${y}) scale(${s / 1024})"><rect x="8" y="8" width="1008" height="1008" rx="232" fill="${t.logoT}" stroke="${t.tileLine}" stroke-width="16"/>
${sq.map(([sx, sy, c], i) => `<rect class="rise" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s" x="${sx}" y="${sy}" width="248" height="248" rx="58" fill="${c}"/>`).join("")}</g>`;
}

// --- images ------------------------------------------------------------------

function header(t) {
  const W = 860, H = 210;
  return svg({ w: W, h: H, label: `Banozz. ${HOOK}`, fonts: ["wide", "light"], body: `
<text class="rise" x="${W / 2}" y="98" text-anchor="middle" font-family="UB" font-size="72" fill="${t.text}">Banozz<tspan fill="${ACCENT}">.</tspan></text>
${brush(W / 2 - 170, 116, 340, 24, 0.35)}
<text class="rise" style="animation-delay:.9s" x="${W / 2}" y="184" text-anchor="middle" font-family="G3" font-size="27" fill="${t.dim}">${esc(HOOK)}</text>` });
}

function heading(text, t, brushW = 150) {
  return svg({ w: 860, h: 84, label: text, fonts: ["light"], body: `
<text x="2" y="46" font-family="G3" font-size="40" letter-spacing="-.5" fill="${t.text}">${esc(text)}</text>
${brush(2, 58, brushW, 16, 0.25)}` });
}

function pilotCard(p, t) {
  const W = 860, H = 188;
  return svg({ w: W, h: H, label: `Pilot ${p.version}: a keyboard-first desktop for Mac`, fonts: ["wide", "body", "mono"], body: `
${cardFrame(W, H, t)}
${pilotLogo(32, 36, 116, t)}
<text x="178" y="82" font-family="UB" font-size="44" fill="${t.text}">Pilot<tspan fill="${ACCENT}">.</tspan></text>
<text class="rise" style="animation-delay:.3s" x="180" y="116" font-family="G4" font-size="18" fill="${t.text}">A keyboard-first desktop for Mac. One Hyper key for tiling,</text>
<text class="rise" style="animation-delay:.38s" x="180" y="141" font-family="G4" font-size="18" fill="${t.dim}">workspaces, launcher, clipboard, dictation and AI.</text>
${pills(W - 30, 32, [p.version, "free", "macOS app"], t)}
<text x="${W - 34}" y="${H - 30}" text-anchor="end" font-family="G4" font-size="22" fill="${ACCENT}">→</text>` });
}

function shippedRow(p, t, i) {
  const W = 860, H = 104;
  return svg({ w: W, h: H, label: `${p.repo} ${p.version}: ${p.text}`, fonts: ["bold", "body", "mono"], body: `
${cardFrame(W, H, t)}
${iconTile(p.icon, 26, 24, 56, t, 0.2 + i * 0.1)}
<text x="104" y="47" font-family="G6" font-size="21" fill="${t.text}">${esc(p.repo)}</text>
<text x="104" y="74" font-family="G4" font-size="15.5" fill="${t.dim}">${esc(p.text)}</text>
${pills(W - 26, 27, [p.version, p.type], t)}` });
}

function upstreamCard(g, t) {
  const W = 860, H = 168;
  return svg({ w: W, h: H, label: `${g.repo}: ${g.merged} PRs merged, #${g.rank} contributor`, fonts: ["wide", "bold", "body", "mono"], body: `
${cardFrame(W, H, t)}
<clipPath id="gx"><rect x="32" y="40" width="88" height="88" rx="22"/></clipPath>
<image href="${g.icon}" x="32" y="40" width="88" height="88" clip-path="url(#gx)"/>
<text x="146" y="74" font-family="G6" font-size="26" fill="${t.text}">Ghostex</text>
<text x="146" y="102" font-family="G4" font-size="16" fill="${t.dim}">${esc(g.text)}</text>
<text x="146" y="130" font-family="GM" font-size="13" fill="${t.dim}">#${g.rank} contributor  ·  ★ ${compact(g.stars)}</text>
<text class="rise" style="animation-delay:.2s" x="${W - 40}" y="90" text-anchor="end" font-family="UB" font-size="54" fill="${t.text}">${g.merged}</text>
${brush(W - 160, 106, 122, 12, 0.6)}
<text x="${W - 40}" y="140" text-anchor="end" font-family="GM" font-size="13" fill="${t.dim}">PRs merged</text>` });
}

function statTile(value, label, t, i) {
  const W = 276, H = 150;
  return svg({ w: W, h: H, label: `${value} ${label}`, fonts: ["wide", "body"], body: `
${cardFrame(W, H, t)}
<text class="rise" style="animation-delay:${(0.15 + i * 0.15).toFixed(2)}s" x="26" y="78" font-family="UB" font-size="44" fill="${t.text}">${esc(value)}</text>
${brush(26, 90, 70, 10, 0.5 + i * 0.15)}
<text x="26" y="128" font-family="G4" font-size="16" fill="${t.dim}">${esc(label)}</text>
<text x="${W - 24}" y="40" text-anchor="end" font-family="G4" font-size="20" fill="${t.dim}">↗</text>` });
}

// Weekly contributions as one line that traces itself.
function chart(weeks, t) {
  const W = 860, H = 230, L = 32, R = W - 32, T = 64, B = H - 44;
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const pts = weeks.map((w, i) => [L + (i * (R - L)) / Math.max(1, weeks.length - 1), B - (w.n / max) * (B - T)]);
  const f = (n) => n.toFixed(1);
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(B, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(B, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  const peak = weeks.reduce((a, w, i) => (w.n > weeks[a].n ? i : a), 0);
  const [px, py] = pts[peak];
  const anchor = px > W - 220 ? "end" : "start", dx = anchor === "end" ? -16 : 16;
  return svg({ w: W, h: H, label: `Weekly contributions since ${weeks[0].start}`, fonts: ["body", "mono"],
    css: `.area { opacity: 0; animation: rise 1s ease 1.6s forwards; } .dot { opacity: 0; animation: rise .4s ease 2.1s forwards; }`, body: `
<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ACCENT}" stop-opacity=".28"/><stop offset="1" stop-color="${ACCENT}" stop-opacity="0"/></linearGradient></defs>
${cardFrame(W, H, t)}
<text x="${L}" y="38" font-family="G4" font-size="15" fill="${t.dim}">Contributions per week</text>
<text x="${R}" y="38" text-anchor="end" font-family="GM" font-size="12" fill="${t.dim}">github.com/${USER} ↗</text>
<path class="area" d="${d} L${R},${B} L${L},${B}Z" fill="url(#fill)"/>
<path class="draw" pathLength="1" style="animation-duration:2.2s;animation-delay:.2s" d="${d}" fill="none" stroke="${ACCENT}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<g class="dot"><circle cx="${f(px)}" cy="${f(py)}" r="5" fill="${ACCENT}"/><circle cx="${f(px)}" cy="${f(py)}" r="10" fill="none" stroke="${ACCENT}" stroke-opacity=".4"/>
<text x="${f(px + dx)}" y="${f(py + 4)}" text-anchor="${anchor}" font-family="GM" font-size="12" fill="${t.text}">${weeks[peak].n.toLocaleString("en-US")} in one week</text></g>
<line x1="${L}" y1="${B + 0.5}" x2="${R}" y2="${B + 0.5}" stroke="${t.line}"/>
<text x="${L}" y="${H - 18}" font-family="GM" font-size="12" fill="${t.dim}">${weeks[0].start}</text>
<text x="${R}" y="${H - 18}" text-anchor="end" font-family="GM" font-size="12" fill="${t.dim}">this week</text>` });
}

// --- data --------------------------------------------------------------------

async function dataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return `data:${res.headers.get("content-type") || "image/png"};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}
const latestTag = (repo) => gh(`repos/${USER}/${repo}/releases/latest`).tag_name;

// Weekly totals from the first week with real activity (2% of the busiest).
function activeWeeks(weeks) {
  const all = weeks.map((w) => ({
    n: w.contributionDays.reduce((n, d) => n + d.contributionCount, 0),
    start: new Date(w.contributionDays[0].date).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
  }));
  const max = Math.max(...all.map((w) => w.n));
  const first = all.findIndex((w) => w.n >= max * 0.02);
  return all.slice(Math.min(Math.max(first, 0), all.length - 12));
}

function mergedPrs() {
  const q = `is:pr is:merged author:${USER} -user:${USER}`;
  const items = [];
  for (let page = 1; ; page++) {
    const r = search(q, page);
    items.push(...r.items);
    if (items.length >= r.total_count || r.items.length === 0) return items;
  }
}

// The collapsible list of every merged PR, grouped by repo, busiest first.
function prList(prs) {
  const by = new Map();
  for (const p of prs) {
    const repo = p.repository_url.replace("https://api.github.com/repos/", "");
    if (!by.has(repo)) by.set(repo, []);
    by.get(repo).push(p);
  }
  const groups = [...by].sort((a, b) => b[1].length - a[1].length);
  const lines = [`<details>`, `<summary><b>All ${prs.length} merged pull requests</b> in ${groups.length} open-source repos</summary>`, ``];
  for (const [repo, list] of groups) {
    lines.push(`**[${repo}](https://github.com/${repo}/pulls?q=is%3Apr+author%3A${USER}+is%3Amerged)** · ${list.length}`, ``);
    for (const p of list.sort((a, b) => b.closed_at.localeCompare(a.closed_at)))
      lines.push(`- [${p.title.replace(/([[\]])/g, "\\$1")}](${p.html_url})`);
    lines.push(``);
  }
  lines.push(`</details>`);
  return lines.join("\n");
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const write = (name, make) => {
    for (const [mode, t] of Object.entries(THEMES)) writeFileSync(new URL(`${name}-${mode}.svg`, OUT), make(t));
  };

  const prs = mergedPrs();
  const gx = gh(`repos/${UPSTREAM.repo}`);
  const people = gh(`repos/${UPSTREAM.repo}/contributors?per_page=100`).filter((c) => c.type === "User");
  const ghostex = {
    ...UPSTREAM,
    stars: gx.stargazers_count,
    merged: prs.filter((p) => p.repository_url.endsWith(`/${UPSTREAM.repo}`)).length,
    rank: people.findIndex((c) => c.login === USER) + 1,
    icon: await dataUrl(`https://raw.githubusercontent.com/${UPSTREAM.repo}/HEAD/media/ghostex-marketplace-icon.png`),
  };
  const cal = gh("graphql", "-f", `query={ user(login: "${USER}") { contributionsCollection { contributionCalendar {
    totalContributions weeks { contributionDays { date contributionCount } } } } } }`)
    .data.user.contributionsCollection.contributionCalendar;
  const pilotReleases = gh(`repos/${USER}/pilot/releases?per_page=100`).length;

  write("header", header);
  write("h-shipped", (t) => heading("Shipped.", t));
  write("h-upstream", (t) => heading("Upstream.", t, 160));
  write("h-lately", (t) => heading("Lately.", t, 120));
  const pilot = { version: latestTag("pilot") };
  write("pilot", (t) => pilotCard(pilot, t));
  for (const [i, p] of SHIPPED.entries()) { p.version = latestTag(p.repo); write(p.repo, (t) => shippedRow(p, t, i)); }
  write("ghostex", (t) => upstreamCard(ghostex, t));
  write("stat-contributions", (t) => statTile(compact(cal.totalContributions), "contributions, past year", t, 0));
  write("stat-prs", (t) => statTile(String(prs.length), "PRs merged upstream", t, 1));
  write("stat-releases", (t) => statTile(String(pilotReleases), "Pilot releases", t, 2));
  write("chart", (t) => chart(activeWeeks(cal.weeks), t));

  const readme = new URL("README.md", ROOT);
  const md = readFileSync(readme, "utf8");
  if (!md.includes("<!-- prs:start -->")) throw new Error("README has no prs markers");
  writeFileSync(readme, md.replace(/(<!-- prs:start -->)[\s\S]*?(<!-- prs:end -->)/, (_, a, b) => `${a}\n${prList(prs)}\n${b}`));
  console.log(`ghostex ${ghostex.merged} merged, rank ${ghostex.rank}; ${prs.length} PRs; pilot ${pilot.version}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
