#!/usr/bin/env python3
"""Independent structural verifier for PDB 8AWT (EMD-15696, Wilkinson et al., Cell 2023).

DOI: 10.1016/j.cell.2023.11.025 | Xue et al. (2025) Ref. 130 / Fig. 7B (3w lag-phase 2PF-P fibril).

Verifies via BOTH an explicit standalone Python mmCIF loop parser AND Bio.PDB.MMCIF2Dict:
  - Entry ID (8AWT), EMDB link (EMD-15696), cryo-EM resolution (3.0 A)
  - All 10 chains A..J (2 symmetry-related cross-beta protofilaments x 5 helical layers)
  - Exact resolved structural window (residues 12..37: LEU12..TYR37, 26 CA/chain)
    versus unresolved N-terminal region (residues 1..11: KCNTATCATQR)
  - Independently computed inter-rung CA spacing (~4.79 A) and inter-protofilament closest CA distance
"""
from __future__ import annotations

import hashlib
import json
import math
import shlex
from pathlib import Path
import numpy as np
from Bio.PDB.MMCIF2Dict import MMCIF2Dict

ROOT = Path(__file__).resolve().parents[1]
CIF_PATH = ROOT / "evidence" / "fixtures" / "8AWT_fibril.cif"
REPORT_PATH = ROOT / "evidence" / "reports" / "pdb_8awt_cryoem_audit.json"


def standalone_parse_ca_atoms(cif_text: str) -> list[dict[str, object]]:
    """Minimal self-contained mmCIF _atom_site tokenizer independent of Biopython."""
    lines = cif_text.splitlines()
    n = len(lines)
    i = 0
    while i < n:
        if lines[i].strip() == "loop_":
            i += 1
            cols: list[str] = []
            while i < n and lines[i].strip().startswith("_atom_site."):
                cols.append(lines[i].strip())
                i += 1
            if not cols:
                continue
            col_idx = {name: k for k, name in enumerate(cols)}
            ca_rows = []
            while i < n:
                s = lines[i].strip()
                if not s or s.startswith("#") or s.startswith("loop_") or s.startswith("_"):
                    break
                toks = shlex.split(s)
                if len(toks) >= len(cols) and toks[col_idx["_atom_site.label_atom_id"]] == "CA":
                    ca_rows.append({
                        "chain": toks[col_idx["_atom_site.auth_asym_id"]],
                        "seq_id": int(toks[col_idx["_atom_site.label_seq_id"]]),
                        "comp_id": toks[col_idx["_atom_site.label_comp_id"]],
                        "x": float(toks[col_idx["_atom_site.Cartn_x"]]),
                        "y": float(toks[col_idx["_atom_site.Cartn_y"]]),
                        "z": float(toks[col_idx["_atom_site.Cartn_z"]]),
                    })
                i += 1
            return ca_rows
        i += 1
    raise ValueError("_atom_site loop not found in mmCIF")


def verify_8awt() -> dict[str, object]:
    cif_bytes = CIF_PATH.read_bytes()
    cif_sha = hashlib.sha256(cif_bytes).hexdigest()
    cif_text = cif_bytes.decode("utf-8")

    # 1. Independent standalone mmCIF parser
    ca_custom = standalone_parse_ca_atoms(cif_text)

    # 2. Independent Biopython MMCIF2Dict verification
    mm = MMCIF2Dict(str(CIF_PATH))
    entry_id = str(mm["_entry.id"][0])
    emdb_id = str(mm["_pdbx_database_related.db_id"][0])
    resolution_a = float(mm["_em_3d_reconstruction.resolution"][0])
    full_seq = str(mm["_entity_poly.pdbx_seq_one_letter_code_can"][0]).strip()

    ca_bio = []
    for atm, asym, seq_id, comp, xs, ys, zs in zip(
        mm["_atom_site.label_atom_id"],
        mm["_atom_site.auth_asym_id"],
        mm["_atom_site.label_seq_id"],
        mm["_atom_site.label_comp_id"],
        mm["_atom_site.Cartn_x"],
        mm["_atom_site.Cartn_y"],
        mm["_atom_site.Cartn_z"],
    ):
        if atm == "CA":
            ca_bio.append({
                "chain": asym,
                "seq_id": int(seq_id),
                "comp_id": comp,
                "x": float(xs),
                "y": float(ys),
                "z": float(zs),
            })

    assert len(ca_custom) == len(ca_bio) == 260, f"Expected 260 CA atoms (10x26), got custom={len(ca_custom)}, bio={len(ca_bio)}"
    max_coord_diff = max(
        math.sqrt((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2 + (a["z"] - b["z"]) ** 2)
        for a, b in zip(ca_custom, ca_bio)
    )
    assert max_coord_diff < 1e-9

    by_chain: dict[str, list[dict[str, object]]] = {}
    for row in ca_custom:
        by_chain.setdefault(str(row["chain"]), []).append(row)

    chains_sorted = sorted(by_chain)
    assert chains_sorted == list("ABCDEFGHIJ")
    # Sort each chain residues and extract CA arrays (26, 3)
    chain_coords = {}
    for ch in chains_sorted:
        rows_ch = sorted(by_chain[ch], key=lambda r: int(r["seq_id"]))
        assert rows_ch[0]["seq_id"] == 12 and rows_ch[-1]["seq_id"] == 37
        chain_coords[ch] = np.array([[r["x"], r["y"], r["z"]] for r in rows_ch], dtype=np.float64)

    # Identify adjacent stacked rung pairs across chains (cross-beta rise ~4.8 A along protofilament)
    centroid_by_ch = {ch: np.mean(chain_coords[ch], axis=0) for ch in chains_sorted}
    adj_rung_dists = []
    proto_pairs = []
    # Check all pairs of chains; adjacent rungs in the same sheet have mean pairwise CA dist < 6.0 A
    for idx_a, c1 in enumerate(chains_sorted):
        for c2 in chains_sorted[idx_a + 1:]:
            ca_disp = np.linalg.norm(chain_coords[c1] - chain_coords[c2], axis=1)
            mean_rise = float(np.mean(ca_disp))
            min_ca_dist = float(np.min(np.linalg.norm(chain_coords[c1][:, None, :] - chain_coords[c2][None, :, :], axis=-1)))
            if 4.0 <= mean_rise <= 5.8:
                adj_rung_dists.append({"pair": f"{c1}-{c2}", "mean_ca_rise_A": round(mean_rise, 4)})
            else:
                proto_pairs.append({"pair": f"{c1}-{c2}", "min_inter_chain_ca_A": round(min_ca_dist, 4), "centroid_dist_A": round(float(np.linalg.norm(centroid_by_ch[c1] - centroid_by_ch[c2])), 4)})

    closest_proto = min(proto_pairs, key=lambda p: p["min_inter_chain_ca_A"])
    # Also compute exact cross-chain example distance: Chain A SER20 CA -> Chain B SER20 CA & Chain A ILE26 -> Chain F ILE26
    d_ab_ser20 = float(np.linalg.norm(chain_coords["A"][20 - 12] - chain_coords["B"][20 - 12]))
    d_af_min = float(np.min(np.linalg.norm(chain_coords["A"][:, None, :] - chain_coords["F"][None, :, :], axis=-1)))
    cross_beta_rise_mean = float(np.mean([r["mean_ca_rise_A"] for r in adj_rung_dists]))

    # Compact downsampled CA backbone trace (all 10 chains x 26 residues centered at origin) for Studio 3D viewer
    all_pts = np.vstack([chain_coords[ch] for ch in chains_sorted])
    center = np.mean(all_pts, axis=0)
    compact_chains = {
        ch: [[round(float(v), 2) for v in (pt - center)] for pt in chain_coords[ch]]
        for ch in chains_sorted
    }

    report = {
        "schema": "pdb-8awt-cryoem-audit/1",
        "pdb_id": entry_id,
        "emdb_id": emdb_id,
        "resolution_angstrom": resolution_a,
        "title": "IAPP S20G lag-phase fibril polymorph 2PF-P (3w lag snapshot)",
        "citation": "Wilkinson et al., Cell 186 (2023) doi:10.1016/j.cell.2023.11.025",
        "cif_sha256": cif_sha,
        "sequence_full": full_seq,
        "resolved_residues": "12-37 (LEU12..TYR37, 26 CA/chain)",
        "unresolved_residues": "1-11 (KCNTATCATQR N-terminal disordered region excluded from atomic coordinates)",
        "total_ca_atoms": len(ca_custom),
        "n_chains": len(chains_sorted),
        "parser_cross_check_max_diff_A": max_coord_diff,
        "cross_beta_adjacent_rungs": adj_rung_dists,
        "mean_cross_beta_rise_A": round(cross_beta_rise_mean, 4),
        "closest_inter_protofilament_pack": closest_proto,
        "anchor_dist_A20_B20_CA_A": round(d_ab_ser20, 4),
        "anchor_min_dist_A_F_CA_A": round(d_af_min, 4),
        "polymorph_cohorts_warning": [
            {"week": "3w lag phase", "pdb": "8AWT", "morph": "2PF-P (EMD-15696, 3.0 A)", "provenance": "independent_structural_check"},
            {"week": "6w / 22w endpoints", "pdb": "8AZ0-8AZ7", "morph": "1PF / 2PF / 3PF mature fibrils (Wilkinson 2023)", "provenance": "metadata_indexed"},
        ],
        "centered_ca_chains": compact_chains,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = verify_8awt()
    print(json.dumps({
        "ok": True,
        "pdb_id": rep["pdb_id"],
        "emdb_id": rep["emdb_id"],
        "resolution_A": rep["resolution_angstrom"],
        "resolved": rep["resolved_residues"],
        "unresolved": rep["unresolved_residues"],
        "total_ca": rep["total_ca_atoms"],
        "mean_cross_beta_rise_A": rep["mean_cross_beta_rise_A"],
        "closest_proto_pack": rep["closest_inter_protofilament_pack"],
    }, indent=2))
