"""Automated verification suite for Biopython 1UBQ audit and ASE Argon Dimer force check."""
from __future__ import annotations

import json
import math
import unittest
from pathlib import Path

from check_ase_argon import ACCEPTANCE_TARGET, H_STEP, N_GRID, eval_pair, run_benchmark
from verify_1ubq_biopython import FIXTURE_META, FIXTURE_PDB, verify_fixture_hash


class BiopythonAndAseTests(unittest.TestCase):
    def test_1ubq_fixture_and_saved_audit_report(self) -> None:
        meta = verify_fixture_hash()
        self.assertEqual(meta["accession"], "1UBQ")
        self.assertEqual(meta["model_index"], 0)
        self.assertEqual(meta["chain"], "A")
        self.assertTrue(FIXTURE_PDB.is_file())

        report_path = Path(__file__).resolve().parent / "reports" / "1ubq_audit.json"
        self.assertTrue(report_path.is_file(), "Run python evidence/verify_1ubq_biopython.py first")
        rep = json.loads(report_path.read_text(encoding="utf-8"))
        self.assertEqual(len(rep["positive_pairs"]), 3)
        for pair in rep["positive_pairs"]:
            self.assertEqual(pair["verdict"], "PASS")
            self.assertLessEqual(pair["viewer_abs_err"], 0.005 + 1e-5)
            self.assertLessEqual(pair["csv_abs_err"], 0.0005 + 1e-5)
        neg = rep["negative_missing_ca_test"]
        self.assertEqual(neg["missing_reading_state"], "Unavailable")
        self.assertTrue(neg["export_blocked"])

    def test_ase_argon_dimer_grid_sign_and_step_refinement(self) -> None:
        summary = run_benchmark(write_artifacts=False)
        rows = summary["rows"]
        self.assertEqual(len(rows), N_GRID)
        self.assertTrue(all(math.isfinite(r["abs_err"]) for r in rows))
        self.assertLessEqual(summary["max_abs_error_ev_per_ang"], ACCEPTANCE_TARGET)
        self.assertLess(summary["max_abs_error_half_h_ev_per_ang"], summary["max_abs_error_ev_per_ang"])
        # Sign checks: repulsion for r < r_eq, equilibrium zero force, attraction for r > r_eq
        self.assertGreater(rows[0]["f_ase_x"], 0.0)
        self.assertLess(abs(summary["equilibrium_force_ase_ev_per_ang"]), 1e-12)
        self.assertLess(rows[-1]["f_ase_x"], 0.0)

    def test_ase_sign_flip_detector_catches_negated_derivative(self) -> None:
        repulsive_pt = eval_pair(3.23, H_STEP)
        flipped_err = abs(repulsive_pt["f_ase_x"] - (-repulsive_pt["f_fd_x"]))
        self.assertGreater(flipped_err, 0.05)


if __name__ == "__main__":
    unittest.main()
