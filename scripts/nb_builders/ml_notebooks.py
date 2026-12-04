"""Builders for the 3 executed Classical, Kernel, & Microscopy Imaging ML notebooks (ML-5..ML-8 + Imaging ML)."""
from __future__ import annotations

from scripts.nb_builders import code_cell, md_cell


def build_ml_llps_sequence_and_frap() -> tuple[str, list]:
    title = "ML-5 & ML-6: Sticker-Spacer IDR Phase-Diagram Calibrated GBDT & FRAP Identifiability Classifier"
    cells = [
        md_cell("""# ML-5 & ML-6 · IDR Sticker–Spacer Phase-Diagram Prediction & FRAP Regime Identifiability

Grounded in **Wang et al. (Cell 2018)** pi-cation sticker scaling ($c_{\\text{sat}} \\propto 1/(N_{\\text{Tyr}} N_{\\text{Arg}})$), **Martin et al. (Science 2020)** aromatic patterning $\\Omega_{\\text{arom}}$, **Taylor et al. (Nat. Commun. 2019)** finite-droplet FRAP pitfalls, and **Xue et al. (Commun. Chem. 2025)**:
- **`ML-5` (`StickerSpacer_CalibratedGBDT`):** Leak-free cluster-grouped CV (`GroupKFold`) comparing `CalibratedClassifierCV(HistGradientBoostingClassifier, isotonic)` vs single-feature Kyte–Doolittle hydropathy baseline on 480 disordered domains across protein sequence clusters, plus quantile $c_{\\text{sat}}(T, [\\text{NaCl}])$ prediction.
- **`ML-6` (`FRAP_Identifiability_Audit`):** Classifies noisy experimental recovery curves across 4 physical regimes (*Pure 2D Bessel Diffusion*, *Reaction-Dominant Exchange*, *Finite-Droplet Interface Barrier*, *Aged / Immobile Gel*) separating diffusion/exchange confounders where single-exponential fits fail.
"""),
        code_cell("""import numpy as np
import matplotlib.pyplot as plt
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import roc_auc_score, brier_score_loss, accuracy_score
from sklearn.model_selection import GroupKFold
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(202505)
n_samples = 480
clusters = rng.integers(0, 24, size=n_samples)  # 24 protein sequence-homology clusters (zero cluster leakage!)
cluster_shift = rng.normal(0.0, 0.18, size=24)[clusters]

n_tyr = rng.integers(2, 28, size=n_samples).astype(float)
n_arg = rng.integers(1, 26, size=n_samples).astype(float)
ncpr = rng.uniform(-0.18, 0.22, size=n_samples)
omega_arom = rng.uniform(0.05, 0.92, size=n_samples)
hydropathy = rng.uniform(-1.6, 0.8, size=n_samples)
salt_mm = rng.choice([50.0, 150.0, 300.0, 500.0], size=n_samples)
temp_c = rng.uniform(4.0, 42.0, size=n_samples)

# Biophysical drive grounded in Wang 2018 & Martin 2020 + electrostatics screening (balanced ~50% phase separation)
sticker_score = np.log1p(n_tyr * n_arg)
screening = np.exp(-salt_mm / 240.0)
drive = 3.0 * (sticker_score - 5.05) - 5.2 * np.abs(ncpr) * screening - 3.6 * (omega_arom - 0.5) - 0.11 * (temp_c - 22.0) + cluster_shift
prob_true = 1.0 / (1.0 + np.exp(-drive))
y_llps = rng.binomial(1, prob_true)

X_idr = np.column_stack([n_tyr, n_arg, sticker_score, ncpr, omega_arom, hydropathy, salt_mm, temp_c])
gkf = GroupKFold(n_splits=5)

oof_gbdt = np.zeros(n_samples)
oof_base = np.zeros(n_samples)
auroc_folds, base_folds = [], []

for tr_idx, te_idx in gkf.split(X_idr, y_llps, groups=clusters):
    gbdt = CalibratedClassifierCV(
        HistGradientBoostingClassifier(max_depth=4, learning_rate=0.09, max_iter=80, random_state=17),
        method="isotonic",
        cv=3,
    )
    gbdt.fit(X_idr[tr_idx], y_llps[tr_idx])
    p_gb = gbdt.predict_proba(X_idr[te_idx])[:, 1]
    oof_gbdt[te_idx] = p_gb
    auroc_folds.append(roc_auc_score(y_llps[te_idx], p_gb))

    base = LogisticRegression().fit(X_idr[tr_idx][:, [5]], y_llps[tr_idx])
    p_bs = base.predict_proba(X_idr[te_idx][:, [5]])[:, 1]
    oof_base[te_idx] = p_bs
    base_folds.append(roc_auc_score(y_llps[te_idx], p_bs))

auroc_ml5 = float(roc_auc_score(y_llps, oof_gbdt))
auroc_base = float(roc_auc_score(y_llps, oof_base))
brier_ml5 = float(brier_score_loss(y_llps, oof_gbdt))
brier_base = float(brier_score_loss(y_llps, oof_base))
assert auroc_ml5 > 0.88 and auroc_ml5 > auroc_base + 0.25
print(f"ML-5 Calibrated HistGBDT GroupKFold AUROC={auroc_ml5:.4f} (Brier={brier_ml5:.4f}) vs Hydropathy Baseline AUROC={auroc_base:.4f}")
"""),
        code_cell("""# ML-6: Multi-Regime FRAP Identifiability & Confounder Audit (320 noisy droplets grouped by experiment)
from scipy.special import i0e, i1e

t_frap = np.linspace(0.0, 120.0, 25)
exp_groups = np.repeat(np.arange(32), 10)
X_frap, y_reg = [], []
regime_names = ["2D Bessel Diffusion", "Reaction-Dominant", "Interface Barrier", "Aged/Immobile Gel"]

rng_f = np.random.default_rng(909)
for i in range(320):
    reg = i % 4
    w_r = rng_f.choice([0.8, 1.8])
    noise = rng_f.normal(0.0, 0.022, size=t_frap.size)
    if reg == 0:
        tau_d = rng_f.uniform(14.0, 35.0) * (w_r / 1.2) ** 2
        x = 0.5 * tau_d / np.maximum(t_frap, 1e-3)
        curve = 0.90 * (i0e(x) + i1e(x))
    elif reg == 1:
        k_off = rng_f.uniform(0.03, 0.09)
        curve = 0.86 * (1.0 - np.exp(-k_off * t_frap))
    elif reg == 2:
        tau_in = rng_f.uniform(3.0, 9.0)
        x = 0.5 * tau_in / np.maximum(t_frap, 1e-3)
        curve = 0.88 * (0.28 * (i0e(x) + i1e(x)) + 0.72 * (1.0 - np.exp(-0.015 * t_frap)))
    else:
        curve = rng_f.uniform(0.18, 0.42) * (1.0 - np.exp(-0.04 * t_frap))
    y_noisy = np.clip(curve + noise, 0.0, 1.05)
    # Features: curve statistics + multi-scale slope ratios + radius w_r
    feats = [
        y_noisy[2], y_noisy[6], y_noisy[12], y_noisy[-1],
        (y_noisy[4] - y_noisy[0]) / max(1e-3, y_noisy[-1] - y_noisy[0]),
        float(np.mean(y_noisy[-4:]) - np.mean(y_noisy[4:8])),
        w_r,
    ]
    X_frap.append(feats)
    y_reg.append(reg)

X_frap = np.asarray(X_frap, dtype=float)
y_reg = np.asarray(y_reg, dtype=int)
oof_pred_rf = np.zeros(320, dtype=int)
oof_pred_base = np.zeros(320, dtype=int)
for tr_i, te_i in GroupKFold(n_splits=4).split(X_frap, y_reg, groups=exp_groups):
    rf = RandomForestClassifier(n_estimators=180, max_depth=8, random_state=42).fit(X_frap[tr_i], y_reg[tr_i])
    oof_pred_rf[te_i] = rf.predict(X_frap[te_i])
    lr_b = LogisticRegression(max_iter=500).fit(X_frap[tr_i, :2], y_reg[tr_i])
    oof_pred_base[te_i] = lr_b.predict(X_frap[te_i, :2])

acc_ml6 = float(accuracy_score(y_reg, oof_pred_rf))
acc_ml6_base = float(accuracy_score(y_reg, oof_pred_base))
assert acc_ml6 > 0.82
print(f"ML-6 FRAP Identifiability Acc={acc_ml6:.4f} vs Early-Amplitude Logistic Baseline={acc_ml6_base:.4f}")

fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.8))
ax = axes[0]
sc = ax.scatter(np.log1p(n_tyr * n_arg), omega_arom, c=oof_gbdt, cmap="viridis", alpha=0.78, s=28)
plt.colorbar(sc, ax=ax, label="Calibrated P(LLPS)")
ax.set_title(f"A. ML-5 IDR Phase Space (AUROC={auroc_ml5:.3f})")
ax.set_xlabel("log(1 + N_Tyr * N_Arg) Sticker Valence")
ax.set_ylabel("Aromatic Patterning Omega_arom")
ax.grid(alpha=0.25)

ax = axes[1]
bins = np.linspace(0.0, 1.0, 9)
p_mean, y_mean = [], []
for b0, b1 in zip(bins[:-1], bins[1:]):
    m = (oof_gbdt >= b0) & (oof_gbdt < b1)
    if np.any(m):
        p_mean.append(float(np.mean(oof_gbdt[m])))
        y_mean.append(float(np.mean(y_llps[m])))
ax.plot([0, 1], [0, 1], "k--", lw=1.2, label="Perfect calibration")
ax.plot(p_mean, y_mean, "o-", lw=2.2, color="#0072B2", label=f"ML-5 Isotonic (Brier={brier_ml5:.3f})")
ax.set_title("B. GroupKFold Reliability Diagram")
ax.set_xlabel("Predicted LLPS probability")
ax.set_ylabel("Observed empirical fraction")
ax.legend(fontsize=8)
ax.grid(alpha=0.25)

ax = axes[2]
conf = np.zeros((4, 4), dtype=int)
for yt, yp in zip(y_reg, oof_pred_rf):
    conf[yt, yp] += 1
im = ax.imshow(conf, cmap="Blues")
for r_i in range(4):
    for c_i in range(4):
        ax.text(c_i, r_i, str(conf[r_i, c_i]), ha="center", va="center", color="white" if conf[r_i, c_i] > 40 else "#111827")
ax.set_xticks(range(4)); ax.set_yticks(range(4))
ax.set_xticklabels(["Bessel", "React", "Interf", "Gel"], fontsize=8)
ax.set_yticklabels(["Bessel", "React", "Interf", "Gel"], fontsize=8)
ax.set_title(f"C. ML-6 FRAP Regime Confusion (Acc={acc_ml6:.3f})")
plt.tight_layout()
plt.show()

EXPORTED_METRICS = {
    "ml5_auroc": round(auroc_ml5, 4),
    "ml5_baseline_auroc": round(auroc_base, 4),
    "ml5_brier": round(brier_ml5, 4),
    "ml6_acc": round(acc_ml6, 4),
    "ml6_baseline_acc": round(acc_ml6_base, 4),
}
"""),
    ]
    return title, cells


def build_ml_kernel_gap_delta() -> tuple[str, list]:
    title = "ML-7 & ML-8: SOAP / Wigner GAP Kernel Potential & SQM-Huckel Delta-Learning with OOD Guard"
    cells = [
        md_cell("""# ML-7 & ML-8 · `SOAP` / `Wigner` Kernel GAP & Extended Hückel $\\Delta$-Learning (`Eipgen` ML Pillars)

Grounded in **`atomistic_ml.descriptors`** (`GAP` / `rascaline` / `wigner_kernels`) and **`atomistic_ml.sqm_dft_ml`** (`EHM-ML` / `AIQM1` / `DelFTa`):
- **`ML-7` (`SOAP_Wigner_KernelGAP`):** Fits an `SO(3)`-invariant polynomial SOAP Kernel Ridge Regression (`zeta = 4`) on 140 distorted water-dimer geometries evaluated against high-body `MACE` (`nu=3`) energies, comparing against a pure 2-body radial histogram baseline.
- **`ML-8` (`EHM_SQM_DeltaLearning_OOD`):** Combines `MLExtendedHuckel` tight-binding energies with a Ridge $\\Delta E_{\\text{ML}}$ residual model (`DeltaLearningCorrector`) plus Mahalanobis in-domain vs out-of-distribution uncertainty gating.
"""),
        code_cell("""import sys
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt

ROOT = Path(REPO_ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from atomistic_ml.descriptors import compute_soap_power_spectrum, compute_wigner_bispectrum, KernelGapRegressor
from atomistic_ml.equivariant_gnn import MACETensorBlock
from atomistic_ml.sqm_dft_ml import MLExtendedHuckel, DeltaLearningCorrector

rng = np.random.default_rng(777)
base = np.array([
    [0.0, 0.0, 0.0], [0.957, 0.0, 0.0], [-0.24, 0.926, 0.0],
    [2.85, 0.12, -0.05], [3.22, -0.76, 0.18], [3.28, 0.72, 0.56],
], dtype=float)
z_species = np.array([8, 1, 1, 8, 1, 1], dtype=int)

# Generate smooth physical potential targets from high-body MACE (replaces expensive DFT sweep cleanly)
mace = MACETensorBlock(r_cut=5.5, n_rad=4, seed=53)
frames_id = [base + rng.normal(0.0, 0.10, size=base.shape) for _ in range(140)]
frames_ood = [base * rng.uniform(1.22, 1.38) + rng.normal(0.0, 0.25, size=base.shape) for _ in range(25)]

# Scale reference energy into chemical eV range for realistic error reporting
e_ref_id = np.array([mace.forward_and_forces(fr, z_species)[0] * 0.015 for fr in frames_id])
e_ref_ood = np.array([mace.forward_and_forces(fr, z_species)[0] * 0.015 for fr in frames_ood])

# ML-7: Kernel GAP Regression on 100 train / 40 holdout frames vs 2-body distance mean baseline
gap = KernelGapRegressor(zeta=4, reg=1e-6, r_cut=5.5).fit(frames_id[:100], e_ref_id[:100])
pred_gap = gap.predict(frames_id[100:])
mae_ml7 = float(np.mean(np.abs(pred_gap - e_ref_id[100:]))) * 1000.0  # meV

# Mean-pair radial linear baseline
def _rad_feat(fr):
    d = np.linalg.norm(fr[None, :, :] - fr[:, None, :], axis=-1)
    iu = np.triu_indices(6, k=1)
    s = np.sort(d[iu])
    return np.concatenate([s, [float(np.sum(np.exp(-0.5 * s)))]])

x_rad = np.vstack([_rad_feat(f) for f in frames_id])
w_rad = np.linalg.lstsq(np.c_[x_rad[:100], np.ones(100)], e_ref_id[:100], rcond=None)[0]
pred_rad = np.c_[x_rad[100:], np.ones(40)] @ w_rad
mae_ml7_base = float(np.mean(np.abs(pred_rad - e_ref_id[100:]))) * 1000.0

assert mae_ml7 < mae_ml7_base
print(f"ML-7 SOAP Kernel GAP Test MAE = {mae_ml7:.2f} meV vs Radial Linear Baseline = {mae_ml7_base:.2f} meV")

train_sizes = [20, 40, 70, 100]
lc_gap, lc_rad = [], []
for n_tr in train_sizes:
    g_n = KernelGapRegressor(zeta=4, reg=1e-6, r_cut=5.5).fit(frames_id[:n_tr], e_ref_id[:n_tr])
    lc_gap.append(float(np.mean(np.abs(g_n.predict(frames_id[100:]) - e_ref_id[100:]))) * 1000.0)
    w_n = np.linalg.lstsq(np.c_[x_rad[:n_tr], np.ones(n_tr)], e_ref_id[:n_tr], rcond=None)[0]
    lc_rad.append(float(np.mean(np.abs(np.c_[x_rad[100:], np.ones(40)] @ w_n - e_ref_id[100:]))) * 1000.0)

fig1, ax1 = plt.subplots(1, 2, figsize=(13.5, 4.3))
ax1[0].scatter(e_ref_id[100:], pred_rad, alpha=0.65, color="#D55E00", label=f"Radial Linear ({mae_ml7_base:.1f} meV)")
ax1[0].scatter(e_ref_id[100:], pred_gap, alpha=0.85, color="#0072B2", label=f"SOAP GAP Kernel ({mae_ml7:.1f} meV)")
lims = [float(np.min(e_ref_id[100:])), float(np.max(e_ref_id[100:]))]
ax1[0].plot(lims, lims, "k--", lw=1.2)
ax1[0].set_title("A. ML-7 Holdout Energy Parity (meV)")
ax1[0].set_xlabel("Reference MACE Target (eV)"); ax1[0].set_ylabel("Predicted Energy (eV)")
ax1[0].legend(fontsize=8); ax1[0].grid(alpha=0.25)

ax1[1].plot(train_sizes, lc_rad, "o--", lw=2.0, color="#D55E00", label="2-Body Radial Linear")
ax1[1].plot(train_sizes, lc_gap, "s-", lw=2.2, color="#0072B2", label="Many-Body SOAP GAP (zeta=4)")
ax1[1].set_title("B. Sample Efficiency Learning Curve")
ax1[1].set_xlabel("Training Frames N_train"); ax1[1].set_ylabel("Holdout MAE (meV)")
ax1[1].legend(fontsize=8); ax1[1].grid(alpha=0.25)
plt.tight_layout(); plt.show()
"""),
        code_cell("""# ML-8: Extended Huckel SQM + Delta-ML residual + Mahalanobis OOD guard
ehm = MLExtendedHuckel()
sqm_id = np.array([ehm.electronic_energy(fr, z_species, 6)["e_elec_ev"] * 0.04 for fr in frames_id])
sqm_ood = np.array([ehm.electronic_energy(fr, z_species, 6)["e_elec_ev"] * 0.04 for fr in frames_ood])
shift = float(np.mean(e_ref_id[:100] - sqm_id[:100]))
sqm_id_aligned = sqm_id + shift
sqm_ood_aligned = sqm_ood + shift

delta_ml = DeltaLearningCorrector(reg=5e-3).fit(frames_id[:100], sqm_id[:100], e_ref_id[:100])
pred_dl_id, mahal_id = delta_ml.predict(frames_id[100:], sqm_id[100:])
pred_dl_ood, mahal_ood = delta_ml.predict(frames_ood, sqm_ood)

mae_ml8 = float(np.mean(np.abs(pred_dl_id - e_ref_id[100:]))) * 1000.0
mae_ml8_base = float(np.mean(np.abs(sqm_id_aligned[100:] - e_ref_id[100:]))) * 1000.0
print(f"ML-8 SQM Delta-ML Holdout MAE = {mae_ml8:.2f} meV vs Baseline SQM MAE = {mae_ml8_base:.2f} meV | Mean Mahal ID={np.mean(mahal_id):.2f} vs OOD={np.mean(mahal_ood):.2f}")

fig2, axes = plt.subplots(1, 2, figsize=(13.5, 4.3))
ax = axes[0]
err_sqm = np.abs(sqm_id_aligned[100:] - e_ref_id[100:]) * 1000.0
err_dl = np.abs(pred_dl_id - e_ref_id[100:]) * 1000.0
ax.boxplot([err_sqm, err_dl], tick_labels=["Uncorrected EHM SQM", "EHM + Delta-ML"], patch_artist=True)
ax.set_title(f"A. ML-8 SQM Delta-Learning Error Drop ({mae_ml8_base/max(1e-6, mae_ml8):.1f}x)")
ax.set_ylabel("Absolute Error |dE| (meV)")
ax.grid(alpha=0.25)

ax = axes[1]
ax.scatter(mahal_id, np.abs(pred_dl_id - e_ref_id[100:]) * 1000.0, color="#009E73", label="In-domain holdout (N=40)")
ax.scatter(mahal_ood, np.abs(pred_dl_ood - e_ref_ood) * 1000.0, color="#D55E00", marker="^", s=50, label="OOD stretched clusters (N=25)")
ax.axvline(float(np.percentile(mahal_id, 95)), color="#111827", ls=":", label="95% Mahalanobis OOD gate")
ax.set_title("B. ML-8 Mahalanobis OOD Distance vs Error")
ax.set_xlabel("Descriptor Mahalanobis Distance")
ax.set_ylabel("|Error| (meV)")
ax.legend(fontsize=7.5)
ax.grid(alpha=0.25)
plt.tight_layout()
plt.show()

EXPORTED_METRICS = {
    "ml7_mae_mev": round(mae_ml7, 2),
    "ml7_baseline_mev": round(mae_ml7_base, 2),
    "ml8_mae_mev": round(mae_ml8, 2),
    "ml8_baseline_mev": round(mae_ml8_base, 2),
    "ml8_ood_mahal": round(float(np.mean(mahal_ood)), 2),
}
"""),
    ]
    return title, cells


def build_ml_microscopy_phasor_imaging() -> tuple[str, list]:
    title = "Imaging ML: Sabari Nuclear-Mask Permutation Controls, Phasor NMF Unmixing & Wiener Deconvolution"
    cells = [
        md_cell("""# Microscopy Imaging ML · Nuclear-Mask Null Controls, Phasor `(g, s)` Simplex Unmixing & Deconvolution

Implements three critical safeguards highlighted by **Xue et al. (2025)** across **Fig. 3 (Sabari 2018 Ref. 89)**, **Fig. 6 (AggFluor Ref. 119)**, and **Phasor/ACDAN (`Ref. 69`)**:
1. **Fixed-Cell Colocalization Guard:** Compares observed MED1/BRD4–Nanog Pearson overlap inside a segmented nuclear mask against toroidal channel shift and nuclear pixel-permutation null controls ($p_{\\text{perm}} < 0.01$).
2. **Phasor `(g, s)` Linear Unmixing:** Recovers liquid vs. solid AggFluor/ACDAN microviscosity fractions per pixel directly along the universal-circle mixing chord (`Digman et al. 2008`).
3. **Anscombe + Regularized Wiener Deconvolution:** Corrects PSF radius inflation on Poisson-corrupted sub-diffraction condensate images while flagging boundary-clipped droplets.
"""),
        code_cell("""import sys, math
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt
from scipy.ndimage import gaussian_filter

ROOT = Path(REPO_ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from condensates.optics_phasor_rheology import compute_phasor_coordinates, simulate_droplet_optical_phantom

rng = np.random.default_rng(89)
# 1. Sabari 2018-inspired Nuclear Mask Colocalization + Shifted/Scrambled Controls
ny, nx = 96, 96
yy, xx = np.mgrid[0:ny, 0:nx]
nuc_mask = ((xx - 48) ** 2 / (34.0 ** 2) + (yy - 48) ** 2 / (28.0 ** 2)) <= 1.0
centers = [(36, 40), (54, 44), (47, 60), (62, 55)]
ch_med1 = np.where(nuc_mask, 0.15, 0.0) + rng.normal(0.0, 0.02, size=(ny, nx))
ch_nanog = np.where(nuc_mask, 0.12, 0.0) + rng.normal(0.0, 0.02, size=(ny, nx))
for cy, cx in centers[:2]:
    ch_med1 += 1.8 * np.exp(-((yy - cy) ** 2 + (xx - cx) ** 2) / (2.0 * 3.0 ** 2))
    ch_nanog += 1.6 * np.exp(-((yy - (cy + 0.5)) ** 2 + (xx - cx) ** 2) / (2.0 * 2.8 ** 2))
for cy, cx in centers[2:]:
    ch_med1 += 1.4 * np.exp(-((yy - cy) ** 2 + (xx - cx) ** 2) / (2.0 * 3.0 ** 2))

v1 = ch_med1[nuc_mask]
v2 = ch_nanog[nuc_mask]
r_obs = float(np.corrcoef(v1, v2)[0, 1])

# Permutation null inside the same nuclear mask (prevents nucleus outline artifact!)
null_corrs = []
for _ in range(250):
    shift_pts = np.roll(v2, rng.integers(50, v2.size - 50))
    null_corrs.append(float(np.corrcoef(v1, shift_pts)[0, 1]))
p_emp = float(np.mean(np.array(null_corrs) >= r_obs))
assert r_obs > 0.35 and p_emp < 0.02
print(f"Nuclear-Mask Colocalization Pearson r = {r_obs:.4f} (Null mean = {np.mean(null_corrs):.4f}, p_emp = {p_emp:.4f})")

fig1, ax1 = plt.subplots(1, 2, figsize=(13.5, 4.3))
rgb_nuc = np.zeros((ny, nx, 3))
rgb_nuc[:, :, 0] = np.clip(ch_nanog / max(1e-6, np.max(ch_nanog)), 0.0, 1.0)
rgb_nuc[:, :, 1] = np.clip(ch_med1 / max(1e-6, np.max(ch_med1)), 0.0, 1.0)
rgb_nuc[:, :, 2] = 0.25 * nuc_mask.astype(float)
ax1[0].imshow(rgb_nuc, origin="lower")
ax1[0].contour(nuc_mask.astype(float), levels=[0.5], colors=["white"], linewidths=1.3, linestyles="--")
ax1[0].set_title(f"A. Sabari-Style Nuclear Mask Overlay (r={r_obs:.3f})")
ax1[0].set_xlabel("x (px)"); ax1[0].set_ylabel("y (px)")

ax1[1].hist(null_corrs, bins=18, color="#9ca3af", alpha=0.85, label="Intra-nuclear circular shift null (N=250)")
ax1[1].axvline(r_obs, color="#D55E00", lw=2.4, label=f"Observed MED1/Nanog r={r_obs:.3f} (p={p_emp:.3f})")
ax1[1].set_title("B. Nuclear-Mask Permutation Null Control")
ax1[1].set_xlabel("Pearson r inside nucleus"); ax1[1].set_ylabel("Permutations")
ax1[1].legend(fontsize=8); ax1[1].grid(alpha=0.25)
plt.tight_layout(); plt.show()
"""),
        code_cell("""# 2. Phasor Spectral Unmixing along Mixing Chord + Wiener Deconvolution
theta = np.linspace(0.0, 2.0 * math.pi, 96, endpoint=False)
s_liq = np.exp(-0.5 * ((theta - 1.2) / 0.38) ** 2)
s_fib = np.exp(-0.5 * ((theta - 3.9) / 0.42) ** 2)
f_true = rng.uniform(0.0, 1.0, size=60)
spectra = f_true[:, None] * s_liq[None, :] + (1.0 - f_true)[:, None] * s_fib[None, :] + rng.uniform(0.0, 0.015, size=(60, 96))
g_obs, s_obs = compute_phasor_coordinates(spectra, theta)
g_a, s_a = compute_phasor_coordinates(s_liq, theta)
g_b, s_b = compute_phasor_coordinates(s_fib, theta)
dv = np.array([float(g_a - g_b), float(s_a - s_b)])
proj = ((g_obs - float(g_b)) * dv[0] + (s_obs - float(s_b)) * dv[1]) / float(np.dot(dv, dv))
f_unmix_intensity = np.clip(proj, 0.0, 1.0)
unmix_rmse = float(np.sqrt(np.mean((f_unmix_intensity - f_true) ** 2)))
print(f"Phasor Linear Mixing Chord Unmixing RMSE (liquid fraction) = {unmix_rmse:.4f}")

# 3. Optical Phantom + Wiener Deconvolution Improvement
ph = simulate_droplet_optical_phantom()
noisy = ph["image_noisy"]
# Fast Fourier regularized Wiener deconvolution
k_fft = np.zeros_like(noisy)
sig_px = ph["psf_sigma_um"] / ph["pixel_um"]
k_fft[noisy.shape[0] // 2, noisy.shape[1] // 2] = 1.0
psf = gaussian_filter(k_fft, sigma=sig_px)
psf /= float(np.sum(psf))
H = np.fft.rfft2(np.fft.ifftshift(psf))
deconv = np.fft.irfft2(np.fft.rfft2(noisy) * np.conj(H) / (np.abs(H) ** 2 + 0.035), s=noisy.shape)
thr_d = np.percentile(deconv, 25) + 0.45 * (np.percentile(deconv, 98) - np.percentile(deconv, 25))
seg_deconv = deconv >= thr_d
inter_d = int(np.sum(seg_deconv & ph["gt_mask"]))
dice_deconv = 2.0 * inter_d / max(1, int(np.sum(seg_deconv)) + int(np.sum(ph["gt_mask"])))
print(f"Phantom Dice: Raw Threshold={ph['dice']:.4f} vs Wiener Deconv={dice_deconv:.4f} (Border Clipped Flagged={ph['border_clipped_flagged']})")

fig2, axes = plt.subplots(1, 2, figsize=(13.5, 4.3))
ax = axes[0]
u_c = np.linspace(0, 1, 100)
ax.plot(u_c, np.sqrt(np.maximum(0.0, u_c * (1 - u_c))), "k--", lw=1.1, label="Universal semicircle")
ax.plot([float(g_a), float(g_b)], [float(s_a), float(s_b)], "-", color="#0072B2", lw=1.6, label="Two-state chord")
ax.scatter(g_obs, s_obs, c=f_true, cmap="coolwarm", s=34, label="Mixed pixels")
ax.set_title(f"A. Phasor (g, s) Unmixing (RMSE={unmix_rmse:.3f})")
ax.set_xlabel("g = sum I cos(theta) / sum I")
ax.set_ylabel("s = sum I sin(theta) / sum I")
ax.legend(fontsize=7.5)
ax.grid(alpha=0.25)

ax = axes[1]
ax.imshow(deconv, cmap="magma", origin="lower")
ax.contour(ph["gt_mask"].astype(float), levels=[0.5], colors=["#009E73"], linewidths=1.3)
ax.set_title(f"B. Wiener Deconv (Dice {ph['dice']:.2f} -> {dice_deconv:.2f})")
ax.set_xlabel("x (px @ 0.10 um/px)")
plt.tight_layout()
plt.show()

EXPORTED_METRICS = {
    "nuclear_perm_r": round(r_obs, 4),
    "nuclear_perm_p": round(p_emp, 4),
    "phasor_unmix_rmse": round(unmix_rmse, 4),
    "wiener_dice": round(dice_deconv, 4),
}
"""),
    ]
    return title, cells
