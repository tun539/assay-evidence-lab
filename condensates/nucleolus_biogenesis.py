"""Nucleolar Biogenesis & Multi-Layer Organelle Architecture:
- Feric et al. (Cell 2016, PMC4919335): Three-phase engulfment inequality for FC / DFC (FIB1) / GC (NPM1)
- Berry et al. (PNAS 2015, PMC4603491 / Xue Ref. 9): Passive conserved vs Active nascent rRNA transcription source & ActD shutoff
"""
from __future__ import annotations

import numpy as np
from scipy.linalg import solve_banded


def evaluate_engulfment_hierarchy(
    gamma_fc_gc: float = 1.85,
    gamma_fc_dfc: float = 0.45,
    gamma_dfc_gc: float = 0.90,
) -> dict[str, object]:
    """Feric et al. (2016) interfacial tension condition: FC inside DFC inside GC requires
    gamma_FC_GC > gamma_FC_DFC + gamma_DFC_GC (spreading coefficient S_DFC > 0).
    """
    spreading_dfc = gamma_fc_gc - (gamma_fc_dfc + gamma_dfc_gc)
    nested_shell_stable = spreading_dfc > 0.0
    return {
        "gamma_fc_gc_uN_m": gamma_fc_gc,
        "gamma_fc_dfc_uN_m": gamma_fc_dfc,
        "gamma_dfc_gc_uN_m": gamma_dfc_gc,
        "spreading_coeff_dfc_on_fc_gc": spreading_dfc,
        "concentric_fc_dfc_gc_stable": nested_shell_stable,
        "topology": "Concentric Core-Shell (FC in DFC in GC)" if nested_shell_stable else "Partial Wetting / Janus Demixed",
    }


def simulate_nucleolus_biogenesis(
    mode: str = "active_rRNA_source",
    j_tx: float = 0.85,
    k_export: float = 0.38,
    n_steps: int = 120,
    dt: float = 0.05,
    shutoff_step: int | None = None,
) -> dict[str, object]:
    """Track rRNA + DFC (FIB1) + GC (NPM1) radial growth, concentration partitioning, and exact mass budget."""
    n_r = 80
    r_edges = np.linspace(0.0, 4.0, n_r + 1)
    r = 0.5 * (r_edges[:-1] + r_edges[1:])
    dr = float(r_edges[1] - r_edges[0])
    # Exact concentric spherical shell volumes V_i = (4/3) pi (r_{i+1}^3 - r_i^3)
    shell_vol = (4.0 / 3.0) * np.pi * (r_edges[1:] ** 3 - r_edges[:-1] ** 3)
    face_area = 4.0 * np.pi * (r_edges[1:-1] ** 2)

    src_profile = np.exp(-0.5 * (r / 0.45) ** 2)
    src_profile /= float(np.sum(src_profile * shell_vol))

    c_rna = np.full_like(r, 0.05)
    c_fib1 = np.full_like(r, 0.20)
    total_rna_in = 0.0
    total_rna_out = 0.0
    rad_hist = []
    mass_hist = []
    d_rna = 0.35

    def _step_implicit(c_cur: np.ndarray, k_sink: float, j_src: float) -> tuple[np.ndarray, float, float]:
        # Implicit finite-volume: V_i (c_i^{n+1} - c_i^n) = dt * [sum F_{faces} + V_i J_i - V_i k c_i^{n+1}]
        cond = d_rna * face_area / dr  # length (n_r - 1,)
        ab = np.zeros((3, n_r), dtype=np.float64)
        diag = shell_vol * (1.0 + dt * k_sink)
        diag[:-1] += dt * cond
        diag[1:] += dt * cond
        ab[1, :] = diag
        ab[0, 1:] = -dt * cond
        ab[2, :-1] = -dt * cond
        rhs = shell_vol * (c_cur + dt * j_src * src_profile)
        c_next = solve_banded((1, 1), ab, rhs)
        d_in = float(np.sum(shell_vol * j_src * src_profile) * dt)
        d_out = float(np.sum(shell_vol * k_sink * c_next) * dt)
        return np.maximum(0.0, c_next), d_in, d_out

    for step in range(n_steps + 1):
        mass_now = float(np.sum(c_rna * shell_vol))
        mass_hist.append(mass_now)
        active_r = r[c_rna > 0.06]
        r_nuc = float(np.max(active_r)) if active_r.size else 0.0
        if step % 15 == 0:
            rad_hist.append((round(step * dt, 2), round(r_nuc, 3)))
        if step == n_steps:
            break

        j_now = 0.0
        k_now = 0.0
        if mode == "active_rRNA_source":
            j_now = 0.0 if (shutoff_step is not None and step >= shutoff_step) else j_tx
            k_now = k_export

        c_rna, d_in, d_out = _step_implicit(c_rna, k_now, j_now)
        c_fib1 = 0.15 + 2.2 * (c_rna / (0.25 + c_rna))
        total_rna_in += d_in
        total_rna_out += d_out

    net_budget_err = abs((mass_hist[-1] - mass_hist[0]) - (total_rna_in - total_rna_out))
    return {
        "mode": mode,
        "species_reference": "C. elegans FIB-1 (Berry 2015 PMC4603491) + X. laevis FC/DFC/GC (Feric 2016 PMC4919335)",
        "r_um": r,
        "c_rna_final": c_rna,
        "c_fib1_final": c_fib1,
        "radius_trajectory_um": rad_hist,
        "mass_initial": mass_hist[0],
        "mass_final": mass_hist[-1],
        "integrated_source_in": total_rna_in,
        "integrated_export_out": total_rna_out,
        "mass_budget_balance_err": net_budget_err,
        "fc_dfc_partition_ratio": float(np.max(c_fib1) / max(1e-6, float(c_fib1[-1]))),
    }
