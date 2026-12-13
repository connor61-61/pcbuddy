// Adds a price snapshot and updates the prices the site uses.
//
//   node tools/update-prices.js snapshot.json
//
// snapshot.json:
//   { "date": "YYYY-MM-DD",                       // the source page's "last updated" date
//     "gpu": { "RTX 5070": 799, ... },             // lowest US new price per card (names as in data/price-history.json)
//     "gpuLowest": { "RTX 5070": 479 },            // optional: new lowest-ever prices
//     "ram": { "32GB DDR5 kit": 439, "32GB DDR4 kit": 209, "16GB DDR5 kit": 249, "16GB DDR4 kit": 104 },  // optional
//     "ramDate": "YYYY-MM-DD" }                    // optional: RAM page's own update date
// Then run tools/build-pages.js and commit.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const histFile = path.join(ROOT, "data/price-history.json");
const hist = JSON.parse(fs.readFileSync(histFile, "utf8"));
const snap = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(snap.date || "")) throw new Error("snapshot needs a YYYY-MM-DD date");
const log = [];
for (const [name, usd] of Object.entries(snap.gpu || {})) {
  const card = hist.gpu[name];
  if (!card) { log.push(`skip unknown card ${name}`); continue; }
  if (!(usd > 0 && usd < 20000)) { log.push(`skip bad price ${name} ${usd}`); continue; }
  const last = card.snapshots[card.snapshots.length - 1];
  if (last && last[0] >= snap.date) continue;            // already have this (or a newer) snapshot
  card.snapshots.push([snap.date, Math.round(usd)]);
  log.push(`${name}: ${last ? last[1] : "—"} -> ${usd}`);
}
for (const [name, low] of Object.entries(snap.gpuLowest || {})) if (hist.gpu[name] && low > 0) hist.gpu[name].lowest = Math.round(low);
const ramDate = snap.ramDate || snap.date;
for (const [name, usd] of Object.entries(snap.ram || {})) {
  if (!hist.ram[name]) hist.ram[name] = { points: [] };
  const pts = hist.ram[name].points, last = pts[pts.length - 1];
  if (last && last[0] >= ramDate) continue;
  pts.push([ramDate, Math.round(usd), null]);
  log.push(`${name}: -> ${usd}`);
}
fs.writeFileSync(histFile, JSON.stringify(hist, null, 2) + "\n");

// Update the prices the checker uses (GPU upgrade picks, RAM kit prices, "checked" date).
const idxFile = path.join(ROOT, "index.html");
let html = fs.readFileSync(idxFile, "utf8");
const latest = name => { const c = hist.gpu[name]; return c && c.snapshots[c.snapshots.length - 1][1]; };
html = html.replace(/\{ name: "(?:NVIDIA|AMD|Intel) ([^"]+)", usd: (\d+) \}/g, (m, n, old) => {
  const key = Object.keys(hist.gpu).find(k => k.toUpperCase() === n.toUpperCase());
  const v = key && latest(key);
  return v ? m.replace(`usd: ${old}`, `usd: ${v}`) : m;
});
const ramLatest = n => { const r = hist.ram[n]; return r && r.points.length ? r.points[r.points.length - 1][1] : null; };
html = html.replace(/const RAM_USD = \{[^\n]*\};/, m => {
  const d4_16 = ramLatest("16GB DDR4 kit"), d4_32 = ramLatest("32GB DDR4 kit"), d5_16 = ramLatest("16GB DDR5 kit"), d5_32 = ramLatest("32GB DDR5 kit");
  let out = m;
  if (d4_16) out = out.replace(/DDR4: \{ 16: \d+/, `DDR4: { 16: ${d4_16}`);
  if (d4_32) out = out.replace(/(DDR4: \{ 16: \d+, 32: )\d+/, `$1${d4_32}`);
  if (d5_16) out = out.replace(/DDR5: \{ 16: \d+/, `DDR5: { 16: ${d5_16}`);
  if (d5_32) out = out.replace(/(DDR5: \{ 16: \d+, 32: )\d+/, `$1${d5_32}`);
  return out;
});
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const [y, mo] = snap.date.split("-");
html = html.replace(/const PRICES_CHECKED = "[^"]*";/, `const PRICES_CHECKED = "${months[+mo - 1]} ${y}";`);
fs.writeFileSync(idxFile, html);
console.log(log.length ? log.join("\n") : "No new prices (snapshot not newer than stored data).");
