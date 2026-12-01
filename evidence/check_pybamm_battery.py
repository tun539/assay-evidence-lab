"""Electrochemical battery model-reduction audit (SPM vs. DFN across C-rates) via PyBaMM."""
from __future__ import annotations

import importlib.metadata
import json
import os
import warnings
from pathlib import Path

os.environ.setdefault("PYBAMM_DISABLE_TELEMETRY", "true")

import numpy as np
import pybamm

ROOT = Path(__file__).resolve().parents[1]
REPORT_OUT = ROOT / "evidence" / "reports" / "pybamm_discharge_audit.json"


def compare_spm_vs_dfn(c_rate: float) -> dict:
    """Run SPM reduced model vs. DFN full electrolyte model at constant C-rate."""
    warnings.filterwarnings("ignore", category=UserWarning, module="pybamm")
    params = pybamm.ParameterValues("Chen2020")
    t_max = 3600.0 / c_rate
    # Apply constant C-rate current amplitude via parameter override for solver stability
    params["Current function [A]"] = params["Nominal cell capacity [A.h]"] * c_rate
    t_eval = np.linspace(0.0, t_max * 0.85, 86)

    sol_spm = pybamm.Simulation(pybamm.lithium_ion.SPM(), parameter_values=params, solver=pybamm.CasadiSolver()).solve(t_eval)
    sol_dfn = pybamm.Simulation(pybamm.lithium_ion.DFN(), parameter_values=params, solver=pybamm.CasadiSolver()).solve(t_eval)

    t_spm = np.asarray(sol_spm["Time [s]"].entries, dtype=float)
    v_spm = np.asarray(sol_spm["Terminal voltage [V]"].entries, dtype=float)
    t_dfn = np.asarray(sol_dfn["Time [s]"].entries, dtype=float)
    v_dfn = np.asarray(sol_dfn["Terminal voltage [V]"].entries, dtype=float)

    t_hi = min(float(t_spm[-1]), float(t_dfn[-1]))
    grid = np.linspace(0.0, t_hi, 60)
    vs = np.interp(grid, t_spm, v_spm)
    vd = np.interp(grid, t_dfn, v_dfn)
    rmse_mv = float(np.sqrt(np.mean((vs - vd) ** 2)) * 1000.0)
    max_err_mv = float(np.max(np.abs(vs - vd)) * 1000.0)
    return {
        "c_rate": c_rate,
        "duration_s": round(t_hi, 2),
        "spm_v_end": round(float(vs[-1]), 4),
        "dfn_v_end": round(float(vd[-1]), 4),
        "rmse_mv": round(rmse_mv, 3),
        "max_abs_err_mv": round(max_err_mv, 3),
    }


def verify_electrochemistry() -> dict:
    """Confirm electrolyte transport assumptions fail under high-rate polarization (2.0C >> 0.2C RMSE)."""
    low = compare_spm_vs_dfn(0.2)
    high = compare_spm_vs_dfn(2.0)
    ratio = round(high["rmse_mv"] / max(1e-6, low["rmse_mv"]), 2)
    assert low["rmse_mv"] < high["rmse_mv"] and ratio > 2.5, (
        f"Expected strong high-rate DFN/SPM divergence at 2C vs 0.2C, got ratio={ratio}"
    )

    report = {
        "schema": "pybamm-spm-vs-dfn/1",
        "pybamm_version": importlib.metadata.version("pybamm"),
        "parameter_set": "Chen2020",
        "solver": "CasadiSolver",
        "low_rate": low,
        "high_rate": high,
        "polarization_rmse_ratio": ratio,
        "model_note": "Single Particle Model neglects electrolyte concentration gradients; agrees closely at 0.2C but diverges at 2.0C vs. full Doyle-Fuller-Newman physics.",
        "verdict": "PASS",
    }
    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)
    REPORT_OUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    report = verify_electrochemistry()
    print(
        f"PyBaMM {report['pybamm_version']} (Chen2020) Audit PASSED | "
        f"0.2C SPM-vs-DFN RMSE={report['low_rate']['rmse_mv']:.2f} mV | "
        f"2.0C RMSE={report['high_rate']['rmse_mv']:.2f} mV ({report['polarization_rmse_ratio']}x polarization gap)"
    )


if __name__ == "__main__":
    main()
