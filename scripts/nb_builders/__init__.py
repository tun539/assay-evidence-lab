"""Helper kernel runner & cell constructors for genuine execution of Assay Evidence Studio Jupyter notebooks."""
from __future__ import annotations

import base64
import contextlib
import io
from pathlib import Path
from typing import Any
import nbformat
from nbformat import v4 as nbf


ROOT = Path(__file__).resolve().parents[2]


def md_cell(text: str):
    return nbf.new_markdown_cell(text.strip() + "\n")


def code_cell(code: str):
    return nbf.new_code_cell(code.strip() + "\n")


def execute_notebook_spec(title: str, cells: list[Any], out_path: Path) -> dict[str, Any]:
    """Execute every code cell strictly in order in a fresh isolated namespace and persist outputs."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    ns: dict[str, Any] = {"__name__": "__main__", "REPO_ROOT": str(ROOT)}
    executed_cells = []
    n_code = 0
    n_figs = 0

    for cell in cells:
        if cell.cell_type != "code":
            executed_cells.append(cell)
            continue

        n_code += 1
        src = cell.source
        plt.close("all")
        stdout_buf = io.StringIO()
        stderr_buf = io.StringIO()

        with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
            code_obj = compile(src, f"{out_path.name}#cell{n_code}", "exec")
            exec(code_obj, ns)

        outputs = []
        out_txt = stdout_buf.getvalue()
        if out_txt:
            outputs.append(
                nbf.new_output(
                    output_type="stream",
                    name="stdout",
                    text=out_txt,
                )
            )

        # Capture any open Matplotlib figures generated in this cell as high-DPI PNG display_data
        for fignum in plt.get_fignums():
            fig = plt.figure(fignum)
            png_buf = io.BytesIO()
            fig.savefig(png_buf, format="png", dpi=205, bbox_inches="tight", facecolor="white")
            b64 = base64.b64encode(png_buf.getvalue()).decode("ascii")
            outputs.append(
                nbf.new_output(
                    output_type="display_data",
                    data={
                        "image/png": b64,
                        "text/plain": [f"<Figure {out_path.stem} #{fignum}>"],
                    },
                    metadata={"needs_background": "light"},
                )
            )
            n_figs += 1
        plt.close("all")

        cell.outputs = outputs
        cell.execution_count = n_code
        executed_cells.append(cell)

    nb = nbf.new_notebook(
        cells=executed_cells,
        metadata={
            "kernelspec": {
                "display_name": "Python 3 (ipykernel)",
                "language": "python",
                "name": "python3",
            },
            "language_info": {
                "name": "python",
                "version": "3.12",
            },
            "assay_evidence_title": title,
        },
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    nbformat.write(nb, out_path)
    return {
        "notebook": out_path.name,
        "code_cells": n_code,
        "figures": n_figs,
        "bytes": out_path.stat().st_size,
        "exported_metrics": ns.get("EXPORTED_METRICS", {}),
    }
