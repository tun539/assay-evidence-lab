"""High-performance Atomistic Machine Learning package reorganizing and accelerating
every methodological pillar curated in Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry
(MIT License, preserved in vendor/eipgen_atomistic_ml/).

Modules
-------
- catalog: Zero-omission structured taxonomy parsed from vendor/eipgen_atomistic_ml/README.md.
- neighbors: O(N) 3D linked-cell list, Verlet skin displacement cache, MIC displacement tensors & smooth cutoffs.
- descriptors: Vectorized Behler-Parrinello ACSF, TorchANI Modified AEV, SOAP/Wigner power spectrum, DeePMD local frame.
- equivariant_gnn: Vectorized SchNet, DimeNet directional Bessel, PaiNN vector-scalar, MACE body-order nu=3 with exact analytical forces F = -grad E.
- sqm_dft_ml: Machine-learned Extended Huckel Hamiltonian (EHM-ML), Delta-learning (AIQM/DelFTa), DeepDFT electron density expansion.
- coarse_grained_sampling: Variational force matching (CGnet), sticker-spacer fibrogenesis (AICG), TICA/AE collective variables (mlcolvar), VES-NN.
- qmmm_embedding: Static + polarizable multipole Thole-damped ML/MM embedding (EMLE / FieldMACE).
- optim_bench: Wall-clock throughput and memory speedup profiler + Studio JS catalog exporter.
"""
from __future__ import annotations

from atomistic_ml.catalog import EipgenEntry, load_eipgen_catalog, summarize_catalog
from atomistic_ml.neighbors import (
    NeighborResult,
    build_neighbors_bruteforce,
    build_neighbors_cell_list,
    cosine_cutoff,
    polynomial_envelope,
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
    finite_difference_forces,
    verify_force_conservation,
    velocity_verlet_nve,
)
from atomistic_ml.sqm_dft_ml import (
    MLExtendedHuckel,
    DeltaLearningCorrector,
    AtomCenteredElectronDensityModel,
)
from atomistic_ml.coarse_grained_sampling import (
    CGNetForceMatcher,
    StickerSpacerAICG,
    TicaAutoencoderCV,
    VariationalEnhancedSampler,
)
from atomistic_ml.qmmm_embedding import PolarizableEMLEmbedding

__all__ = [
    "EipgenEntry",
    "load_eipgen_catalog",
    "summarize_catalog",
    "NeighborResult",
    "build_neighbors_bruteforce",
    "build_neighbors_cell_list",
    "cosine_cutoff",
    "polynomial_envelope",
    "VerletNeighborCache",
    "compute_acsf",
    "compute_torchani_aev",
    "compute_soap_power_spectrum",
    "compute_wigner_bispectrum",
    "compute_deepmd_descriptor",
    "KernelGapRegressor",
    "SchNetBlock",
    "DirectionalBesselBlock",
    "PaiNNBlock",
    "MACETensorBlock",
    "finite_difference_forces",
    "verify_force_conservation",
    "velocity_verlet_nve",
    "MLExtendedHuckel",
    "DeltaLearningCorrector",
    "AtomCenteredElectronDensityModel",
    "CGNetForceMatcher",
    "StickerSpacerAICG",
    "TicaAutoencoderCV",
    "VariationalEnhancedSampler",
    "PolarizableEMLEmbedding",
]
