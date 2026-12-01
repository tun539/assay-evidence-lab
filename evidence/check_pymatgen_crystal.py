"""Crystal-symmetry and ASE pair-equilibrium parity verifier using pymatgen."""
from __future__ import annotations

import importlib.metadata
import json
import math
import warnings
from pathlib import Path

from ase.calculators.lj import LennardJones
from ase import Atoms
from pymatgen.core import Lattice, Structure
from pymatgen.symmetry.analyzer import SpacegroupAnalyzer

ROOT = Path(__file__).resolve().parents[1]
REPORT_OUT = ROOT / "evidence" / "reports" / "pymatgen_fcc_argon.json"

SIGMA_A = 3.40
EPSILON_EV = 0.0103
R_EQ_A = (2.0 ** (1.0 / 6.0)) * SIGMA_A  # Exact LJ dimer equilibrium 3.81637096... A


def verify_fcc_argon() -> dict:
    """Verify FCC Argon crystal in pymatgen matches ASE LJ pair equilibrium and exact 12-fold symmetry."""
    warnings.filterwarnings("ignore", category=UserWarning, module="pymatgen")
    a_cubic = math.sqrt(2.0) * R_EQ_A
    lattice = Lattice.cubic(a_cubic)
    fcc = Structure.from_spacegroup("Fm-3m", lattice, ["Ar"], [[0.0, 0.0, 0.0]])
    sga = SpacegroupAnalyzer(fcc, symprec=1e-4)
    sg_symbol = sga.get_space_group_symbol()
    sg_number = int(sga.get_space_group_number())

    # Compute exact periodic first-shell coordination across {-1, 0, 1}^3 images using pymatgen get_distance
    nn_dists = []
    for j in range(len(fcc)):
        for ix in (-1, 0, 1):
            for iy in (-1, 0, 1):
                for iz in (-1, 0, 1):
                    if j == 0 and ix == 0 and iy == 0 and iz == 0:
                        continue
                    d = float(fcc.get_distance(0, j, jimage=(ix, iy, iz)))
                    if 0.1 < d <= 4.2:
                        nn_dists.append(d)
    nn_dists.sort()
    assert sg_symbol == "Fm-3m" and sg_number == 225, f"Unexpected spacegroup {sg_symbol} ({sg_number})"
    assert len(fcc) == 4, f"Expected 4 conventional FCC sites, got {len(fcc)}"
    assert len(nn_dists) == 12, f"Expected 12 first-shell neighbors, got {len(nn_dists)}"

    # Compare pymatgen crystal nearest-neighbor against ASE isolated dimer zero-force equilibrium
    dimer = Atoms("Ar2", positions=[[0.0, 0.0, 0.0], [nn_dists[0], 0.0, 0.0]], pbc=False)
    dimer.calc = LennardJones(sigma=SIGMA_A, epsilon=EPSILON_EV, rc=3.0 * SIGMA_A, smooth=False)
    force_at_nn = float(dimer.get_forces()[1, 0])
    nn_err = abs(nn_dists[0] - R_EQ_A)
    assert nn_err < 1e-6, f"NN mismatch vs ASE r_eq: {nn_err}"
    assert abs(force_at_nn) < 1e-12, f"Non-zero ASE dimer force at pymatgen NN distance: {force_at_nn}"

    # Verify exact FCC sphere packing fraction pi / (3 * sqrt(2)) ~ 0.74048
    r_sphere = nn_dists[0] / 2.0
    packing = (4.0 * (4.0 / 3.0) * math.pi * (r_sphere ** 3)) / float(fcc.volume)
    packing_theory = math.pi / (3.0 * math.sqrt(2.0))
    assert abs(packing - packing_theory) < 1e-6, f"FCC packing mismatch: {packing} vs {packing_theory}"

    report = {
        "schema": "pymatgen-crystal-parity/1",
        "pymatgen_version": importlib.metadata.version("pymatgen"),
        "formula": fcc.composition.reduced_formula,
        "conventional_sites": len(fcc),
        "spacegroup_symbol": sg_symbol,
        "spacegroup_number": sg_number,
        "cubic_a_angstrom": round(a_cubic, 6),
        "nn_distance_pymatgen_angstrom": round(nn_dists[0], 6),
        "ase_eq_distance_angstrom": round(R_EQ_A, 6),
        "nn_abs_err_angstrom": nn_err,
        "ase_dimer_force_at_nn_ev_per_ang": force_at_nn,
        "coordination_number": len(nn_dists),
        "fcc_packing_fraction": round(packing, 6),
        "verdict": "PASS",
    }
    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)
    REPORT_OUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    report = verify_fcc_argon()
    print(
        f"pymatgen {report['pymatgen_version']} FCC Ar Check PASSED | "
        f"{report['spacegroup_symbol']} (#{report['spacegroup_number']}, CN={report['coordination_number']}) | "
        f"NN={report['nn_distance_pymatgen_angstrom']} A vs ASE r_eq={report['ase_eq_distance_angstrom']} A "
        f"(err={report['nn_abs_err_angstrom']:.2e} A)"
    )


if __name__ == "__main__":
    main()
