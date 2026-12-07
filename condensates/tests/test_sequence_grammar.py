"""Unit tests for condensates.sequence_grammar (stdlib + numpy/scipy only)."""
from __future__ import annotations

import json
import math
import unittest
from pathlib import Path

from condensates import sequence_grammar as sg

ROOT = Path(__file__).resolve().parents[2]
DATASET_PATH = ROOT / "docs" / "research" / "llps_corpus" / "llps_grammar_dataset.json"


class SequenceGrammarTests(unittest.TestCase):
    def test_normalization_and_classification(self) -> None:
        norm = sg.normalize_sequence(">header\n  masnd ytq 123\n", strict=False)
        self.assertEqual(norm["sequence"], "MASNDYTQ")
        self.assertEqual(norm["length"], 8)
        self.assertFalse(norm["valid"])
        self.assertEqual(norm["invalid_chars"], ["1", "2", "3"])
        with self.assertRaises(ValueError):
            sg.normalize_sequence("MASND123", strict=True)

        self.assertEqual(sg.classify_residue("Y"), "aromatic_sticker")
        self.assertEqual(sg.classify_residue("R"), "cationic_sticker")
        self.assertEqual(sg.classify_residue("H"), "cationic_sticker")
        self.assertEqual(sg.classify_residue("D"), "anionic_residue")
        self.assertEqual(sg.classify_residue("Q"), "polar_sticker")
        self.assertEqual(sg.classify_residue("G"), "flexible_spacer")
        self.assertEqual(sg.classify_residue("V"), "hydrophobic_spacer")

    def test_discrete_vs_continuous_ph_charges(self) -> None:
        m_low = sg.compute_sequence_metrics("HHHHGGGG", ph=5.0)
        m_phys = sg.compute_sequence_metrics("HHHHGGGG", ph=7.4)
        self.assertGreater(m_low["f_plus"], 0.49)
        self.assertEqual(m_phys["f_plus"], 0.0)
        self.assertGreater(m_low["ncpr_ph"], 0.45)
        self.assertLess(m_phys["ncpr_ph"], 0.03)

    def test_das_pappu_sv1_sv30_kappa_and_scd(self) -> None:
        sv1 = "EKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEK"
        sv15 = "EKEKEKEEKKKKEEEKKKEEEKKKEEEKKKEEEKKKEEEKKKEKEKEKEK"
        sv30 = "EEEEEEEEEEEEEEEEEEEEEEEEEKKKKKKKKKKKKKKKKKKKKKKKKK"
        m1 = sg.compute_sequence_metrics(sv1, ph=7.4)
        m15 = sg.compute_sequence_metrics(sv15, ph=7.4)
        m30 = sg.compute_sequence_metrics(sv30, ph=7.4)

        self.assertLess(m1["kappa"], 0.002)
        self.assertAlmostEqual(m30["kappa"], 1.0, places=12)
        self.assertGreater(m15["kappa"], m1["kappa"])
        self.assertLess(m15["kappa"], m30["kappa"])
        self.assertEqual(m1["das_pappu_region"], "R3")
        self.assertEqual(m30["das_pappu_region"], "R3")
        self.assertLess(m30["scd_ph"], -20.0)
        self.assertLess(abs(m1["scd_ph"]), 1.0)

    def test_flory_huggins_binodal_exactness(self) -> None:
        res = sg.solve_binodal(60.0, 0.72)
        self.assertIsNotNone(res)
        assert res is not None
        self.assertLess(res["mu_residual"], 1e-10)
        self.assertLess(res["phi_dil"], res["phi_s1"])
        self.assertGreater(res["phi_dense"], res["phi_s2"])

    def test_binodal_near_critical_and_deep_quench_regression(self) -> None:
        for n_eff in (60.0, 140.0):
            _, chi_c = sg.fh_critical(n_eff)
            for dchi in (1e-7, 1e-6, 1e-5, 0.4, 0.5, 1.5):
                res = sg.solve_binodal(n_eff, chi_c + dchi)
                if res is not None:
                    self.assertLess(res["mu_residual"], 1e-10, f"n_eff={n_eff}, dchi={dchi}")
                    self.assertLess(res["phi_dil"], res["phi_s1"])
                    self.assertGreater(res["phi_dense"], res["phi_s2"])

        ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        by_id = {c["id"]: c for c in ds["constructs"]}
        fus_crit = sg.evaluate_construct(by_id["FUS_LCD_WT"]["sequence"], temp_C=45.50776389683919)
        ddx_crit = sg.evaluate_construct(by_id["DDX4_NTERM"]["sequence"], temp_C=45.62239599700719)
        self.assertLess(fus_crit["driving"]["mu_residual"], 1e-10)
        self.assertLess(ddx_crit["driving"]["mu_residual"], 1e-10)

    def test_cyclic_omega_arom_calibration_regression(self) -> None:
        ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        by_id = {c["id"]: c for c in ds["constructs"]}
        om_zero = sg.compute_omega_arom(by_id["TDP43_6FW_A"]["sequence"])
        om_tau = sg.compute_omega_arom(by_id["TAU_2N4R"]["sequence"])
        om_fus = sg.compute_omega_arom(by_id["FUS_LCD_WT"]["sequence"])
        om_a1_perf = sg.compute_omega_arom(by_id["A1LCD_ARO_PERFECT"]["sequence"])
        om_a1_wt = sg.compute_omega_arom(by_id["HNRNPA1_A1LCD_WT"]["sequence"])
        om_a1_patch = sg.compute_omega_arom(by_id["A1LCD_ARO_PATCH"]["sequence"])
        om_fus_patch = sg.compute_omega_arom(by_id["FUS_LCD_ARO_PATCH"]["sequence"])

        self.assertEqual(om_zero, 0.0)
        self.assertLess(om_tau, 0.35)
        self.assertLess(om_fus, 0.25)
        self.assertLess(om_a1_perf, om_a1_wt)
        self.assertLess(om_a1_wt, 0.25)
        self.assertGreater(om_a1_patch, 0.80)
        self.assertGreater(om_fus_patch, 0.85)

    def test_wang_ribeiro_feric_and_ode_on_corpus(self) -> None:
        ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        by_id = {c["id"]: c for c in ds["constructs"]}

        fus = sg.evaluate_construct(by_id["FUS_LCD_WT"]["sequence"], temp_C=22.0, salt_mM=150.0)
        fus_y2s = sg.evaluate_construct(by_id["FUS_LCD_Y2S"]["sequence"], temp_C=22.0, salt_mM=150.0)
        self.assertTrue(fus["driving"]["phase_separated"])
        self.assertTrue((not fus_y2s["driving"]["phase_separated"]) or fus_y2s["driving"]["csat_uM"] > fus["driving"]["csat_uM"] * 3.0)

        ddx_m = sg.compute_sequence_metrics(by_id["DDX4_NTERM"]["sequence"], ph=7.4)
        d_base = sg.compute_driving_forces(ddx_m)
        d_peak = sg.compute_driving_forces(ddx_m, rna_ratio=d_base["r_star_rna"])
        d_exc = sg.compute_driving_forces(ddx_m, rna_ratio=d_base["r_star_rna"] * 5.0)
        self.assertGreater(d_peak["dchi_rna"], 0.0)
        self.assertLess(d_exc["dchi_rna"], d_peak["dchi_rna"])

        lay = sg.solve_phase_layering(by_id["FIB1_WT"]["sequence"], by_id["NPM1_WT"]["sequence"])
        self.assertAlmostEqual(lay["S_A"] + lay["S_B"] + lay["S_C"], -(lay["gamma_AB_uN_m"] + lay["gamma_AC_uN_m"] + lay["gamma_BC_uN_m"]), places=12)

        ode_none = sg.simulate_aging_ode(fus["metrics"], fus["driving"], chaperone="none", mutation_tag="G156E")
        ode_104 = sg.simulate_aging_ode(fus["metrics"], fus["driving"], chaperone="hsp70_hsp104", atp_mM=4.0, mutation_tag="G156E")
        for pt in ode_none["trajectory"] + ode_104["trajectory"]:
            self.assertAlmostEqual(pt["mass_sum"], 1.0, places=10)
        self.assertGreater(ode_104["final_state"]["L"], ode_none["final_state"]["L"] + 0.3)
        self.assertLess(ode_104["final_state"]["F"], ode_none["final_state"]["F"] * 0.4)

    def test_edge_cases_modulator_and_zero_sign_determinism(self) -> None:
        # Homopolymers
        for homo in ("GGGGGGGGGG", "YYYYYYYYYY", "RRRRRRRRRR"):
            res = sg.evaluate_construct(homo)
            m = res["metrics"]
            d = res["driving"]
            self.assertEqual(m["length"], 10)
            self.assertEqual(m["kappa"], 0.0)
            self.assertEqual(m["omega_arom"], 0.0)
            self.assertTrue(math.isfinite(d["chi_eff"]))
            self.assertTrue(math.isfinite(d["dG_demix_kJ"]))
            for key in ("ncpr_discrete", "ncpr_ph", "kappa", "scd_ph", "omega_arom"):
                if m[key] == 0.0:
                    self.assertEqual(math.copysign(1.0, m[key]), 1.0, f"-0.0 detected on {homo}.{key}")

        # Short peptides (< 6 aa)
        for short_seq in ("Y", "YR", "EKEK"):
            res = sg.evaluate_construct(short_seq)
            self.assertEqual(res["metrics"]["kappa"], 0.0)
            self.assertEqual(res["metrics"]["omega_arom"], 0.0)
            self.assertTrue(math.isfinite(res["driving"]["chi_eff"]))

        # Extreme pH (2.0, 11.5) and extreme salt (0, 1000 mM)
        fus_seq = "MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDR"
        m_acid = sg.compute_sequence_metrics(fus_seq, ph=2.0)
        m_base = sg.compute_sequence_metrics(fus_seq, ph=11.5)
        self.assertGreater(m_acid["ncpr_ph"], m_base["ncpr_ph"])
        d_low_salt = sg.compute_driving_forces(m_acid, salt_mM=0.0)
        d_hi_salt = sg.compute_driving_forces(m_acid, salt_mM=1000.0)
        self.assertAlmostEqual(d_low_salt["f_scr"], 1.0, places=12)
        self.assertLess(d_hi_salt["f_scr"], 0.02)

        # Self-vs-self phase layering should yield gamma_AB == 0 and Homogeneous topology
        lay_self = sg.solve_phase_layering(fus_seq, fus_seq)
        self.assertAlmostEqual(lay_self["gamma_AB_uN_m"], 0.0, places=12)
        self.assertEqual(lay_self["topology"], "Homogeneous Co-Mixed Condensate")

        # Modulator chi_shift wiring (lipoamide shifts chi_eff by -0.008)
        ev_none = sg.evaluate_construct(fus_seq, modulator="none")
        ev_lipo = sg.evaluate_construct(fus_seq, modulator="lipoamide")
        self.assertAlmostEqual(
            ev_lipo["driving"]["chi_eff"] - ev_none["driving"]["chi_eff"],
            sg.MODULATOR_SPECS["lipoamide"]["chi_shift"],
            places=12,
        )
        self.assertLess(ev_lipo["aging"]["final_state"]["F"], ev_none["aging"]["final_state"]["F"])

    def test_residue_llps_profile_and_5stage_mechanism(self) -> None:
        ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
        by_id = {c["id"]: c for c in ds["constructs"]}

        fus_seq = by_id["FUS_LCD_WT"]["sequence"]
        tau_seq = by_id["TAU_2N4R"]["sequence"]
        sv30_seq = by_id["DAS_SV30"]["sequence"]
        gly_seq = "GGGGGGGGGGGGGGGG"

        prof_fus = sg.compute_residue_llps_profile(fus_seq, ph=7.4, salt_mM=150.0, window=5)
        prof_gly = sg.compute_residue_llps_profile(gly_seq, ph=7.4, salt_mM=150.0, window=5)
        prof_tau = sg.compute_residue_llps_profile(tau_seq, ph=7.4, salt_mM=150.0, window=5)
        prof_sv30 = sg.compute_residue_llps_profile(sv30_seq, ph=7.4, salt_mM=150.0, window=5)

        self.assertEqual(len(prof_fus["local_sticker_density"]), len(fus_seq))
        self.assertEqual(len(prof_fus["residues"]), len(fus_seq))
        self.assertGreater(prof_fus["mean_sticker_density"], prof_gly["mean_sticker_density"] + 0.25)
        self.assertGreater(len(prof_fus["sticker_patches"]), 0)

        # Tau PHF6 steric zipper spans 306..311 -> lspt_nucleation_risk must spike inside 306..311
        self.assertGreater(max(prof_tau["lspt_nucleation_risk"][305:311]), 0.70)
        # SV30 is E25K25 -> anionic N-half (< 0), cationic C-half (> 0)
        self.assertLess(prof_sv30["local_charge"][2], -0.8)
        self.assertGreater(prof_sv30["local_charge"][-3], 0.8)

        mech_fus = sg.simulate_llps_mechanism(fus_seq, by_id["NPM1_WT"]["sequence"], temp_C=22.0, salt_mM=150.0, c0_uM=10.0)
        mech_res = sg.simulate_llps_mechanism(fus_seq, by_id["NPM1_WT"]["sequence"], chaperone="hsp70_hsp104", atp_mM=4.0, mutation_tag="G156E")
        self.assertEqual(len(mech_fus["stages"]), 5)
        self.assertTrue(all(st["stage"] == idx + 1 for idx, st in enumerate(mech_fus["stages"])))
        self.assertTrue(mech_fus["percolated"])
        self.assertGreater(mech_fus["water_shell_pct"], 40.0)
        self.assertLess(mech_res["stages"][4]["metrics"]["F48"], 0.45)


if __name__ == "__main__":
    unittest.main()
