"""Unit tests for the Cellular Switches, ER UPRosome, Clock IDR, and Ht-REC scientific oracle."""
from __future__ import annotations

import json
import unittest

from evidence import check_cellular_switches as sw


class TestCellularSwitchesOracle(unittest.TestCase):
    def test_schwarz_2018_bistable_cdk_thresholds(self) -> None:
        res = sw.solve_schwarz_cdk_switch(kpfb=4.0)
        self.assertAlmostEqual(res["serum_withdrawal_threshold"], 0.778, delta=0.08)
        self.assertAlmostEqual(res["mek_inhibition_threshold"], 0.674, delta=0.05)
        self.assertLess(res["mek_inhibition_threshold"], res["serum_withdrawal_threshold"])
        self.assertLess(res["no_feedback_ce_35h"], 0.01)

    def test_sepulveda_2018_hsp47_bip_ire1_competition(self) -> None:
        res = sw.solve_upr_competitive_occupancy()
        self.assertAlmostEqual(res["hsp47_kinetic_kd_nM"], 72.3, delta=1.0)
        self.assertGreater(res["bip_displacement_fold_mst"], 3.0)
        self.assertGreater(res["ire1_oligomer_stabilization_fold"], 2.0)
        t0, t_hi = res["titration"][0], res["titration"][-1]
        self.assertGreater(t0["bip_bound_pct"], t_hi["bip_bound_pct"])
        self.assertGreater(t_hi["active_ire1_signaling_pct"], t0["active_ire1_signaling_pct"])

    def test_leon_ortiz_htrec_epistasis_and_report(self) -> None:
        doc = sw.evaluate_all_switches()
        self.assertEqual(doc["verdict"], "PASS")
        ht = doc["leon_ortiz_2018_htrec"]
        self.assertAlmostEqual(ht["rtel1_fold_vs_wt"], 27.3, places=1)
        self.assertAlmostEqual(ht["him6_fold_vs_wt"], 110.7, places=1)
        self.assertGreater(ht["msh2_rtel1_suppression_fold"], 5.0)
        self.assertLess(ht["fisher_p_msh2_rescue"], 1e-4)
        self.assertTrue(sw.REPORT_PATH.is_file())
        parsed = json.loads(sw.REPORT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(parsed["schema"], "assay-cellular-switches/1")


if __name__ == "__main__":
    unittest.main()
