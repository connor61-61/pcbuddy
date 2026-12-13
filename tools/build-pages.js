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
  grab(/const CPU_FPS_BASE = [^\n]*/, "CPU_FPS_BASE"),
  grab(/function cpuFps\([^\n]*/, "cpuFps"),
  grab(/function fpsRaw\([\s\S]*?\n\}/, "fpsRaw"),
  grab(/function fpsForGame\([\s\S]*?\n\}/, "fpsForGame"),
  grab(/const CPU_SOCKETS = \{[\s\S]*?\n\};/, "CPU_SOCKETS"),
  grab(/const GPU_UPGRADES = \[[\s\S]*?\n\];/, "GPU_UPGRADES"),
  grab(/const CPU_UPGRADES = \[[\s\S]*?\n\];/, "CPU_UPGRADES"),
  grab(/const USED_GPUS = \[[\s\S]*?\n\];/, "USED_GPUS"),
  grab(/const RAM_TYPE = \{[^\n]*\};/, "RAM_TYPE"),
  grab(/const BOARD_USD = \{[^\n]*\};/, "BOARD_USD"),
  grab(/const RAM_USD = \{[^\n]*\};/, "RAM_USD"),
  grab(/const COOLER_USD = \d+;/, "COOLER_USD"),
  "this.out = { cpuFps, GPU_TIERS, CPU_TIERS, GAMES, SETTINGS, RES_SCALE, PRICES_CHECKED, fpsForGame, fpsRaw, CPU_SOCKETS, GPU_UPGRADES, CPU_UPGRADES, USED_GPUS, RAM_TYPE, BOARD_USD, RAM_USD, COOLER_USD };"
].join("\n");
const ctx = {};
vm.runInNewContext(code, ctx);
const { GPU_TIERS, CPU_TIERS, GAMES, PRICES_CHECKED, fpsForGame } = ctx.out;
const O = ctx.out;
// Same "longest key contained in the name" matching the main site uses.
const cmp = x => x.toUpperCase().replace(/[\s-]/g, "");
const keyFor = (name, table) => { const n = cmp(name); let best = null; for (const k of Object.keys(table)) if (n.includes(cmp(k)) && (!best || cmp(k).length > cmp(best).length)) best = k; if (!best) throw new Error("No tier for " + name); return best; };

const REF_CPU = "RYZEN 5 5600";
const GPUS = ["GTX 1060 6GB", "GTX 1660 SUPER", "RX 6600", "RTX 2070", "RTX 3060", "RTX 3060 TI", "RX 6700 XT", "RTX 4060", "RTX 5060",
  "RTX 3070", "RX 9060 XT", "RX 7800 XT", "RTX 4070", "RTX 5070", "RX 9070 XT", "RTX 4080", "RTX 5080", "RTX 4090", "RTX 5090"];
const CPUS = ["I5-4690", "RYZEN 5 2600", "I5-10400F", "RYZEN 5 3600", "RYZEN 5 5600", "I5-12400F", "RYZEN 7 5800X3D", "I5-14600K", "RYZEN 7 7800X3D", "RYZEN 7 9800X3D"];
[...GPUS, ...CPUS, REF_CPU].forEach(k => { if (!(k in GPU_TIERS) && !(k in CPU_TIERS)) throw new Error("Unknown part " + k); });

const pretty = k => k.replace(/^I([3579])-/, "Core i$1-").replace(/\bTI\b/g, "Ti").replace(/SUPER/g, "Super")
  .replace(/^RYZEN/, "Ryzen").replace(/^(RX|RTX|GTX) /, "$1 ");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cpuOnlyFps = (g, cpuKey) => Math.round(Math.min(ctx.out.cpuFps(CPU_TIERS[cpuKey], g.cpuReq), g.cap || 400) / 5) * 5;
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
.top nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px 16px}.top nav a{margin-left:0}.top nav a.cur{color:var(--text);box-shadow:0 2px 0 var(--copper)}.top nav .themebtn{margin-left:0}
@media(max-width:560px){.top{align-items:flex-start;gap:12px}.top nav{gap:6px 12px;font-size:13px}}
.hero{margin:-36px -40px 22px;padding:34px 40px 26px;background:linear-gradient(135deg,hsl(var(--h) 45% 17%),hsl(calc(var(--h) + 35) 35% 9%));border-bottom:1px solid var(--line);position:relative;overflow:hidden}
.hero::after{content:"";position:absolute;right:-40px;top:-40px;width:220px;height:220px;border:1px solid hsl(var(--h) 60% 60% / .25);border-radius:50%;box-shadow:0 0 0 30px hsl(var(--h) 60% 60% / .05),0 0 0 70px hsl(var(--h) 60% 60% / .04)}
.hero .cat{font-family:'IBM Plex Mono',monospace;font-size:11.5px;letter-spacing:.6px;text-transform:uppercase;color:hsl(var(--h) 70% 72%)}
.hero h1{margin-top:6px}
@media(max-width:620px){.hero{margin:-26px -20px 20px;padding:26px 20px 20px}}
.badge{display:inline-block;margin-top:6px;padding:5px 11px;font-size:13px;font-weight:600;border:1px solid currentColor}
.badge.b1{color:var(--signal)}.badge.b2{color:#8fd0c0}.badge.b3{color:var(--warn)}.badge.b4{color:var(--alert)}
.chip{display:inline-block;font-family:'IBM Plex Sans',sans-serif;font-size:11.5px;font-weight:600;padding:2px 7px;border:1px solid currentColor;white-space:nowrap}
tr.t1 td:first-child{box-shadow:inset 3px 0 0 var(--signal);padding-left:10px}tr.t2 td:first-child{box-shadow:inset 3px 0 0 #8fd0c0;padding-left:10px}tr.t3 td:first-child{box-shadow:inset 3px 0 0 var(--warn);padding-left:10px}tr.t4 td:first-child{box-shadow:inset 3px 0 0 var(--alert);padding-left:10px}
.t1 .chip{color:var(--signal)}.t2 .chip{color:#8fd0c0}.t3 .chip{color:var(--warn)}.t4 .chip{color:var(--alert)}
.resbar{display:none;gap:6px;margin-top:10px}.resbar button{flex:1;background:none;border:1px solid var(--line);color:var(--dim);padding:8px;font:600 13px 'IBM Plex Mono',monospace;cursor:pointer}.resbar button[aria-pressed="true"]{color:var(--copper2);border-color:var(--copper)}
@media(max-width:560px){.resbar{display:flex}.restbl:not(.show-1080p) .c1080,.restbl:not(.show-1440p) .c1440,.restbl:not(.show-4k) .c4k{display:none}.restbl .ctier{display:none}}
.themebtn{background:none;border:1px solid var(--line);color:var(--dim);font:500 12px 'IBM Plex Mono',monospace;padding:5px 9px;cursor:pointer;margin-left:16px}
html[data-theme="light"]{--bg:#f2efe7;--panel:#fcfbf7;--panel2:#f5f2eb;--line:#d6d0c2;--soft:#e8e3d7;--copper:#a35d26;--copper2:#9a5218;--signal:#23784a;--warn:#946a12;--alert:#b93a30;--text:#1b201c;--dim:#5b645d}
html[data-theme="light"] body{background-image:linear-gradient(rgba(35,120,74,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(35,120,74,.06) 1px,transparent 1px)}
html[data-theme="light"] p{color:#2b322d}html[data-theme="light"] h1{background:linear-gradient(90deg,#1f4a31,#96501b);-webkit-background-clip:text;background-clip:text}
html[data-theme="light"] .hero{background:linear-gradient(135deg,hsl(var(--h) 55% 90%),hsl(calc(var(--h) + 35) 45% 95%))}html[data-theme="light"] .hero .cat{color:hsl(var(--h) 55% 32%)}
html[data-theme="light"] .badge.b2,html[data-theme="light"] .t2 .chip{color:#1f7a6a}html[data-theme="light"] tr.t2 td:first-child{box-shadow:inset 3px 0 0 #1f7a6a}
html[data-theme="light"] .cta{color:#fff}
</style>
<script>try{var t=localStorage.getItem("pcb-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}</script>`;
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
<meta property="og:type" content="website">
${SITE_URL ? `<meta property="og:url" content="${SITE_URL}${canonicalPath}">\n<meta property="og:image" content="${SITE_URL}/og-image.png">` : ""}
<meta name="twitter:card" content="summary_large_image">
${FONT}
${CSS}
</head>
<body>
<div class="wrap">
<div class="top"><a href="/" class="logo">PCBuddy</a><nav>${[["/", "← Check my PC"], ["/prices/", "Prices"], ["/play/", "Play"], ["/games/", "Games"], ["/how-it-works/", "How we estimate"]].map(([h, l]) => `<a href="${h}"${h !== "/" && canonicalPath.startsWith(h) ? ' class="cur" aria-current="page"' : ""}>${l}</a>`).join("")}<button type="button" class="themebtn" id="themebtn">Light mode</button></nav></div>
<main class="panel">
${body}
</main>
<footer>Estimates, not benchmarks — see <a href="/how-it-works/">how we estimate</a>. Data last checked ${esc(PRICES_CHECKED)}.<br>PCBuddy is free and runs entirely in your browser. As an Amazon Associate I earn from qualifying purchases.</footer>
</div>
<script>
(function(){var b=document.getElementById("themebtn");function s(t){document.documentElement.setAttribute("data-theme",t);b.textContent=t==="light"?"Dark mode":"Light mode";}
s(document.documentElement.getAttribute("data-theme")==="light"?"light":"dark");
b.addEventListener("click",function(){var t=document.documentElement.getAttribute("data-theme")==="light"?"dark":"light";s(t);try{localStorage.setItem("pcb-theme",t)}catch(e){}});
document.querySelectorAll(".resbar button").forEach(function(btn){btn.addEventListener("click",function(){var t=document.querySelector(".restbl");t.className="restbl show-"+btn.dataset.res;document.querySelectorAll(".resbar button").forEach(function(x){x.setAttribute("aria-pressed",x===btn?"true":"false")});});});})();
</script>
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
const CAT_LABEL = { esports: "Esports & competitive", popular: "Popular & casual", aaa: "Demanding AAA" };
const CAT_HUE = { esports: 190, popular: 140, aaa: 20 };
const hueFor = g => { let h = 0; for (const ch of g.slug) h = (h * 31 + ch.charCodeAt(0)) % 360; return (CAT_HUE[g.cat] + (h % 50) - 25 + 360) % 360; };
const tierOf = (g, f) => f >= 120 || (g.cap && f >= g.cap) ? ["t1", g.cap && f >= g.cap ? "Maxed out" : "Ultra-ready"] : f >= 60 ? ["t2", "Smooth"] : f >= 30 ? ["t3", "Playable"] : ["t4", "Struggles"];
GAMES.forEach(g => {
  const rows = GPUS.map(k => {
    const f = ["1080p", "1440p", "4k"].map(r => fpsForGame(g, r, CPU_TIERS[REF_CPU], GPU_TIERS[k], "high"));
    const [tc, tl] = tierOf(g, f[0]);
    return `<tr class="${tc}"><td>${pretty(k)}</td><td class="ctier"><span class="chip">${tl}</span></td>${f.map((x, i) => `<td class="${cls(x)} ${["c1080", "c1440", "c4k"][i]}">${fmt(g, x)}</td>`).join("")}</tr>`;
  }).join("\n");
  const cheapestGpu = (target, res) => GPUS.slice().sort((a, b) => GPU_TIERS[a] - GPU_TIERS[b])
    .find(k => fpsForGame(g, res, CPU_TIERS[REF_CPU], GPU_TIERS[k], "high") >= target);
  const cheapestCpu = target => CPUS.find(k => cpuOnlyFps(g, k) >= target);
  const g60 = cheapestGpu(60, "1080p"), g144 = cheapestGpu(144, "1080p"), g60q = cheapestGpu(60, "1440p");
  const t60 = g60 ? GPU_TIERS[g60] : 99;
  const badge = t60 <= 2.3 ? ["b1", "Runs on most PCs"] : t60 <= 4.6 ? ["b2", "Needs a mid-range GPU"] : t60 <= 9 ? ["b3", "Needs a strong GPU"] : ["b4", "Needs a high-end GPU"];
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
<div class="hero" style="--h:${hueFor(g)}"><div class="cat">${CAT_LABEL[g.cat] || "Game"}</div><h1>Can my PC run ${esc(g.name)}?</h1><div><span class="badge ${badge[0]}">${badge[1]}</span></div></div>
<div class="answer">${answer}</div>
<a class="cta" href="/?game=${g.slug}">Check your exact PC for ${esc(g.name)} →</a>
<h2>Estimated ${esc(g.name)} FPS by graphics card</h2>
<p class="dim">High settings, no upscaling or frame generation, paired with a Ryzen 5 5600-class CPU. Tier labels are for 1080p: Ultra-ready = 120+ FPS, Smooth = 60+, Playable = 30+, Struggles = under 30.</p>
<div class="resbar" role="group" aria-label="Resolution"><button type="button" data-res="1080p" aria-pressed="true">1080p</button><button type="button" data-res="1440p" aria-pressed="false">1440p</button><button type="button" data-res="4k" aria-pressed="false">4K</button></div>
<table class="restbl show-1080p"><thead><tr><th>Graphics card</th><th class="ctier">Tier (1080p)</th><th class="c1080">1080p</th><th class="c1440">1440p</th><th class="c4k">4K</th></tr></thead><tbody>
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
${Object.entries(CAT_LABEL).map(([cat, label]) => `<h2>${label}</h2><ul class="links">${GAMES.filter(g => g.cat === cat).map(g => `<li><a href="/games/${g.slug}/">${esc(g.name)}</a></li>`).join("")}</ul>`).join("")}
<a class="cta" href="/">Analyze your whole PC →</a>`));

// ---------- How we estimate ----------
write("how-it-works/index.html", page("How PCBuddy estimates FPS, bottlenecks and upgrades",
  "What PCBuddy's numbers are based on, how accurate they are, and where the prices come from.", "/how-it-works/", `
<h1>How we estimate</h1>
<p>PCBuddy is a free tool that runs entirely in your browser. Here's exactly what's behind the numbers — and where they can be wrong.</p>
<h2>Performance tiers</h2>
<p>Every CPU and graphics card gets a <strong>performance tier</strong> on one shared scale, based on how they compare in gaming benchmarks — specifically Tom's Hardware's GPU and CPU benchmark rankings (checked December 2026). A few very old or rare parts aren't in those rankings; their tiers are estimated from closely related models. Tiers let us compare a 10-year-old i5 with a brand-new Ryzen without needing a benchmark of every possible pairing. We cover ${Object.keys(CPU_TIERS).length} CPUs and ${Object.keys(GPU_TIERS).length} graphics cards.</p>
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

// ---------- Play page (mini games) ----------
{
  const fnSrc = [grab(/const CPU_FPS_BASE = [^\n]*/, "CPU_FPS_BASE"), grab(/function cpuFps\([^\n]*/, "cpuFps"), grab(/function fpsRaw\([\s\S]*?\n\}/, "fpsRaw"), grab(/function fpsForGame\([\s\S]*?\n\}/, "fpsForGame")].join("\n");
  const cpus = O.CPU_UPGRADES.map(c => { const k = keyFor(c.name, CPU_TIERS); const socket = O.CPU_SOCKETS[k]; const ramType = O.RAM_TYPE[socket];
    return { name: c.name, usd: c.usd, tier: CPU_TIERS[k], socket, board: O.BOARD_USD[socket], ram: O.RAM_USD[ramType][16], ramType, cooler: c.cooler ? 0 : O.COOLER_USD }; });
  const gpus = O.GPU_UPGRADES.map(g => ({ name: g.name.replace(/^(NVIDIA|AMD|Intel) /, ""), usd: g.usd, tier: GPU_TIERS[keyFor(g.name, GPU_TIERS)], used: false }))
    .concat(O.USED_GPUS.map(g => ({ name: g.name, usd: g.usd, tier: GPU_TIERS[keyFor(g.name, GPU_TIERS)], used: true })));
  const ramKits = Object.entries(O.RAM_USD).flatMap(([t, v]) => Object.entries(v).map(([gb, usd]) => ({ name: `${gb}GB ${t} RAM kit`, usd })));
  const hlGpus = GPUS.map(k => ({ name: pretty(k), tier: GPU_TIERS[k] }));
  const data = { prices: PRICES_CHECKED, refCpu: { name: pretty(REF_CPU), tier: CPU_TIERS[REF_CPU] }, cpus, gpus, ramKits, hlGpus };
  write("play/data.js", `// Generated by tools/build-pages.js from index.html — don't edit by hand.
const GAMES = ${JSON.stringify(GAMES)};
const SETTINGS = ${JSON.stringify(O.SETTINGS)};
const RES_SCALE = ${JSON.stringify(O.RES_SCALE)};
${fnSrc}
const PLAY = ${JSON.stringify(data)};
`);
  write("play/index.html", page("PCBuddy Play — daily PC build challenge, Higher or Lower FPS & Price Is Right",
    "Free PC hardware mini games: build the fastest PC on a budget in the daily challenge, guess higher or lower FPS, and guess what parts cost in 2026.", "/play/", `
<h1>PCBuddy Play</h1>
<p>Three quick games built on the same FPS estimates and prices as the main checker. Share your score with friends.</p>
<div class="gtabs" role="tablist">
  <button type="button" class="gtab" data-game="daily" role="tab">Daily Build</button>
  <button type="button" class="gtab" data-game="higher" role="tab">Higher or Lower</button>
  <button type="button" class="gtab" data-game="price" role="tab">Price Is Right</button>
</div>
<section class="game" id="game-daily" hidden></section>
<section class="game" id="game-higher" hidden></section>
<section class="game" id="game-price" hidden></section>
<p class="dim" style="margin-top:26px;">FPS numbers are PCBuddy estimates (High settings), and prices were checked ${esc(PRICES_CHECKED)} — see <a href="/how-it-works/">how we estimate</a>.</p>
<link rel="stylesheet" href="/play/play.css">
<script src="/play/data.js"></script>
<script src="/play/play.js"></script>`));
}

// ---------- Prices page ----------
{
  const hist = JSON.parse(fs.readFileSync(path.join(ROOT, "data/price-history.json"), "utf8"));
  const lastDate = Object.values(hist.gpu).map(c => c.snapshots[c.snapshots.length - 1][0]).sort().pop();
  const nice = d => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }); };
  write("prices/index.html", page("PC part prices 2026: how far above launch price GPUs and RAM sell — PCBuddy",
    "Charts of 2026 graphics card and RAM prices: how far above launch price each GPU sells today, RAM price history, and weekly price tracking.", "/prices/", `
<h1>PC part prices right now</h1>
<p>Graphics card and memory prices have jumped in 2026, largely because of the memory shortage. These charts show how big the jump is, and track prices every week.</p>
<div class="answer">On average, the graphics cards below sell for <strong id="markup-headline">—</strong> above their launch price. Latest prices: ${esc(nice(lastDate))}.</div>
<h2>How far above launch price each graphics card sells</h2>
<p class="dim">Lowest US price for a new card vs. its launch price (MSRP). Hover or tap a bar for the numbers.</p>
<div class="pchart" id="markup-chart"></div>
<details class="ptable"><summary>Show as a table</summary><div id="markup-table"></div></details>
<h2>Graphics card prices week by week</h2>
<p class="dim">Pick a card. The dashed line is its launch price. Weekly prices so far: <span id="hist-count">1</span>.</p>
<select id="hist-card" aria-label="Graphics card"></select>
<div class="pchart" id="hist-chart"></div>
<p class="dim" id="hist-note"></p>
<details class="ptable"><summary>Show as a table</summary><div id="hist-table"></div></details>
<h2>32GB RAM kit prices</h2>
<p class="dim">Lowest US price for a 2×16GB kit. Hollow points are approximate — the source gave a price range, so we plot the middle.</p>
<div class="plegend" id="ram-legend"></div>
<div class="pchart" id="ram-chart"></div>
<details class="ptable"><summary>Show as a table</summary><div id="ram-table"></div></details>
<h2>Where the numbers come from</h2>
<p>New graphics card prices, launch prices and lowest-ever prices: <a href="${esc(hist.sources.gpu)}" rel="noopener">Tom's Hardware GPU price index</a>. RAM prices: <a href="${esc(hist.sources.ram)}" rel="noopener">Tom's Hardware RAM price index</a>. Prices are checked weekly; they're the lowest price listed on that date and can change within hours.</p>
<a class="cta" href="/">See what upgrade your PC needs →</a>
<link rel="stylesheet" href="/prices/prices.css">
<script>window.PRICE_DATA = ${JSON.stringify(hist).replace(/</g, "\\u003c")};</script>
<script src="/prices/prices.js"></script>`));
}

// ---------- robots / sitemap ----------
const urls = ["/", "/prices/", "/play/", "/games/", "/how-it-works/", ...GAMES.map(g => `/games/${g.slug}/`)];
write("robots.txt", `User-agent: *\nAllow: /\n${SITE_URL ? `Sitemap: ${SITE_URL}/sitemap.xml\n` : ""}`);
if (SITE_URL) {
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE_URL}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
}
console.log("Wrote " + written.length + " files" + (SITE_URL ? "" : " (no sitemap — set SITE_URL to add one)"));
