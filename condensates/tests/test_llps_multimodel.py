"""Unit & Python<->JS parity tests for 6-model AA LLPS, core-shell layering & continuous theater state."""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from condensates import llps_multimodel as mm  # noqa: E402
from condensates import sequence_grammar as sg  # noqa: E402


class TestLlpsMultiModel(unittest.TestCase):
    def test_aa_extended_scales_and_cellgemma_couplings(self) -> None:
        self.assertEqual(set(mm.AA_EXTENDED_SCALES.keys()), set(sg.STANDARD_AA))
        for aa, sc in mm.AA_EXTENDED_SCALES.items():
            self.assertEqual(len(sc), 9, f"Expected 9 scales on {aa}")
            for k, v in sc.items():
                self.assertTrue(math.isfinite(v), f"Non-finite {k} on {aa}")
        self.assertGreaterEqual(len(mm.CELLGEMMA_LLPS_COUPLINGS), 20)
        for cid, meta in mm.CELLGEMMA_LLPS_COUPLINGS.items():
            self.assertIn("chaperone", meta)
            self.assertIn("gene_tokens", meta)

    def test_chain_separation_mechanics_and_edge_cases(self) -> None:
        tau = sg.CANONICAL_SEEDS["TAU_2N4R"] if hasattr(sg, "CANONICAL_SEEDS") else (
            "MAEPRQEFEVMEDHAGTYGLGDRKDQGGYTMHQDQEGDTDAGLKESPLQTPTEDGSEEPGSETSDAKSTPTAEDVTAPLVDEGAPGKQAAAQPHTEIPEGTTAEEAGIGDTPSLEDEAAGHVTQARMVSKSKDGTGSDDKKAKGADGKTKIATPRGAAPPGQKGQANATRIPAKTPPAPKTPPSSGEPPKSGDRSGYSSPGSPGTPGSRSRTPSLPTPPTREPKKVAVVRTPPKSPSSAKSRLQTAPVPMPDLKNVKSKIGSTENLKHQPGGGKVQIINKKLDLSNVQSKCGSKDNIKHVPGGGSVQIVYKPVDLSKVTSKCGSLGNIHHKPGGGQVEVKSEKLDFKDRVQSKIGSLDNITHVPGGGNKKIETHKLTFRENAKAKTDHGAEIVYKSPVVSGDTSPRHLSNVSSTGSIDMVDSPQLATLADEVSASLAKQGL"
        )
        fus = "MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDRG"
        npm1 = "MEDSMDMDMSPLRPQNYLFGCELKADKDYHFKVDNDENEHQLSLRTVSLGAGAKDELHIVEAEAMNYEGSPIKVTLATLKMSVQPTVSLGGFEITPPVVLRLKCGSGPVHISGQHLVAVEEDAESEDEEEEDVKLLSISGKRSAPGGGSKVPQKKVKLAADEDEDDDDEEDDDEDDDDDDFDDEEAEEKAPVKKSIRDTPAKNAQKSNQNGKDSKPSSTPRSKGQESFKKQEKTPKTPKGPSSVEDIKAKMQASIEKGGSLPKVEAKFINYVKNCFRMTDQEAIQDLWQWRKSL"

        mech = mm.compute_chain_separation_mechanics(fus, npm1)
        self.assertEqual(mech["length"], len(fus))
        self.assertTrue(mech["is_heterotypic"])
        self.assertGreaterEqual(len(mech["segments"]), 6)
        self.assertGreater(mech["summary"]["total_cage_waters"], 100.0)
        self.assertGreater(mech["summary"]["peak_larks"], 0.6)

        mech_tau = mm.compute_chain_separation_mechanics(tau)
        # Bipartite charge asymmetry & MTBR steric zippers should appear across segments
        charges = [s["meanCharge"] for s in mech_tau["segments"]]
        self.assertLess(min(charges), -0.10)
        self.assertGreater(max(charges), 0.10)

        mech_hom = mm.compute_chain_separation_mechanics("GGGGGGGGGGGG")
        self.assertEqual(mech_hom["length"], 12)
        self.assertGreater(mech_hom["summary"]["total_cage_waters"], 0.0)
        with self.assertRaises(ValueError):
            mm.compute_chain_separation_mechanics("")

    def test_contact_map_and_radial_shells(self) -> None:
        fus = "MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDRG"
        cmap = mm.compute_contact_energy_map(fus, grid_n=32)
        self.assertEqual(cmap["grid_n"], 32)
        self.assertEqual(len(cmap["matrix"]), 32)
        for i in range(32):
            for j in range(32):
                self.assertAlmostEqual(cmap["matrix"][i][j], cmap["matrix"][j][i], places=5)
        self.assertLess(cmap["min_energy_kBT"], -0.05)

        fib1 = "MKPGFSPRGGGFGGRGGFGDRGGRGGRGGFGGGRGRGGGFRGRGRGGGGGGGGGGGGGRGGGGFGGGRGRGGGRG"
        npm1 = "MEDSMDMDMSPLRPQNYLFGCELKADKDYHFKVDNDENEHQLSLRTVSLGAGAKDELHIVEAEAMNYEGSPIKVTLATLKMSVQPTVSLGGFEITPPVVLRLKCGSGPVHISGQHLVAVEEDAESEDEEEEDVKLLSISGKRSAPGGGSKVPQKKVKLAADEDEDDDDEEDDDEDDDDDDFDDEEAEEKAPVKKSIRDTPAKNAQKSNQNGKDSKPSSTPRSKGQESFKKQEKTPKTPKGPSSVEDIKAKMQASIEKGGSLPKVEAKFINYVKNCFRMTDQEAIQDLWQWRKSL"
        lay = sg.solve_phase_layering(fib1, npm1)
        rp = mm.compute_radial_shell_profiles(lay, n_pts=48)
        self.assertEqual(len(rp["r_norm"]), 48)
        # Interface N&B oligomer variance should exceed core center (r=0) and bulk exterior (r=1.48)
        nb_max = max(rp["nb_oligomer_variance"])
        self.assertGreater(nb_max, rp["nb_oligomer_variance"][-1] + 0.8)

    def test_six_model_ensemble_and_continuous_conservation(self) -> None:
        fus = "MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDRG"
        ens_base = mm.evaluate_six_model_ensemble(fus, atp_mM=4.0, mutation_tag="G156E", cellgemma_id="baseline_untreated")
        ens_ros = mm.evaluate_six_model_ensemble(fus, atp_mM=4.0, mutation_tag="G156E", cellgemma_id="hocl_oxidative_stress")
        ens_104 = mm.evaluate_six_model_ensemble(fus, atp_mM=4.0, mutation_tag="G156E", cellgemma_id="hsp104_a503v_disagg")

        self.assertLess(ens_ros["consensus"]["effective_atp_mM"], 2.5)
        self.assertGreater(ens_ros["consensus"]["effective_ros_load"], 0.5)
        self.assertEqual(ens_104["models"]["proteostasis_aging"]["force_pN"], 32.0)
        self.assertLess(ens_104["models"]["proteostasis_aging"]["F48"], ens_base["models"]["proteostasis_aging"]["F48"])

        radii = []
        for tau in (0.0, 0.25, 0.5, 0.75, 1.0):
            st = mm.simulate_continuous_llps_state(ens_base, tau=tau, field_n=28)
            radii.append(st["droplet_radius_um"])
            self.assertAlmostEqual(st["L_tau"] + st["G_tau"] + st["F_tau"], 1.0, places=3)
            self.assertEqual(len(st["phiA_2d"]), 28)
            for row in st["phiA_2d"]:
                for val in row:
                    self.assertTrue(0.0 <= val <= 1.0)
        self.assertTrue(all(radii[i] <= radii[i + 1] for i in range(len(radii) - 1)))

    def test_python_js_strict_parity(self) -> None:
        node = shutil.which("node")
        if not node:
            self.skipTest("node binary not installed")
        fus = "MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDRG"
        npm1 = "MEDSMDMDMSPLRPQNYLFGCELKADKDYHFKVDNDENEHQLSLRTVSLGAGAKDELHIVEAEAMNYEGSPIKVTLATLKMSVQPTVSLGGFEITPPVVLRLKCGSGPVHISGQHLVAVEEDAESEDEEEEDVKLLSISGKRSAPGGGSKVPQKKVKLAADEDEDDDDEEDDDEDDDDDDFDDEEAEEKAPVKKSIRDTPAKNAQKSNQNGKDSKPSSTPRSKGQESFKKQEKTPKTPKGPSSVEDIKAKMQASIEKGGSLPKVEAKFINYVKNCFRMTDQEAIQDLWQWRKSL"
        py_ens = mm.evaluate_six_model_ensemble(fus, npm1, ph=7.2, salt_mM=150.0, rna_ratio=0.25, atp_mM=2.0, temp_C=22.0, mutation_tag="G156E", cellgemma_id="hsp104_a503v_disagg")
        py_st = mm.simulate_continuous_llps_state(py_ens, tau=0.65, field_n=28)

        js_script = (
            "const mm = require('./studio/llps-multimodel-engine.js');"
            "const ens = mm.evaluateSixModelEnsemble(" + json.dumps(fus) + ", {"
            "rawSeqB: " + json.dumps(npm1) + ", ph: 7.2, saltMM: 150.0, rnaRatio: 0.25, atpMM: 2.0, tempC: 22.0, mutationTag: 'G156E', cellgemmaId: 'hsp104_a503v_disagg'"
            "});"
            "const st = mm.simulateContinuousLlpsState(ens, 0.65, 28);"
            "console.log(JSON.stringify({models: ens.models, consensus: ens.consensus, st}));"
        )
        proc = subprocess.run([node, "-e", js_script], cwd=str(ROOT), capture_output=True, text=True, check=True)
        js_out = json.loads(proc.stdout)

        for mk, mdict in py_ens["models"].items():
            for k, v in mdict.items():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    self.assertAlmostEqual(float(v), float(js_out["models"][mk][k]), places=4, msg=f"Parity mismatch at {mk}.{k}")
        for k in ("tau", "stage", "rg_nm", "p_bond_t", "droplet_radius_um", "L_tau", "G_tau", "F_tau"):
            self.assertAlmostEqual(float(py_st[k]), float(js_out["st"][k]), places=4, msg=f"State mismatch at {k}")


if __name__ == "__main__":
    unittest.main()
