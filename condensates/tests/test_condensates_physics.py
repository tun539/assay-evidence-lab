"""Rigorous physical, conservation, convergence & analytical-parity test suite for condensates/."""
from __future__ import annotations

import math
import unittest
import numpy as np

from condensates.brownian_fp import (
    free_brownian_ensemble,
    gaussian_propagator,
    fokker_planck_1d_crank_nicolson,
    two_phase_flux_continuity_1d,
    separate_droplet_com_from_internal_tracer,
)
from condensates.flory_huggins_ch import (
    flory_huggins_energy,
    solve_flory_huggins_binodal,
    cahn_hilliard_2d_fft,
    cahn_hilliard_3d_fft,
)
from condensates.nucleolus_biogenesis import (
    evaluate_engulfment_hierarchy,
    simulate_nucleolus_biogenesis,
)
from condensates.optics_phasor_rheology import (
    simulate_droplet_optical_phantom,
    compute_phasor_coordinates,
    radial_ph_profile,
    maxwell_moduli,
    fit_maxwell_spectrum,
    fusion_aspect_ratio_relaxation,
)


class CondensatesPhysicsTests(unittest.TestCase):
    def test_free_brownian_4096_within_4_se_all_dimensions(self) -> None:
        # Exact Master Prompt Milestone C check: N=4,096 walkers, fixed seed=202511, sigma_loc=0, blur=1, d=1,2,3
        for d in (1, 2, 3):
            res = free_brownian_ensemble(n_particles=4096, d=d, diff_coeff=0.5, dt=0.02, n_steps=50, seed=202511)
            self.assertTrue(res["within_4_se"], f"d={d} rel_err={res['rel_error']} > 4*SE={4*res['analytical_rel_se']}")
        # Verify propagator normalization integral == 1
        r = np.linspace(-8.0, 8.0, 4001)
        dx = float(r[1] - r[0])
        p1 = gaussian_propagator(r, t=1.2, d=1, diff_coeff=0.5)
        self.assertAlmostEqual(float(np.sum(p1) * dx), 1.0, places=5)
        # 2D & 3D radial shell normalization
        rad = np.linspace(0.0, 12.0, 6000)
        dr = float(rad[1] - rad[0])
        p2 = gaussian_propagator(rad, t=1.2, d=2, diff_coeff=0.5)
        p3 = gaussian_propagator(rad, t=1.2, d=3, diff_coeff=0.5)
        self.assertAlmostEqual(float(np.sum(2.0 * math.pi * rad * p2) * dr), 1.0, places=4)
        self.assertAlmostEqual(float(np.sum(4.0 * math.pi * rad * rad * p3) * dr), 1.0, places=4)

    def test_fokker_planck_drift_tail_and_two_phase_continuity(self) -> None:
        fp_wide = fokker_planck_1d_crank_nicolson(x_min=-8.0, x_max=8.0, nx=321, t_total=1.2, n_steps=160, bc="no_flux")
        self.assertAlmostEqual(fp_wide["mass_pde"], 1.0, places=3)
        self.assertLess(fp_wide["domain_tail_leakage"], 1e-4)
        self.assertLess(fp_wide["interior_l2_err"], 0.015)

        fp_narrow = fokker_planck_1d_crank_nicolson(x_min=-2.2, x_max=2.2, nx=89, t_total=2.0, n_steps=200, bc="absorbing")
        self.assertGreater(fp_narrow["domain_tail_leakage"], 0.05)

        tp = two_phase_flux_continuity_1d(nx=160, d_dense=0.12, d_dilute=1.40, delta_u_kbt=1.6, dt=0.25, n_steps=400)
        self.assertLess(tp["partition_rel_err"], 0.02)
        self.assertLess(tp["max_residual_flux"], 1e-4)
        self.assertAlmostEqual(tp["total_mass"], 1.0, places=4)

        com = separate_droplet_com_from_internal_tracer()
        self.assertLess(com["internal_com_subtracted_msd"], com["lab_frame_apparent_msd"])

    def test_flory_huggins_and_cahn_hilliard_mass_energy_convergence(self) -> None:
        thermo = solve_flory_huggins_binodal(chi=1.25, n_p=20.0, phi_bar=0.24)
        self.assertTrue(thermo["two_phase"] and thermo["in_binodal"] and thermo["in_spinodal"])
        pa, pb = thermo["binodal"]
        f_a, mu_a, _ = flory_huggins_energy(pa, 1.25, 20.0)
        f_b, mu_b, _ = flory_huggins_energy(pb, 1.25, 20.0)
        self.assertAlmostEqual(float(mu_a), float(mu_b), places=9)
        self.assertAlmostEqual(float(pa * mu_a - f_a), float(pb * mu_b - f_b), places=9)

        ch2 = cahn_hilliard_2d_fft(nx=48, ny=48, chi=1.25, n_p=20.0, phi_bar=0.24, dt=0.05, n_steps=120, seed=202511)
        self.assertLess(ch2["max_mass_drift"], 1e-6)
        self.assertTrue(ch2["energy_monotone_decay"])
        self.assertLess(ch2["free_energy_final"], ch2["free_energy_initial"])

        ch3 = cahn_hilliard_3d_fft(n=20, chi=1.25, n_p=20.0, phi_bar=0.24, dt=0.05, n_steps=50, seed=202511)
        self.assertLess(ch3["max_mass_drift"], 1e-6)
        self.assertTrue(ch3["energy_decreased"])

    def test_nucleolus_biogenesis_and_actd_shutoff(self) -> None:
        eng = evaluate_engulfment_hierarchy()
        self.assertTrue(eng["concentric_fc_dfc_gc_stable"])
        passive = simulate_nucleolus_biogenesis(mode="passive_conserved", n_steps=90)
        active = simulate_nucleolus_biogenesis(mode="active_rRNA_source", n_steps=90)
        actd = simulate_nucleolus_biogenesis(mode="active_rRNA_source", n_steps=120, shutoff_step=60)
        self.assertLess(passive["mass_budget_balance_err"], 1e-3)
        self.assertLess(active["mass_budget_balance_err"], 0.05)
        self.assertGreater(active["radius_trajectory_um"][-1][1], passive["radius_trajectory_um"][-1][1])
        self.assertLess(actd["mass_final"], active["mass_final"])

    def test_phantom_phasor_linear_mixing_and_maxwell_crossover(self) -> None:
        ph = simulate_droplet_optical_phantom()
        self.assertGreater(ph["dice"], 0.80)
        self.assertGreaterEqual(ph["border_clipped_flagged"], 1)

        # Phasor linear mixing theorem: 2-component mix sits identically on chord connecting pure states
        theta = np.linspace(0.0, 2.0 * math.pi, 128, endpoint=False)
        spec_a = np.exp(-0.5 * ((theta - 1.1) / 0.35) ** 2)
        spec_b = np.exp(-0.5 * ((theta - 3.6) / 0.45) ** 2)
        g_a, s_a = compute_phasor_coordinates(spec_a, theta)
        g_b, s_b = compute_phasor_coordinates(spec_b, theta)
        f_mix = float(0.35 * np.sum(spec_a) / (0.35 * np.sum(spec_a) + 0.65 * np.sum(spec_b)))
        g_m, s_m = compute_phasor_coordinates(0.35 * spec_a + 0.65 * spec_b, theta)
        self.assertAlmostEqual(float(g_m), float(f_mix * g_a + (1.0 - f_mix) * g_b), places=10)
        self.assertAlmostEqual(float(s_m), float(f_mix * s_a + (1.0 - f_mix) * s_b), places=10)

        prof = radial_ph_profile()
        self.assertGreater(prof["edge_bias_at_r1"], 0.05)

        omega = np.logspace(-2, 2, 41)
        gp, gdp = maxwell_moduli(omega, g0_pa=180.0, tau_m_s=2.4)
        fit = fit_maxwell_spectrum(omega, gp, gdp)
        self.assertAlmostEqual(fit["tau_M_s"], 2.4, places=5)
        self.assertAlmostEqual(fit["G0_Pa"], 180.0, places=4)
        self.assertLess(fit["crossover_equality_diff_Pa"], 1e-10)

        fus = fusion_aspect_ratio_relaxation(np.linspace(0.0, 20.0, 21))
        self.assertAlmostEqual(fus["tau_fusion_s"], 1.9 * 1.4 * 3.0, places=3)


if __name__ == "__main__":
    unittest.main()
