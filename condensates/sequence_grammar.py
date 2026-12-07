"""Amino-acid sequence-level LLPS grammar, stickers-and-spacers thermodynamics,
multiphase core-shell layering, and aging/disaggregase ODE engine.

Implements Section 5 of the Assay Evidence Studio LLPS Grammar specification:
- Sequence normalization & residue sticker/spacer classification
- Discrete (Das & Pappu 2013 kappa) and pH-continuous (Henderson-Hasselbalch
  NCPR, Sawle & Ghosh 2015 SCD) charge patterning metrics
- Martin et al. (2020) aromatic clustering Omega_arom
- Kyte-Doolittle hydropathy & Uversky disorder margin
- Multi-mechanism sticker/spacer driving potential (Arg-Tyr vs Lys-Tyr
  cation-pi asymmetry, pi-pi stacking, Q/N/S H-bonding, Debye screening,
  Flory-Huggins common-tangent binodal solver for c_sat & c_dense)
- Ribeiro et al. (2019) hydration entropy (Delta H - T Delta S_H2O) UCST/LCST
- Reentrant RNA complex coacervation & ATP hydrotropy
- Feric et al. (2016) 3-phase spreading coefficients & core-shell topology
- 3-state [L, G, F] RK4 aging & chaperone/disaggregase rescue ODE
"""
from __future__ import annotations

import math
import re
from typing import Any

from scipy import optimize

STANDARD_AA = "ACDEFGHIKLMNPQRSTVWY"
STANDARD_AA_SET = frozenset(STANDARD_AA)

AROMATIC_STICKERS = frozenset("YFW")
CATIONIC_STICKERS = frozenset("RK")
ANIONIC_RESIDUES = frozenset("DE")
POLAR_STICKERS = frozenset("QNS")
FLEXIBLE_SPACERS = frozenset("GPAT")
HYDROPHOBIC_SPACERS = frozenset("VILMC")

KYTE_DOOLITTLE: dict[str, float] = {
    "A": 1.8, "R": -4.5, "N": -3.5, "D": -3.5, "C": 2.5,
    "Q": -3.5, "E": -3.5, "G": -0.4, "H": -3.2, "I": 4.5,
    "L": 3.8, "K": -3.9, "M": 1.9, "F": 2.8, "P": -1.6,
    "S": -0.8, "T": -0.7, "W": -0.9, "Y": -1.3, "V": 4.2,
}

# Residue biophysical table (20 standard amino acids)
RESIDUE_GRAMMAR_TABLE: dict[str, dict[str, Any]] = {
    "R": {"code": "R", "three": "Arg", "name": "Arginine", "role": "cationic_sticker", "group": "+", "catpi": 1.00, "pipi": 0.18, "hbond": 0.45, "kd": -4.5, "urry": -0.60, "pka": 12.5, "vol_A3": 173.4},
    "K": {"code": "K", "three": "Lys", "name": "Lysine", "role": "cationic_sticker", "group": "+", "catpi": 0.38, "pipi": 0.04, "hbond": 0.25, "kd": -3.9, "urry": -0.75, "pka": 10.5, "vol_A3": 168.6},
    "H": {"code": "H", "three": "His", "name": "Histidine", "role": "pH_switch_cation", "group": "+/0", "catpi": 0.32, "pipi": 0.30, "hbond": 0.40, "kd": -3.2, "urry": -0.15, "pka": 6.0, "vol_A3": 153.2},
    "D": {"code": "D", "three": "Asp", "name": "Aspartate", "role": "anionic_residue", "group": "-", "catpi": 0.00, "pipi": 0.00, "hbond": 0.35, "kd": -3.5, "urry": -0.95, "pka": 3.9, "vol_A3": 111.1},
    "E": {"code": "E", "three": "Glu", "name": "Glutamate", "role": "anionic_residue", "group": "-", "catpi": 0.00, "pipi": 0.00, "hbond": 0.35, "kd": -3.5, "urry": -0.90, "pka": 4.3, "vol_A3": 138.4},
    "Y": {"code": "Y", "three": "Tyr", "name": "Tyrosine", "role": "aromatic_sticker", "group": "Arom", "catpi": 1.00, "pipi": 0.74, "hbond": 0.42, "kd": -1.3, "urry": 0.85, "pka": 10.1, "vol_A3": 193.6},
    "F": {"code": "F", "three": "Phe", "name": "Phenylalanine", "role": "aromatic_sticker", "group": "Arom", "catpi": 0.62, "pipi": 0.63, "hbond": 0.05, "kd": 2.8, "urry": 0.92, "pka": None, "vol_A3": 189.9},
    "W": {"code": "W", "three": "Trp", "name": "Tryptophan", "role": "aromatic_sticker", "group": "Arom", "catpi": 1.15, "pipi": 0.85, "hbond": 0.18, "kd": -0.9, "urry": 1.00, "pka": None, "vol_A3": 227.8},
    "Q": {"code": "Q", "three": "Gln", "name": "Glutamine", "role": "polar_sticker", "group": "Pol", "catpi": 0.05, "pipi": 0.08, "hbond": 0.95, "kd": -3.5, "urry": -0.25, "pka": None, "vol_A3": 143.8},
    "N": {"code": "N", "three": "Asn", "name": "Asparagine", "role": "polar_sticker", "group": "Pol", "catpi": 0.04, "pipi": 0.07, "hbond": 0.88, "kd": -3.5, "urry": -0.30, "pka": None, "vol_A3": 114.1},
    "S": {"code": "S", "three": "Ser", "name": "Serine", "role": "polar_sticker", "group": "Pol", "catpi": 0.02, "pipi": 0.02, "hbond": 0.62, "kd": -0.8, "urry": -0.20, "pka": None, "vol_A3": 89.0},
    "G": {"code": "G", "three": "Gly", "name": "Glycine", "role": "flexible_spacer", "group": "Spc", "catpi": 0.00, "pipi": 0.02, "hbond": 0.12, "kd": -0.4, "urry": -0.10, "pka": None, "vol_A3": 60.1},
    "P": {"code": "P", "three": "Pro", "name": "Proline", "role": "flexible_spacer", "group": "Spc", "catpi": 0.02, "pipi": 0.04, "hbond": 0.08, "kd": -1.6, "urry": 0.15, "pka": None, "vol_A3": 112.7},
    "A": {"code": "A", "three": "Ala", "name": "Alanine", "role": "flexible_spacer", "group": "Spc", "catpi": 0.00, "pipi": 0.00, "hbond": 0.05, "kd": 1.8, "urry": 0.12, "pka": None, "vol_A3": 88.6},
    "T": {"code": "T", "three": "Thr", "name": "Threonine", "role": "flexible_spacer", "group": "Spc", "catpi": 0.01, "pipi": 0.01, "hbond": 0.45, "kd": -0.7, "urry": -0.05, "pka": None, "vol_A3": 116.1},
    "V": {"code": "V", "three": "Val", "name": "Valine", "role": "hydrophobic_spacer", "group": "Hyd", "catpi": 0.00, "pipi": 0.00, "hbond": 0.02, "kd": 4.2, "urry": 0.58, "pka": None, "vol_A3": 140.0},
    "I": {"code": "I", "three": "Ile", "name": "Isoleucine", "role": "hydrophobic_spacer", "group": "Hyd", "catpi": 0.00, "pipi": 0.00, "hbond": 0.02, "kd": 4.5, "urry": 0.72, "pka": None, "vol_A3": 166.7},
    "L": {"code": "L", "three": "Leu", "name": "Leucine", "role": "hydrophobic_spacer", "group": "Hyd", "catpi": 0.00, "pipi": 0.00, "hbond": 0.02, "kd": 3.8, "urry": 0.68, "pka": None, "vol_A3": 166.7},
    "M": {"code": "M", "three": "Met", "name": "Methionine", "role": "hydrophobic_spacer", "group": "Hyd", "catpi": 0.06, "pipi": 0.05, "hbond": 0.08, "kd": 1.9, "urry": 0.45, "pka": None, "vol_A3": 162.9},
    "C": {"code": "C", "three": "Cys", "name": "Cysteine", "role": "hydrophobic_spacer", "group": "Hyd", "catpi": 0.04, "pipi": 0.03, "hbond": 0.15, "kd": 2.5, "urry": 0.35, "pka": 8.3, "vol_A3": 108.5},
}

CHAPERONE_SPECS: dict[str, dict[str, Any]] = {
    "none": {"label": "None (Unsupervised Aging)", "force_pN": 0.0, "chi_shift": 0.0, "k_rescue_boost": 0.0, "k_disagg_boost": 0.0, "requires_atp": False},
    "shsp": {"label": "sHsp (HSPB1/B5 Holdase Shell)", "force_pN": 0.0, "chi_shift": -0.004, "k_rescue_boost": 0.06, "k_disagg_boost": 0.005, "requires_atp": False},
    "hsp70_hsp110": {"label": "Hsp70 + DNAJB1 + Hsp110 (Entropic Pulling)", "force_pN": 15.0, "chi_shift": -0.012, "k_rescue_boost": 0.14, "k_disagg_boost": 0.045, "requires_atp": True},
    "hsp70_hsp104": {"label": "Hsp70 + Hsp104/ClpB (6 A Pore-Loop Threading)", "force_pN": 32.0, "chi_shift": -0.022, "k_rescue_boost": 0.22, "k_disagg_boost": 0.110, "requires_atp": True},
    "kapbeta2": {"label": "Kapbeta2 / TNPO1 (PY-NLS Karyopherin Disaggregase)", "force_pN": 12.0, "chi_shift": -0.018, "k_rescue_boost": 0.18, "k_disagg_boost": 0.065, "requires_atp": False},
    "vcp_p97": {"label": "VCP / p97 (Cdc48 AAA+ Segregase)", "force_pN": 24.0, "chi_shift": -0.014, "k_rescue_boost": 0.12, "k_disagg_boost": 0.060, "requires_atp": True},
    "polyp": {"label": "Inorganic Polyphosphate (polyP Chemical Holdase)", "force_pN": 0.0, "chi_shift": -0.006, "k_rescue_boost": 0.09, "k_disagg_boost": 0.015, "requires_atp": False},
}

MODULATOR_SPECS: dict[str, dict[str, float]] = {
    "none": {"chi_shift": 0.0, "k_lg_scale": 1.0, "k_gf_scale": 1.0, "k_rescue_add": 0.0, "k_disagg_add": 0.0},
    "lipoamide": {"chi_shift": -0.008, "k_lg_scale": 0.55, "k_gf_scale": 0.45, "k_rescue_add": 0.05, "k_disagg_add": 0.01},
    "mitoxantrone": {"chi_shift": -0.012, "k_lg_scale": 0.65, "k_gf_scale": 0.55, "k_rescue_add": 0.04, "k_disagg_add": 0.01},
    "egcg": {"chi_shift": -0.006, "k_lg_scale": 0.72, "k_gf_scale": 0.30, "k_rescue_add": 0.03, "k_disagg_add": 0.035},
    "hexanediol": {"chi_shift": -0.030, "k_lg_scale": 0.40, "k_gf_scale": 0.90, "k_rescue_add": 0.08, "k_disagg_add": 0.00},
    "atp": {"chi_shift": -0.022, "k_lg_scale": 0.60, "k_gf_scale": 0.75, "k_rescue_add": 0.06, "k_disagg_add": 0.01},
}

STERIC_ZIPPER_MOTIFS = (
    "VQIVYK", "VQIINK", "GAVVTG", "VTAVA", "NNFGAI", "NFGAIL",
    "SYSSYG", "GFGGNVNF", "NVNFG", "GNYNN", "QQQQQQ", "GYNGFG",
)
LARKS_PATTERNS = (
    re.compile(r"[ST]Y[ST]G[ST]"),
    re.compile(r"SYSGYS"),
    re.compile(r"SYSSYG"),
    re.compile(r"GYNGFG"),
    re.compile(r"GFGGN[DV]NFG"),
    re.compile(r"SSGS[YG]"),
    re.compile(r"Y[GS]{2,3}Y"),
)
PY_NLS_PATTERN = re.compile(r"[RK][A-Z]{2,5}PY")


def normalize_sequence(raw_seq: str, strict: bool = False) -> dict[str, Any]:
    """Strip FASTA headers and whitespace, uppercase, and validate 20 standard amino acids."""
    lines = [
        line.strip()
        for line in str(raw_seq or "").splitlines()
        if line.strip() and not line.strip().startswith(">")
    ]
    joined = re.sub(r"\s+", "", "".join(lines)).upper()
    invalid_chars: list[str] = []
    cleaned_chars: list[str] = []
    seen_invalid: set[str] = set()
    for ch in joined:
        if ch in STANDARD_AA_SET:
            cleaned_chars.append(ch)
        else:
            if ch not in seen_invalid:
                seen_invalid.add(ch)
                invalid_chars.append(ch)
    cleaned = "".join(cleaned_chars)
    valid = len(cleaned) > 0 and len(invalid_chars) == 0
    if strict and not valid:
        raise ValueError(
            f"Invalid amino acid sequence (len={len(cleaned)}, invalid={invalid_chars})"
        )
    return {
        "sequence": cleaned,
        "raw_length": len(joined),
        "length": len(cleaned),
        "valid": valid,
        "invalid_chars": invalid_chars,
    }


def classify_residue(aa: str) -> str:
    """Return canonical sticker/spacer class for a single standard amino acid."""
    ch = aa.upper()
    if ch in AROMATIC_STICKERS:
        return "aromatic_sticker"
    if ch in CATIONIC_STICKERS or ch == "H":
        return "cationic_sticker"
    if ch in ANIONIC_RESIDUES:
        return "anionic_residue"
    if ch in POLAR_STICKERS:
        return "polar_sticker"
    if ch in FLEXIBLE_SPACERS:
        return "flexible_spacer"
    if ch in HYDROPHOBIC_SPACERS:
        return "hydrophobic_spacer"
    return "unknown"


def _continuous_residue_charge(aa: str, ph: float) -> float:
    if aa == "R":
        return 1.0 / (1.0 + 10.0 ** (ph - 12.5))
    if aa == "K":
        return 1.0 / (1.0 + 10.0 ** (ph - 10.5))
    if aa == "H":
        return 1.0 / (1.0 + 10.0 ** (ph - 6.0))
    if aa == "D":
        return -1.0 / (1.0 + 10.0 ** (3.9 - ph))
    if aa == "E":
        return -1.0 / (1.0 + 10.0 ** (4.3 - ph))
    return 0.0


def _discrete_residue_charge(aa: str, ph: float) -> int:
    if aa in ("R", "K"):
        return 1
    if aa in ("D", "E"):
        return -1
    if aa == "H" and ph < 6.0:
        return 1
    return 0


def _das_pappu_delta_charge(charges: list[int], g: int) -> float:
    L = len(charges)
    if L < g:
        return 0.0
    n_pos = sum(1 for q in charges if q > 0)
    n_neg = sum(1 for q in charges if q < 0)
    f_pos = n_pos / L
    f_neg = n_neg / L
    if f_pos + f_neg == 0.0:
        return 0.0
    sigma_glob = ((f_pos - f_neg) ** 2) / (f_pos + f_neg)
    n_blobs = L - g + 1
    total = 0.0
    for i in range(n_blobs):
        bp = 0
        bm = 0
        for q in charges[i : i + g]:
            if q > 0:
                bp += 1
            elif q < 0:
                bm += 1
        if bp + bm == 0:
            sigma_i = 0.0
        else:
            fp_i = bp / g
            fm_i = bm / g
            sigma_i = ((fp_i - fm_i) ** 2) / (fp_i + fm_i)
        diff = sigma_i - sigma_glob
        total += diff * diff
    return total / n_blobs


def compute_kappa(charges: list[int]) -> float:
    """Exact Das & Pappu (2013) charge asymmetry parameter kappa in [0, 1]."""
    L = len(charges)
    n_pos = sum(1 for q in charges if q > 0)
    n_neg = sum(1 for q in charges if q < 0)
    if n_pos == 0 or n_neg == 0 or L < 5:
        return 0.0
    n_zero = L - n_pos - n_neg
    diblock = [1] * n_pos + [0] * n_zero + [-1] * n_neg
    blob_sizes = (5, 6) if L >= 6 else (5,)
    ratio_sum = 0.0
    for g in blob_sizes:
        d_max = _das_pappu_delta_charge(diblock, g)
        if d_max > 1e-15:
            ratio_sum += _das_pappu_delta_charge(charges, g) / d_max
    return max(0.0, min(1.0, ratio_sum / len(blob_sizes)))


def _cyclic_delta_binary(bits: list[int], g: int) -> float:
    L = len(bits)
    if L < g or L == 0:
        return 0.0
    p = sum(bits) / L
    dbl = bits + bits
    win = sum(dbl[:g])
    total = 0.0
    for i in range(L):
        fi = win / g
        diff = fi - p
        total += diff * diff
        win += dbl[i + g] - dbl[i]
    return total / L


def compute_omega_arom(seq: str) -> float:
    """Martin et al. (2020) cyclic aromatic clustering parameter Omega_arom in [0, 1]."""
    L = len(seq)
    bits = [1 if aa in AROMATIC_STICKERS else 0 for aa in seq]
    n_arom = sum(bits)
    if n_arom <= 1 or n_arom >= L - 1 or L < 5:
        return 0.0
    diblock = [1] * n_arom + [0] * (L - n_arom)
    blob_sizes = (5, 6) if L >= 6 else (5,)
    ratio_sum = 0.0
    for g in blob_sizes:
        d_max = _cyclic_delta_binary(diblock, g)
        if d_max > 1e-15:
            ratio_sum += _cyclic_delta_binary(bits, g) / d_max
    return max(0.0, min(1.0, ratio_sum / len(blob_sizes)))


def compute_scd(q_cont: list[float]) -> float:
    """Sawle & Ghosh (2015) Sequence Charge Decoration (SCD) using continuous q_i(pH)."""
    L = len(q_cont)
    if L < 2:
        return 0.0
    charged = [(i, q) for i, q in enumerate(q_cont) if abs(q) > 1e-12]
    m = len(charged)
    if m < 2:
        return 0.0
    acc = 0.0
    for a in range(m - 1):
        i, qi = charged[a]
        for b in range(a + 1, m):
            j, qj = charged[b]
            acc += qi * qj * math.sqrt(j - i)
    return acc / L


def das_pappu_region(fcr: float, ncpr_discrete: float) -> str:
    """Assign Das & Pappu (2013) diagram-of-states region R1-R5."""
    abs_ncpr = abs(ncpr_discrete)
    if abs_ncpr > 0.35:
        return "R5" if ncpr_discrete > 0.0 else "R4"
    if fcr < 0.25:
        return "R1"
    if fcr <= 0.35:
        return "R2"
    return "R3"


def detect_sequence_motifs(seq: str) -> dict[str, Any]:
    """Scan sequence for LARKS, steric zippers, PY-NLS, RG/RGG repeats, and Cys redox sites."""
    larks_hits: list[dict[str, Any]] = []
    for pat in LARKS_PATTERNS:
        for m in pat.finditer(seq):
            larks_hits.append({"motif": m.group(0), "start": m.start() + 1, "end": m.end()})

    zipper_hits: list[dict[str, Any]] = []
    for zm in STERIC_ZIPPER_MOTIFS:
        start = 0
        while True:
            idx = seq.find(zm, start)
            if idx == -1:
                break
            zipper_hits.append({"motif": zm, "start": idx + 1, "end": idx + len(zm)})
            start = idx + 1

    py_nls_hits = [
        {"motif": m.group(0), "start": m.start() + 1, "end": m.end()}
        for m in PY_NLS_PATTERN.finditer(seq)
    ]
    rg_rgg_count = len(re.findall(r"RGG?", seq))
    cys_count = seq.count("C")
    return {
        "larks_count": len(larks_hits),
        "larks_hits": larks_hits[:12],
        "zipper_count": len(zipper_hits),
        "zipper_hits": zipper_hits[:12],
        "py_nls_count": len(py_nls_hits),
        "py_nls_hits": py_nls_hits[:6],
        "rg_rgg_count": rg_rgg_count,
        "cys_count": cys_count,
    }


def compute_sequence_metrics(raw_seq: str, ph: float = 7.4) -> dict[str, Any]:
    """Compute all residue composition, charge patterning, aromatic clustering, and Uversky metrics."""
    norm = normalize_sequence(raw_seq, strict=False)
    seq = norm["sequence"]
    L = len(seq)
    if L == 0:
        raise ValueError("Sequence contains zero valid amino acids.")

    counts = {aa: 0 for aa in STANDARD_AA}
    for aa in seq:
        counts[aa] += 1

    n_arom = counts["Y"] + counts["F"] + counts["W"]
    n_cat = counts["R"] + counts["K"]
    n_his = counts["H"]
    n_ani = counts["D"] + counts["E"]
    n_pol = counts["Q"] + counts["N"] + counts["S"]
    n_spc = counts["G"] + counts["P"] + counts["A"] + counts["T"]
    n_hyd = counts["V"] + counts["I"] + counts["L"] + counts["M"] + counts["C"]

    q_disc = [_discrete_residue_charge(aa, ph) for aa in seq]
    q_cont = [_continuous_residue_charge(aa, ph) for aa in seq]

    n_pos_disc = sum(1 for q in q_disc if q > 0)
    n_neg_disc = sum(1 for q in q_disc if q < 0)
    f_plus = n_pos_disc / L
    f_minus = n_neg_disc / L
    fcr = f_plus + f_minus
    ncpr_disc = f_plus - f_minus
    ncpr_ph = sum(q_cont) / L
    ncpr_disc = 0.0 if abs(ncpr_disc) < 1e-12 else ncpr_disc
    ncpr_ph = 0.0 if abs(ncpr_ph) < 1e-12 else ncpr_ph

    kappa = compute_kappa(q_disc)
    scd_ph = compute_scd(q_cont)
    omega_arom = compute_omega_arom(seq)
    kappa = 0.0 if abs(kappa) < 1e-12 else kappa
    scd_ph = 0.0 if abs(scd_ph) < 1e-12 else scd_ph
    omega_arom = 0.0 if abs(omega_arom) < 1e-12 else omega_arom

    mean_kd = sum(KYTE_DOOLITTLE[aa] for aa in seq) / L
    h_norm = (mean_kd + 4.5) / 9.0
    d_uversky = 2.785 * h_norm - 1.151 - abs(ncpr_disc)
    region = das_pappu_region(fcr, ncpr_disc)
    motifs = detect_sequence_motifs(seq)

    return {
        "sequence": seq,
        "valid": norm["valid"],
        "invalid_chars": norm["invalid_chars"],
        "length": L,
        "ph": ph,
        "counts": counts,
        "n_aromatic": n_arom,
        "n_cationic": n_cat,
        "n_histidine": n_his,
        "n_anionic": n_ani,
        "n_polar": n_pol,
        "n_flexible_spacer": n_spc,
        "n_hydrophobic_spacer": n_hyd,
        "f_aromatic": n_arom / L,
        "f_plus": f_plus,
        "f_minus": f_minus,
        "fcr": fcr,
        "ncpr_discrete": ncpr_disc,
        "ncpr_ph": ncpr_ph,
        "kappa": kappa,
        "scd_ph": scd_ph,
        "omega_arom": omega_arom,
        "mean_kd": mean_kd,
        "h_norm": h_norm,
        "d_uversky": d_uversky,
        "is_idr": d_uversky < 0.0,
        "das_pappu_region": region,
        "motifs": motifs,
    }


def fh_critical(n_eff: float) -> tuple[float, float]:
    """Exact Flory-Huggins critical volume fraction phi_c and chi_c."""
    sn = math.sqrt(n_eff)
    return 1.0 / (1.0 + sn), 0.5 * ((1.0 + 1.0 / sn) ** 2)


def fh_spinodal(n_eff: float, chi: float) -> tuple[float, float] | None:
    """Exact quadratic spinodal compositions (phi_s1, phi_s2) where f''(phi) = 0."""
    _, chi_c = fh_critical(n_eff)
    if chi <= chi_c + 1e-9:
        return None
    a = 2.0 * chi * n_eff
    b = -(2.0 * chi * n_eff + 1.0 - n_eff)
    disc = b * b - 4.0 * a
    if disc <= 0.0:
        return None
    sd = math.sqrt(disc)
    return (-b - sd) / (2.0 * a), (-b + sd) / (2.0 * a)


def _fh_mu_log(lp: float, n_eff: float, chi: float) -> tuple[float, float]:
    """Flory-Huggins chemical potentials evaluated at log(phi)=lp without float64 underflow."""
    if lp >= -36.0:
        p = math.exp(lp)
        one_m = 1.0 - p
        mu_s = math.log1p(-p) + (1.0 - 1.0 / n_eff) * p + chi * p * p
        mu_p = lp - (n_eff - 1.0) * one_m + chi * n_eff * one_m * one_m
    else:
        mu_s = 0.0
        mu_p = lp - (n_eff - 1.0) + chi * n_eff
    return mu_s, mu_p


def fh_mu(phi: float, n_eff: float, chi: float) -> tuple[float, float]:
    """Flory-Huggins solvent and polymer chemical potentials (mu_s, mu_p) in kBT."""
    p = max(1e-300, min(1.0 - 1e-15, phi))
    one_m = 1.0 - p
    mu_s = math.log1p(-p) + (1.0 - 1.0 / n_eff) * p + chi * p * p
    mu_p = math.log(p) - (n_eff - 1.0) * one_m + chi * n_eff * one_m * one_m
    return mu_s, mu_p


def solve_binodal(n_eff: float, chi: float) -> dict[str, float] | None:
    """Exact common-tangent Flory-Huggins coexistence solver."""
    spin = fh_spinodal(n_eff, chi)
    if spin is None:
        return None
    phi_s1, phi_s2 = spin
    if phi_s2 - phi_s1 <= 1e-7:
        return None
    _, mu_p_s1 = fh_mu(phi_s1, n_eff, chi)

    hi2_limit = 1.0 - 1e-13
    hi2 = hi2_limit
    if fh_mu(hi2_limit, n_eff, chi)[1] > mu_p_s1:
        hi2 = float(
            optimize.brentq(
                lambda p: fh_mu(p, n_eff, chi)[1] - mu_p_s1,
                phi_s2 + 1e-12 * (1.0 - phi_s2),
                hi2_limit,
                xtol=1e-13,
                rtol=1e-13,
            )
        )
        while hi2 > phi_s2 and fh_mu(hi2, n_eff, chi)[1] >= mu_p_s1:
            hi2 -= 1e-14 * max(1.0, hi2)

    def _match_lp1(phi2: float) -> tuple[float, float]:
        _, mu_p2 = fh_mu(phi2, n_eff, chi)

        def dp_mu(lp: float) -> float:
            return _fh_mu_log(lp, n_eff, chi)[1] - mu_p2

        hi = math.log(phi_s1)
        if dp_mu(hi) <= 0.0:
            return hi, phi_s1
        lo = min(-30.0, mu_p2 + (n_eff - 1.0) - chi * n_eff - 10.0)
        while dp_mu(lo) >= 0.0 and lo > -1e6:
            lo -= 50.0
        lp1 = float(optimize.brentq(dp_mu, lo, hi, xtol=1e-13, rtol=1e-13))
        phi1_val = math.exp(lp1) if lp1 > -745.0 else 0.0
        return lp1, phi1_val

    def dm_solvent(phi2: float) -> float:
        lp1, _ = _match_lp1(phi2)
        return _fh_mu_log(lp1, n_eff, chi)[0] - fh_mu(phi2, n_eff, chi)[0]

    span = hi2 - phi_s2
    lo2 = phi_s2 + 1e-6 * span
    hi2_in = hi2 - 1e-6 * span
    if dm_solvent(lo2) * dm_solvent(hi2_in) > 0.0:
        lo2 = phi_s2 + 1e-9 * span
        hi2_in = hi2 - 1e-9 * span
    if dm_solvent(lo2) * dm_solvent(hi2_in) > 0.0:
        lo2 = phi_s2 + 1e-12 * span
        hi2_in = hi2 - 1e-12 * span

    phi2 = float(optimize.brentq(dm_solvent, lo2, hi2_in, xtol=1e-13, rtol=1e-13))
    lp1, phi1 = _match_lp1(phi2)
    m1 = _fh_mu_log(lp1, n_eff, chi)
    m2 = fh_mu(phi2, n_eff, chi)
    mu_res = max(abs(m1[0] - m2[0]), abs(m1[1] - m2[1]))
    return {
        "phi_dil": phi1,
        "phi_dense": phi2,
        "phi_s1": phi_s1,
        "phi_s2": phi_s2,
        "mu_residual": mu_res,
    }


def compute_driving_forces(
    metrics: dict[str, Any],
    salt_mM: float = 150.0,
    rna_ratio: float = 0.0,
    atp_mM: float = 0.0,
    hex_pct: float = 0.0,
    temp_C: float = 22.0,
    peg_pct: float = 5.0,
    chaperone: str = "none",
    modulator: str = "none",
) -> dict[str, Any]:
    """Compute residue-level driving potential components, hydration entropy, RNA co-condensation, and c_sat."""
    c = metrics["counts"]
    L = float(metrics["length"])
    n_R, n_K = float(c["R"]), float(c["K"])
    n_Y, n_F, n_W = float(c["Y"]), float(c["F"]), float(c["W"])
    n_Q, n_N, n_S = float(c["Q"]), float(c["N"]), float(c["S"])
    n_plus = float(metrics["f_plus"] * L)
    n_minus = float(metrics["f_minus"] * L)
    n_arom = float(metrics["n_aromatic"])

    # Section 5.3.1 exact sticker potentials
    u_catpi = (
        1.00 * n_R * n_Y
        + 0.62 * n_R * n_F
        + 1.15 * n_R * n_W
        + 0.38 * n_K * n_Y
        + 0.22 * n_K * n_F
        + 0.45 * n_K * n_W
    ) / L
    u_pipi = (
        0.55 * n_Y * n_Y
        + 0.40 * n_F * n_F
        + 0.72 * n_W * n_W
        + 0.48 * n_Y * n_F
        + 0.64 * n_Y * n_W
    ) / L
    u_qns = 0.24 * ((n_Q + 0.90 * n_N + 0.55 * n_S) ** 2) / (L ** 1.5)

    f_scr = math.exp(-max(0.0, salt_mM) / 220.0)
    alpha_scd = 0.014
    beta_ncpr = 0.28
    u_elec_pattern = (-alpha_scd * metrics["scd_ph"] * f_scr) + 0.0
    u_ncpr_penalty = (-beta_ncpr * (metrics["ncpr_ph"] ** 2) * L * f_scr) + 0.0
    u_hydrophobic = 0.18 * (metrics["n_hydrophobic_spacer"] / L)

    # Effective polymer length & sequence-derived chi_seq
    n_eff = max(18.0, min(140.0, 12.0 + 0.22 * L))
    _, chi_c = fh_critical(n_eff)

    # Hydration & thermo classification (Ribeiro et al. 2019)
    f_hyd = metrics["n_hydrophobic_spacer"] / L
    f_pro = c["P"] / L
    f_catpi_arom = (n_R + n_K + n_arom) / L
    lcst_score = 1.6 * f_hyd + 0.9 * f_pro + 0.25 * max(0.0, metrics["mean_kd"] + 1.5) - 1.35 * f_catpi_arom - 0.25 * metrics["fcr"]
    if lcst_score > 0.38:
        thermo_mode = "LCST"
    elif lcst_score > 0.24 and f_catpi_arom > 0.10:
        thermo_mode = "Dual-Thermo"
    else:
        thermo_mode = "UCST"

    if thermo_mode == "LCST":
        dH_base = 1.4 + 2.8 * f_hyd
        dS_h2o_base = 10.5 + 14.0 * f_hyd
    elif thermo_mode == "Dual-Thermo":
        dH_base = -0.35 + 1.8 * f_hyd
        dS_h2o_base = 8.4 + 7.0 * f_hyd
    else:
        dH_base = -1.1 - 0.12 * (u_catpi + u_pipi)
        dS_h2o_base = 5.4 + 1.45 * (u_catpi + u_pipi) + 5.5 * f_hyd

    temp_K = 273.15 + temp_C
    dH_demix_kJ = dH_base + 0.08 * max(0.0, atp_mM)
    minus_TdS_H2O_kJ = -(temp_K * dS_h2o_base) / 1000.0 + 0.14 * max(0.0, atp_mM)
    dG_demix_kJ = dH_demix_kJ + minus_TdS_H2O_kJ

    # Reentrant RNA complex coacervation (charge-neutrality peak + excess inversion)
    r_star = max(0.05, (n_plus - n_minus + 0.3 * n_arom) / 12.0)
    r_rna = max(0.0, rna_ratio)
    if r_rna > 0.0:
        x_rna = r_rna / r_star
        rna_affinity = 0.045 + 0.16 * ((n_R + 0.55 * n_K) / L) + 0.06 * (n_arom / L)
        reentrant_term = (2.0 * x_rna) / (1.0 + x_rna * x_rna) - 0.52 * max(0.0, x_rna - 1.5)
        dchi_rna = rna_affinity * reentrant_term * f_scr
        if x_rna < 0.15:
            rna_regime = "Sub-stoichiometric RNA"
        elif x_rna <= 1.8:
            rna_regime = "Reentrant Coacervation Peak"
        else:
            rna_regime = "Charge-Inversion Dissolution (RNA Excess)"
    else:
        dchi_rna = 0.0
        rna_regime = "RNA-Free Regime"

    # Total sequence interaction strength -> Flory-Huggins chi_seq (smoothly bounded so c_sat spans 0.1..300 uM)
    raw_drive = 0.030 * u_catpi + 0.024 * u_pipi + 0.024 * u_qns + 0.042 * u_hydrophobic
    sticker_density = 0.155 * math.tanh(raw_drive / 0.11)
    pattern_term = 0.028 * u_elec_pattern + 0.14 * u_ncpr_penalty + 0.016 * (metrics["kappa"] if metrics["fcr"] > 0.18 else 0.0)
    motif_bonus = 0.005 * min(4, metrics["motifs"]["larks_count"] + metrics["motifs"]["zipper_count"])
    chi_seq = chi_c - 0.032 + sticker_density + pattern_term + motif_bonus

    if thermo_mode == "UCST":
        dchi_temp = 0.0038 * (22.0 - temp_C)
    elif thermo_mode == "LCST":
        dchi_temp = 0.0038 * (temp_C - 37.0)
    else:
        dchi_temp = 0.00018 * ((temp_C - 28.0) ** 2) - 0.005

    chap_shift = CHAPERONE_SPECS.get(chaperone, CHAPERONE_SPECS["none"])["chi_shift"]
    mod_shift = MODULATOR_SPECS.get(modulator, MODULATOR_SPECS["none"])["chi_shift"]
    dchi_peg = 0.0052 * peg_pct
    dchi_hex = -0.024 * max(0.0, hex_pct)
    dchi_atp = -0.011 * max(0.0, atp_mM)
    dchi_salt = -0.00018 * max(0.0, salt_mM - 150.0) * (0.4 + 0.8 * metrics["fcr"]) + 0.00004 * (salt_mM - 150.0) * (n_arom / L)

    chi_eff = max(0.32, chi_seq + dchi_temp + dchi_peg + dchi_hex + dchi_atp + dchi_salt + dchi_rna + chap_shift + mod_shift)

    c_ref_uM = 580.0
    binodal = solve_binodal(n_eff, chi_eff)
    if binodal is None:
        csat_uM = float("inf")
        cdense_uM = c_ref_uM * (1.0 / n_eff)
        enrichment = 1.0
        phase_separated = False
        mu_residual = 0.0
    else:
        csat_uM = binodal["phi_dil"] * c_ref_uM
        cdense_uM = binodal["phi_dense"] * c_ref_uM
        enrichment = cdense_uM / max(1e-9, csat_uM)
        phase_separated = True
        mu_residual = binodal["mu_residual"]

    dg_drive = -(u_catpi + u_pipi + u_qns + max(-2.0, u_elec_pattern + u_ncpr_penalty) + u_hydrophobic)
    return {
        "n_eff": n_eff,
        "chi_c": chi_c,
        "chi_seq": chi_seq,
        "chi_eff": chi_eff,
        "u_catpi": u_catpi,
        "u_pipi": u_pipi,
        "u_qns": u_qns,
        "u_elec_pattern": u_elec_pattern,
        "u_ncpr_penalty": u_ncpr_penalty,
        "u_hydrophobic": u_hydrophobic,
        "f_scr": f_scr,
        "dg_drive_kBT": dg_drive,
        "thermo_mode": thermo_mode,
        "dH_demix_kJ": dH_demix_kJ,
        "dS_h2o_J_molK": dS_h2o_base,
        "minus_TdS_H2O_kJ": minus_TdS_H2O_kJ,
        "dG_demix_kJ": dG_demix_kJ,
        "r_star_rna": r_star,
        "rna_ratio": r_rna,
        "dchi_rna": dchi_rna,
        "rna_regime": rna_regime,
        "csat_uM": csat_uM,
        "cdense_uM": cdense_uM,
        "enrichment": enrichment,
        "phase_separated": phase_separated,
        "mu_residual": mu_residual,
    }


def solve_phase_layering(
    seq_a: str,
    seq_b: str,
    salt_mM: float = 150.0,
    rna_ratio: float = 0.0,
    temp_C: float = 22.0,
    peg_pct: float = 5.0,
    ph: float = 7.4,
) -> dict[str, Any]:
    """Feric et al. (2016) 3-phase interfacial tension & core-shell spreading solver."""
    ma = compute_sequence_metrics(seq_a, ph=ph)
    mb = compute_sequence_metrics(seq_b, ph=ph)
    da = compute_driving_forces(ma, salt_mM=salt_mM, rna_ratio=rna_ratio, temp_C=temp_C, peg_pct=peg_pct)
    db = compute_driving_forces(mb, salt_mM=salt_mM, rna_ratio=rna_ratio, temp_C=temp_C, peg_pct=peg_pct)

    excess_a = max(0.0, da["chi_eff"] - da["chi_c"])
    excess_b = max(0.0, db["chi_eff"] - db["chi_c"])
    pack_a = ma["f_aromatic"] + 0.65 * ma["f_plus"] + 0.85 * max(0.0, ma["h_norm"] - 0.32)
    pack_b = mb["f_aromatic"] + 0.65 * mb["f_plus"] + 0.85 * max(0.0, mb["h_norm"] - 0.32)

    gamma_ac = 0.22 + 8.0 * excess_a + 3.2 * pack_a
    gamma_bc = 0.22 + 8.0 * excess_b + 3.2 * pack_b

    d_ncpr = abs(ma["ncpr_ph"] - mb["ncpr_ph"])
    d_kd = abs(ma["mean_kd"] - mb["mean_kd"]) / 9.0
    d_catpi = abs(da["u_catpi"] - db["u_catpi"]) / (1.0 + da["u_catpi"] + db["u_catpi"])
    d_qns = abs(da["u_qns"] - db["u_qns"]) / (1.0 + da["u_qns"] + db["u_qns"])
    rna_split = 0.12 * abs(da["dchi_rna"] - db["dchi_rna"])
    gamma_ab = 1.05 * d_ncpr + 1.15 * d_kd + 0.45 * d_catpi + 0.35 * d_qns + rna_split

    s_a = gamma_bc - (gamma_ab + gamma_ac)
    s_b = gamma_ac - (gamma_ab + gamma_bc)
    s_c = gamma_ab - (gamma_ac + gamma_bc)

    if gamma_ab < 0.08:
        topology = "Homogeneous Co-Mixed Condensate"
    elif s_b > 0.0:
        topology = "Concentric Core-Shell (A core inside B shell)"
    elif s_a > 0.0:
        topology = "Inverted Core-Shell (B core inside A shell)"
    else:
        topology = "Partial Wetting / Janus Demixed"

    kp_a_in_b = math.exp(max(-4.0, min(6.0, 2.2 * (da["chi_eff"] - da["chi_c"]) - 1.1 * gamma_ab)))

    return {
        "gamma_AC_uN_m": gamma_ac,
        "gamma_BC_uN_m": gamma_bc,
        "gamma_AB_uN_m": gamma_ab,
        "S_A": s_a,
        "S_B": s_b,
        "S_C": s_c,
        "topology": topology,
        "client_kp": kp_a_in_b,
        "driving_a": da,
        "driving_b": db,
    }


def simulate_aging_ode(
    metrics: dict[str, Any],
    driving: dict[str, Any],
    chaperone: str = "none",
    modulator: str = "none",
    atp_mM: float = 2.0,
    ros_load: float = 0.0,
    mutation_tag: str = "",
    t_max_h: float = 48.0,
    dt_h: float = 0.25,
    initial_state: tuple[float, float, float] = (1.0, 0.0, 0.0),
) -> dict[str, Any]:
    """Integrate 3-state [L(t), G(t), F(t)] aging & disaggregase/proteostasis rescue ODE via RK4."""
    motifs = metrics["motifs"]
    qns_frac = metrics["n_polar"] / metrics["length"]
    larks_term = 0.018 * min(6, motifs["larks_count"])
    omega_term = 0.045 * (metrics["omega_arom"] ** 1.4)
    qns_term = 0.032 * qns_frac
    zipper_term = 0.024 * min(5, motifs["zipper_count"])

    mut_upper = mutation_tag.upper()
    mut_boost = 0.0
    for tag, val in (("P301L", 0.065), ("P301S", 0.055), ("G156E", 0.085), ("D262V", 0.075), ("D290V", 0.075), ("S20G", 0.060), ("A53T", 0.050), ("AT8", 0.035)):
        if tag in mut_upper:
            mut_boost += val

    dense_accel = 1.35 if driving["phase_separated"] else 0.18

    chap = CHAPERONE_SPECS.get(chaperone, CHAPERONE_SPECS["none"])
    mod = MODULATOR_SPECS.get(modulator, MODULATOR_SPECS["none"])

    atp_factor = min(1.5, max(0.0, atp_mM) / 2.0) if chap["requires_atp"] else 1.0
    ros_clamped = max(0.0, min(1.0, ros_load))
    polyp_ros_boost = 1.0 + 0.85 * ros_clamped if chaperone == "polyp" else 1.0
    ros_damage = 1.0 + 0.65 * ros_clamped * (0.35 if chaperone in ("polyp", "shsp") else 1.0)

    py_nls_bonus = 1.35 if (chaperone == "kapbeta2" and motifs["py_nls_count"] > 0) else 1.0

    k_lg = max(0.002, (0.014 + larks_term + omega_term + qns_term + 0.4 * mut_boost) * dense_accel * mod["k_lg_scale"])
    k_gf = max(0.001, (0.008 + zipper_term + mut_boost + 0.35 * omega_term) * dense_accel * ros_damage * mod["k_gf_scale"])

    k_rescue_gl = max(0.0, chap["k_rescue_boost"] * atp_factor * polyp_ros_boost * py_nls_bonus + mod["k_rescue_add"])
    k_disagg_fg = max(0.0, chap["k_disagg_boost"] * atp_factor * polyp_ros_boost * py_nls_bonus + mod["k_disagg_add"])

    def rhs(state: tuple[float, float, float]) -> tuple[float, float, float]:
        L_val, G_val, F_val = state
        dL = -k_lg * L_val + k_rescue_gl * G_val
        dG = k_lg * L_val - (k_rescue_gl + k_gf) * G_val + k_disagg_fg * F_val
        dF = k_gf * G_val - k_disagg_fg * F_val
        return dL, dG, dF

    n_steps = int(round(t_max_h / dt_h))
    state = tuple(float(v) for v in initial_state)
    s_sum = sum(state)
    state = (state[0] / s_sum, state[1] / s_sum, state[2] / s_sum)

    trajectory: list[dict[str, float]] = []
    for step in range(n_steps + 1):
        t_now = round(step * dt_h, 4)
        if step % 4 == 0 or step == n_steps:
            trajectory.append({
                "t_h": t_now,
                "L": state[0],
                "G": state[1],
                "F": state[2],
                "mass_sum": state[0] + state[1] + state[2],
            })
        if step == n_steps:
            break
        k1 = rhs(state)
        s2 = (state[0] + 0.5 * dt_h * k1[0], state[1] + 0.5 * dt_h * k1[1], state[2] + 0.5 * dt_h * k1[2])
        k2 = rhs(s2)
        s3 = (state[0] + 0.5 * dt_h * k2[0], state[1] + 0.5 * dt_h * k2[1], state[2] + 0.5 * dt_h * k2[2])
        k3 = rhs(s3)
        s4 = (state[0] + dt_h * k3[0], state[1] + dt_h * k3[1], state[2] + dt_h * k3[2])
        k4 = rhs(s4)
        nxt = (
            max(0.0, state[0] + (dt_h / 6.0) * (k1[0] + 2.0 * k2[0] + 2.0 * k3[0] + k4[0])),
            max(0.0, state[1] + (dt_h / 6.0) * (k1[1] + 2.0 * k2[1] + 2.0 * k3[1] + k4[1])),
            max(0.0, state[2] + (dt_h / 6.0) * (k1[2] + 2.0 * k2[2] + 2.0 * k3[2] + k4[2])),
        )
        norm_s = nxt[0] + nxt[1] + nxt[2]
        state = (nxt[0] / norm_s, nxt[1] / norm_s, nxt[2] / norm_s)

    final_pt = trajectory[-1]
    if final_pt["F"] >= 0.45:
        aging_regime = "Cross-beta Steric-Zipper Fibril"
    elif final_pt["G"] >= 0.35:
        aging_regime = "Viscoelastic Gel / LARKS Arrest"
    else:
        aging_regime = "Reversible Liquid Droplet"

    return {
        "k_LG_per_h": k_lg,
        "k_GF_per_h": k_gf,
        "k_rescue_GL_per_h": k_rescue_gl,
        "k_disagg_FG_per_h": k_disagg_fg,
        "chaperone": chaperone,
        "chaperone_force_pN": chap["force_pN"],
        "modulator": modulator,
        "final_state": final_pt,
        "aging_regime": aging_regime,
        "trajectory": trajectory,
    }


def evaluate_construct(
    raw_seq: str,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    rna_ratio: float = 0.0,
    atp_mM: float = 0.0,
    hex_pct: float = 0.0,
    temp_C: float = 22.0,
    peg_pct: float = 5.0,
    chaperone: str = "none",
    modulator: str = "none",
    ros_load: float = 0.0,
    mutation_tag: str = "",
) -> dict[str, Any]:
    """End-to-end sequence-to-LLPS evaluation combining grammar, thermodynamics, and aging ODE."""
    metrics = compute_sequence_metrics(raw_seq, ph=ph)
    driving = compute_driving_forces(
        metrics,
        salt_mM=salt_mM,
        rna_ratio=rna_ratio,
        atp_mM=atp_mM,
        hex_pct=hex_pct,
        temp_C=temp_C,
        peg_pct=peg_pct,
        chaperone=chaperone,
        modulator=modulator,
    )
    aging = simulate_aging_ode(
        metrics,
        driving,
        chaperone=chaperone,
        modulator=modulator,
        atp_mM=atp_mM if atp_mM > 0.0 else 2.0,
        ros_load=ros_load,
        mutation_tag=mutation_tag,
    )
    return {
        "metrics": metrics,
        "driving": driving,
        "aging": aging,
    }


def _intrinsic_sticker_weight(aa: str, ph: float) -> float:
    if aa == "W":
        return 1.00
    if aa == "Y":
        return 0.90
    if aa == "R":
        return 0.86
    if aa == "F":
        return 0.68
    if aa == "Q":
        return 0.42
    if aa == "N":
        return 0.38
    if aa == "K":
        return 0.34
    if aa == "H":
        qh = 1.0 / (1.0 + (10.0 ** (ph - 6.0)))
        return 0.14 + 0.26 * qh
    if aa == "S":
        return 0.24
    if aa in ("D", "E"):
        return 0.22
    if aa in ("C", "M"):
        return 0.24
    if aa in ("V", "I", "L"):
        return 0.22
    return 0.06


def compute_residue_llps_profile(
    raw_seq: str,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    window: int = 5,
) -> dict[str, Any]:
    """Compute sliding-window residue interaction density, local charge blocks, LSPT motif risk, and Rubinstein-Semenov percolation."""
    metrics = compute_sequence_metrics(raw_seq, ph=ph)
    seq = metrics["sequence"]
    L = metrics["length"]
    half = max(1, int(window) // 2)
    f_scr = math.exp(-max(0.0, salt_mM) / 220.0)

    q_cont = [_continuous_residue_charge(aa, ph) for aa in seq]
    kd_norm = [(KYTE_DOOLITTLE[aa] + 4.5) / 9.0 for aa in seq]
    intrinsic = [_intrinsic_sticker_weight(aa, ph) for aa in seq]

    motifs = metrics["motifs"]
    motif_risk = [0.0] * L
    for hit in motifs["larks_hits"]:
        for p in range(max(0, hit["start"] - 1), min(L, hit["end"])):
            motif_risk[p] += 0.45
    for hit in motifs["zipper_hits"]:
        for p in range(max(0, hit["start"] - 1), min(L, hit["end"])):
            motif_risk[p] += 0.85

    local_charge: list[float] = []
    local_hydropathy: list[float] = []
    local_sticker_density: list[float] = []
    lspt_nucleation_risk: list[float] = []
    residue_records: list[dict[str, Any]] = []

    for i in range(L):
        lo = max(0, i - half)
        hi = min(L, i + half + 1)
        wlen = float(hi - lo)
        mean_q = sum(q_cont[lo:hi]) / wlen
        mean_h = sum(kd_norm[lo:hi]) / wlen
        mean_int = sum(intrinsic[lo:hi]) / wlen
        arom_win = sum(1.0 for k in range(lo, hi) if seq[k] in AROMATIC_STICKERS) / wlen

        aa_i = seq[i]
        qi = q_cont[i]
        pair_sum = 0.0
        j_lo = max(0, i - 12)
        j_hi = min(L, i + 13)
        for j in range(j_lo, j_hi):
            if j == i:
                continue
            dist = abs(j - i)
            w_d = math.exp(-dist / 6.0)
            aa_j = seq[j]
            qj = q_cont[j]
            pair_e = 0.0
            if (aa_i == "R" and aa_j in AROMATIC_STICKERS) or (aa_j == "R" and aa_i in AROMATIC_STICKERS):
                pair_e += 1.05 if (aa_i == "W" or aa_j == "W") else (0.95 if (aa_i == "Y" or aa_j == "Y") else 0.62)
            elif (aa_i == "K" and aa_j in AROMATIC_STICKERS) or (aa_j == "K" and aa_i in AROMATIC_STICKERS):
                pair_e += 0.40 if (aa_i == "Y" or aa_j == "Y") else 0.24
            elif aa_i in AROMATIC_STICKERS and aa_j in AROMATIC_STICKERS:
                pair_e += 0.68
            if qi * qj < -0.15:
                pair_e += 0.42 * f_scr
            if aa_i in POLAR_STICKERS and aa_j in POLAR_STICKERS:
                pair_e += 0.24
            pair_sum += pair_e * w_d

        pair_norm = min(1.0, pair_sum / 2.2)
        sticker_d = max(0.0, min(1.0, 0.52 * mean_int + 0.48 * pair_norm))
        risk_i = max(0.0, min(1.0, motif_risk[i] + 0.35 * arom_win + (0.12 if mean_h > 0.62 else 0.0)))

        local_charge.append(round(mean_q, 5))
        local_hydropathy.append(round(mean_h, 5))
        local_sticker_density.append(round(sticker_d, 5))
        lspt_nucleation_risk.append(round(risk_i, 5))
        residue_records.append({
            "pos": i + 1,
            "aa": aa_i,
            "charge_q": round(qi, 4),
            "local_charge": round(mean_q, 4),
            "local_hydropathy": round(mean_h, 4),
            "sticker_density": round(sticker_d, 4),
            "lspt_risk": round(risk_i, 4),
        })

    c = metrics["counts"]
    sticker_valence = (
        1.00 * c["R"]
        + 0.42 * c["K"]
        + 1.00 * c["Y"]
        + 0.72 * c["F"]
        + 1.15 * c["W"]
        + 0.22 * (c["Q"] + c["N"] + 0.60 * c["S"])
        + 0.35 * (motifs["larks_count"] + motifs["zipper_count"])
    )
    percolation_pc = 1.0 / max(1.0, sticker_valence - 1.0)

    mean_sd = sum(local_sticker_density) / L
    patch_thresh = max(0.35, mean_sd + 0.03)
    patches: list[dict[str, Any]] = []
    p_start = -1
    for i, val in enumerate(local_sticker_density):
        if val >= patch_thresh and p_start == -1:
            p_start = i
        elif val < patch_thresh and p_start != -1:
            if i - p_start >= 3:
                sub = seq[p_start:i]
                n_a = sum(1 for x in sub if x in AROMATIC_STICKERS)
                n_r = sum(1 for x in sub if x in CATIONIC_STICKERS)
                dom = "Cation-pi (R/K-Y)" if (n_a > 0 and n_r > 0) else ("Pi-pi Aromatic" if n_a > 0 else ("Electrostatic Block" if any(x in ANIONIC_RESIDUES or x in CATIONIC_STICKERS for x in sub) else "Polar / LARKS Zipper"))
                patches.append({
                    "start": p_start + 1,
                    "end": i,
                    "length": i - p_start,
                    "seq": sub,
                    "peak_sticker": max(local_sticker_density[p_start:i]),
                    "dominant_driver": dom,
                })
            p_start = -1
    if p_start != -1 and L - p_start >= 3:
        sub = seq[p_start:L]
        n_a = sum(1 for x in sub if x in AROMATIC_STICKERS)
        n_r = sum(1 for x in sub if x in CATIONIC_STICKERS)
        dom = "Cation-pi (R/K-Y)" if (n_a > 0 and n_r > 0) else ("Pi-pi Aromatic" if n_a > 0 else ("Electrostatic Block" if any(x in ANIONIC_RESIDUES or x in CATIONIC_STICKERS for x in sub) else "Polar / LARKS Zipper"))
        patches.append({
            "start": p_start + 1,
            "end": L,
            "length": L - p_start,
            "seq": sub,
            "peak_sticker": max(local_sticker_density[p_start:L]),
            "dominant_driver": dom,
        })

    return {
        "length": L,
        "window": window,
        "sticker_valence": round(sticker_valence, 4),
        "percolation_pc": round(percolation_pc, 5),
        "mean_sticker_density": round(sum(local_sticker_density) / L, 5),
        "peak_sticker_density": round(max(local_sticker_density), 5),
        "mean_lspt_risk": round(sum(lspt_nucleation_risk) / L, 5),
        "local_charge": local_charge,
        "local_hydropathy": local_hydropathy,
        "local_sticker_density": local_sticker_density,
        "lspt_nucleation_risk": lspt_nucleation_risk,
        "sticker_patches": patches[:16],
        "residues": residue_records,
    }


def simulate_llps_mechanism(
    raw_seq_a: str,
    raw_seq_b: str | None = None,
    ph: float = 7.4,
    salt_mM: float = 150.0,
    rna_ratio: float = 0.2,
    atp_mM: float = 0.0,
    hex_pct: float = 0.0,
    temp_C: float = 22.0,
    peg_pct: float = 5.0,
    chaperone: str = "none",
    modulator: str = "none",
    ros_load: float = 0.0,
    c0_uM: float = 5.0,
    mutation_tag: str = "",
) -> dict[str, Any]:
    """5-stage quantitative mechanistic breakdown of amino-acid sequence LLPS and multiphase core-shell layering."""
    ev = evaluate_construct(
        raw_seq_a,
        ph=ph,
        salt_mM=salt_mM,
        rna_ratio=rna_ratio,
        atp_mM=atp_mM,
        hex_pct=hex_pct,
        temp_C=temp_C,
        peg_pct=peg_pct,
        chaperone=chaperone,
        modulator=modulator,
        ros_load=ros_load,
        mutation_tag=mutation_tag,
    )
    m = ev["metrics"]
    d = ev["driving"]
    a = ev["aging"]
    profile = compute_residue_llps_profile(m["sequence"], ph=ph, salt_mM=salt_mM, window=5)
    partner_seq = raw_seq_b if (raw_seq_b and len(normalize_sequence(raw_seq_b, strict=False)["sequence"]) > 0) else "DDDDEDDDDDEEEEEKKKGQGYSYSYSSYGQGPGGGKKKKKK"
    layering = solve_phase_layering(m["sequence"], partner_seq, salt_mM=salt_mM, rna_ratio=rna_ratio, temp_C=temp_C, peg_pct=peg_pct, ph=ph)

    rg_coil_proxy = max(0.45, min(1.35, 1.08 - 0.36 * profile["mean_sticker_density"] - 0.18 * (m["kappa"] if m["fcr"] > 0.16 else 0.0) + 0.14 * abs(m["ncpr_ph"])))
    water_shell_pct = max(35.0, min(92.0, 74.0 - 18.0 * m["f_aromatic"] - 10.0 * max(0.0, m["h_norm"] - 0.4) + 12.0 * m["fcr"] - 0.25 * max(0.0, temp_C - 20.0)))
    supersat = (c0_uM / d["csat_uM"]) if (d["phase_separated"] and d["csat_uM"] > 0 and math.isfinite(d["csat_uM"])) else 0.0
    p_bond = 1.0 / (1.0 + math.exp(-5.5 * (d["chi_eff"] - d["chi_c"] + 0.012)))
    if not d["phase_separated"] or supersat < 1.0:
        p_bond *= 0.42
        demix_regime = "Single-Phase Hydrated Coil (c0 < c_sat)"
    elif supersat >= 2.2 and (d["chi_eff"] - d["chi_c"]) > 0.045:
        demix_regime = "Spinodal Decomposition + Rapid Network Percolation"
    else:
        demix_regime = "Binodal Nucleation & Growth (Sticker Percolated)"

    stages = [
        {
            "stage": 1,
            "id": "hydration_ensemble",
            "title": "1. Hydrated Chain Ensemble & Charge/Sticker Patterning",
            "phase_state": m["das_pappu_region"],
            "summary": f"{m['length']} aa chain ({m['das_pappu_region']}); kappa={m['kappa']:.3f}, omega_arom={m['omega_arom']:.3f}; structured cage water ~{water_shell_pct:.0f}%.",
            "metrics": {"rg_over_rcoil": round(rg_coil_proxy, 4), "water_shell_pct": round(water_shell_pct, 2), "kappa": round(m["kappa"], 4), "omega_arom": round(m["omega_arom"], 4)},
        },
        {
            "stage": 2,
            "id": "sticker_dehydration",
            "title": "2. Residue Sticker Bridging & Entropic Water Release",
            "phase_state": d["thermo_mode"],
            "summary": f"Cation-pi={d['u_catpi']:.2f}, pi-pi={d['u_pipi']:.2f}, QNS={d['u_qns']:.2f}; bulk water expulsion contributes -T*DeltaS={d['minus_TdS_H2O_kJ']:.2f} kJ/mol (dG={d['dG_demix_kJ']:.2f} kJ/mol).",
            "metrics": {"u_catpi": round(d["u_catpi"], 4), "u_pipi": round(d["u_pipi"], 4), "dG_demix_kJ": round(d["dG_demix_kJ"], 4), "dchi_rna": round(d["dchi_rna"], 5)},
        },
        {
            "stage": 3,
            "id": "binodal_percolation",
            "title": "3. Critical Demixing, Coacervation & Sticker Percolation",
            "phase_state": demix_regime,
            "summary": f"chi_eff={d['chi_eff']:.3f} vs chi_c={d['chi_c']:.3f}; c_sat={(round(d['csat_uM'], 2) if math.isfinite(d['csat_uM']) else 'inf')} uM; p_bond={p_bond:.3f} vs p_c={profile['percolation_pc']:.3f}.",
            "metrics": {"supersaturation": round(supersat, 3), "p_bond": round(p_bond, 4), "percolation_pc": profile["percolation_pc"], "enrichment": round(d["enrichment"], 2)},
        },
        {
            "stage": 4,
            "id": "multiphase_layering",
            "title": "4. Multiphase Interfacial Tension & Core-Shell Wetting",
            "phase_state": layering["topology"],
            "summary": f"gamma_AC={layering['gamma_AC_uN_m']:.2f}, gamma_BC={layering['gamma_BC_uN_m']:.2f}, gamma_AB={layering['gamma_AB_uN_m']:.2f} uN/m -> S_A={layering['S_A']:.2f}, S_B={layering['S_B']:.2f}; Client K_p={layering['client_kp']:.2f}.",
            "metrics": {"gamma_AB": round(layering["gamma_AB_uN_m"], 4), "S_A": round(layering["S_A"], 4), "S_B": round(layering["S_B"], 4), "client_kp": round(layering["client_kp"], 3)},
        },
        {
            "stage": 5,
            "id": "lspt_disaggregation",
            "title": "5. Kinetic Arrest (LARKS / Steric Zippers) & Disaggregase Clearance",
            "phase_state": a["aging_regime"],
            "summary": f"48h fate: L={a['final_state']['L']*100:.0f}%, G={a['final_state']['G']*100:.0f}%, F={a['final_state']['F']*100:.0f}% under {chaperone} ({a['chaperone_force_pN']:.0f} pN) + {modulator}.",
            "metrics": {"L48": round(a["final_state"]["L"], 4), "G48": round(a["final_state"]["G"], 4), "F48": round(a["final_state"]["F"], 4), "force_pN": a["chaperone_force_pN"]},
        },
    ]

    return {
        "evaluation": ev,
        "profile": profile,
        "layering": layering,
        "rg_over_rcoil": rg_coil_proxy,
        "water_shell_pct": water_shell_pct,
        "supersaturation": supersat,
        "p_bond": p_bond,
        "percolated": bool(p_bond >= profile["percolation_pc"] and d["phase_separated"]),
        "demix_regime": demix_regime,
        "stages": stages,
    }
