#!/usr/bin/env python3
"""Audit all 155 references of Xue et al. (Commun. Chem. 8, 370, 2025; PMC12647606) plus
28 extended primary citations (EXT-01..28), 7 review figures, and 16 biophysical techniques.

Emits:
  - evidence/reports/llps_155_audit.json
  - studio/condensates-catalog.js
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "docs" / "research" / "condensates" / "LLPS_155_References.csv"
PMC_META_PATH = ROOT / "docs" / "research" / "condensates" / "pmc12647606_metadata.json"
EXT_PATH = ROOT / "docs" / "research" / "condensates" / "extended_references.json"
REPORT_PATH = ROOT / "evidence" / "reports" / "llps_155_audit.json"
CATALOG_JS_PATH = ROOT / "studio" / "condensates-catalog.js"

# Explicit panel & methodological ground truth mapped directly to Source Data / public archives
PRIMARY_COMPUTED_REFS: dict[int, dict[str, object]] = {
    1: {
        "system": "Recombinant 2N4R Tau-GFP droplets & amyloid oligomers",
        "technique": "Confocal FRAP & fluorescence calibration curve (in vitro)",
        "observable": "Normalized tau-GFP FRAP (Fig 2b, 20 pts A3:B22) & 50-droplet [tau] (Fig 2c, mean 210.73 uM)",
        "data_source": "41467_2020_16580_MOESM3_ESM.xlsx (Springer Source Data, SHA-256 9d0255e1...8dd74a)",
        "input_source_kind": "sample_level_measurements",
        "verification_level": "exact_recalculation",
        "verifier": "python evidence/verify_kanaan_frap.py",
    },
    9: {
        "system": "Caenorhabditis elegans FIB-1 nucleolar assembly",
        "technique": "Quantitative live imaging + RNA Pol I modulation",
        "observable": "Nucleolar droplet count/radius trajectory & active rRNA source coupling",
        "data_source": "PMC4586886 / Berry et al. (2015) PMC4603491 + Feric et al. (2016) PMC4919335",
        "input_source_kind": "published_author_statistics",
        "verification_level": "reanalysis_different_method",
        "verifier": "python -m unittest discover -s condensates/tests",
    },
    17: {
        "system": "Tau conformational expansion in condensates",
        "technique": "smFRET + Fluorescence Correlation Spectroscopy (FCS)",
        "observable": "Intramolecular FRET efficiency E vs R0=5.4 nm & FCS diffusion slows inside droplets",
        "data_source": "Review Fig 7A + Wen et al. (2021) J. Am. Chem. Soc. 143, 13056",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "python -m unittest discover -s condensates/tests",
    },
    36: {
        "system": "hnRNPA1 fibril formation",
        "technique": "NS-TEM & Cryo-EM structural imaging",
        "observable": "Fibril twist & width across cross-beta maturation",
        "data_source": "Review Fig 5C + Xu et al. (2023) Aggregate / PDB refs",
        "input_source_kind": "published_author_statistics",
        "verification_level": "qualitative_illustration",
        "verifier": "Review Panel 5C metadata audit",
    },
    65: {
        "system": "FUS-GFP compartments in reconstituted droplets & HeLa nuclei",
        "technique": "Confocal time-lapse & half-droplet FRAP",
        "observable": "Fast initial recovery (t1/2 ~ 3.5 s, M > 0.85) in liquid FUS vs aged fiber loss of recovery",
        "data_source": "Review Fig 2C + Patel et al. (2015) Cell 162, 1066",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "Comparative FUS vs Tau FRAP overlay in studio/condensates.html",
    },
    66: {
        "system": "Phase separation modulation & preprint-to-journal tracking",
        "technique": "In vitro & cellular LLPS imaging",
        "observable": "Published 2025 Nat. Commun. successor linked to 2023 bioRxiv preprint",
        "data_source": "10.1101/2023.10.09.561572 -> 10.1038/s41467-025-63597-7",
        "input_source_kind": "published_author_statistics",
        "verification_level": "metadata_linked_only",
        "verifier": "python scripts/build_llps_catalog.py --check",
    },
    69: {
        "system": "Polarity-sensitive condensate phasor probing (LAURDAN / ACDAN)",
        "technique": "Spectral & FLIM Phasor microscopy",
        "observable": "Fourier (g, s) universal circle coordinates & interior micropolarity heterogeneity",
        "data_source": "Xue et al. 2025 Phasor section + Digman et al. (2008) linear mixing law",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "python -m unittest discover -s condensates/tests",
    },
    89: {
        "system": "MED1 & BRD4 nuclear puncta at Nanog super-enhancer locus in mESCs",
        "technique": "Fixed IF/DNA-FISH + live-cell FRAP + two-droplet coalescence",
        "observable": "Fixed colocalization vs shifted/scrambled nuclear-mask control + live FRAP t1/2 & fusion",
        "data_source": "Review Fig 3A-C + Sabari et al. (2018) Science 361, eaar3958",
        "input_source_kind": "published_author_statistics",
        "verification_level": "reanalysis_different_method",
        "verifier": "Nuclear-mask channel-shift null test in condensates & ML imaging notebook",
    },
    96: {
        "system": "alpha-Synuclein LLPS-to-amyloid transition (in vitro vs HeLa 24 h / 48 h)",
        "technique": "DIC + Thioflavin S + TEM + droplet/aggregate FRAP",
        "observable": "In vitro liquid (high FRAP recovery) transitioning to perinuclear solid ThS+ inclusions at 48 h",
        "data_source": "Review Fig 4A-C + Ray et al. (2020) Nat. Chem. 12, 705",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "Separated in vitro vs HeLa 24h/48h unit-matched panel view",
    },
    110: {
        "system": "hnRNPA2 low-complexity domain amyloid fibril",
        "technique": "Single-particle Cryo-EM (PDB 6WQK)",
        "observable": "Cross-beta core atomic model vs disordered steric zipper segments",
        "data_source": "Review Fig 5A + Lu et al. (2020) Nat. Commun.",
        "input_source_kind": "refined_coordinates_density",
        "verification_level": "qualitative_illustration",
        "verifier": "Resolution & atomic vs map separation legend",
    },
    111: {
        "system": "alpha-Synuclein fibril-vRAGE binding interface",
        "technique": "Cryo-EM + Immunogold TEM",
        "observable": "Domain interaction & gold bead surface density vs cytoplasmic background",
        "data_source": "Review Fig 5B + Long et al. (2022) Cell Reports",
        "input_source_kind": "refined_coordinates_density",
        "verification_level": "qualitative_illustration",
        "verifier": "Threshold & gold-background control simulation",
    },
    116: {
        "system": "hnRNPA1 reversible/reversible amyloid fibril assembly",
        "technique": "Cryo-EM & NS-TEM (PDB 7BX7)",
        "observable": "4.8 A helical symmetry rise & segment selection sensitivity",
        "data_source": "Review Fig 5C + Gui et al. (2019) Nat. Commun.",
        "input_source_kind": "refined_coordinates_density",
        "verification_level": "qualitative_illustration",
        "verifier": "Negative-stain & ROI bias explorer",
    },
    119: {
        "system": "AggFluor dual-color molecular rotor viscosity/aggregation sensor",
        "technique": "Confocal two-channel intensity & fluorescence lifetime",
        "observable": "Green (amorphous soluble oligomer) vs Red (compact fibrillar aggregate) channel unmixing",
        "data_source": "Review Fig 6A + Wolstenholme et al. (2020) JACS",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "Rotor quantum-yield vs binding-stoichiometry decoupler",
    },
    120: {
        "system": "AggTag HaloTag conformation-sensitive fluorogenic turn-on reporter",
        "technique": "Live-cell confocal microscopy (Halo-SOD1 / Htt)",
        "observable": "Monomer (dark) -> misfolded oligomer -> insoluble aggregate turn-on cascade",
        "data_source": "Review Fig 6B + Ye et al. (2021) Angew. Chem.",
        "input_source_kind": "published_author_statistics",
        "verification_level": "analytical_benchmark",
        "verifier": "Calibration & specificity gate card",
    },
    124: {
        "system": "Alzheimer disease Tau conformational propagation & seeding heterogeneity",
        "technique": "Cell-based biosensor confocal imaging & seeding assay",
        "observable": "Distinct fibril strain seeding potency across patients",
        "data_source": "Review Fig 6C + Dujardin et al. (2020) Nat. Med.",
        "input_source_kind": "published_author_statistics",
        "verification_level": "qualitative_illustration",
        "verifier": "Background-subtracted ROI sensitivity demo",
    },
    125: {
        "system": "Subcellular alpha-synuclein oligomer vs fibril distribution",
        "technique": "Dual-channel high-resolution cellular imaging",
        "observable": "Intracellular vs extracellular spatial compartmentalization",
        "data_source": "Review Fig 6D + Cascella et al. (2021) Nat. Commun.",
        "input_source_kind": "published_author_statistics",
        "verification_level": "qualitative_illustration",
        "verifier": "Intra/extracellular mask separation table",
    },
    130: {
        "system": "IAPP-S20G amyloid polymorph transition across 3, 6, and 22 weeks",
        "technique": "Cryo-EM single-particle helical reconstruction (PDB 8AWT, EMD-15696, 8AZ0-8AZ7)",
        "observable": "3.0 A resolved core (LEU12-TYR37, 2PF-P) with unresolved N-terminal 1-11, 4.8 A rung rise",
        "data_source": "RCSB PDB 8AWT.cif & EMD-15696 + Wilkinson et al. (2023) Cell",
        "input_source_kind": "refined_coordinates_density",
        "verification_level": "independent_structural_check",
        "verifier": "python evidence/verify_8awt_mmcif.py",
    },
    139: {
        "system": "Recent condensate aging / imaging preprint published in 2026",
        "technique": "Multimodal biophysical imaging",
        "observable": "2025 bioRxiv preprint tracked to 2026 Nature Communications DOI",
        "data_source": "10.1101/2025.03.09.642144 -> 10.1038/s41467-026-71273-7",
        "input_source_kind": "published_author_statistics",
        "verification_level": "metadata_linked_only",
        "verifier": "python scripts/build_llps_catalog.py --check",
    },
}

FIGURE_AUDITS = [
    {
        "figure": "Fig. 1",
        "title": "Conceptual Continuum: Monomer -> Oligomer -> Reversible LLPS Droplet -> Gel -> Fibril",
        "refs": [1, 17, 24, 65, 89, 96, 130],
        "physical_states": [
            "Reversible droplet dissolution (reversible dilution/T/salt)",
            "Viscoelastic network gelation / Maxwell aging",
            "Primary nucleation-elongation fibrillization bypassing dense LLPS",
            "Condensate-mediated off-pathway / interface-catalyzed nucleation",
        ],
        "verification_note": "Interactive directed pathway graph constructed directly from review schema (CC BY-NC-ND 4.0 compliant: original schematic, zero copied review artwork).",
    },
    {
        "figure": "Fig. 2A–C",
        "title": "In Vitro Reconstitution & FRAP: Reconstitution Schematic (2A), Tau-GFP (Ref. 1, 2B) vs FUS-GFP (Ref. 65, 2C)",
        "refs": [1, 65],
        "physical_states": ["Tau-GFP 20-pt FRAP Source Data (A3:B22) & 50-droplet conc (mean 210.73 uM)", "FUS-GFP fast recovery vs aged solidification"],
        "verification_note": "Strict separation of Tau (Ref. 1 Source Data XLSX verified) vs FUS (Ref. 65) + fluorophore tag, PEG crowding, and photobleaching confounders.",
    },
    {
        "figure": "Fig. 3A–C",
        "title": "Transcriptional Super-Enhancers in Living Cells: MED1, BRD4 & Nanog DNA-FISH/IF + Live Coalescence (Ref. 89)",
        "refs": [89],
        "physical_states": ["Fixed IF / DNA-FISH overlap at Nanog locus", "Live-cell FRAP recovery (t1/2 ~ 8-12 s)", "Liquid-like droplet coalescence & neck relaxation"],
        "verification_note": "Fixed IF/DNA-FISH strictly separated from live-cell trajectories; includes nuclear-mask toroidal shift & pixel-shuffle permutation controls.",
    },
    {
        "figure": "Fig. 4A–C",
        "title": "alpha-Synuclein Liquid-to-Solid Transition & HeLa 24 h / 48 h Cellular Puncta (Ref. 96)",
        "refs": [96],
        "physical_states": ["In vitro DIC + ThS fluorescence + TEM morphology timeline", "HeLa 24 h liquid vs 48 h perinuclear solid FRAP mobility"],
        "verification_note": "Units matched explicitly (um vs nm; normalized FRAP recovery fraction); PSF broadening biases apparent sub-micron radii upward.",
    },
    {
        "figure": "Fig. 5A–C",
        "title": "High-Resolution Amyloid Fibrils: hnRNPA2 (Ref. 110), alpha-Syn/vRAGE (Ref. 111), hnRNPA1 (Refs. 36, 116)",
        "refs": [110, 111, 36, 116],
        "physical_states": ["Atomic model fit vs cryo-EM EMDB contour envelope", "Immunogold cluster vs unspecific background control", "Negative-stain TEM width thresholding sensitivity"],
        "verification_note": "Explains atomic coordinate vs experimental EM density distinction and stain/ROI/threshold bias.",
    },
    {
        "figure": "Fig. 6A–D",
        "title": "Cellular Rotor & Turn-On Sensors: AggFluor (Ref. 119), AggTag (Ref. 120), Tau Seeding (Ref. 124), alpha-Syn (Ref. 125)",
        "refs": [119, 120, 124, 125],
        "physical_states": ["Viscosity-sensitive excited-state TICT rotor shift (AggFluor)", "Soluble-oligomer vs fibril spectral turn-on (AggTag)"],
        "verification_note": "Decouples local dye concentration from microviscosity & lifetime calibration; warns against assuming linear fluorescence stoichiometry.",
    },
    {
        "figure": "Fig. 7A–B",
        "title": "Conformational Dynamics (Tau smFRET/FCS, Ref. 17) & Time-Course Polymorph Evolution (IAPP 3w/6w/22w, Ref. 130 / PDB 8AWT)",
        "refs": [17, 130],
        "physical_states": ["smFRET expansion inside droplets (E ~ 1/(1+(r/R0)^6))", "Discrete snapshot cohorts: 3w lag 2PF-P (8AWT) vs 6w & 22w mature fibrils (8AZ0-8AZ7)"],
        "verification_note": "Each cryo-EM snapshot represents an ensemble sample at fixed incubation time; interpolation across weeks is explicitly labeled as cohort comparison rather than single-fibril movie.",
    },
]

TECHNIQUES_MATRIX = [
    {"id": "turbidity", "name": "Turbidity (OD350 / OD600)", "input": "Bulk absorbance time-series", "signal": "Mie/Rayleigh scattering attenuation", "scale": "0.1-5 um / s-min", "calibration": "Buffer baseline & c_sat threshold", "confounders": "Precipitate vs true spherical droplets", "companion": "DIC / Confocal"},
    {"id": "dic_confocal", "name": "DIC & Confocal Fluorescence", "input": "2D/3D intensity stacks (um/px)", "signal": "Refractive index gradient / dye photon counts", "scale": "0.25-20 um / ms-h", "calibration": "PSF FWHM, laser linearity, dark offset", "confounders": "Tag-driven LLPS perturbation, detector clipping", "companion": "FRAP / FCS"},
    {"id": "nmr", "name": "Solution & Solid-State NMR", "input": "CSP / PRE / R1, R2 relaxation rates", "signal": "Chemical shift & dipolar spin relaxation", "scale": "0.1-2 nm / ps-ms", "calibration": "External DSS + internal H2O/D2O lock", "confounders": "High viscosity line-broadening inside dense phase", "companion": "smFRET / Cryo-EM"},
    {"id": "mass_spec", "name": "HDX-MS & Native Mass Spectrometry", "input": "Deuterium uptake & m/z oligomeric charge states", "signal": "Backbone protection factor", "scale": "peptide / s-min", "calibration": "Back-exchange control & quenched LC", "confounders": "Dilution shift upon MS spray ionization", "companion": "Cross-linking MS"},
    {"id": "raman", "name": "Stimulated / Confocal Raman", "input": "Spontaneous/SRS amide I & Phe ring spectra", "signal": "Label-free vibrational shift (1655 vs 1670 cm^-1)", "scale": "0.3-10 um / ms-s", "calibration": "Silicon wafer 520.7 cm^-1 reference", "confounders": "Laser heating at dense aromatic droplets", "companion": "FRAP / Phasor"},
    {"id": "phasor_acdan", "name": "Spectral / FLIM Phasor (ACDAN / LAURDAN)", "input": "Spectral cube or FLIM decay histogram", "signal": "(g, s) normalized Fourier coordinates", "scale": "0.3-10 um / ns-s", "calibration": "Glycerol/water dielectric curve & IRF ref", "confounders": "Autofluorescence & photobleaching chord drift", "companion": "Raman / Two-photon"},
    {"id": "frap", "name": "FRAP (Spot, Half-Droplet, Full-Droplet)", "input": "Pre-bleach, bleach ROI, ref ROI, bgd ROI", "signal": "Normalized fluorescence recovery F(t)", "scale": "0.3-5 um / 0.1-600 s", "calibration": "Ref photobleach ratio + background subtraction", "confounders": "Finite-droplet depletion (Taylor 2019), PSF bleach wing, interface barrier", "companion": "FCS / SPT"},
    {"id": "fcs", "name": "Fluorescence Correlation Spectroscopy (FCS)", "input": "Photon arrival autocorrelation G(tau)", "signal": "Number fluctuation variance & tau_D", "scale": "0.25 um / us-s", "calibration": "Rhodamine 6G / Alexa488 beam waist w0", "confounders": "Refractive-index mismatch inside dense droplet", "companion": "FRAP / SPT"},
    {"id": "smfret_flim", "name": "smFRET & FRET-FLIM", "input": "Donor/Acceptor photons & donor lifetime", "signal": "FRET efficiency E = 1/(1+(r/R0)^6)", "scale": "2-10 nm / us-ms", "calibration": "Gamma-factor, crosstalk alpha, direct acceptor beta", "confounders": "Linker flexibility, kappa^2 != 2/3, dye quenching", "companion": "FCS / NMR"},
    {"id": "superres", "name": "STED / PALM / STORM / SMOLM", "input": "PSF-depleted or single-emitter localizations", "signal": "20-40 nm super-resolved cluster density & dipole orientation", "scale": "20-200 nm / ms-min", "calibration": "Gold fiducial drift correction", "confounders": "Multiple-blinking overcounting & dense dye quenching", "companion": "Confocal / SPT"},
    {"id": "cryoem_nstem", "name": "Cryo-EM & Negative-Stain TEM", "input": "Dose-weighted micrographs & 2D class averages", "signal": "Coulomb potential map (A) & helical twist/rise", "scale": "2.5-10 A (map) / static frozen snapshot", "calibration": "Pixel size Apix & CTF defocus fit (FRC 0.143)", "confounders": "Preferential orientation, unresolved IDRs (e.g. 8AWT res 1-11)", "companion": "X-ray / AFM"},
    {"id": "tweezers", "name": "Optical Tweezers (Active / Fusion / Rheology)", "input": "Bead displacement & dual-trap force (pN)", "signal": "Relaxation tau_fusion & G'(w), G''(w)", "scale": "0.5-10 um / 10 ms-min", "calibration": "Thermal PSD trap stiffness k_trap", "confounders": "Bead-surface wetting & Maxwell aging over wait time", "companion": "Micropipette / FRAP"},
    {"id": "mpa", "name": "Micropipette Aspiration (MPA)", "input": "Capillary suction pressure vs tongue length", "signal": "Surface tension gamma & viscosity eta", "scale": "2-20 um / s-min", "calibration": "Hydrostatic zero pressure offset", "confounders": "Pipette wall sticking & cortex contribution", "companion": "Optical Tweezers"},
    {"id": "afm", "name": "Atomic Force Microscopy (AFM / Nanoindentation)", "input": "Cantilever force-distance curves & height map", "signal": "Young modulus E & fibril helical periodicity", "scale": "1 nm-2 um / s-min", "calibration": "Thermal cantilever spring k_c & tip radius", "confounders": "Substrate immobilization flattens soft droplets", "companion": "NS-TEM / Cryo-EM"},
    {"id": "flicker", "name": "Boundary Fluctuation / Flicker Spectroscopy", "input": "Closed droplet contour harmonics u_q(t)", "signal": "Capillary spectrum <|u_q|^2> = kBT / (gamma q^2)", "scale": "2-20 um / 10 ms-min", "calibration": "Sub-pixel edge localization variance", "confounders": "Out-of-focus Z blurring biases high-q tail", "companion": "Optical Tweezers"},
    {"id": "live_limits", "name": "Live-Cell Non-Equilibrium & Microenvironment", "input": "Multi-channel ratiometric pH / dielectric / ATP PERT", "signal": "Active flux J_tx, radial pH(r/R), omega*tau_M", "scale": "0.3-15 um / s-h", "calibration": "Buffering pH calibration inside vs outside droplet", "confounders": "ATP-dependent rRNA turnover breaks equilibrium tie-lines", "companion": "All Passive Equilibrium Assays"},
]


def _classify_pub_type(title: str, doi: str, later_doi: str, journal: str) -> str:
    t_low = title.lower()
    j_low = journal.lower()
    if later_doi.strip() or doi.startswith("10.1101/202") or "biorxiv" in j_low or "chemrxiv" in j_low:
        return "preprint_with_later_publication" if later_doi.strip() else "preprint"
    if any(k in t_low for k in ("review", "perspective", "primer", "current view", "concepts")) or "nat. rev." in j_low or "trends" in j_low or "curr. opin." in j_low:
        return "review"
    if any(k in t_low for k in ("protocol", "quantifying", "method", "phasor", "pipeline", "sensor", "fluorogenic", "rotor")):
        return "method"
    if any(k in t_low for k in ("comment", "editorial", "erratum", "reply")):
        return "commentary"
    return "primary_research"


def build_catalog(check_only: bool = False) -> dict[str, object]:
    with CSV_PATH.open(encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert len(rows) == 155, f"Expected 155 rows in {CSV_PATH}, found {len(rows)}"

    pmc_meta = json.loads(PMC_META_PATH.read_text(encoding="utf-8"))
    ext_refs = json.loads(EXT_PATH.read_text(encoding="utf-8"))

    refs_out = []
    pub_counts: Counter[str] = Counter()
    ver_counts: Counter[str] = Counter()
    pmcid_count = 0

    for row in rows:
        num = int(row["review_reference"])
        meta = pmc_meta.get(str(num), {})
        journal = meta.get("journal", "")
        pmcid = meta.get("pmcid", "")
        pmid = meta.get("pmid", "")
        sections = meta.get("sections", [])
        if pmcid:
            pmcid_count += 1

        pub_type = _classify_pub_type(row["title"], row["doi"], row["later_published_doi"], journal)
        pub_counts[pub_type] += 1

        if num in PRIMARY_COMPUTED_REFS:
            ov = PRIMARY_COMPUTED_REFS[num]
            input_kind = str(ov["input_source_kind"])
            ver_level = str(ov["verification_level"])
            system = str(ov["system"])
            technique = str(ov["technique"])
            observable = str(ov["observable"])
            data_source = str(ov["data_source"])
            verifier = str(ov["verifier"])
        else:
            input_kind = "published_author_statistics" if pub_type in {"primary_research", "method"} else "schematic_review_synthesis"
            ver_level = "metadata_indexed" if pmcid else "abstract_or_doi_indexed"
            system = ", ".join(sections[:2]) if sections else "Biomolecular condensate review context"
            technique = "Review synthesis / cross-referenced citation"
            observable = f"Cited in {len(sections)} review section(s)" if sections else "Review bibliography record"
            data_source = f"PMC free full text ({pmcid})" if pmcid else f"Publisher DOI ({row['doi']})"
            verifier = "python scripts/build_llps_catalog.py --check"

        ver_counts[ver_level] += 1
        refs_out.append({
            "ref_id": num,
            "first_author": row["first_author_as_cited"],
            "year": row["year_as_cited"],
            "title": row["title"],
            "journal": journal,
            "doi": row["doi"],
            "doi_url": row["doi_url"],
            "later_published_doi": row["later_published_doi"] or "",
            "review_figure_panels": row["review_figure_panels"] or "",
            "pmid": pmid,
            "pmcid": pmcid,
            "full_text_open_pmc": bool(pmcid),
            "cited_sections": sections,
            "publication_type": pub_type,
            "system": system,
            "technique": technique,
            "observable": observable,
            "data_source": data_source,
            "input_source_kind": input_kind,
            "verification_level": ver_level,
            "verifier": verifier,
        })

    open_hypotheses = [
        {
            "id": "HYP-01",
            "question": "Is cytoplasmic condensate aging driven purely by Ostwald/coalescence equilibrium coarsening or active ATP-dependent remodeling / Maxwell glass arrest?",
            "competing_models": ["Passive Cahn-Hilliard + LSW R ~ t^(1/3)", "Aging Maxwell glass tau_M(t_age) + ATP-driven reaction source"],
            "discriminating_assay": "Time-resolved dual-trap optical tweezers G'(w)/G''(w) vs ATP depletion & nascent RNA pulse-chase flux.",
        },
        {
            "id": "HYP-02",
            "question": "Does a low FRAP mobile fraction M < 0.3 imply irreversible amyloid solidity, or reflect finite-droplet boundary depletion and slow interfacial permeation?",
            "competing_models": ["Infinite-medium Soumpasis diffusion D_eff", "Finite-droplet Robin interfacial resistance + binding (Taylor 2019 / PRX Life 2026)"],
            "discriminating_assay": "Jointly vary bleach spot radius (half- vs full-droplet bleach) + single-molecule jump-angle boundary reflection probability.",
        },
        {
            "id": "HYP-03",
            "question": "Are early amyloid oligomers observed in condensates on-pathway intermediates to mature 2PF fibrils, or off-pathway kinetically trapped conformers?",
            "competing_models": ["Sequential linear progression", "Multi-polymorph parallel selection (Wilkinson 3w 8AWT vs 6w/22w 8AZ0-8AZ7)"],
            "discriminating_assay": "Single-particle cryo-EM class population fraction over time + seeding potency kinetic exponent scaling.",
        },
    ]

    summary = {
        "schema": "llps-155-audit/1",
        "review_doi": "10.1038/s42004-025-01756-z",
        "review_pmcid": "PMC12647606",
        "review_license": "CC BY-NC-ND 4.0 (zero copied review artwork; all plots & 3D views synthesized from primary data or analytical equations)",
        "total_review_references": len(refs_out),
        "unique_id_check": len({r["ref_id"] for r in refs_out}) == 155,
        "preprints_linked_to_published_doi": [66, 139],
        "open_pmc_full_text_count": pmcid_count,
        "extended_primary_references_count": len(ext_refs),
        "publication_type_counts": dict(pub_counts),
        "verification_level_counts": dict(ver_counts),
        "figure_audits": FIGURE_AUDITS,
        "techniques_matrix": TECHNIQUES_MATRIX,
        "open_hypotheses": open_hypotheses,
        "references_155": refs_out,
        "extended_references": ext_refs,
    }

    js_payload = json.dumps(summary, ensure_ascii=False, separators=(",", ":"))
    rendered_js = (
        "// Auto-generated from docs/research/condensates/* by scripts/build_llps_catalog.py\n"
        f"var CONDENSATES_CATALOG = {js_payload};\n"
        "if (typeof window !== 'undefined') { window.CONDENSATES_CATALOG = CONDENSATES_CATALOG; }\n"
        "if (typeof module !== 'undefined' && module.exports) { module.exports = CONDENSATES_CATALOG; }\n"
    )
    rendered_report = json.dumps(summary, indent=2, ensure_ascii=False) + "\n"

    if check_only:
        assert REPORT_PATH.exists() and CATALOG_JS_PATH.exists(), "Run python scripts/build_llps_catalog.py to build catalog"
        assert REPORT_PATH.read_text(encoding="utf-8") == rendered_report, "Stale evidence/reports/llps_155_audit.json"
        assert CATALOG_JS_PATH.read_text(encoding="utf-8") == rendered_js, "Stale studio/condensates-catalog.js"
    else:
        REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
        REPORT_PATH.write_text(rendered_report, encoding="utf-8")
        CATALOG_JS_PATH.write_text(rendered_js, encoding="utf-8")
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify generated catalog artifacts match inputs without modifying.")
    args = parser.parse_args()
    rep = build_catalog(check_only=args.check)
    print(json.dumps({
        "ok": True,
        "total_155": rep["total_review_references"],
        "open_pmc_full_text": rep["open_pmc_full_text_count"],
        "extended_refs": rep["extended_primary_references_count"],
        "pub_types": rep["publication_type_counts"],
        "verification_levels": rep["verification_level_counts"],
        "techniques": len(rep["techniques_matrix"]),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
