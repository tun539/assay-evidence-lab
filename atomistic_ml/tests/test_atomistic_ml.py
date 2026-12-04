"""Comprehensive unit test suite for atomistic_ml (Eipgen 147+ repo mirror, O(N) cell lists,
SO(3)/E(3) equivariance, exact analytical forces vs central FD, NVE energy conservation, SQM/CG/EMLE).
"""
from __future__ import annotations

import math
import unittest
import numpy as np

from atomistic_ml.catalog import load_eipgen_catalog, summarize_catalog
from atomistic_ml.neighbors import (
    build_neighbors_bruteforce,
    build_neighbors_cell_list,
    VerletNeighborCache,
)
from atomistic_ml.descriptors import (
    compute_acsf,
    compute_torchani_aev,
    compute_soap_power_spectrum,
    compute_wigner_bispectrum,
    compute_deepmd_descriptor,
    KernelGapRegressor,
)
from atomistic_ml.equivariant_gnn import (
    SchNetBlock,
    DirectionalBesselBlock,
    PaiNNBlock,
    MACETensorBlock,
    verify_force_conservation,
    velocity_verlet_nve,
)
from atomistic_ml.sqm_dft_ml import MLExtendedHuckel, DeltaLearningCorrector, AtomCenteredElectronDensityModel
from atomistic_ml.coarse_grained_sampling import CGNetForceMatcher, StickerSpacerAICG, TicaAutoencoderCV, VariationalEnhancedSampler
from atomistic_ml.qmmm_embedding import PolarizableEMLEmbedding


def _random_so3(seed: int = 7) -> np.ndarray:
    rng = np.random.default_rng(seed)
    q, r = np.linalg.qr(rng.normal(size=(3, 3)))
    if np.linalg.det(q) < 0:
        q[:, 0] *= -1.0
    return q


def _water_dimer_coords() -> tuple[np.ndarray, np.ndarray]:
    pos = np.array(
        [
            [0.000, 0.000, 0.000],     # O1
            [0.957, 0.000, 0.000],     # H1a
            [-0.240, 0.926, 0.000],    # H1b
            [2.850, 0.120, -0.050],    # O2
            [3.220, -0.760, 0.180],    # H2a
            [3.280, 0.720, 0.560],     # H2b
        ],
        dtype=np.float64,
    )
    z = np.array([8, 1, 1, 8, 1, 1], dtype=np.int64)
    return pos, z


class AtomisticMLTests(unittest.TestCase):
    def test_eipgen_catalog_zero_omission(self) -> None:
        entries = load_eipgen_catalog()
        summary = summarize_catalog(entries)
        self.assertGreaterEqual(len(entries), 140)
        for sec in (
            "Quantum Chemistry Method",
            "Force Field Method",
            "Semi-Empirical Quantum Mechanical Method",
            "Coarse-Grained Method",
            "Enhanced Sampling Method",
            "QM/MM Model",
        ):
            self.assertIn(sec, summary["sections"])
            self.assertGreaterEqual(summary["sections"][sec], 2)

    def test_cell_list_and_verlet_cache_match_bruteforce_exactly(self) -> None:
        rng = np.random.default_rng(19)
        box = np.array([22.0, 22.0, 22.0], dtype=np.float64)
        pos = rng.uniform(0.0, 22.0, size=(240, 3))
        bf = build_neighbors_bruteforce(pos, 4.1, box)
        cl = build_neighbors_cell_list(pos, 4.1, box)
        self.assertEqual(bf.src.size, cl.src.size)
        pairs_bf = set(zip(bf.src.tolist(), bf.dst.tolist()))
        pairs_cl = set(zip(cl.src.tolist(), cl.dst.tolist()))
        self.assertEqual(pairs_bf, pairs_cl)

        cache = VerletNeighborCache(r_cut=4.1, r_skin=0.9, box=box)
        res1 = cache.query(pos)
        res2 = cache.query(pos + rng.uniform(-0.08, 0.08, size=pos.shape))
        self.assertEqual(cache.rebuilds, 1)
        bf2 = build_neighbors_bruteforce(pos + 0, 4.1, box)
        self.assertEqual(set(zip(res1.src.tolist(), res1.dst.tolist())), set(zip(bf2.src.tolist(), bf2.dst.tolist())))
        self.assertGreater(res2.src.size, 0)

    def test_descriptors_strict_e3_invariance(self) -> None:
        pos, z = _water_dimer_coords()
        rot = _random_so3(101)
        shift = np.array([12.3, -4.7, 9.1], dtype=np.float64)
        pos_rot = pos @ rot.T + shift[None, :]
        # Include reflection as well -> O(3) invariance!
        pos_ref = -(pos @ rot.T) + shift[None, :]

        for fn in (compute_acsf, compute_soap_power_spectrum, compute_wigner_bispectrum, compute_deepmd_descriptor):
            d0 = fn(pos)
            d1 = fn(pos_rot)
            d2 = fn(pos_ref)
            self.assertLess(float(np.max(np.abs(d0 - d1))), 1e-11, f"{fn.__name__} rotation invariance failed")
            self.assertLess(float(np.max(np.abs(d0 - d2))), 1e-11, f"{fn.__name__} parity invariance failed")

        a0 = compute_torchani_aev(pos, z)
        a1 = compute_torchani_aev(pos_rot, z)
        self.assertLess(float(np.max(np.abs(a0 - a1))), 1e-11)

    def test_equivariance_and_analytical_forces_match_central_fd(self) -> None:
        pos, z = _water_dimer_coords()
        rot = _random_so3(31)
        pos_rot = pos @ rot.T + np.array([-3.0, 2.5, 4.0])

        for cls in (SchNetBlock, DirectionalBesselBlock, PaiNNBlock, MACETensorBlock):
            model = cls()
            chk = verify_force_conservation(model, pos, z, h=1e-4)
            self.assertLess(chk["max_abs_err_h"], 2e-7, f"{cls.__name__} FD mismatch: {chk}")
            self.assertLess(chk["max_abs_err_half_h"], 5e-8, f"{cls.__name__} h/2 mismatch: {chk}")
            self.assertGreater(chk["step_halving_ratio"], 3.5, f"{cls.__name__} O(h^2) ratio failed: {chk}")
            self.assertLess(chk["net_force_momentum_norm"], 1e-12)

            e0, f0 = model.forward_and_forces(pos, z)
            e1, f1 = model.forward_and_forces(pos_rot, z)
            self.assertAlmostEqual(e0, e1, places=10)
            self.assertLess(float(np.max(np.abs(f1 - (f0 @ rot.T)))), 1e-10)

        # PaiNN internal vector channels transform as R * v
        painn = PaiNNBlock()
        _, _, s0, v0 = painn.forward_and_features(pos, z)
        _, _, s1, v1 = painn.forward_and_features(pos_rot, z)
        self.assertLess(float(np.max(np.abs(s1 - s0))), 1e-11)
        v0_rot = np.einsum("ab,nbf->naf", rot, v0)
        self.assertLess(float(np.max(np.abs(v1 - v0_rot))), 1e-11)

        # NVE Velocity Verlet conserves Hamiltonian
        nve = velocity_verlet_nve(MACETensorBlock(), pos, dt=0.005, n_steps=160, species=z)
        self.assertLess(nve["max_energy_drift"], 1e-4)

    def test_kernel_gap_sqm_cg_sampling_and_emle(self) -> None:
        # 1. Kernel GAP
        rng = np.random.default_rng(77)
        base, _ = _water_dimer_coords()
        frames = [base + rng.normal(0.0, 0.08, size=base.shape) for _ in range(18)]
        mace = MACETensorBlock()
        e_ref = np.array([mace.forward_and_forces(fr)[0] for fr in frames])
        gap = KernelGapRegressor(zeta=4, reg=1e-5).fit(frames[:14], e_ref[:14])
        pred = gap.predict(frames[14:])
        self.assertEqual(pred.shape, (4,))
        self.assertTrue(np.all(np.isfinite(pred)))

        # 2. SQM Huckel + Delta-learning
        ehm = MLExtendedHuckel()
        pos, z = _water_dimer_coords()
        dimer_e = ehm.electronic_energy(pos, z, n_electrons=6)
        self.assertGreater(dimer_e["homo_lumo_gap_ev"], 2.0)

        dl = DeltaLearningCorrector().fit(frames[:14], e_ref[:14] * 0.9, e_ref[:14])
        p_tot, mahal = dl.predict(frames[14:], e_ref[14:] * 0.9)
        self.assertLess(float(np.mean(np.abs(p_tot - e_ref[14:]))), 0.15)
        self.assertTrue(np.all(mahal >= 0.0))

        # 3. DeepDFT density integral conservation
        g_lin = np.linspace(-2.5, 4.5, 16)
        gx, gy, gz = np.meshgrid(g_lin, g_lin, g_lin, indexing="ij")
        pts = np.stack([gx.ravel(), gy.ravel(), gz.ravel()], axis=1)
        dvol = float(g_lin[1] - g_lin[0]) ** 3
        rho_fake = np.exp(-0.5 * np.sum(pts * pts, axis=1)) + np.exp(-0.7 * np.sum((pts - np.array([1.0, 0.0, 0.0])) ** 2, axis=1))
        rho_fake *= 10.0 / (float(np.sum(rho_fake)) * dvol)
        dens_fit = AtomCenteredElectronDensityModel().fit_weights_to_grid(pos[:3], pts, rho_fake, dvol, 10.0)
        self.assertAlmostEqual(dens_fit["integrated_electrons"], 10.0, places=6)

        # 4. CGnet, AICG, TICA, VES
        r_d = np.linspace(2.6, 10.5, 50)
        u_true = 0.45 * np.maximum(0.0, 3.2 - r_d) ** 4 + 1.5 * np.exp(-((r_d - 4.8) / 1.2) ** 2) - 2.2 * np.exp(-((r_d - 6.2) / 1.4) ** 2)
        f_true = -np.gradient(u_true, r_d)
        cg = CGNetForceMatcher(r_min_prior=3.0, k_prior=0.5)
        rmse = cg.fit_dimer_force_matching(r_d, f_true, reg=1e-5)
        self.assertLess(rmse, 0.02)

        aicg = StickerSpacerAICG(n_beads_per_chain=8, sticker_indices=(1, 4, 6))
        cg_coords = rng.normal(0.0, 6.0, size=(16, 3))
        self.assertIn("e_total", aicg.total_energy_and_beta_fraction(cg_coords))

        traj = np.column_stack([np.sin(np.linspace(0, 6 * math.pi, 120)), np.cos(np.linspace(0, 6 * math.pi, 120)), 0.1 * rng.normal(size=120)])
        cv = TicaAutoencoderCV(lag=2, n_components=2).fit(traj).transform(traj)
        self.assertEqual(cv.shape, (120, 2))

        ves = VariationalEnhancedSampler(cv_min=-1.6, cv_max=1.6, n_basis=10, beta=1.0)
        v_res = ves.optimize_on_double_well(lambda s: 2.0 * (s ** 2 - 1.0) ** 2, n_iters=220, lr=0.75)
        self.assertLess(v_res["flatness_ratio_end"], v_res["flatness_ratio_start"])
        self.assertLess(v_res["pmf_rmse"], 0.25)

        # 5. Polarizable EMLE QM/MM
        emle = PolarizableEMLEmbedding()
        res_emle = emle.evaluate(
            qm_positions=pos[:3],
            qm_core_charges=np.array([6.0, 1.0, 1.0]),
            qm_valence_charges=np.array([-6.72, -0.64, -0.64]),
            qm_polarizabilities=np.array([0.85, 0.35, 0.35]),
            mm_positions=pos[3:],
            mm_charges=np.array([-0.834, 0.417, 0.417]),
        )
        self.assertLess(res_emle["e_polarization_ev"], 0.0)
        self.assertGreater(res_emle["dipole_total_debye"], 0.5)


if __name__ == "__main__":
    unittest.main()
