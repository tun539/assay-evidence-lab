"""Unit tests verifying LLPS Flory-Huggins thermodynamics, maturation, and report exports."""
from __future__ import annotations

import json
import unittest

from evidence import check_llps as llps


class TestLlpsOracle(unittest.TestCase):
    def test_flory_huggins_binodal_equilibrium(self) -> None:
        report = llps.verify_all()
        self.assertEqual(report["verdict"], "PASS")
        self.assertLess(report["max_chemical_potential_residual_kBT"], 1e-10)
        self.assertGreaterEqual(report["construct_count"], 8)

    def test_kanaan_tau_controls_and_maturation(self) -> None:
        report = llps.verify_all()
        c1 = {r["id"]: r for r in report["constructs_1h"]}
        c4 = {r["id"]: r for r in report["constructs_4h"]}
        # Full-length Tau 2N4R & NTMT-like P301L/AT8 phase-separate while isolated MTBR does not
        self.assertIn("Binodal", c1["TAU_2N4R"]["phase_regime"])
        self.assertEqual(c1["TAU_MTBR"]["phase_regime"], "Sub-critical Homogeneous")
        # 1 h -> 4 h incubation increases FRAP immobile fraction substantially for WT Tau
        self.assertAlmostEqual(c1["TAU_2N4R"]["frap_immobile_frac"], 0.066, places=3)
        self.assertAlmostEqual(c4["TAU_2N4R"]["frap_immobile_frac"], 0.695, places=3)
        # Pathogenic mutants/phospho have lower CDC than WT Tau
        self.assertLess(c1["TAU_P301L"]["csat_uM"], c1["TAU_2N4R"]["csat_uM"])

    def test_strom_hp1a_coarsening_and_dissolution(self) -> None:
        hp1a = next(s for s in llps.SPECS if s["id"] == "HP1A_DROME")
        at_22c = llps.evaluate_construct(hp1a, temp_C=22.0, salt_mM=50.0)
        at_37c = llps.evaluate_construct(hp1a, temp_C=37.0, salt_mM=50.0)
        at_500mM = llps.evaluate_construct(hp1a, temp_C=22.0, salt_mM=500.0)
        self.assertGreater(at_22c["enrichment"], 100.0)
        self.assertEqual(at_37c["enrichment"], 1.0)
        self.assertEqual(at_500mM["enrichment"], 1.0)
        self.assertAlmostEqual(llps.STROM_COARSEN["expected_tau"], -1.51, places=2)

    def test_lakehouse_and_mlflow_reports_written(self) -> None:
        llps.verify_all()
        self.assertTrue(llps.JSON_OUT.is_file())
        self.assertTrue(llps.CSV_OUT.is_file())
        self.assertTrue(llps.MLFLOW_OUT.is_file())
        ml_doc = json.loads(llps.MLFLOW_OUT.read_text(encoding="utf-8"))
        self.assertEqual(ml_doc["schema"], "databricks-mlflow-llps/1")
        self.assertIn("tau_2n4r_csat_uM", ml_doc["mlflow_run"]["metrics"])

    def test_ribeiro_hydration_and_mogk_chaperone_rescue(self) -> None:
        ddx4 = next(s for s in llps.SPECS if s["id"] == "DDX4_NTERM")
        base_ddx4 = llps.evaluate_construct(ddx4, age_h=1.0)
        atp_ddx4 = llps.evaluate_construct(ddx4, age_h=1.0, atp_mM=10.0)
        self.assertEqual(base_ddx4["water_vol_pct"], 73.0)
        self.assertLess(base_ddx4["dG_demix_kJ"], 0.0)
        self.assertGreater(base_ddx4["enrichment"], 10.0)
        self.assertEqual(atp_ddx4["phase_regime"], "Sub-critical Homogeneous")

        tau = next(s for s in llps.SPECS if s["id"] == "TAU_2N4R")
        aged = llps.evaluate_construct(tau, age_h=4.0, chaperone="none")
        rescued = llps.evaluate_construct(tau, age_h=4.0, chaperone="hsp70_hsp110")
        aaa_rescued = llps.evaluate_construct(tau, age_h=4.0, chaperone="hsp70_hsp104")
        self.assertAlmostEqual(rescued["chaperone_force_pN"], 15.0)
        self.assertLess(rescued["frap_immobile_frac"], aged["frap_immobile_frac"] * 0.5)
        self.assertLess(aaa_rescued["frap_immobile_frac"], rescued["frap_immobile_frac"])


if __name__ == "__main__":
    unittest.main()
