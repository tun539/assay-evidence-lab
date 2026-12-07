"""Full-corpus verification pipeline for amino-acid LLPS mechanisms, residue profiles & core-shell wetting."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from condensates import sequence_grammar as sg
DATASET_PATH = ROOT / "docs" / "research" / "llps_corpus" / "llps_grammar_dataset.json"
REPORT_PATH = ROOT / "evidence" / "reports" / "llps_mechanism_audit.json"


def run_mechanism_audit() -> dict[str, Any]:
    ds = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
    constructs = ds["constructs"]
    layer_systems = ds["phaseLayeringSystems"]

    profile_summaries = []
    percolated_count = 0
    for c in constructs:
        seq = c["sequence"]
        prof = sg.compute_residue_llps_profile(seq, ph=7.4, salt_mM=150.0, window=5)
        mech = sg.simulate_llps_mechanism(seq, ph=7.4, salt_mM=150.0, temp_C=22.0, c0_uM=10.0, mutation_tag=c.get("mutationTag", ""))
        assert len(prof["local_sticker_density"]) == len(seq)
        assert len(mech["stages"]) == 5
        if mech["percolated"]:
            percolated_count += 1
        profile_summaries.append({
            "id": c["id"],
            "length": prof["length"],
            "sticker_valence": prof["sticker_valence"],
            "percolation_pc": prof["percolation_pc"],
            "mean_sticker_density": prof["mean_sticker_density"],
            "peak_lspt_risk": max(prof["lspt_nucleation_risk"]),
            "p_bond": round(mech["p_bond"], 5),
            "percolated": mech["percolated"],
            "demix_regime": mech["demix_regime"],
            "F48_unsupervised": mech["stages"][4]["metrics"]["F48"],
        })

    by_id = {c["id"]: c for c in constructs}
    spreading_invariants_ok = True
    topology_counts: dict[str, int] = {}
    for pair in layer_systems:
        sa_seq = by_id[pair["componentA"]]["sequence"]
        sb_seq = by_id[pair["componentB"]]["sequence"]
        lay = sg.solve_phase_layering(sa_seq, sb_seq, salt_mM=150.0, temp_C=22.0)
        lhs = lay["S_A"] + lay["S_B"] + lay["S_C"]
        rhs = -(lay["gamma_AB_uN_m"] + lay["gamma_AC_uN_m"] + lay["gamma_BC_uN_m"])
        if abs(lhs - rhs) > 1e-10:
            spreading_invariants_ok = False
        top = lay["topology"]
        topology_counts[top] = topology_counts.get(top, 0) + 1

    # Compare CellGemma-linked stress / rescue states on FUS G156E
    fus_g156e = by_id["FUS_G156E"]["sequence"]
    regime_comparison = {}
    for tag, kw in (
        ("normoxia_unsupervised", {"chaperone": "none", "atp_mM": 2.0, "ros_load": 0.0}),
        ("hsp70_dnaJB1_15pN", {"chaperone": "hsp70_hsp110", "atp_mM": 4.0, "ros_load": 0.0}),
        ("hsp104_aaa_32pN", {"chaperone": "hsp70_hsp104", "atp_mM": 4.0, "ros_load": 0.0}),
        ("kapbeta2_pynls_12pN", {"chaperone": "kapbeta2", "atp_mM": 0.0, "ros_load": 0.0}),
        ("hocl_ros_polyp_rescue", {"chaperone": "polyp", "atp_mM": 0.5, "ros_load": 0.85}),
        ("lipoamide_modulator", {"modulator": "lipoamide", "atp_mM": 2.0, "ros_load": 0.0}),
    ):
        res = sg.simulate_llps_mechanism(fus_g156e, by_id["NPM1_WT"]["sequence"], mutation_tag="G156E", **kw)
        st5 = res["stages"][4]["metrics"]
        regime_comparison[tag] = {
            "L48": st5["L48"],
            "G48": st5["G48"],
            "F48": st5["F48"],
            "force_pN": st5["force_pN"],
            "topology": res["layering"]["topology"],
        }

    assert spreading_invariants_ok
    assert regime_comparison["hsp104_aaa_32pN"]["F48"] < regime_comparison["normoxia_unsupervised"]["F48"]
    assert regime_comparison["lipoamide_modulator"]["F48"] < regime_comparison["normoxia_unsupervised"]["F48"]

    report = {
        "schema": "llps-mechanism-audit/1",
        "verdict": "PASS",
        "construct_count": len(constructs),
        "percolated_constructs_10uM": percolated_count,
        "layer_systems_checked": len(layer_systems),
        "spreading_identity_exact": spreading_invariants_ok,
        "topology_distribution": topology_counts,
        "fus_g156e_regime_matrix": regime_comparison,
        "sample_profiles": profile_summaries[:12],
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with REPORT_PATH.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(report, indent=2) + "\n")
    return report


if __name__ == "__main__":
    print(json.dumps(run_mechanism_audit(), indent=2))
