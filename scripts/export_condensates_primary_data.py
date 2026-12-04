#!/usr/bin/env python3
"""Bundle verified Kanaan 2020 (Fig 2b+2c), PDB 8AWT, and Physics preset snapshots into studio/condensates-primary-data.js."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REP = ROOT / "evidence" / "reports"
OUT = ROOT / "studio" / "condensates-primary-data.js"


def main() -> int:
    kanaan = json.loads((REP / "kanaan_2020_frap_audit.json").read_text(encoding="utf-8"))
    pdb8awt = json.loads((REP / "pdb_8awt_cryoem_audit.json").read_text(encoding="utf-8"))
    payload = {
        "schema": "condensates-primary-data/1",
        "kanaan_2020": kanaan,
        "pdb_8awt": pdb8awt,
    }
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(
        "// Auto-generated from verified Kanaan 2020 & PDB 8AWT evidence reports\n"
        f"var CONDENSATES_PRIMARY_DATA = {raw};\n"
        "if (typeof window !== 'undefined') { window.CONDENSATES_PRIMARY_DATA = CONDENSATES_PRIMARY_DATA; }\n"
        "if (typeof module !== 'undefined' && module.exports) { module.exports = CONDENSATES_PRIMARY_DATA; }\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT} ({OUT.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
