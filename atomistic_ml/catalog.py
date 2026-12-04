"""Zero-omission structured parser and taxonomy catalog for vendor/eipgen_atomistic_ml."""
from __future__ import annotations

import re
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
VENDOR_README = ROOT / "vendor" / "eipgen_atomistic_ml" / "README.md"

_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
_SKIP_DOMAINS = (
    "actions/workflows",
    "badge.svg",
    "star-history.com",
    "contrib.rocks",
    "visitor-badge",
    "user-images.githubusercontent.com",
)

DOMAIN_METADATA: dict[str, dict[str, str]] = {
    "Intro": {
        "pillar_id": "recent_foundation",
        "label": "Foundation & Recently Updated Interatomic Potentials",
        "symmetry": "SE(3) / E(3)",
        "complexity": "O(N · k_nbr)",
        "atomistic_ml_module": "atomistic_ml.equivariant_gnn",
    },
    "Quantum Chemistry Method": {
        "pillar_id": "electronic_dft_qmc",
        "label": "ML-DFT, Kohn-Sham Surrogates, Hamiltonians & QMC",
        "symmetry": "E(3) + Gauge / Antisymmetric",
        "complexity": "O(N) – O(N_occ^3)",
        "atomistic_ml_module": "atomistic_ml.sqm_dft_ml",
    },
    "Force Field Method": {
        "pillar_id": "force_fields",
        "label": "Kernels, Descriptor NNPs, Equivariant GNNs & Transformers",
        "symmetry": "E(3) / SO(3) / Invariant",
        "complexity": "O(N · d_nbr)",
        "atomistic_ml_module": "atomistic_ml.descriptors + atomistic_ml.equivariant_gnn",
    },
    "Semi-Empirical Quantum Mechanical Method": {
        "pillar_id": "sqm_delta",
        "label": "SQM Parameter Learning & Delta-ML Corrections",
        "symmetry": "SE(3) + Minimal Basis",
        "complexity": "O(N_orb^2.5) + O(N)",
        "atomistic_ml_module": "atomistic_ml.sqm_dft_ml",
    },
    "Coarse-Grained Method": {
        "pillar_id": "coarse_grained",
        "label": "Coarse-Grained ML Potentials & Fibrogenesis",
        "symmetry": "E(3) on Bead Mapping",
        "complexity": "O(N_CG · k_nbr)",
        "atomistic_ml_module": "atomistic_ml.coarse_grained_sampling",
    },
    "Enhanced Sampling Method": {
        "pillar_id": "enhanced_sampling",
        "label": "ML Collective Variables & Variational Enhanced Sampling",
        "symmetry": "CV Manifold Invariant",
        "complexity": "O(N_CV · d)",
        "atomistic_ml_module": "atomistic_ml.coarse_grained_sampling",
    },
    "QM/MM Model": {
        "pillar_id": "qmmm_embedding",
        "label": "Hybrid QM/MM & Polarizable Electrostatic ML Embedding",
        "symmetry": "E(3) Multipole Field-Coupled",
        "complexity": "O(N_QM · N_MM / tree)",
        "atomistic_ml_module": "atomistic_ml.qmmm_embedding",
    },
}


@dataclass(frozen=True)
class EipgenEntry:
    entry_id: str
    name: str
    url: str
    section: str
    subsection: str
    pillar_id: str
    symmetry: str
    complexity: str
    atomistic_ml_module: str
    summary: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _clean_text(raw: str) -> str:
    txt = re.sub(r"<br\s*/?>", " ", raw)
    txt = re.sub(r"<!--.*?-->", "", txt)
    txt = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", txt)
    txt = re.sub(r"\s+", " ", txt).strip(" -*:")
    return txt


def load_eipgen_catalog(readme_path: Path = VENDOR_README) -> list[EipgenEntry]:
    """Parse every model entry in vendor/eipgen_atomistic_ml/README.md with zero omissions."""
    lines = readme_path.read_text(encoding="utf-8").splitlines()
    entries: list[EipgenEntry] = []
    seen_urls_at_line: set[tuple[str, str]] = set()
    section = "Intro"
    subsection = "Overview"
    idx = 0
    n_lines = len(lines)
    while idx < n_lines:
        line = lines[idx]
        if line.startswith("## "):
            section = line[3:].strip()
            subsection = section
            idx += 1
            continue
        if line.startswith("### "):
            subsection = line[4:].strip()
            idx += 1
            continue
        stripped = line.strip()
        is_bullet = stripped.startswith("- ") or stripped.startswith("* ")
        has_bold_link = bool(re.match(r"^\*\*\[", stripped))
        if is_bullet or has_bold_link:
            # Skip navigation links inside Markdown table of contents
            if "(#" in stripped and not _LINK_RE.search(stripped):
                idx += 1
                continue
            links = [
                (m.group(1).strip(), m.group(2).strip())
                for m in _LINK_RE.finditer(stripped)
                if not any(s in m.group(2) for s in _SKIP_DOMAINS)
            ]
            if links:
                # Accumulate continuation description lines until blank line, header, or next bullet
                desc_parts = [_clean_text(stripped)]
                j = idx + 1
                while j < n_lines:
                    nxt = lines[j].strip()
                    if (
                        not nxt
                        or nxt.startswith("#")
                        or nxt.startswith("- ")
                        or nxt.startswith("* ")
                        or nxt.startswith("<!--")
                    ):
                        break
                    desc_parts.append(_clean_text(nxt))
                    j += 1
                name, url = links[0]
                key = (name.lower(), url.rstrip("/"))
                if key not in seen_urls_at_line:
                    seen_urls_at_line.add(key)
                    meta = DOMAIN_METADATA.get(section, DOMAIN_METADATA["Force Field Method"])
                    summary = " ".join(p for p in desc_parts if p)
                    # Strip leading name repeat from summary if present
                    if summary.lower().startswith(name.lower()):
                        summary = summary[len(name):].strip(" :-isare")
                        summary = summary[0].upper() + summary[1:] if len(summary) > 1 else summary
                    entries.append(
                        EipgenEntry(
                            entry_id=f"EIP-{len(entries) + 1:03d}",
                            name=name,
                            url=url,
                            section=section,
                            subsection=subsection,
                            pillar_id=meta["pillar_id"],
                            symmetry=meta["symmetry"],
                            complexity=meta["complexity"],
                            atomistic_ml_module=meta["atomistic_ml_module"],
                            summary=(summary[:280] + ("..." if len(summary) > 280 else "")) if summary else f"{subsection} architecture curated in Eipgen.",
                        )
                    )
                idx = j
                continue
        idx += 1
    return entries


def summarize_catalog(entries: list[EipgenEntry] | None = None) -> dict[str, Any]:
    if entries is None:
        entries = load_eipgen_catalog()
    by_section: dict[str, int] = {}
    by_subsection: dict[str, int] = {}
    for e in entries:
        by_section[e.section] = by_section.get(e.section, 0) + 1
        sub_key = f"{e.section} :: {e.subsection}"
        by_subsection[sub_key] = by_subsection.get(sub_key, 0) + 1
    return {
        "total_entries": len(entries),
        "sections": by_section,
        "subsections": by_subsection,
        "source_repo": "https://github.com/Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry",
        "license": "MIT",
    }
