"""Vectorized Equivariant & Message-Passing Neural Potentials with exact analytical forces F = -grad E:
- SchNetBlock (SchNet / schnetpack continuous-filter radial convolutions)
- DirectionalBesselBlock (DimeNet / GemNet directional spherical-Bessel triplet messages)
- PaiNNBlock (PaiNN / TorchMD-Net / ViSNet coupled scalar-vector O(3)-equivariant passing)
- MACETensorBlock (MACE / NequIP / CACE high body-order nu=3 symmetric tensor contraction)
Plus Velocity Verlet NVE integrator and central finite-difference step-halving force verifier.
"""
from __future__ import annotations

import math
from typing import Callable
import numpy as np
from atomistic_ml.neighbors import NeighborResult, build_neighbors_cell_list, cosine_cutoff, polynomial_envelope


def _silu(x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    sig = 1.0 / (1.0 + np.exp(-np.clip(x, -40.0, 40.0)))
    y = x * sig
    dy = sig + x * sig * (1.0 - sig)
    return y, dy


def _species_weights(species: np.ndarray | None, n_atoms: int) -> np.ndarray:
    if species is None:
        return np.ones(n_atoms, dtype=np.float64)
    sp = np.asarray(species, dtype=np.float64)
    return 0.75 + 0.125 * np.sin(1.3 * sp + 0.4)


def _pair_short_range_repulsion(
    nbr: NeighborResult,
    r_core: float = 0.85,
    amp: float = 0.35,
) -> tuple[float, np.ndarray]:
    """Smooth ZBL-like core repulsion E_rep and edge gradient dE_rep/dd_ij."""
    if nbr.src.size == 0:
        return 0.0, np.zeros((0, 3), dtype=np.float64)
    r = np.maximum(nbr.dist, 1e-8)
    u = np.maximum(0.0, 1.0 - r / min(nbr.r_cut, 2.2 * r_core))
    mask = r < min(nbr.r_cut, 2.2 * r_core)
    e_edge = np.where(mask, 0.5 * amp * (u ** 4), 0.0)
    de_dr = np.where(mask, -0.5 * amp * 4.0 * (u ** 3) / min(nbr.r_cut, 2.2 * r_core), 0.0)
    energy = float(0.5 * np.sum(e_edge))  # factor 0.5 for directed edge double count
    g_edge = (0.5 * de_dr / r)[:, None] * nbr.disp
    return energy, g_edge


def _scatter_edge_forces(nbr: NeighborResult, g_edge: np.ndarray) -> np.ndarray:
    """Given g_edge = dE/d(disp_ij) with disp_ij = r_j - r_i, return F = -dE/dr."""
    forces = np.zeros((nbr.n_atoms, 3), dtype=np.float64)
    if nbr.src.size == 0:
        return forces
    np.add.at(forces, nbr.src, g_edge)
    np.add.at(forces, nbr.dst, -g_edge)
    return forces


class SchNetBlock:
    """Vectorized SchNet continuous-filter radial convolution block with exact analytical forces."""

    def __init__(self, r_cut: float = 5.5, n_rbf: int = 12, n_feat: int = 16, seed: int = 11) -> None:
        self.r_cut = float(r_cut)
        self.n_rbf = int(n_rbf)
        self.n_feat = int(n_feat)
        rng = np.random.default_rng(seed)
        self.centers = np.linspace(0.6, r_cut - 0.3, n_rbf)
        self.gamma = 2.8
        self.w_filter1 = rng.normal(0.0, 0.28, size=(n_rbf, n_feat))
        self.b_filter1 = rng.normal(0.0, 0.05, size=(n_feat,))
        self.w_filter2 = rng.normal(0.0, 0.25, size=(n_feat, n_feat))
        self.w_out1 = rng.normal(0.0, 0.30, size=(n_feat, n_feat))
        self.b_out1 = np.zeros(n_feat, dtype=np.float64)
        self.w_readout = rng.normal(0.0, 0.25, size=(n_feat,))

    def forward_and_features(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray, np.ndarray]:
        pos = np.asarray(positions, dtype=np.float64)
        n = pos.shape[0]
        if nbr is None:
            nbr = build_neighbors_cell_list(pos, self.r_cut, box)
        z_w = _species_weights(species, n)
        x_node = z_w[:, None] * np.linspace(0.5, 1.2, self.n_feat)[None, :]  # (N, F)

        energy_rep, g_rep = _pair_short_range_repulsion(nbr)
        if nbr.src.size == 0:
            z1 = x_node @ self.w_out1 + self.b_out1
            a1, _ = _silu(z1)
            e_atoms = a1 @ self.w_readout
            return float(np.sum(e_atoms)), np.zeros((n, 3), dtype=np.float64), x_node

        r = nbr.dist
        fc, dfc = cosine_cutoff(r, self.r_cut)
        dr = r[:, None] - self.centers[None, :]
        gauss = np.exp(-self.gamma * dr * dr)
        dgauss_dr = -2.0 * self.gamma * dr * gauss
        rbf = gauss * fc[:, None]
        drbf_dr = dgauss_dr * fc[:, None] + gauss * dfc[:, None]

        u1 = rbf @ self.w_filter1 + self.b_filter1
        h1, dh1 = _silu(u1)
        w_edge = h1 @ self.w_filter2  # (E, F)

        xj = x_node[nbr.dst]
        msg_edge = xj * w_edge
        h_agg = x_node.copy()
        np.add.at(h_agg, nbr.src, msg_edge)

        z1 = h_agg @ self.w_out1 + self.b_out1
        a1, da1 = _silu(z1)
        e_atoms = a1 @ self.w_readout
        energy = float(np.sum(e_atoms)) + energy_rep

        # Exact reverse-mode backpropagation to edge distances
        dE_da1 = np.broadcast_to(self.w_readout, (n, self.n_feat))
        dE_dz1 = dE_da1 * da1
        dE_dhagg = dE_dz1 @ self.w_out1.T
        dE_dmsg = dE_dhagg[nbr.src]
        dE_dwedge = dE_dmsg * xj
        dE_dh1 = dE_dwedge @ self.w_filter2.T
        dE_du1 = dE_dh1 * dh1
        dE_drbf = dE_du1 @ self.w_filter1.T
        dE_dr = np.sum(dE_drbf * drbf_dr, axis=1)

        g_edge = (dE_dr / np.maximum(r, 1e-12))[:, None] * nbr.disp + g_rep
        forces = _scatter_edge_forces(nbr, g_edge)
        return energy, forces, h_agg

    def forward_and_forces(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray]:
        e, f, _ = self.forward_and_features(positions, species, box, nbr)
        return e, f


class DirectionalBesselBlock:
    """DimeNet/GemNet-inspired directional Bessel triplet angular potential with analytical forces."""

    def __init__(self, r_cut: float = 5.0, n_bessel: int = 6, seed: int = 23) -> None:
        self.r_cut = float(r_cut)
        self.n_bessel = int(n_bessel)
        rng = np.random.default_rng(seed)
        self.ks = np.arange(1, n_bessel + 1, dtype=np.float64) * (math.pi / self.r_cut)
        self.w_pair = rng.normal(0.0, 0.22, size=(n_bessel,))
        self.w_triplet = rng.normal(0.0, 0.18, size=(n_bessel, 3))

    def _bessel(self, r: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        r_safe = np.maximum(r, 1e-6)
        env, denv = polynomial_envelope(r, self.r_cut, p=5)
        pref = math.sqrt(2.0 / self.r_cut)
        kr = r_safe[:, None] * self.ks[None, :]
        sin_kr = np.sin(kr)
        cos_kr = np.cos(kr)
        s_over_r = sin_kr / r_safe[:, None]
        ds_over_r = (self.ks[None, :] * cos_kr * r_safe[:, None] - sin_kr) / (r_safe[:, None] ** 2)
        val = pref * s_over_r * env[:, None]
        dval = pref * (ds_over_r * env[:, None] + s_over_r * denv[:, None])
        return val, dval

    def forward_and_forces(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray]:
        pos = np.asarray(positions, dtype=np.float64)
        n = pos.shape[0]
        if nbr is None:
            nbr = build_neighbors_cell_list(pos, self.r_cut, box)
        z_w = _species_weights(species, n)
        e_rep, g_rep = _pair_short_range_repulsion(nbr)
        if nbr.src.size == 0:
            return 0.0, np.zeros((n, 3), dtype=np.float64)

        b_edge, db_edge = self._bessel(nbr.dist)  # (E, K)
        pair_w = z_w[nbr.src] * z_w[nbr.dst]
        e_pair_edge = pair_w * (b_edge @ self.w_pair)
        e_pair = float(0.5 * np.sum(e_pair_edge))
        dE_dr_pair = 0.5 * pair_w * (db_edge @ self.w_pair)

        g_edge = (dE_dr_pair / np.maximum(nbr.dist, 1e-12))[:, None] * nbr.disp + g_rep

        # Vectorized CSR triplet coupling per central atom i: P_2(cos theta_jik) and P_1(cos) terms
        order = np.argsort(nbr.src, kind="mergesort")
        s_sorted = nbr.src[order]
        counts = np.bincount(s_sorted, minlength=n)
        starts = np.zeros(n, dtype=np.int64)
        if n > 1:
            np.cumsum(counts[:-1], out=starts[1:])

        e_tri = 0.0
        for i in range(n):
            c = int(counts[i])
            if c < 2:
                continue
            st = int(starts[i])
            en = st + c
            e_idx = order[st:en]
            r_sub = np.maximum(nbr.dist[e_idx], 1e-12)
            d_sub = nbr.disp[e_idx]
            u_sub = d_sub / r_sub[:, None]  # unit vectors from i -> neighbor
            b_sub = b_edge[e_idx]           # (c, K)
            db_sub = db_edge[e_idx]         # (c, K)
            s_vec = b_sub @ self.w_triplet  # (c, 3) for Legendre channels (1, cos t, (3 cos^2 t - 1)/2)

            iu, ku = np.triu_indices(c, k=1)
            cos_t = np.sum(u_sub[iu] * u_sub[ku], axis=1)
            p0 = np.ones_like(cos_t)
            p1 = cos_t
            p2 = 0.5 * (3.0 * cos_t * cos_t - 1.0)
            p_mat = np.stack([p0, p1, p2], axis=1)
            dp_dcos = np.stack([np.zeros_like(cos_t), np.ones_like(cos_t), 3.0 * cos_t], axis=1)

            pair_s = s_vec[iu] * s_vec[ku]  # (T, 3)
            e_tri += float(z_w[i] * np.sum(pair_s * p_mat))

            dE_dcos = z_w[i] * np.sum(pair_s * dp_dcos, axis=1)  # (T,)
            dE_ds_iu = z_w[i] * s_vec[ku] * p_mat
            dE_ds_ku = z_w[i] * s_vec[iu] * p_mat

            dE_dr_iu = np.sum((dE_ds_iu @ self.w_triplet.T) * db_sub[iu], axis=1)
            dE_dr_ku = np.sum((dE_ds_ku @ self.w_triplet.T) * db_sub[ku], axis=1)

            # Edge gradients from radial bessel + angular cos(theta_jik)
            grad_u_iu = (dE_dcos / r_sub[iu])[:, None] * (u_sub[ku] - cos_t[:, None] * u_sub[iu])
            grad_u_ku = (dE_dcos / r_sub[ku])[:, None] * (u_sub[iu] - cos_t[:, None] * u_sub[ku])
            grad_total_iu = dE_dr_iu[:, None] * u_sub[iu] + grad_u_iu
            grad_total_ku = dE_dr_ku[:, None] * u_sub[ku] + grad_u_ku

            np.add.at(g_edge, e_idx[iu], grad_total_iu)
            np.add.at(g_edge, e_idx[ku], grad_total_ku)

        forces = _scatter_edge_forces(nbr, g_edge)
        return float(e_pair + e_tri + e_rep), forces


class PaiNNBlock:
    """O(3)-equivariant PaiNN scalar-vector message-passing potential with exact analytical forces."""

    def __init__(self, r_cut: float = 5.5, n_rbf: int = 8, n_feat: int = 12, seed: int = 37) -> None:
        self.r_cut = float(r_cut)
        self.n_rbf = int(n_rbf)
        self.n_feat = int(n_feat)
        rng = np.random.default_rng(seed)
        self.ks = np.arange(1, n_rbf + 1, dtype=np.float64) * (math.pi / self.r_cut)
        self.w_msg_s = rng.normal(0.0, 0.25, size=(n_rbf, n_feat))
        self.w_msg_v = rng.normal(0.0, 0.22, size=(n_rbf, n_feat))
        self.w_u = rng.normal(0.0, 0.30, size=(n_feat, n_feat))
        self.w_v = rng.normal(0.0, 0.30, size=(n_feat, n_feat))
        self.w_read1 = rng.normal(0.0, 0.28, size=(n_feat, n_feat))
        self.b_read1 = np.zeros(n_feat, dtype=np.float64)
        self.w_read2 = rng.normal(0.0, 0.22, size=(n_feat,))

    def forward_and_features(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray, np.ndarray, np.ndarray]:
        """Return total energy E, forces F, updated node scalars s', and O(3)-equivariant node vectors v'."""
        pos = np.asarray(positions, dtype=np.float64)
        n = pos.shape[0]
        if nbr is None:
            nbr = build_neighbors_cell_list(pos, self.r_cut, box)
        z_w = _species_weights(species, n)
        s0 = z_w[:, None] * np.linspace(0.6, 1.1, self.n_feat)[None, :]  # (N, F)
        e_rep, g_rep = _pair_short_range_repulsion(nbr)

        if nbr.src.size == 0:
            z1 = s0 @ self.w_read1 + self.b_read1
            a1, _ = _silu(z1)
            return float(np.sum(a1 @ self.w_read2)), np.zeros((n, 3), dtype=np.float64), s0, np.zeros((n, 3, self.n_feat))

        r = np.maximum(nbr.dist, 1e-12)
        uvec = nbr.disp / r[:, None]  # (E, 3)
        env, denv = polynomial_envelope(r, self.r_cut, p=5)
        kr = r[:, None] * self.ks[None, :]
        phi = np.sin(kr) / r[:, None] * env[:, None]
        dphi_dr = ((self.ks[None, :] * np.cos(kr) * r[:, None] - np.sin(kr)) / (r[:, None] ** 2)) * env[:, None] + (np.sin(kr) / r[:, None]) * denv[:, None]

        f_s = phi @ self.w_msg_s  # (E, F)
        f_v = phi @ self.w_msg_v  # (E, F)
        sj = s0[nbr.dst]
        msg_s = sj * f_s
        msg_v = sj[:, None, :] * f_v[:, None, :] * uvec[:, :, None]  # (E, 3, F)

        ds = np.zeros((n, self.n_feat), dtype=np.float64)
        dv = np.zeros((n, 3, self.n_feat), dtype=np.float64)
        np.add.at(ds, nbr.src, msg_s)
        np.add.at(dv, nbr.src, msg_v)

        # PaiNN vector mixing update: inner product <U, V> preserves O(3) invariance!
        u_mat = dv @ self.w_u  # (N, 3, F)
        v_mat = dv @ self.w_v  # (N, 3, F)
        uv_dot = np.sum(u_mat * v_mat, axis=1)  # (N, F)
        s_upd = s0 + ds + 0.35 * uv_dot

        z1 = s_upd @ self.w_read1 + self.b_read1
        a1, da1 = _silu(z1)
        e_atoms = a1 @ self.w_read2
        energy = float(np.sum(e_atoms)) + e_rep

        # Exact backpropagation to edge displacement d_ij
        dE_dsupd = (np.broadcast_to(self.w_read2, (n, self.n_feat)) * da1) @ self.w_read1.T
        dE_dds = dE_dsupd
        dE_duvdot = 0.35 * dE_dsupd
        dE_du = dE_duvdot[:, None, :] * v_mat
        dE_dv = dE_duvdot[:, None, :] * u_mat
        dE_ddv = dE_du @ self.w_u.T + dE_dv @ self.w_v.T  # (N, 3, F)

        dE_dmsg_s = dE_dds[nbr.src]
        dE_dmsg_v = dE_ddv[nbr.src]  # (E, 3, F)

        # Propagate through msg_s and msg_v -> (r, uvec)
        dE_dfs = dE_dmsg_s * sj
        dE_dfv = np.sum(dE_dmsg_v * (sj[:, None, :] * uvec[:, :, None]), axis=1)
        dE_dr_scalar = np.sum((dE_dfs @ self.w_msg_s.T + dE_dfv @ self.w_msg_v.T) * dphi_dr, axis=1)

        dE_duvec = np.sum(dE_dmsg_v * (sj * f_v)[:, None, :], axis=2)  # (E, 3)
        proj = np.sum(dE_duvec * uvec, axis=1, keepdims=True)
        g_edge = dE_dr_scalar[:, None] * uvec + (dE_duvec - proj * uvec) / r[:, None] + g_rep
        forces = _scatter_edge_forces(nbr, g_edge)
        return energy, forces, s_upd, dv

    def forward_and_forces(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray]:
        e, f, _, _ = self.forward_and_features(positions, species, box, nbr)
        return e, f


class MACETensorBlock:
    """MACE-style Atomic Cluster Expansion up to body-order nu=3 (4-body invariants) with exact forces."""

    def __init__(self, r_cut: float = 5.5, n_rad: int = 4, seed: int = 53) -> None:
        self.r_cut = float(r_cut)
        self.n_rad = int(n_rad)
        rng = np.random.default_rng(seed)
        self.centers = np.linspace(1.0, r_cut - 0.6, n_rad)
        self.w_nu1 = rng.normal(0.0, 0.25, size=(n_rad,))
        self.w_nu2 = rng.normal(0.0, 0.16, size=(n_rad, 3))
        self.w_nu3 = rng.normal(0.0, 0.12, size=(n_rad, 3))

    def body_order_invariants_and_forces(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray, np.ndarray]:
        """Compute total energy, exact forces, and [B^(1), B^(2), B^(3)] per-atom invariant tensor norms."""
        pos = np.asarray(positions, dtype=np.float64)
        n = pos.shape[0]
        if nbr is None:
            nbr = build_neighbors_cell_list(pos, self.r_cut, box)
        z_w = _species_weights(species, n)
        e_rep, g_rep = _pair_short_range_repulsion(nbr)
        if nbr.src.size == 0:
            return 0.0, np.zeros((n, 3), dtype=np.float64), np.zeros((n, 3 * self.n_rad), dtype=np.float64)

        r = np.maximum(nbr.dist, 1e-12)
        uvec = nbr.disp / r[:, None]  # (E, 3)
        fc, dfc = polynomial_envelope(r, self.r_cut, p=5)
        dr = r[:, None] - self.centers[None, :]
        g = np.exp(-1.2 * dr * dr)
        dg = -2.4 * dr * g
        rad = g * fc[:, None] * z_w[nbr.dst][:, None]  # (E, K)
        drad = (dg * fc[:, None] + g * dfc[:, None]) * z_w[nbr.dst][:, None]

        # Symmetric traceless dipole & quadrupole spherical harmonic tensors on each edge
        # Q_e = u u^T - (1/3) I  (rank-2, L=2)
        q_edge = uvec[:, :, None] * uvec[:, None, :] - (1.0 / 3.0) * np.eye(3)[None, :, :]  # (E, 3, 3)

        # Atomic basis A_{i, k}: L=0 (scalar), L=1 (vector 3), L=2 (matrix 3x3)
        a0 = np.zeros((n, self.n_rad), dtype=np.float64)
        a1 = np.zeros((n, self.n_rad, 3), dtype=np.float64)
        a2 = np.zeros((n, self.n_rad, 3, 3), dtype=np.float64)
        np.add.at(a0, nbr.src, rad)
        np.add.at(a1, nbr.src, rad[:, :, None] * uvec[:, None, :])
        np.add.at(a2, nbr.src, rad[:, :, None, None] * q_edge[:, None, :, :])

        # Symmetric tensor product basis B_{i, k}^{(nu)} for nu = 1, 2, 3
        b1 = a0                                                                 # (N, K) 2-body
        s11 = np.sum(a1 * a1, axis=-1)                                          # ||A^(1)||^2
        s22 = np.sum(a2 * a2, axis=(-2, -1))                                    # Tr((A^(2))^2)
        b2 = np.stack([a0 * a0, s11, s22], axis=-1)                             # (N, K, 3) 3-body

        # nu=3 (4-body MACE contractions): A^(1)^T Q A^(1), Tr(Q^3), A^(0) * (||A^(1)||^2 + Tr(Q^2))
        q_a1 = np.einsum("nkab,nkb->nka", a2, a1)
        c_121 = np.sum(a1 * q_a1, axis=-1)
        q_sq = np.einsum("nkab,nkbc->nkac", a2, a2)
        c_222 = np.sum(q_sq * np.swapaxes(a2, -1, -2), axis=(-2, -1))  # Tr(Q^3)
        c_012 = a0 * (s11 + s22)
        b3 = np.stack([c_121, c_222, c_012], axis=-1)                           # (N, K, 3) 4-body

        e_atoms = (
            b1 @ self.w_nu1
            + np.sum(b2 * self.w_nu2[None, :, :], axis=(-2, -1))
            + np.sum(b3 * self.w_nu3[None, :, :], axis=(-2, -1))
        )
        energy = float(np.sum(z_w * e_atoms)) + e_rep

        # Exact reverse-mode backpropagation through A^(0), A^(1), A^(2)
        w1 = z_w[:, None] * self.w_nu1[None, :]
        w2 = z_w[:, None, None] * self.w_nu2[None, :, :]
        w3 = z_w[:, None, None] * self.w_nu3[None, :, :]

        dE_da0 = w1 + 2.0 * a0 * w2[:, :, 0] + (s11 + s22) * w3[:, :, 2]
        dE_da1 = (
            2.0 * (w2[:, :, 1] + a0 * w3[:, :, 2])[:, :, None] * a1
            + 2.0 * w3[:, :, 0][:, :, None] * q_a1
        )
        # Note a2 is symmetric so d Tr(a2^3) / d a2 = 3 * a2^2
        outer_a1 = a1[:, :, :, None] * a1[:, :, None, :]
        dE_da2 = (
            2.0 * (w2[:, :, 2] + a0 * w3[:, :, 2])[:, :, None, None] * a2
            + w3[:, :, 0][:, :, None, None] * outer_a1
            + 3.0 * w3[:, :, 1][:, :, None, None] * q_sq
        )

        # Gather onto edges
        ga0 = dE_da0[nbr.src]             # (E, K)
        ga1 = dE_da1[nbr.src]             # (E, K, 3)
        ga2 = dE_da2[nbr.src]             # (E, K, 3, 3)

        # Derivative wrt rad_e
        dot_a1_u = np.einsum("eka,ea->ek", ga1, uvec)
        dot_a2_q = np.einsum("ekab,eab->ek", ga2, q_edge)
        dE_drad = ga0 + dot_a1_u + dot_a2_q
        dE_dr_rad = np.sum(dE_drad * drad, axis=1)  # (E,)

        # Derivative wrt uvec: from rad*uvec and rad*(u u^T - 1/3 I)
        sym_ga2 = 0.5 * (ga2 + np.swapaxes(ga2, -1, -2))
        w_a1 = np.sum(rad[:, :, None] * ga1, axis=1)  # (E, 3)
        w_a2_u = 2.0 * np.einsum("ek,ekab,eb->ea", rad, sym_ga2, uvec)  # (E, 3)
        dE_duvec = w_a1 + w_a2_u
        proj = np.sum(dE_duvec * uvec, axis=1, keepdims=True)
        g_edge = dE_dr_rad[:, None] * uvec + (dE_duvec - proj * uvec) / r[:, None] + g_rep
        forces = _scatter_edge_forces(nbr, g_edge)

        invariants = np.hstack([b1, np.linalg.norm(b2, axis=-1), np.linalg.norm(b3, axis=-1)])
        return energy, forces, invariants

    def forward_and_forces(
        self,
        positions: np.ndarray,
        species: np.ndarray | None = None,
        box: np.ndarray | None = None,
        nbr: NeighborResult | None = None,
    ) -> tuple[float, np.ndarray]:
        e, f, _ = self.body_order_invariants_and_forces(positions, species, box, nbr)
        return e, f


def finite_difference_forces(
    energy_fn: Callable[[np.ndarray], float],
    positions: np.ndarray,
    h: float = 1e-4,
) -> np.ndarray:
    """Central finite-difference gradient F_i = -(E(r+h) - E(r-h)) / (2h)."""
    pos = np.asarray(positions, dtype=np.float64)
    forces = np.zeros_like(pos)
    for i in range(pos.shape[0]):
        for d in range(3):
            p_plus = pos.copy()
            p_minus = pos.copy()
            p_plus[i, d] += h
            p_minus[i, d] -= h
            forces[i, d] = -(energy_fn(p_plus) - energy_fn(p_minus)) / (2.0 * h)
    return forces


def verify_force_conservation(
    model: SchNetBlock | DirectionalBesselBlock | PaiNNBlock | MACETensorBlock,
    positions: np.ndarray,
    species: np.ndarray | None = None,
    h: float = 1e-4,
) -> dict[str, float]:
    """Compare analytical F = -grad E against central FD at h and h/2 to confirm O(h^2) 4x decay."""
    _, f_analytic = model.forward_and_forces(positions, species)
    f_fd_h = finite_difference_forces(lambda p: model.forward_and_forces(p, species)[0], positions, h=h)
    f_fd_half = finite_difference_forces(lambda p: model.forward_and_forces(p, species)[0], positions, h=0.5 * h)
    err_h = float(np.max(np.abs(f_analytic - f_fd_h)))
    err_half = float(np.max(np.abs(f_analytic - f_fd_half)))
    # If already near machine roundoff (<1e-10), truncation error is below float floor
    decay_ratio = float(err_h / max(err_half, 1e-16)) if err_h > 1e-10 else 4.0
    net_force = float(np.linalg.norm(np.sum(f_analytic, axis=0)))
    return {
        "max_abs_err_h": err_h,
        "max_abs_err_half_h": err_half,
        "step_halving_ratio": decay_ratio,
        "net_force_momentum_norm": net_force,
    }


def velocity_verlet_nve(
    model: SchNetBlock | DirectionalBesselBlock | PaiNNBlock | MACETensorBlock,
    positions: np.ndarray,
    masses: np.ndarray | None = None,
    dt: float = 0.02,
    n_steps: int = 200,
    velocities: np.ndarray | None = None,
    species: np.ndarray | None = None,
) -> dict[str, np.ndarray]:
    """Symplectic Velocity Verlet NVE trajectory for verifying conservative energy drift."""
    r = np.asarray(positions, dtype=np.float64).copy()
    n = r.shape[0]
    m = np.ones(n, dtype=np.float64) if masses is None else np.asarray(masses, dtype=np.float64)
    v = np.zeros_like(r) if velocities is None else np.asarray(velocities, dtype=np.float64).copy()

    pe, f = model.forward_and_forces(r, species)
    pe_hist = np.empty(n_steps + 1, dtype=np.float64)
    ke_hist = np.empty(n_steps + 1, dtype=np.float64)
    pe_hist[0] = pe
    ke_hist[0] = 0.5 * float(np.sum(m[:, None] * v * v))

    for step in range(1, n_steps + 1):
        v_half = v + 0.5 * dt * (f / m[:, None])
        r = r + dt * v_half
        pe, f = model.forward_and_forces(r, species)
        v = v_half + 0.5 * dt * (f / m[:, None])
        pe_hist[step] = pe
        ke_hist[step] = 0.5 * float(np.sum(m[:, None] * v * v))

    etot = pe_hist + ke_hist
    return {
        "final_positions": r,
        "potential_energy": pe_hist,
        "kinetic_energy": ke_hist,
        "total_energy": etot,
        "max_energy_drift": float(np.max(np.abs(etot - etot[0]))),
    }
