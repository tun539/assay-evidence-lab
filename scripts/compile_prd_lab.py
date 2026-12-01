#!/usr/bin/env python3
"""Compile compact declarative `.prd.json` specifications into offline Studio bundles.

Demonstrates >100x author-code compression: a ~25-line `.prd.json` spec compiles into a
standalone Studio `.js` bundle rendered identically by `StudioPrdEngine` (`studio/studio-prd-engine.js`)
and `StudioUI` (`studio/studio-ui.js`), eliminating ~2,000-3,100 lines of bespoke workbench HTML/CSS/JS.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRD_DIR = ROOT / "studio" / "prds"
REQUIRED_TOP_KEYS = ("id", "title", "subtitle", "items")
REQUIRED_ITEM_KEYS = ("id", "tool", "group", "label", "appVal", "oracleVal", "unit", "status", "href")
LEGACY_WORKBENCH_BASELINE_LINES = 2600


def validate_spec(spec: dict, path: Path) -> None:
    for key in REQUIRED_TOP_KEYS:
        if key not in spec or not spec[key]:
            raise ValueError(f"{path.name}: missing required top-level key '{key}'")
    items = spec["items"]
    if not isinstance(items, list) or not items:
        raise ValueError(f"{path.name}: 'items' must be a non-empty list")
    for idx, item in enumerate(items):
        for key in REQUIRED_ITEM_KEYS:
            if key not in item or item[key] == "":
                raise ValueError(f"{path.name}: items[{idx}] missing required key '{key}'")


def compile_spec(prd_path: Path, check_only: bool = False) -> dict:
    raw = prd_path.read_text(encoding="utf-8")
    spec = json.loads(raw)
    validate_spec(spec, prd_path)
    out_js = prd_path.with_name(f"{spec['id']}-prd.js")
    spec_lines = len(raw.splitlines())
    compact_json = json.dumps(spec, ensure_ascii=False, separators=(",", ":"))
    rendered = (
        f"// Auto-generated from studio/prds/{prd_path.name} by scripts/compile_prd_lab.py\n"
        f"var STUDIO_PRDS = (typeof STUDIO_PRDS === 'object' && STUDIO_PRDS) || {{}};\n"
        f"STUDIO_PRDS[{json.dumps(spec['id'])}] = {compact_json};\n"
        f"var STUDIO_PRDS_META = (typeof STUDIO_PRDS_META === 'object' && STUDIO_PRDS_META) || {{}};\n"
        f"STUDIO_PRDS_META[{json.dumps(spec['id'])}] = {{ specLines: {spec_lines}, legacyBaselineLines: {LEGACY_WORKBENCH_BASELINE_LINES} }};\n"
        f"if (typeof window !== 'undefined') {{ window.STUDIO_PRDS = STUDIO_PRDS; window.STUDIO_PRDS_META = STUDIO_PRDS_META; }}\n"
    )
    if check_only:
        if not out_js.exists():
            raise FileNotFoundError(f"Missing compiled bundle: {out_js}")
        current = out_js.read_text(encoding="utf-8")
        if current != rendered:
            raise AssertionError(f"Stale compiled PRD bundle: {out_js.name}; run python scripts/compile_prd_lab.py")
    else:
        with out_js.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(rendered)
    return {
        "prd": prd_path.name,
        "compiled": out_js.name,
        "spec_lines": spec_lines,
        "legacy_equiv_lines": LEGACY_WORKBENCH_BASELINE_LINES,
        "compression_ratio": round(LEGACY_WORKBENCH_BASELINE_LINES / max(1, spec_lines), 1),
        "items": len(spec["items"]),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify compiled JS bundles are up to date without modifying files.")
    args = parser.parse_args()
    specs = sorted(PRD_DIR.glob("*.prd.json"))
    if not specs:
        print("No *.prd.json specs found in studio/prds/", file=sys.stderr)
        return 1
    results = [compile_spec(p, check_only=args.check) for p in specs]
    print(json.dumps({"ok": True, "mode": "check" if args.check else "compile", "specs": results}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
