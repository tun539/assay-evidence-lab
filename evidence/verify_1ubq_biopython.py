"""Phase A Verification: Audit real Structure Viewer 1UBQ outputs & missing-CA handling against Bio.PDB."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import subprocess
import sys
from pathlib import Path

from Bio.PDB import PDBParser

ROOT = Path(__file__).resolve().parents[1]
FIXTURE_PDB = ROOT / "evidence" / "fixtures" / "1UBQ.pdb"
FIXTURE_META = ROOT / "evidence" / "fixtures" / "1UBQ.pdb.sha256.json"
REPORT_OUT = ROOT / "evidence" / "reports" / "1ubq_audit.json"
BROWSER_DRIVER = ROOT / "evidence" / "capture_structure_browser.cjs"

DISPLAY_ATOL = 0.005 + 1e-5  # 2 decimal rounding + float allowance
CSV_ATOL = 0.0005 + 1e-5     # 3 decimal rounding + float allowance
TARGET_PAIRS = [
    (1, "MET", 2, "GLN"),
    (1, "MET", 16, "GLU"),
    (1, "MET", 44, "ILE"),
]


def verify_fixture_hash() -> dict:
    meta = json.loads(FIXTURE_META.read_text(encoding="utf-8"))
    raw = FIXTURE_PDB.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    assert actual == meta["sha256"], f"Fixture SHA-256 mismatch: {actual} != {meta['sha256']}"
    assert len(raw) == meta["byte_length"], f"Fixture byte length mismatch: {len(raw)}"
    return meta


def load_biopdb_chain_a_ca() -> dict[int, tuple[str, float, float, float]]:
    parser = PDBParser(QUIET=True)
    structure = parser.get_structure("1UBQ", str(FIXTURE_PDB))
    model0 = structure[0]  # Explicit first-model convention (Bio.PDB 0-based index)
    chain_a = model0["A"]
    out: dict[int, tuple[str, float, float, float]] = {}
    for res in chain_a:
        hetflag, resseq, icode = res.id
        if hetflag != " " or icode != " ":
            continue
        if "CA" not in res:
            continue
        ca = res["CA"]
        assert not ca.is_disordered(), f"Ambiguous disordered CA at {res.get_resname()} {resseq}"
        x, y, z = (float(v) for v in ca.get_coord())
        out[int(resseq)] = (res.get_resname().strip(), x, y, z)
    return out


def parse_single_csv(text: str) -> dict:
    rows = list(csv.DictReader(io.StringIO(text.strip())))
    assert len(rows) == 1, f"Expected 1 Measurement CSV row, got {len(rows)}: {text}"
    return rows[0]


def main() -> None:
    meta = verify_fixture_hash()
    bio_ca = load_biopdb_chain_a_ca()
    assert len(bio_ca) == 76, f"Expected 76 Chain A blank-icode CA residues in 1UBQ, got {len(bio_ca)}"

    proc = subprocess.run(["node", str(BROWSER_DRIVER)], cwd=str(ROOT), capture_output=True, text=True, check=True)
    browser = json.loads(proc.stdout)

    # Verify Contacts CSV at cutoff=8, min_sep=0 matches reference raw distances
    contact_rows = list(csv.DictReader(io.StringIO(browser["contactsCsv"].strip())))
    contact_pairs = {
        tuple(sorted((r["residue_a"], r["residue_b"])))
        for r in contact_rows
    }
    assert tuple(sorted(("MET 1", "GLU 16"))) in contact_pairs, "MET 1 - GLU 16 missing from 8 A Contact CSV"
    assert tuple(sorted(("MET 1", "ILE 44"))) not in contact_pairs, "MET 1 - ILE 44 falsely classified as <= 8 A contact"

    comparisons = []
    for (r1, n1, r2, n2), snap in zip(TARGET_PAIRS, browser["positiveResults"]):
        assert bio_ca[r1][0] == n1 and bio_ca[r2][0] == n2, "Deposited PDB residue name mismatch"
        assert "1UBQ" in snap["heading"], f"Unexpected model heading: {snap['heading']}"
        assert snap["labelA"] == f"{n1} {r1}" and snap["labelB"] == f"{n2} {r2}", f"Label mismatch: {snap}"

        row = parse_single_csv(snap["csvText"])
        assert row["structure"] == "1UBQ"
        assert row["chain_a"] == "A" and row["chain_b"] == "A"
        assert row["residue_a"] == f"{n1} {r1}" and row["residue_b"] == f"{n2} {r2}"

        # Parse viewer '#reading' e.g. '3.80 Å'
        assert snap["reading"].endswith("Å"), f"Missing unit in #reading: {snap['reading']}"
        disp_val = float(snap["reading"].split()[0])
        csv_val = float(row["distance_angstrom"])

        dx = bio_ca[r1][1] - bio_ca[r2][1]
        dy = bio_ca[r1][2] - bio_ca[r2][2]
        dz = bio_ca[r1][3] - bio_ca[r2][3]
        bio_dist = math.sqrt(dx * dx + dy * dy + dz * dz)

        disp_err = abs(disp_val - bio_dist)
        csv_err = abs(csv_val - bio_dist)
        assert math.isclose(disp_val, bio_dist, rel_tol=0.0, abs_tol=DISPLAY_ATOL), f"Display tol failed: {disp_err}"
        assert math.isclose(csv_val, bio_dist, rel_tol=0.0, abs_tol=CSV_ATOL), f"CSV tol failed: {csv_err}"

        comparisons.append({
            "pair": f"{n1} {r1} - {n2} {r2}",
            "chain": "A",
            "residue_a": f"{n1} {r1} (CA)",
            "residue_b": f"{n2} {r2} (CA)",
            "viewer_angstrom": round(disp_val, 2),
            "csv_angstrom": round(csv_val, 3),
            "biopdb_angstrom": round(bio_dist, 6),
            "viewer_abs_err": round(disp_err, 6),
            "csv_abs_err": round(csv_err, 6),
            "within_8A_contact": bio_dist <= 8.0,
            "verdict": "PASS",
        })

    # Verify negative test (Chain A GLU 16 CA deleted from temporary PDB derivative)
    neg = browser["negativeResults"]
    assert "GLU 16" in neg["loadStatus"] and "unavailable" in neg["loadStatus"].lower(), f"Missing diagnostic: {neg['loadStatus']}"
    assert neg["opt15"] and neg["opt17"], f"Neighbor author IDs missing: {neg}"
    assert neg["opt16"] and neg["opt16"]["value"] == "missing:A:16", f"GLU 16 missing option absent: {neg['opt16']}"
    ms = neg["missingSnap"]
    assert ms["reading"] == "Unavailable" and ms["saveDisabled"] and ms["saveEvidenceDisabled"] and not ms["blobEmitted"], f"Missing pair not properly blocked: {ms}"
    vs = neg["validSnap"]
    vrow = parse_single_csv(vs["csvText"])
    v_csv = float(vrow["distance_angstrom"])
    ref_1_44 = comparisons[2]["biopdb_angstrom"]
    assert math.isclose(v_csv, ref_1_44, rel_tol=0.0, abs_tol=CSV_ATOL), f"Valid fallback pair broken: {v_csv} vs {ref_1_44}"

    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "schema": "biopython-1ubq-audit/1",
        "fixture": meta,
        "biopython_version": sys.modules["Bio"].__version__,
        "tolerances_angstrom": {"display_2dp_abs": DISPLAY_ATOL, "csv_3dp_abs": CSV_ATOL, "rtol": 0.0},
        "positive_pairs": comparisons,
        "negative_missing_ca_test": {
            "omitted_record": "Chain A · GLU 16 · CA (test-only derivative)",
            "diagnostic_surfaced": neg["loadStatus"],
            "neighbors_preserved": [neg["opt15"]["text"], neg["opt17"]["text"]],
            "missing_reading_state": ms["reading"],
            "export_blocked": ms["saveDisabled"] and not ms["blobEmitted"],
            "fallback_valid_pair_csv_angstrom": v_csv,
            "verdict": "PASS",
        },
    }
    REPORT_OUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print("1UBQ Biopython + Chrome End-to-End Audit PASSED")
    for c in comparisons:
        print(f"  {c['pair']:20s} | Viewer={c['viewer_angstrom']:.2f} | CSV={c['csv_angstrom']:.3f} | Bio.PDB={c['biopdb_angstrom']:.6f} | err_csv={c['csv_abs_err']:.6f} A | contact={c['within_8A_contact']}")
    print(f"  Missing GLU 16 CA test  | reading={ms['reading']} | export_blocked={ms['saveDisabled'] and not ms['blobEmitted']} | fallback 1-44={v_csv:.3f} A")


if __name__ == "__main__":
    main()
