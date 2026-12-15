#!/usr/bin/env node
// Writes the whole profile: README.md and its images in assets/ (each in a
// -dark and a -light version). Live numbers come from `gh api`, so it runs the
// same on a laptop (gh login) and in Actions (GH_TOKEN). Design: "Brushwork"
// (designer round 3, picked by Sven 2026-12-11): Pilot's brush in four colours,
// Unbounded and Geist, every stroke paints itself once on load.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const USER = "banozz0";
const HOOK = "If I do it twice, I build a tool for it.";
const PILOT = "Rice your Mac, drive it from the keyboard.";
const SHIPPED = [
  { repo: "easy-cd", text: "Type ecd, pick a folder, you’re there." },
  { repo: "hermes-context", text: "Every Hermes agent in your menu bar." },
  { repo: "telegram-tools", text: "The Telegram jobs that are oddly hard." },
  { repo: "discord-tools", text: "The same, for your Discord bot." },
];
const UPSTREAM = "maddada/Ghostex";
// How many sponsors chose to stay private. By hand: the daily workflow's token
// cannot see private sponsorships, so a live count would drop to 0 there.
const PRIVATE_SPONSORS = 1;
// Logins of those private sponsors who later said they may be named: each one
// listed here shows as an avatar in place of one silhouette.
const NAMED_SPONSORS = [];
const THANKS = "Thank you for the support.";
const LINKS = [
  { id: "mail", label: "Email", href: "mailto:banozz.dev@gmail.com" },
  { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/banozzdev/" },
  { id: "x", label: "X", href: "https://x.com/banozz_" },
  { id: "shipper", label: "Shipper Club", href: "https://shipper.club" },
  { id: "sponsor", label: "Sponsor", href: "https://github.com/sponsors/banozz0" },
];

const ROOT = new URL("../", import.meta.url);
const OUT = new URL("assets/", ROOT);
const THEMES = {
  dark: { ink: "#f2f2f2", dim: "#9a9aa0", tile: "#1c1c1f", tileLine: "#2e2e33" },
  light: { ink: "#0a0a0a", dim: "#5f6168", tile: "#f4f4f5", tileLine: "#dedee2" },
};
const P = { mint: "#3ddc97", coral: "#ff6b4a", sky: "#3fa9f5", sun: "#ffc22e", purple: "#a77bff" };
// Mint stays Pilot's own; everything else takes these in turn.
const PAL = [P.coral, P.sky, P.sun, P.purple];
const W = 860;

const gh = (...args) => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8" }));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

// --- fonts, brush, motion ----------------------------------------------------

const FONT = { G3: "geist-300", G4: "geist-400", G6: "geist-600", GM: "geistmono-400", UB: "unbounded-700" };
const fontCss = (fams) => fams.map((f) =>
  `@font-face{font-family:'${f}';src:url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${FONT[f]}.woff2`, ROOT)).toString("base64")}) format('woff2')}`).join("");
const BRUSH = [...readFileSync(new URL("brush.svg", import.meta.url), "utf8").matchAll(/<path d="([^"]+)"[^>]*fill-opacity="([^"]+)"/g)]
  .map(([, d, o]) => ({ d, o }));

// Each animated element rests on its final frame; reduced motion shows it still.
const MOTION = `
.draw{stroke-dasharray:1 2;animation:draw var(--d,1s) cubic-bezier(.6,0,.2,1) var(--t,0s) both}
.rise{animation:rise .7s cubic-bezier(.2,.7,.2,1) var(--t,0s) both}
.fade{animation:fade .6s ease var(--t,0s) both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
const t = (s, d) => `style="--t:${s.toFixed(2)}s${d ? `;--d:${d}s` : ""}"`;

function svg({ w, h, label, fonts, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>${fontCss(fonts)}${MOTION}</style>
${body}
</svg>
`;
}

let uid = 0;
// Pilot's brush, revealed left to right (or bottom to top) by a thick mask line that draws.
function brush(x, y, w, h, color, delay, { vertical = false, dur = 0.8 } = {}) {
  const id = `m${uid++}`;
  const paths = BRUSH.map((p) => `<path d="${p.d}" fill="${color}" fill-opacity="${p.o}"/>`).join("");
  const art = vertical
    ? `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 40 400" preserveAspectRatio="none"><g transform="translate(0 400) rotate(-90)">${paths}</g></svg>`
    : `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 400 40" preserveAspectRatio="none">${paths}</svg>`;
  const line = vertical ? `M${x + w / 2},${y + h + 2} L${x + w / 2},${y - 2}` : `M${x - 2},${y + h / 2} L${x + w + 2},${y + h / 2}`;
  return `<mask id="${id}" maskUnits="userSpaceOnUse"><path class="draw" pathLength="1" ${t(delay, dur)} d="${line}" stroke="#fff" stroke-width="${(vertical ? w : h) * 3}" fill="none"/></mask>
<g mask="url(#${id})">${art}</g>`;
}

// --- images ------------------------------------------------------------------

const header = (c) => svg({ w: W, h: 300, label: `Banozz. ${HOOK}`, fonts: ["UB", "G3"], body: `
<text class="rise" x="${W / 2}" y="112" text-anchor="middle" font-family="UB" font-size="96" fill="${c.ink}">Banozz.</text>
${brush(W / 2 - 240, 146, 480, 28, c.ink, 0.4, { dur: 0.9 })}
<text class="fade" ${t(1.6)} x="${W / 2}" y="250" text-anchor="middle" font-family="G3" font-size="36" fill="${c.dim}">${esc(HOOK)}</text>` });

const swatch = (l, i) => (c) => {
  const w = Math.max(56, l.label.length * 10 + 40), d = 0.2 + i * 0.15;
  return svg({ w, h: 56, label: l.label, fonts: ["G6"], body: `${brush(0, 0, w, 58, PAL[i % 4], d, { dur: 0.45 })}
<text class="fade" ${t(d + 0.15)} x="${w / 2}" y="29" text-anchor="middle" font-family="G6" font-size="18" fill="#0a0a0a">${esc(l.label)}</text>` });
};

const pilotLogo = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s / 1024})"><rect x="8" y="8" width="1008" height="1008" rx="232" fill="${c.tile}" stroke="${c.tileLine}" stroke-width="16"/>
${[[242, 242, P.mint], [534, 242, c.ink], [242, 534, c.ink], [534, 534, c.ink]].map(([sx, sy, col], i) =>
  `<rect class="rise" ${t(0.15 + i * 0.12)} x="${sx}" y="${sy}" width="248" height="248" rx="58" fill="${col}"/>`).join("")}</g>`;

const pilotRow = (tag) => (c) => svg({ w: W, h: 230, label: `Pilot ${tag}: ${PILOT}`, fonts: ["UB", "G4", "GM"], body: `
${pilotLogo(0, 20, 150, c)}
<text x="186" y="92" font-family="UB" font-size="64" fill="${c.ink}">Pilot.</text>
${brush(186, 108, 250, 20, P.mint, 0.5)}
<text x="186" y="178" font-family="G4" font-size="30" fill="${c.dim}">${esc(PILOT)}</text>
<text x="${W}" y="80" text-anchor="end" font-family="GM" font-size="26" fill="${c.dim}">${esc(tag)} · free</text>` });

const row = (p, i) => (c) => svg({ w: W, h: 150, label: `${p.repo} ${p.tag}: ${p.text}`, fonts: ["G6", "G4", "GM"], body: `
<text x="0" y="52" font-family="G6" font-size="38" fill="${c.ink}">${esc(p.repo)}</text>
${brush(0, 64, p.repo.length * 20.5, 16, PAL[i % 4], 0.2 + i * 0.12, { dur: 0.6 })}
<text x="${W}" y="50" text-anchor="end" font-family="GM" font-size="26" fill="${c.dim}">${esc(p.tag)}</text>
<text x="0" y="122" font-family="G4" font-size="30" fill="${c.dim}">${esc(p.text)}</text>` });

const ghostexRow = (g) => (c) => svg({ w: W, h: 200, label: `Ghostex: ${g.merged} PRs merged, #${g.rank} contributor`, fonts: ["UB", "G6", "G4", "GM"], body: `
<clipPath id="gx"><rect x="0" y="30" width="120" height="120" rx="28"/></clipPath>
<image href="${g.icon}" x="0" y="30" width="120" height="120" clip-path="url(#gx)"/>
<text x="152" y="82" font-family="G6" font-size="40" fill="${c.ink}">Ghostex</text>
<text x="152" y="124" font-family="G4" font-size="28" fill="${c.dim}">#${g.rank} contributor · ★ ${compact(g.stars)}</text>
<text x="${W}" y="104" text-anchor="end" font-family="UB" font-size="80" fill="${c.ink}">${g.merged}</text>
${brush(W - 130, 118, 130, 18, P.sky, 0.4, { dur: 0.6 })}
<text x="${W}" y="172" text-anchor="end" font-family="GM" font-size="24" fill="${c.dim}">PRs merged</text>` });

// GitHub's own plain person, for a sponsor without a picture.
const person = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy - r * 0.22}" r="${r * 0.32}" fill="${c.dim}"/>
<ellipse cx="${cx}" cy="${cy + r * 0.8}" rx="${r * 0.62}" ry="${r * 0.56}" fill="${c.dim}"/>`;

// One right-aligned row of five circles; past five, the last one counts the rest.
const sponsorsRow = (people, label) => (c) => {
  const R = 42, STEP = 96, FIT = 5, cy = 74;
  const shown = people.length > FIT ? people.slice(0, FIT - 1) : people;
  const rest = people.length - shown.length;
  const faces = rest ? [...shown, { more: `+${rest}` }] : shown;
  const circles = faces.map((f, i) => {
    const cx = W - R - 2 - (faces.length - 1 - i) * STEP;
    const art = f.more
      ? `<text x="${cx}" y="${cy + 9}" text-anchor="middle" font-family="GM" font-size="26" fill="${c.ink}">${f.more}</text>`
      : `<clipPath id="sp${i}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath><g clip-path="url(#sp${i})">${f.avatar
        ? `<image href="${f.avatar}" x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}"/>` : person(cx, cy, R, c)}</g>`;
    return `<g class="rise" ${t(0.3 + i * 0.12)}><circle cx="${cx}" cy="${cy}" r="${R}" fill="${c.tile}" stroke="${c.tileLine}" stroke-width="2"/>${art}</g>`;
  }).join("\n");
  return svg({ w: W, h: 150, label, fonts: ["G6", "G4", "GM"], body: `
<text x="0" y="52" font-family="G6" font-size="40" fill="${c.ink}">Sponsors</text>
${brush(0, 64, 172, 16, P.coral, 0.2, { dur: 0.6 })}
<text x="0" y="122" font-family="G4" font-size="28" fill="${c.dim}">${esc(THANKS)}</text>
${circles}` });
};

const lately = (s) => (c) => {
  const num = (x, v, l, col, i) => `<text x="${x}" y="84" font-family="UB" font-size="64" fill="${c.ink}">${v}</text>${brush(x, 98, v.length * 44, 16, col, 0.2 + i * 0.25, { dur: 0.5 })}
<text x="${x}" y="160" font-family="G4" font-size="28" fill="${c.dim}">${l}</text>`;
  return svg({ w: W, h: 190, label: `Lately: ${s.contrib} contributions in the past year, ${s.prs} PRs merged upstream, ${s.releases} Pilot releases`, fonts: ["UB", "G4"], body: `
${num(0, compact(s.contrib), "contributions", P.purple, 0)}${num(330, String(s.prs), "PRs upstream", P.sun, 1)}${num(620, String(s.releases), "Pilot releases", P.sky, 2)}` });
};

// --- data --------------------------------------------------------------------

async function dataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return `data:${res.headers.get("content-type") || "image/png"};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}
const latestTag = (repo) => gh(`repos/${USER}/${repo}/releases/latest`).tag_name;

// Public sponsors, live. A token that may not read them leaves only the private
// ones on the card, so the daily job still passes.
function publicSponsors() {
  try {
    return gh("graphql", "-f", `query={ user(login: "${USER}") { sponsorshipsAsMaintainer(first: 100, includePrivate: false) { nodes { sponsorEntity { ... on User { login } ... on Organization { login } } } } } }`)
      .data.user.sponsorshipsAsMaintainer.nodes.map((n) => n.sponsorEntity?.login).filter(Boolean);
  } catch (e) {
    console.warn(`public sponsors not read, showing the private ones only: ${e.message}`);
    return [];
  }
}

// Named people first, then one silhouette per private sponsor. A picture that
// will not load becomes a silhouette too.
async function sponsors() {
  const logins = [...new Set([...publicSponsors(), ...NAMED_SPONSORS])];
  const named = await Promise.all(logins.map(async (login) =>
    ({ login, avatar: await dataUrl(`https://github.com/${login}.png?size=168`).catch(() => null) })));
  const unnamed = Math.max(0, PRIVATE_SPONSORS - NAMED_SPONSORS.length);
  return [...named, ...Array.from({ length: unnamed }, () => ({}))];
}

function mergedPrs() {
  // is:public, or a run under Sven's own login lists private repos' PR titles.
  const q = `is:pr is:merged is:public author:${USER} -user:${USER}`;
  const items = [];
  for (let page = 1; ; page++) {
    const r = gh("-X", "GET", "search/issues", "-f", `q=${q}`, "-f", "per_page=100", "-f", `page=${page}`);
    items.push(...r.items);
    if (items.length >= r.total_count || r.items.length === 0) return items;
  }
}

// The collapsible list of every merged PR, grouped by repo, busiest first.
function prList(prs) {
  const by = new Map();
  for (const p of prs) {
    const repo = p.repository_url.replace("https://api.github.com/repos/", "");
    by.set(repo, [...(by.get(repo) || []), p]);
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

// --- README ------------------------------------------------------------------

const pic = (name, alt, href, width = "100%") =>
  `<a href="${href}"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img alt="${esc(alt)}" src="assets/${name}-light.svg"${width ? ` width="${width}"` : ""}></picture></a>`;

async function main() {
  mkdirSync(OUT, { recursive: true });
  const write = (name, make) => {
    for (const [mode, c] of Object.entries(THEMES)) writeFileSync(new URL(`${name}-${mode}.svg`, OUT), make(c));
  };

  const prs = mergedPrs();
  const people = gh(`repos/${UPSTREAM}/contributors?per_page=100`).filter((c) => c.type === "User");
  const ghostex = {
    stars: gh(`repos/${UPSTREAM}`).stargazers_count,
    merged: prs.filter((p) => p.repository_url.endsWith(`/${UPSTREAM}`)).length,
    rank: people.findIndex((c) => c.login === USER) + 1,
    icon: await dataUrl(`https://raw.githubusercontent.com/${UPSTREAM}/HEAD/media/ghostex-marketplace-icon.png`),
  };
  const contrib = gh("graphql", "-f", `query={ user(login: "${USER}") { contributionsCollection { contributionCalendar { totalContributions } } } }`)
    .data.user.contributionsCollection.contributionCalendar.totalContributions;
  const pilotTag = latestTag("pilot");
  // An archived repo shows "archived" in place of its release tag.
  for (const p of SHIPPED) p.tag = gh(`repos/${USER}/${p.repo}`).archived ? "archived" : latestTag(p.repo);

  write("header", header);
  LINKS.forEach((l, i) => write(`link-${l.id}`, swatch(l, i)));
  write("pilot", pilotRow(pilotTag));
  SHIPPED.forEach((p, i) => write(p.repo, row(p, i)));
  write("ghostex", ghostexRow(ghostex));
  const backers = await sponsors();
  const logins = backers.flatMap((b) => b.login || []);
  const sponsorsAlt = `Sponsors${logins.length ? ` (${logins.join(", ")})` : ""}: ${THANKS}`;
  write("sponsors", sponsorsRow(backers, sponsorsAlt));
  write("lately", lately({
    contrib, prs: prs.length,
    releases: gh(`repos/${USER}/pilot/releases?per_page=100`).length,
  }));

  writeFileSync(new URL("README.md", ROOT), `<!-- Written by scripts/build-profile.mjs; edit the script, not this file. -->
${pic("header", `Banozz. ${HOOK}`, `https://github.com/${USER}`)}

<div align="center">
<p>${LINKS.map((l) => pic(`link-${l.id}`, l.label, l.href, "")).join(" ")}</p>
</div>

<p>${pic("pilot", `Pilot ${pilotTag}: ${PILOT}`, `https://github.com/${USER}/pilot`)}<br>
${SHIPPED.map((p) => pic(p.repo, `${p.repo} ${p.tag}: ${p.text}`, `https://github.com/${USER}/${p.repo}`)).join("<br>\n")}</p>

<p>${pic("ghostex", `Ghostex: ${ghostex.merged} PRs merged`, `https://github.com/${UPSTREAM}/pulls?q=is%3Apr+author%3A${USER}+is%3Amerged`)}</p>

<p>${pic("sponsors", sponsorsAlt, `https://github.com/sponsors/${USER}`)}</p>

<p>${pic("lately", "Lately: contributions, PRs merged upstream, Pilot releases", `https://github.com/${USER}`)}</p>

${prList(prs)}
`);
  console.log(`ghostex ${ghostex.merged} merged, rank ${ghostex.rank}; ${prs.length} PRs; pilot ${pilotTag}; sponsors ${logins.length} named, ${backers.length - logins.length} private`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
