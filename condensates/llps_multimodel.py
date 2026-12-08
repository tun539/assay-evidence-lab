"""Multi-model biophysical amino-acid LLPS, core-shell layering, and CellGemma coupling engine.

Pure Python (stdlib + math only) module designed for 1:1 exact mathematical parity
with ``studio/llps-multimodel-engine.js`` and seamless integration with
``condensates.sequence_grammar``.
"""
from __future__ import annotations

import math
from typing import Any

from condensates import sequence_grammar as sg

AA_EXTENDED_SCALES: dict[str, dict[str, float]] = {
    "A": {"n_h2o_shell": 3.4, "desolv_tdS_kJ": 0.65, "urry_Tt_C": 45.0, "larks": 0.24, "zipper": 0.62, "cat_pi_w": 0.00, "hocl_logk": 0.8, "hsp70_aff": 0.25, "acdan": 0.18},
    "C": {"n_h2o_shell": 4.0, "desolv_tdS_kJ": 1.15, "urry_Tt_C": 20.0, "larks": 0.28, "zipper": 0.56, "cat_pi_w": 0.00, "hocl_logk": 7.8, "hsp70_aff": 0.35, "acdan": 0.30},
    "D": {"n_h2o_shell": 8.0, "desolv_tdS_kJ": -0.62, "urry_Tt_C": 120.0, "larks": 0.38, "zipper": 0.12, "cat_pi_w": 0.00, "hocl_logk": 0.6, "hsp70_aff": -0.68, "acdan": 0.82},
    "E": {"n_h2o_shell": 8.4, "desolv_tdS_kJ": -0.58, "urry_Tt_C": 130.0, "larks": 0.22, "zipper": 0.09, "cat_pi_w": 0.00, "hocl_logk": 0.6, "hsp70_aff": -0.74, "acdan": 0.84},
    "F": {"n_h2o_shell": 4.2, "desolv_tdS_kJ": 1.95, "urry_Tt_C": -30.0, "larks": 0.60, "zipper": 0.82, "cat_pi_w": 0.68, "hocl_logk": 2.1, "hsp70_aff": 0.86, "acdan": 0.14},
    "G": {"n_h2o_shell": 2.6, "desolv_tdS_kJ": -0.05, "urry_Tt_C": 55.0, "larks": 0.78, "zipper": 0.42, "cat_pi_w": 0.00, "hocl_logk": 0.7, "hsp70_aff": 0.05, "acdan": 0.35},
    "H": {"n_h2o_shell": 6.4, "desolv_tdS_kJ": 0.35, "urry_Tt_C": 70.0, "larks": 0.36, "zipper": 0.38, "cat_pi_w": 0.22, "hocl_logk": 4.5, "hsp70_aff": 0.15, "acdan": 0.60},
    "I": {"n_h2o_shell": 3.8, "desolv_tdS_kJ": 1.80, "urry_Tt_C": 10.0, "larks": 0.18, "zipper": 0.96, "cat_pi_w": 0.00, "hocl_logk": 0.5, "hsp70_aff": 0.95, "acdan": 0.10},
    "K": {"n_h2o_shell": 7.8, "desolv_tdS_kJ": -0.30, "urry_Tt_C": 120.0, "larks": 0.14, "zipper": 0.14, "cat_pi_w": 0.25, "hocl_logk": 3.7, "hsp70_aff": 0.30, "acdan": 0.80},
    "L": {"n_h2o_shell": 3.7, "desolv_tdS_kJ": 1.72, "urry_Tt_C": 15.0, "larks": 0.20, "zipper": 0.86, "cat_pi_w": 0.00, "hocl_logk": 0.5, "hsp70_aff": 1.00, "acdan": 0.12},
    "M": {"n_h2o_shell": 4.1, "desolv_tdS_kJ": 1.28, "urry_Tt_C": 20.0, "larks": 0.34, "zipper": 0.64, "cat_pi_w": 0.00, "hocl_logk": 7.6, "hsp70_aff": 0.65, "acdan": 0.25},
    "N": {"n_h2o_shell": 6.0, "desolv_tdS_kJ": -0.15, "urry_Tt_C": 65.0, "larks": 0.68, "zipper": 0.78, "cat_pi_w": 0.08, "hocl_logk": 0.7, "hsp70_aff": -0.10, "acdan": 0.68},
    "P": {"n_h2o_shell": 4.4, "desolv_tdS_kJ": 0.20, "urry_Tt_C": -8.0, "larks": 0.08, "zipper": 0.04, "cat_pi_w": 0.00, "hocl_logk": 1.0, "hsp70_aff": -0.25, "acdan": 0.40},
    "Q": {"n_h2o_shell": 6.2, "desolv_tdS_kJ": -0.12, "urry_Tt_C": 60.0, "larks": 0.70, "zipper": 0.74, "cat_pi_w": 0.12, "hocl_logk": 0.7, "hsp70_aff": -0.08, "acdan": 0.70},
    "R": {"n_h2o_shell": 9.2, "desolv_tdS_kJ": 1.15, "urry_Tt_C": 115.0, "larks": 0.30, "zipper": 0.24, "cat_pi_w": 1.00, "hocl_logk": 1.9, "hsp70_aff": 0.45, "acdan": 0.86},
    "S": {"n_h2o_shell": 5.4, "desolv_tdS_kJ": -0.38, "urry_Tt_C": 80.0, "larks": 0.74, "zipper": 0.48, "cat_pi_w": 0.00, "hocl_logk": 0.7, "hsp70_aff": -0.22, "acdan": 0.64},
    "T": {"n_h2o_shell": 5.3, "desolv_tdS_kJ": -0.18, "urry_Tt_C": 60.0, "larks": 0.54, "zipper": 0.50, "cat_pi_w": 0.00, "hocl_logk": 0.7, "hsp70_aff": -0.05, "acdan": 0.58},
    "V": {"n_h2o_shell": 3.5, "desolv_tdS_kJ": 1.55, "urry_Tt_C": 24.0, "larks": 0.22, "zipper": 0.94, "cat_pi_w": 0.00, "hocl_logk": 0.5, "hsp70_aff": 0.88, "acdan": 0.11},
    "W": {"n_h2o_shell": 5.8, "desolv_tdS_kJ": 2.45, "urry_Tt_C": -90.0, "larks": 0.72, "zipper": 0.74, "cat_pi_w": 1.05, "hocl_logk": 4.9, "hsp70_aff": 0.82, "acdan": 0.20},
    "Y": {"n_h2o_shell": 5.4, "desolv_tdS_kJ": 2.10, "urry_Tt_C": -55.0, "larks": 0.95, "zipper": 0.68, "cat_pi_w": 0.92, "hocl_logk": 4.3, "hsp70_aff": 0.76, "acdan": 0.24},
}

CELLGEMMA_LLPS_COUPLINGS: dict[str, dict[str, Any]] = {
    "baseline_untreated": {
        "label": "Baseline Homeostatic (ATP 4.0 mM, Normoxia)",
        "chaperone": "none",
        "delta_atp_mM": 0.0,
        "delta_chi": 0.0,
        "rna_shift": 0.0,
        "ros_load": 0.0,
        "c0_mult": 1.0,
        "gene_tokens": ["=HSPA8", "=DNAJB1", "=SOD2", "=ATP5F1A"],
        "pathway": "Steady-state cytoplasm",
    },
    "heatshock_dnajb1_oe": {
        "label": "CellGemma Heat-Shock +DNAJB1 / +HSPA1A (15 pN Ratchet)",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": 1.0,
        "delta_chi": -0.006,
        "rna_shift": 0.0,
        "ros_load": 0.0,
        "c0_mult": 1.0,
        "gene_tokens": ["+DNAJB1", "+HSPA1A", "+HSPH1", "+HSPB1"],
        "pathway": "Metazoan Hsp70-DNAJB1-Hsp110 Disaggregase (Mogk/Kityk 2018)",
    },
    "hsp104_potentiated_rescue": {
        "label": "CellGemma +Hsp104 A503V Threading Motor (32 pN)",
        "chaperone": "hsp70_hsp104",
        "delta_atp_mM": 1.5,
        "delta_chi": -0.009,
        "rna_shift": 0.0,
        "ros_load": 0.0,
        "c0_mult": 1.0,
        "gene_tokens": ["+HSPA8", "+DNAJB1", "+HSP104_A503V", "+HSPA1A"],
        "pathway": "AAA+ Hexamer Pore-Loop Unwinding (Mogk 2018)",
    },
    "kapbeta2_tnpo1_import": {
        "label": "CellGemma +TNPO1 / Kapbeta2 Karyopherin Chaperone (12 pN)",
        "chaperone": "kapbeta2",
        "delta_atp_mM": 0.0,
        "delta_chi": -0.011,
        "rna_shift": 0.02,
        "ros_load": 0.0,
        "c0_mult": 0.95,
        "gene_tokens": ["+TNPO1", "+FUS", "-NUP98", "+RAN"],
        "pathway": "PY-NLS Partition Disruption (Babinchak 2020 / Yoshizawa 2018)",
    },
    "lipoamide_sg_rescue": {
        "label": "CellGemma Lipoamide Redox / Stress-Granule Melter (l1000)",
        "chaperone": "none",
        "delta_atp_mM": 0.5,
        "delta_chi": -0.008,
        "rna_shift": -0.05,
        "ros_load": 0.0,
        "c0_mult": 0.92,
        "gene_tokens": ["-G3BP1", "+TXNRD1", "+NQO1", "+HSPA8"],
        "pathway": "Redox Hydrophobic/Aromatic Partition Softener (Wheeler/ChEMBL)",
    },
    "hocl_oxidative_polyp": {
        "label": "CellGemma HOCl Stress + ATP->polyP Switch (50% ATP Drop)",
        "chaperone": "polyp",
        "delta_atp_mM": -2.0,
        "delta_chi": 0.014,
        "rna_shift": 0.04,
        "ros_load": 0.75,
        "c0_mult": 1.15,
        "gene_tokens": ["+PRDX1", "+HMOX1", "-ATP5F1A", "+PSMB8"],
        "pathway": "ATP-Independent Holdase + polyP Scaffold + 20S Proteasome (Reichmann 2018)",
    },
    "hsp47_serpinh1_upr": {
        "label": "CellGemma +SERPINH1 (Hsp47) Displacing BiP on IRE1a NLD",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": -0.4,
        "delta_chi": 0.004,
        "rna_shift": 0.03,
        "ros_load": 0.15,
        "c0_mult": 1.08,
        "gene_tokens": ["+SERPINH1", "+ERN1", "+XBP1", "-HSPA5"],
        "pathway": "Hsp47-BiP Tug-of-War UPRosome Oligomerization (Sepulveda/Lamriben 2018)",
    },
    "cdk2_rb_e2f_rpoint": {
        "label": "CellGemma CyclinE-Cdk2 / Rb-E2F G1 Commitment Surge",
        "chaperone": "none",
        "delta_atp_mM": 0.8,
        "delta_chi": -0.004,
        "rna_shift": 0.08,
        "ros_load": 0.0,
        "c0_mult": 1.25,
        "gene_tokens": ["+CDK2", "+CCNE1", "+E2F1", "-RB1"],
        "pathway": "Bistable Rb Hyperphosphorylation & Nucleolar Biogenesis (Schwarz 2018)",
    },
    "rtel1_msh2_htrec_crisis": {
        "label": "CellGemma RTEL1-KO / MSH2-Driven Ht-REC Chromatin Stress",
        "chaperone": "none",
        "delta_atp_mM": -0.8,
        "delta_chi": 0.009,
        "rna_shift": -0.04,
        "ros_load": 0.35,
        "c0_mult": 1.12,
        "gene_tokens": ["-RTEL1", "+MSH2", "+MSH6", "+RAD51"],
        "pathway": "Heterologous Recombination & Telomeric HP1a Boundary Arrest (Leon-Ortiz 2018)",
    },
    "vatpase_gld1_reset": {
        "label": "CellGemma Germline V-ATPase / ATP-ADP Proteostasis Reset",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": 2.2,
        "delta_chi": -0.012,
        "rna_shift": -0.02,
        "ros_load": 0.0,
        "c0_mult": 0.90,
        "gene_tokens": ["+ATP6V1A", "+ATP5F1A", "-GLD1", "+CTSL"],
        "pathway": "Lysosomal V-ATPase Clearance & Mitochondrial Reset (Shemesh 2018)",
    },
    "hocl_oxidative_stress": {
        "label": "CellGemma Parse-10M Severe HOCl Redox Stress (-50% ATP, +polyP)",
        "chaperone": "polyp",
        "delta_atp_mM": -2.0,
        "delta_chi": 0.014,
        "rna_shift": 0.04,
        "ros_load": 0.80,
        "c0_mult": 1.15,
        "gene_tokens": ["+NFE2L2", "+PRDX1", "+EIF2AK1", "+PSMB8"],
        "pathway": "HOCl Sulfenylation & ATP-to-polyP Holdase Switch (Reichmann 2018)",
    },
    "hsp47_ko_upr": {
        "label": "CellGemma SERPINH1 (HSP47) KO -> BiP Lock on IRE1a-NLD",
        "chaperone": "none",
        "delta_atp_mM": 0.2,
        "delta_chi": -0.005,
        "rna_shift": -0.02,
        "ros_load": 0.05,
        "c0_mult": 0.92,
        "gene_tokens": ["-SERPINH1", "+HSPA5", "-ERN1", "-XBP1"],
        "pathway": "BiP Repression of IRE1alpha NLD Clustering (Sepulveda 2018)",
    },
    "rtel1_kd_htrec": {
        "label": "CellGemma RTEL1 Knockdown -> 27x Ht-REC Chromatin Instability",
        "chaperone": "none",
        "delta_atp_mM": -0.8,
        "delta_chi": 0.009,
        "rna_shift": -0.04,
        "ros_load": 0.35,
        "c0_mult": 1.12,
        "gene_tokens": ["-RTEL1", "+MSH2", "+BLM", "-CDK2"],
        "pathway": "Heterologous Recombination & Telomeric HP1a Arrest (Leon-Ortiz 2018)",
    },
    "rtel1_msh2_double": {
        "label": "CellGemma RTEL1+MSH2 Dual KO -> 5.3x Ht-REC Rescue",
        "chaperone": "none",
        "delta_atp_mM": -0.2,
        "delta_chi": -0.002,
        "rna_shift": 0.0,
        "ros_load": 0.10,
        "c0_mult": 0.98,
        "gene_tokens": ["-RTEL1", "-MSH2", "+BLM", "+NFE2L2"],
        "pathway": "MSH2-Eliminated Heterologous D-Loop Dissolution (Leon-Ortiz 2018)",
    },
    "bortezomib_proteasome": {
        "label": "CellGemma Tahoe-100M Bortezomib 1 uM -> BAG3/p62 Aggrephagy",
        "chaperone": "shsp",
        "delta_atp_mM": -0.6,
        "delta_chi": 0.011,
        "rna_shift": 0.05,
        "ros_load": 0.30,
        "c0_mult": 1.28,
        "gene_tokens": ["+BAG3", "+SQSTM1", "+HSPA8", "+DNAJB1"],
        "pathway": "26S Block -> Sequestrosome & HSPB1 Holdase Capture (Mogk 2018)",
    },
    "mek_pd0325901_rpoint": {
        "label": "CellGemma sci-Plex3 PD0325901 MEK-i -> G1 R-Point Quiescence",
        "chaperone": "none",
        "delta_atp_mM": 0.4,
        "delta_chi": -0.006,
        "rna_shift": -0.08,
        "ros_load": 0.0,
        "c0_mult": 0.85,
        "gene_tokens": ["-CDK2", "+RB1", "-G3BP1", "-HSP90AA1"],
        "pathway": "Rb-E2F Bistable Quiescence & Reduced rRNA Biogenesis (Schwarz 2018)",
    },
    "ifng_parse10m": {
        "label": "CellGemma Parse-10M IFN-gamma -> i20S Immunoproteasome Switch",
        "chaperone": "shsp",
        "delta_atp_mM": -0.3,
        "delta_chi": 0.003,
        "rna_shift": 0.02,
        "ros_load": 0.25,
        "c0_mult": 1.05,
        "gene_tokens": ["+PSMB8", "+PSMA5", "+HSP90AA1", "+ERN1"],
        "pathway": "Oxidative Antigen Processing & i20S Condensate Turnover",
    },
    "fus_tardbp_kd_vcc": {
        "label": "CellGemma VCC FUS+TARDBP CRISPRi -> RNP Scaffold Depletion",
        "chaperone": "kapbeta2",
        "delta_atp_mM": 0.3,
        "delta_chi": -0.012,
        "rna_shift": -0.10,
        "ros_load": 0.0,
        "c0_mult": 0.72,
        "gene_tokens": ["-FUS", "-TARDBP", "-G3BP1", "+XBP1"],
        "pathway": "Reduced Prion-Like Sticker Valency & Raised Apparent c_sat",
    },
    "actd_nucleolar_shutoff": {
        "label": "CellGemma EmeraldBay Actinomycin D -> Nucleolar Cap Inversion",
        "chaperone": "none",
        "delta_atp_mM": -0.5,
        "delta_chi": 0.006,
        "rna_shift": -0.25,
        "ros_load": 0.20,
        "c0_mult": 1.10,
        "gene_tokens": ["+DDIT3", "+ATF4", "-CDK2", "+FUS"],
        "pathway": "Pol I rRNA Depletion -> FIB1/NPM1 Core-Shell Cap Switching (Feric 2016)",
    },
    "tisch_tumor_niche": {
        "label": "CellGemma TISCH Hypoxic Tumor -> HSP90 + BiP + i20S Niche",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": -1.1,
        "delta_chi": 0.010,
        "rna_shift": 0.08,
        "ros_load": 0.45,
        "c0_mult": 1.32,
        "gene_tokens": ["+HSP90AA1", "+HSPA5", "+PSMB8", "+CDK2"],
        "pathway": "Hypoxic Tumor Proteostasis Load & Accelerated Gel Aging",
    },
    "hsp104_a503v_disagg": {
        "label": "CellGemma +Hsp104 A503V AAA+ Hexamer (32 pN Pore-Loop Motor)",
        "chaperone": "hsp70_hsp104",
        "delta_atp_mM": 1.8,
        "delta_chi": -0.011,
        "rna_shift": 0.0,
        "ros_load": 0.0,
        "c0_mult": 1.0,
        "gene_tokens": ["+HSPA8", "+DNAJB1", "+HSPH1", "-MAPT"],
        "pathway": "Potentiated AAA+ Cross-Beta Filament Extraction (Mogk 2018)",
    },
    "kapbeta2_tnpo1_nuclear": {
        "label": "CellGemma +TNPO1 / Kapbeta2 PY-NLS Carrier (12 pN Disassembly)",
        "chaperone": "kapbeta2",
        "delta_atp_mM": 0.0,
        "delta_chi": -0.013,
        "rna_shift": 0.02,
        "ros_load": 0.0,
        "c0_mult": 0.94,
        "gene_tokens": ["+TNPO1", "-FUS", "-TARDBP", "-EIF2AK1"],
        "pathway": "PY-NLS Partition Disruption Blocking Aromatic LSPT (Babinchak 2020)",
    },
    "ago2_mir486_stress_granule": {
        "label": "CellGemma Tahoe Ago2 / miR-486 -> RNP mRNA-Condensate Switch",
        "chaperone": "none",
        "delta_atp_mM": -0.2,
        "delta_chi": 0.007,
        "rna_shift": 0.35,
        "ros_load": 0.10,
        "c0_mult": 1.08,
        "gene_tokens": ["+AGO2", "+G3BP1", "+FUS", "-DDIT3"],
        "pathway": "RNA-Driven Reentrant Coacervation Tuning (Ribeiro/Xue 2025)",
    },
    "med1_brd4_superenhancer": {
        "label": "CellGemma TISCH +BRD4 / +MED1 Transcriptional Condensate Surge",
        "chaperone": "none",
        "delta_atp_mM": 0.6,
        "delta_chi": 0.012,
        "rna_shift": 0.25,
        "ros_load": 0.05,
        "c0_mult": 1.22,
        "gene_tokens": ["+CDK2", "+XBP1", "+FUS", "-RB1"],
        "pathway": "Super-Enhancer Intrinsically Disordered Co-Condensation (Sabari/Xue 2025)",
    },
    "hsp47_serpinh1_oe": {
        "label": "CellGemma +SERPINH1 (Hsp47) OE -> BiP Displacement & IRE1a-NLD Clustering",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": -0.4,
        "delta_chi": 0.004,
        "rna_shift": 0.03,
        "ros_load": 0.15,
        "c0_mult": 1.08,
        "gene_tokens": ["+SERPINH1", "+ERN1", "+XBP1", "-HSPA5"],
        "pathway": "Hsp47-BiP Tug-of-War UPRosome Oligomerization (Sepulveda 2018)",
    },
    "cdk2_rb_e2f_surge": {
        "label": "CellGemma CDK2+CCNE1 Activation -> Bistable RB1 R-Point Commitment",
        "chaperone": "none",
        "delta_atp_mM": 0.8,
        "delta_chi": -0.004,
        "rna_shift": 0.08,
        "ros_load": 0.0,
        "c0_mult": 1.25,
        "gene_tokens": ["+CDK2", "+RTEL1", "+FUS", "-RB1"],
        "pathway": "Bistable Rb Hyperphosphorylation & Nucleolar Biogenesis (Schwarz 2018)",
    },
    "vatpase_germline_reset": {
        "label": "CellGemma Germline V-ATPase (ATP6V1A) -> Mitochondrial & Aggrephagy Reset",
        "chaperone": "hsp70_hsp110",
        "delta_atp_mM": 2.2,
        "delta_chi": -0.012,
        "rna_shift": -0.02,
        "ros_load": 0.0,
        "c0_mult": 0.90,
        "gene_tokens": ["+ATP6V1A", "+HSPA8", "+PRDX1", "-MAPT"],
        "pathway": "Lysosomal V-ATPase Clearance & Mitochondrial Reset (Shemesh 2018)",
    },
    "poly_p_hsp33_holdase": {
        "label": "CellGemma Inorganic Polyphosphate (polyP) -> ATP-Independent Holdase",
        "chaperone": "polyp",
        "delta_atp_mM": -1.2,
        "delta_chi": -0.006,
        "rna_shift": 0.02,
        "ros_load": 0.55,
        "c0_mult": 0.96,
        "gene_tokens": ["+PRDX1", "+NFE2L2", "+PSMA5", "-MAPT"],
        "pathway": "Inorganic polyP Amyloid Shielding Without ATP (Reichmann 2018)",
    },
}


def _residue_charge(aa: str, ph: float = 7.4) -> float:
    if aa == "R":
        return 1.0 / (1.0 + (10.0 ** (ph - 12.5)))
    if aa == "K":
        return 1.0 / (1.0 + (10.0 ** (ph - 10.5)))
    if aa == "H":
        return 1.0 / (1.0 + (10.0 ** (ph - 6.0)))
    if aa == "D":
        return -1.0 / (1.0 + (10.0 ** (3.9 - ph)))
    if aa == "E":
        return -1.0 / (1.0 + (10.0 ** (4.3 - ph)))
    return 0.0


def _zero_clean(val: float) -> float:
    return 0.0 if abs(val) < 1e-15 else float(val)


def _clamp(val: float, lo: float, hi: float) -> float:
    return lo if val < lo else (hi if val > hi else val)


def _gauss_smooth(vals: list[float], radius: int = 3) -> list[float]:
    n = len(vals)
    if n == 0:
        return []
    sigma = max(1.0, radius * 0.65)
    weights = [math.exp(-0.5 * (k / sigma) ** 2) for k in range(-radius, radius + 1)]
    out: list[float] = []
    for i in range(n):
        num = 0.0
        den = 0.0
        for idx, k in enumerate(range(-radius, radius + 1)):
            j = i + k
            if 0 <= j < n:
                w = weights[idx]
                num += w * vals[j]
                den += w
        out.append(num / den if den > 0.0 else vals[i])
    return out


def compute_chain_separation_mechanics(
    raw_seq_a: str,
    raw_seq_b: str | None = None,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    rna_ratio: float = 0.0,
    temp_C: float = 22.0,
    window: int = 5,
) -> dict[str, Any]:
    """Compute residue-by-residue mechanistic forces driving AA LLPS and core-shell layering."""
    norm_a = sg.normalize_sequence(raw_seq_a, strict=False)
    seq_a = norm_a["sequence"]
    if not seq_a:
        raise ValueError("Sequence A must contain at least one canonical amino acid.")
    seq_b = sg.normalize_sequence(raw_seq_b, strict=False)["sequence"] if raw_seq_b else seq_a
    if not seq_b:
        seq_b = seq_a

    L = len(seq_a)
    met_a = sg.compute_sequence_metrics(seq_a, ph=ph)
    met_b = sg.compute_sequence_metrics(seq_b, ph=ph)
    prof_a = sg.compute_residue_llps_profile(seq_a, ph=ph, salt_mM=salt_mM, window=window)

    t_scale = (temp_C + 273.15) / 295.15
    debye_f = math.exp(-max(0.0, salt_mM) / 220.0)

    f_arom_a = met_a["f_aromatic"]
    f_r_a = met_a["counts"]["R"] / L
    f_k_a = met_a["counts"]["K"] / L

    raw_hyd: list[float] = []
    raw_desolv: list[float] = []
    raw_catpi: list[float] = []
    raw_pipi: list[float] = []
    raw_larks: list[float] = []
    raw_zipper: list[float] = []
    raw_layer_bias: list[float] = []
    raw_hsp70: list[float] = []

    b_arom = met_b["f_aromatic"]
    b_hydro = met_b["mean_kd"]
    b_ncpr = met_b["ncpr_ph"]
    is_hetero = seq_b != seq_a

    for idx, aa in enumerate(seq_a):
        ext = AA_EXTENDED_SCALES[aa]
        kd_val = sg.KYTE_DOOLITTLE[aa]
        q_i = _residue_charge(aa, ph)
        arom_i = 1.0 if aa in sg.AROMATIC_STICKERS else 0.0
        cat_w = 1.0 if aa == "R" else (0.25 if aa == "K" else (0.15 if aa == "H" else 0.0))
        pol_i = 1.0 if aa in sg.POLAR_STICKERS else 0.0

        cp_i = 0.55 * (
            cat_w * (0.3 + 2.2 * f_arom_a + 0.9 * rna_ratio)
            + arom_i * (0.25 + 2.2 * (f_r_a + 0.25 * f_k_a))
        ) * (0.35 + 0.65 * debye_f)
        pp_i = (0.85 * arom_i + 0.35 * pol_i * ext["larks"]) * (0.5 + 1.5 * f_arom_a)
        hyd_i = ext["n_h2o_shell"]
        dS_i = ext["desolv_tdS_kJ"] * t_scale

        larks_i = ext["larks"] * (1.2 if arom_i or aa in {"G", "S", "Q", "N"} else 0.6)
        zip_i = ext["zipper"] * (0.25 if abs(q_i) > 0.5 or aa == "P" else 1.0)

        if is_hetero:
            d_arom = arom_i * 0.65 - b_arom * 0.65
            d_kd = (kd_val - b_hydro) * 0.14
            d_elec = -(q_i * b_ncpr) * debye_f * 0.45
            bias_i = d_arom + d_kd + d_elec
        else:
            bias_i = 0.55 * arom_i + 0.12 * kd_val - 0.30 * abs(q_i) - 0.15 * pol_i

        raw_hyd.append(hyd_i)
        raw_desolv.append(dS_i)
        raw_catpi.append(cp_i)
        raw_pipi.append(pp_i)
        raw_larks.append(larks_i)
        raw_zipper.append(zip_i)
        raw_layer_bias.append(bias_i)
        raw_hsp70.append(ext["hsp70_aff"])

    sm_hyd = _gauss_smooth(raw_hyd, 3)
    sm_desolv = _gauss_smooth(raw_desolv, 3)
    sm_catpi = _gauss_smooth(raw_catpi, 3)
    sm_pipi = _gauss_smooth(raw_pipi, 3)
    sm_larks = _gauss_smooth(raw_larks, 2)
    sm_zipper = _gauss_smooth(raw_zipper, 2)
    sm_layer = _gauss_smooth(raw_layer_bias, 3)
    sm_hsp70 = _gauss_smooth(raw_hsp70, 3)

    backbone_regime: list[str] = []
    for i in range(L):
        if sm_zipper[i] >= 0.72 and sm_zipper[i] > sm_larks[i]:
            backbone_regime.append("steric_zipper")
        elif sm_larks[i] >= 0.64:
            backbone_regime.append("larks_kink")
        elif sm_catpi[i] >= 0.38:
            backbone_regime.append("cation_pi_hub")
        elif abs(prof_a["local_charge"][i]) >= 0.35:
            backbone_regime.append("coacervate_charge")
        else:
            backbone_regime.append("hydrated_spacer")

    n_seg = min(12, max(4, L // 15))
    if L < 8:
        n_seg = 1
    segments: list[dict[str, Any]] = []
    for s_idx in range(n_seg):
        i0 = int(s_idx * L / n_seg)
        i1 = int((s_idx + 1) * L / n_seg) if s_idx < n_seg - 1 else L
        if i1 <= i0:
            i1 = min(L, i0 + 1)
        span = max(1, i1 - i0)
        m_stick = sum(prof_a["local_sticker_density"][i0:i1]) / span
        m_catpi = sum(sm_catpi[i0:i1]) / span
        m_pipi = sum(sm_pipi[i0:i1]) / span
        m_q = sum(prof_a["local_charge"][i0:i1]) / span
        m_hyd = sum(sm_hyd[i0:i1]) / span
        m_dS = sum(sm_desolv[i0:i1]) / span
        m_zip = sum(sm_zipper[i0:i1]) / span
        m_lrk = sum(sm_larks[i0:i1]) / span
        m_lay = sum(sm_layer[i0:i1]) / span

        if m_zip >= 0.62:
            role = "Steric-Zipper / Core Nucleus"
        elif m_lrk >= 0.56 and m_pipi >= 0.12:
            role = "Aromatic LARKS / Hydrogel Hinge"
        elif m_catpi >= 0.28:
            role = "Cation-pi Sticker Bridge"
        elif abs(m_q) >= 0.25:
            role = "Electrostatic Coacervation Block"
        elif m_lay < -0.10:
            role = "Hydrated Corona / Shell Spacer"
        else:
            role = "Flexible Polar Spacer"

        segments.append(
            {
                "segmentIndex": s_idx + 1,
                "start1": i0 + 1,
                "end1": i1,
                "length": span,
                "sequencePreview": seq_a[i0:i1][:24],
                "role": role,
                "meanStickerDensity": round(m_stick, 4),
                "meanCatPi": round(m_catpi, 4),
                "meanPiPi": round(m_pipi, 4),
                "meanCharge": round(_zero_clean(m_q), 4),
                "meanHydrationWaters": round(m_hyd, 3),
                "meanDesolvTdS_kJ": round(m_dS, 4),
                "meanLarks": round(m_lrk, 4),
                "meanZipper": round(m_zip, 4),
                "meanLayeringBias": round(_zero_clean(m_lay), 4),
            }
        )

    return {
        "length": L,
        "sequence": seq_a,
        "partner_length": len(seq_b),
        "is_heterotypic": is_hetero,
        "sticker_valence": prof_a["sticker_valence"],
        "percolation_pc": prof_a["percolation_pc"],
        "local_sticker_density": [round(v, 5) for v in prof_a["local_sticker_density"]],
        "local_charge": [round(_zero_clean(v), 5) for v in prof_a["local_charge"]],
        "lspt_nucleation_risk": [round(v, 5) for v in prof_a["lspt_nucleation_risk"]],
        "hydration_cage_waters": [round(v, 4) for v in sm_hyd],
        "desolv_tdS_kJ": [round(v, 4) for v in sm_desolv],
        "cat_pi_drive": [round(v, 4) for v in sm_catpi],
        "pi_pi_drive": [round(v, 4) for v in sm_pipi],
        "larks_profile": [round(v, 4) for v in sm_larks],
        "zipper_profile": [round(v, 4) for v in sm_zipper],
        "layering_partition_bias": [round(_zero_clean(v), 4) for v in sm_layer],
        "hsp70_binding_score": [round(_zero_clean(v), 4) for v in sm_hsp70],
        "backbone_regime": backbone_regime,
        "sticker_patches": prof_a["sticker_patches"],
        "segments": segments,
        "summary": {
            "total_cage_waters": round(sum(raw_hyd), 2),
            "mean_cage_waters_per_res": round(sum(raw_hyd) / L, 3),
            "total_desolv_tdS_kJ": round(sum(raw_desolv), 3),
            "mean_cat_pi": round(sum(sm_catpi) / L, 4),
            "mean_pi_pi": round(sum(sm_pipi) / L, 4),
            "peak_larks": round(max(sm_larks), 4),
            "peak_zipper": round(max(sm_zipper), 4),
            "mean_lspt_risk": round(prof_a["mean_lspt_risk"], 4),
            "layering_amplitude": round(max(sm_layer) - min(sm_layer), 4),
        },
    }


def compute_contact_energy_map(
    raw_seq_a: str,
    raw_seq_b: str | None = None,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    grid_n: int = 32,
) -> dict[str, Any]:
    """Compute grid_n x grid_n sequence-block contact energy map E_ij (kBT units)."""
    seq_a = sg.normalize_sequence(raw_seq_a, strict=False)["sequence"]
    if not seq_a:
        raise ValueError("Sequence A must be non-empty.")
    seq_b = sg.normalize_sequence(raw_seq_b, strict=False)["sequence"] if raw_seq_b else seq_a
    if not seq_b:
        seq_b = seq_a

    gn = max(8, min(48, int(grid_n)))
    debye_f = math.exp(-max(0.0, salt_mM) / 220.0)

    def _bin_features(seq: str) -> list[dict[str, float]]:
        n = len(seq)
        feats: list[dict[str, float]] = []
        for b in range(gn):
            i0 = int(b * n / gn)
            i1 = int((b + 1) * n / gn) if b < gn - 1 else n
            if i1 <= i0:
                i0 = min(n - 1, i0)
                i1 = min(n, i0 + 1)
            sub = seq[i0:i1]
            m = len(sub)
            q_m = sum(_residue_charge(c, ph) for c in sub) / m
            arom_m = sum(1.0 for c in sub if c in sg.AROMATIC_STICKERS) / m
            cat_m = sum((1.0 if c == "R" else (0.25 if c == "K" else 0.0)) for c in sub) / m
            pol_m = sum(1.0 for c in sub if c in sg.POLAR_STICKERS) / m
            ds_m = sum(AA_EXTENDED_SCALES[c]["desolv_tdS_kJ"] for c in sub) / m
            zip_m = sum(AA_EXTENDED_SCALES[c]["zipper"] for c in sub) / m
            feats.append(
                {
                    "start1": float(i0 + 1),
                    "end1": float(i1),
                    "q": q_m,
                    "arom": arom_m,
                    "cat": cat_m,
                    "polar": pol_m,
                    "desolv": ds_m,
                    "zipper": zip_m,
                }
            )
        return feats

    fa = _bin_features(seq_a)
    fb = _bin_features(seq_b)
    matrix: list[list[float]] = []
    hotspots: list[dict[str, Any]] = []
    min_e = 999.0
    max_e = -999.0

    for i in range(gn):
        row: list[float] = []
        ai = fa[i]
        for j in range(gn):
            bj = fb[j]
            e_elec = 2.40 * ai["q"] * bj["q"] * debye_f
            e_catpi = -2.85 * (ai["cat"] * bj["arom"] + bj["cat"] * ai["arom"]) * (0.4 + 0.6 * debye_f)
            e_pipi = -2.20 * ai["arom"] * bj["arom"] - 0.55 * ai["polar"] * bj["polar"]
            e_hyd = -0.35 * max(0.0, ai["desolv"]) * max(0.0, bj["desolv"]) - 0.70 * min(ai["zipper"], bj["zipper"])
            e_tot = round(_zero_clean(e_elec + e_catpi + e_pipi + e_hyd), 5)
            row.append(e_tot)
            if e_tot < min_e:
                min_e = e_tot
            if e_tot > max_e:
                max_e = e_tot
            if abs(e_tot) > 0.25:
                dom = "cation_pi"
                if e_elec < min(e_catpi, e_pipi) and e_elec < -0.15:
                    dom = "electrostatic_coacervation"
                elif e_elec > 0.25:
                    dom = "charge_repulsion_shell_segregation"
                elif e_pipi < min(e_catpi, e_hyd):
                    dom = "aromatic_pi_pi_larks"
                elif e_hyd < e_catpi:
                    dom = "hydrophobic_zipper_core"
                hotspots.append(
                    {
                        "bi": i,
                        "bj": j,
                        "aStart": int(ai["start1"]),
                        "aEnd": int(ai["end1"]),
                        "bStart": int(bj["start1"]),
                        "bEnd": int(bj["end1"]),
                        "energy_kBT": e_tot,
                        "mechanism": dom,
                    }
                )
        matrix.append(row)

    hotspots_attr = sorted([h for h in hotspots if h["energy_kBT"] < 0], key=lambda h: h["energy_kBT"])[:6]
    hotspots_rep = sorted([h for h in hotspots if h["energy_kBT"] > 0], key=lambda h: -h["energy_kBT"])[:4]

    return {
        "grid_n": gn,
        "len_a": len(seq_a),
        "len_b": len(seq_b),
        "min_energy_kBT": round(min_e if min_e < 900 else 0.0, 5),
        "max_energy_kBT": round(max_e if max_e > -900 else 0.0, 5),
        "mean_energy_kBT": round(sum(sum(r) for r in matrix) / (gn * gn), 5),
        "matrix": matrix,
        "top_attractive_contacts": hotspots_attr,
        "top_repulsive_interfaces": hotspots_rep,
    }


def _phi_dense_pair(layering: dict[str, Any]) -> tuple[float, float]:
    da = layering.get("driving_a", {})
    db = layering.get("driving_b", {})
    ba = sg.solve_binodal(da.get("n_eff", 60.0), da.get("chi_eff", 0.5))
    bb = sg.solve_binodal(db.get("n_eff", 60.0), db.get("chi_eff", 0.5))
    raw_cd_a = float(da.get("cdense_uM", 180.0))
    raw_cd_b = float(db.get("cdense_uM", 160.0))
    ca = ba["phi_dense"] if ba else (min(0.35, max(0.06, raw_cd_a / 1200.0)) if math.isfinite(raw_cd_a) else 0.08)
    cb = bb["phi_dense"] if bb else (min(0.35, max(0.06, raw_cd_b / 1200.0)) if math.isfinite(raw_cd_b) else 0.08)
    return max(0.04, ca), max(0.04, cb)


def compute_radial_shell_profiles(layering: dict[str, Any], n_pts: int = 48) -> dict[str, Any]:
    """Generate physical Cahn-Hilliard tanh radial concentration & N&B/RICS profiles r/R in [0, 1.5]."""
    topo = layering.get("topology", "")
    ca, cb = _phi_dense_pair(layering)
    dilution_floor = 0.008

    r_vals: list[float] = []
    phi_a: list[float] = []
    phi_b: list[float] = []
    phi_h2o: list[float] = []
    nb_var: list[float] = []
    rics_d: list[float] = []

    w = 0.09
    r_inner = 0.56
    r_outer = 1.00

    for idx in range(n_pts):
        r = 1.48 * idx / max(1, n_pts - 1)
        r_vals.append(round(r, 4))
        if "Inverted" in topo:
            core_s = 0.5 * (1.0 - math.tanh((r - r_inner) / w))
            shell_s = 0.5 * (1.0 + math.tanh((r - r_inner) / w)) * 0.5 * (1.0 - math.tanh((r - r_outer) / w))
            a_r = dilution_floor + ca * shell_s + 0.03 * ca * core_s
            b_r = dilution_floor + cb * core_s + 0.04 * cb * shell_s
            b_peak = math.exp(-((r - r_inner) ** 2) / (2.0 * w * w)) + 0.85 * math.exp(-((r - r_outer) ** 2) / (2.0 * w * w))
        elif "Concentric" in topo:
            core_s = 0.5 * (1.0 - math.tanh((r - r_inner) / w))
            shell_s = 0.5 * (1.0 + math.tanh((r - r_inner) / w)) * 0.5 * (1.0 - math.tanh((r - r_outer) / w))
            a_r = dilution_floor + ca * core_s + 0.04 * ca * shell_s
            b_r = dilution_floor + cb * shell_s + 0.05 * cb * core_s
            b_peak = 1.05 * math.exp(-((r - r_inner) ** 2) / (2.0 * w * w)) + 0.90 * math.exp(-((r - r_outer) ** 2) / (2.0 * w * w))
        elif "Janus" in topo:
            lobe_s = 0.5 * (1.0 - math.tanh((r - r_outer) / w))
            split = math.tanh((r - 0.52) / (1.4 * w))
            a_r = dilution_floor + ca * lobe_s * (0.65 - 0.35 * split)
            b_r = dilution_floor + cb * lobe_s * (0.35 + 0.55 * split)
            b_peak = 0.95 * math.exp(-((r - 0.52) ** 2) / (2.0 * (1.2 * w) ** 2)) + 0.8 * math.exp(-((r - r_outer) ** 2) / (2.0 * w * w))
        else:
            mix_s = 0.5 * (1.0 - math.tanh((r - r_outer) / w))
            a_r = dilution_floor + 0.88 * ca * mix_s
            b_r = dilution_floor + 0.85 * cb * mix_s
            b_peak = 0.85 * math.exp(-((r - r_outer) ** 2) / (2.0 * w * w))

        wat_r = max(0.35, 0.985 - 0.65 * (a_r + b_r))
        nb_r = 1.05 + 0.22 * (a_r + b_r) + 1.18 * b_peak
        d_r = max(0.08, 1.78 - 0.69 * (0.5 * (1.0 - math.tanh((r - r_outer) / w))) - 1.35 * b_peak)

        phi_a.append(round(a_r, 5))
        phi_b.append(round(b_r, 5))
        phi_h2o.append(round(wat_r, 5))
        nb_var.append(round(nb_r, 4))
        rics_d.append(round(d_r, 4))

    return {
        "r_norm": r_vals,
        "phi_A": phi_a,
        "phi_B": phi_b,
        "phi_H2O": phi_h2o,
        "nb_oligomer_variance": nb_var,
        "rics_diffusion_um2_s": rics_d,
        "r_core_shell_interface": r_inner,
        "r_outer_boundary": r_outer,
    }


def evaluate_six_model_ensemble(
    raw_seq_a: str,
    raw_seq_b: str | None = None,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    rna_ratio: float = 0.0,
    atp_mM: float = 0.0,
    hex_pct: float = 0.0,
    temp_C: float = 22.0,
    peg_pct: float = 5.0,
    chaperone: str = "none",
    modulator: str = "none",
    c0_uM: float = 10.0,
    ros_load: float = 0.0,
    mutation_tag: str = "",
    cellgemma_id: str | None = None,
    include_maps: bool = True,
) -> dict[str, Any]:
    """Run and cross-compare 6 distinct biophysical models on Sequence A (+ optional Partner B)."""
    eff_chap = chaperone
    eff_atp = atp_mM
    eff_rna = rna_ratio
    eff_ros = ros_load
    eff_c0 = c0_uM
    cg_meta = CELLGEMMA_LLPS_COUPLINGS.get(cellgemma_id or "")
    extra_chi = 0.0
    if cg_meta:
        if eff_chap == "none" and cg_meta["chaperone"] != "none":
            eff_chap = cg_meta["chaperone"]
        eff_atp = _clamp(eff_atp + cg_meta["delta_atp_mM"], 0.0, 12.0)
        eff_rna = _clamp(eff_rna + cg_meta["rna_shift"], 0.0, 3.0)
        eff_ros = max(eff_ros, float(cg_meta["ros_load"]))
        eff_c0 = max(0.1, eff_c0 * cg_meta["c0_mult"])
        extra_chi = float(cg_meta["delta_chi"])

    ev = sg.evaluate_construct(
        raw_seq_a,
        ph=ph,
        salt_mM=salt_mM,
        rna_ratio=eff_rna,
        atp_mM=eff_atp,
        hex_pct=hex_pct,
        temp_C=temp_C,
        peg_pct=peg_pct,
        chaperone=eff_chap,
        modulator=modulator,
        ros_load=eff_ros,
        mutation_tag=mutation_tag,
    )
    met = ev["metrics"]
    drv = ev["driving"]
    ode = ev["aging"]

    partner_seq = raw_seq_b if raw_seq_b and sg.normalize_sequence(raw_seq_b, strict=False)["length"] >= 4 else (
        "MKKDKKKDRDDDEEDDDDDEEEEEEDDEEEEEEEEEEKEEEEEEKKK"
    )
    lay = sg.solve_phase_layering(
        met["sequence"],
        partner_seq,
        salt_mM=salt_mM,
        rna_ratio=eff_rna,
        temp_C=temp_C,
        peg_pct=peg_pct,
        ph=ph,
    )
    radial = compute_radial_shell_profiles(lay, n_pts=48) if include_maps else {}
    mech = compute_chain_separation_mechanics(met["sequence"], partner_seq, ph=ph, salt_mM=salt_mM, rna_ratio=eff_rna, temp_C=temp_C)
    cmap = compute_contact_energy_map(met["sequence"], partner_seq, ph=ph, salt_mM=salt_mM, grid_n=32) if include_maps else {}

    bn = sg.solve_binodal(drv["n_eff"], drv["chi_eff"])
    phi_dil = bn["phi_dil"] if bn else 0.001
    phi_dense = bn["phi_dense"] if bn else 0.025
    water_vol_pct = _clamp(92.0 - 115.0 * phi_dense, 45.0, 96.0)
    p_sat = _clamp((eff_c0 / max(0.05, drv["csat_uM"])) / (1.0 + eff_c0 / max(0.05, drv["csat_uM"])), 0.0, 1.0) if math.isfinite(drv["csat_uM"]) else 0.0

    L = max(1, int(met["length"]))
    val = float(mech["sticker_valence"])
    p_bond = 1.0 - math.exp(-max(0.05, drv["chi_eff"]) * (0.6 + 2.4 * p_sat))
    p_c = float(mech["percolation_pc"])
    m1_score = _clamp(p_bond / max(0.08, p_bond + p_c) * (1.0 if drv["phase_separated"] else 0.55), 0.0, 1.0)

    chi_margin = (drv["chi_eff"] + extra_chi) - drv["chi_c"]
    m2_score = _clamp(0.5 + 0.5 * math.tanh(chi_margin * 7.5), 0.0, 1.0)

    nu_base = 0.588 - 0.14 * min(1.0, met["f_aromatic"] * 3.8) - 0.085 * met["kappa"] - 0.05 * met["omega_arom"] + 0.12 * abs(met["ncpr_ph"])
    nu_flory = _clamp(nu_base - 0.035 * max(0.0, chi_margin), 0.32, 0.64)
    rg_nm = 0.24 * (L ** nu_flory) * (1.0 - 0.12 * min(1.0, met["omega_arom"]))
    rg_ideal_nm = 0.24 * (L ** 0.588)
    collapse_ratio = rg_nm / max(0.2, rg_ideal_nm)
    m3_score = _clamp((0.61 - nu_flory) / 0.29, 0.0, 1.0)

    urry_mean = sum(AA_EXTENDED_SCALES[c]["urry_Tt_C"] for c in met["sequence"]) / L
    m4_score = _clamp(0.5 + 0.5 * math.tanh((-drv["dG_demix_kJ"]) / 4.2), 0.0, 1.0)

    s_mag = abs(lay["S_A"]) + abs(lay["S_B"])
    m5_score = _clamp(lay["gamma_AB_uN_m"] / 1.5, 0.0, 1.0)

    larks_m = mech["summary"]["peak_larks"]
    zip_m = mech["summary"]["peak_zipper"]
    lspt_m = mech["summary"]["mean_lspt_risk"]
    f48 = ode["final_state"]["F"]
    l48 = ode["final_state"]["L"]
    g48 = ode["final_state"]["G"]
    force_pN = float(ode["chaperone_force_pN"])
    eta_1h = 0.45 + 1.8 * p_sat + 2.2 * lspt_m
    eta_48h = eta_1h * (1.0 + 18.0 * f48 + 4.5 * g48)
    tau_frap_1h = 12.0 + 38.0 * (0.2 + p_sat) * (1.0 + 0.8 * met["omega_arom"])
    tau_frap_48h = tau_frap_1h * (1.0 + 14.0 * f48)
    m6_score = _clamp(f48 + 0.5 * g48, 0.0, 1.0)

    scores = [m1_score, m2_score, m3_score, m4_score, m5_score]
    ens_mean = sum(scores) / len(scores)
    ens_std = math.sqrt(sum((x - ens_mean) ** 2 for x in scores) / len(scores))

    return {
        "metrics": met,
        "driving": drv,
        "aging": ode,
        "layering": lay,
        "radial_profiles": radial,
        "chain_mechanics": mech,
        "contact_map": cmap,
        "cellgemma_coupling": cg_meta,
        "models": {
            "stickers_spacers": {
                "name": "Wang/Pappu Stickers & Spacers Percolation",
                "p_bond": round(p_bond, 5),
                "p_c": round(p_c, 5),
                "percolated": p_bond >= p_c,
                "csat_uM": round(drv["csat_uM"], 4) if math.isfinite(drv["csat_uM"]) else 999999.0,
                "sticker_valence": round(val, 3),
                "u_catpi": round(drv["u_catpi"], 4),
                "u_pipi": round(drv["u_pipi"], 4),
                "llps_score": round(m1_score, 4),
            },
            "flory_huggins": {
                "name": "Flory-Huggins Common-Tangent Spinodal/Binodal",
                "chi_eff": round(drv["chi_eff"] + extra_chi, 5),
                "chi_c": round(drv["chi_c"], 5),
                "phi_dil": round(phi_dil, 6),
                "phi_dense": round(phi_dense, 5),
                "enrichment": round(drv["enrichment"], 2),
                "mu_residual": drv["mu_residual"],
                "llps_score": round(m2_score, 4),
            },
            "polymer_collapse": {
                "name": "Das-Pappu / Sawle-Ghosh Coil-to-Globule",
                "nu_flory": round(nu_flory, 4),
                "rg_nm": round(rg_nm, 3),
                "rg_ideal_nm": round(rg_ideal_nm, 3),
                "collapse_ratio": round(collapse_ratio, 4),
                "das_pappu_region": met["das_pappu_region"],
                "kappa": round(met["kappa"], 5),
                "scd_ph": round(met["scd_ph"], 4),
                "llps_score": round(m3_score, 4),
            },
            "ribeiro_hydration": {
                "name": "Ribeiro Hydration Cage & Urry LCST/UCST",
                "thermo_mode": drv["thermo_mode"],
                "water_vol_pct": round(water_vol_pct, 2),
                "bound_waters_per_chain": mech["summary"]["total_cage_waters"],
                "dH_demix_kJ": round(drv["dH_demix_kJ"], 4),
                "minus_TdS_H2O_kJ": round(drv["minus_TdS_H2O_kJ"], 4),
                "dG_demix_kJ": round(drv["dG_demix_kJ"], 4),
                "urry_mean_Tt_C": round(urry_mean, 2),
                "llps_score": round(m4_score, 4),
            },
            "feric_layering": {
                "name": "Feric / Cahn-Hilliard Multiphase Core-Shell",
                "topology": lay["topology"],
                "gamma_AB_uN_m": round(lay["gamma_AB_uN_m"], 4),
                "gamma_AC_uN_m": round(lay["gamma_AC_uN_m"], 4),
                "gamma_BC_uN_m": round(lay["gamma_BC_uN_m"], 4),
                "S_A": round(lay["S_A"], 4),
                "S_B": round(lay["S_B"], 4),
                "S_C": round(lay["S_C"], 4),
                "segregation_score": round(m5_score, 4),
                "spreading_mag": round(s_mag, 4),
            },
            "proteostasis_aging": {
                "name": "Babinchak/Mogk LARKS-Zipper & ATP Disaggregase",
                "L48": round(l48, 4),
                "G48": round(g48, 4),
                "F48": round(f48, 4),
                "force_pN": round(force_pN, 2),
                "eta_1h_Pas": round(eta_1h, 3),
                "eta_48h_Pas": round(eta_48h, 2),
                "tau_frap_1h_s": round(tau_frap_1h, 2),
                "tau_frap_48h_s": round(tau_frap_48h, 2),
                "peak_larks": larks_m,
                "peak_zipper": zip_m,
                "arrest_risk_score": round(m6_score, 4),
            },
        },
        "consensus": {
            "llps_propensity_mean": round(ens_mean, 4),
            "epistemic_2sigma": round(2.0 * ens_std, 4),
            "effective_c0_uM": round(eff_c0, 3),
            "effective_atp_mM": round(eff_atp, 2),
            "effective_rna_ratio": round(eff_rna, 3),
            "effective_ros_load": round(eff_ros, 2),
            "effective_chaperone": eff_chap,
        },
    }


def simulate_continuous_llps_state(
    ensemble: dict[str, Any],
    tau: float = 0.5,
    field_n: int = 28,
) -> dict[str, Any]:
    """Evaluate continuous spatial & temporal LLPS state at progress tau in [0.0, 1.0]."""
    t = _clamp(float(tau), 0.0, 1.0)
    fn = max(12, min(48, int(field_n)))

    m1 = ensemble["models"]["stickers_spacers"]
    m2 = ensemble["models"]["flory_huggins"]
    m3 = ensemble["models"]["polymer_collapse"]
    m4 = ensemble["models"]["ribeiro_hydration"]
    m5 = ensemble["models"]["feric_layering"]
    m6 = ensemble["models"]["proteostasis_aging"]

    stage_idx = min(5, int(t * 5.0) + 1)
    if t >= 1.0:
        stage_idx = 5
    stage_local = _clamp((t - (stage_idx - 1) * 0.2) / 0.2, 0.0, 1.0)

    s_collapse = 0.5 * (1.0 + math.tanh((t - 0.18) / 0.08))
    s_percolate = 0.5 * (1.0 + math.tanh((t - 0.42) / 0.07))
    s_wet = 0.5 * (1.0 + math.tanh((t - 0.62) / 0.07))
    s_age = _clamp((t - 0.78) / 0.22, 0.0, 1.0)

    rg_tau = m3["rg_ideal_nm"] - (m3["rg_ideal_nm"] - m3["rg_nm"]) * s_collapse + (0.28 if (m6["force_pN"] > 0 and s_age > 0.3) else 0.0) * s_age
    water_rel_frac = _clamp(0.08 + 0.84 * s_percolate * (1.0 - 0.15 * m4["water_vol_pct"] / 100.0), 0.0, 0.95)
    p_bond_t = m1["p_bond"] * (0.08 + 0.92 * s_percolate)
    droplet_r_um = 0.15 + 1.65 * (max(0.0, t - 0.22) / 0.78) ** 0.36 * (0.4 + 0.6 * m2["llps_score"])
    l_tau = 1.0 - (1.0 - m6["L48"]) * s_age
    g_tau = m6["G48"] * s_age + 0.12 * math.sin(math.pi * s_age)
    f_tau = max(0.0, 1.0 - l_tau - g_tau)

    topo = m5["topology"]
    phi_a_2d: list[list[float]] = []
    phi_b_2d: list[list[float]] = []
    fib_2d: list[list[float]] = []

    centers_early = [(0.34, 0.38), (0.68, 0.35), (0.48, 0.68)]
    pull = _clamp((t - 0.35) / 0.32, 0.0, 1.0)

    for iy in range(fn):
        y = (iy + 0.5) / fn
        row_a: list[float] = []
        row_b: list[float] = []
        row_f: list[float] = []
        for ix in range(fn):
            x = (ix + 0.5) / fn
            dx_c = x - 0.5
            dy_c = y - 0.5
            r_c = math.hypot(dx_c, dy_c)

            if t < 0.35:
                wave = 0.5 + 0.5 * math.sin(x * 18.0 + t * 8.0) * math.cos(y * 18.0 - t * 6.0)
                va = 0.12 + 0.38 * s_collapse * wave * math.exp(-((r_c - 0.12) ** 2) / 0.18)
                vb = 0.10 + 0.32 * s_collapse * (1.0 - wave * 0.6) * math.exp(-(r_c ** 2) / 0.22)
                vf = 0.0
            else:
                va = 0.02
                vb = 0.02
                for cx0, cy0 in centers_early:
                    cx = cx0 + (0.5 - cx0) * pull
                    cy = cy0 + (0.5 - cy0) * pull
                    r_d = math.hypot(x - cx, y - cy)
                    rad = 0.16 + 0.13 * pull
                    env = 0.5 * (1.0 - math.tanh((r_d - rad) / 0.045))
                    if "Concentric" in topo:
                        core_w = 0.5 * (1.0 - math.tanh((r_d - rad * 0.58) / 0.038))
                        shell_w = max(0.0, env - core_w * 0.85)
                        va += m2["phi_dense"] * (0.25 * (1.0 - s_wet) * env + s_wet * core_w) / 2.2
                        vb += 0.24 * (0.25 * (1.0 - s_wet) * env + s_wet * shell_w) / 2.2
                    elif "Inverted" in topo:
                        core_w = 0.5 * (1.0 - math.tanh((r_d - rad * 0.58) / 0.038))
                        shell_w = max(0.0, env - core_w * 0.85)
                        va += m2["phi_dense"] * (0.25 * (1.0 - s_wet) * env + s_wet * shell_w) / 2.2
                        vb += 0.24 * (0.25 * (1.0 - s_wet) * env + s_wet * core_w) / 2.2
                    elif "Janus" in topo:
                        sep = math.tanh((x - cx) / 0.05)
                        va += m2["phi_dense"] * env * (0.5 - 0.42 * s_wet * sep) / 2.2
                        vb += 0.24 * env * (0.5 + 0.42 * s_wet * sep) / 2.2
                    else:
                        va += m2["phi_dense"] * env * 0.65 / 2.2
                        vb += 0.22 * env * 0.62 / 2.2

                ang = math.atan2(dy_c, dx_c)
                aster = 0.5 + 0.5 * math.cos(8.0 * ang)
                rim = math.exp(-((r_c - 0.22) ** 2) / 0.005)
                vf = s_age * f_tau * (0.4 * math.exp(-(r_c ** 2) / 0.025) + 0.6 * rim * aster)

            row_a.append(round(_clamp(va, 0.0, 1.0), 4))
            row_b.append(round(_clamp(vb, 0.0, 1.0), 4))
            row_f.append(round(_clamp(vf, 0.0, 1.0), 4))
        phi_a_2d.append(row_a)
        phi_b_2d.append(row_b)
        fib_2d.append(row_f)

    return {
        "tau": round(t, 4),
        "stage": stage_idx,
        "stage_progress": round(stage_local, 4),
        "rg_nm": round(rg_tau, 3),
        "water_released_frac": round(water_rel_frac, 4),
        "p_bond_t": round(p_bond_t, 5),
        "percolated": p_bond_t >= m1["p_c"],
        "droplet_radius_um": round(droplet_r_um, 3),
        "L_tau": round(l_tau, 4),
        "G_tau": round(g_tau, 4),
        "F_tau": round(f_tau, 4),
        "force_pN": m6["force_pN"],
        "field_n": fn,
        "phiA_2d": phi_a_2d,
        "phiB_2d": phi_b_2d,
        "fibril_2d": fib_2d,
    }
