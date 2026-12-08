"""Evidence unit tests for 10x+ LLPS corpus audit and biophysical benchmark."""
from __future__ import annotations

import json
import unittest

from evidence import audit_llps_corpus_10x as corpus_audit
from evidence import check_llps_grammar as grammar_bench


class LlpsGrammarEvidenceTests(unittest.TestCase):
    def test_corpus_10x_audit_passes(self) -> None:
        rep = corpus_audit.run_audit()
        self.assertEqual(rep["verdict"], "PASS")
        self.assertEqual(rep["counts"]["corpusDocuments"], 18)
        self.assertEqual(rep["counts"]["corpusFigures"], 23)
        self.assertEqual(rep["counts"]["aminoAcidGrammar"], 20)
        self.assertEqual(rep["counts"]["aminoAcidParameters"], 320)
        self.assertEqual(rep["counts"]["pairInteractionMatrix"], 441)
        self.assertGreaterEqual(rep["counts"]["constructs"], 360)
        self.assertGreaterEqual(rep["counts"]["structuralMotifs"], 600)
        self.assertGreaterEqual(rep["counts"]["phaseLayeringSystems"], 360)
        self.assertGreaterEqual(rep["counts"]["experimentalMeasurements"], 25000)
        self.assertGreaterEqual(rep["counts"]["proteostasisAndModulators"], 700)
        self.assertGreaterEqual(rep["counts"]["totalCuratedRecords"], 18480)
        self.assertGreaterEqual(rep["counts"]["totalParameterizedEntries"], 43980)
        self.assertGreaterEqual(rep["expansion_factors"]["constructs_vs_15"], 20.0)
        self.assertGreaterEqual(rep["expansion_factors"]["parameterized_entries_vs_312_broadest"], 100.0)
        self.assertGreaterEqual(rep["expansion_factors"]["curated_records_vs_1848_f05036d"], 10.0)
        self.assertGreaterEqual(rep["expansion_factors"]["parameterized_entries_vs_4398_f05036d"], 10.0)

    def test_grammar_benchmark_passes(self) -> None:
        rep = grammar_bench.run_benchmark()
        self.assertEqual(rep["verdict"], "PASS")
        self.assertEqual(rep["construct_count"], 360)
        self.assertLess(rep["das_pappu_sv1_kappa"], 0.002)
        self.assertAlmostEqual(rep["das_pappu_sv30_kappa"], 1.0, places=9)
        self.assertLess(rep["mogk_reichmann_48h_ode"]["fus_g156e_hsp104_F48"], rep["mogk_reichmann_48h_ode"]["fus_g156e_none_F48"] * 0.4)
        doc = json.loads(grammar_bench.BENCHMARK_OUT.read_text(encoding="utf-8"))
        self.assertEqual(doc["schema"], "llps-grammar-benchmark/1")


if __name__ == "__main__":
    unittest.main()
