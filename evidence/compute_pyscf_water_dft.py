#!/usr/bin/env python3
"""CPU PySCF Kohn-Sham DFT verifier on neutral singlet H2O (10 e-) and (H2O)2 dimer (20 e-).

Reproduces Section 5.5 of Master Prompt:
  - Functional: RKS / PBE | Basis: def2-SVP | Spin=0 (singlet), Charge=0
  - Monomer H2O evaluated at TWO Becke numerical integration grids (grid level=1 vs level=4)
  - Verifies SCF convergence, full Becke quadrature |int n(r) d^3r - 10| < 1e-4, and finite
    3D Cartesian cube-truncation tail error vs full Becke grid
  - Computes water dimer interaction Delta E = E_AB - E_A - E_B with Boys-Bernardi
    counterpoise Basis Set Superposition Error (BSSE) correction
  - Exports evidence/reports/pyscf_water_dft_audit.json and compact slice/volume
    dataset studio/condensates-dft-data.js for browser Three-Meanings-of-Density visualizer.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import numpy as np
import pyscf
from pyscf import dft, gto

ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = ROOT / "evidence" / "reports" / "pyscf_water_dft_audit.json"
JS_DATA_PATH = ROOT / "studio" / "condensates-dft-data.js"

# Explicit neutral singlet H2O geometry in Angstrom (standard experimentally realistic geometry)
H2O_GEOM = [
    ("O", (0.000000, 0.000000, 0.117300)),
    ("H", (0.000000, 0.757200, -0.469200)),
    ("H", (0.000000, -0.757200, -0.469200)),
]

# Explicit neutral singlet hydrogen-bonded water dimer geometry in Angstrom
DIMER_A_GEOM = [
    ("O", (-1.450000, 0.000000, 0.000000)),
    ("H", (-0.493000, 0.000000, 0.000000)),
    ("H", (-1.690000, 0.926000, 0.000000)),
]
DIMER_B_GEOM = [
    ("O", (1.420000, 0.000000, 0.000000)),
    ("H", (1.790000, -0.760000, 0.480000)),
    ("H", (1.790000, 0.760000, 0.480000)),
]

HA_TO_KCAL_MOL = 627.5094740631
HA_TO_EV = 27.211386245988
BOHR_TO_A = 0.529177210903


def _run_rks(atom_spec, basis: str = "def2-SVP", grid_level: int = 4) -> tuple[gto.Mole, dft.rks.RKS, float, float]:
    mol = gto.M(atom=atom_spec, basis=basis, unit="Angstrom", charge=0, spin=0, verbose=0)
    mf = dft.RKS(mol)
    mf.xc = "PBE"
    mf.grids.level = grid_level
    mf.conv_tol = 1e-10
    mf.kernel()
    assert mf.converged, f"SCF did not converge for basis={basis}, grid={grid_level}"
    dm = mf.make_rdm1()
    ao_val = dft.numint.eval_ao(mol, mf.grids.coords)
    rho = dft.numint.eval_rho(mol, ao_val, dm)
    nelec_quad = float(np.sum(rho * mf.grids.weights))
    return mol, mf, float(mf.e_tot), nelec_quad


def run_water_dft() -> dict[str, object]:
    mol1, mf1, e_g1, ne_g1 = _run_rks(H2O_GEOM, grid_level=1)
    mol4, mf4, e_g4, ne_g4 = _run_rks(H2O_GEOM, grid_level=4)

    assert abs(ne_g4 - 10.0) < 1e-4, f"Grid-4 quadrature electron integral off: {ne_g4}"
    assert abs(ne_g1 - 10.0) < 5e-3, f"Grid-1 quadrature electron integral off: {ne_g1}"

    grid_sensitivity_ha = abs(e_g4 - e_g1)
    dip_debye = float(np.linalg.norm(mf4.dip_moment(unit="Debye", verbose=0)))
    mo_e = mf4.mo_energy * HA_TO_EV
    n_occ = mol4.nelectron // 2
    homo_ev = float(mo_e[n_occ - 1])
    lumo_ev = float(mo_e[n_occ])

    # Evaluate 3D Cartesian bounding-box cube on finite box [-5.0, +5.0] Bohr (24x24x24 points)
    # to explicitly measure finite-box cube truncation vs full Becke grid!
    box_bohr = 5.0
    n_grid = 24
    axis_b = np.linspace(-box_bohr, box_bohr, n_grid)
    dv_bohr3 = float(axis_b[1] - axis_b[0]) ** 3
    gx, gy, gz = np.meshgrid(axis_b, axis_b, axis_b, indexing="ij")
    pts_b = np.column_stack([gx.ravel(), gy.ravel(), gz.ravel()])
    dm4 = mf4.make_rdm1()
    ao_cube = dft.numint.eval_ao(mol4, pts_b)
    rho_cube = dft.numint.eval_rho(mol4, ao_cube, dm4)
    nelec_cube = float(np.sum(rho_cube) * dv_bohr3)
    cube_truncation_err = float(abs(nelec_cube - ne_g4))

    # 2D midplane y-z slice (x = 0) at 28x28 resolution for sharp contour rendering
    s_b = np.linspace(-4.5, 4.5, 28)
    sy, sz = np.meshgrid(s_b, s_b, indexing="ij")
    pts_yz = np.column_stack([np.zeros(sy.size), sy.ravel(), sz.ravel()])
    rho_yz = dft.numint.eval_rho(mol4, dft.numint.eval_ao(mol4, pts_yz), dm4).reshape(28, 28)

    # Hydrogen-bonded (H2O)2 dimer + Boys-Bernardi counterpoise BSSE correction
    _, _, e_dimer, ne_dimer = _run_rks(DIMER_A_GEOM + DIMER_B_GEOM, grid_level=4)
    _, _, e_a_mon, _ = _run_rks(DIMER_A_GEOM, grid_level=4)
    _, _, e_b_mon, _ = _run_rks(DIMER_B_GEOM, grid_level=4)

    # Ghost-orbital calculations for counterpoise BSSE
    dimer_a_ghost = DIMER_A_GEOM + [(f"X-{el}", c) for el, c in DIMER_B_GEOM]
    dimer_b_ghost = [(f"X-{el}", c) for el, c in DIMER_A_GEOM] + DIMER_B_GEOM
    _, _, e_a_cp, _ = _run_rks(dimer_a_ghost, grid_level=4)
    _, _, e_b_cp, _ = _run_rks(dimer_b_ghost, grid_level=4)

    de_raw_ha = e_dimer - e_a_mon - e_b_mon
    de_cp_ha = e_dimer - e_a_cp - e_b_cp
    bsse_ha = de_cp_ha - de_raw_ha

    # Coarse 16x16x16 volume for browser isosurface (n(r) = 0.05 e/bohr^3)
    v_b = np.linspace(-3.8, 3.8, 16)
    vx, vy, vz = np.meshgrid(v_b, v_b, v_b, indexing="ij")
    pts_v = np.column_stack([vx.ravel(), vy.ravel(), vz.ravel()])
    rho_v = dft.numint.eval_rho(mol4, dft.numint.eval_ao(mol4, pts_v), dm4).reshape(16, 16, 16)
    iso_points = []
    threshold = 0.06
    for ix in range(16):
        for iy in range(16):
            for iz in range(16):
                val = float(rho_v[ix, iy, iz])
                if val >= threshold:
                    iso_points.append([
                        round(float(v_b[ix] * BOHR_TO_A), 3),
                        round(float(v_b[iy] * BOHR_TO_A), 3),
                        round(float(v_b[iz] * BOHR_TO_A), 3),
                        round(val, 4),
                    ])

    report = {
        "schema": "pyscf-water-dft-audit/1",
        "software": f"PySCF {pyscf.__version__}",
        "method": "RKS/PBE",
        "basis": "def2-SVP",
        "charge": 0,
        "spin_2S": 0,
        "monomer_h2o": {
            "geometry_angstrom": [{"atom": a, "xyz": list(c)} for a, c in H2O_GEOM],
            "grid_level_1": {
                "total_energy_ha": round(e_g1, 8),
                "scf_converged": True,
                "becke_quadrature_electrons": round(ne_g1, 7),
                "abs_err_vs_10": round(abs(ne_g1 - 10.0), 7),
            },
            "grid_level_4": {
                "total_energy_ha": round(e_g4, 8),
                "scf_converged": True,
                "becke_quadrature_electrons": round(ne_g4, 7),
                "abs_err_vs_10": round(abs(ne_g4 - 10.0), 7),
            },
            "grid_sensitivity_ha": round(grid_sensitivity_ha, 8),
            "grid_sensitivity_kcal_mol": round(grid_sensitivity_ha * HA_TO_KCAL_MOL, 5),
            "homo_ev": round(homo_ev, 4),
            "lumo_ev": round(lumo_ev, 4),
            "homo_lumo_gap_ev": round(lumo_ev - homo_ev, 4),
            "dipole_debye": round(dip_debye, 4),
            "finite_cube_box_bohr": [-box_bohr, box_bohr],
            "finite_cube_n": n_grid,
            "finite_cube_integral_electrons": round(nelec_cube, 6),
            "finite_cube_truncation_err_e": round(cube_truncation_err, 6),
            "isovalue_e_bohr3": threshold,
        },
        "dimer_h2o_2": {
            "geometry_angstrom": [{"atom": a, "xyz": list(c)} for a, c in (DIMER_A_GEOM + DIMER_B_GEOM)],
            "total_energy_ha": round(e_dimer, 8),
            "becke_quadrature_electrons": round(ne_dimer, 6),
            "delta_e_raw_kcal_mol": round(de_raw_ha * HA_TO_KCAL_MOL, 4),
            "delta_e_cp_bsse_corrected_kcal_mol": round(de_cp_ha * HA_TO_KCAL_MOL, 4),
            "bsse_kcal_mol": round(bsse_ha * HA_TO_KCAL_MOL, 4),
        },
        "slice_yz_x0": {
            "axis_bohr": [round(float(x), 4) for x in s_b],
            "density_e_bohr3": [[round(float(v), 5) for v in row] for row in rho_yz],
        },
        "iso_voxels_angstrom_and_n": iso_points,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    js_payload = json.dumps(report, ensure_ascii=False, separators=(",", ":"))
    JS_DATA_PATH.write_text(
        "// Auto-generated from CPU PySCF RKS/PBE def2-SVP calculation via evidence/compute_pyscf_water_dft.py\n"
        f"var CONDENSATES_DFT_DATA = {js_payload};\n"
        "if (typeof window !== 'undefined') { window.CONDENSATES_DFT_DATA = CONDENSATES_DFT_DATA; }\n"
        "if (typeof module !== 'undefined' && module.exports) { module.exports = CONDENSATES_DFT_DATA; }\n",
        encoding="utf-8",
    )
    return report


if __name__ == "__main__":
    rep = run_water_dft()
    print(json.dumps({
        "ok": True,
        "pyscf": rep["software"],
        "h2o_g4_energy_ha": rep["monomer_h2o"]["grid_level_4"]["total_energy_ha"],
        "h2o_g4_electrons": rep["monomer_h2o"]["grid_level_4"]["becke_quadrature_electrons"],
        "grid_sensitivity_ha": rep["monomer_h2o"]["grid_sensitivity_ha"],
        "finite_cube_electrons": rep["monomer_h2o"]["finite_cube_integral_electrons"],
        "dimer_cp_kcal_mol": rep["dimer_h2o_2"]["delta_e_cp_bsse_corrected_kcal_mol"],
        "bsse_kcal_mol": rep["dimer_h2o_2"]["bsse_kcal_mol"],
        "iso_voxels": len(rep["iso_voxels_angstrom_and_n"]),
    }, indent=2))
