"""Unit tests for the full-corpus amino-acid LLPS mechanism and multiphase layering verifier."""
from __future__ import annotations

import json
import unittest

from evidence import verify_llps_mechanism_pipeline as vmp


class TestLlpsMechanismPipeline(unittest.TestCase):
    def test_full_corpus_mechanism_audit_and_conservation(self) -> None:
        rep = vmp.run_mechanism_audit()
        self.assertEqual(rep["verdict"], "PASS")
        self.assertEqual(rep["construct_count"], 360)
        self.assertGreaterEqual(rep["layer_systems_checked"], 360)
        self.assertTrue(rep["spreading_identity_exact"])
        mat = rep["fus_g156e_regime_matrix"]
        self.assertLess(mat["hsp70_dnaJB1_15pN"]["F48"], mat["normoxia_unsupervised"]["F48"])
        self.assertLess(mat["hsp104_aaa_32pN"]["F48"], mat["hsp70_dnaJB1_15pN"]["F48"])
        self.assertLess(mat["lipoamide_modulator"]["F48"], mat["normoxia_unsupervised"]["F48"])
        self.assertTrue(vmp.REPORT_PATH.is_file())
        parsed = json.loads(vmp.REPORT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(parsed["schema"], "llps-mechanism-audit/1")


if __name__ == "__main__":
    unittest.main()
