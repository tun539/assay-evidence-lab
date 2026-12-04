#!/usr/bin/env python3
"""Generate and execute all 10 new Test, Classical ML, Equivariant/PINN DL & Active-Control RL Jupyter notebooks
without altering any of the 6 existing notebooks in ml/.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.nb_builders import execute_notebook_spec
from scripts.nb_builders.test_notebooks import (
    build_testsuite_kanaan_155,
    build_testsuite_pde_condensates,
    build_testsuite_cryoem_pyscf_atomistic,
)
from scripts.nb_builders.ml_notebooks import (
    build_ml_llps_sequence_and_frap,
    build_ml_kernel_gap_delta,
    build_ml_microscopy_phasor_imaging,
)
from scripts.nb_builders.dl_rl_notebooks import (
    build_dl_equivariant_schnet_painn_mace,
    build_dl_pinn_cahn_hilliard_deepdft,
    build_rl_active_frap_and_tweezers,
    build_rl_enhanced_sampling_ves_optodroplet,
)

SPECS = [
    ("ml/TestSuite_Kanaan2020_LLPS155_PrimaryEvidence_Audit.ipynb", build_testsuite_kanaan_155),
    ("ml/TestSuite_PDE_Brownian_CahnHilliard_Biogenesis_Convergence.ipynb", build_testsuite_pde_condensates),
    ("ml/TestSuite_CryoEM_8AWT_PySCF_DFT_AtomisticForce_Parity.ipynb", build_testsuite_cryoem_pyscf_atomistic),
    ("ml/ML_LLPS_SequenceGrammar_PhaseDiagram_CalibratedGBDT.ipynb", build_ml_llps_sequence_and_frap),
    ("ml/ML_Kernel_GAP_SOAP_Wigner_DeltaLearning_Suite.ipynb", build_ml_kernel_gap_delta),
    ("ml/ML_Microscopy_Phasor_Deconvolution_Unmixing_Suite.ipynb", build_ml_microscopy_phasor_imaging),
    ("ml/DL_Equivariant_SchNet_PaiNN_MACE_ForceField_Suite.ipynb", build_dl_equivariant_schnet_painn_mace),
    ("ml/DL_PINN_CahnHilliard_FokkerPlanck_DeepDFT_Suite.ipynb", build_dl_pinn_cahn_hilliard_deepdft),
    ("ml/RL_ActiveFRAP_LaserBleach_OpticalTrap_Control_Suite.ipynb", build_rl_active_frap_and_tweezers),
    ("ml/RL_EnhancedSampling_VES_AutoencoderCV_CoarseGrained_Suite.ipynb", build_rl_enhanced_sampling_ves_optodroplet),
]


def main() -> int:
    t0 = time.perf_counter()
    results = []
    merged_metrics = {}
    for rel_path, builder in SPECS:
        title, cells = builder()
        nb_t0 = time.perf_counter()
        res = execute_notebook_spec(title, cells, ROOT / rel_path)
        res["elapsed_s"] = round(time.perf_counter() - nb_t0, 2)
        results.append(res)
        if res["exported_metrics"]:
            merged_metrics.update(res["exported_metrics"])
        print(f"EXECUTED {rel_path} ({res['code_cells']} cells, {res['figures']} figs, {res['bytes']//1024} KB, {res['elapsed_s']}s)")

    out_summary = ROOT / "evidence" / "reports" / "notebook_ml_dl_rl_metrics.json"
    out_summary.parent.mkdir(parents=True, exist_ok=True)
    out_summary.write_text(
        json.dumps(
            {
                "schema": "executed-notebooks-metrics/1",
                "total_elapsed_s": round(time.perf_counter() - t0, 2),
                "notebooks": results,
                "metrics": merged_metrics,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"All {len(results)} new notebooks executed cleanly in {round(time.perf_counter() - t0, 2)}s!")
    print("Exported Foundry metrics:", json.dumps(merged_metrics, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
