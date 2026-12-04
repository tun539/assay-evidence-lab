"""Coarse-Grained ML Force Fields (CGnet / AICG fibrogenesis) & Enhanced Sampling (mlcolvar / VES-NN)."""
from __future__ import annotations

import numpy as np


class CGNetForceMatcher:
    """Variational bottom-up force matching minimizing E[||F_CG(R; w) + grad U_prior(R) - F_map||^2]."""

    def __init__(self, r_min_prior: float = 3.2, k_prior: float = 2.0) -> None:
        self.r_min_prior = float(r_min_prior)
        self.k_prior = float(k_prior)
        self.centers = np.linspace(2.2, 11.2, 22)
        self.width = 0.75
        self.weights = np.zeros(self.centers.size, dtype=np.float64)

    def _prior_energy_and_force(self, r: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        u = np.maximum(0.0, self.r_min_prior - r)
        e = 0.5 * self.k_prior * (u ** 4)
        f_mag = 2.0 * self.k_prior * (u ** 3)  # dE_prior/dr is negative -> -dE/dr positive repulsive
        return e, f_mag

    def _basis_and_deriv(self, r: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        dr = r[:, None] - self.centers[None, :]
        phi = np.exp(-0.5 * (dr / self.width) ** 2)
        dphi = -(dr / (self.width ** 2)) * phi
        return phi, dphi

    def fit_dimer_force_matching(
        self,
        bead_distances: np.ndarray,
        mapped_radial_forces: np.ndarray,
        reg: float = 1e-3,
    ) -> float:
        r = np.asarray(bead_distances, dtype=np.float64).ravel()
        f_tot = np.asarray(mapped_radial_forces, dtype=np.float64).ravel()
        _, f_prior = self._prior_energy_and_force(r)
        # Note F = -dU/dr -> -dphi/dr * w = f_tot - f_prior
        _, dphi = self._basis_and_deriv(r)
        design = -dphi
        target = f_tot - f_prior
        gram = design.T @ design + reg * np.eye(design.shape[1])
        self.weights = np.linalg.solve(gram, design.T @ target)
        pred = f_prior + design @ self.weights
        return float(np.sqrt(np.mean((pred - f_tot) ** 2)))

    def evaluate_pmf(self, r: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        r_arr = np.asarray(r, dtype=np.float64).ravel()
        e_prior, f_prior = self._prior_energy_and_force(r_arr)
        phi, dphi = self._basis_and_deriv(r_arr)
        u = e_prior + phi @ self.weights
        u -= np.min(u)
        f = f_prior - dphi @ self.weights
        return u, f


class StickerSpacerAICG:
    """Coarse-grained IDR sticker-spacer & cross-beta amyloid fibrogenesis simulator (cf. AICG)."""

    def __init__(self, n_beads_per_chain: int = 12, sticker_indices: tuple[int, ...] = (1, 5, 9)) -> None:
        self.n_beads = int(n_beads_per_chain)
        self.sticker_mask = np.zeros(self.n_beads, dtype=bool)
        for idx in sticker_indices:
            if 0 <= idx < self.n_beads:
                self.sticker_mask[idx] = True

    def total_energy_and_beta_fraction(
        self,
        positions: np.ndarray,
        eps_sticker: float = 3.6,
        eps_spacer: float = 0.25,
    ) -> dict[str, float]:
        pos = np.asarray(positions, dtype=np.float64)
        n = pos.shape[0]
        # Bonded backbone spring within chain segments
        diffs = pos[1:] - pos[:-1]
        r_bond = np.linalg.norm(diffs, axis=1)
        e_bond = 12.0 * float(np.sum((r_bond - 3.8) ** 2))

        # Pairwise non-bonded sticker-sticker Morse-like attraction vs WCA repulsion
        disp = pos[None, :, :] - pos[:, None, :]
        dist = np.linalg.norm(disp, axis=-1)
        mask = np.triu(np.ones((n, n), dtype=bool), k=2)
        d_pair = dist[mask]
        ii, jj = np.nonzero(mask)
        st_i = self.sticker_mask[ii % self.n_beads]
        st_j = self.sticker_mask[jj % self.n_beads]
        eps = np.where(st_i & st_j, eps_sticker, eps_spacer)
        sigma = 4.6
        r6 = (sigma / np.maximum(d_pair, 2.2)) ** 6
        e_nb = float(np.sum(4.0 * eps * (r6 * r6 - r6)))
        contacts = int(np.sum((d_pair < 6.5) & (st_i & st_j)))
        return {
            "e_bond": e_bond,
            "e_nonbonded": e_nb,
            "e_total": e_bond + e_nb,
            "sticker_contacts": contacts,
        }


class TicaAutoencoderCV:
    """Data-driven Time-Lagged Independent Component Analysis (TICA) + linear/nonlinear AE CV (mlcolvar)."""

    def __init__(self, lag: int = 2, n_components: int = 2) -> None:
        self.lag = int(lag)
        self.n_components = int(n_components)
        self.mean: np.ndarray | None = None
        self.proj: np.ndarray | None = None
        self.eigenvalues: np.ndarray | None = None

    def fit(self, traj_features: np.ndarray, reg: float = 1e-4) -> "TicaAutoencoderCV":
        x = np.asarray(traj_features, dtype=np.float64)
        self.mean = np.mean(x, axis=0)
        xc = x - self.mean
        x0 = xc[:-self.lag]
        xt = xc[self.lag:]
        n_t = x0.shape[0]
        c0 = (x0.T @ x0 + xt.T @ xt) / (2.0 * n_t) + reg * np.eye(x.shape[1])
        ct = 0.5 * ((x0.T @ xt) + (xt.T @ x0)) / n_t
        # Generalized symmetric eigenproblem: ct v = lambda c0 v
        evals0, evecs0 = np.linalg.eigh(c0)
        whiten = (evecs0 / np.sqrt(np.maximum(evals0, 1e-10))[None, :]) @ evecs0.T
        m_mat = whiten @ ct @ whiten.T
        eigvals, eigvecs = np.linalg.eigh(0.5 * (m_mat + m_mat.T))
        idx = np.argsort(eigvals)[::-1][: self.n_components]
        self.eigenvalues = eigvals[idx]
        self.proj = whiten @ eigvecs[:, idx]
        return self

    def transform(self, features: np.ndarray) -> np.ndarray:
        assert self.mean is not None and self.proj is not None
        return (np.asarray(features, dtype=np.float64) - self.mean) @ self.proj


class VariationalEnhancedSampler:
    """Valsson-Parrinello Variationally Enhanced Sampling (VES) optimizing Omega[V] to flatten barriers."""

    def __init__(self, cv_min: float = -2.2, cv_max: float = 2.2, n_basis: int = 9, beta: float = 1.0) -> None:
        self.cv_min = float(cv_min)
        self.cv_max = float(cv_max)
        self.n_basis = int(n_basis)
        self.beta = float(beta)
        self.alpha = np.zeros(n_basis, dtype=np.float64)

    def _basis(self, s: np.ndarray) -> np.ndarray:
        u = 2.0 * (s - self.cv_min) / (self.cv_max - self.cv_min) - 1.0
        u = np.clip(u, -1.0, 1.0)
        cols = [np.cos(k * np.arccos(u)) for k in range(1, self.n_basis + 1)]
        return np.column_stack(cols)

    def optimize_on_double_well(
        self,
        free_energy_fn,
        n_iters: int = 180,
        lr: float = 0.75,
    ) -> dict[str, object]:
        s_grid = np.linspace(self.cv_min, self.cv_max, 240)
        ds = float(s_grid[1] - s_grid[0])
        f_true = np.asarray(free_energy_fn(s_grid), dtype=np.float64)
        f_true -= np.min(f_true)
        phi = self._basis(s_grid)
        target_p = np.full_like(s_grid, 1.0 / (self.cv_max - self.cv_min))
        omega_hist = []
        vel = np.zeros_like(self.alpha)
        span_inv = 2.0 / max(1e-8, self.cv_max - self.cv_min)

        for _ in range(n_iters):
            v_bias = phi @ self.alpha
            exponent = -self.beta * (f_true + v_bias)
            exponent -= np.max(exponent)
            unnorm_p = np.exp(exponent)
            p_bias = unnorm_p / (np.sum(unnorm_p) * ds)
            # Convex VES objective gradient scaled by orthogonal Chebyshev norm (2 / L)
            grad = -np.sum((p_bias - target_p)[:, None] * phi, axis=0) * ds * (1.0 / max(1e-8, span_inv * 0.5))
            vel = 0.80 * vel + lr * grad
            self.alpha -= vel
            omega_hist.append(float(np.max(p_bias) / max(1e-12, float(np.min(p_bias)))))

        v_final = phi @ self.alpha
        f_est = -v_final / self.beta
        f_shift = f_true - np.mean(f_true)
        fest_shift = f_est - np.mean(f_est)
        rmse = float(np.sqrt(np.mean((fest_shift - f_shift) ** 2)))
        f_rec = fest_shift + float(np.mean(f_true))
        f_rec -= np.min(f_rec)
        return {
            "s_grid": s_grid,
            "f_true": f_true,
            "f_recovered": f_rec,
            "bias_potential": v_final,
            "pmf_rmse": rmse,
            "flatness_ratio_start": omega_hist[0],
            "flatness_ratio_end": omega_hist[-1],
        }
