"""Independent benchmark verifier for sequence-level LLPS grammar, phase layering & ODE."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from condensates import llps_multimodel as mm  # noqa: E402
from condensates import sequence_grammar as sg  # noqa: E402

DATASET_PATH = ROOT / "docs" / "research" / "llps_corpus" / "llps_grammar_dataset.json"
BENCHMARK_OUT = ROOT / "evidence" / "reports" / "llps_grammar_benchmark.json"

VALID_LLPS_IDS = frozenset({
    "TAU_2N4R", "TAU_P301L", "TAU_AT8", "TAU_NTMT", "TAU_MTBR",
    "HP1A_DROME", "CBX5_HUMAN", "FUS_G156E", "TDP43_LCD", "HNRNPA1_RAC",
    "SNCA_SYN", "MED1_BRD4_SE", "DDX4_NTERM", "SPARK_PKA", "FRQ_CRY1_CLOCK",
})

VALID_STRUCTURE_IDS = frozenset({
    "8AW3", "1UBQ", "1GFL", "1MBO", "1BNA", "1GCN", "1CRN", "2RBG",
    "P00846", "P0A7J3", "P00359", "Q31BY4", "O23290", "P04637",
    "P68871", "P01308", "P0A7G6", "P00441",
})


def run_benchmark() -> dict[str, Any]:
    ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    constructs = ds["constructs"]
    by_id = {c["id"]: c for c in constructs}

    assert len(constructs) == 360, f"Expected 360 constructs, got {len(constructs)}"
    std_set = set(sg.STANDARD_AA)
    for c in constructs:
        seq = c["sequence"]
        assert seq and set(seq) <= std_set, f"Invalid AA sequence on {c['id']}"
        assert c["linkedLlpsId"] in VALID_LLPS_IDS, f"Bad linkedLlpsId on {c['id']}"
        assert c["linkedStructureId"] in VALID_STRUCTURE_IDS, f"Bad linkedStructureId on {c['id']}"
        m = sg.compute_sequence_metrics(seq, ph=7.4)
        assert abs(m["kappa"] - c["metrics"]["kappa"]) < 1e-4
        assert abs(m["omega_arom"] - c["metrics"]["omega_arom"]) < 1e-4

    # 1. Das & Pappu sv1..sv30 kappa ordering & SCD
    sv_kappas = []
    for i in range(1, 31):
        c = by_id[f"DAS_SV{i}"]
        m = sg.compute_sequence_metrics(c["sequence"], ph=7.4)
        assert m["das_pappu_region"] == "R3"
        assert abs(m["fcr"] - 1.0) < 1e-12
        assert abs(m["ncpr_discrete"]) < 1e-12
        sv_kappas.append(m["kappa"])
    assert sv_kappas[0] < 0.002, f"sv1 kappa too high: {sv_kappas[0]}"
    assert abs(sv_kappas[-1] - 1.0) < 1e-12, f"sv30 kappa expected 1.0, got {sv_kappas[-1]}"
    assert all(sv_kappas[i] < sv_kappas[i + 1] for i in range(29)), "sv1..sv30 kappa not strictly monotonic"
    sv30_m = sg.compute_sequence_metrics(by_id["DAS_SV30"]["sequence"], ph=7.4)
    assert sv30_m["scd_ph"] < -20.0

    # 2. Wang 2018 & Martin 2020 sticker-spacer c_sat & Omega_arom shifts
    fus_wt = sg.evaluate_construct(by_id["FUS_LCD_WT"]["sequence"], temp_C=22.0, salt_mM=150.0)
    fus_y2s = sg.evaluate_construct(by_id["FUS_LCD_Y2S"]["sequence"], temp_C=22.0, salt_mM=150.0)
    fus_r2k = sg.evaluate_construct(by_id["FUS_FULL_R2K"]["sequence"], temp_C=22.0, salt_mM=150.0)
    fus_full = sg.evaluate_construct(by_id["FUS_FULL_WT"]["sequence"], temp_C=22.0, salt_mM=150.0)
    fus_patch = sg.evaluate_construct(by_id["FUS_LCD_ARO_PATCH"]["sequence"], temp_C=22.0, salt_mM=150.0)
    fus_perf = sg.evaluate_construct(by_id["FUS_LCD_ARO_PERFECT"]["sequence"], temp_C=22.0, salt_mM=150.0)
    ddx_wt = sg.evaluate_construct(by_id["DDX4_NTERM"]["sequence"], salt_mM=100.0)
    ddx_rk = sg.evaluate_construct(by_id["DDX4_N1_RK"]["sequence"], salt_mM=100.0)

    assert fus_wt["driving"]["phase_separated"]
    assert (not fus_y2s["driving"]["phase_separated"]) or fus_y2s["driving"]["csat_uM"] > fus_wt["driving"]["csat_uM"] * 3.0
    assert (not fus_r2k["driving"]["phase_separated"]) or fus_r2k["driving"]["csat_uM"] > fus_full["driving"]["csat_uM"]
    assert fus_patch["metrics"]["omega_arom"] > fus_perf["metrics"]["omega_arom"] + 0.25
    assert ddx_wt["driving"]["u_catpi"] > ddx_rk["driving"]["u_catpi"] * 2.0
    assert ddx_rk["driving"]["csat_uM"] > ddx_wt["driving"]["csat_uM"]

    # 3. Ribeiro 2019 hydration UCST vs LCST & reentrant RNA coacervation
    ddx_m = ddx_wt["metrics"]
    assert ddx_wt["driving"]["thermo_mode"] == "UCST"
    assert ddx_wt["driving"]["dG_demix_kJ"] < 0.0
    r_star = ddx_wt["driving"]["r_star_rna"]
    d_rna_peak = sg.compute_driving_forces(ddx_m, rna_ratio=r_star)
    d_rna_excess = sg.compute_driving_forces(ddx_m, rna_ratio=r_star * 5.0)
    assert d_rna_peak["dchi_rna"] > 0.0
    assert d_rna_excess["dchi_rna"] < d_rna_peak["dchi_rna"]
    assert d_rna_excess["rna_regime"] == "Charge-Inversion Dissolution (RNA Excess)"

    elastin = sg.evaluate_construct("VPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVG", temp_C=42.0)
    assert elastin["driving"]["thermo_mode"] == "LCST"
    assert elastin["driving"]["dH_demix_kJ"] > 0.0 and elastin["driving"]["minus_TdS_H2O_kJ"] < 0.0

    # 4. Feric 2016 core-shell layering
    lay_nuc = sg.solve_phase_layering(by_id["FIB1_WT"]["sequence"], by_id["NPM1_WT"]["sequence"], salt_mM=150.0, temp_C=22.0)
    assert lay_nuc["gamma_AC_uN_m"] > 0 and lay_nuc["gamma_BC_uN_m"] > 0 and lay_nuc["gamma_AB_uN_m"] > 0
    assert abs((lay_nuc["S_A"] + lay_nuc["S_B"] + lay_nuc["S_C"]) + (lay_nuc["gamma_AB_uN_m"] + lay_nuc["gamma_AC_uN_m"] + lay_nuc["gamma_BC_uN_m"])) < 1e-12
    assert len(ds["phaseLayeringSystems"]) >= 360

    # 5. Mogk / Kityk / Reichmann disaggregase & polyP 48h ODE
    fus_g156e_m = sg.compute_sequence_metrics(by_id["FUS_G156E"]["sequence"], ph=7.4)
    fus_g156e_d = sg.compute_driving_forces(fus_g156e_m, salt_mM=150.0)
    ode_none = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="none", mutation_tag="G156E")
    ode_110 = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="hsp70_hsp110", atp_mM=4.0, mutation_tag="G156E")
    ode_104 = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="hsp70_hsp104", atp_mM=4.0, mutation_tag="G156E")
    ode_kap = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="kapbeta2", mutation_tag="G156E")

    for pt in ode_none["trajectory"] + ode_104["trajectory"]:
        assert abs(pt["mass_sum"] - 1.0) < 1e-11
    assert ode_110["final_state"]["L"] > ode_none["final_state"]["L"] + 0.18
    assert ode_104["final_state"]["L"] > ode_110["final_state"]["L"]
    assert ode_104["final_state"]["L"] > ode_none["final_state"]["L"] + 0.35
    assert ode_104["final_state"]["F"] < ode_none["final_state"]["F"] * 0.4
    assert ode_kap["final_state"]["F"] < ode_none["final_state"]["F"] - 0.35

    ode_ros_none = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="none", atp_mM=0.2, ros_load=0.9)
    ode_ros_polyp = sg.simulate_aging_ode(fus_g156e_m, fus_g156e_d, chaperone="polyp", atp_mM=0.2, ros_load=0.9)
    assert ode_ros_polyp["final_state"]["F"] < ode_ros_none["final_state"]["F"]

    # 6. Multi-model ensemble & continuous spatial state trajectory
    ens_fus = mm.evaluate_six_model_ensemble(by_id["FUS_G156E"]["sequence"], raw_seq_b=by_id["NPM1_WT"]["sequence"], mutation_tag="G156E", cellgemma_id="hsp104_a503v_disagg")
    st_early = mm.simulate_continuous_llps_state(ens_fus, tau=0.10, field_n=28)
    st_mid = mm.simulate_continuous_llps_state(ens_fus, tau=0.50, field_n=28)
    st_late = mm.simulate_continuous_llps_state(ens_fus, tau=0.90, field_n=28)
    assert st_early["droplet_radius_um"] < st_mid["droplet_radius_um"] < st_late["droplet_radius_um"]
    assert st_early["p_bond_t"] < st_late["p_bond_t"]
    assert ens_fus["models"]["proteostasis_aging"]["force_pN"] == 32.0

    report = {
        "schema": "llps-grammar-benchmark/1",
        "verdict": "PASS",
        "construct_count": len(constructs),
        "das_pappu_sv1_kappa": round(sv_kappas[0], 6),
        "das_pappu_sv15_kappa": round(sv_kappas[14], 6),
        "das_pappu_sv30_kappa": round(sv_kappas[-1], 6),
        "wang_2018_benchmarks": {
            "fus_lcd_wt_csat_uM": round(fus_wt["driving"]["csat_uM"], 4),
            "fus_lcd_y2s_phase_separated": fus_y2s["driving"]["phase_separated"],
            "ddx4_wt_catpi": round(ddx_wt["driving"]["u_catpi"], 4),
            "ddx4_rk_catpi": round(ddx_rk["driving"]["u_catpi"], 4),
            "fus_patch_omega_arom": round(fus_patch["metrics"]["omega_arom"], 4),
            "fus_perfect_omega_arom": round(fus_perf["metrics"]["omega_arom"], 4),
        },
        "ribeiro_2019_hydration_and_rna": {
            "ddx4_thermo_mode": ddx_wt["driving"]["thermo_mode"],
            "ddx4_dG_demix_kJ": round(ddx_wt["driving"]["dG_demix_kJ"], 4),
            "elastin_thermo_mode": elastin["driving"]["thermo_mode"],
            "rna_peak_dchi": round(d_rna_peak["dchi_rna"], 5),
            "rna_excess_dchi": round(d_rna_excess["dchi_rna"], 5),
        },
        "feric_2016_nucleolus_layering": {
            "topology": lay_nuc["topology"],
            "gamma_AC_uN_m": round(lay_nuc["gamma_AC_uN_m"], 4),
            "gamma_BC_uN_m": round(lay_nuc["gamma_BC_uN_m"], 4),
            "gamma_AB_uN_m": round(lay_nuc["gamma_AB_uN_m"], 4),
            "S_B": round(lay_nuc["S_B"], 4),
        },
        "mogk_reichmann_48h_ode": {
            "fus_g156e_none_F48": round(ode_none["final_state"]["F"], 4),
            "fus_g156e_hsp70_110_F48": round(ode_110["final_state"]["F"], 4),
            "fus_g156e_hsp104_F48": round(ode_104["final_state"]["F"], 4),
            "fus_g156e_kapbeta2_F48": round(ode_kap["final_state"]["F"], 4),
            "ros_none_F48": round(ode_ros_none["final_state"]["F"], 4),
            "ros_polyp_F48": round(ode_ros_polyp["final_state"]["F"], 4),
        },
    }
    BENCHMARK_OUT.parent.mkdir(parents=True, exist_ok=True)
    BENCHMARK_OUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> int:
    rep = run_benchmark()
    print(json.dumps(rep, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
