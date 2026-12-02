// Ground-truth experimental metrics & task traces from ORCHESTRA (Qwen 3.8 27B on SILO-BENCH)

const ARCH_CONFIG = {
  independent: {
    id: "independent",
    name: "(a) Independent Ensembles",
    shortName: "Independent",
    color: "#64748b",
    headerBg: "#475569",
    badge: "Zero Inter-Agent Communication (E = ∅)",
    desc: "Agents evaluate private slices in total isolation without exchanging messages.",
    n2: { acc: 13.3, tokens: 3584, rounds: 7.9, gini: 0.000, dropAcc: 10.0, dropDelta: "-3.3%" },
    n5: { acc: 10.7, tokens: 11113, rounds: 9.3, gini: 0.000, dropAcc: 6.7, dropDelta: "-4.0%" },
    all: { acc: 12.0, tokens: 7348, rounds: 8.6, gini: 0.000, dropAcc: 8.3, dropDelta: "-3.7%" },
    tiers: { L1: 18.0, L2: 18.0, L3: 0.0 },
    jaccard: 0.000,
    scalingFactor: "3.10x",
    issue: "0.0% success on Level III"
  },
  broadcast: {
    id: "broadcast",
    name: "(b) Flat Broadcast (ChatDev)",
    shortName: "Flat Broadcast",
    color: "#ea580c",
    headerBg: "#c2410c",
    badge: "All-to-All Complete Mesh · O(N²) Edges",
    desc: "Every agent broadcasts full context payloads to all peers every round.",
    n2: { acc: 46.7, tokens: 3848, rounds: 10.7, gini: 0.154, dropAcc: 10.0, dropDelta: "-36.7%" },
    n5: { acc: 28.0, tokens: 19927, rounds: 13.0, gini: 0.221, dropAcc: 12.0, dropDelta: "-16.0%" },
    all: { acc: 37.3, tokens: 11887, rounds: 11.8, gini: 0.188, dropAcc: 11.0, dropDelta: "-26.3%" },
    tiers: { L1: 57.0, L2: 45.0, L3: 10.0 },
    jaccard: 0.000,
    scalingFactor: "5.18x (Explosion)",
    issue: "Quadratic context bloat (5.18x)"
  },
  autogen: {
    id: "autogen",
    name: "(c) Central Star (AutoGen)",
    shortName: "Central Star",
    color: "#d97706",
    headerBg: "#b45309",
    badge: "Static Hub Coordinator (Agent a0)",
    desc: "Workers report strictly to central hub a0; worker-to-worker channels are blocked.",
    n2: { acc: 30.0, tokens: 8064, rounds: 11.9, gini: 0.156, dropAcc: 16.7, dropDelta: "-13.3%" },
    n5: { acc: 28.0, tokens: 26186, rounds: 13.2, gini: 0.363, dropAcc: 10.7, dropDelta: "-17.3%" },
    all: { acc: 29.0, tokens: 17125, rounds: 12.5, gini: 0.260, dropAcc: 13.7, dropDelta: "-15.3%" },
    tiers: { L1: 40.0, L2: 30.0, L3: 17.0 },
    jaccard: 0.000,
    scalingFactor: "3.25x (47% Tax)",
    issue: "47% token tax; hub SPoF"
  },
  macnet: {
    id: "macnet",
    name: "(d) Hierarchical Tree (MacNet)",
    shortName: "Hierarchical Tree",
    color: "#0ea5e9",
    headerBg: "#0284c7",
    badge: "Rigid Multi-Tier Tree (a0 → a1, a2 → a4, a3)",
    desc: "Messages traverse fixed vertical parent-child paths; leaf siblings cannot talk directly.",
    n2: { acc: 50.0, tokens: 7146, rounds: 9.1, gini: 0.111, dropAcc: 13.3, dropDelta: "-36.7%" },
    n5: { acc: 18.7, tokens: 13918, rounds: 14.8, gini: 0.257, dropAcc: 0.0, dropDelta: "-18.7% (Collapse)" },
    all: { acc: 34.3, tokens: 10532, rounds: 12.0, gini: 0.184, dropAcc: 6.7, dropDelta: "-27.7%" },
    tiers: { L1: 54.0, L2: 29.0, L3: 20.0 },
    jaccard: 0.000,
    scalingFactor: "1.95x",
    issue: "0.0% collapse on bridge crash"
  },
  orchestra: {
    id: "orchestra",
    name: "(e) ORCHESTRA (Ours)",
    shortName: "ORCHESTRA (P2P)",
    color: "#10b981",
    headerBg: "#059669",
    badge: "Role-Free Emergent P2P Routing",
    desc: "Identical prompts, zero preset roles; agents elect dynamic hubs and adapt edges per task.",
    n2: { acc: 40.0, tokens: 6136, rounds: 11.1, gini: 0.183, dropAcc: 6.7, dropDelta: "-33.3%" },
    n5: { acc: 26.7, tokens: 17802, rounds: 14.4, gini: 0.334, dropAcc: 6.7, dropDelta: "-20.0%" },
    all: { acc: 33.3, tokens: 11969, rounds: 12.7, gini: 0.258, dropAcc: 6.7, dropDelta: "-26.7%" },
    tiers: { L1: 54.0, L2: 24.0, L3: 22.0 },
    jaccard: 0.365,
    scalingFactor: "2.90x (Bounded)",
    issue: "Rank #1 Level III (22.0%); avoids tree crash"
  }
};

const TASKS_CONFIG = {
  L1: {
    id: "L1",
    code: "Task I-09",
    name: "Distributed Top-K Selection (K = 3)",
    tierLabel: "Level I · Cross-Silo Aggregation",
    emergence: { gini: 0.266, jaccard: 0.482, reciprocity: 0.724, betweenness: 0.142 },
    silosN2: ["[91, 44, 18]", "[88, 76, 12]"],
    silosN5: ["[84, 31, 15]", "[72, 65, 19]", "[88, 76, 22]", "[91, 58, 40]", "[65, 51, 11]"],
    orchestraWin: "Only solver at N=5 (100% on I-09)"
  },
  L2: {
    id: "L2",
    code: "Task II-14",
    name: "Spatial Resource Scheduling",
    tierLabel: "Level II · Spatial Mesh Routing",
    emergence: { gini: 0.334, jaccard: 0.365, reciprocity: 0.612, betweenness: 0.228 },
    silosN2: ["Slots [1, 3, 4]", "Slots [2, 3, 5]"],
    silosN5: ["Req: T1, T4", "Req: T2, T3", "Req: T4, T6", "Req: T3, T5", "Req: T7, T8"],
    orchestraWin: "28.0% Rank #1 at N=5 (46.8% fewer tokens than AutoGen)"
  },
  L3: {
    id: "L3",
    code: "Task III-25",
    name: "Parallel Bitonic Merge Sort",
    tierLabel: "Level III · Global Shuffle Kernel",
    emergence: { gini: 0.401, jaccard: 0.248, reciprocity: 0.548, betweenness: 0.315 },
    silosN2: ["[74, 19, 88, 32]", "[61, 95, 12, 47]"],
    silosN5: ["[74, 19]", "[88, 32]", "[61, 95]", "[12, 47]", "[53, 28]"],
    orchestraWin: "Rank #1 Overall on Level III (22.0%)"
  }
};

const EMERGENCE_CURVE_POINTS = [
  { label: "Level I\nAggregation", gini: 0.266, jaccard: 0.482, reciprocity: 0.724, cb: 0.142 },
  { label: "Level II\nSpatial Mesh", gini: 0.334, jaccard: 0.365, reciprocity: 0.612, cb: 0.228 },
  { label: "Level III\nGlobal Shuffle", gini: 0.401, jaccard: 0.248, reciprocity: 0.548, cb: 0.315 },
  { label: "Node Crash\nPerturbation", gini: 0.600, jaccard: 0.584, reciprocity: 0.380, cb: 0.486 }
];

// Initial pre-stored empirical snapshots
const INITIAL_SAVED_RUNS = [
  { ts: "Verified Benchmark", arch: "ORCHESTRA (P2P)", scale: 5, task: "Level III · Task III-25", cond: "Nominal", acc: "26.7% (Rank #1 L3: 22%)", tokens: "17,802", gini: "0.401" },
  { ts: "Verified Benchmark", arch: "Hierarchical Tree (MacNet)", scale: 5, task: "All 15 Tasks", cond: "Node Crash (a1)", acc: "0.0% (Systemic Collapse)", tokens: "13,918", gini: "0.257" },
  { ts: "Verified Benchmark", arch: "Central Star (AutoGen)", scale: 5, task: "All 15 Tasks", cond: "Nominal", acc: "28.0%", tokens: "26,186 (47% Tax)", gini: "0.363" },
  { ts: "Verified Benchmark", arch: "Flat Broadcast (ChatDev)", scale: 5, task: "All 15 Tasks", cond: "Nominal", acc: "28.0%", tokens: "19,927 (5.18x)", gini: "0.221" }
];
