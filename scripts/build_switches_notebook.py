#!/usr/bin/env python3
"""Generate and execute ml/Cellular_Switches_UPR_HtREC_Suite.ipynb with genuine SciPy/FFT outputs & Matplotlib figures."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.nb_builders import code_cell, execute_notebook_spec, md_cell

NB_TITLE = "Multiscale Cellular Switches, Cahn-Hilliard LLPS & Proteostasis Figure Suite"

CELLS = [
    md_cell(
        "# Multiscale LLPS, Cahn-Hilliard PDE & Proteostasis Paper Verification Suite\n\n"
        "Reproduces primary quantitative trajectories from Ribeiro (2019), Kityk (2018, PDB: 5NRO), "
        "Reichmann (2018), Mogk (2018), Schwarz (2018), Sepulveda (2018), Leon-Ortiz (2018 Fig 1/2/5), "
        "Avci (2018), and Shemesh (2018)."
    ),
    code_cell(
        """
import json
import numpy as np
import matplotlib.pyplot as plt
from evidence import check_llps as llps
from evidence import check_cellular_switches as sw
from condensates.flory_huggins_ch import cahn_hilliard_2d_fft

llps_rep = llps.verify_all()
sw_rep = sw.evaluate_all_switches()
print(f"LLPS constructs: {llps_rep['construct_count']} | max |dmu|={llps_rep['max_chemical_potential_residual_kBT']:.2e} kBT")
print("2D FFT Cahn-Hilliard:", llps_rep["cahn_hilliard_2d_fft"]["snapshots"])
print("Cellular switches verdict:", sw_rep["verdict"])
"""
    ),
    code_cell(
        """
# 1. Visualize real 2D FFT Cahn-Hilliard Ostwald coarsening snapshots & Lyapunov free energy decay
fig, axes = plt.subplots(1, 3, figsize=(11.5, 3.6))
steps_list = (20, 80, 200)
radii = []
energies = []
for ax, n_steps in zip(axes, steps_list):
    run = cahn_hilliard_2d_fft(nx=64, ny=64, length=20.0, chi=1.25, n_p=20.0, kappa=0.45, phi_bar=0.28, dt=0.04, n_steps=n_steps, seed=42)
    radii.append(run["domain_radius_history"][-1][1])
    energies.append(run["free_energy_final"])
    im = ax.imshow(run["phi_final"], cmap="viridis", origin="lower", vmin=0.0, vmax=0.85, interpolation="bicubic")
    ax.set_title(f"CH FFT t*={n_steps*0.04:.1f} (R={radii[-1]:.2f})")
    ax.set_xlabel("x (grid)")
axes[0].set_ylabel("y (grid)")
fig.colorbar(im, ax=axes.ravel().tolist(), shrink=0.82, label="Dense polymer fraction phi")
plt.show()
print(f"Coarsening R(t): {radii} | Free energy F[phi]: {[round(e, 2) for e in energies]}")
"""
    ),
    code_cell(
        """
# 2. Reproduce Kityk (2018, 5NRO) Hsp70-DnaJ ATPase stimulation & Leon-Ortiz (2018) Fig 1/2/5 genetics
p = llps_rep["proteostasis_and_papers"]
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.0, 4.2))

muts = ["DnaK wt", "DnaK Q378A", "DnaK D477A"]
both_vals = [p["kityk_5nro_atpase"]["DnaK_wt"]["both_x"], p["kityk_5nro_atpase"]["DnaK_Q378A"]["both_x"], p["kityk_5nro_atpase"]["DnaK_D477A"]["both_x"]]
single_vals = [p["kityk_5nro_atpase"]["DnaK_wt"]["dnaJ_50nM_x"], p["kityk_5nro_atpase"]["DnaK_Q378A"]["dnaJ_50nM_x"], p["kityk_5nro_atpase"]["DnaK_D477A"]["dnaJ_or_sigma32_x"]]
x = np.arange(len(muts))
ax1.bar(x - 0.18, single_vals, 0.34, label="+DnaJ (50 nM)", color="#0f766e")
ax1.bar(x + 0.18, both_vals, 0.34, label="+DnaJ + sigma32 (Synergy)", color="#d97706")
ax1.set_xticks(x, muts)
ax1.set_ylabel("ATPase stimulation (fold over 0.0007 s^-1)")
ax1.set_title("Kityk et al. (2018, PDB: 5NRO) Synergistic Switch")
ax1.legend(frameon=False)

ht = p["leon_ortiz_fig125"]["fig2a_pct_htrec"]
gnames = list(ht.keys())
ax2.bar(gnames, list(ht.values()), color="#1e3a8a")
ax2.set_ylabel("% Heterologous Recombinants (mIn1)")
ax2.set_title("Leon-Ortiz et al. (2018) Fig 2A Helicase Suppression")
ax2.tick_params(axis="x", rotation=25)
plt.tight_layout()
plt.show()
print("Kityk WT synergy =", both_vals[0], "x | Leon him-6/BLM Ht-REC =", ht["him6_BLM"], "%")
"""
    ),
    code_cell(
        """
# 3. Verify Reichmann (2018) ROS/polyP shift & exported benchmark metrics
ox = p["reichmann_2018_oxstress"]
for row in ox:
    print(f"{row['regime']}: ATP={row['atp_pct']}% | polyP={row['polyp_atp_pct']}% | 20S+i20S={row['proteasome_20s_i20s_pct']}% | SG={row['sg_fraction_pct']}%")
exported_metrics = {
    "llps_construct_count": llps_rep["construct_count"],
    "ch_r_final": llps_rep["cahn_hilliard_2d_fft"]["snapshots"][-1]["r_dom_final"],
    "kityk_wt_synergy_x": p["kityk_5nro_atpase"]["DnaK_wt"]["both_x"],
    "reichmann_hocl_polyp_pct": ox[-1]["polyp_atp_pct"],
    "leon_him6_htrec_pct": p["leon_ortiz_fig125"]["fig2a_pct_htrec"]["him6_BLM"],
}
print(json.dumps(exported_metrics, indent=2))
"""
    ),
]


def main() -> None:
    nb_path = ROOT / "ml" / "Cellular_Switches_UPR_HtREC_Suite.ipynb"
    res = execute_notebook_spec(NB_TITLE, CELLS, nb_path)
    nb_path.write_text(nb_path.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
    print(f"Built & executed Cellular_Switches_UPR_HtREC_Suite.ipynb: {res['code_cells']} cells, {res['figures']} figs, {res['bytes']//1024} KB")


if __name__ == "__main__":
    main()
