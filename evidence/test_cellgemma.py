"""Unit tests for the CellGemma (Gemma 4 E4B) Two-Stage Residual Perturbation Pipeline."""
from __future__ import annotations

import json
import unittest

from evidence import check_cellgemma as cg


class TestCellGemmaOracle(unittest.TestCase):
    def test_cell_sentence_and_residual_sign(self) -> None:
        genes = ["HSPA8", "DNAJB1", "CDK2"]
        sent = cg.encode_cell_sentence([1.2, 5.4, 2.1], genes, top_k=3)
        self.assertEqual(sent, ["DNAJB1", "CDK2", "HSPA8"])
        tokens = cg.encode_residual_tokens([2.0, -2.5, 0.2], [0.1, 0.1, 0.1], genes, top_k=2)
        self.assertEqual(tokens[0], "-DNAJB1")
        self.assertEqual(tokens[1], "+HSPA8")

    def test_cellgemma_e4b_two_stage_and_assay_lock(self) -> None:
        rep = cg.verify_cellgemma_pipeline()
        self.assertEqual(rep["verdict"], "PASS")
        self.assertEqual(rep["architecture"]["gene_vocab_size"], 19881)
        self.assertEqual(len(rep["decoders"]), 10)
        bs = rep["benchmark_summary"]
        self.assertGreater(bs["local_repro_cellgemma_pearson_delta"], 0.85)
        self.assertGreater(bs["local_repro_cellgemma_pearson_delta"], bs["local_repro_meanshift_pearson_delta"] + 0.35)
        covered = {p["decoder"] for p in rep["perturbations"]}
        for d in rep["decoders"]:
            self.assertIn(d["id"], covered, f"Missing perturbation coverage for decoder {d['id']}")
        for p in rep["perturbations"]:
            self.assertGreater(p["rmse_cross_assay_locked"], p["rmse_matched_decoder"])
        self.assertTrue(cg.REPORT_PATH.is_file())
        parsed = json.loads(cg.REPORT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(parsed["schema"], "assay-cellgemma-benchmark/1")


if __name__ == "__main__":
    unittest.main()
