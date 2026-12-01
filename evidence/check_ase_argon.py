"""Phase B Verification: ASE Argon Dimer (Ar2) Signed Force vs. Two-Energy Central Difference."""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path

import ase
from ase import Atoms
from ase.calculators.lj import LennardJones
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
REPORT_CSV = ROOT / "evidence" / "reports" / "ase_argon_dimer.csv"
REPORT_JSON = ROOT / "evidence" / "reports" / "ase_argon_dimer.json"
STUDIO_JS = ROOT / "studio" / "ase-argon-data.js"
README_SVG = ROOT / "docs" / "assets" / "ase-argon-force-check.svg"

# Illustrative benchmark parameters (nonperiodic isolated Ar2 dimer)
SIGMA = 3.40       # Angstrom
EPSILON = 0.0103   # eV
CUTOFF = 3.0 * SIGMA  # 10.20 Angstrom
SMOOTH = False
H_STEP = 1e-4      # Angstrom
N_GRID = 81
ACCEPTANCE_TARGET = 1e-7  # Declared target for initial verification (eV/Angstrom)


def eval_pair(r: float, h: float) -> dict[str, float]:
    """Compute energy and signed x-force on right-hand atom 1 (atom 0 fixed at origin)."""
    calc = LennardJones(sigma=SIGMA, epsilon=EPSILON, rc=CUTOFF, smooth=SMOOTH)
    atoms = Atoms("Ar2", positions=[[0.0, 0.0, 0.0], [r, 0.0, 0.0]], pbc=False)
    atoms.calc = calc
    energy = float(atoms.get_potential_energy())
    forces = atoms.get_forces()

    # Newton 3rd law and transverse force sanity guards
    assert np.allclose(forces[0] + forces[1], 0.0, atol=1e-13), f"Momentum balance failed at r={r}"
    assert np.allclose(forces[:, 1:], 0.0, atol=1e-13), f"Non-zero transverse forces at r={r}: {forces}"
    f_ase_x = float(forces[1, 0])

    # Stencil strictly inside cutoff with fresh non-mutated base geometry
    assert r + h < CUTOFF and r - h > 0.0, f"Stencil outside valid region at r={r}"
    ap = Atoms("Ar2", positions=[[0.0, 0.0, 0.0], [r + h, 0.0, 0.0]], pbc=False)
    ap.calc = LennardJones(sigma=SIGMA, epsilon=EPSILON, rc=CUTOFF, smooth=SMOOTH)
    e_plus = float(ap.get_potential_energy())

    am = Atoms("Ar2", positions=[[0.0, 0.0, 0.0], [r - h, 0.0, 0.0]], pbc=False)
    am.calc = LennardJones(sigma=SIGMA, epsilon=EPSILON, rc=CUTOFF, smooth=SMOOTH)
    e_minus = float(am.get_potential_energy())

    # Restore exact base geometry check cleanly
    atoms.positions[1, 0] = r
    f_fd_x = -(e_plus - e_minus) / (2.0 * h)
    return {
        "r": r,
        "energy": energy,
        "f_ase_x": f_ase_x,
        "f_fd_x": float(f_fd_x),
        "abs_err": float(abs(f_ase_x - f_fd_x)),
    }


def render_readme_svg(rows: list[dict], summary: dict) -> str:
    """Build dual-panel crisp SVG showing Force(r) + Residual |F_ASE - F_FD|(r)."""
    w, h = 920, 340
    # Left panel (Force): x [58..435], Right panel (Error): x [505..895], y [44..286]
    rs = [p["r"] for p in rows]
    fs = [p["f_ase_x"] for p in rows]
    errs = [p["abs_err"] for p in rows]
    r_min, r_max = min(rs), max(rs)
    f_min, f_max = min(fs), max(fs)
    e_max = max(1e-12, max(errs) * 1.18)

    def lpx(x): return 58.0 + ((x - r_min) / (r_max - r_min)) * 375.0
    def lpy(y): return 286.0 - ((y - f_min) / (f_max - f_min)) * 240.0
    def rpx(x): return 510.0 + ((x - r_min) / (r_max - r_min)) * 380.0
    def rpy(y): return 286.0 - (y / e_max) * 240.0

    f_path = " ".join(f"{'M' if i == 0 else 'L'}{lpx(p['r']):.1f},{lpy(p['f_ase_x']):.1f}" for i, p in enumerate(rows))
    e_path = " ".join(f"{'M' if i == 0 else 'L'}{rpx(p['r']):.1f},{rpy(p['abs_err']):.1f}" for i, p in enumerate(rows))
    markers = "".join(
        f'<circle cx="{lpx(p["r"]):.1f}" cy="{lpy(p["f_fd_x"]):.1f}" r="2.6" fill="none" stroke="#b85627" stroke-width="1.3"/>'
        for p in rows[::3]
    )
    y0 = lpy(0.0)
    xeq = lpx(summary["equilibrium_r_angstrom"])
    rx_max = rpx(summary["max_error_r_angstrom"])
    ry_max = rpy(summary["max_abs_error_ev_per_ang"])

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="ASE Argon Dimer signed force and finite-difference residual verification">
  <rect width="{w}" height="{h}" fill="#fbfdfb" rx="10" stroke="#c8d9cd"/>
  <text x="58" y="24" font-family="Inter,Arial,sans-serif" font-size="13.5" font-weight="700" fill="#13312a">Atom 1 Signed Force F_x(r) · ASE LJ vs Two-Energy FD</text>
  <line x1="58" y1="{y0:.1f}" x2="433" y2="{y0:.1f}" stroke="#7f9a8d" stroke-dasharray="4 3"/>
  <line x1="{xeq:.1f}" y1="46" x2="{xeq:.1f}" y2="286" stroke="#7c3aed" stroke-dasharray="4 3"/>
  <path d="{f_path}" fill="none" stroke="#0b7a5c" stroke-width="2.4"/>
  {markers}
  <text x="{xeq + 5:.1f}" y="62" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="700" fill="#7c3aed">r_eq = {summary['equilibrium_r_angstrom']:.3f} Å</text>
  <text x="245" y="318" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11.5" fill="#496359">Separation r (Å) · Repulsion (&lt;r_eq) vs Attraction (&gt;r_eq)</text>
  <text x="16" y="166" transform="rotate(-90 16 166)" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11.5" fill="#496359">F_x on Atom 1 (eV/Å)</text>
  <rect x="275" y="54" width="150" height="44" rx="6" fill="#fff" stroke="#d0ddd3"/>
  <line x1="284" y1="69" x2="304" y2="69" stroke="#0b7a5c" stroke-width="2.4"/><text x="310" y="73" font-family="Inter,Arial,sans-serif" font-size="11" fill="#13312a">ASE LennardJones</text>
  <circle cx="294" cy="86" r="3" fill="none" stroke="#b85627" stroke-width="1.5"/><text x="310" y="90" font-family="Inter,Arial,sans-serif" font-size="11" fill="#13312a">2-Energy FD (h={H_STEP})</text>
  <text x="510" y="24" font-family="Inter,Arial,sans-serif" font-size="13.5" font-weight="700" fill="#13312a">Absolute Error |F_ASE − F_FD| (eV/Å)</text>
  <path d="{e_path}" fill="none" stroke="#b85627" stroke-width="2"/>
  <circle cx="{rx_max:.1f}" cy="{ry_max:.1f}" r="4.5" fill="#b91c1c"/>
  <text x="514" y="60" font-family="Inter,Arial,sans-serif" font-size="11.5" font-weight="700" fill="#991b1b">Max |ΔF| = {summary['max_abs_error_ev_per_ang']:.3e} eV/Å at r = {summary['max_error_r_angstrom']:.3f} Å</text>
  <text x="700" y="318" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11.5" fill="#496359">Separation r (Å) · target ≤ {ACCEPTANCE_TARGET:.0e} eV/Å</text>
  <text x="466" y="166" transform="rotate(-90 466 166)" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11.5" fill="#496359">|F_ASE − F_FD| (eV/Å)</text>
</svg>
"""


def run_benchmark(write_artifacts: bool = True) -> dict:
    r_grid = np.linspace(0.95 * SIGMA, 2.00 * SIGMA, N_GRID)
    r_eq = float((2.0 ** (1.0 / 6.0)) * SIGMA)

    rows = []
    for r_val in r_grid:
        res_h = eval_pair(float(r_val), H_STEP)
        res_half = eval_pair(float(r_val), H_STEP * 0.5)
        rows.append({
            **res_h,
            "f_fd_half_h": res_half["f_fd_x"],
            "abs_err_half_h": res_half["abs_err"],
        })

    eq_res = eval_pair(r_eq, H_STEP)
    eq_half = eval_pair(r_eq, H_STEP * 0.5)

    # Assertions matching acceptance spec
    assert len(rows) == N_GRID and all(math.isfinite(x["abs_err"]) for x in rows)
    max_row = max(rows, key=lambda x: x["abs_err"])
    max_half_row = max(rows, key=lambda x: x["abs_err_half_h"])

    assert max_row["abs_err"] <= ACCEPTANCE_TARGET, f"Max error {max_row['abs_err']} exceeds {ACCEPTANCE_TARGET}"
    # Verify physical sign conventions on Atom 1 (+x direction away from atom 0)
    assert rows[0]["f_ase_x"] > 0.0 and rows[0]["r"] < r_eq, "Repulsion below r_eq must have positive force on Atom 1"
    assert abs(eq_res["f_ase_x"]) < 1e-12, f"Force at r_eq must vanish, got {eq_res['f_ase_x']}"
    assert rows[-1]["f_ase_x"] < 0.0 and rows[-1]["r"] > r_eq, "Attraction above r_eq must have negative force on Atom 1"
    # Sign-flip detector: flipping FD sign would raise giant error at repulsive onset
    assert abs(rows[0]["f_ase_x"] - (-rows[0]["f_fd_x"])) > 0.05, "Sign flip guard failed"

    summary = {
        "schema": "ase-argon-dimer/1",
        "ase_version": ase.__version__,
        "numpy_version": np.__version__,
        "model_note": "Tests energy-force mathematical consistency for the chosen LJ benchmark parameters; physical agreement with real argon gas would require experimental scattering/spectroscopic data.",
        "cutoff_shift_note": "ASE LennardJones(smooth=False) applies a constant upward energy shift E_shift = 4*eps*((sig/rc)^12 - (sig/rc)^6) so V(rc)=0 while F(r) inside r < rc stays identical to unshifted LJ.",
        "sigma_angstrom": SIGMA,
        "epsilon_ev": EPSILON,
        "cutoff_angstrom": CUTOFF,
        "smooth": SMOOTH,
        "h_angstrom": H_STEP,
        "h_half_angstrom": H_STEP * 0.5,
        "sampling_range_angstrom": [round(float(r_grid[0]), 6), round(float(r_grid[-1]), 6)],
        "n_grid_points": N_GRID,
        "equilibrium_r_angstrom": r_eq,
        "equilibrium_force_ase_ev_per_ang": eq_res["f_ase_x"],
        "equilibrium_abs_err_ev_per_ang": eq_res["abs_err"],
        "equilibrium_abs_err_half_h": eq_half["abs_err"],
        "acceptance_target_ev_per_ang": ACCEPTANCE_TARGET,
        "max_abs_error_ev_per_ang": max_row["abs_err"],
        "max_error_r_angstrom": max_row["r"],
        "max_abs_error_half_h_ev_per_ang": max_half_row["abs_err_half_h"],
        "max_error_half_h_r_angstrom": max_half_row["r"],
        "rows": rows,
    }

    if write_artifacts:
        REPORT_CSV.parent.mkdir(parents=True, exist_ok=True)
        with REPORT_CSV.open("w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(["separation_angstrom", "energy_ev", "f_ase_x_ev_per_ang", "f_fd_x_ev_per_ang", "abs_error_ev_per_ang", "f_fd_half_h_ev_per_ang", "abs_error_half_h_ev_per_ang"])
            for row in rows:
                w.writerow([f"{row['r']:.6f}", f"{row['energy']:.10f}", f"{row['f_ase_x']:.10e}", f"{row['f_fd_x']:.10e}", f"{row['abs_err']:.6e}", f"{row['f_fd_half_h']:.10e}", f"{row['abs_err_half_h']:.6e}"])
        REPORT_JSON.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

        compact_studio = {k: v for k, v in summary.items() if k != "rows"}
        compact_studio["rows"] = [
            [round(r["r"], 5), round(r["energy"], 8), round(r["f_ase_x"], 9), round(r["f_fd_x"], 9), r["abs_err"], r["abs_err_half_h"]]
            for r in rows
        ]
        STUDIO_JS.write_text(
            "// Precomputed ASE Lennard-Jones Ar2 benchmark emitted by evidence/check_ase_argon.py\n"
            + f"const aseArgonBenchmark = {json.dumps(compact_studio, separators=(',', ':'))};\n",
            encoding="utf-8",
        )
        README_SVG.parent.mkdir(parents=True, exist_ok=True)
        README_SVG.write_text(render_readme_svg(rows, summary), encoding="utf-8")

    return summary


if __name__ == "__main__":
    s = run_benchmark(write_artifacts=True)
    print(f"ASE {s['ase_version']} Ar2 Force Check PASSED ({s['n_grid_points']} grid + 1 eq pt, r_eq={s['equilibrium_r_angstrom']:.4f} A)")
    print(f"  h={s['h_angstrom']} A     -> max |F_ASE - F_FD| = {s['max_abs_error_ev_per_ang']:.3e} eV/A at r={s['max_error_r_angstrom']:.5f} A (target <= {s['acceptance_target_ev_per_ang']:.0e})")
    print(f"  h/2={s['h_half_angstrom']} A -> max |F_ASE - F_FD| = {s['max_abs_error_half_h_ev_per_ang']:.3e} eV/A at r={s['max_error_half_h_r_angstrom']:.5f} A")
