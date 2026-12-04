"""Condensates, Multiscale Imaging, Active Biogenesis, and Viscoelastic Rheology Python Package.

Implements verified vectorized PDE, SDE, optical phantom, FLIM phasor, and microrheology solvers
corresponding to Jing Xue et al. (Commun. Chem. 8, 370, 2025) and primary literature anchors.
"""
from __future__ import annotations

from condensates.brownian_fp import (
    free_brownian_ensemble,
    gaussian_propagator,
    fokker_planck_1d_crank_nicolson,
    two_phase_flux_continuity_1d,
    separate_droplet_com_from_internal_tracer,
)
from condensates.flory_huggins_ch import (
    flory_huggins_energy,
    flory_huggins_spinodal,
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

__all__ = [
    "free_brownian_ensemble",
    "gaussian_propagator",
    "fokker_planck_1d_crank_nicolson",
    "two_phase_flux_continuity_1d",
    "separate_droplet_com_from_internal_tracer",
    "flory_huggins_energy",
    "flory_huggins_spinodal",
    "solve_flory_huggins_binodal",
    "cahn_hilliard_2d_fft",
    "cahn_hilliard_3d_fft",
    "evaluate_engulfment_hierarchy",
    "simulate_nucleolus_biogenesis",
    "simulate_droplet_optical_phantom",
    "compute_phasor_coordinates",
    "radial_ph_profile",
    "maxwell_moduli",
    "fit_maxwell_spectrum",
    "fusion_aspect_ratio_relaxation",
]
