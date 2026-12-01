"""Automated verification tests for pymatgen crystallography parity & PyBaMM electrochemistry."""
from __future__ import annotations

import json
import os
import unittest
from pathlib import Path

os.environ.setdefault("PYBAMM_DISABLE_TELEMETRY", "true")

from check_pybamm_battery import verify_electrochemistry
from check_pymatgen_crystal import R_EQ_A, verify_fcc_argon


class MultiStackTests(unittest.TestCase):
    def test_pymatgen_fcc_argon_matches_ase_equilibrium(self) -> None:
        rep = verify_fcc_argon()
        self.assertEqual(rep["spacegroup_symbol"], "Fm-3m")
        self.assertEqual(rep["spacegroup_number"], 225)
        self.assertEqual(rep["coordination_number"], 12)
        self.assertLess(rep["nn_abs_err_angstrom"], 1e-6)
        self.assertAlmostEqual(rep["ase_eq_distance_angstrom"], round(R_EQ_A, 6), places=6)
        self.assertEqual(rep["verdict"], "PASS")

        saved = Path(__file__).resolve().parent / "reports" / "pymatgen_fcc_argon.json"
        self.assertTrue(saved.is_file())
        loaded = json.loads(saved.read_text(encoding="utf-8"))
        self.assertEqual(loaded["schema"], "pymatgen-crystal-parity/1")

    def test_pybamm_spm_diverges_from_dfn_at_high_c_rate(self) -> None:
        rep = verify_electrochemistry()
        self.assertEqual(rep["parameter_set"], "Chen2020")
        self.assertGreater(rep["high_rate"]["rmse_mv"], rep["low_rate"]["rmse_mv"])
        self.assertGreater(rep["polarization_rmse_ratio"], 2.5)
        self.assertEqual(rep["verdict"], "PASS")

        saved = Path(__file__).resolve().parent / "reports" / "pybamm_discharge_audit.json"
        self.assertTrue(saved.is_file())
        loaded = json.loads(saved.read_text(encoding="utf-8"))
        self.assertEqual(loaded["schema"], "pybamm-spm-vs-dfn/1")


if __name__ == "__main__":
    unittest.main()
