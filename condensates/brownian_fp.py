"""Brownian Transport, Exact Gaussian Propagator, ADI/Crank-Nicolson Fokker-Planck,
Boundary Tail Leakage, Two-Phase Interface Continuity & COM-vs-Internal Separation.
"""
from __future__ import annotations

import math
import numpy as np
from scipy.linalg import solve_banded


def free_brownian_ensemble(
    n_particles: int = 4096,
    d: int = 3,
    diff_coeff: float = 0.5,
    dt: float = 0.02,
    n_steps: int = 50,
    seed: int = 202511,
    loc_sigma: float = 0.0,
    exposure_blur_steps: int = 1,
) -> dict[str, object]:
    """Simulate N independent Brownian walkers in d=1,2,3 without bias/confine/noise when zeroed.

    Analytical relative standard error of final ensemble MSD(tau) is sqrt(2 / (d * N)).
    Default parameters guarantee zero localization error & zero motion blur for exact SE audit.
    """
    rng = np.random.default_rng(seed)
    step_sigma = math.sqrt(2.0 * diff_coeff * dt)
    steps = rng.normal(0.0, step_sigma, size=(n_steps, n_particles, d))
    traj = np.concatenate([np.zeros((1, n_particles, d), dtype=np.float64), np.cumsum(steps, axis=0)], axis=0)

    if exposure_blur_steps > 1:
        k = int(exposure_blur_steps)
        blurred = np.array([np.mean(traj[max(0, t - k + 1):t + 1], axis=0) for t in range(traj.shape[0])])
        obs = blurred
    else:
        obs = traj

    if loc_sigma > 0.0:
        obs = obs + rng.normal(0.0, loc_sigma, size=obs.shape)

    tau_final = n_steps * dt
    disp_final = obs[-1] - obs[0]
    sq_disp = np.sum(disp_final * disp_final, axis=1)
    msd_ens = float(np.mean(sq_disp))
    msd_theory = 2.0 * d * diff_coeff * tau_final
    d_est = msd_ens / (2.0 * d * tau_final)
    rel_err = abs(d_est - diff_coeff) / diff_coeff
    analytical_rel_se = math.sqrt(2.0 / (d * n_particles))

    return {
        "d": d,
        "n_particles": n_particles,
        "tau_s": tau_final,
        "D_true_um2_s": diff_coeff,
        "D_est_um2_s": d_est,
        "msd_ensemble": msd_ens,
        "msd_theory": msd_theory,
        "rel_error": rel_err,
        "analytical_rel_se": analytical_rel_se,
        "within_4_se": rel_err <= 4.0 * analytical_rel_se,
        "final_positions": obs[-1],
        "trajectories_sample": obs[:, :24, :],
    }


def gaussian_propagator(r: np.ndarray, t: float, d: int, diff_coeff: float, r0: float = 0.0) -> np.ndarray:
    """Closed-form d-dimensional free propagator p(r, t) = (4 pi D t)^(-d/2) exp(-|r - r0|^2 / (4 D t))."""
    var4 = 4.0 * diff_coeff * t
    return ((math.pi * var4) ** (-0.5 * d)) * np.exp(-((np.asarray(r, dtype=np.float64) - r0) ** 2) / var4)


def fokker_planck_1d_crank_nicolson(
    x_min: float = -6.0,
    x_max: float = 6.0,
    nx: int = 241,
    diff_coeff: float = 0.5,
    drift_v: float = 0.35,
    x0: float = -0.5,
    t_total: float = 1.6,
    n_steps: int = 160,
    bc: str = "no_flux",
) -> dict[str, object]:
    """Crank-Nicolson 1D Fokker-Planck PDE: dp/dt = -b dp/dx + D d^2p/dx^2 with boundary tail leakage check."""
    x = np.linspace(x_min, x_max, nx)
    dx = float(x[1] - x[0])
    dt = t_total / n_steps

    # Narrow smooth initial Gaussian at t0 = 0.08 s (so discrete grid resolves peak)
    t_init = 0.08
    p = gaussian_propagator(x, t_init, d=1, diff_coeff=diff_coeff, r0=x0)
    p /= float(np.sum(p) * dx)

    alpha = 0.5 * dt * diff_coeff / (dx * dx)
    beta = 0.5 * dt * drift_v / (2.0 * dx)

    # Tridiagonal matrices A p^{n+1} = B p^n (banded format 3 x nx for scipy.linalg.solve_banded)
    ab_lhs = np.zeros((3, nx), dtype=np.float64)
    # Main diagonal
    ab_lhs[1, :] = 1.0 + 2.0 * alpha
    # Upper diagonal (col j, row 0 -> j-1+1 = j -> ab[0, j] = coeff of x[j] in row j-1)
    ab_lhs[0, 1:] = -alpha + beta
    # Lower diagonal (ab[2, j] = coeff of x[j] in row j+1)
    ab_lhs[2, :-1] = -alpha - beta

    if bc == "absorbing":
        ab_lhs[1, 0] = 1.0
        ab_lhs[0, 1] = 0.0
        ab_lhs[1, -1] = 1.0
        ab_lhs[2, -2] = 0.0

    for _ in range(n_steps):
        rhs = np.empty_like(p)
        rhs[1:-1] = (
            (alpha + beta) * p[:-2]
            + (1.0 - 2.0 * alpha) * p[1:-1]
            + (alpha - beta) * p[2:]
        )
        if bc == "absorbing":
            rhs[0] = 0.0
            rhs[-1] = 0.0
        else:
            # Zero-flux reflection ghost approximation at ends
            rhs[0] = (1.0 - 2.0 * alpha) * p[0] + 2.0 * alpha * p[1]
            rhs[-1] = 2.0 * alpha * p[-2] + (1.0 - 2.0 * alpha) * p[-1]
            ab_lhs[0, 1] = -2.0 * alpha
            ab_lhs[2, -2] = -2.0 * alpha
        p = solve_banded((1, 1), ab_lhs, rhs)

    t_eff = t_init + t_total
    p_inf = gaussian_propagator(x, t_eff, d=1, diff_coeff=diff_coeff, r0=x0 + drift_v * t_total)
    # Exact analytical mass of infinite Gaussian outside [x_min, x_max]
    mass_inside_inf = float(np.sum(p_inf) * dx)
    mass_pde = float(np.sum(p) * dx)
    tail_leakage = max(0.0, 1.0 - mass_inside_inf)
    l2_interior = float(np.sqrt(np.mean((p[20:-20] - p_inf[20:-20]) ** 2)))

    return {
        "x": x,
        "p_pde": p,
        "p_infinite_analytic": p_inf,
        "mass_pde": mass_pde,
        "mass_inside_infinite": mass_inside_inf,
        "domain_tail_leakage": tail_leakage,
        "interior_l2_err": l2_interior,
    }


def two_phase_flux_continuity_1d(
    nx: int = 160,
    d_dense: float = 0.12,
    d_dilute: float = 1.40,
    delta_u_kbt: float = 1.6,
    dt: float = 0.25,
    n_steps: int = 400,
) -> dict[str, object]:
    """Implicit conservative finite-volume two-phase Fokker-Planck preserving flux -D exp(-U) d(p exp(U))/dx.

    At equilibrium, flux J -> 0 everywhere AND p_dense / p_dilute -> exp(+delta_u_kbt) exact partition ratio!
    """
    x = np.linspace(-3.0, 3.0, nx)
    dx = float(x[1] - x[0])

    u_x = -0.5 * delta_u_kbt * (1.0 - np.tanh(x / 0.22))
    d_x = d_dilute + 0.5 * (d_dense - d_dilute) * (1.0 - np.tanh(x / 0.22))

    # Interface conductances c_{i+1/2} for flux J_{i+1/2} = -c_{i+1/2} * (a_{i+1} - a_i) / dx, where a = p * exp(U)
    d_half = 2.0 * d_x[:-1] * d_x[1:] / (d_x[:-1] + d_x[1:])
    exp_u = np.exp(u_x)
    exp_neg_u_half = 0.5 * (np.exp(-u_x[:-1]) + np.exp(-u_x[1:]))
    cond = d_half * exp_neg_u_half / (dx * dx)

    # Implicit backward-Euler banded matrix M p^{n+1} = p^n (unconditionally stable for any dt!)
    ab = np.zeros((3, nx), dtype=np.float64)
    diag = np.ones(nx, dtype=np.float64)
    diag[:-1] += dt * cond * exp_u[:-1]
    diag[1:] += dt * cond * exp_u[1:]
    ab[1, :] = diag
    # Upper diag: row i, col i+1 -> entry -dt * cond[i] * exp_u[i+1] at ab[0, i+1]
    ab[0, 1:] = -dt * cond * exp_u[1:]
    # Lower diag: row i+1, col i -> entry -dt * cond[i] * exp_u[i] at ab[2, i]
    ab[2, :-1] = -dt * cond * exp_u[:-1]

    p = np.full(nx, 1.0 / (x[-1] - x[0]), dtype=np.float64)
    p /= float(np.sum(p) * dx)

    for _ in range(n_steps):
        p = solve_banded((1, 1), ab, p)

    activity_final = p * exp_u
    flux_final = -d_half * exp_neg_u_half * (activity_final[1:] - activity_final[:-1]) / dx
    k_sim = float(np.mean(p[x < -1.0]) / np.mean(p[x > 1.0]))
    k_boltz = math.exp(delta_u_kbt)
    return {
        "x": x,
        "p_final": p,
        "d_profile": d_x,
        "u_kbt": u_x,
        "max_residual_flux": float(np.max(np.abs(flux_final))),
        "partition_K_simulated": k_sim,
        "partition_K_boltzmann": k_boltz,
        "partition_rel_err": abs(k_sim - k_boltz) / k_boltz,
        "total_mass": float(np.sum(p) * dx),
    }


def separate_droplet_com_from_internal_tracer(
    n_steps: int = 80,
    dt: float = 0.05,
    d_droplet_com: float = 0.04,
    d_internal: float = 0.35,
    seed: int = 91,
) -> dict[str, object]:
    """Simulate a merging/drifting droplet COM and internal confined molecule trajectories explicitly."""
    rng = np.random.default_rng(seed)
    n_mol = 64
    r_drop = np.zeros((n_steps + 1, 3), dtype=np.float64)
    r_drop[1:] = np.cumsum(rng.normal(0.0, math.sqrt(2.0 * d_droplet_com * dt), size=(n_steps, 3)), axis=0)

    rel = np.zeros((n_steps + 1, n_mol, 3), dtype=np.float64)
    rad_drop = 1.6
    for t in range(n_steps):
        nxt = rel[t] + rng.normal(0.0, math.sqrt(2.0 * d_internal * dt), size=(n_mol, 3))
        # Elastic radial droplet confinement
        norms = np.linalg.norm(nxt, axis=1, keepdims=True)
        too_far = norms > rad_drop
        nxt = np.where(too_far, nxt * (rad_drop / np.maximum(norms, 1e-12)) * 0.96, nxt)
        rel[t + 1] = nxt

    lab_frame = rel + r_drop[:, None, :]
    msd_com = float(np.mean(np.sum((r_drop[-1] - r_drop[0]) ** 2)))
    msd_lab = float(np.mean(np.sum((lab_frame[-1] - lab_frame[0]) ** 2, axis=1)))
    msd_internal = float(np.mean(np.sum((rel[-1] - rel[0]) ** 2, axis=1)))
    return {
        "droplet_com_msd_end": msd_com,
        "lab_frame_apparent_msd": msd_lab,
        "internal_com_subtracted_msd": msd_internal,
        "droplet_com_path": r_drop,
        "internal_paths_sample": rel[:, :12, :],
    }
