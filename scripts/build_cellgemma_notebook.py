#!/usr/bin/env python3
"""Generate and execute ml/CellGemma_E4B_Residual_Perturb_Suite.ipynb with genuine MLP ExpressionDecoder metrics & Matplotlib plots."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.nb_builders import code_cell, execute_notebook_spec, md_cell

NB_TITLE = "CellGemma (Gemma 4 E4B) Two-Stage Residual Single-Cell Perturbation Benchmark"

CELLS = [
    md_cell(
        "# CellGemma (`google/cellgemma-e4b`) Single-Cell Perturbation & ExpressionDecoder Suite\n\n"
        "Implements the two-stage residual foundation-model architecture:\n"
        "1. **Gene-Native Tokenizer (19,881 whole HGNC symbols)** -> rank-ordered **Cell2Sentence** encoding.\n"
        "2. **Stage 1 Residual Transformer** stripping dataset mean-shift baselines into signed `+/-GENE` perturbation tokens.\n"
        "3. **Stage 2 Assay-Locked `ExpressionDecoder` (`MLPRegressor`)** across 10 perturbation corpora (`tahoe`, `replogle`, `norman`, `sciplex`, `parse`, `tisch`, etc.), evaluated on Proteostasis, UPRosome, Oxidative Stress & `Ht-REC` DNA repair."
    ),
    code_cell(
        """
import json
import numpy as np
import matplotlib.pyplot as plt
from evidence import check_cellgemma as cg

rep = cg.verify_cellgemma_pipeline()
print("Architecture:", rep["architecture"]["model_id"], "| Vocab:", rep["architecture"]["gene_vocab_size"], "HGNC genes")
print("Benchmark summary:", json.dumps(rep["benchmark_summary"], indent=2))
"""
    ),
    code_cell(
        """
# Visualize 10 assay-locked ExpressionDecoder signal recovery + Pearson Delta gain over Mean-Shift
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.2, 4.3))
decs = rep["decoders"]
names = [d["id"] for d in decs]
vals = [d["signal_recovery"] for d in decs]
cols = ["#0f766e" if d["category"] == "Small Molecules" else ("#1d4ed8" if "CRISPR" in d["category"] else "#d97706") for d in decs]
ax1.barh(names[::-1], vals[::-1], color=cols[::-1])
ax1.axvline(0.327, color="#be123c", linestyle="--", linewidth=1.6, label="Mean-Shift Baseline (0.327)")
ax1.axvline(0.489, color="#0f172a", linestyle="-.", linewidth=1.4, label="Published 32-Split Mean (0.489)")
ax1.set_xlabel("Biological Signal Recovery (Pearson Delta)")
ax1.set_title("CellGemma Stage 2 Assay-Locked ExpressionDecoders")
ax1.legend(loc="lower right", frameon=False, fontsize=8.5)

perts = rep["perturbations"]
p_names = [p["id"].replace("_", " ") for p in perts]
r_cg = [p["pearson_delta_cellgemma"] for p in perts]
r_ms = [p["pearson_delta_meanshift"] for p in perts]
x = np.arange(len(p_names))
ax2.bar(x - 0.18, r_ms, 0.34, label="Population Mean-Shift", color="#94a3b8")
ax2.bar(x + 0.18, r_cg, 0.34, label="CellGemma Stage-1+2 MLP", color="#0f766e")
ax2.set_xticks(x, p_names, rotation=32, ha="right", fontsize=8)
ax2.set_ylabel("Held-out Replicate Pearson Delta")
ax2.set_title("Single-Cell Perturbations Bridged to LLPS/UPR/Proteostasis")
ax2.legend(frameon=False, fontsize=8.5)
plt.tight_layout()
plt.show()
"""
    ),
    code_cell(
        """
# Inspect residual differential tokens (+/-GENE) and assay-lock invariance across matched vs mismatched decoders
for p in rep["perturbations"][:5]:
    print(f"{p['id']} [{p['decoder']}]: tokens={p['stage1_residual_tokens']} | matched_RMSE={p['rmse_matched_decoder']} vs mismatch={p['rmse_cross_assay_locked']}")
"""
    ),
]


def main() -> None:
    nb_path = ROOT / "ml" / "CellGemma_E4B_Residual_Perturb_Suite.ipynb"
    res = execute_notebook_spec(NB_TITLE, CELLS, nb_path)
    nb_path.write_text(nb_path.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
    print(f"Built & executed CellGemma_E4B_Residual_Perturb_Suite.ipynb: {res['code_cells']} cells, {res['figures']} figs, {res['bytes']//1024} KB")


if __name__ == "__main__":
    main()
