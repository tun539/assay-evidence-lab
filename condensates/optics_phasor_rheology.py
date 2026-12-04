"""Optical Droplet Phantom + PSF/Poisson/Edge-Clipping Audit, FLIM/Spectral Phasor (g, s),
Radial pH Shells & Maxwell Viscoelastic Microrheology.
"""
from __future__ import annotations

import math
import numpy as np
from scipy.ndimage import gaussian_filter, label
from scipy.optimize import least_squares


def simulate_droplet_optical_phantom(
    size: int = 128,
    pixel_um: float = 0.10,
    psf_sigma_um: float = 0.18,
    photon_peak: float = 160.0,
    read_noise_e: float = 4.0,
    seed: int = 109,
) -> dict[str, object]:
    """Generate synthetic fluorescence droplets with known ground-truth radii + border truncation flag."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size] * pixel_um
    # Include interior droplets and one intentionally border-clipped droplet!
    truth_circles = [
        {"id": 1, "cx": 3.8, "cy": 4.2, "r_true_um": 1.15, "edge_clipped": False},
        {"id": 2, "cx": 8.4, "cy": 4.6, "r_true_um": 0.42, "edge_clipped": False},
        {"id": 3, "cx": 6.2, "cy": 8.9, "r_true_um": 0.78, "edge_clipped": False},
        {"id": 4, "cx": 12.4, "cy": 8.2, "r_true_um": 0.90, "edge_clipped": True},
    ]

    gt_mask = np.zeros((size, size), dtype=bool)
    clean_signal = np.full((size, size), 12.0, dtype=np.float64)
    for c in truth_circles:
        dist2 = (xx - c["cx"]) ** 2 + (yy - c["cy"]) ** 2
        inside = dist2 <= c["r_true_um"] ** 2
        gt_mask |= inside
        clean_signal[inside] += photon_peak

    blurred = gaussian_filter(clean_signal, sigma=psf_sigma_um / pixel_um)
    noisy = rng.poisson(np.clip(blurred, 1.0, 1e5)).astype(np.float64) + rng.normal(0.0, read_noise_e, size=blurred.shape)

    # Half-max threshold segmentation (baseline empirical segmentation)
    bg = float(np.percentile(noisy, 20))
    thr = bg + 0.5 * (float(np.percentile(noisy, 98)) - bg)
    seg = noisy >= thr

    inter = int(np.sum(seg & gt_mask))
    union = int(np.sum(seg | gt_mask))
    iou = inter / max(1, union)
    dice = (2.0 * inter) / max(1, int(np.sum(seg)) + int(np.sum(gt_mask)))

    # Exclude border-touching objects from intrinsic radius bias calculation
    lbl, n_comp = label(seg)
    flagged_border = 0
    interior_radii = []
    for cid in range(1, n_comp + 1):
        comp = lbl == cid
        if np.any(comp[0, :]) or np.any(comp[-1, :]) or np.any(comp[:, 0]) or np.any(comp[:, -1]):
            flagged_border += 1
            continue
        area_um2 = float(np.sum(comp)) * (pixel_um ** 2)
        interior_radii.append(math.sqrt(area_um2 / math.pi))

    return {
        "pixel_um": pixel_um,
        "psf_sigma_um": psf_sigma_um,
        "dice": round(dice, 5),
        "iou": round(iou, 5),
        "border_clipped_flagged": flagged_border,
        "interior_components": len(interior_radii),
        "mean_apparent_radius_um": round(float(np.mean(interior_radii)) if interior_radii else 0.0, 4),
        "mean_true_interior_radius_um": round(float(np.mean([c["r_true_um"] for c in truth_circles if not c["edge_clipped"]])), 4),
        "image_noisy": noisy,
        "seg_mask": seg,
        "gt_mask": gt_mask,
    }


def compute_phasor_coordinates(spectra: np.ndarray, axis_rad: np.ndarray, bg: float = 0.0) -> tuple[np.ndarray, np.ndarray]:
    """Compute Fourier phasor g = sum I cos(theta) / sum I, s = sum I sin(theta) / sum I."""
    corr = np.maximum(0.0, np.asarray(spectra, dtype=np.float64) - bg)
    tot = np.maximum(np.sum(corr, axis=-1), 1e-12)
    g = np.sum(corr * np.cos(axis_rad), axis=-1) / tot
    s = np.sum(corr * np.sin(axis_rad), axis=-1) / tot
    return g, s


def radial_ph_profile(
    r_true_um: float = 1.6,
    ph_core: float = 6.2,
    ph_dilute: float = 7.2,
    psf_sigma_um: float = 0.22,
    n_shells: int = 12,
) -> dict[str, object]:
    """Concentric r/R fluorescence ratiometric pH profile showing PSF apparent edge softening."""
    grid = np.linspace(-2.8, 2.8, 113)
    dx = float(grid[1] - grid[0])
    gx, gy = np.meshgrid(grid, grid, indexing="ij")
    rr = np.sqrt(gx * gx + gy * gy)
    inside = rr <= r_true_um

    # Ground-truth two-channel probe intensities proportional to acid/base protonation states
    ph_true_field = np.where(inside, ph_core, ph_dilute)
    ch_acid = np.where(inside, 180.0, 35.0)
    ch_base = ch_acid * np.power(10.0, ph_true_field - 6.8)

    ch_acid_psf = gaussian_filter(ch_acid, sigma=psf_sigma_um / dx)
    ch_base_psf = gaussian_filter(ch_base, sigma=psf_sigma_um / dx)
    ph_apparent = 6.8 + np.log10(np.maximum(ch_base_psf, 1e-6) / np.maximum(ch_acid_psf, 1e-6))

    edges = np.linspace(0.0, 1.35, n_shells + 1)
    r_norm = rr / r_true_um
    shell_mid = 0.5 * (edges[:-1] + edges[1:])
    shell_true = []
    shell_psf = []
    for i in range(n_shells):
        m = (r_norm >= edges[i]) & (r_norm < edges[i + 1])
        shell_true.append(float(np.median(ph_true_field[m])))
        shell_psf.append(float(np.median(ph_apparent[m])))

    edge_diffs = [
        abs(p_psf - p_tr)
        for rn, p_tr, p_psf in zip(shell_mid, shell_true, shell_psf)
        if 0.8 <= float(rn) <= 1.15
    ]
    return {
        "r_over_R": [round(float(v), 3) for v in shell_mid],
        "pH_true_median": [round(v, 4) for v in shell_true],
        "pH_psf_blurred_median": [round(v, 4) for v in shell_psf],
        "edge_bias_at_r1": round(max(edge_diffs) if edge_diffs else 0.0, 4),
    }


def maxwell_moduli(omega_rad_s: np.ndarray, g0_pa: float, tau_m_s: float) -> tuple[np.ndarray, np.ndarray]:
    """Single-relaxation-time Maxwell viscoelastic G'(w) & G''(w) crossing identically at w * tau_M == 1."""
    wt = np.asarray(omega_rad_s, dtype=np.float64) * tau_m_s
    wt2 = wt * wt
    denom = 1.0 + wt2
    g_prime = g0_pa * wt2 / denom
    g_double_prime = g0_pa * wt / denom
    return g_prime, g_double_prime


def fit_maxwell_spectrum(omega_rad_s: np.ndarray, g_prime_obs: np.ndarray, g_double_obs: np.ndarray) -> dict[str, object]:
    """Recover (G0, tau_M) cleanly from frequency-sweep rheology data and confirm crossover omega_c = 1/tau_M."""
    res = least_squares(
        lambda p: np.concatenate([
            maxwell_moduli(omega_rad_s, p[0], p[1])[0] - g_prime_obs,
            maxwell_moduli(omega_rad_s, p[0], p[1])[1] - g_double_obs,
        ]),
        x0=[float(np.max(g_prime_obs)), 1.0 / float(np.median(omega_rad_s))],
        bounds=([1e-3, 1e-4], [1e7, 1e5]),
    )
    g0_fit, tau_fit = float(res.x[0]), float(res.x[1])
    gp_hat, gdp_hat = maxwell_moduli(omega_rad_s, g0_fit, tau_fit)
    omega_cross = 1.0 / tau_fit
    gp_c, gdp_c = maxwell_moduli(np.array([omega_cross]), g0_fit, tau_fit)
    return {
        "G0_Pa": g0_fit,
        "tau_M_s": tau_fit,
        "omega_crossover_rad_s": omega_cross,
        "crossover_equality_diff_Pa": abs(float(gp_c[0] - gdp_c[0])),
        "rmse_Pa": float(np.sqrt(0.5 * (np.mean((gp_hat - g_prime_obs) ** 2) + np.mean((gdp_hat - g_double_obs) ** 2)))),
    }


def fusion_aspect_ratio_relaxation(
    t_s: np.ndarray,
    aspect_0: float = 2.0,
    radius_um: float = 3.0,
    eta_over_gamma_s_um: float = 1.4,
) -> dict[str, object]:
    """Neck-relaxation coalescence aspect ratio A(t) = 1 + (A0 - 1) exp(-t / tau_fus), tau_fus = 1.9*(eta/gamma)*R."""
    tau_fus = 1.9 * eta_over_gamma_s_um * radius_um
    a_t = 1.0 + (aspect_0 - 1.0) * np.exp(-np.asarray(t_s, dtype=np.float64) / tau_fus)
    return {
        "tau_fusion_s": round(tau_fus, 4),
        "eta_over_gamma_s_um": eta_over_gamma_s_um,
        "aspect_ratio": a_t,
        "identifiability_note": "Aspect-ratio relaxation constrains only the ratio eta/gamma; separate eta and gamma require optical-tweezers force or micropipette suction.",
    }
