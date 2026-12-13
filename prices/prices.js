// PCBuddy price charts. Data comes from window.PRICE_DATA (data/price-history.json,
// embedded by tools/build-pages.js). Plain SVG, no libraries.
(function () {
  "use strict";
  const D = window.PRICE_DATA;
  const NS = "http://www.w3.org/2000/svg";
  const money = n => "$" + Math.round(n).toLocaleString("en-US");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = d => { const [y, m, day] = d.split("-").map(Number); return new Date(y, m - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  const latest = c => c.snapshots[c.snapshots.length - 1];
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  // ---- shared tooltip ----
  const tip = document.createElement("div");
  tip.className = "ptip"; tip.hidden = true; document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
    tip.style.left = Math.max(8, left) + "px"; tip.style.top = Math.max(8, top) + "px";
  }
  const hideTip = () => { tip.hidden = true; };
  function hover(target, html) {
    target.addEventListener("mousemove", e => showTip(html(), e.clientX, e.clientY));
    target.addEventListener("mouseleave", hideTip);
    target.addEventListener("focus", () => { const r = target.getBoundingClientRect(); showTip(html(), r.right, r.top); });
    target.addEventListener("blur", hideTip);
    target.setAttribute("tabindex", "0");
  }

  // ---- Chart 1: % above launch price (horizontal bars, single series) ----
  function markupChart() {
    const host = document.getElementById("markup-chart");
    host.innerHTML = "";
    const rows = Object.entries(D.gpu).map(([name, c]) => ({ name, msrp: c.msrp, low: c.lowest, now: latest(c)[1], date: latest(c)[0] }))
      .map(r => ({ ...r, pct: Math.round((r.now / r.msrp - 1) * 100) }))
      .sort((a, b) => b.pct - a.pct);
    const W = Math.max(host.clientWidth || 760, 300), small = W < 520;
    const rowH = 26, top = 26, left = small ? 116 : 150, right = small ? 52 : 70, H = top + rows.length * rowH + 8;
    const max = Math.ceil(Math.max(...rows.map(r => r.pct)) / 50) * 50;
    const x = v => left + (W - left - right) * v / max;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "How far above launch price each graphics card sells today" }, host);
    const stepX = small ? 100 : (max > 300 ? 100 : 50);
    for (let v = 0; v <= max; v += stepX) {
      el("line", { x1: x(v), x2: x(v), y1: top - 6, y2: H - 6, class: v === 0 ? "axis0" : "grid" }, svg);
      if (v === 0 && small) continue;
      el("text", { x: x(v), y: 14, "text-anchor": v === 0 ? "start" : "middle", class: "tick" }, svg).textContent = v === 0 ? "launch price" : "+" + v + "%";
    }
    rows.forEach((r, i) => {
      const y = top + i * rowH;
      el("text", { x: left - 10, y: y + 16, "text-anchor": "end", class: "lab" }, svg).textContent = r.name;
      const w = Math.max(x(r.pct) - x(0), 2);
      const g = el("g", { class: "bar-g" }, svg);
      el("rect", { x: left - 4, y: y, width: W - left, height: rowH - 2, class: "hit" }, g);
      el("path", { d: `M${x(0)},${y + 5} h${w - 4} a4,4 0 0 1 4,4 v${rowH - 20} a4,4 0 0 1 -4,4 h${-(w - 4)} z`, class: "bar" }, g);
      el("text", { x: x(0) + w + 6, y: y + 16, class: "val" }, svg).textContent = "+" + r.pct + "%";
      hover(g, () => `<b>${esc(r.name)}</b><br>Today: ${money(r.now)}<br>Launch price: ${money(r.msrp)}<br>Lowest ever: ${money(r.low)}<br><span class="dim">as of ${fmtDate(r.date)}</span>`);
    });
    document.getElementById("markup-table").innerHTML = `<table><thead><tr><th>Card</th><th>Launch price</th><th>Lowest ever</th><th>Today</th><th>Above launch</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${money(r.msrp)}</td><td>${money(r.low)}</td><td>${money(r.now)}</td><td>+${r.pct}%</td></tr>`).join("")}</tbody></table>`;
    const avg = Math.round(rows.reduce((a, r) => a + r.pct, 0) / rows.length);
    document.getElementById("markup-headline").textContent = `+${avg}%`;
  }

  // ---- Line chart (dates on x, dollars on y) ----
  function lineChart(host, series, opts) {
    host.innerHTML = "";
    const W = Math.max(host.clientWidth || 760, 300), small = W < 520;
    const H = small ? 240 : 300, L = small ? 50 : 64, R = small ? 64 : 130, T = 18, B = 34;
    const all = series.flatMap(s => s.points);
    const t = d => new Date(d + "T00:00:00").getTime();
    let t0 = Math.min(...all.map(p => t(p[0]))), t1 = Math.max(...all.map(p => t(p[0])));
    if (t1 - t0 < 14 * 864e5) { t0 -= 14 * 864e5; t1 += 14 * 864e5; }
    const yMaxRaw = Math.max(...all.map(p => p[1]), ...(opts.refs || []).map(r => r.v));
    const step = yMaxRaw > 3000 ? 1000 : yMaxRaw > 1200 ? 500 : yMaxRaw > 500 ? 100 : 50;
    const yMax = Math.ceil(yMaxRaw * 1.08 / step) * step;
    const X = d => L + (W - L - R) * (t(d) - t0) / (t1 - t0);
    const Y = v => T + (H - T - B) * (1 - v / yMax);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opts.label }, host);
    for (let v = 0; v <= yMax; v += step) {
      el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? "axis0" : "grid" }, svg);
      el("text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end", class: "tick" }, svg).textContent = money(v);
    }
    // x ticks: first, last, and month starts in between (max ~6)
    const ticks = []; const start = new Date(t0); start.setDate(1); start.setMonth(start.getMonth() + 1);
    for (let d = start; d.getTime() < t1; d.setMonth(d.getMonth() + 1)) ticks.push(d.getTime());
    const every = Math.max(1, Math.ceil(ticks.length / (small ? 3 : 6)));
    ticks.filter((_, i) => i % every === 0).forEach(tt => {
      const xx = L + (W - L - R) * (tt - t0) / (t1 - t0);
      el("text", { x: xx, y: H - 10, "text-anchor": "middle", class: "tick" }, svg).textContent = new Date(tt).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    });
    (opts.refs || []).forEach(r => {
      el("line", { x1: L, x2: W - R, y1: Y(r.v), y2: Y(r.v), class: "ref" }, svg);
      el("text", { x: W - R + 8, y: Y(r.v) + 4, class: "lab small" }, svg).textContent = small ? money(r.v) : r.label;
    });
    const ends = [];
    series.forEach(s => {
      const pts = s.points.slice().sort((a, b) => t(a[0]) - t(b[0]));
      if (pts.length > 1) el("path", { d: pts.map((p, i) => (i ? "L" : "M") + X(p[0]) + "," + Y(p[1])).join(" "), class: "line", style: `stroke:${s.color}` }, svg);
      pts.forEach(p => {
        const g = el("g", {}, svg);
        el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 14, class: "hit" }, g);
        el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 5, class: p[2] ? "dot approx" : "dot", style: p[2] ? `stroke:${s.color}` : `fill:${s.color}` }, g);
        hover(g, () => `<b>${esc(s.name)}</b><br>${fmtDate(p[0])}: ${money(p[1])}${p[2] ? `<br><span class="dim">${esc(p[2])}</span>` : ""}`);
      });
      const last = pts[pts.length - 1];
      ends.push({ y: Y(last[1]), x: X(last[0]), text: small ? money(last[1]) : `${s.name} ${money(last[1])}` });
    });
    ends.sort((a, b) => a.y - b.y).forEach((e, i, arr) => { if (i && e.y - arr[i - 1].y < 16) e.y = arr[i - 1].y + 16; });
    ends.forEach(e => { el("text", { x: e.x + 10, y: e.y + 4, class: "lab small" }, svg).textContent = e.text; });
    return svg;
  }

  // ---- Chart 2: RAM ----
  function ramChart() {
    const colors = ["var(--c1)", "var(--c2)"];
    const series = Object.entries(D.ram).filter(([n]) => /^32GB/.test(n)).map(([name, r], i) => ({ name, points: r.points, color: colors[i % 2] }));
    lineChart(document.getElementById("ram-chart"), series, { label: "32GB RAM kit prices over time" });
    document.getElementById("ram-legend").innerHTML = series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("") + `<span><i class="hollow"></i>approximate (from a price range)</span>`;
    document.getElementById("ram-table").innerHTML = `<table><thead><tr><th>Kit</th><th>Date</th><th>Price</th><th>Note</th></tr></thead><tbody>${series.flatMap(s => s.points.map(p => `<tr><td>${esc(s.name)}</td><td>${fmtDate(p[0])}</td><td>${money(p[1])}</td><td>${esc(p[2] || "")}</td></tr>`)).join("")}</tbody></table>`;
  }

  // ---- Chart 3: weekly history for one card ----
  function historyChart() {
    const sel = document.getElementById("hist-card");
    sel.innerHTML = Object.keys(D.gpu).map(n => `<option>${esc(n)}</option>`).join("");
    const nSnaps = Math.max(...Object.values(D.gpu).map(c => c.snapshots.length));
    const draw = () => {
      const c = D.gpu[sel.value];
      lineChart(document.getElementById("hist-chart"), [{ name: sel.value, points: c.snapshots, color: "var(--c1)" }],
        { label: `${sel.value} price history`, refs: [{ v: c.msrp, label: `Launch ${money(c.msrp)}` }] });
      const first = c.snapshots[0], last = latest(c);
      document.getElementById("hist-note").textContent = c.snapshots.length < 2
        ? `Weekly tracking started ${fmtDate(first[0])}. This chart fills in as new prices come in — check back in a few weeks.`
        : `${c.snapshots.length} weekly prices since ${fmtDate(first[0])}. Change since then: ${last[1] >= first[1] ? "+" : "−"}${money(Math.abs(last[1] - first[1]))} (${Math.round((last[1] / first[1] - 1) * 100)}%).`;
      document.getElementById("hist-table").innerHTML = `<table><thead><tr><th>Date</th><th>Lowest US price</th></tr></thead><tbody>${c.snapshots.map(p => `<tr><td>${fmtDate(p[0])}</td><td>${money(p[1])}</td></tr>`).join("")}</tbody></table>`;
    };
    sel.addEventListener("change", draw);
    const pref = ["RTX 5070", "RTX 5060"].find(n => D.gpu[n]); if (pref) sel.value = pref;
    draw();
    document.getElementById("hist-count").textContent = nSnaps;
  }

  markupChart(); ramChart(); historyChart();
  let lastW = window.innerWidth, rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) < 40) return; lastW = window.innerWidth; markupChart(); ramChart(); document.getElementById("hist-card").dispatchEvent(new Event("change")); }, 150);
  });
})();
