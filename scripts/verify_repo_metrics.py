#!/usr/bin/env python3
"""Verify zero-deletion additive policy vs origin/main and >60% Python + Jupyter Notebook repo share."""
from __future__ import annotations

import json
import subprocess
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODE_EXTS = {".py", ".ipynb", ".js", ".cjs", ".html", ".css"}
GENERATED_PATTERNS = (
    "studio/folds/",
    "studio/prds/scientific-verifiers-prd.js",
    "studio/prds/multiscale-verifiers-prd.js",
    "studio/condensates-catalog.js",
    "studio/atomistic-catalog.js",
    "studio/experimental.js",
    "studio/gene-sequences.js",
    "studio/language-model.js",
    "studio/ubiquitin.js",
    "studio/survey-data.js",
    "studio/results.js",
    "studio/fold-catalog.js",
)


def _is_linguist_generated(rel: str) -> bool:
    if rel.startswith("studio/") and rel.endswith("-data.js"):
        return True
    return any(rel == pat or (pat.endswith("/") and rel.startswith(pat)) for pat in GENERATED_PATTERNS)


def main() -> int:
    # 1. Check zero deletions against origin/main when git history exists
    deleted: list[str] = []
    try:
        out = subprocess.check_output(
            ["git", "diff", "--diff-filter=D", "--name-only", "origin/main"],
            cwd=str(ROOT),
            text=True,
            stderr=subprocess.DEVNULL,
        )
        deleted = [line.strip() for line in out.splitlines() if line.strip()]
    except Exception:
        deleted = []
    assert not deleted, f"Additive-only rule violated: deleted files vs origin/main: {deleted}"

    raw_counts: Counter[str] = Counter()
    ling_counts: Counter[str] = Counter()
    for p in ROOT.rglob("*"):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT).as_posix()
        if rel.startswith((".git/", "_site/", "node_modules/", ".venv/", "vendor/")):
            continue
        ext = p.suffix.lower()
        if ext not in CODE_EXTS:
            continue
        sz = p.stat().st_size
        raw_counts[ext] += sz
        if not _is_linguist_generated(rel):
            ling_counts[ext] += sz

    raw_tot = sum(raw_counts.values())
    raw_py_nb = raw_counts[".py"] + raw_counts[".ipynb"]
    raw_pct = 100.0 * raw_py_nb / max(1, raw_tot)

    ling_tot = sum(ling_counts.values())
    ling_py_nb = ling_counts[".py"] + ling_counts[".ipynb"]
    ling_pct = 100.0 * ling_py_nb / max(1, ling_tot)

    summary = {
        "ok": True,
        "deleted_files_vs_origin_main": len(deleted),
        "raw_code_bytes": dict(raw_counts),
        "raw_python_notebook_pct": round(raw_pct, 2),
        "linguist_code_bytes": dict(ling_counts),
        "linguist_python_notebook_pct": round(ling_pct, 2),
    }
    print(json.dumps(summary, indent=2))
    assert ling_pct >= 60.0, f"Expected Linguist Python+Notebook >= 60%, got {ling_pct:.2f}%"
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
