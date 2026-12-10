// PCBuddy Play — Daily Build, Higher or Lower, Price Is Right.
// Data (GAMES, fpsForGame, PLAY) comes from /play/data.js, which tools/build-pages.js
// generates from index.html so the games always match the main checker.
(function () {
  "use strict";
  const SITE = location.origin;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const RES_LABEL = { "1080p": "1080p", "1440p": "1440p", "4k": "4K" };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("pcb-play-" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("pcb-play-" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const fps = (game, res, cpuT, gpuT) => fpsForGame(game, res, cpuT, gpuT, "high");
  const fmtFps = f => f >= 400 ? "400+" : String(f);
  const money = n => "$" + Math.round(n).toLocaleString("en-US");
  const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function countUp(el, to, suffix) {
    if (reduceMotion) { el.innerHTML = to + (suffix || ""); return; }
    const start = performance.now(), dur = 550;
    const tick = now => {
      const t = Math.min((now - start) / dur, 1);
      el.innerHTML = Math.round(to * (1 - Math.pow(1 - t, 3))) + (suffix || "");
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function share(text, statusEl, boxParent) {
    const done = () => { statusEl.textContent = "Copied — paste it anywhere!"; };
    const fallback = () => {
      statusEl.textContent = "Copy this:";
      let box = boxParent.querySelector(".sharebox");
      if (!box) { box = document.createElement("textarea"); box.className = "sharebox"; box.readOnly = true; boxParent.appendChild(box); }
      box.value = text; box.select();
    };
    const mobile = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    if (mobile && navigator.share) { navigator.share({ text }).catch(() => {}); return; }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  }

  // Small seeded random generator so everyone gets the same daily puzzle.
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ================= Daily Build =================
  function dailyPuzzle() {
    const now = new Date();
    const dayNum = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 9)) / 86400000) + 1;
    const r = mulberry32(dayNum * 2654435761);
    const games = GAMES.filter(g => !g.cap && g.gpuReq1080 >= 1);
    const game = pick(games, r);
    const res = pick(["1080p", "1440p", "1440p"], r);
    const budget = pick([650, 750, 900, 1100, 1300, 1600], r);
    const cpus = PLAY.cpus.map(c => ({ ...c, cost: c.usd + c.board + c.ram + c.cooler }));
    const gpus = PLAY.gpus.slice().sort((a, b) => a.usd - b.usd);
    let best = null;
    cpus.forEach(c => gpus.forEach(g => {
      const cost = c.cost + g.usd;
      if (cost > budget) return;
      const f = fps(game, res, c.tier, g.tier);
      if (!best || f > best.fps || (f === best.fps && cost < best.cost)) best = { cpu: c, gpu: g, fps: f, cost };
    }));
    return { dayNum, game, res, budget, cpus, gpus, best };
  }

  function renderDaily() {
    const el = $("#game-daily");
    const P = dailyPuzzle();
    const saved = store.get("daily-" + P.dayNum, null);
    let cpuI = saved ? saved.cpu : null, gpuI = saved ? saved.gpu : null;
    el.innerHTML = `
      <h2>Daily Build #${P.dayNum}</h2>
      <div class="brief"><div class="big">Build the fastest PC for <strong>${esc(P.game.name)}</strong> at ${RES_LABEL[P.res]} — budget ${money(P.budget)}</div>
      <p class="dim" style="margin:6px 0 0;">Pick one CPU and one graphics card. CPU prices include a basic motherboard, 16GB of RAM and a cooler if the CPU doesn't come with one. FPS stays hidden until you lock in — that's the challenge. New puzzle every day.</p></div>
      <div class="pick-cols">
        <div><h2 style="font-size:16px;">CPU + platform</h2><div class="pick-list" id="d-cpus"></div></div>
        <div><h2 style="font-size:16px;">Graphics card</h2><div class="pick-list" id="d-gpus"></div></div>
      </div>
      <div class="totalbar"><span class="stat">Total <b id="d-total">$0</b> of ${money(P.budget)} · left <b id="d-left">${money(P.budget)}</b></span>
        <button type="button" class="btn" id="d-go" disabled>Lock in my build</button></div>
      <div id="d-result"></div>`;
    const cpuList = $("#d-cpus", el), gpuList = $("#d-gpus", el);
    cpuList.innerHTML = P.cpus.map((c, i) => `<button type="button" class="opt" data-i="${i}" aria-pressed="false"><span>${esc(c.name)}<small>CPU ${money(c.usd)} + ${c.socket} board ${money(c.board)} + 16GB ${c.ramType} ${money(c.ram)}${c.cooler ? ` + cooler ${money(c.cooler)}` : ""}</small></span><span class="p">${money(c.cost)}</span></button>`).join("");
    gpuList.innerHTML = P.gpus.map((g, i) => `<button type="button" class="opt" data-i="${i}" aria-pressed="false"><span>${esc(g.name)}${g.used ? '<span class="tag-used">USED</span>' : ""}</span><span class="p">${money(g.usd)}</span></button>`).join("");
    const update = () => {
      cpuList.querySelectorAll(".opt").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.i === cpuI)));
      gpuList.querySelectorAll(".opt").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.i === gpuI)));
      const total = (cpuI !== null ? P.cpus[cpuI].cost : 0) + (gpuI !== null ? P.gpus[gpuI].usd : 0);
      $("#d-total", el).textContent = money(total);
      const left = P.budget - total;
      $("#d-left", el).textContent = left < 0 ? "-" + money(-left) : money(left);
      $("#d-left", el).classList.toggle("over", left < 0);
      $("#d-total", el).classList.toggle("over", left < 0);
      $("#d-go", el).disabled = !!saved || cpuI === null || gpuI === null || left < 0;
      $("#d-go", el).textContent = left < 0 ? "Over budget" : "Lock in my build";
    };
    if (!saved) {
      cpuList.addEventListener("click", e => { const b = e.target.closest(".opt"); if (b) { cpuI = +b.dataset.i; update(); } });
      gpuList.addEventListener("click", e => { const b = e.target.closest(".opt"); if (b) { gpuI = +b.dataset.i; update(); } });
    } else {
      el.querySelectorAll(".opt").forEach(b => { b.disabled = true; });
    }
    $("#d-go", el).addEventListener("click", () => {
      store.set("daily-" + P.dayNum, { cpu: cpuI, gpu: gpuI });
      const streak = store.get("daily-streak", { last: 0, n: 0 });
      store.set("daily-streak", { last: P.dayNum, n: streak.last === P.dayNum - 1 ? streak.n + 1 : 1 });
      renderDaily();
    });
    update();
    if (saved) showDailyResult(P, saved, $("#d-result", el));
  }

  function showDailyResult(P, saved, out) {
    const c = P.cpus[saved.cpu], g = P.gpus[saved.gpu];
    const f = fps(P.game, P.res, c.tier, g.tier);
    const cost = c.cost + g.usd;
    const pct = P.best.fps ? f / P.best.fps : 0;
    const filled = [0.5, 0.7, 0.85, 0.95, 0.999].filter(t => pct >= t).length;
    const squares = "🟩".repeat(filled) + "⬛".repeat(5 - filled);
    const verdict = filled === 5 ? "Perfect build!" : filled >= 4 ? "So close!" : filled >= 3 ? "Solid build." : "Room to improve.";
    const streak = store.get("daily-streak", { n: 1 }).n;
    const text = `PCBuddy Daily Build #${P.dayNum}\n${P.game.name} · ${RES_LABEL[P.res]} · ${money(P.budget)}\n${squares} ${f} FPS (best ${P.best.fps})\n${SITE}/play/#daily`;
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const hrs = Math.floor((next - now) / 3600000), mins = Math.floor((next - now) / 60000) % 60;
    out.innerHTML = `<div class="result">
      <div class="dim">${verdict}</div>
      <div class="squares" aria-label="${filled} out of 5">${squares}</div>
      <p style="margin:4px 0;">Your build: <strong>${esc(c.name)} + ${esc(g.name)}${g.used ? " (used)" : ""}</strong> — <strong id="d-fps">0</strong> FPS for ${money(cost)}.</p>
      <p style="margin:4px 0;">Best possible: <strong>${esc(P.best.cpu.name)} + ${esc(P.best.gpu.name)}${P.best.gpu.used ? " (used)" : ""}</strong> — ${P.best.fps} FPS for ${money(P.best.cost)}.</p>
      <p class="dim" style="margin:8px 0 0;">Daily streak: ${streak} · Next puzzle in ${hrs}h ${mins}m</p>
      <div class="row"><button type="button" class="btn" id="d-share">Share result</button><span class="stat" id="d-share-status"></span></div>
    </div>`;
    countUp($("#d-fps", out), f);
    $("#d-share", out).addEventListener("click", () => share(text, $("#d-share-status", out), out.firstElementChild));
  }

  // ================= Higher or Lower =================
  function hlCombo(avoid) {
    for (let tries = 0; tries < 200; tries++) {
      const gpu = PLAY.hlGpus[Math.floor(Math.random() * PLAY.hlGpus.length)];
      const game = GAMES[Math.floor(Math.random() * GAMES.length)];
      const res = Math.random() < 0.5 ? "1080p" : "1440p";
      const f = fps(game, res, PLAY.refCpu.tier, gpu.tier);
      if (f >= 400) continue;
      if (avoid) {
        if (avoid.gpu === gpu && avoid.game === game) continue;
        if (Math.abs(f - avoid.fps) / Math.max(f, avoid.fps) < 0.12) continue; // no near-ties
      }
      return { gpu, game, res, fps: f };
    }
    return null;
  }
  function hlCard(c, reveal) {
    return `<div class="gpu">${esc(c.gpu.name)}</div><div class="ctx">${esc(c.game.name)} · ${RES_LABEL[c.res]} · High</div><div class="fpsv">${reveal ? `<span class="v">${c.fps}</span> <small>FPS</small>` : "?"}</div>`;
  }
  function renderHigher() {
    const el = $("#game-higher");
    let cur = hlCombo(), next = hlCombo(cur), streak = 0, busy = false;
    const best = () => store.get("hl-best", 0);
    el.innerHTML = `
      <h2>Higher or Lower: FPS edition</h2>
      <p class="dim">Does the next setup get <strong>more or fewer FPS</strong>? Every card is paired with a ${esc(PLAY.refCpu.name)}-class CPU at High settings.</p>
      <div class="row"><span class="stat">Streak <b id="h-streak">0</b></span><span class="stat">Best <b id="h-best">${best()}</b></span></div>
      <div class="hl"><div class="hcard" id="h-a"></div><div class="vs">vs</div>
        <div><div class="hcard" id="h-b"></div><div class="hl-btns" id="h-btns" style="margin-top:10px;">
          <button type="button" class="btn" data-g="higher">▲ Higher</button><button type="button" class="btn ghost" data-g="lower">▼ Lower</button></div></div></div>
      <div id="h-over"></div>`;
    const draw = () => { $("#h-a", el).innerHTML = hlCard(cur, true); $("#h-b", el).innerHTML = hlCard(next, false); $("#h-b", el).className = "hcard"; };
    draw();
    $("#h-btns", el).addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || busy) return;
      busy = true;
      const right = b.dataset.g === "higher" ? next.fps > cur.fps : next.fps < cur.fps;
      $("#h-b", el).innerHTML = hlCard(next, true);
      countUp($("#h-b .v", el), next.fps);
      $("#h-b", el).className = "hcard " + (right ? "ok" : "bad");
      setTimeout(() => {
        if (right) {
          streak++;
          $("#h-streak", el).textContent = streak;
          if (streak > best()) { store.set("hl-best", streak); $("#h-best", el).textContent = streak; }
          cur = next; next = hlCombo(cur); draw(); busy = false;
        } else {
          $("#h-btns", el).hidden = true;
          const text = `I got a streak of ${streak} on PCBuddy Higher or Lower 🎮 (best ${best()})\n${SITE}/play/#higher`;
          $("#h-over", el).innerHTML = `<div class="result"><div class="big" style="font-family:'Archivo',sans-serif;font-size:20px;">Game over — streak ${streak}</div>
            <p class="dim" style="margin:6px 0 0;">${esc(next.gpu.name)} in ${esc(next.game.name)} gets ${next.fps} FPS, ${next.fps > cur.fps ? "more" : "fewer"} than ${esc(cur.gpu.name)}'s ${cur.fps}.</p>
            <div class="row"><button type="button" class="btn" id="h-again">Play again</button><button type="button" class="btn ghost" id="h-share">Share score</button><span class="stat" id="h-share-status"></span></div></div>`;
          $("#h-again", el).addEventListener("click", renderHigher);
          $("#h-share", el).addEventListener("click", () => share(text, $("#h-share-status", el), $("#h-over .result", el)));
        }
      }, reduceMotion ? 300 : 1100);
    });
  }

  // ================= Price Is Right =================
  function priceItems() {
    const pool = []
      .concat(PLAY.gpus.map(g => ({ name: g.name, usd: g.usd, cond: g.used ? "Used — typical eBay sold price" : "New — lowest US retail price", kind: "Graphics card" })))
      .concat(PLAY.cpus.map(c => ({ name: c.name, usd: c.usd, cond: "New — lowest US retail price", kind: "CPU" })))
      .concat(PLAY.ramKits.map(r => ({ name: r.name, usd: r.usd, cond: "New — lowest US retail price", kind: "Memory" })));
    return shuffle(pool).slice(0, 5);
  }
  function renderPrice() {
    const el = $("#game-price");
    const items = priceItems();
    let round = 0, total = 0;
    const best = store.get("price-best", 0);
    el.innerHTML = `
      <h2>Price Is Right: PC parts</h2>
      <p class="dim">Guess what each part costs right now (prices checked ${esc(PLAY.prices)}). 5 rounds, up to 100 points each — the closer, the better. Heads up: 2026 prices are wild.</p>
      <div class="rounds" id="p-rounds">${items.map(() => "<span></span>").join("")}</div>
      <div class="row"><span class="stat">Score <b id="p-score">0</b> / 500</span><span class="stat">Best <b>${best}</b></span></div>
      <div id="p-stage"></div>`;
    const stage = $("#p-stage", el);
    const show = () => {
      const it = items[round];
      stage.innerHTML = `<div class="pcard"><div class="stat">Round ${round + 1} of 5 · ${esc(it.kind)}</div><div class="name">${esc(it.name)}</div><div class="cond">${esc(it.cond)}</div>
        <form class="guess" id="p-form"><label for="p-in" class="stat">Your guess</label><span style="font:600 18px 'IBM Plex Mono',monospace;">$</span><input id="p-in" type="number" inputmode="numeric" min="1" max="20000" step="1" required autocomplete="off"><button type="submit" class="btn">Guess</button></form>
        <div id="p-reveal"></div></div>`;
      const inp = $("#p-in", stage);
      inp.focus({ preventScroll: true });
      $("#p-form", stage).addEventListener("submit", e => {
        e.preventDefault();
        const g = Math.round(+inp.value);
        if (!g || g < 1) return;
        inp.disabled = true; $("#p-form button", stage).disabled = true;
        const pts = Math.max(0, Math.round(100 * (1 - Math.abs(g - it.usd) / it.usd)));
        total += pts;
        $("#p-score", el).textContent = total;
        el.querySelectorAll("#p-rounds span")[round].className = "done";
        const max = Math.max(g, it.usd) * 1.25;
        const pos = v => Math.min(v / max * 100, 100);
        const msg = pts >= 90 ? "Nailed it!" : pts >= 70 ? "Close!" : pts >= 40 ? "Not bad." : g < it.usd ? "Way under — prices are rough right now." : "Way over!";
        $("#p-reveal", stage).innerHTML = `<p style="margin:16px 0 0;"><strong>${msg}</strong> It's <strong>${money(it.usd)}</strong>. You guessed ${money(g)} → <strong>+${pts}</strong> points.</p>
          <div class="pbar"><i style="left:${pos(it.usd)}%;background:var(--signal)"></i><span style="left:${pos(it.usd)}%;color:var(--signal)">actual</span>
          <i style="left:${pos(g)}%;background:var(--copper)"></i><span style="left:${pos(g)}%;color:var(--copper);top:-20px;">you</span></div>
          <div class="row" style="margin-top:34px;"><button type="button" class="btn" id="p-next">${round < 4 ? "Next part →" : "See my score"}</button></div>`;
        $("#p-next", stage).addEventListener("click", () => { round++; if (round < 5) show(); else finish(); });
        $("#p-next", stage).focus({ preventScroll: true });
      });
    };
    const finish = () => {
      const prevBest = store.get("price-best", 0);
      if (total > prevBest) store.set("price-best", total);
      const text = `I scored ${total}/500 on PCBuddy's Price Is Right 💸 Can you guess 2026 PC part prices?\n${SITE}/play/#price`;
      stage.innerHTML = `<div class="result"><div style="font-family:'Archivo',sans-serif;font-size:22px;">${total} / 500 ${total > prevBest ? "— new best!" : ""}</div>
        <p class="dim" style="margin:6px 0 0;">${items.map(i => `${esc(i.name)}: ${money(i.usd)}`).join(" · ")}</p>
        <div class="row"><button type="button" class="btn" id="p-again">Play again</button><button type="button" class="btn ghost" id="p-share">Share score</button><span class="stat" id="p-share-status"></span></div></div>`;
      $("#p-again", stage).addEventListener("click", renderPrice);
      $("#p-share", stage).addEventListener("click", () => share(text, $("#p-share-status", stage), $(".result", stage)));
    };
    show();
  }

  // ================= Tabs =================
  const renders = { daily: renderDaily, higher: renderHigher, price: renderPrice };
  const started = {};
  function open(id, push) {
    if (!renders[id]) id = "daily";
    document.querySelectorAll(".gtab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.game === id)));
    Object.keys(renders).forEach(k => { $("#game-" + k).hidden = k !== id; });
    if (!started[id]) { started[id] = true; renders[id](); }
    if (push) history.replaceState(null, "", "#" + id);
  }
  document.querySelectorAll(".gtab").forEach(t => t.addEventListener("click", () => open(t.dataset.game, true)));
  window.addEventListener("hashchange", () => open(location.hash.slice(1)));
  open(location.hash.slice(1));
})();
