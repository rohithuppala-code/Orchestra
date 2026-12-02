# ORCHESTRA: Research Framework for Emergent Organizational Evolution

[![Tests](https://img.shields.io/badge/pytest-30%20passed-brightgreen)](#-running-validation-tests)
[![Empirical Evidence](https://img.shields.io/badge/Empirical%20Runs-300%20Complete%20(N=2%2C%205)-brightgreen)](#-experimental-benchmark-summary)
[![Benchmark](https://img.shields.io/badge/Benchmark-SILO--BENCH-orange)](https://github.com/jwyjohn/acl26-silo-bench)
[![Model](https://img.shields.io/badge/Model-Qwen%203.8%2027B-blue)](#-experimental-benchmark-summary)

ORCHESTRA is a scalable research framework designed to study emergent organizational evolution, behavioral specialization, communication topology dynamics, resilience under perturbations, and human-in-the-loop oversight in autonomous AI-agent societies.

The experimental execution engine and role-free coordination tasks are grounded in **SILO-BENCH** (`silo-bench/`), while the longitudinal network instrumentation, dynamic perturbation hooks, HITL supervision, comparative statistical analytics, and literature baseline topologies are implemented in `orchestra/` and `baselines/`.

---

## 📊 Experimental Benchmark Summary

- **Architecture Status:** Complete & Verified ✅
- **Automated Tests:** **30 passed, 0 failed** (`pytest tests -v`)
- **Experimental Protocol:** **300 completed empirical runs** using `Qwen 3.8 27B` across agent scales $N \in \{2, 5\}$ and **15 stratified tasks** (5 easy/medium/hard tasks per complexity level):
  - **Level I (5):** `I-01` (Global Max), `I-04` (Any Match), `I-07` (Average Value), `I-09` (Top-K Select), `I-10` (Standard Deviation)
  - **Level II (5):** `II-11` (Prefix Sum), `II-14` (1D Life Game), `II-15` (Pattern Search), `II-17` (Diff Array), `II-20` (Pipeline Hash)
  - **Level III (5):** `III-21` (Distributed Sort), `III-23` (Graph Components), `III-25` (K-Means Iteration), `III-28` (PageRank Step), `III-30` (Matrix Multiply)
- **Run Matrix Breakdown (300 Completed Empirical Runs):**
  1. **ORCHESTRA + Broadcast Suite (`run_master_benchmark.ps1` — 120 completed runs):** 15 stratified tasks × 2 protocols (`msg`, `broadcast`) × 2 perturbation conditions (`none`, `agent_dropout`) × 2 scales ($N=2, 5$) with real-time HITL boundary supervision.
  2. **Multi-Agent Baselines Suite (`run_baselines_benchmark.ps1` — 180 completed runs):** 15 stratified tasks × 3 distinct baseline topologies (`independent`, `central_coordinator`, `hierarchical_coordinator`) × 2 perturbation conditions × 2 scales ($N=2, 5$). *(`broadcast` is automatically sourced from ORCHESTRA's `broadcast` runs without duplication.)*
- **Paper Artifact Pipeline:** Automated synthesis combining all **300 executed runs** across **5 topologies** into publication-ready Markdown/CSV tables (Tables 1–4) and 300 DPI figures in `paper_results/baselines/`.

---

## 🏛️ Topology-Faithful Baseline Controls & ORCHESTRA (5 Paradigms)

All baseline controls implement **topology-faithful adaptations** using identical agent harnesses and the same `Qwen 3.8 27B` inference backend so empirical differences reflect communication topology rather than framework-specific prompting.

| Topology Control | Literature Reference | Communication Structure | Enforcement / Source |
|---|---|---|---|
| **1. Independent Ensembles (Self-Consistency)** | Wang et al. (*ICLR 2023*) | Isolated Nodes ($E = \emptyset$) | Zero peer messaging; prompt conditioning + total message drop |
| **2. Flat Broadcast (ChatDev / Debate topology)** | Qian et al. (*ACL 2024*); Du et al. (*ICML 2024*) | Complete Mesh / All-to-All Broadcast | Executed via `protocol="broadcast"` in master suite (zero duplicate runs) |
| **3. Central Star (AutoGen topology)** | Wu et al. (*COLM 2024*) | Star Hub-and-Spoke | Agent 0 designated as Hub; worker-to-worker messages blocked |
| **4. Hierarchical Tree (MacNet topology)** | Qian et al. (*ICLR 2025*) | Multi-Tier Static Tree | Strict organizational tree hierarchy; cross-tier messages blocked |
| **5. ORCHESTRA (Ours)** | *This Work* | Role-Free Emergent P2P | Zero predefined roles; unconstrained P2P messaging (`msg`) + HITL oversight |

---

## 🛠️ Quick Setup

### 1. Prerequisites
- **Python**: Supported versions `3.10`–`3.13` (tested on Python 3.13.5).
- **LLM Backend**: Works with local Ollama or any remote OpenAI-compatible 3rd-party API endpoint.

### 2. Environment Setup
```bash
python -m venv .venv
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Model Provider Configuration
```powershell
# For 3rd-party OpenAI-compatible APIs (e.g., Qwen 3.8 27B / DeepSeek):
$env:ORCHESTRA_API_BASE = "https://your-provider-endpoint/v1"
$env:ORCHESTRA_API_KEY  = "your-api-key"

# Or for local Ollama:
$env:ORCHESTRA_API_BASE = "http://localhost:11434/v1"
$env:ORCHESTRA_API_KEY  = "ollama"
```

---

## 🧪 Running Validation Tests

```bash
pytest tests -v
```
All **30 unit and integration tests** pass.

---

## 🚀 Master Experimental Benchmark Execution (300 Runs Complete, N=10 Future Expansion)

### 1. ORCHESTRA + Broadcast Suite (120 Completed Runs)
Executes the 15 stratified tasks across agent scales $N \in \{2, 5\}$, 2 protocols (`msg`, `broadcast`), and 2 perturbation states (`none`, `agent_dropout`) with real-time HITL oversight:

```powershell
.\run_master_benchmark.ps1 -Model "your-model-id"
```

Outputs segregated by scale:
- `final_workspace_n2/` (60 runs complete + longitudinal plots + Pearson correlation matrix)
- `final_workspace_n5/` (60 runs complete + longitudinal plots + Pearson correlation matrix)
- *(Optional future expansion: `final_workspace_n10/` for scale $N=10$)*

### 2. Non-Redundant Multi-Agent Baselines & Paper Synthesis (180 Completed Runs -> 300 Combined)
Executes the 3 distinct external baselines (`independent`, `central_coordinator`, `hierarchical_coordinator`) across the 15 stratified tasks and scales $N \in \{2, 5\}$, then **automatically combines all 300 runs to synthesize paper tables and figures**:

```powershell
.\run_baselines_benchmark.ps1 -Model "your-model-id"
```

Outputs segregated by scale:
- `workspace_baselines_n2/` (90 runs complete)
- `workspace_baselines_n5/` (90 runs complete)
- *(Optional future expansion: `workspace_baselines_n10/` for scale $N=10$)*

### 3. Publication Paper Artifacts Generated (`paper_results/baselines/`)
- **Table 1 (Master Comparison):** `table1_master_baseline_comparison.md` & `.csv` (5 rows: 4 baselines + ORCHESTRA)
- **Table 2 (Scale Breakdown):** `table2_metrics_by_agent_scale.md` & `.csv` (Detailed metrics across $N=2$ and $N=5$)
- **Table 3 (Complexity Tiers):** `table3_task_complexity_breakdown.md` & `.csv` (15 rows across Levels I, II, III)
- **Table 4 (Fault Tolerance):** `table4_perturbation_resilience_breakdown.md` & `.csv` (Healthy vs. Dropout degradation)
- **Figure 1 (Accuracy Bar Chart):** `figure_baseline_accuracy_comparison.png`
- **Figure 2 (Dropout Resilience):** `figure_perturbation_resilience.png`
- **Figure 3 (Pareto Frontier):** `figure_token_accuracy_pareto.png`
- **Master Dataset:** `master_baseline_results.csv` (All 300 runs unified)

---

## 📁 Repository Structure

- `orchestra/`: Core ORCHESTRA runtime, graph metric instrumentation (`G`, `J`, `R`, betweenness), fail-stop perturbation hooks, HITL supervision, and longitudinal analytics.
- `baselines/`: Topology-faithful implementations of baseline multi-agent architectures (`independent`, `central_coordinator`, `hierarchical_coordinator`) and comparative synthesis scripts.
- `silo-bench/`: Disjoint-silo distributed algorithmic benchmark suite and verification predicates.
- `tests/`: Automated unit and integration test suite (`pytest tests -v`).
- `paper_results/`: Synthesized empirical tables (CSV/Markdown) and figures derived from the 300 benchmark runs.
- `final_workspace_n2/` & `final_workspace_n5/`: Raw execution logs and traces for ORCHESTRA and Broadcast runs ($N=2$ and $N=5$).
- `workspace_baselines_n2/` & `workspace_baselines_n5/`: Raw execution logs and traces for baseline topologies ($N=2$ and $N=5$).
