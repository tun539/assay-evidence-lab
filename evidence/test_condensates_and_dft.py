"""Automated unit tests for Kanaan 2020 FRAP, PDB 8AWT mmCIF cryo-EM, and PySCF water DFT reports."""
from __future__ import annotations

import json
import unittest
from pathlib import Path

from verify_kanaan_frap import EXPECTED_XLSX_SHA256, verify_kanaan
from verify_8awt_mmcif import verify_8awt

ROOT = Path(__file__).resolve().parents[1]


class CondensatesAndDftTests(unittest.TestCase):
    def test_kanaan_2020_fig2b_and_fig2c_recalculation(self) -> None:
        rep = verify_kanaan()
        self.assertEqual(rep["primary_paper"]["workbook_sha256"], EXPECTED_XLSX_SHA256)
        self.assertAlmostEqual(rep["cell_traceability"]["row_10_t_s"], 93.367, places=6)
        self.assertAlmostEqual(rep["cell_traceability"]["row_10_frap_norm"], 0.640708205, places=9)
        self.assertEqual(rep["cell_traceability"]["csv_roundtrip_max_diff"], 0.0)
        self.assertTrue(rep["analytical_identity_check"]["passed"])
        self.assertEqual(len(rep["frap_fits"]["models"]), 5)
        self.assertEqual(rep["droplet_concentration_fig2c"]["n_droplets"], 50)
        self.assertAlmostEqual(rep["droplet_concentration_fig2c"]["mean_conc_uM"], 210.7322, places=3)
        self.assertAlmostEqual(rep["droplet_concentration_fig2c"]["true_max_conc_uM"], 343.8667, places=3)

    def test_pdb_8awt_mmcif_independent_check(self) -> None:
        rep = verify_8awt()
        self.assertEqual(rep["pdb_id"], "8AWT")
        self.assertEqual(rep["emdb_id"], "EMD-15696")
        self.assertAlmostEqual(rep["resolution_angstrom"], 3.0, places=3)
        self.assertEqual(rep["n_chains"], 10)
        self.assertEqual(rep["total_ca_atoms"], 260)
        self.assertLess(rep["parser_cross_check_max_diff_A"], 1e-8)
        self.assertTrue(4.6 <= rep["mean_cross_beta_rise_A"] <= 5.2)

    def test_pyscf_water_dft_audit_present_and_physical(self) -> None:
        dft_json = ROOT / "evidence" / "reports" / "pyscf_water_dft_audit.json"
        self.assertTrue(dft_json.is_file())
        rep = json.loads(dft_json.read_text(encoding="utf-8"))
        self.assertEqual(rep["schema"], "pyscf-water-dft-audit/1")
        g4 = rep["monomer_h2o"]["grid_level_4"]
        self.assertTrue(g4["scf_converged"])
        self.assertLess(g4["abs_err_vs_10"], 1e-4)
        self.assertLess(rep["monomer_h2o"]["grid_sensitivity_ha"], 1e-3)
        self.assertLess(rep["dimer_h2o_2"]["delta_e_cp_bsse_corrected_kcal_mol"], -2.0)
        self.assertGreater(rep["dimer_h2o_2"]["bsse_kcal_mol"], 0.5)


if __name__ == "__main__":
    unittest.main()
