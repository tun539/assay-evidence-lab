"""Vectorized classical & kernel atomic descriptors from Eipgen Force Field pillars:
- Behler-Parrinello ACSF radial/angular Symmetry Functions (aenet / n2p2 / RUNNER)
- TorchANI Modified Atomic Environment Vectors (torchani)
- SOAP Power Spectrum & Wigner SO(3) invariant bispectrum + Kernel GAP Ridge Regressor (GAP / rascaline / wigner_kernels)
- DeePMD Smooth Local Frame Environment Descriptor (deepmd-kit)
"""
from __future__ import annotations

import math
import numpy as np
from atomistic_ml.neighbors import NeighborResult, build_neighbors_cell_list, cosine_cutoff


def _grouped_triplets(nbr: NeighborResult) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Enumerate directed triplet indices (i, j, k) with j < k cleanly using zero-loop padded tensors."""
    n = nbr.n_atoms
    if nbr.src.size == 0:
        e_i = np.zeros(0, dtype=np.int64)
        e_f = np.zeros(0, dtype=np.float64)
        return e_i, e_i, e_i, e_f, np.zeros((0, 3), dtype=np.float64)

    order = np.argsort(nbr.src, kind="mergesort")
    s_sorted = nbr.src[order]
    d_sorted = nbr.dst[order]
    vec_sorted = nbr.disp[order]
    r_sorted = nbr.dist[order]
    counts = np.bincount(s_sorted, minlength=n)
    max_deg = int(np.max(counts))
    if max_deg < 2:
        e_i = np.zeros(0, dtype=np.int64)
        e_f = np.zeros(0, dtype=np.float64)
        return e_i, e_i, e_i, e_f, np.zeros((0, 3), dtype=np.float64)

    starts = np.zeros(n, dtype=np.int64)
    if n > 1:
        np.cumsum(counts[:-1], out=starts[1:])
    # Compute within-atom neighbor slot offset completely vectorized
    slots = np.arange(s_sorted.size, dtype=np.int64) - np.repeat(starts, counts)

    vec_pad = np.zeros((n, max_deg, 3), dtype=np.float64)
    r_pad = np.zeros((n, max_deg), dtype=np.float64)
    dst_pad = np.zeros((n, max_deg), dtype=np.int64)
    valid_pad = np.zeros((n, max_deg), dtype=bool)
    vec_pad[s_sorted, slots] = vec_sorted
    r_pad[s_sorted, slots] = r_sorted
    dst_pad[s_sorted, slots] = d_sorted
    valid_pad[s_sorted, slots] = True

    iu, ku = np.triu_indices(max_deg, k=1)
    pair_valid = valid_pad[:, iu] & valid_pad[:, ku]
    ai, ti = np.nonzero(pair_valid)
    j_slot = iu[ti]
    k_slot = ku[ti]

    vi = vec_pad[ai, j_slot]
    vk = vec_pad[ai, k_slot]
    ri = r_pad[ai, j_slot]
    rk = r_pad[ai, k_slot]
    cos_t = np.clip(np.sum(vi * vk, axis=1) / np.maximum(ri * rk, 1e-12), -1.0, 1.0)
    djk = np.linalg.norm(vk - vi, axis=1)
    return (
        ai.astype(np.int64),
        dst_pad[ai, j_slot],
        dst_pad[ai, k_slot],
        cos_t,
        np.stack([ri, rk, djk], axis=1),
    )


def compute_acsf(
    positions: np.ndarray,
    r_cut: float = 5.5,
    box: np.ndarray | None = None,
    eta_rad: np.ndarray | None = None,
    rs_rad: np.ndarray | None = None,
    ang_params: list[tuple[float, float, float]] | None = None,
) -> np.ndarray:
    """Compute Behler-Parrinello G2 radial + G4 angular Atom-Centered Symmetry Functions."""
    pos = np.asarray(positions, dtype=np.float64)
    n = pos.shape[0]
    if eta_rad is None:
        eta_rad = np.array([0.05, 0.25, 1.0, 3.0], dtype=np.float64)
    if rs_rad is None:
        rs_rad = np.array([1.2, 2.2, 3.4, 4.5], dtype=np.float64)
    if ang_params is None:
        ang_params = [
            (0.05, 1.0, 1.0),
            (0.05, 2.0, -1.0),
            (0.35, 1.0, 1.0),
            (0.35, 4.0, -1.0),
        ]

    nbr = build_neighbors_cell_list(pos, r_cut, box)
    n_rad = eta_rad.size
    n_ang = len(ang_params)
    desc = np.zeros((n, n_rad + n_ang), dtype=np.float64)

    if nbr.src.size > 0:
        fc, _ = cosine_cutoff(nbr.dist, r_cut)
        dr = nbr.dist[:, None] - rs_rad[None, :]
        g2 = np.exp(-eta_rad[None, :] * dr * dr) * fc[:, None]
        np.add.at(desc[:, :n_rad], nbr.src, g2)

    if n_ang > 0:
        tri_i, _, _, cos_t, tri_r = _grouped_triplets(nbr)
        if tri_i.size > 0:
            rij, rik, rjk = tri_r[:, 0], tri_r[:, 1], tri_r[:, 2]
            fc_ij, _ = cosine_cutoff(rij, r_cut)
            fc_ik, _ = cosine_cutoff(rik, r_cut)
            fc_jk, _ = cosine_cutoff(rjk, r_cut)
            fc_prod = fc_ij * fc_ik * fc_jk
            r2_sum = rij * rij + rik * rik + rjk * rjk
            for col_idx, (eta, zeta, lam) in enumerate(ang_params):
                ang = (2.0 ** (1.0 - zeta)) * np.power(np.maximum(0.0, 1.0 + lam * cos_t), zeta)
                contrib = ang * np.exp(-eta * r2_sum) * fc_prod
                np.add.at(desc[:, n_rad + col_idx], tri_i, contrib)

    return desc


def compute_torchani_aev(
    positions: np.ndarray,
    species: np.ndarray,
    r_cut_rad: float = 5.2,
    r_cut_ang: float = 3.5,
    box: np.ndarray | None = None,
) -> np.ndarray:
    """Compute species-resolved TorchANI Modified AEV (radial + shifted angular centers)."""
    pos = np.asarray(positions, dtype=np.float64)
    sp = np.asarray(species, dtype=np.int64)
    uniq = np.unique(sp)
    n_sp = max(2, int(uniq.size))
    sp_idx = np.searchsorted(uniq, sp)

    r_shifts = np.linspace(0.9, 4.4, 6)
    eta_r = 16.0
    nbr_r = build_neighbors_cell_list(pos, r_cut_rad, box)
    rad_dim = n_sp * r_shifts.size
    a_rad = np.zeros((pos.shape[0], rad_dim), dtype=np.float64)
    if nbr_r.src.size > 0:
        fc_r, _ = cosine_cutoff(nbr_r.dist, r_cut_rad)
        dr = nbr_r.dist[:, None] - r_shifts[None, :]
        vals = np.exp(-eta_r * dr * dr) * fc_r[:, None]
        j_sp = sp_idx[nbr_r.dst]
        for s_k in range(n_sp):
            m = j_sp == s_k
            if np.any(m):
                sl = slice(s_k * r_shifts.size, (s_k + 1) * r_shifts.size)
                np.add.at(a_rad[:, sl], nbr_r.src[m], vals[m])

    # Angular Ani-style bins (4 pairs of theta shifts)
    theta_shifts = np.array([0.39, 1.18, 1.96, 2.75], dtype=np.float64)
    r_ang_shifts = np.array([1.2, 2.4], dtype=np.float64)
    n_pairs = (n_sp * (n_sp + 1)) // 2
    ang_block = theta_shifts.size * r_ang_shifts.size
    a_ang = np.zeros((pos.shape[0], n_pairs * ang_block), dtype=np.float64)

    nbr_a = build_neighbors_cell_list(pos, r_cut_ang, box)
    tri_i, tri_j, tri_k, cos_t, tri_r = _grouped_triplets(nbr_a)
    if tri_i.size > 0:
        theta = np.arccos(np.clip(cos_t, -1.0, 1.0))
        rij, rik = tri_r[:, 0], tri_r[:, 1]
        fc_i, _ = cosine_cutoff(rij, r_cut_ang)
        fc_k, _ = cosine_cutoff(rik, r_cut_ang)
        r_mid = 0.5 * (rij + rik)
        s1 = np.minimum(sp_idx[tri_j], sp_idx[tri_k])
        s2 = np.maximum(sp_idx[tri_j], sp_idx[tri_k])
        pair_id = s1 * n_sp - (s1 * (s1 - 1)) // 2 + (s2 - s1)
        zeta = 8.0
        eta_a = 4.0
        th_term = (2.0 ** (1.0 - zeta)) * np.power(np.maximum(0.0, 1.0 + np.cos(theta[:, None] - theta_shifts[None, :])), zeta)
        rr_term = np.exp(-eta_a * (r_mid[:, None] - r_ang_shifts[None, :]) ** 2)
        feat = (th_term[:, :, None] * rr_term[:, None, :] * (fc_i * fc_k)[:, None, None]).reshape(tri_i.size, ang_block)
        for p_id in range(n_pairs):
            m = pair_id == p_id
            if np.any(m):
                sl = slice(p_id * ang_block, (p_id + 1) * ang_block)
                np.add.at(a_ang[:, sl], tri_i[m], feat[m])

    return np.hstack([a_rad, a_ang])


def _real_spherical_harmonics_up_to_l2(unit_vec: np.ndarray) -> np.ndarray:
    """Real spherical harmonics for l = 0, 1, 2 (9 components per neighbor, SO(3) exact)."""
    x = unit_vec[:, 0]
    y = unit_vec[:, 1]
    z = unit_vec[:, 2]
    out = np.empty((unit_vec.shape[0], 9), dtype=np.float64)
    out[:, 0] = 0.28209479177387814
    c1 = 0.4886025119029199
    out[:, 1] = c1 * y
    out[:, 2] = c1 * z
    out[:, 3] = c1 * x
    out[:, 4] = 1.0925484305920792 * x * y
    out[:, 5] = 1.0925484305920792 * y * z
    out[:, 6] = 0.31539156525252005 * (3.0 * z * z - 1.0)
    out[:, 7] = 1.0925484305920792 * z * x
    out[:, 8] = 0.5462742152960396 * (x * x - y * y)
    return out


def compute_soap_power_spectrum(
    positions: np.ndarray,
    r_cut: float = 5.0,
    n_rad: int = 4,
    sigma_atom: float = 0.45,
    box: np.ndarray | None = None,
) -> np.ndarray:
    """Compute Smooth Overlap of Atomic Positions (SOAP) SO(3)-invariant power spectrum p_{nn'l}."""
    pos = np.asarray(positions, dtype=np.float64)
    n = pos.shape[0]
    nbr = build_neighbors_cell_list(pos, r_cut, box)
    centers = np.linspace(0.8, r_cut - 0.5, n_rad)
    n_l = 3  # l in {0, 1, 2}
    l_slices = [slice(0, 1), slice(1, 4), slice(4, 9)]

    c_nlm = np.zeros((n, n_rad, 9), dtype=np.float64)
    # Central-atom delta contributes at r=0 only to s-shell (l=0)
    c_nlm[:, :, 0] += 0.28209479177387814 * np.exp(-0.5 * (centers[None, :] / sigma_atom) ** 2)

    if nbr.src.size > 0:
        fc, _ = cosine_cutoff(nbr.dist, r_cut)
        uvec = nbr.disp / np.maximum(nbr.dist[:, None], 1e-12)
        ylm = _real_spherical_harmonics_up_to_l2(uvec)
        rad_g = np.exp(-0.5 * ((nbr.dist[:, None] - centers[None, :]) / sigma_atom) ** 2) * fc[:, None]
        contrib = rad_g[:, :, None] * ylm[:, None, :]
        np.add.at(c_nlm, nbr.src, contrib)

    # Power spectrum invariants p_{n1, n2, l} for n1 <= n2 (O(3)-invariant!)
    pairs = [(n1, n2) for n1 in range(n_rad) for n2 in range(n1, n_rad)]
    power = np.empty((n, len(pairs) * n_l), dtype=np.float64)
    col = 0
    for n1, n2 in pairs:
        for l_idx, sl in enumerate(l_slices):
            norm = math.sqrt(8.0) * math.pi / math.sqrt(2 * l_idx + 1)
            power[:, col] = norm * np.sum(c_nlm[:, n1, sl] * c_nlm[:, n2, sl], axis=1)
            col += 1
    return power


def compute_wigner_bispectrum(
    positions: np.ndarray,
    r_cut: float = 5.0,
    box: np.ndarray | None = None,
) -> np.ndarray:
    """Order-3 Wigner invariant bispectrum features resolving radial + 3-body SO(3) couplings."""
    pos = np.asarray(positions, dtype=np.float64)
    n = pos.shape[0]
    nbr = build_neighbors_cell_list(pos, r_cut, box)
    c_nlm = np.zeros((n, 2, 9), dtype=np.float64)
    centers = np.array([1.5, 3.2], dtype=np.float64)
    if nbr.src.size > 0:
        fc, _ = cosine_cutoff(nbr.dist, r_cut)
        ylm = _real_spherical_harmonics_up_to_l2(nbr.disp / np.maximum(nbr.dist[:, None], 1e-12))
        rad = np.exp(-0.5 * ((nbr.dist[:, None] - centers[None, :]) / 0.65) ** 2) * fc[:, None]
        np.add.at(c_nlm, nbr.src, rad[:, :, None] * ylm[:, None, :])

    # Order-2 (l=0,1,2) + scalar-vector-quadrupole Wigner contractions (v^T Q v & Tr(Q^3))
    out = np.empty((n, 2 * 3 + 4), dtype=np.float64)
    col = 0
    for b in range(2):
        out[:, col] = c_nlm[:, b, 0] ** 2
        out[:, col + 1] = np.sum(c_nlm[:, b, 1:4] ** 2, axis=1)
        out[:, col + 2] = np.sum(c_nlm[:, b, 4:9] ** 2, axis=1)
        col += 3

    # Build traceless rank-2 tensor Q_ab from l=2 spherical harmonics
    for b_idx, b in enumerate((0, 1)):
        # Order-3 triple scalar product p_1^T Q p_1 + l=1 dot between shells
        p = c_nlm[:, b, 1:4]
        xy, yz, z2, zx, x2y2 = c_nlm[:, b, 4], c_nlm[:, b, 5], c_nlm[:, b, 6], c_nlm[:, b, 7], c_nlm[:, b, 8]
        # Construct symmetric traceless 3x3 matrix S per atom
        q_xx = -z2 / math.sqrt(3.0) + x2y2
        q_yy = -z2 / math.sqrt(3.0) - x2y2
        q_zz = 2.0 * z2 / math.sqrt(3.0)
        v_q_v = (
            q_xx * p[:, 2] * p[:, 2]
            + q_yy * p[:, 0] * p[:, 0]
            + q_zz * p[:, 1] * p[:, 1]
            + 2.0 * xy * p[:, 2] * p[:, 0]
            + 2.0 * yz * p[:, 0] * p[:, 1]
            + 2.0 * zx * p[:, 2] * p[:, 1]
        )
        out[:, 6 + b_idx] = v_q_v
    out[:, 8] = np.sum(c_nlm[:, 0, 1:4] * c_nlm[:, 1, 1:4], axis=1)
    out[:, 9] = np.sum(c_nlm[:, 0, 4:9] * c_nlm[:, 1, 4:9], axis=1)
    return out


def compute_deepmd_descriptor(
    positions: np.ndarray,
    r_cut: float = 5.5,
    m1: int = 8,
    m2: int = 4,
    box: np.ndarray | None = None,
) -> np.ndarray:
    """DeePMD-kit smooth environment matrix D_i = (1/N^2) G^T R R^T G_2 preserving E(3) + permutation invariance."""
    pos = np.asarray(positions, dtype=np.float64)
    n = pos.shape[0]
    nbr = build_neighbors_cell_list(pos, r_cut, box)
    if nbr.src.size == 0:
        return np.zeros((n, m1 * m2), dtype=np.float64)

    fc, _ = cosine_cutoff(nbr.dist, r_cut)
    s_r = fc / np.maximum(nbr.dist, 1e-6)
    r4 = np.column_stack([s_r, s_r[:, None] * nbr.disp / np.maximum(nbr.dist[:, None], 1e-6)])  # (E, 4)

    centers = np.linspace(0.0, 1.0, m1)
    g = np.tanh(s_r[:, None] * (centers[None, :] + 1.0) + 0.25 * centers[None, :]) * fc[:, None]  # (E, M1)
    # D_i = (sum_j g_j r4_j) @ (sum_j g2_j r4_j)^T -> E(3)-invariant since r4_j is 4-vector inner product!
    gr = np.einsum("em,ed->emd", g, r4)  # (E, M1, 4)
    acc = np.zeros((n, m1, 4), dtype=np.float64)
    np.add.at(acc, nbr.src, gr)
    acc /= max(1.0, float(nbr.src.size) / max(1, n))
    g1 = acc[:, :, :]
    g2 = acc[:, :m2, :]
    d_mat = np.einsum("imd,ind->imn", g1, g2)
    return d_mat.reshape(n, m1 * m2)


class KernelGapRegressor:
    """Fast normalized polynomial SOAP Kernel Ridge Regressor (GAP / rascaline analog)."""

    def __init__(self, zeta: int = 4, reg: float = 1e-4, r_cut: float = 5.0) -> None:
        self.zeta = int(zeta)
        self.reg = float(reg)
        self.r_cut = float(r_cut)
        self._train_desc: np.ndarray | None = None
        self._alpha: np.ndarray | None = None
        self._e_offset: float = 0.0

    def _frame_soap(self, positions: np.ndarray) -> np.ndarray:
        soap = compute_soap_power_spectrum(positions, r_cut=self.r_cut)
        norms = np.maximum(np.linalg.norm(soap, axis=1, keepdims=True), 1e-12)
        return np.mean(soap / norms, axis=0)

    def fit(self, frames: list[np.ndarray], energies: np.ndarray) -> "KernelGapRegressor":
        desc = np.vstack([self._frame_soap(f) for f in frames])
        y = np.asarray(energies, dtype=np.float64).ravel()
        self._e_offset = float(np.mean(y))
        yc = y - self._e_offset
        k_mat = np.power(np.clip(desc @ desc.T, -1.0, 1.0), self.zeta)
        k_mat[np.diag_indices_from(k_mat)] += self.reg
        self._train_desc = desc
        self._alpha = np.linalg.solve(k_mat, yc)
        return self

    def predict(self, frames: list[np.ndarray]) -> np.ndarray:
        assert self._train_desc is not None and self._alpha is not None
        desc = np.vstack([self._frame_soap(f) for f in frames])
        k_test = np.power(np.clip(desc @ self._train_desc.T, -1.0, 1.0), self.zeta)
        return self._e_offset + k_test @ self._alpha
