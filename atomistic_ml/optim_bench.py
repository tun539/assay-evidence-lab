"""Wall-clock speed-optimization benchmark suite for Eipgen Atomistic-ML modules
& exporter generating studio/atomistic-catalog.js and evidence/reports/atomistic_ml_speed_benchmark.json.
"""
from __future__ import annotations

import json
import math
import time
from pathlib import Path
import numpy as np

from atomistic_ml.catalog import load_eipgen_catalog, summarize_catalog
from atomistic_ml.neighbors import build_neighbors_bruteforce, build_neighbors_cell_list, VerletNeighborCache
from atomistic_ml.descriptors import compute_acsf, compute_soap_power_spectrum
from atomistic_ml.equivariant_gnn import SchNetBlock, MACETensorBlock

ROOT = Path(__file__).resolve().parents[1]


def _naive_python_neighbors(positions: np.ndarray, r_cut: float, box: np.ndarray) -> int:
    """Baseline unoptimized pure-Python O(N^2) triple-nested loop for honest speedup comparison."""
    n = positions.shape[0]
    rc2 = r_cut * r_cut
    bx, by, bz = float(box[0]), float(box[1]), float(box[2])
    pts = positions.tolist()
    count = 0
    for i in range(n):
        xi, yi, zi = pts[i]
        for j in range(n):
            if i == j:
                continue
            dx = pts[j][0] - xi
            dy = pts[j][1] - yi
            dz = pts[j][2] - zi
            dx -= round(dx / bx) * bx
            dy -= round(dy / by) * by
            dz -= round(dz / bz) * bz
            if dx * dx + dy * dy + dz * dz < rc2:
                count += 1
    return count


def _naive_python_acsf_rad(positions: np.ndarray, r_cut: float) -> np.ndarray:
    """Baseline unoptimized pure-Python O(N^2) radial ACSF loop."""
    pts = positions.tolist()
    n = len(pts)
    etas = [0.05, 0.25, 1.0, 3.0]
    rs = [1.2, 2.2, 3.4, 4.5]
    out = np.zeros((n, 4), dtype=np.float64)
    for i in range(n):
        xi, yi, zi = pts[i]
        for j in range(n):
            if i == j:
                continue
            dx = pts[j][0] - xi
            dy = pts[j][1] - yi
            dz = pts[j][2] - zi
            d = math.sqrt(dx * dx + dy * dy + dz * dz)
            if d < r_cut:
                fc = 0.5 * (math.cos(math.pi * d / r_cut) + 1.0)
                for k in range(4):
                    out[i, k] += math.exp(-etas[k] * (d - rs[k]) ** 2) * fc
    return out


def run_benchmarks() -> dict[str, object]:
    rng = np.random.default_rng(42)
    neighbor_rows = []
    for n_atoms in (256, 512, 1024):
        side = (n_atoms / 0.045) ** (1.0 / 3.0)
        box = np.array([side, side, side], dtype=np.float64)
        pos = rng.uniform(0.0, side, size=(n_atoms, 3))
        r_cut = 4.2

        t0 = time.perf_counter()
        c_naive = _naive_python_neighbors(pos, r_cut, box)
        t_naive = time.perf_counter() - t0

        t0 = time.perf_counter()
        res_cell = build_neighbors_cell_list(pos, r_cut, box)
        t_cell = max(time.perf_counter() - t0, 1e-6)

        t0 = time.perf_counter()
        res_bf = build_neighbors_bruteforce(pos, r_cut, box)
        t_bf = max(time.perf_counter() - t0, 1e-6)

        assert int(res_cell.src.size) == c_naive == int(res_bf.src.size)
        neighbor_rows.append({
            "n_atoms": n_atoms,
            "edges": int(res_cell.src.size),
            "naive_python_ms": round(t_naive * 1e3, 3),
            "vec_bruteforce_ms": round(t_bf * 1e3, 3),
            "linked_cell_ms": round(t_cell * 1e3, 3),
            "speedup_vs_naive": round(t_naive / t_cell, 1),
        })

    # Verlet skin 25-step MD trajectory reuse speedup vs brute-force rebuild
    pos_md = rng.uniform(0.0, 26.0, size=(640, 3))
    box_md = np.array([26.0, 26.0, 26.0], dtype=np.float64)
    t0 = time.perf_counter()
    cur = pos_md.copy()
    for step in range(25):
        cur = pos_md + 0.015 * np.sin(step)
        _ = build_neighbors_bruteforce(cur, 4.0, box_md)
    t_bf25 = max(time.perf_counter() - t0, 1e-6)

    cache = VerletNeighborCache(r_cut=4.0, r_skin=0.45, box=box_md)
    t0 = time.perf_counter()
    cur = pos_md.copy()
    for _ in range(25):
        cur = cur + rng.normal(0.0, 0.012, size=cur.shape)
        _ = cache.query(cur)
    t_verlet = max(time.perf_counter() - t0, 1e-6)

    # Descriptor vectorization speedup (N=360, G2 radial vs naive Python G2 + full G2+G4 timing)
    pos_desc = rng.uniform(0.0, 18.0, size=(360, 3))
    t0 = time.perf_counter()
    _ = _naive_python_acsf_rad(pos_desc, 5.2)
    t_acsf_naive = time.perf_counter() - t0
    t0 = time.perf_counter()
    _ = compute_acsf(pos_desc, r_cut=5.2, ang_params=[])
    t_acsf_rad_vec = max(time.perf_counter() - t0, 1e-6)
    t0 = time.perf_counter()
    _ = compute_acsf(pos_desc, r_cut=5.2)
    t_acsf_full_vec = max(time.perf_counter() - t0, 1e-6)

    # Analytical vs FD force speed comparison (N=128)
    pos_f = rng.uniform(0.5, 11.0, size=(128, 3))
    schnet = SchNetBlock()
    mace = MACETensorBlock()
    t0 = time.perf_counter()
    e_sn, f_sn = schnet.forward_and_forces(pos_f)
    t_schnet = max(time.perf_counter() - t0, 1e-6)
    t0 = time.perf_counter()
    e_mc, f_mc = mace.forward_and_forces(pos_f)
    t_mace = max(time.perf_counter() - t0, 1e-6)

    entries = load_eipgen_catalog()
    summary = summarize_catalog(entries)
    report = {
        "schema": "atomistic-ml-benchmark/1",
        "eipgen_catalog_summary": summary,
        "neighbor_list_scaling": neighbor_rows,
        "verlet_cache_25step": {
            "n_atoms": 640,
            "rebuilds": cache.rebuilds,
            "queries": cache.queries,
            "bruteforce_25_ms": round(t_bf25 * 1e3, 3),
            "verlet_ms": round(t_verlet * 1e3, 3),
            "speedup": round(t_bf25 / t_verlet, 2),
        },
        "acsf_descriptor_speedup": {
            "n_atoms": 360,
            "naive_python_ms": round(t_acsf_naive * 1e3, 3),
            "vectorized_rad_ms": round(t_acsf_rad_vec * 1e3, 3),
            "vectorized_full_g2_g4_ms": round(t_acsf_full_vec * 1e3, 3),
            "speedup": round(t_acsf_naive / t_acsf_rad_vec, 1),
        },
        "analytical_force_throughput": {
            "n_atoms": 128,
            "schnet_ms": round(t_schnet * 1e3, 3),
            "mace_nu3_ms": round(t_mace * 1e3, 3),
            "schnet_energy": round(e_sn, 6),
            "mace_energy": round(e_mc, 6),
            "schnet_force_rms": round(float(np.sqrt(np.mean(f_sn * f_sn))), 6),
            "mace_force_rms": round(float(np.sqrt(np.mean(f_mc * f_mc))), 6),
        },
    }
    return report, entries


def main() -> None:
    report, entries = run_benchmarks()
    rep_path = ROOT / "evidence" / "reports" / "atomistic_ml_speed_benchmark.json"
    rep_path.parent.mkdir(parents=True, exist_ok=True)
    rep_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    js_payload = {
        "schema": "atomistic-catalog/1",
        "source_repo": "https://github.com/Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry",
        "license": "MIT",
        "summary": report["eipgen_catalog_summary"],
        "benchmark": {k: v for k, v in report.items() if k != "eipgen_catalog_summary"},
        "entries": [e.to_dict() for e in entries],
    }
    js_path = ROOT / "studio" / "atomistic-catalog.js"
    js_path.write_text(
        "// Auto-generated from vendor/eipgen_atomistic_ml + atomistic_ml/optim_bench.py\n"
        f"var ATOMISTIC_CATALOG = {json.dumps(js_payload, ensure_ascii=False)};\n"
        "if (typeof window !== 'undefined') { window.ATOMISTIC_CATALOG = ATOMISTIC_CATALOG; }\n"
        "if (typeof module !== 'undefined' && module.exports) { module.exports = ATOMISTIC_CATALOG; }\n",
        encoding="utf-8",
    )
    print(json.dumps({"ok": True, "entries": len(entries), "neighbor_rows": report["neighbor_list_scaling"], "verlet_speedup": report["verlet_cache_25step"]["speedup"], "acsf_speedup": report["acsf_descriptor_speedup"]["speedup"]}, indent=2))


if __name__ == "__main__":
    main()
