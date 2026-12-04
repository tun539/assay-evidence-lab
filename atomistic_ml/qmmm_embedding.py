"""Electrostatic & Polarizable Multipole ML/MM Embedding (cf. EMLE / FieldSchNet / FieldMACE)."""
from __future__ import annotations

import numpy as np


K_COULOMB_EV_A = 14.39964547842567


class PolarizableEMLEmbedding:
    """Core-charge + valence Thole-damped inducible dipole EMLE ML/MM embedding energy & dipole moment."""

    def __init__(self, damp_a: float = 2.13) -> None:
        self.damp_a = float(damp_a)

    def evaluate(
        self,
        qm_positions: np.ndarray,
        qm_core_charges: np.ndarray,
        qm_valence_charges: np.ndarray,
        qm_polarizabilities: np.ndarray,
        mm_positions: np.ndarray,
        mm_charges: np.ndarray,
    ) -> dict[str, object]:
        r_qm = np.asarray(qm_positions, dtype=np.float64)
        r_mm = np.asarray(mm_positions, dtype=np.float64)
        q_tot = np.asarray(qm_core_charges, dtype=np.float64) + np.asarray(qm_valence_charges, dtype=np.float64)
        q_mm = np.asarray(mm_charges, dtype=np.float64)
        alpha = np.asarray(qm_polarizabilities, dtype=np.float64)

        # Pairwise vectors r_qm - r_mm : (N_qm, N_mm, 3)
        diff = r_qm[:, None, :] - r_mm[None, :, :]
        dist = np.maximum(np.linalg.norm(diff, axis=-1), 1e-8)

        # Electrostatic potential V_MM and external electric field E_MM at QM sites
        v_mm = K_COULOMB_EV_A * np.sum(q_mm[None, :] / dist, axis=1)
        e_static = float(np.sum(q_tot * v_mm))

        # Field E = sum_j q_j (r_i - r_j) / r_ij^3
        u_sc = dist / 1.4
        thole_damp = 1.0 - (1.0 + u_sc + 0.5 * u_sc * u_sc) * np.exp(-self.damp_a * u_sc)
        e_field = K_COULOMB_EV_A * np.sum(
            (q_mm[None, :, None] * diff / (dist[:, :, None] ** 3)) * thole_damp[:, :, None],
            axis=1,
        )  # (N_qm, 3)

        # Linear induced dipole mu_i = alpha_i * E_i (in e*Angstrom) -> E_pol = -1/2 sum alpha |E|^2 / K_COULOMB
        mu_ind = (alpha[:, None] / K_COULOMB_EV_A) * e_field
        e_pol = -0.5 * float(np.sum(mu_ind * e_field))

        # Total embedding energy and permanent + induced molecular dipole
        center = np.mean(r_qm, axis=0)
        mu_perm = np.sum(q_tot[:, None] * (r_qm - center[None, :]), axis=0)
        mu_tot = mu_perm + np.sum(mu_ind, axis=0)
        return {
            "e_static_ev": e_static,
            "e_polarization_ev": e_pol,
            "e_embedding_total_ev": e_static + e_pol,
            "electric_field_max_v_per_a": float(np.max(np.linalg.norm(e_field, axis=1))),
            "dipole_permanent_eA": mu_perm,
            "dipole_induced_eA": np.sum(mu_ind, axis=0),
            "dipole_total_debye": float(np.linalg.norm(mu_tot) * 4.80320425),
        }
