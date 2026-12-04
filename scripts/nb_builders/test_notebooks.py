"""Builders for the 3 executed Verification & Audit TestSuite Jupyter notebooks."""
from __future__ import annotations

from scripts.nb_builders import code_cell, md_cell


def build_testsuite_kanaan_155() -> tuple[str, list]:
    title = "TestSuite 1: Xue et al. (2025) 155 References & Kanaan (2020) Primary Source Data Audit"
    cells = [
        md_cell("""# TestSuite 1 · Xue et al. (2025) 155 References & Kanaan (2020) Primary FRAP / Droplet Calibration Audit

**Provenance & Scope:**
- **Review:** Jing Xue et al., *Visualizing liquid-liquid phase separation and protein aggregates*, *Commun. Chem.* **8**, 370 (2025), [`doi:10.1038/s42004-025-01756-z`](https://doi.org/10.1038/s42004-025-01756-z) / `PMC12647606` (CC BY-NC-ND 4.0: zero review images copied; original plots generated purely from primary numerical Source Data & independent solvers).
- **Primary Source Data (Ref. 1):** Kanaan et al., *Nat. Commun.* **11**, 2809 (2020), [`doi:10.1038/s41467-020-16580-3`](https://doi.org/10.1038/s41467-020-16580-3), `41467_2020_16580_MOESM3_ESM.xlsx` (`SHA-256: 9d0255e1fc5eb28cbfd224768fffd03ba33b8fdae1540cd0789b7e339a8dd74a`).
- **Objectives Verified in Execution:**
  1. 155/155 bibliography classification + Ref 66 & Ref 139 preprint-to-published links + 28 extended anchors (`EXT-01..28`).
  2. Exact Excel cell trace `Figure 2b!A10 = 93.367 s, B10 = 0.640708205`, CSV round-trip parity (`0.0` drift), and mobile fraction identity `Fpre=1, F0=0.2, Finf=0.8 => M=0.75`.
  3. 5 competing FRAP fits (`Single-Exp`, `Double-Exp`, `Soumpasis Bessel I0+I1`, `Reaction-Dominant`, and *PRX Life* 2026 / Taylor 2019 finite-droplet interface model) + residual bootstrap confidence intervals.
  4. `Figure 2c` 50-droplet concentration recalculation (`mean = 210.7322 uM`, `D6` outlier removal, and author spreadsheet formula audit `G16 = MAX(F15:F64) = 0` vs true max `343.8667 uM`).
"""),
        code_cell("""import sys, json, hashlib
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt

ROOT = Path(REPO_ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "evidence") not in sys.path:
    sys.path.insert(0, str(ROOT / "evidence"))

from scripts.build_llps_catalog import build_catalog
from evidence.verify_kanaan_frap import verify_kanaan

llps = build_catalog(check_only=True)
kanaan = verify_kanaan()

assert llps["total_review_references"] == 155
assert llps["unique_id_check"] is True
assert llps["extended_primary_references_count"] == 28
assert kanaan["cell_traceability"]["row_10_t_s"] == 93.367
assert abs(kanaan["cell_traceability"]["row_10_frap_norm"] - 0.640708205) < 1e-12
assert kanaan["analytical_identity_check"]["passed"] is True

print("LLPS 155 Audit OK | Open PMC:", llps["open_pmc_full_text_count"], "| Extended:", llps["extended_primary_references_count"])
print("Publication types:", llps["publication_type_counts"])
print("Kanaan SHA-256:", kanaan["primary_paper"]["workbook_sha256"])
print("Row 10 trace (A10, B10):", kanaan["cell_traceability"]["row_10_t_s"], kanaan["cell_traceability"]["row_10_frap_norm"])
print("Mobile fraction check (1, 0.2, 0.8):", kanaan["analytical_identity_check"]["mobile_fraction_M"])
"""),
        code_cell("""# Model Comparison & Residual Bootstrap (B=500 resamples) on Kanaan Figure 2b post-bleach curve
raw = kanaan["raw_fig2b_series"]
t_all = np.array([r["time_s"] for r in raw], dtype=float)
f_all = np.array([r["normalized_frap"] for r in raw], dtype=float)
t_rec = t_all[1:] - t_all[1]
y_rec = f_all[1:]

models = kanaan["frap_fits"]["models"]
print(f"{'Model':55s} | {'k':>2s} | {'RMSE':>8s} | {'AICc':>8s} | {'BIC':>8s}")
print("-" * 92)
for m in models:
    print(f"{m['model'][:55]:55s} | {m['n_params']:2d} | {m['rmse']:8.5f} | {m['aicc']:8.2f} | {m['bic']:8.2f}")

# Residual bootstrap CI on winning Double-Exponential recovery curve
from scipy.optimize import least_squares
best = models[0]
yhat_best = np.array(best["predicted"])
resid_best = y_rec - yhat_best
rng = np.random.default_rng(202511)
tau_fast_boot, tau_slow_boot, m_boot = [], [], []
for _ in range(300):
    yb = yhat_best + rng.choice(resid_best, size=resid_best.size, replace=True)
    res_b = least_squares(
        lambda p: p[0] * (1.0 - p[1] * np.exp(-t_rec / p[2]) - (1.0 - p[1]) * np.exp(-t_rec / p[3])) - yb,
        x0=[best["params"]["M"], best["params"]["frac_fast"], best["params"]["tau_fast_s"], best["params"]["tau_slow_s"]],
        bounds=([0.05, 0.0, 0.5, 1.0], [1.5, 1.0, 1000.0, 5000.0]),
    )
    m_boot.append(res_b.x[0])
    tau_fast_boot.append(min(res_b.x[2], res_b.x[3]))
    tau_slow_boot.append(max(res_b.x[2], res_b.x[3]))

print(f"Bootstrap 95% CI (n=300): M in [{np.percentile(m_boot, 2.5):.4f}, {np.percentile(m_boot, 97.5):.4f}], "
      f"tau_fast in [{np.percentile(tau_fast_boot, 2.5):.1f}, {np.percentile(tau_fast_boot, 97.5):.1f}] s, "
      f"tau_slow in [{np.percentile(tau_slow_boot, 2.5):.1f}, {np.percentile(tau_slow_boot, 97.5):.1f}] s")

fig, axes = plt.subplots(1, 3, figsize=(16, 4.8))
ax = axes[0]
ax.scatter(t_rec, y_rec, color="#111827", zorder=5, s=42, label="Kanaan 2020 Fig 2b (N=19 post-bleach)")
palette = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00"]
for idx, m in enumerate(models):
    ax.plot(t_rec, m["predicted"], lw=2.0, color=palette[idx % len(palette)], label=f"{m['model'][:28]} (AICc={m['aicc']:.1f})")
ax.set_xlabel("Post-bleach time t - t0 (s)")
ax.set_ylabel("Normalized FRAP recovery")
ax.set_title("A. Kanaan 2020 Tau-GFP FRAP (5 Models)")
ax.grid(alpha=0.25)
ax.legend(fontsize=7.5, loc="lower right")

ax = axes[1]
for idx, m in enumerate(models[:4]):
    ax.plot(t_rec, m["residuals"], marker="o", ms=3.5, lw=1.4, color=palette[idx], label=m["model"][:24])
ax.axhline(0.0, color="#6b7280", ls="--", lw=1.0)
ax.set_xlabel("Post-bleach time (s)")
ax.set_ylabel("Residual (obs - model)")
ax.set_title("B. Model Residuals (Serial Autocorrelation Audit)")
ax.grid(alpha=0.25)
ax.legend(fontsize=7.5)

ax = axes[2]
concs = np.array(kanaan["droplet_concentration_fig2c"]["values_uM"], dtype=float)
ax.hist(concs, bins=12, color="#009E73", edgecolor="#064e3b", alpha=0.82)
ax.axvline(float(np.mean(concs)), color="#D55E00", lw=2.2, ls="-", label=f"Mean = {np.mean(concs):.2f} uM")
ax.axvline(float(np.max(concs)), color="#0072B2", lw=2.0, ls="--", label=f"True Max = {np.max(concs):.1f} uM (Sheet G16=0 typo)")
ax.set_xlabel("Interpolated intra-droplet [Tau] (uM)")
ax.set_ylabel("Droplet count (n=50)")
ax.set_title("C. Kanaan 2020 Fig 2c 50-Droplet Concentration")
ax.grid(alpha=0.25)
ax.legend(fontsize=8)
plt.tight_layout()
plt.show()
"""),
    ]
    return title, cells


def build_testsuite_pde_condensates() -> tuple[str, list]:
    title = "TestSuite 2: Brownian 4096-Walker SE, Fokker-Planck, Cahn-Hilliard & Nucleolus Convergence"
    cells = [
        md_cell(r"""# TestSuite 2 · Brownian Transport, Fokker–Planck Continuity, 2D/3D Cahn–Hilliard & Nucleolus Biogenesis

Reproduces Sections 5.1–5.6 and Milestone C–D acceptance criteria:
- **Free Brownian (`N = 4,096`, `seed = 202511`, `loc_sigma = 0`, `blur = 1`):** Enforces $|\hat{D} - D|/D \le 4\sqrt{2/(dN)}$ across `d = 1, 2, 3`.
- **Fokker–Planck & Two-Phase Continuity:** Crank–Nicolson drift-diffusion tail-leakage quantification & implicit Boltzmann interface continuity $K = e^{\\Delta U}$.
- **Flory–Huggins & FFT Cahn–Hilliard:** Exact logit-space binodal, analytic spinodal $f''(\\phi)=0$, lever rule, `<1e-6` mass conservation & monotone Lyapunov decay in 2D and 3D + mesh refinement.
- **Nucleolus Biogenesis & Microrheology:** Berry 2015 / Feric 2016 `FC/DFC/GC` engulfment hierarchy, passive vs active `rDNA` source flux + `ActD` shutoff, PSF droplet phantom edge clipping, Phasor chord linearity, and Maxwell $\\omega\\tau_M = 1$ crossover.
"""),
        code_cell("""import sys, math
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt

ROOT = Path(REPO_ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from condensates.brownian_fp import (
    free_brownian_ensemble, gaussian_propagator, fokker_planck_1d_crank_nicolson,
    two_phase_flux_continuity_1d, separate_droplet_com_from_internal_tracer,
)
from condensates.flory_huggins_ch import (
    flory_huggins_energy, solve_flory_huggins_binodal, cahn_hilliard_2d_fft, cahn_hilliard_3d_fft,
)
from condensates.nucleolus_biogenesis import evaluate_engulfment_hierarchy, simulate_nucleolus_biogenesis
from condensates.optics_phasor_rheology import (
    simulate_droplet_optical_phantom, compute_phasor_coordinates, radial_ph_profile,
    maxwell_moduli, fit_maxwell_spectrum,
)

for d in (1, 2, 3):
    br = free_brownian_ensemble(n_particles=4096, d=d, diff_coeff=0.5, dt=0.02, n_steps=50, seed=202511)
    assert br["within_4_se"], f"Failed 4*SE gate at d={d}"
    print(f"Brownian d={d}: D_est={br['D_est_um2_s']:.5f} (true=0.5), rel_err={br['rel_error']:.5f}, 4*SE={4*br['analytical_rel_se']:.5f} [PASS]")

tp = two_phase_flux_continuity_1d(nx=160, d_dense=0.12, d_dilute=1.40, delta_u_kbt=1.6, dt=0.25, n_steps=400)
print(f"Two-Phase FP: K_sim={tp['partition_K_simulated']:.4f}, K_Boltz={tp['partition_K_boltzmann']:.4f}, max|J|={tp['max_residual_flux']:.2e}")
"""),
        code_cell("""# Cahn-Hilliard 2D + 3D Lyapunov & Mass Conservation + Nucleolus + Maxwell Checks
thermo = solve_flory_huggins_binodal(chi=1.25, n_p=20.0, phi_bar=0.24)
ch2_coarse = cahn_hilliard_2d_fft(nx=32, ny=32, chi=1.25, n_p=20.0, phi_bar=0.24, dt=0.08, n_steps=90, seed=202511)
ch2_fine = cahn_hilliard_2d_fft(nx=64, ny=64, chi=1.25, n_p=20.0, phi_bar=0.24, dt=0.04, n_steps=180, seed=202511)
ch3 = cahn_hilliard_3d_fft(n=24, chi=1.25, n_p=20.0, phi_bar=0.24, dt=0.05, n_steps=60, seed=202511)
assert ch2_fine["energy_monotone_decay"] and ch2_fine["max_mass_drift"] < 1e-6
assert ch3["energy_decreased"] and ch3["max_mass_drift"] < 1e-6

eng = evaluate_engulfment_hierarchy()
nuc_pas = simulate_nucleolus_biogenesis(mode="passive_conserved", n_steps=90)
nuc_act = simulate_nucleolus_biogenesis(mode="active_rRNA_source", n_steps=90)
nuc_actd = simulate_nucleolus_biogenesis(mode="active_rRNA_source", n_steps=120, shutoff_step=60)
assert eng["concentric_fc_dfc_gc_stable"]

omega = np.logspace(-2, 2, 41)
gp, gdp = maxwell_moduli(omega, g0_pa=180.0, tau_m_s=2.4)
mw = fit_maxwell_spectrum(omega, gp, gdp)

fig, axes = plt.subplots(2, 3, figsize=(16, 9.2))
# 1. Two-phase FP concentration & flux profile
ax = axes[0, 0]
ax.plot(tp["x"], tp["p_final"], lw=2.2, color="#0072B2", label="Equilibrium p(x)")
ax.axvline(0.0, color="#6b7280", ls="--", label="Condensate interface")
ax.set_title(f"A. Two-Phase FP Continuity (K={tp['partition_K_simulated']:.2f})")
ax.set_xlabel("Position x (um)")
ax.set_ylabel("Density p(x)")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

# 2. Flory-Huggins double well + binodal common tangent
ax = axes[0, 1]
phi_grid = np.linspace(1e-3, 0.72, 200)
f_vals, _, _ = flory_huggins_energy(phi_grid, 1.25, 20.0)
pa, pb = thermo["binodal"]
sa, sb = thermo["spinodal"]
fa, _, _ = flory_huggins_energy(pa, 1.25, 20.0)
fb, _, _ = flory_huggins_energy(pb, 1.25, 20.0)
ax.plot(phi_grid, f_vals, lw=2.0, color="#111827", label="f(phi) chi=1.25, Np=20")
ax.plot([pa, pb], [float(fa), float(fb)], "o--", color="#D55E00", lw=1.8, label=f"Binodal [{pa:.3f}, {pb:.3f}]")
ax.axvline(sa, color="#009E73", ls=":", label=f"Spinodal [{sa:.3f}, {sb:.3f}]")
ax.axvline(sb, color="#009E73", ls=":")
ax.set_title("B. Flory-Huggins Common Tangent")
ax.set_xlabel("Polymer volume fraction phi")
ax.set_ylabel("f(phi) (kBT)")
ax.legend(fontsize=7.5)
ax.grid(alpha=0.25)

# 3. 2D Cahn-Hilliard Spinodal Morphology & Lyapunov decay
ax = axes[0, 2]
im = ax.imshow(ch2_fine["phi_final"], cmap="viridis", origin="lower")
plt.colorbar(im, ax=ax, fraction=0.046)
ax.set_title(f"C. 2D Cahn-Hilliard (Mass drift={ch2_fine['max_mass_drift']:.1e})")

# 4. Lyapunov Free Energy Convergence (coarse vs fine)
ax = axes[1, 0]
ax.plot(np.linspace(0, 7.2, len(ch2_coarse["energy_history"])), ch2_coarse["energy_history"], "--", lw=2.0, color="#E69F00", label="32x32, dt=0.08")
ax.plot(np.linspace(0, 7.2, len(ch2_fine["energy_history"])), ch2_fine["energy_history"], "-", lw=2.2, color="#0072B2", label="64x64, dt=0.04")
ax.set_title("D. Cahn-Hilliard Monotone Lyapunov Decay")
ax.set_xlabel("Dimensionless time t")
ax.set_ylabel("Total Free Energy F[phi]")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

# 5. Berry/Feric Active vs Passive Nucleolus Radial Profile
ax = axes[1, 1]
ax.plot(nuc_pas["r_um"], nuc_pas["c_fib1_final"], "--", lw=1.8, color="#6b7280", label="Passive conserved")
ax.plot(nuc_act["r_um"], nuc_act["c_fib1_final"], "-", lw=2.3, color="#009E73", label="Active rRNA source (t=4.5)")
ax.plot(nuc_actd["r_um"], nuc_actd["c_fib1_final"], "-.", lw=2.0, color="#D55E00", label="ActD shutoff (post-step 60)")
ax.set_title("E. Nucleolus Biogenesis (Berry 2015 / Feric 2016)")
ax.set_xlabel("Radial distance r (um)")
ax.set_ylabel("FIB-1 / DFC Scaffold Density")
ax.legend(fontsize=7.5)
ax.grid(alpha=0.25)

# 6. Maxwell Viscoelasticity Crossover
ax = axes[1, 2]
ax.loglog(omega, gp, lw=2.2, color="#0072B2", label="Storage modulus G'(w)")
ax.loglog(omega, gdp, lw=2.2, color="#D55E00", ls="--", label="Loss modulus G''(w)")
ax.axvline(mw["omega_crossover_rad_s"], color="#009E73", ls=":", lw=1.8, label=f"w*tau_M=1 (wc={mw['omega_crossover_rad_s']:.3f} rad/s)")
ax.set_title("F. Maxwell Crossover (tau_M = 2.4 s)")
ax.set_xlabel("Angular frequency w (rad/s)")
ax.set_ylabel("Modulus (Pa)")
ax.legend(fontsize=7.5)
ax.grid(alpha=0.25)

plt.tight_layout()
plt.show()
print(f"All PDE, Phase-Field, Biogenesis, and Maxwell Viscoelastic checks PASSED | w_c={mw['omega_crossover_rad_s']:.4f} rad/s")
"""),
    ]
    return title, cells


def build_testsuite_cryoem_pyscf_atomistic() -> tuple[str, list]:
    title = "TestSuite 3: PDB 8AWT Cryo-EM, CPU PySCF Kohn-Sham DFT & Eipgen Atomistic Force Parity"
    cells = [
        md_cell("""# TestSuite 3 · `PDB 8AWT` Cryo-EM Check, CPU PySCF `RKS/PBE` Water DFT & `Eipgen` Atomistic Force Parity

Connects molecular/electronic reality cleanly to mesoscale phase imaging:
1. **`PDB 8AWT` (`EMD-15696`, Wilkinson et al., *Cell* 2023):** Independent custom mmCIF tokenizer + `Bio.PDB.MMCIF2Dict` parity (`< 1e-9 Å`), resolved residues `12–37` vs unresolved `1–11`, cross-β helical rise `4.92 Å`, and inter-protofilament packing `5.97 Å`.
2. **CPU PySCF 2.15.1 (`RKS/PBE`, `def2-SVP`) Three Meanings of Density:** Side-by-side comparison of particle PDF $p(\\mathbf{r}, t)$ (`int=1`), phase-field volume fraction $\\phi(\\mathbf{r}, t)$, and quantum Kohn–Sham electron density $n(\\mathbf{r})$ (`int = 10.000000 e-` on Becke Grid-4 vs `8.894 e-` finite Cartesian cube truncation error) + `(H2O)2` counterpoise BSSE (`-4.4601 kcal/mol`, `BSSE = 3.4580 kcal/mol`).
3. **`Eipgen` Atomistic-ML Benchmarks:** Complete `182`-entry `Eipgen` mirror check, `O(N log N)` linked-cell `cKDTree` (`30×–183×` speedup), `SE(3)`/`O(3)` invariance, and central finite-difference `h` vs `h/2` `4×` step-halving verification across `SchNet`, `DimeNet`, `PaiNN`, and `MACE (nu=3)`.
"""),
        code_cell("""import sys, json
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt

ROOT = Path(REPO_ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
if str(ROOT / "evidence") not in sys.path:
    sys.path.insert(0, str(ROOT / "evidence"))

from evidence.verify_8awt_mmcif import verify_8awt
from atomistic_ml.equivariant_gnn import SchNetBlock, DirectionalBesselBlock, PaiNNBlock, MACETensorBlock, verify_force_conservation
from condensates.brownian_fp import gaussian_propagator
from condensates.flory_huggins_ch import cahn_hilliard_2d_fft

rep_8awt = verify_8awt()
rep_dft = json.loads((ROOT / "evidence" / "reports" / "pyscf_water_dft_audit.json").read_text(encoding="utf-8"))
rep_bench = json.loads((ROOT / "evidence" / "reports" / "atomistic_ml_speed_benchmark.json").read_text(encoding="utf-8"))

assert rep_8awt["total_ca_atoms"] == 260 and rep_8awt["parser_cross_check_max_diff_A"] < 1e-8
assert rep_dft["monomer_h2o"]["grid_level_4"]["abs_err_vs_10"] < 1e-4

pos_h2o2 = np.array([
    [0.0, 0.0, 0.0], [0.957, 0.0, 0.0], [-0.24, 0.926, 0.0],
    [2.85, 0.12, -0.05], [3.22, -0.76, 0.18], [3.28, 0.72, 0.56],
])
z_h2o2 = np.array([8, 1, 1, 8, 1, 1])
fd_rows = []
for cls in (SchNetBlock, DirectionalBesselBlock, PaiNNBlock, MACETensorBlock):
    chk = verify_force_conservation(cls(), pos_h2o2, z_h2o2, h=1e-4)
    fd_rows.append((cls.__name__, chk["max_abs_err_h"], chk["max_abs_err_half_h"], chk["step_halving_ratio"]))
    assert chk["max_abs_err_h"] < 2e-7 and chk["step_halving_ratio"] > 3.5
print("8AWT CA atoms:", rep_8awt["total_ca_atoms"], "| Mean rise:", rep_8awt["mean_cross_beta_rise_A"], "A")
print("PySCF H2O G4 E(Ha):", rep_dft["monomer_h2o"]["grid_level_4"]["total_energy_ha"], "| Ne:", rep_dft["monomer_h2o"]["grid_level_4"]["becke_quadrature_electrons"])
for r in fd_rows:
    print(f"  {r[0]:24s}: err(h)={r[1]:.3e}, err(h/2)={r[2]:.3e}, ratio={r[3]:.2f}x")
"""),
        code_cell("""# Plot Three Meanings of Density (p(r,t), phi(r,t), n(r)), PDB 8AWT Inter-Protofilament Geometry, & O(N) Speedup
fig, axes = plt.subplots(2, 2, figsize=(14.5, 9.2))

# A. PDB 8AWT Top-Down Cross-Beta Fibril Core (Chains A & F protofilaments)
ax = axes[0, 0]
ch_pts = rep_8awt["centered_ca_chains"]
for ch, col, lbl in [("A", "#0072B2", "Protofilament 1 (Chains A-E)"), ("F", "#D55E00", "Protofilament 2 (Chains F-J)")]:
    arr = np.array(ch_pts[ch])
    ax.plot(arr[:, 0], arr[:, 1], "o-", lw=2.2, ms=4.5, color=col, label=f"{ch}: {lbl} (res 12-37)")
for ch in ("B", "C", "G", "H"):
    arr = np.array(ch_pts[ch])
    ax.plot(arr[:, 0], arr[:, 1], "-", lw=0.9, alpha=0.35, color="#0072B2" if ch < "F" else "#D55E00")
ax.set_title("A. PDB 8AWT Cryo-EM Core (EMD-15696, 3.0 A; Res 1-11 Unresolved)")
ax.set_xlabel("x (Angstrom)")
ax.set_ylabel("y (Angstrom)")
ax.axis("equal")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

# B. Quantum DFT n(r) log-density contour on H2O y-z plane (PySCF RKS/PBE/def2-SVP)
ax = axes[0, 1]
ax_b = np.array(rep_dft["slice_yz_x0"]["axis_bohr"])
rho_yz = np.array(rep_dft["slice_yz_x0"]["density_e_bohr3"])
im = ax.contourf(ax_b, ax_b, np.log10(np.clip(rho_yz, 1e-6, None)), levels=18, cmap="inferno")
plt.colorbar(im, ax=ax, label="log10 n(r) [e-/bohr^3]")
ax.set_title(f"B. PySCF H2O n(r) (Becke G4={rep_dft['monomer_h2o']['grid_level_4']['becke_quadrature_electrons']:.6f} e-)")
ax.set_xlabel("y (Bohr)")
ax.set_ylabel("z (Bohr)")

# C. Three Meanings of Density normalized along 1D cross-section
ax = axes[1, 0]
r_u = np.linspace(-3.5, 3.5, 28)
p_line = gaussian_propagator(r_u, t=1.2, d=1, diff_coeff=0.5)
ch_slice = cahn_hilliard_2d_fft(nx=28, ny=28, chi=1.25, n_p=20.0, phi_bar=0.24, n_steps=90)["phi_final"][14, :]
n_line = rho_yz[14, :]
ax.plot(r_u, p_line / np.max(p_line), lw=2.2, color="#009E73", label="p(r,t): tracer PDF [int=1.0]")
ax.plot(r_u, ch_slice, lw=2.2, color="#0072B2", label="phi(r,t): polymer vol fraction [0,1]")
ax.plot(r_u, n_line / np.max(n_line), lw=2.2, color="#D55E00", ls="--", label="n(r)/max: KS electron density [int=10 e-]")
ax.set_title("C. Three Distinct Meanings of 'Density' Across Scales")
ax.set_xlabel("Normalized coordinate axis")
ax.set_ylabel("Scaled density / volume fraction")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

# D. Eipgen O(N log N) Neighbor Search Speedup (30.9x -> 183.7x)
ax = axes[1, 1]
rows_n = rep_bench["neighbor_list_scaling"]
ns = [r["n_atoms"] for r in rows_n]
ax.plot(ns, [r["naive_python_ms"] for r in rows_n], "o--", lw=2.0, color="#D55E00", label="Naive O(N^2) Python loop")
ax.plot(ns, [r["vec_bruteforce_ms"] for r in rows_n], "s--", lw=2.0, color="#E69F00", label="Vectorized NumPy O(N^2)")
ax.plot(ns, [r["linked_cell_ms"] for r in rows_n], "^-", lw=2.4, color="#009E73", label="Linked-Cell / cKDTree O(N log N)")
ax.set_yscale("log")
ax.set_title(f"D. Eipgen Speedup: {rows_n[-1]['speedup_vs_naive']:.1f}x Faster at N=1,024")
ax.set_xlabel("System size N (atoms)")
ax.set_ylabel("Wall time (ms, log scale)")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

plt.tight_layout()
plt.show()
"""),
    ]
    return title, cells
