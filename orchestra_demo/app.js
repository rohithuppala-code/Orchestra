// Interactive Presentation Simulator for ORCHESTRA

const state = {
  view: "landing",
  scale: 5,
  task: "L3",
  condition: "nominal", // 'nominal' | 'dropout'
  arch: "orchestra",
  round: 0,
  maxRounds: 15,
  playing: false,
  animTimer: null,
  packets: [],
  packetAnimId: null,
  compareScale: 5,
  compareCondition: "nominal",
  comparePlaying: false,
  compareRound: 0,
  compareTimer: null,
  savedRuns: (() => {
    try {
      const cached = localStorage.getItem("orchestra_demo_runs");
      return cached ? JSON.parse(cached) : [...INITIAL_SAVED_RUNS];
    } catch {
      return [...INITIAL_SAVED_RUNS];
    }
  })()
};

// Node coordinates for main SVG (760 x 440)
function getNodePositions(arch, scale, width = 760, height = 440, roundVal = state.round) {
  const cx = width / 2;
  const cy = height / 2;

  if (scale === 2) {
    return [
      { id: "a0", label: "a0", role: arch === "autogen" || arch === "macnet" ? "Hub/Parent" : "Peer", x: cx - 150, y: cy },
      { id: "a1", label: "a1", role: arch === "autogen" || arch === "macnet" ? "Worker/Child" : "Peer", x: cx + 150, y: cy }
    ];
  }

  // N = 5 positions matching Figure 4 visual geometry!
  if (arch === "autogen") {
    return [
      { id: "a0", label: "a0", role: "Central Hub", isHub: true, x: cx, y: cy },
      { id: "a1", label: "a1", role: "Worker", x: cx - 175, y: cy - 115 },
      { id: "a2", label: "a2", role: "Worker", x: cx + 175, y: cy - 115 },
      { id: "a3", label: "a3", role: "Worker", x: cx + 175, y: cy + 115 },
      { id: "a4", label: "a4", role: "Worker", x: cx - 175, y: cy + 115 }
    ];
  }

  if (arch === "macnet") {
    return [
      { id: "a0", label: "a0", role: "Root Executive", isHub: true, x: cx, y: 78 },
      { id: "a1", label: "a1", role: "Mid Manager", x: cx - 155, y: 215 },
      { id: "a2", label: "a2", role: "Mid Manager", x: cx + 155, y: 215 },
      { id: "a4", label: "a4", role: "Leaf Worker", x: cx - 155, y: 355 },
      { id: "a3", label: "a3", role: "Leaf Worker", x: cx + 155, y: 355 }
    ];
  }

  if (arch === "orchestra") {
    // Rounds 0-2: symmetric peer ring (zero preset roles); Round 3+: a3 moves to center as Elected Hub
    const hubElected = roundVal >= 3;
    if (!hubElected) {
      const labels = ["a1", "a2", "a3", "a4", "a5"];
      return labels.map((lbl, idx) => {
        const angle = (-Math.PI / 2) + (idx * 2 * Math.PI / 5);
        return {
          id: lbl,
          label: lbl,
          role: "Peer",
          isHub: false,
          x: cx + 185 * Math.cos(angle),
          y: cy + 135 * Math.sin(angle)
        };
      });
    }
    return [
      { id: "a1", label: "a1", role: "Worker", x: cx - 165, y: cy - 110 },
      { id: "a2", label: "a2", role: "Worker", x: cx + 165, y: cy - 110 },
      { id: "a3", label: "a3", role: "Elected Hub", isHub: true, x: cx, y: cy },
      { id: "a4", label: "a4", role: "Worker", x: cx + 165, y: cy + 110 },
      { id: "a5", label: "a5", role: "Worker", x: cx - 165, y: cy + 110 }
    ];
  }

  // Ring layout for independent & broadcast (a1..a5 matching Figure 4)
  const rx = 185;
  const ry = 135;
  const labels = ["a1", "a2", "a3", "a4", "a5"];
  return labels.map((lbl, idx) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI / 5);
    return {
      id: lbl,
      label: lbl,
      role: arch === "independent" ? "Isolated" : "Peer",
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle)
    };
  });
}

// Directed edges active for a given architecture, scale, round, and crash state
function getActiveEdges(arch, scale, round, condition) {
  const isCrashed = condition === "dropout" && round >= 7;

  if (arch === "independent") return [];

  if (scale === 2) {
    if (isCrashed) return []; // a1 crashed, no peer alive to reply
    if (arch === "broadcast" || arch === "orchestra") return [["a0", "a1"], ["a1", "a0"]];
    if (arch === "autogen" || arch === "macnet") {
      return round % 2 === 1 ? [["a1", "a0"]] : [["a0", "a1"]];
    }
    return [];
  }

  if (arch === "broadcast") {
    const ids = ["a1", "a2", "a3", "a4", "a5"].filter(id => !(isCrashed && id === "a1"));
    const edges = [];
    for (const u of ids) {
      for (const v of ids) {
        if (u !== v) edges.push([u, v]);
      }
    }
    return edges;
  }

  if (arch === "autogen") {
    const workers = ["a1", "a2", "a3", "a4"].filter(id => !(isCrashed && id === "a1"));
    if (round % 2 === 1) return workers.map(w => [w, "a0"]);
    return workers.map(w => ["a0", w]);
  }

  if (arch === "macnet") {
    if (isCrashed) {
      // a1 bridge is severed! Only a0 <-> a2 <-> a3 survives; a4 is completely orphaned -> 0.0%
      return [["a2", "a0"], ["a3", "a2"]];
    }
    return round % 2 === 1
      ? [["a4", "a1"], ["a3", "a2"], ["a1", "a0"], ["a2", "a0"]]
      : [["a0", "a1"], ["a0", "a2"], ["a1", "a4"], ["a2", "a3"]];
  }

  if (arch === "orchestra") {
    if (round <= 2) {
      // Initial flat ring discovery for first 2 rounds (G = 0.266)
      return [["a1", "a2"], ["a2", "a3"], ["a3", "a4"], ["a4", "a5"], ["a5", "a1"]];
    }
    if (isCrashed) {
      // Dynamic bypass around dead a1 (dashed green heal edges!)
      return [
        ["a2", "a3", "heal"], ["a3", "a2", "heal"],
        ["a4", "a3", "heal"], ["a3", "a4", "heal"],
        ["a5", "a3", "heal"], ["a3", "a5", "heal"],
        ["a2", "a5", "heal"], ["a5", "a4", "heal"]
      ];
    }
    // Task-adaptive hub emergence around a3 + direct lateral peer channels
    if (state.task === "L3" && round % 2 === 0) {
      // Bitonic compare-exchange dynamic stride pairings + hub a3 barrier sync
      return [["a1", "a2"], ["a2", "a1"], ["a4", "a5"], ["a5", "a4"], ["a2", "a3"], ["a4", "a3"], ["a3", "a1"], ["a3", "a5"]];
    }
    return [
      ["a1", "a3"], ["a3", "a1"],
      ["a2", "a3"], ["a3", "a2"],
      ["a4", "a3"], ["a3", "a4"],
      ["a5", "a3"], ["a3", "a5"],
      ["a1", "a2"], ["a4", "a5"]
    ];
  }
  return [];
}

// Navigation & Theme
function navigateTo(viewId) {
  state.view = viewId;
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById(`view-${viewId}`).classList.add("active");
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.view === viewId);
  });

  if (viewId === "landing") renderHeroPreview();
  if (viewId === "simulator") renderSimulator();
  if (viewId === "compare") renderCompareGrid();
  if (viewId === "metrics") {
    renderMetricsTable("all");
    renderEmergenceChart();
    renderSavedRunsTable();
  }
}

function toggleTheme() {
  document.body.classList.toggle("theme-light");
  const isLight = document.body.classList.contains("theme-light");
  document.getElementById("themeToggleBtn").textContent = isLight ? "Dark Mode" : "Light Mode";
  if (state.view === "landing") renderHeroPreview();
  if (state.view === "simulator") renderSimulator();
  if (state.view === "compare") renderCompareGrid();
  if (state.view === "metrics") renderEmergenceChart();
}

// Simulator Controls
function setScale(n) {
  state.scale = n;
  document.querySelectorAll("#scaleToggle .seg-btn").forEach(b => b.classList.toggle("active", Number(b.dataset.scale) === n));
  resetSimulation();
}

function setTask(taskKey) {
  state.task = taskKey;
  resetSimulation();
}

function setCondition(cond) {
  state.condition = cond;
  document.querySelectorAll("#crashToggle .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.crash === cond));
  resetSimulation();
}

function setArch(archKey) {
  state.arch = archKey;
  document.querySelectorAll("#archPills .arch-pill").forEach(b => b.classList.toggle("active", b.dataset.arch === archKey));
  resetSimulation();
}

function togglePlay() {
  state.playing = !state.playing;
  const btn = document.getElementById("playPauseBtn");
  const dot = document.getElementById("inferenceDot");
  if (state.playing) {
    if (state.round >= state.maxRounds) state.round = 0;
    btn.innerHTML = "&#10074;&#10074; Pause";
    dot.classList.add("running");
    runSimLoop();
  } else {
    btn.innerHTML = "&#9654; Run Animation";
    dot.classList.remove("running");
    clearTimeout(state.animTimer);
  }
}

function runSimLoop() {
  if (!state.playing) return;
  if (state.round < state.maxRounds) {
    stepRound();
    state.animTimer = setTimeout(runSimLoop, 1200);
  } else {
    state.playing = false;
    document.getElementById("playPauseBtn").innerHTML = "&#9654; Replay";
    document.getElementById("inferenceDot").classList.remove("running");
  }
}

function stepRound() {
  if (state.round >= state.maxRounds) return;
  state.round += 1;
  renderSimulator();
  spawnPackets();
  appendTraceEntry(state.round);
}

function resetSimulation() {
  state.playing = false;
  clearTimeout(state.animTimer);
  state.round = 0;
  state.packets = [];
  document.getElementById("playPauseBtn").innerHTML = "&#9654; Run Animation";
  document.getElementById("inferenceDot").classList.remove("running");
  document.getElementById("traceFeed").innerHTML = "";
  appendTraceEntry(0);
  renderSimulator();
}

function renderSimulator() {
  const cfg = ARCH_CONFIG[state.arch];
  const scaleKey = state.scale === 2 ? "n2" : "n5";
  const m = cfg[scaleKey];
  const taskCfg = TASKS_CONFIG[state.task];
  const isCrashed = state.condition === "dropout" && state.round >= 7;

  // Update Headers
  document.getElementById("stageArchBadge").textContent = cfg.name;
  document.getElementById("stageArchBadge").style.background = `${cfg.color}25`;
  document.getElementById("stageArchBadge").style.color = cfg.color;
  document.getElementById("stageTitle").textContent = `${cfg.badge} — N = ${state.scale}`;
  document.getElementById("roundCounter").textContent = `Round ${state.round} / ${state.maxRounds}`;

  // Inference Ribbon Message
  const ribbon = document.getElementById("inferenceStageText");
  if (state.round === 0) {
    ribbon.textContent = `Ready: ${taskCfg.code} silos partitioned. Qwen 3.8 27B workers initialized symmetrically.`;
  } else if (isCrashed && state.arch === "macnet" && state.scale === 5) {
    ribbon.textContent = `ALERT (Round ${state.round}): Agent a1 crashed! Tree severed -> Leaf a4 orphaned (0.0% systemic collapse).`;
  } else if (isCrashed && state.arch === "orchestra" && state.scale === 5) {
    ribbon.textContent = `SELF-HEALING (Round ${state.round}): Agent a1 crashed! Surviving peers bypass a1 via Hub a3 (J spike = 0.584).`;
  } else {
    ribbon.textContent = `Round ${state.round}: Qwen 3.8 27B executing <thought> scratchpad -> <action> routing on ${taskCfg.code}...`;
  }

  // Telemetry KPIs
  const progress = state.round / state.maxRounds;
  const activeAcc = state.condition === "dropout" ? m.dropAcc : m.acc;
  document.getElementById("kpiSuccess").textContent = `${activeAcc.toFixed(1)}%`;
  document.getElementById("kpiSuccessSub").textContent =
    state.condition === "dropout"
      ? `Dropout Δ: ${m.dropDelta}`
      : state.arch === "orchestra" ? `${taskCfg.orchestraWin}` : `${taskCfg.tierLabel}: ${cfg.tiers[state.task]}%`;

  const currentTokens = Math.round(m.tokens * progress);
  document.getElementById("kpiTokens").textContent = `${currentTokens.toLocaleString()} / ${m.tokens.toLocaleString()}`;
  document.getElementById("kpiTokensSub").textContent = `Scaling N2→N5: ${cfg.scalingFactor}`;

  // Dynamic Gini for ORCHESTRA
  let displayGini = m.gini;
  let displayJaccard = cfg.jaccard;
  if (state.arch === "orchestra" && state.scale === 5) {
    if (state.round === 0) { displayGini = 0.000; displayJaccard = 0.000; }
    else if (state.round <= 2) { displayGini = 0.266; displayJaccard = 0.482; }
    else if (isCrashed) { displayGini = 0.600; displayJaccard = 0.584; }
    else { displayGini = taskCfg.emergence.gini; displayJaccard = taskCfg.emergence.jaccard; }
  }

  document.getElementById("kpiGini").textContent = displayGini.toFixed(3);
  document.getElementById("kpiJaccard").textContent = displayJaccard.toFixed(3);
  document.getElementById("giniBarFill").style.width = `${Math.min(100, displayGini * 135)}%`;

  const regimeEl = document.getElementById("regimeBadge");
  if (displayGini === 0) regimeEl.textContent = "Isolated / Zero Equality";
  else if (displayGini < 0.28) regimeEl.textContent = "Flat Peer Democracy";
  else if (displayGini < 0.45) regimeEl.textContent = "Task-Adaptive Hub";
  else regimeEl.textContent = "Crash Consolidation";

  const verdictEl = document.getElementById("verdictBadge");
  if (state.round === 0) {
    verdictEl.textContent = "Idle";
    verdictEl.className = "status-pill";
  } else if (state.round < state.maxRounds) {
    verdictEl.textContent = "Qwen 3.8 27B Inferring";
    verdictEl.className = "status-pill";
  } else {
    const failedCollapse = state.condition === "dropout" && state.arch === "macnet" && state.scale === 5;
    verdictEl.textContent = failedCollapse ? "Collapsed (0.0%)" : `Converged (${activeAcc.toFixed(1)}%)`;
    verdictEl.className = failedCollapse ? "status-pill fail" : "status-pill pass";
  }

  renderMainGraph();
  renderSiloCards();
}

function renderMainGraph() {
  const svg = document.getElementById("topologySvg");
  const nodes = getNodePositions(state.arch, state.scale);
  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edges = getActiveEdges(state.arch, state.scale, state.round, state.condition);
  const cfg = ARCH_CONFIG[state.arch];
  const isCrashed = state.condition === "dropout" && state.round >= 7;

  let html = `
    <defs>
      <marker id="arrowBlue" markerWidth="8" markerHeight="8" refX="26" refY="3.5" orient="auto">
        <path d="M0,0 L0,7 L7,3.5 z" fill="${cfg.color}" />
      </marker>
      <marker id="arrowHeal" markerWidth="8" markerHeight="8" refX="26" refY="3.5" orient="auto">
        <path d="M0,0 L0,7 L7,3.5 z" fill="#10b981" />
      </marker>
    </defs>
  `;

  // Draw severed gray link for MacNet crash
  if (isCrashed && state.arch === "macnet" && state.scale === 5) {
    const a0 = nodeMap["a0"], a1 = nodeMap["a1"], a4 = nodeMap["a4"];
    html += `<line x1="${a0.x}" y1="${a0.y}" x2="${a1.x}" y2="${a1.y}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5,5" opacity="0.5"/>`;
    html += `<line x1="${a1.x}" y1="${a1.y}" x2="${a4.x}" y2="${a4.y}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5,5" opacity="0.5"/>`;
  }

  // Draw active directed edges
  edges.forEach(([u, v, type]) => {
    const n1 = nodeMap[u];
    const n2 = nodeMap[v];
    if (!n1 || !n2) return;
    const isHeal = type === "heal";
    const stroke = isHeal ? "#10b981" : cfg.color;
    const dash = isHeal ? 'stroke-dasharray="7,5"' : "";
    const marker = isHeal ? "url(#arrowHeal)" : "url(#arrowBlue)";
    html += `<line x1="${n1.x}" y1="${n1.y}" x2="${n2.x}" y2="${n2.y}" stroke="${stroke}" stroke-width="${isHeal ? 2.6 : 2}" ${dash} opacity="0.72" marker-end="${marker}" />`;
  });

  // Packet Layer
  html += `<g id="packetLayer"></g>`;

  // Draw Agent Nodes
  const isLight = document.body.classList.contains("theme-light");
  const roleColor = isLight ? "#475569" : "#94a3b8";
  nodes.forEach(n => {
    const dead = isCrashed && n.id === "a1";
    const fill = dead ? "#4c0519" : n.isHub ? "#5b21b6" : "#1e293b";
    const stroke = dead ? "#e11d48" : n.isHub ? "#a78bfa" : cfg.color;
    html += `
      <g>
        ${n.isHub && !dead ? `<circle cx="${n.x}" cy="${n.y}" r="34" fill="${stroke}" opacity="0.18" />` : ""}
        <circle cx="${n.x}" cy="${n.y}" r="25" fill="${fill}" stroke="${stroke}" stroke-width="3" />
        <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="800">${n.label}</text>
        <text x="${n.x}" y="${n.y + 42}" text-anchor="middle" fill="${dead ? '#e11d48' : roleColor}" font-size="11.5" font-weight="700">
          ${dead ? "CRASHED (✕)" : n.role}
        </text>
      </g>
    `;
  });

  svg.innerHTML = html;
}

function spawnPackets() {
  const nodes = getNodePositions(state.arch, state.scale);
  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edges = getActiveEdges(state.arch, state.scale, state.round, state.condition);
  const cfg = ARCH_CONFIG[state.arch];

  state.packets = edges.map(([u, v, type]) => {
    const n1 = nodeMap[u];
    const n2 = nodeMap[v];
    return {
      x1: n1.x, y1: n1.y,
      x2: n2.x, y2: n2.y,
      color: type === "heal" ? "#34d399" : cfg.color,
      t: 0
    };
  });

  cancelAnimationFrame(state.packetAnimId);
  function animate() {
    const layer = document.getElementById("packetLayer");
    if (!layer || state.packets.length === 0) return;

    let done = true;
    let dots = "";
    state.packets.forEach(p => {
      if (p.t < 1) {
        p.t += 0.035;
        done = false;
      }
      const x = p.x1 + (p.x2 - p.x1) * Math.min(1, p.t);
      const y = p.y1 + (p.y2 - p.y1) * Math.min(1, p.t);
      dots += `<circle cx="${x}" cy="${y}" r="5.5" fill="#ffffff" stroke="${p.color}" stroke-width="2.5" />`;
    });
    layer.innerHTML = dots;
    if (!done) state.packetAnimId = requestAnimationFrame(animate);
    else layer.innerHTML = "";
  }
  animate();
}

function renderSiloCards() {
  const taskCfg = TASKS_CONFIG[state.task];
  const silos = state.scale === 2 ? taskCfg.silosN2 : taskCfg.silosN5;
  const labels = state.scale === 2
    ? ["a0", "a1"]
    : (state.arch === "autogen" || state.arch === "macnet" ? ["a0", "a1", "a2", "a3", "a4"] : ["a1", "a2", "a3", "a4", "a5"]);
  const isCrashed = state.condition === "dropout" && state.round >= 7;

  const container = document.getElementById("siloCardsContainer");
  container.innerHTML = labels.map((lbl, idx) => {
    const dead = isCrashed && lbl === "a1";
    return `
      <div class="silo-card ${dead ? 'dead' : ''}">
        <strong>Agent ${lbl} ${dead ? '(OFFLINE)' : ''}</strong>
        <span><code>${silos[idx]}</code></span>
      </div>
    `;
  }).join("");
}

function appendTraceEntry(r) {
  const feed = document.getElementById("traceFeed");
  const isCrashed = state.condition === "dropout" && r === 7;
  let itemHtml = "";

  if (r === 0) {
    itemHtml = `<div class="trace-item"><div class="trace-meta">System Init · Qwen 3.8 27B</div>Loaded disjoint ${TASKS_CONFIG[state.task].code} slices across N=${state.scale} agents under ${ARCH_CONFIG[state.arch].shortName}.</div>`;
  } else if (isCrashed) {
    const outcome = state.arch === "macnet" && state.scale === 5
      ? "CRITICAL: Bridge node a1 lost. Tree partitioned — a4 stranded (0.0% collapse)."
      : state.arch === "orchestra" && state.scale === 5
      ? "Agent a1 stopped responding. Surviving peers reroute links around a1 via Hub a3 (J=0.584)."
      : "Agent a1 dropped at Round 7. Remaining active agents continue processing.";
    itemHtml = `<div class="trace-item crash"><div class="trace-meta">Round 7 · Perturbation Injection</div>${outcome}</div>`;
  } else if (state.arch === "independent") {
    itemHtml = `<div class="trace-item"><div class="trace-meta">Round ${r} · Isolated Inference</div>&lt;thought&gt; Local slice analyzed only; no peer messages available. &lt;/thought&gt; &lt;action targets="[]" /&gt;</div>`;
  } else if (state.arch === "orchestra") {
    const text = r <= 2
      ? `&lt;thought&gt; Symmetric exploration: querying neighbors for local candidates. &lt;/thought&gt; &lt;action targets="[a2, a3]"&gt; Share shard bounds &lt;/action&gt;`
      : r <= 6
      ? `&lt;thought&gt; Agent a3 aggregating cross-silo bounds (Gini G=${TASKS_CONFIG[state.task].emergence.gini}). &lt;/thought&gt; &lt;action targets="[a3]"&gt; Candidate update &lt;/action&gt;`
      : `&lt;thought&gt; Barrier verification Φ=1 converging via emergent Hub a3. &lt;/thought&gt; &lt;action targets="[a2, a4, a5]"&gt; Final consensus vector &lt;/action&gt;`;
    itemHtml = `<div class="trace-item orchestra"><div class="trace-meta">Round ${r} · ORCHESTRA Unicast (Qwen 3.8 27B)</div>${text}</div>`;
  } else if (state.arch === "broadcast") {
    itemHtml = `<div class="trace-item"><div class="trace-meta">Round ${r} · Broadcast Flood (${state.scale * (state.scale - 1)} msgs)</div>&lt;action targets="ALL"&gt; Broadcasting full rolling history &amp; candidate values... &lt;/action&gt;</div>`;
  } else if (state.arch === "autogen") {
    const dir = r % 2 === 1 ? "Workers → Hub a0" : "Hub a0 → Broadcast Instructions";
    itemHtml = `<div class="trace-item"><div class="trace-meta">Round ${r} · Central Star (${dir})</div>Routing turn strictly through Agent a0 (context buffer growing linearly with N).</div>`;
  } else {
    itemHtml = `<div class="trace-item"><div class="trace-meta">Round ${r} · Hierarchical Tree</div>Vertical tree summarization step (parent-child constrained edges).</div>`;
  }

  feed.insertAdjacentHTML("afterbegin", itemHtml);
}

function saveCurrentRunToStore() {
  const cfg = ARCH_CONFIG[state.arch];
  const m = state.scale === 2 ? cfg.n2 : cfg.n5;
  const activeAcc = state.condition === "dropout" ? m.dropAcc : m.acc;
  const now = new Date().toLocaleTimeString();

  state.savedRuns.unshift({
    ts: `Live Demo (${now})`,
    arch: cfg.shortName,
    scale: state.scale,
    task: `${TASKS_CONFIG[state.task].tierLabel.split("·")[0].trim()} · ${TASKS_CONFIG[state.task].code}`,
    cond: state.condition === "dropout" ? "Node Crash (a1)" : "Nominal",
    acc: `${activeAcc.toFixed(1)}%`,
    tokens: m.tokens.toLocaleString(),
    gini: displayGiniString()
  });
  try { localStorage.setItem("orchestra_demo_runs", JSON.stringify(state.savedRuns)); } catch {}

  function displayGiniString() {
    if (state.arch === "orchestra" && state.scale === 5) {
      if (state.condition === "dropout" && state.round >= 7) return "0.600";
      return TASKS_CONFIG[state.task].emergence.gini.toFixed(3);
    }
    return m.gini.toFixed(3);
  }

  const btn = document.querySelector(".save-btn");
  btn.textContent = "Stored!";
  setTimeout(() => { btn.textContent = "+ Store Metrics"; }, 1100);
}

// View 3: Side-by-Side 5-Topology Mode
function setCompareScale(n) {
  state.compareScale = n;
  document.getElementById("cmpScale2").classList.toggle("active", n === 2);
  document.getElementById("cmpScale5").classList.toggle("active", n === 5);
  renderCompareGrid();
}

function setCompareCrash(c) {
  state.compareCondition = c;
  document.getElementById("cmpNominal").classList.toggle("active", c === "nominal");
  document.getElementById("cmpDropout").classList.toggle("active", c === "dropout");
  state.compareRound = c === "dropout" ? 8 : 1;
  renderCompareGrid();
}

function toggleComparePlay() {
  state.comparePlaying = !state.comparePlaying;
  const btn = document.getElementById("cmpPlayBtn");
  if (state.comparePlaying) {
    state.compareRound = 1;
    btn.innerHTML = "&#10074;&#10074; Stop";
    renderCompareGrid();
    function loop() {
      if (!state.comparePlaying) return;
      state.compareRound = (state.compareRound % 12) + 1;
      renderCompareGrid();
      state.compareTimer = setTimeout(loop, 950);
    }
    state.compareTimer = setTimeout(loop, 950);
  } else {
    btn.innerHTML = "&#9654; Animate All 5";
    clearTimeout(state.compareTimer);
  }
}

function renderCompareGrid() {
  const grid = document.getElementById("compareGrid");
  const order = ["independent", "broadcast", "autogen", "macnet", "orchestra"];
  const r = state.compareRound || (state.compareCondition === "dropout" ? 8 : 1);
  const isCrashed = state.compareCondition === "dropout" && r >= 7;

  grid.innerHTML = order.map(key => {
    const cfg = ARCH_CONFIG[key];
    const m = state.compareScale === 2 ? cfg.n2 : cfg.n5;
    const acc = state.compareCondition === "dropout" ? m.dropAcc : m.acc;
    const svgContent = buildMiniSvg(key, state.compareScale, r, state.compareCondition);

    return `
      <div class="cmp-card">
        <div class="cmp-head" style="background:${cfg.headerBg}">${cfg.name}</div>
        <svg class="cmp-svg" viewBox="0 0 260 210">${svgContent}</svg>
        <div class="cmp-foot">
          <div class="cmp-stat"><strong>Accuracy:</strong> ${acc.toFixed(1)}% ${isCrashed && key === 'macnet' && state.compareScale === 5 ? '(Collapse)' : ''}</div>
          <div class="cmp-stat"><strong>Tokens / Run:</strong> ${m.tokens.toLocaleString()} (${cfg.scalingFactor})</div>
          <div class="cmp-stat"><strong>Note:</strong> ${cfg.issue}</div>
        </div>
      </div>
    `;
  }).join("");
}

function buildMiniSvg(arch, scale, round, cond) {
  const nodes = getNodePositions(arch, scale, 760, 440, round);
  // Scale coordinates cleanly around center (130, 105)
  const scaled = nodes.map(n => ({
    ...n,
    x: 130 + (n.x - 380) * 0.34,
    y: 105 + (n.y - 220) * 0.44
  }));
  const map = Object.fromEntries(scaled.map(n => [n.id, n]));
  const edges = getActiveEdges(arch, scale, round, cond);
  const cfg = ARCH_CONFIG[arch];
  const isCrashed = cond === "dropout" && round >= 7;

  let svg = "";
  if (isCrashed && arch === "macnet" && scale === 5) {
    const a0 = map["a0"], a1 = map["a1"], a4 = map["a4"];
    if (a0 && a1 && a4) {
      svg += `<line x1="${a0.x}" y1="${a0.y}" x2="${a1.x}" y2="${a1.y}" stroke="#e11d48" stroke-width="1.8" stroke-dasharray="4,3" opacity="0.55"/>`;
      svg += `<line x1="${a1.x}" y1="${a1.y}" x2="${a4.x}" y2="${a4.y}" stroke="#e11d48" stroke-width="1.8" stroke-dasharray="4,3" opacity="0.55"/>`;
    }
  }
  edges.forEach(([u, v, type]) => {
    const p1 = map[u], p2 = map[v];
    if (!p1 || !p2) return;
    const heal = type === "heal";
    const col = heal ? "#10b981" : cfg.color;
    svg += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${col}" stroke-width="1.8" ${heal ? 'stroke-dasharray="4,3"' : ''} opacity="0.75"/>`;
    if (state.comparePlaying) {
      svg += `<circle r="3.2" fill="#ffffff" stroke="${col}" stroke-width="1.5"><animateMotion dur="0.75s" repeatCount="1" path="M${p1.x},${p1.y} L${p2.x},${p2.y}" /></circle>`;
    }
  });

  scaled.forEach(n => {
    const dead = isCrashed && n.id === "a1";
    const fill = dead ? "#881337" : n.isHub ? "#6d28d9" : "#1e293b";
    svg += `<circle cx="${n.x}" cy="${n.y}" r="14" fill="${fill}" stroke="${dead ? '#fb7185' : cfg.color}" stroke-width="2.2"/>`;
    svg += `<text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#fff" font-size="10" font-weight="800">${dead ? '✕' : n.label}</text>`;
  });
  return svg;
}

// View 4: Stored Benchmark Metrics & Emergence Curve
function renderMetricsTable(scaleSel) {
  ["tblScaleAll", "tblScale2", "tblScale5"].forEach(id => document.getElementById(id).classList.remove("active"));
  document.getElementById(scaleSel === "all" ? "tblScaleAll" : scaleSel === 2 ? "tblScale2" : "tblScale5").classList.add("active");

  const key = scaleSel === "all" ? "all" : scaleSel === 2 ? "n2" : "n5";
  const order = ["independent", "broadcast", "autogen", "macnet", "orchestra"];

  // Bar Chart
  const barArea = document.getElementById("accuracyBarsChart");
  barArea.innerHTML = order.map(k => {
    const cfg = ARCH_CONFIG[k];
    const m = cfg[key];
    return `
      <div class="bar-row">
        <div class="bar-label-row">
          <span>${cfg.name}</span>
          <span>${m.acc.toFixed(1)}% Acc · ${m.tokens.toLocaleString()} tokens</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${Math.min(100, m.acc * 1.8)}%; background:${cfg.color}"></div>
        </div>
      </div>
    `;
  }).join("");

  // Table
  const table = document.getElementById("benchmarkTable");
  table.innerHTML = `
    <thead>
      <tr>
        <th>Architecture</th>
        <th>Nominal Acc.</th>
        <th>Mean Tokens</th>
        <th>Mean Rounds</th>
        <th>Dropout Acc.</th>
        <th>Resilience Δ</th>
        <th>Mean Gini (G)</th>
        <th>Level III Shuffle</th>
      </tr>
    </thead>
    <tbody>
      ${order.map(k => {
        const cfg = ARCH_CONFIG[k];
        const m = cfg[key];
        const collapse = m.dropAcc === 0;
        return `
          <tr class="${k === 'orchestra' ? 'row-highlight' : ''}">
            <td>${cfg.name}</td>
            <td>${m.acc.toFixed(1)}%</td>
            <td>${m.tokens.toLocaleString()}</td>
            <td>${m.rounds}</td>
            <td class="${collapse ? 'badge-collapse' : ''}">${m.dropAcc.toFixed(1)}%</td>
            <td class="${collapse ? 'badge-collapse' : ''}">${m.dropDelta}</td>
            <td>${m.gini.toFixed(3)}</td>
            <td>${cfg.tiers.L3.toFixed(1)}% ${k === 'orchestra' ? '(Rank #1)' : ''}</td>
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}

function renderEmergenceChart() {
  const svg = document.getElementById("emergenceCurveSvg");
  const isLight = document.body.classList.contains("theme-light");
  const gridColor = isLight ? "#cbd5e1" : "#334155";
  const axisText = isLight ? "#475569" : "#94a3b8";
  const labelText = isLight ? "#0f172a" : "#cbd5e1";
  const giniLabelColor = isLight ? "#047857" : "#34d399";

  const w = 560, h = 270;
  const padL = 50, padR = 25, padT = 25, padB = 45;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xs = EMERGENCE_CURVE_POINTS.map((_, i) => padL + (i * plotW / 3));
  const yPos = v => padT + plotH * (1 - v / 0.85);

  let html = "";
  [0.2, 0.4, 0.6, 0.8].forEach(g => {
    const y = yPos(g);
    html += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${gridColor}" stroke-dasharray="3,3" stroke-width="1"/>`;
    html += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="${axisText}" font-size="10">${g.toFixed(1)}</text>`;
  });

  const series = [
    { key: "gini", color: "#10b981", label: "Gini G (Leadership)" },
    { key: "jaccard", color: "#ea580c", label: "Jaccard J (Drift)" },
    { key: "reciprocity", color: "#8b5cf6", label: "Reciprocity R" },
    { key: "cb", color: "#3b82f6", label: "Betweenness C_B" }
  ];

  series.forEach(s => {
    const pts = EMERGENCE_CURVE_POINTS.map((p, i) => `${xs[i]},${yPos(p[s.key])}`).join(" ");
    html += `<polyline fill="none" stroke="${s.color}" stroke-width="2.6" points="${pts}" />`;
    EMERGENCE_CURVE_POINTS.forEach((p, i) => {
      const cx = xs[i], cy = yPos(p[s.key]);
      html += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`;
      if (s.key === "gini") {
        html += `<text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="${giniLabelColor}" font-size="10.5" font-weight="800">G=${p.gini.toFixed(3)}</text>`;
      }
    });
  });

  EMERGENCE_CURVE_POINTS.forEach((p, i) => {
    const lines = p.label.split("\n");
    html += `<text x="${xs[i]}" y="${h - 22}" text-anchor="middle" fill="${labelText}" font-size="10.5" font-weight="700">${lines[0]}</text>`;
    html += `<text x="${xs[i]}" y="${h - 10}" text-anchor="middle" fill="${axisText}" font-size="10">${lines[1]}</text>`;
  });

  // Top legend
  series.forEach((s, idx) => {
    const lx = padL + idx * 124;
    html += `<rect x="${lx}" y="6" width="10" height="10" rx="2" fill="${s.color}"/>`;
    html += `<text x="${lx + 14}" y="14" fill="${labelText}" font-size="10">${s.label}</text>`;
  });

  svg.innerHTML = html;
}

function renderSavedRunsTable() {
  const tbl = document.getElementById("savedRunsTable");
  tbl.innerHTML = `
    <thead>
      <tr>
        <th>Timestamp / Source</th>
        <th>Architecture</th>
        <th>Scale (N)</th>
        <th>Task Tier</th>
        <th>Condition</th>
        <th>Accuracy</th>
        <th>Tokens</th>
        <th>Gini (G)</th>
      </tr>
    </thead>
    <tbody>
      ${state.savedRuns.map(r => `
        <tr>
          <td>${r.ts}</td>
          <td><strong>${r.arch}</strong></td>
          <td>N = ${r.scale}</td>
          <td>${r.task}</td>
          <td>${r.cond}</td>
          <td>${r.acc}</td>
          <td>${r.tokens}</td>
          <td>${r.gini}</td>
        </tr>
      `).join("")}
    </tbody>
  `;
}

function clearSavedRuns() {
  state.savedRuns = [...INITIAL_SAVED_RUNS];
  try { localStorage.removeItem("orchestra_demo_runs"); } catch {}
  renderSavedRunsTable();
}

// Hero Landing Preview
let heroScale = 5;

function setHeroScale(n) {
  heroScale = n;
  document.querySelectorAll(".hero-scale-btn").forEach(b => {
    b.classList.toggle("active", Number(b.dataset.hscale) === n);
  });
  renderHeroPreview();
}

function launchDemoFromHero(targetView) {
  if (targetView === "simulator") {
    setScale(heroScale);
    navigateTo("simulator");
  } else if (targetView === "compare") {
    setCompareScale(heroScale);
    navigateTo("compare");
  } else {
    navigateTo(targetView);
  }
}

function renderHeroPreview() {
  const svg = document.getElementById("heroPreviewSvg");
  if (!svg) return;

  const isLight = document.body.classList.contains("theme-light");
  const nodeFill = isLight ? "#f8fafc" : "#0f172a";
  const nodeText = isLight ? "#0f172a" : "#f8fafc";
  const mutedText = isLight ? "#475569" : "#94a3b8";
  const pillFill = isLight ? "#eef2ff" : "#1e293b";

  const labelEl = document.getElementById("heroPreviewLabel");
  const giniEl = document.getElementById("heroPreviewGini");
  if (heroScale === 2) {
    labelEl.textContent = "ORCHESTRA · N = 2 Symmetric Dyad";
    giniEl.textContent = "G = 0.041";
  } else {
    labelEl.textContent = "ORCHESTRA · N = 5 Emergent Topology";
    giniEl.textContent = "G = 0.401";
  }

  const nodes = heroScale === 2
    ? [
        { id: "a0", shard: "x1", role: "Peer", x: 135, y: 170, hub: false },
        { id: "a1", shard: "x2", role: "Peer", x: 325, y: 170, hub: false }
      ]
    : [
        { id: "a1", shard: "x1", role: "Worker", x: 110, y: 85, hub: false },
        { id: "a2", shard: "x2", role: "Worker", x: 350, y: 85, hub: false },
        { id: "a3", shard: "x3", role: "Elected Hub", x: 230, y: 170, hub: true },
        { id: "a4", shard: "x4", role: "Worker", x: 350, y: 255, hub: false },
        { id: "a5", shard: "x5", role: "Worker", x: 110, y: 255, hub: false }
      ];

  const pos = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edges = heroScale === 2
    ? [["a0", "a1"], ["a1", "a0"]]
    : [["a1", "a3"], ["a2", "a3"], ["a4", "a3"], ["a5", "a3"], ["a1", "a2"], ["a4", "a5"]];

  let out = "";
  edges.forEach(([u, v]) => {
    const p1 = pos[u], p2 = pos[v];
    out += `<line class="hero-flow-edge" x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#10b981" stroke-width="${u === "a1" && v === "a2" || u === "a4" && v === "a5" ? 1.8 : 2.5}" stroke-opacity="0.72" />`;
  });

  nodes.forEach(n => {
    const r = n.hub ? 28 : 23;
    const stroke = n.hub ? "#10b981" : "#3b82f6";
    out += `<rect x="${n.x - 16}" y="${n.y - r - 22}" width="32" height="16" rx="4" fill="${pillFill}" stroke="${stroke}" stroke-opacity="0.4"/>`;
    out += `<text x="${n.x}" y="${n.y - r - 11}" text-anchor="middle" fill="${mutedText}" font-size="10" font-family="ui-monospace, monospace">${n.shard}</text>`;
    out += `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${n.hub ? "#059669" : nodeFill}" stroke="${stroke}" stroke-width="${n.hub ? 3 : 2.2}"/>`;
    out += `<text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="${n.hub ? "#ffffff" : nodeText}" font-size="13" font-weight="800">${n.id}</text>`;
    out += `<text x="${n.x}" y="${n.y + r + 15}" text-anchor="middle" fill="${n.hub ? "#10b981" : mutedText}" font-size="10.5" font-weight="700">${n.role}</text>`;
  });

  svg.innerHTML = out;
}

// Initialize
window.addEventListener("DOMContentLoaded", () => {
  renderHeroPreview();
  appendTraceEntry(0);
  renderSimulator();
});
