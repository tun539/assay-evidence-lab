#!/usr/bin/env python3
"""Generate and execute ml/ML_LLPS_AminoAcid_Layering_Mechanism_Suite.ipynb with 6-model LLPS metrics & figures."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.nb_builders import code_cell, execute_notebook_spec, md_cell

NB_TITLE = "Mechanistic Amino-Acid LLPS, 6-Model Ensemble & Core-Shell Layering Suite"

CELLS = [
    md_cell(
        "# Mechanistic Amino-Acid LLPS, 6-Model Biophysical Ensemble & Core-Shell Phase Layering Suite\n\n"
        "Computes and validates all biophysical stages governing sequence-encoded LLPS across the **360-construct**, "
        "**33,169+ record** academic corpus:\n"
        "1. **Hydrated Monomer Ensemble & Disorder Patterning** ($R_g/R_{\\text{coil}}$, $\\kappa$, $\\text{SCD}$, $\\Omega_{\\text{arom}}$)\n"
        "2. **Residue Sticker Pairing & Dehydration Entropy** (Arg-Tyr cation-$\\pi$, $\\pi$-$\\pi$, Ribeiro shell $H_2O$ & $-T\\Delta S_{\\text{H}_2\\text{O}}$)\n"
        "3. **Flory-Huggins Coexistence & Sticker Percolation** ($c_{\\text{sat}}, p_{\\text{bond}} \\ge p_c$)\n"
        "4. **Multiphase Core-Shell Wetting** (Feric et al. 2016 interfacial tensions $\\gamma_{AB}, \\gamma_{AC}, \\gamma_{BC}$ & $S_i$)\n"
        "5. **Kinetic Arrest (LARKS / Steric Zippers), CellGemma Coupling & ATP Disaggregase Clearance** (12-32 pN pulling)"
    ),
    code_cell(
        """
import json
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt
from scipy import stats

from condensates import sequence_grammar as sg
from condensates import llps_multimodel as mm
from evidence import verify_llps_mechanism_pipeline as vmp

ROOT_PATH = Path(REPO_ROOT)
ds = json.loads((ROOT_PATH / "docs" / "research" / "llps_corpus" / "llps_grammar_dataset.json").read_text(encoding="utf-8"))
print(
    f"Loaded {len(ds['constructs'])} constructs, {len(ds['phaseLayeringSystems'])} core-shell systems, "
    f"{len(ds['structuralMotifs'])} verified motifs, {len(ds['experimentalMeasurements'])} measurements, "
    f"{len(ds['proteostasisAndModulators'])} proteostasis/probe modulators"
)
"""
    ),
    code_cell(
        """
audit = vmp.run_mechanism_audit()
print("Audit Verdict:", audit["verdict"], "| Constructs:", audit["construct_count"], "| Layer Systems:", audit["layer_systems_checked"])
print("Spreading Identity Exact:", audit["spreading_identity_exact"])
print("Topology Distribution:", json.dumps(audit["topology_distribution"]))
print("FUS_G156E Disaggregase Matrix:", json.dumps(audit["fus_g156e_regime_matrix"], indent=2))
"""
    ),
    code_cell(
        """
# Visualize N->C amino-acid segment separation, 32x32 AA-AA contact energy map & radial Feric profile
by_id = {c["id"]: c for c in ds["constructs"]}
ens_fus = mm.evaluate_six_model_ensemble(
    by_id["FUS_G156E"]["sequence"],
    raw_seq_b=by_id["NPM1_WT"]["sequence"],
    mutation_tag="G156E",
    cellgemma_id="baseline_untreated",
)
cmap = ens_fus["contact_map"]["matrix"]
rp = ens_fus["radial_profiles"]
segs = ens_fus["chain_mechanics"]["segments"]

fig, axes = plt.subplots(1, 3, figsize=(14.5, 4.2))
im = axes[0].imshow(cmap, cmap="RdYlBu_r", origin="lower", aspect="auto")
axes[0].set_title("FUS_G156E x NPM1_WT Contact Energy (kBT)")
axes[0].set_xlabel("NPM1 Block (N -> C)")
axes[0].set_ylabel("FUS_G156E Block (N -> C)")
plt.colorbar(im, ax=axes[0], fraction=0.046)

axes[1].plot(rp["r_norm"], rp["phi_A"], label="Core phi_A(r)", linewidth=2.2, color="#0f766e")
axes[1].plot(rp["r_norm"], rp["phi_B"], label="Shell phi_B(r)", linewidth=2.2, color="#d97706")
axes[1].plot(rp["r_norm"], np.array(rp["nb_oligomer_variance"]) / 10.0, "--", label="N&B Variance / 10", color="#e11d48")
axes[1].set_title("Radial Core-Shell Profile & N&B Border Ring")
axes[1].set_xlabel("Normalized Radius r / R")
axes[1].legend(frameon=False, fontsize=8.5)

x_seg = np.arange(len(segs))
axes[2].bar(x_seg - 0.18, [s["meanStickerDensity"] for s in segs], 0.34, label="Sticker Density", color="#0f766e")
axes[2].bar(x_seg + 0.18, [s["meanLayeringBias"] for s in segs], 0.34, label="Core-Shell Bias", color="#f59e0b")
axes[2].axhline(0.0, color="#64748b", linewidth=0.8)
axes[2].set_title("Residue-Block Separation Drivers (N -> C)")
axes[2].set_xlabel("Sequence Segment Index")
axes[2].legend(frameon=False, fontsize=8.5)
plt.tight_layout()
plt.show()
"""
    ),
    code_cell(
        """
# Cross-corpus 360-construct statistical correlations & CellGemma perturbation impact on continuous tau trajectory
all_profs = [sg.compute_residue_llps_profile(c["sequence"], ph=7.4, salt_mM=150.0, window=5) for c in ds["constructs"]]
all_evals = [sg.evaluate_construct(c["sequence"], ph=7.4, salt_mM=150.0, temp_C=22.0, mutation_tag=c.get("mutationTag", "")) for c in ds["constructs"]]
r_u_chi = stats.spearmanr(np.array([p["mean_sticker_density"] for p in all_profs]), np.array([ev["driving"]["chi_eff"] for ev in all_evals]))
r_risk_f48 = stats.spearmanr(np.array([p["mean_lspt_risk"] for p in all_profs]), np.array([ev["aging"]["final_state"]["F"] for ev in all_evals]))
print(f"360-construct Spearman(mean_sticker_density, chi_eff) = {r_u_chi.statistic:.4f} (p={r_u_chi.pvalue:.3e})")
print(f"360-construct Spearman(mean_lspt_risk, F48_arrest)    = {r_risk_f48.statistic:.4f} (p={r_risk_f48.pvalue:.3e})")

taus = np.linspace(0.0, 1.0, 21)
fig, ax = plt.subplots(figsize=(8.0, 3.8))
for cg_id, lbl, col in [
    ("baseline_untreated", "Baseline Unsupervised", "#dc2626"),
    ("heatshock_dnajb1_oe", "CellGemma +DNAJB1/HSPA8 (15 pN)", "#d97706"),
    ("hsp104_a503v_disagg", "CellGemma +Hsp104 A503V (32 pN)", "#0f766e"),
]:
    ens_c = mm.evaluate_six_model_ensemble(by_id["FUS_G156E"]["sequence"], by_id["NPM1_WT"]["sequence"], atp_mM=4.0, mutation_tag="G156E", cellgemma_id=cg_id)
    f_curve = [mm.simulate_continuous_llps_state(ens_c, float(t), 24)["F_tau"] for t in taus]
    ax.plot(taus, f_curve, marker="o", markersize=3, linewidth=2.0, label=lbl, color=col)
ax.set_xlabel("Continuous Cascade Progress tau")
ax.set_ylabel("Fibrillar Arrest Fraction F(tau)")
ax.set_title("FUS_G156E Cross-Beta Arrest Suppression Across CellGemma Proteostasis States")
ax.legend(frameon=False, fontsize=8.5)
plt.tight_layout()
plt.show()
"""
    ),
]


def main() -> None:
    nb_path = ROOT / "ml" / "ML_LLPS_AminoAcid_Layering_Mechanism_Suite.ipynb"
    res = execute_notebook_spec(NB_TITLE, CELLS, nb_path)
    nb_path.write_text(nb_path.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
    print(f"Built & executed ML_LLPS_AminoAcid_Layering_Mechanism_Suite.ipynb: {res['code_cells']} cells, {res['figures']} figs, {res['bytes']//1024} KB")


if __name__ == "__main__":
    main()
