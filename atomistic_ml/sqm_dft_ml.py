"""Semi-Empirical Quantum Mechanics (EHM-ML / DFTBML / NN-xTB), Delta-Learning (AIQM / DelFTa),
and Kohn-Sham Electron Density Projection (DeepDFT / SPAHM-RHO) from Eipgen pillars.
"""
from __future__ import annotations

import math
import numpy as np
from atomistic_ml.descriptors import compute_acsf


class MLExtendedHuckel:
    """Environment-modulated Extended Huckel tight-binding Hamiltonian H_ij(r_ij, local env)."""

    def __init__(self, k_wh: float = 1.75) -> None:
        self.k_wh = float(k_wh)
        # Valence ionization energies (negative eV scale) for H(1), C(6), N(7), O(8)
        self.h_diag_base = {1: -13.6, 6: -16.8, 7: -20.5, 8: -24.8}
        self.zeta_map = {1: 1.30, 6: 1.625, 7: 1.95, 8: 2.275}
        self.w_shift = np.array([-0.08, 0.05, 0.03, -0.02, 0.04, -0.03, 0.02, -0.01])

    def build_hamiltonian_and_overlap(
        self,
        positions: np.ndarray,
        atomic_numbers: np.ndarray,
        ml_env_scale: float = 1.0,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        pos = np.asarray(positions, dtype=np.float64)
        z = np.asarray(atomic_numbers, dtype=np.int64)
        n = pos.shape[0]
        acsf = compute_acsf(pos, r_cut=4.8)[:, :8]
        env_shift = ml_env_scale * (acsf @ self.w_shift)

        h_ii = np.array([self.h_diag_base.get(int(zi), -15.0) for zi in z], dtype=np.float64) + env_shift
        zetas = np.array([self.zeta_map.get(int(zi), 1.5) for zi in z], dtype=np.float64)

        dmat = np.linalg.norm(pos[None, :, :] - pos[:, None, :], axis=-1)
        z_bar = 0.5 * (zetas[:, None] + zetas[None, :])
        # Smooth Slater s-type overlap S_ij = (1 + u + u^2/3) exp(-u)
        u = z_bar * dmat * 1.15
        s_mat = (1.0 + u + (u * u) / 3.0) * np.exp(-u)
        np.fill_diagonal(s_mat, 1.0)

        h_mat = np.diag(h_ii)
        mask_off = ~np.eye(n, dtype=bool)
        h_mean = 0.5 * (h_ii[:, None] + h_ii[None, :])
        h_mat[mask_off] = self.k_wh * h_mean[mask_off] * s_mat[mask_off]

        # Generalized eigenvalue problem H C = S C eps via symmetric Lowdin orthogonalization
        evals_s, evecs_s = np.linalg.eigh(s_mat)
        s_inv_half = (evecs_s / np.sqrt(np.maximum(evals_s, 1e-8))[None, :]) @ evecs_s.T
        h_ortho = s_inv_half @ h_mat @ s_inv_half
        eps, _ = np.linalg.eigh(0.5 * (h_ortho + h_ortho.T))
        return h_mat, s_mat, eps

    def electronic_energy(self, positions: np.ndarray, atomic_numbers: np.ndarray, n_electrons: int) -> dict[str, float]:
        _, _, eps = self.build_hamiltonian_and_overlap(positions, atomic_numbers)
        n_occ = max(1, n_electrons // 2)
        e_elec = 2.0 * float(np.sum(eps[:n_occ]))
        gap = float(eps[n_occ] - eps[n_occ - 1]) if eps.size > n_occ else 0.0
        return {"e_elec_ev": e_elec, "homo_lumo_gap_ev": gap, "n_occ_orbitals": float(n_occ)}


class DeltaLearningCorrector:
    """Delta-ML baseline residual predictor E_tot = E_SQM + Delta_Ridge(ACSF) with Mahalanobis OOD check."""

    def __init__(self, reg: float = 1e-2) -> None:
        self.reg = float(reg)
        self.weights: np.ndarray | None = None
        self.bias: float = 0.0
        self.feat_mean: np.ndarray | None = None
        self.inv_cov: np.ndarray | None = None

    def _featurize(self, frames: list[np.ndarray]) -> np.ndarray:
        return np.vstack([np.mean(compute_acsf(f, r_cut=5.0), axis=0) for f in frames])

    def fit(self, frames: list[np.ndarray], sqm_energies: np.ndarray, dft_energies: np.ndarray) -> "DeltaLearningCorrector":
        x = self._featurize(frames)
        delta_y = np.asarray(dft_energies, dtype=np.float64) - np.asarray(sqm_energies, dtype=np.float64)
        self.feat_mean = np.mean(x, axis=0)
        xc = x - self.feat_mean
        cov = (xc.T @ xc) / max(1, x.shape[0] - 1) + 1e-3 * np.eye(x.shape[1])
        self.inv_cov = np.linalg.inv(cov)

        self.bias = float(np.mean(delta_y))
        yc = delta_y - self.bias
        gram = xc.T @ xc + self.reg * np.eye(xc.shape[1])
        self.weights = np.linalg.solve(gram, xc.T @ yc)
        return self

    def predict(self, frames: list[np.ndarray], sqm_energies: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        assert self.weights is not None and self.feat_mean is not None and self.inv_cov is not None
        x = self._featurize(frames)
        xc = x - self.feat_mean
        delta_pred = self.bias + xc @ self.weights
        mahal = np.sqrt(np.maximum(0.0, np.sum((xc @ self.inv_cov) * xc, axis=1)))
        return np.asarray(sqm_energies, dtype=np.float64) + delta_pred, mahal


class AtomCenteredElectronDensityModel:
    """DeepDFT / SPAHM-RHO atom-centered s-type Gaussian electron density decomposition verifying int n(r) dV = N_e."""

    def __init__(self, exponents: tuple[float, ...] = (0.35, 1.15, 3.8)) -> None:
        self.exponents = np.asarray(exponents, dtype=np.float64)
        # Analytical 3D normalization constants for exp(-alpha * r^2): (alpha/pi)^(3/2)
        self.norms = np.power(self.exponents / math.pi, 1.5)

    def fit_weights_to_grid(
        self,
        atom_positions: np.ndarray,
        grid_points: np.ndarray,
        target_density: np.ndarray,
        d_vol: float,
        total_electrons: float,
    ) -> dict[str, object]:
        pos = np.asarray(atom_positions, dtype=np.float64)
        pts = np.asarray(grid_points, dtype=np.float64)  # (G, 3)
        y = np.asarray(target_density, dtype=np.float64).ravel()

        # Construct normalized atom-centered Gaussian basis matrix Phi: each column integrates to 1.0 over R^3
        d2 = np.sum((pts[:, None, :] - pos[None, :, :]) ** 2, axis=-1)  # (G, N_atom)
        cols = []
        for k, alpha in enumerate(self.exponents):
            cols.append(self.norms[k] * np.exp(-alpha * d2))
        phi = np.hstack(cols)  # (G, N_atom * K)

        # Ridge regression + exact charge-conservation renormalization
        gram = phi.T @ phi + 1e-6 * np.eye(phi.shape[1])
        coef = np.linalg.solve(gram, phi.T @ y)
        pred = np.maximum(0.0, phi @ coef)
        integral_pred = float(np.sum(pred) * d_vol)
        if integral_pred > 1e-12:
            scale = total_electrons / integral_pred
            coef *= scale
            pred *= scale
            integral_pred = float(np.sum(pred) * d_vol)

        rmse = float(np.sqrt(np.mean((pred - y) ** 2)))
        return {
            "coefficients": coef,
            "predicted_density": pred,
            "rmse_e_bohr3": rmse,
            "integrated_electrons": integral_pred,
        }
