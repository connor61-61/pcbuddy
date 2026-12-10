// Builds the static SEO pages (game guides, how-it-works, robots/sitemap)
// from the data inside index.html, so there's only one copy of the numbers.
//
// Run from the repo root:   node tools/build-pages.js
// Optional (adds sitemap):  SITE_URL=https://your-site.netlify.app node tools/build-pages.js
// Then commit the generated files — Netlify just serves them.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replace(/\r\n/g, "\n");
const SITE_URL = (process.env.SITE_URL || "").replace(/\/$/, "");

function grab(re, what) {
  const m = html.match(re);
  if (!m) throw new Error("Couldn't find " + what + " in index.html");
  return m[0];
}
const code = [
  grab(/const GPU_TIERS = \{[\s\S]*?\n\};/, "GPU_TIERS"),
  grab(/const CPU_TIERS = \{[\s\S]*?\n\};/, "CPU_TIERS"),
  grab(/const GAMES = \[[\s\S]*?\n\];/, "GAMES"),
  grab(/const SETTINGS = \{[\s\S]*?\n\};/, "SETTINGS"),
  grab(/const RES_SCALE = \{[^\n]*\};/, "RES_SCALE"),
  grab(/const PRICES_CHECKED = "[^"]*";/, "PRICES_CHECKED"),
  grab(/function fpsRaw\([\s\S]*?\n\}/, "fpsRaw"),
  grab(/function fpsForGame\([\s\S]*?\n\}/, "fpsForGame"),
  "this.out = { GPU_TIERS, CPU_TIERS, GAMES, SETTINGS, RES_SCALE, PRICES_CHECKED, fpsForGame, fpsRaw };"
].join("\n");
const ctx = {};
vm.runInNewContext(code, ctx);
const { GPU_TIERS, CPU_TIERS, GAMES, PRICES_CHECKED, fpsForGame } = ctx.out;

const REF_CPU = "RYZEN 5 5600";
const GPUS = ["GTX 1060 6GB", "GTX 1660 SUPER", "RX 6600", "RTX 2070", "RTX 3060", "RTX 3060 TI", "RX 6700 XT", "RTX 4060", "RTX 5060",
  "RTX 3070", "RX 9060 XT", "RX 7800 XT", "RTX 4070", "RTX 5070", "RX 9070 XT", "RTX 4080", "RTX 5080", "RTX 4090", "RTX 5090"];
const CPUS = ["I5-4690", "RYZEN 5 2600", "I5-10400F", "RYZEN 5 3600", "RYZEN 5 5600", "I5-12400F", "RYZEN 7 5800X3D", "I5-14600K", "RYZEN 7 7800X3D", "RYZEN 7 9800X3D"];
[...GPUS, ...CPUS, REF_CPU].forEach(k => { if (!(k in GPU_TIERS) && !(k in CPU_TIERS)) throw new Error("Unknown part " + k); });

const pretty = k => k.replace(/^I([3579])-/, "Core i$1-").replace(/\bTI\b/g, "Ti").replace(/SUPER/g, "Super")
  .replace(/^RYZEN/, "Ryzen").replace(/^(RX|RTX|GTX) /, "$1 ");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cpuOnlyFps = (g, cpuKey) => Math.round(Math.min(60 * Math.pow(CPU_TIERS[cpuKey] / g.cpuReq, 0.8), g.cap || 400) / 5) * 5;
const fmt = (g, f) => f >= (g.cap || 400) ? `${f}${g.cap ? " (cap)" : "+"}` : String(f);

const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet">`;
const CSS = `<style>
:root{--bg:#0a0d0a;--panel:#10160f;--panel2:#0c110c;--line:#243228;--soft:#182119;--copper:#cf8a4f;--copper2:#e8a868;--signal:#7fd1a0;--warn:#e3b25f;--alert:#e2665a;--text:#e9efe7;--dim:#8a9a8d}
*{box-sizing:border-box}body{margin:0;font-family:'IBM Plex Sans',system-ui,sans-serif;color:var(--text);background:var(--bg);background-image:linear-gradient(rgba(127,209,160,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(127,209,160,.05) 1px,transparent 1px);background-size:64px 64px;padding:40px 18px 60px;line-height:1.6}
.wrap{max-width:860px;margin:0 auto}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;font-size:14px}.top a{color:var(--text);text-decoration:none;font-family:'Archivo',sans-serif;font-weight:800;font-size:19px}.top nav a{font-family:inherit;font-weight:500;font-size:14px;color:var(--copper);margin-left:16px}
.panel{background:linear-gradient(180deg,var(--panel),var(--panel2));border:1px solid var(--line);padding:36px 40px;clip-path:polygon(20px 0,100% 0,100% calc(100% - 20px),calc(100% - 20px) 100%,0 100%,0 20px)}@media(max-width:620px){.panel{padding:26px 20px}}
h1{font-family:'Archivo',sans-serif;font-size:32px;line-height:1.15;margin:0 0 10px;background:linear-gradient(90deg,#cfe4d7,#f0c896);-webkit-background-clip:text;background-clip:text;color:transparent}
h2{font-family:'Archivo',sans-serif;font-size:19px;margin:34px 0 8px}p{margin:8px 0;color:#d5ddd3}.dim{color:var(--dim);font-size:13.5px}
.answer{border-left:2px solid var(--signal);background:rgba(127,209,160,.06);padding:12px 16px;margin:18px 0}
table{width:100%;border-collapse:collapse;font-family:'IBM Plex Mono',monospace;font-size:13.5px;margin-top:8px}th{text-align:right;font-weight:500;color:var(--dim);font-size:11.5px;padding:0 0 8px;border-bottom:1px solid var(--line)}th:first-child,td:first-child{text-align:left}td{text-align:right;padding:9px 0;border-bottom:1px solid var(--soft)}
.g{color:var(--signal)}.w{color:var(--warn)}.b{color:var(--alert)}
.cta{display:inline-block;margin-top:22px;padding:14px 22px;background:linear-gradient(90deg,var(--copper),var(--copper2));color:#0a0d0a;font-weight:600;text-decoration:none;clip-path:polygon(12px 0,100% 0,100% 100%,0 100%,0 12px)}
.links{columns:2;padding-left:18px}.links a,a{color:var(--copper)}footer{margin-top:26px;text-align:center;font-size:12.5px;color:#6b7180}
</style>`;
const page = (title, desc, canonicalPath, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${SITE_URL ? `<link rel="canonical" href="${SITE_URL}${canonicalPath}">` : ""}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta name="theme-color" content="#0a0d0a">
${FONT}
${CSS}
</head>
<body>
<div class="wrap">
<div class="top"><a href="/">PCBuddy</a><nav><a href="/games/">Games</a><a href="/how-it-works/">How we estimate</a></nav></div>
<main class="panel">
${body}
</main>
<footer>Estimates, not benchmarks — see <a href="/how-it-works/">how we estimate</a>. Data last checked ${esc(PRICES_CHECKED)}.<br>PCBuddy is free and runs entirely in your browser.</footer>
</div>
</body>
</html>
`;
const art = k => (/^(RTX|RX)/.test(pretty(k)) ? "an " : "a ");
const cls = f => f >= 60 ? "g" : f >= 30 ? "w" : "b";

function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  written.push(rel);
}
const written = [];

// ---------- One page per game ----------
GAMES.forEach(g => {
  const rows = GPUS.map(k => {
    const f = ["1080p", "1440p", "4k"].map(r => fpsForGame(g, r, CPU_TIERS[REF_CPU], GPU_TIERS[k], "high"));
    return `<tr><td>${pretty(k)}</td>${f.map(x => `<td class="${cls(x)}">${fmt(g, x)}</td>`).join("")}</tr>`;
  }).join("\n");
  const cheapestGpu = (target, res) => GPUS.slice().sort((a, b) => GPU_TIERS[a] - GPU_TIERS[b])
    .find(k => fpsForGame(g, res, CPU_TIERS[REF_CPU], GPU_TIERS[k], "high") >= target);
  const cheapestCpu = target => CPUS.find(k => cpuOnlyFps(g, k) >= target);
  const g60 = cheapestGpu(60, "1080p"), g144 = cheapestGpu(144, "1080p"), g60q = cheapestGpu(60, "1440p");
  const c60 = cheapestCpu(60), c144 = cheapestCpu(144);
  let answer = `For about <strong>60 FPS at 1080p on High</strong>, you need roughly ${g60 ? `${art(g60)}<strong>${pretty(g60)}</strong>` : "a faster graphics card than any on our list"} or better, with ${c60 ? `a CPU around the <strong>${pretty(c60)}</strong>` : "a very fast CPU"} or newer.`;
  if (g.cap) answer += ` ${esc(g.name)} is locked to ${g.cap} FPS by the game, so faster hardware mainly keeps it steady.`;
  else answer += ` For <strong>144 FPS</strong>: ${g144 && c144 ? `about ${art(g144)}${pretty(g144)} and ${art(c144)}${pretty(c144)}-class CPU` : "even the fastest hardware will struggle at High — drop settings or use upscaling"}.`;
  if (g60q) answer += ` At 1440p, plan on ${art(g60q)}${pretty(g60q)} or better for 60 FPS.`;
  const cpuRows = CPUS.map(k => { const f = cpuOnlyFps(g, k); return `<tr><td>${pretty(k)}</td><td class="${cls(f)}">${fmt(g, f)}</td></tr>`; }).join("\n");
  const others = GAMES.filter(o => o !== g).map(o => `<li><a href="/games/${o.slug}/">Can my PC run ${esc(o.name)}?</a></li>`).join("");
  const title = `Can my PC run ${g.name}? FPS by graphics card (1080p, 1440p, 4K) — PCBuddy`;
  const desc = `Estimated ${g.name} FPS for ${GPUS.length} graphics cards at 1080p, 1440p and 4K, the GPU and CPU you need for 60 and 144 FPS, and a free checker for your exact PC.`;
  write(`games/${g.slug}/index.html`, page(title, desc, `/games/${g.slug}/`, `
<h1>Can my PC run ${esc(g.name)}?</h1>
<div class="answer">${answer}</div>
<a class="cta" href="/?game=${g.slug}">Check your exact PC for ${esc(g.name)} →</a>
<h2>Estimated ${esc(g.name)} FPS by graphics card</h2>
<p class="dim">High settings, no upscaling or frame generation, paired with a Ryzen 5 5600-class CPU. Green = 60+ FPS, yellow = 30–59, red = under 30.</p>
<table><thead><tr><th>Graphics card</th><th>1080p</th><th>1440p</th><th>4K</th></tr></thead><tbody>
${rows}
</tbody></table>
<h2>How much your CPU matters</h2>
<p class="dim">The most FPS each CPU can feed in ${esc(g.name)} with a fast graphics card (1080p, High). If this is lower than your GPU's number above, the CPU is your limit.</p>
<table><thead><tr><th>CPU</th><th>Max FPS</th></tr></thead><tbody>
${cpuRows}
</tbody></table>
<p class="dim" style="margin-top:18px;">These are estimates from relative performance tiers, checked against published benchmarks where we have them — real FPS changes with drivers, game patches, maps and upscaling (DLSS/FSR can add a lot). Found a number that's off? Use "Report a wrong result" on the <a href="/?game=${g.slug}">checker</a>.</p>
<h2>Other games</h2>
<ul class="links">${others}</ul>`));
});

// ---------- Game index ----------
write("games/index.html", page("Can my PC run it? FPS estimates for popular games — PCBuddy",
  `Estimated FPS for ${GAMES.length} popular games across common graphics cards, plus what you need for 60 and 144 FPS.`, "/games/", `
<h1>Can my PC run it?</h1>
<p>Pick a game to see estimated FPS for common graphics cards at 1080p, 1440p and 4K — and what you'd need for 60 or 144 FPS.</p>
<ul class="links">${GAMES.map(g => `<li><a href="/games/${g.slug}/">${esc(g.name)}</a></li>`).join("")}</ul>
<a class="cta" href="/">Analyze your whole PC →</a>`));

// ---------- How we estimate ----------
write("how-it-works/index.html", page("How PCBuddy estimates FPS, bottlenecks and upgrades",
  "What PCBuddy's numbers are based on, how accurate they are, and where the prices come from.", "/how-it-works/", `
<h1>How we estimate</h1>
<p>PCBuddy is a free tool that runs entirely in your browser. Here's exactly what's behind the numbers — and where they can be wrong.</p>
<h2>Performance tiers</h2>
<p>Every CPU and graphics card gets a <strong>performance tier</strong> on one shared scale, based on how they compare in gaming benchmarks. Tiers let us compare a 10-year-old i5 with a brand-new Ryzen without needing a benchmark of every possible pairing. We cover ${Object.keys(CPU_TIERS).length} CPUs and ${Object.keys(GPU_TIERS).length} graphics cards.</p>
<h2>FPS estimates</h2>
<p>Each game has a "demand" level for the GPU and CPU. Your estimated FPS is whichever of the two runs out first — that's what a bottleneck is. Higher resolutions and settings raise the GPU demand. Some games are calibrated against published benchmarks (e.g. Cyberpunk 2077, Fortnite and Valorant); others are rough estimates. Treat FPS as roughly <strong>±30%</strong>, and expect more with DLSS/FSR upscaling or frame generation, which we don't count.</p>
<h2>Bottlenecks</h2>
<p>We flag a bottleneck when one part is clearly stronger than the other <em>for your resolution</em> — at 4K the graphics card does most of the work, so an older CPU matters much less than at 1080p.</p>
<h2>Power supply</h2>
<p>We add up typical full-load power for your CPU and GPU (using official power figures for common parts), add ~90W for the rest of the system, and recommend 30% headroom on top.</p>
<h2>Prices</h2>
<p>Upgrade prices were last checked in ${esc(PRICES_CHECKED)}: new graphics cards from Tom's Hardware's GPU price index, CPUs and RAM from its CPU and RAM price indexes, and used graphics cards from recent eBay sold prices. Prices have been unusually high and fast-moving because of the 2025–2026 memory shortage, so always check the live price before buying. Motherboard prices are our own rough estimates for a basic board.</p>
<h2>Affiliate links</h2>
<p>"View price" links go to Amazon and may earn PCBuddy a small commission at no cost to you. That never changes which parts we suggest — suggestions come only from the performance math above. "Find used" links go to eBay search and earn nothing.</p>
<h2>Privacy</h2>
<p>Everything you type stays in your browser. "Detect my GPU" reads the graphics name your browser already exposes to websites; it isn't sent anywhere. The only thing ever sent is a report you choose to submit.</p>
<h2>Found a mistake?</h2>
<p>Run your PC through the <a href="/">checker</a> and hit "Report a wrong result" — reports go straight to us and help fix the data.</p>`));

// ---------- robots / sitemap ----------
const urls = ["/", "/games/", "/how-it-works/", ...GAMES.map(g => `/games/${g.slug}/`)];
write("robots.txt", `User-agent: *\nAllow: /\n${SITE_URL ? `Sitemap: ${SITE_URL}/sitemap.xml\n` : ""}`);
if (SITE_URL) {
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE_URL}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
}
console.log("Wrote " + written.length + " files" + (SITE_URL ? "" : " (no sitemap — set SITE_URL to add one)"));
