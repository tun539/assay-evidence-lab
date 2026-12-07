'use strict';

/**
 * Assay Evidence Studio — Sequence-Level LLPS Grammar, Core-Shell Layering & Corpus Workbench.
 */
(() => {
  const E = typeof LlpsGrammarEngine !== 'undefined' ? LlpsGrammarEngine : window.LlpsGrammarEngine;
  const UI = typeof StudioUI !== 'undefined' ? StudioUI : window.StudioUI;
  if (!E || !UI) return;

  const { byId: get, esc, fmtNum, svgEl, bindTooltip, downloadBlob, downloadSvg } = UI;

  const state = {
    constructId: 'FUS_LCD_WT',
    partnerId: 'NPM1_WT',
    proteostasis: 'none',
    clientKey: 'RNA_POLII_CTD',
    audience: 'student',
    cbMode: false,
    leftTab: 'daspappu',
    rightTab: 'layering',
    mechStep: 3,
    mechTimer: null,
    selectedResidue: 1,
    tablePage: 0,
    tablePageSize: 15,
    answers: {},
    env: {
      tempC: 22,
      saltMM: 150,
      pH: 7.4,
      rnaRatio: 0.2,
      atpMm: 0.0,
      hexPct: 0.0,
      rosPct: 0,
      c0UM: 5.0,
    },
    lastResult: null,
  };

  const CHALLENGES = [
    [
      'q_catpi',
      {
        prompt: 'In Wang et al. (2018), why does mutating Arg -> Lys (R->K) in FUS/DDX4 sharply raise c_sat?',
        options: [
          'Arg forms stronger planar cation-pi + H-bond networks with Tyr than Lys (~2.6x)',
          'Lys is larger than Arg and blocks beta-sheet zippers',
          'Arg is negatively charged at pH 7.4',
        ],
        correctIdx: 0,
        explain: 'Arg guanidinium engages Tyr/Trp/Phe via both cation-pi and bidentate H-bonding (u_catpi weight 1.00 vs 0.38 for Lys).',
      },
    ],
    [
      'q_kappa',
      {
        prompt: 'How do Das & Pappu sv1 (EKEK)25 (kappa ~ 0.0009) and sv30 E25K25 (kappa = 1.0) differ physically?',
        options: [
          'sv30 segregates charges into diblocks, driving hairpin collapse & strong electrostatic coacervation',
          'sv1 has higher net charge NCPR than sv30',
          'sv30 lacks any aromatic residues so kappa = 0',
        ],
        correctIdx: 0,
        explain: 'Both have identical FCR=1.0 and NCPR=0, but high kappa (blocky charge) increases blob variance delta and promotes phase separation.',
      },
    ],
    [
      'q_coreshell',
      {
        prompt: 'In Feric et al. (2016) 3-phase nucleolar layering, when does scaffold A sit as a core inside shell B?',
        options: [
          'When spreading coefficient S_B = gamma_AC - (gamma_AB + gamma_BC) > 0',
          'When gamma_AB = 0 so A and B co-mix completely',
          'When all three spreading coefficients S_A, S_B, S_C are negative',
        ],
        correctIdx: 0,
        explain: 'Engulfment minimizes total interfacial free energy when B wets the A-solvent interface (gamma_AC > gamma_AB + gamma_BC, so S_B > 0).',
      },
    ],
    [
      'q_disagg',
      {
        prompt: 'Which disaggregase / chaperone mechanism directly threads cross-beta fibrils via 6 A spiral Tyr pore-loops?',
        options: [
          'Hsp104 / ClpB AAA+ hexamer (~32 pN)',
          '1,6-Hexanediol aliphatic wash',
          'sHsp holdase shell alone (0 pN)',
        ],
        correctIdx: 0,
        explain: 'Mogk et al. (2018) show Hsp104/ClpB couples ATP hydrolysis to 6 A Tyr pore-loop threading (~32 pN), whereas Hsp70+DNAJB1+Hsp110 pulls entropically (~15 pN).',
      },
    ],
  ];

  function getDataset() {
    return E.getBundle() || {};
  }

  function getConstructList() {
    return E.getConstructs();
  }

  function normalizeConstructFields(c) {
    const pdbList = c.pdbIds || c.pdb_ids;
    const docList = c.docIds || c.doc_ids;
    return {
      id: c.id,
      name: c.name || c.title || c.id,
      family: c.family || c.group || c.category || 'Curated LLPS Construct',
      uniprot: c.uniprot || c.uniprotId || c.uniprot_id || 'P35637',
      geneSymbol: c.geneSymbol || c.gene_symbol || '',
      alphagenomeUrl: c.alphagenomeUrl || c.alphagenome_url || '',
      pdbIds: Array.isArray(pdbList) ? pdbList : (c.pdb ? [c.pdb] : []),
      docIds: Array.isArray(docList) ? docList : (c.docId ? [c.docId] : ['DOC-02']),
      linkedLlpsId: c.linkedLlpsId || c.linked_llps_id || 'TAU_2N4R',
      linkedStructureId: c.linkedStructureId || c.linked_structure_id || '8AW3',
      mutationTag: c.mutationTag || c.mutation_tag || c.mutation || 'WT',
      sequence: c.sequence || c.seq || '',
      description: c.description || c.biology || 'Sequence-level LLPS grammar construct from curated corpus.',
    };
  }

  function populateSelectors() {
    const rawList = getConstructList().map(normalizeConstructFields);
    const famSel = get('family-filter');
    const families = ['ALL', ...Array.from(new Set(rawList.map(c => c.family)))];
    if (famSel) {
      famSel.replaceChildren();
      families.forEach(f => {
        const o = document.createElement('option');
        o.value = f;
        o.textContent = f === 'ALL' ? `All families (${rawList.length})` : f;
        famSel.appendChild(o);
      });
    }

    const partnerSel = get('partner-select');
    if (partnerSel) {
      partnerSel.replaceChildren();
      const preferred = ['NPM1_WT', 'FIB1_WT', 'FUS_LCD_WT', 'TAU_2N4R', 'DDX4_NTERM', 'TDP43_LCD', 'DAS_SV30'];
      const seen = new Set();
      const ordered = [];
      preferred.forEach(pid => {
        const hit = rawList.find(x => x.id === pid);
        if (hit && !seen.has(hit.id)) { seen.add(hit.id); ordered.push(hit); }
      });
      rawList.slice(0, 30).forEach(x => {
        if (!seen.has(x.id)) { seen.add(x.id); ordered.push(x); }
      });
      ordered.forEach(c => {
        const o = document.createElement('option');
        o.value = c.id;
        o.textContent = `${c.name} (${c.sequence.length} aa)`;
        partnerSel.appendChild(o);
      });
      partnerSel.value = ordered.some(x => x.id === state.partnerId) ? state.partnerId : ordered[0].id;
      state.partnerId = partnerSel.value;
    }

    const protSel = get('proteostasis-select');
    if (protSel) {
      protSel.replaceChildren();
      Object.values(E.PROTEOSTASIS_MODES).forEach(p => {
        const o = document.createElement('option');
        o.value = p.id;
        o.textContent = p.label;
        protSel.appendChild(o);
      });
      protSel.value = state.proteostasis;
    }

    refreshConstructSelect();
  }

  function filteredConstructs() {
    const q = (get('construct-search')?.value || '').trim().toLowerCase();
    const fam = get('family-filter')?.value || 'ALL';
    return getConstructList().map(normalizeConstructFields).filter(c => {
      if (fam !== 'ALL' && c.family !== fam) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q)
        || c.name.toLowerCase().includes(q)
        || c.uniprot.toLowerCase().includes(q)
        || c.family.toLowerCase().includes(q)
        || (c.mutationTag && c.mutationTag.toLowerCase().includes(q))
      );
    });
  }

  function refreshConstructSelect() {
    const sel = get('construct-select');
    if (!sel) return;
    const list = filteredConstructs();
    const countLbl = get('construct-count-label');
    if (countLbl) countLbl.textContent = String(list.length);
    sel.replaceChildren();
    if (!list.length) {
      const o = document.createElement('option');
      o.value = state.constructId;
      o.textContent = 'No matching constructs';
      sel.appendChild(o);
      return;
    }
    const groups = new Map();
    list.forEach(c => {
      if (!groups.has(c.family)) {
        const og = document.createElement('optgroup');
        og.label = c.family;
        groups.set(c.family, og);
        sel.appendChild(og);
      }
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.name} · ${c.sequence.length} aa (${c.uniprot})`;
      groups.get(c.family).appendChild(o);
    });
    if (list.some(c => c.id === state.constructId)) {
      sel.value = state.constructId;
    } else {
      state.constructId = list[0].id;
      sel.value = state.constructId;
    }
  }

  function audienceText(exp, stu, res) {
    if (state.audience === 'explorer') return exp;
    if (state.audience === 'researcher') return res;
    return stu;
  }

  function renderConstructSummary(constructOpt) {
    const c = constructOpt || state.lastResult?.construct || normalizeConstructFields(E.getConstructById(state.constructId));
    const qEl = get('construct-question');
    if (!qEl || !c) return;
    const pdbTxt = c.pdbIds.length ? ` · PDB ${c.pdbIds.join('/')}` : '';
    qEl.textContent = audienceText(
      `Concept (${c.family}): explore how sticky residues pull chains into liquid droplets and how partners or chaperones reshape them.`,
      `Provenance: ${c.docIds.join(', ')} · Mutation tag: ${c.mutationTag} · Linked 3D/FRAP: ${c.linkedLlpsId}`,
      `Calibration & Provenance: ${c.docIds.join(', ')} · UniProt ${c.uniprot}${pdbTxt} · Tag ${c.mutationTag} · Linked 3D/FRAP: ${c.linkedLlpsId}`
    );
  }

  function loadConstruct(id) {
    const c = normalizeConstructFields(E.getConstructById(id));
    state.constructId = c.id;
    state.selectedResidue = 1;
    const seqBox = get('seq-input');
    if (seqBox) seqBox.value = c.sequence;
    const titleEl = get('construct-title');
    if (titleEl) titleEl.textContent = c.name;
    const descEl = get('construct-desc');
    if (descEl) descEl.textContent = c.description;
    renderConstructSummary(c);
    const chipEl = get('construct-chip');
    if (chipEl) {
      const pdbTxt = c.pdbIds.length ? ` · PDB ${c.pdbIds.join('/')}` : '';
      chipEl.textContent = `UniProt ${c.uniprot}${pdbTxt} · ${c.sequence.length} aa`;
    }
    const linksEl = get('construct-links');
    if (linksEl) {
      linksEl.replaceChildren();
      const a1 = document.createElement('a');
      a1.href = `llps.html?construct=${encodeURIComponent(c.linkedLlpsId)}`;
      a1.textContent = `3D/FRAP (${c.linkedLlpsId})`;
      const a2 = document.createElement('a');
      a2.href = `structure.html?protein=${encodeURIComponent(c.linkedStructureId)}`;
      a2.textContent = `Structure (${c.linkedStructureId})`;
      linksEl.append(a1, ' · ', a2);
      if (c.alphagenomeUrl) {
        const a3 = document.createElement('a');
        a3.href = c.alphagenomeUrl;
        a3.target = '_blank';
        a3.rel = 'noopener noreferrer';
        a3.textContent = `AlphaGenome Atlas (${c.geneSymbol || c.uniprot})`;
        linksEl.append(' · ', a3);
      }
    }
    const link3d = get('link-llps-3d');
    if (link3d) link3d.href = `llps.html?construct=${encodeURIComponent(c.linkedLlpsId)}`;
    const linkSt = get('link-structure');
    if (linkSt) linkSt.href = `structure.html?protein=${encodeURIComponent(c.linkedStructureId)}`;
    if (get('lookup-uniprot') && !c.uniprot.startsWith('SYNTH')) {
      get('lookup-uniprot').value = c.uniprot.split('-')[0];
    }
    if (get('lookup-pdb') && c.pdbIds.length) {
      get('lookup-pdb').value = c.pdbIds[0];
    }
    recomputeAll();
  }

  function readEnvFromUI() {
    state.env.tempC = Number(get('env-temp')?.value ?? 22);
    state.env.saltMM = Number(get('env-nacl')?.value ?? 150);
    state.env.pH = Number(get('env-ph')?.value ?? 7.4);
    state.env.rnaRatio = Number(get('env-rna')?.value ?? 0.2);
    state.env.atpMm = Number(get('env-atp')?.value ?? 0.0);
    state.env.hexPct = Number(get('env-hex')?.value ?? 0.0);
    state.env.rosPct = Number(get('env-ros')?.value ?? 0);
    state.env.c0UM = Number(get('env-c0')?.value ?? 5.0);
    state.partnerId = get('partner-select')?.value || state.partnerId;
    state.proteostasis = get('proteostasis-select')?.value || 'none';
    state.clientKey = get('client-select')?.value || 'RNA_POLII_CTD';

    UI.setText('env-temp-out', `${state.env.tempC} °C`);
    UI.setText('env-nacl-out', `${state.env.saltMM} mM`);
    UI.setText('env-ph-out', state.env.pH.toFixed(1));
    UI.setText('env-rna-out', state.env.rnaRatio.toFixed(2));
    UI.setText('env-atp-out', `${state.env.atpMm.toFixed(1)} mM`);
    UI.setText('env-hex-out', `${state.env.hexPct.toFixed(1)} %`);
    UI.setText('env-ros-out', `${state.env.rosPct} %`);
    UI.setText('env-c0-out', `${state.env.c0UM.toFixed(1)} μM`);
  }

  function recomputeAll() {
    readEnvFromUI();
    const rawSeq = get('seq-input')?.value || '';
    const construct = normalizeConstructFields(E.getConstructById(state.constructId));
    const partner = normalizeConstructFields(E.getConstructById(state.partnerId));

    const norm = E.normalizeSequence(rawSeq, false);
    const badge = get('seq-valid-badge');
    if (badge) {
      if (norm.length === 0) {
        badge.className = 'lg-seq-badge err';
        badge.textContent = 'Empty sequence';
      } else if (!norm.valid) {
        badge.className = 'lg-seq-badge warn';
        badge.textContent = `Cleaned ${norm.length} aa (ignored: ${norm.invalidChars.join('')})`;
      } else {
        badge.className = 'lg-seq-badge';
        badge.textContent = `Valid · ${norm.length} aa`;
      }
    }

    const activeSeq = norm.length > 0 ? norm.sequence : construct.sequence;
    const res = E.evaluateConstruct(activeSeq, {
      ph: state.env.pH,
      saltMM: state.env.saltMM,
      rnaRatio: state.env.rnaRatio,
      atpMm: state.env.atpMm,
      hexPct: state.env.hexPct,
      tempC: state.env.tempC,
      proteostasis: state.proteostasis,
      rosPct: state.env.rosPct,
      mutationTag: construct.mutationTag,
    });
    const layering = E.solvePhaseLayering(activeSeq, partner.sequence, {
      saltMM: state.env.saltMM,
      rnaRatio: state.env.rnaRatio,
      tempC: state.env.tempC,
      ph: state.env.pH,
      clientKey: state.clientKey,
    });
    const mechanism = E.simulateLlpsMechanism(activeSeq, {
      rawSeqB: partner.sequence,
      ph: state.env.pH,
      saltMM: state.env.saltMM,
      rnaRatio: state.env.rnaRatio,
      atpMm: state.env.atpMm,
      hexPct: state.env.hexPct,
      tempC: state.env.tempC,
      proteostasis: state.proteostasis,
      rosLoad: state.env.rosPct / 100.0,
      c0UM: state.env.c0UM,
      mutationTag: construct.mutationTag,
      clientKey: state.clientKey,
    });

    state.lastResult = { construct, partner, activeSeq, ...res, layering, mechanism };

    renderKpis();
    renderResidueTrack();
    renderMechanismStage();
    renderLeftPlot();
    renderRightStage();
    renderBenchmarkTable();
  }

  function renderKpis() {
    const r = state.lastResult;
    if (!r) return;
    const { metrics: m, driving: d, aging: a, layering: lay } = r;

    const csatStr = Number.isFinite(d.csat_uM) ? `${fmtNum(d.csat_uM, 2)} μM` : 'Sub-critical';
    UI.setText('kpi-csat', csatStr);
    UI.setText('kpi-csat-sub', `χ=${d.chi_eff.toFixed(3)} vs χc=${d.chi_c.toFixed(3)} · [Cd]=${fmtNum(d.cdense_uM, 0)} μM`);

    UI.setText('kpi-fcr', `${m.fcr.toFixed(3)} / ${m.ncpr_ph >= 0 ? '+' : ''}${m.ncpr_ph.toFixed(3)}`);
    UI.setText('kpi-fcr-sub', `f+=${m.f_plus.toFixed(3)} · f-=${m.f_minus.toFixed(3)} · q=${(m.ncpr_ph * m.length).toFixed(1)}`);

    UI.setText('kpi-kappa', `${m.kappa.toFixed(4)} / ${m.scd_ph.toFixed(2)}`);
    UI.setText('kpi-kappa-sub', `Das–Pappu ${m.das_pappu_region} · ${m.das_pappu_label.split('·')[1]?.trim() || m.das_pappu_region}`);

    UI.setText('kpi-omega', `${m.omega_arom.toFixed(3)} / ${m.d_uversky.toFixed(2)}`);
    UI.setText('kpi-omega-sub', `${m.is_idr ? 'IDR disordered' : 'Folded / hydrophobic'} · Arom=${m.n_aromatic}`);

    UI.setText('kpi-hyd', `${d.dG_demix_kJ.toFixed(2)} kJ/mol`);
    UI.setText('kpi-hyd-sub', `${d.thermo_mode} · ΔH=${d.dH_demix_kJ.toFixed(2)} · -TΔS=${d.minus_TdS_H2O_kJ.toFixed(2)}`);

    const verdictEl = get('kpi-regime');
    if (verdictEl) {
      verdictEl.textContent = lay.topology.replace('Concentric ', '').replace('Partial Wetting / ', '');
      verdictEl.className = 'tw-verdict ' + (a.final_state.F >= 0.45 ? 'bad' : (a.final_state.G >= 0.35 ? 'warn' : 'good'));
    }
    UI.setText('kpi-regime-sub', `48h L=${(a.final_state.L * 100).toFixed(0)}% G=${(a.final_state.G * 100).toFixed(0)}% F=${(a.final_state.F * 100).toFixed(0)}%`);
  }

  function renderResidueTrack() {
    const r = state.lastResult;
    if (!r) return;
    const { metrics: m } = r;
    const strip = get('residue-strip');
    const pills = get('motif-pills');
    const countChip = get('motif-count-chip');
    const summaryLine = get('residue-summary-line');
    if (!strip || !pills) return;

    const hitMap = new Map();
    for (const hit of m.motifs.allHits || []) {
      for (let pos = hit.start; pos <= hit.end; pos++) {
        if (!hitMap.has(pos)) hitMap.set(pos, []);
        hitMap.get(pos).push(hit);
      }
    }

    if (countChip) {
      countChip.textContent = `LARKS: ${m.motifs.larks_count} · Zippers: ${m.motifs.zipper_count} · PY-NLS: ${m.motifs.py_nls_count} · RG: ${m.motifs.rg_rgg_count}`;
    }
    if (summaryLine) {
      const c = m.clsCounts;
      summaryLine.textContent = `${m.length} aa — Arom:${c.arom} · Cat:${c.cat} · Ani:${c.ani} · Pol:${c.pol} · Spc:${c.spc} · Hyd:${c.hyd}. Click any tile or motif pill.`;
    }

    const tiles = [];
    m.residues.forEach(res => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lg-res-tile cls-${res.cls}`;
      if (hitMap.has(res.index)) btn.classList.add('has-motif');
      if (res.index === state.selectedResidue) btn.classList.add('is-selected');
      btn.textContent = res.aa;
      btn.title = `${res.name} (${res.aa}${res.index}) · ${res.clsLabel} · q=${res.qCont.toFixed(2)}`;
      btn.dataset.idx = String(res.index);
      btn.onclick = () => {
        state.selectedResidue = res.index;
        renderResidueTrack();
      };
      tiles.push(btn);
    });
    strip.replaceChildren(...tiles);

    pills.replaceChildren();
    (m.motifs.allHits || []).forEach(hit => {
      const b = document.createElement('button');
      b.type = 'button';
      const cls = hit.category === 'Steric Zipper' ? 'zipper' : (hit.category === 'LARKS' ? 'larks' : 'nls');
      b.className = `lg-motif-pill ${cls}`;
      b.textContent = `${hit.category}: ${hit.motif} (${hit.start}–${hit.end})`;
      b.onclick = () => {
        state.selectedResidue = hit.start;
        renderResidueTrack();
      };
      pills.appendChild(b);
    });

    renderResidueProfileSvg();
    const insp = get('residue-inspector');
    if (insp && m.residues.length) {
      const idx = Math.max(1, Math.min(m.residues.length, state.selectedResidue));
      const res = m.residues[idx - 1];
      const overlaps = hitMap.get(res.index) || [];
      const motifTxt = overlaps.length
        ? ` · Overlaps: ${overlaps.map(o => `${o.category} ${o.motif} (${o.start}-${o.end})`).join(', ')}`
        : ' · No steric-zipper/LARKS motif overlap';
      insp.textContent = `Residue ${res.name} (${res.aa}${res.index}) · Class: ${res.clsLabel} · q(pH ${state.env.pH.toFixed(1)}) = ${res.qCont >= 0 ? '+' : ''}${res.qCont.toFixed(3)} · KD = ${res.kd.toFixed(1)}${motifTxt}`;
    }
  }

  function renderResidueProfileSvg() {
    const svg = get('residue-profile-svg');
    const patchRow = get('sticker-patches-row');
    const r = state.lastResult;
    if (!svg || !r || !r.mechanism) return;
    const prof = r.mechanism.profile;
    const L = prof.length || 1;
    const W = 760, H = 128, padL = 44, padR = 14, padT = 28, padB = 22;
    const pw = W - padL - padR, ph = H - padT - padB;
    svg.replaceChildren();
    svgEl(svg, 'rect', { x: 0, y: 0, width: W, height: H, fill: '#fbfdfb', rx: 6 });
    const yMid = padT + ph * 0.58;
    svgEl(svg, 'line', { x1: padL, y1: yMid, x2: W - padR, y2: yMid, stroke: '#d6e3dc', 'stroke-width': 1 });

    // 1. Sliding-window local charge bars (+/-) around yMid
    const step = Math.max(1, Math.ceil(L / 180));
    for (let i = 0; i < L; i += step) {
      const x = padL + (i / Math.max(1, L - 1)) * pw;
      const q = prof.local_charge[i] || 0;
      const barH = Math.min(ph * 0.36, Math.abs(q) * ph * 0.48);
      if (barH > 0.8) {
        svgEl(svg, 'rect', {
          x: x - 1.5,
          y: q >= 0 ? yMid - barH : yMid,
          width: Math.max(2.2, pw / Math.max(20, L / step) - 0.5),
          height: barH,
          fill: q >= 0 ? 'rgba(37, 99, 235, 0.32)' : 'rgba(220, 38, 38, 0.32)',
        });
      }
    }

    // 2. Sticker density curve (teal) and LSPT nucleation risk curve (crimson)
    const ptsSticker = [];
    const ptsRisk = [];
    for (let i = 0; i < L; i += step) {
      const x = padL + (i / Math.max(1, L - 1)) * pw;
      const ys = padT + ph - (prof.local_sticker_density[i] || 0) * ph;
      const yr = padT + ph - (prof.lspt_nucleation_risk[i] || 0) * ph;
      ptsSticker.push(`${x.toFixed(1)},${ys.toFixed(1)}`);
      ptsRisk.push(`${x.toFixed(1)},${yr.toFixed(1)}`);
    }
    if (ptsSticker.length >= 2) {
      svgEl(svg, 'polyline', { fill: 'none', stroke: '#0f766e', 'stroke-width': 2.0, points: ptsSticker.join(' ') });
      svgEl(svg, 'polyline', { fill: 'none', stroke: '#e11d48', 'stroke-width': 1.5, 'stroke-dasharray': '4,3', points: ptsRisk.join(' ') });
    }

    // Selected residue marker
    const selIdx = Math.max(1, Math.min(L, state.selectedResidue)) - 1;
    const selX = padL + (selIdx / Math.max(1, L - 1)) * pw;
    const selY = padT + ph - (prof.local_sticker_density[selIdx] || 0) * ph;
    svgEl(svg, 'line', { x1: selX, y1: padT, x2: selX, y2: padT + ph, stroke: '#f59e0b', 'stroke-width': 1.4 });
    svgEl(svg, 'circle', { cx: selX, cy: selY, r: 4.2, fill: '#f59e0b', stroke: '#0f172a', 'stroke-width': 1.1 });

    svgEl(svg, 'text', { x: padL, y: 11, fill: '#0f766e', 'font-size': 10, 'font-weight': 700 },
      `Sticker Profile (teal) · Charge Blocks (± blue/red) · LSPT Zippers (crimson dashed) · Valence f_eff=${prof.sticker_valence.toFixed(1)} · p_c=${prof.percolation_pc.toFixed(3)}`);
    svgEl(svg, 'text', { x: 8, y: padT + 8, fill: '#475569', 'font-size': 9.2 }, '1.0');
    svgEl(svg, 'text', { x: 8, y: padT + ph, fill: '#475569', 'font-size': 9.2 }, '0.0');
    svgEl(svg, 'text', { x: padL, y: H - 5, fill: '#475569', 'font-size': 9.2 }, 'N-term (1)');
    svgEl(svg, 'text', { x: W - padR, y: H - 5, 'text-anchor': 'end', fill: '#475569', 'font-size': 9.2 }, `C-term (${L})`);

    if (patchRow) {
      patchRow.replaceChildren();
      const patches = prof.sticker_patches || [];
      if (patches.length) {
        patches.slice(0, 8).forEach(p => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lg-patch-chip';
          btn.textContent = `${p.start}–${p.end} ${p.dominant_driver} (u=${p.peak_sticker.toFixed(2)})`;
          btn.onclick = () => {
            state.selectedResidue = p.start;
            renderResidueTrack();
          };
          patchRow.appendChild(btn);
        });
      }
    }
  }

  function renderCellGemmaCoupling(r) {
    const cgEl = get('cg-llps-readout');
    const cgLink = get('link-cellgemma');
    const llpsLink = get('link-llps-3d');
    const CG = typeof window !== 'undefined' ? window.CellGemmaEngine : null;
    if (!CG || !r) return '';

    const prot = String(state.proteostasis || 'none').toLowerCase();
    const cId = String(r.construct?.id || '').toUpperCase();
    const list = CG.PERTURBATIONS || [];
    const findBy = rx => list.find(p => rx.test(`${p.id} ${p.name || ''}`))?.id;

    let pertId = 'heatshock_dnajb1_oe';
    if (prot === 'lipoamide') pertId = 'lipoamide_sg_rescue';
    else if (prot === 'kapbeta2') pertId = 'fus_tardbp_kd_vcc';
    else if (prot === 'polyp' || Number(state.env?.rosPct || 0) >= 25) {
      pertId = findBy(/hocl|oxid|ros|arsenite/i) || 'lipoamide_sg_rescue';
    } else if (cId.includes('ERN1')) {
      pertId = findBy(/bip|ire1|upr/i) || pertId;
    } else if (cId.includes('NPM1')) {
      pertId = 'actd_nucleolar_shutoff';
    } else if (prot === 'hsp70_hsp110' || prot === 'hsp70_hsp104' || prot === 'shsp') {
      pertId = 'heatshock_dnajb1_oe';
    }

    const sim = CG.simulatePerturbation({ perturbationId: pertId, matchAssay: true, modelMode: 'cellgemma' });
    const toks = (sim.residualTokens || []).slice(0, 4).join(' ');
    const regime = sim.llpsImpact?.regime || sim.perturbation.shortName;
    if (cgLink) cgLink.href = `cellgemma.html?pert=${encodeURIComponent(sim.perturbation.id)}`;
    if (llpsLink && llpsLink.href) {
      const baseHref = llpsLink.getAttribute('href').split('&pert=')[0];
      llpsLink.setAttribute('href', `${baseHref}&pert=${encodeURIComponent(sim.perturbation.id)}&proteostasis=${encodeURIComponent(prot)}`);
    }
    const summaryText = `CellGemma E4B (${sim.decoder.name}) · ${sim.perturbation.shortName} · Pearson Δ r=${sim.pearsonDelta.toFixed(3)} · Tokens: ${toks} → ${regime}`;
    if (cgEl) cgEl.textContent = summaryText;
    return `<p style="margin:6px 0 0;font-size:11.5px;color:#0d4b3f;font-weight:600">CellGemma E4B (r=${sim.pearsonDelta.toFixed(3)} · ${esc(toks)}) → ${esc(regime)}</p>`;
  }

  function renderMechanismStage() {
    const r = state.lastResult;
    const cvs = get('mechanism-canvas');
    const detailEl = get('mech-stage-detail');
    const chipEl = get('mech-percolation-chip');
    const sumEl = get('mech-summary-line');
    if (!r || !r.mechanism || !cvs) return;
    const mech = r.mechanism;
    const step = Math.max(1, Math.min(5, state.mechStep || 3));
    const stObj = mech.stages[step - 1] || mech.stages[0];

    document.querySelectorAll('[data-mech-step]').forEach(btn => {
      btn.setAttribute('aria-selected', String(Number(btn.dataset.mechStep) === step));
    });
    if (chipEl) {
      chipEl.textContent = `${mech.percolated ? 'Percolated' : 'Sub-Percolated'} · p=${mech.p_bond.toFixed(3)} vs p_c=${mech.profile.percolation_pc.toFixed(3)}`;
    }
    if (sumEl) {
      sumEl.textContent = audienceText(
        `Stage ${step}/5 (${stObj.phase_state}): see how sticky amino acids pull protein chains out of water into layered droplets.`,
        `Stage ${step}/5 (${stObj.title}): ${stObj.phase_state} · ${mech.demix_regime}.`,
        `Stage ${step}/5 · ${stObj.summary}`
      );
    }
    if (detailEl) {
      const mPairs = Object.entries(stObj.metrics || {}).map(([k, v]) => `<div><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
      const stageNotes = [
        'Weak polyampholyte / polyelectrolyte chains remain hydrated by tetrahedral solvent cages (Rg/R_coil sets hydrophobic & sticker exposure).',
        'Planar Arg–Tyr cation–pi, Tyr–Tyr pi–pi, and opposite-charge block bridges form while expelling ordered water (-T*DeltaS < 0).',
        'Once chi_eff > chi_c and [C0] > c_sat, sticker bond density crosses Rubinstein–Semenov p_c to nucleate or spinodally demix droplets.',
        'Dissimilar scaffolds minimize total interfacial energy when S_B = gamma_AC - (gamma_AB + gamma_BC) > 0, wrapping core A inside dynamic shell B.',
        'LARKS/steric-zipper motifs slow chain exchange into viscoelastic gels/cross-beta fibrils unless ATP chaperones (15–32 pN) extract monomers.',
      ];
      const cgHtml = renderCellGemmaCoupling(r);
      detailEl.innerHTML = `
        <div>
          <span class="tw-pane-tag" style="background:#0d4b3f;color:#fff;margin-bottom:6px;display:inline-block">STAGE ${step} / 5 · ${esc(stObj.phase_state)}</span>
          <h3 style="margin:4px 0 6px;font-size:15px;color:#0e372d">${esc(stObj.title)}</h3>
          <p style="margin:0 0 6px">${esc(stObj.summary)}</p>
          <p style="margin:0;font-size:12px;color:#3d5e54">${esc(stageNotes[step - 1])}</p>
          ${cgHtml}
        </div>
        <div class="lg-mech-kv">${mPairs}</div>
      `;
    }

    // Draw synchronized 5-stage molecular canvas using safe Canvas2D primitives
    const ctx = cvs.getContext('2d');
    const W = cvs.width || 680, H = cvs.height || 250;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W * 0.35, H * 0.48, 20, W * 0.5, H * 0.5, W * 0.72);
    bg.addColorStop(0, '#0c2934');
    bg.addColorStop(1, '#041117');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle 5-column pipeline header boxes at top
    const colW = (W - 24) / 5;
    for (let s = 1; s <= 5; s++) {
      const bx = 12 + (s - 1) * colW;
      ctx.fillStyle = s === step ? 'rgba(45, 212, 191, 0.24)' : 'rgba(15, 45, 56, 0.65)';
      ctx.fillRect(bx + 2, 8, colW - 4, 24);
      ctx.fillStyle = s === step ? '#5ce1e6' : '#8cbab2';
      ctx.font = s === step ? 'bold 11px monospace' : '10.5px monospace';
      ctx.fillText(`S${s}: ${['Hydr', 'Bridge', 'Demix', 'Layer', 'LSPT'][s - 1]}`, bx + 10, 24);
    }

    // Active stage zoomed molecular mechanics on left/center (x=28..420, y=46..235)
    const cx = 215, cy = 144;
    const seqSample = (r.activeSeq || 'SYGQ').slice(0, 24);
    const drawChain = (x0, y0, len, amp, freq, isCondensed) => {
      ctx.strokeStyle = isCondensed ? '#94a3b8' : '#64748b';
      ctx.lineWidth = isCondensed ? 2.2 : 1.8;
      ctx.beginPath();
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const px = x0 - len * 0.5 + (i / 14) * len;
        const py = y0 + Math.sin(i * freq + amp) * (isCondensed ? 16 : 9);
        pts.push([px, py]);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      pts.forEach(([px, py], idx) => {
        const aa = seqSample[idx % seqSample.length];
        const isArom = aa === 'Y' || aa === 'F' || aa === 'W';
        const isCat = aa === 'R' || aa === 'K';
        const isAni = aa === 'D' || aa === 'E';
        ctx.fillStyle = isArom ? '#facc15' : (isCat ? '#38bdf8' : (isAni ? '#fb7185' : '#94a3b8'));
        ctx.beginPath();
        ctx.arc(px, py, isArom || isCat || isAni ? 4.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      });
      return pts;
    };

    if (step === 1) {
      const p1 = drawChain(cx, cy - 16, 260, 0.2, 0.7, false);
      // Structured tetrahedral water shells haloing chain
      p1.forEach(([px, py], i) => {
        if (i % 2 === 0) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(px, py - 14, 5, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(px, py + 14, 5, 0, Math.PI * 2); ctx.stroke();
        }
      });
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(`Hydrated Monomer · Rg/Rcoil=${mech.rg_over_rcoil.toFixed(2)} · Cage H2O=${mech.water_shell_pct.toFixed(0)}%`, 32, H - 18);
    } else if (step === 2) {
      const pTop = drawChain(cx, cy - 30, 230, 0.4, 1.3, true);
      const pBot = drawChain(cx, cy + 22, 230, 2.2, 1.3, true);
      // Cation-pi & pi-pi dashed sticker bridges + released free water droplets outward
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.0;
      for (let i = 2; i <= 12; i += 3) {
        ctx.beginPath(); ctx.moveTo(pTop[i][0], pTop[i][1]); ctx.lineTo(pBot[i][0], pBot[i][1]); ctx.stroke();
      }
      ctx.fillStyle = '#38bdf8';
      [[52, 74], [362, 68], [58, 210], [372, 206], [210, 56]].forEach(([wx, wy]) => {
        ctx.beginPath(); ctx.arc(wx, wy, 5.2, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(`Sticker Bridges (R-Y, Y-Y) + Water Expulsion (-T*dS=${r.driving.minus_TdS_H2O_kJ.toFixed(2)} kJ/mol)`, 32, H - 18);
    } else if (step === 3) {
      const dg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 78);
      dg.addColorStop(0, mech.percolated ? '#2dd4bf' : '#64748b');
      dg.addColorStop(1, 'rgba(13, 84, 96, 0.25)');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(cx, cy, 76, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5ce1e6'; ctx.lineWidth = 2.4; ctx.stroke();
      drawChain(cx, cy - 18, 108, 0.6, 1.6, true);
      drawChain(cx, cy + 16, 108, 2.0, 1.6, true);
      // Dilute monomer escape equilibrium arrow
      drawChain(78, 140, 56, 0.1, 0.8, false);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(`${mech.demix_regime} (${r.driving.enrichment.toFixed(1)}x enrich)`, 32, H - 18);
    } else if (step === 4) {
      // Nested Core-Shell topology driven by S_A / S_B
      const lay = r.layering;
      const shellR = 78, coreR = 42;
      if (lay.topology.includes('Janus')) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
        ctx.beginPath(); ctx.arc(cx - 28, cy, 56, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = 'rgba(45, 212, 191, 0.42)';
        ctx.beginPath(); ctx.arc(cx + 28, cy, 56, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 2.2; ctx.stroke();
      } else {
        ctx.fillStyle = lay.S_B > 0 ? 'rgba(45, 212, 191, 0.28)' : 'rgba(245, 158, 11, 0.28)';
        ctx.beginPath(); ctx.arc(cx, cy, shellR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = lay.S_B > 0 ? '#2dd4bf' : '#fbbf24'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = lay.S_B > 0 ? 'rgba(245, 158, 11, 0.72)' : 'rgba(45, 212, 191, 0.72)';
        ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.0; ctx.stroke();
      }
      ctx.fillStyle = '#34d399';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const cr = lay.client_kp > 2 ? 22 : 60;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#99f6e4';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(`${lay.topology} · S_B=${lay.S_B.toFixed(2)} · Client Kp=${lay.client_kp.toFixed(2)}`, 32, H - 18);
    } else {
      // Stage 5: Cross-beta steric zipper arrest + chaperone disaggregase
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.2;
      for (let row = -3; row <= 3; row++) {
        ctx.beginPath();
        ctx.moveTo(cx - 56, cy + row * 12);
        ctx.lineTo(cx + 56, cy + row * 12);
        ctx.stroke();
      }
      if (r.aging.chaperone_force_pN > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(cx + 78, cy - 10, 16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 78, cy + 16, 13, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 11.5px monospace';
      ctx.fillText(`${r.aging.aging_regime} · F48=${(r.aging.final_state.F * 100).toFixed(0)}% · Pull ${r.aging.chaperone_force_pN.toFixed(0)} pN`, 32, H - 18);
    }

    // Right column on mechanism canvas: quantitative bar telemetry
    const rx = 435;
    ctx.fillStyle = '#e2f6f0';
    ctx.font = 'bold 11.5px monospace';
    ctx.fillText('Live Energetic & State Bars', rx, 56);
    const bars = [
      ['Cat-pi', Math.min(1, r.driving.u_catpi / 2.5), '#38bdf8', `${r.driving.u_catpi.toFixed(2)}`],
      ['Pi-pi', Math.min(1, r.driving.u_pipi / 2.5), '#facc15', `${r.driving.u_pipi.toFixed(2)}`],
      ['p_bond', mech.p_bond, '#2dd4bf', `${mech.p_bond.toFixed(3)}`],
      ['F(48h)', r.aging.final_state.F, '#fb7185', `${(r.aging.final_state.F * 100).toFixed(0)}%`],
    ];
    bars.forEach(([lbl, frac, col, valStr], i) => {
      const yy = 74 + i * 38;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px monospace';
      ctx.fillText(`${lbl}: ${valStr}`, rx, yy);
      ctx.fillStyle = '#12333e';
      ctx.fillRect(rx, yy + 6, 215, 11);
      ctx.fillStyle = col;
      ctx.fillRect(rx, yy + 6, Math.max(4, Math.min(215, frac * 215)), 11);
    });
  }

  function renderLeftPlot() {
    const svg = get('left-svg');
    const r = state.lastResult;
    if (!svg || !r) return;
    svg.replaceChildren();
    const pal = UI.palette(state.cbMode);
    const { metrics: m, driving: d } = r;

    const bg = svgEl(svg, 'rect', { x: 0, y: 0, width: 580, height: 320, fill: '#fbfdfb', rx: 8 });
    void bg;

    if (state.leftTab === 'daspappu') {
      UI.setText('left-plot-title', 'Das–Pappu (2013) R1–R5 Charge Diagram & κ vs Ω_arom');
      // Left panel: f+ vs f- triangle (x: 45..265, y: 35..265)
      const x0 = 45, y0 = 265, w = 220, h = 220;
      const sx = fp => x0 + fp * w;
      const sy = fn => y0 - fn * h;

      // Triangle boundary f+ + f- <= 1
      svgEl(svg, 'polygon', {
        points: `${sx(0)},${sy(0)} ${sx(1)},${sy(0)} ${sx(0)},${sy(1)}`,
        fill: '#f1f6f3', stroke: pal.axis, 'stroke-width': 1.2,
      });
      // R1 (f+ + f- < 0.25)
      svgEl(svg, 'polygon', {
        points: `${sx(0)},${sy(0)} ${sx(0.25)},${sy(0)} ${sx(0)},${sy(0.25)}`,
        fill: '#d1fae5', opacity: 0.78, stroke: '#059669', 'stroke-width': 1,
        'data-tip': '<b>R1 · Weak Polyampholyte</b><br>FCR &lt; 0.25: Globules / IDPs (FUS LCD, Tau).',
      });
      // R2 (0.25 <= FCR <= 0.35)
      svgEl(svg, 'polygon', {
        points: `${sx(0.25)},${sy(0)} ${sx(0.35)},${sy(0)} ${sx(0)},${sy(0.35)} ${sx(0)},${sy(0.25)}`,
        fill: '#fef3c7', opacity: 0.78, stroke: '#d97706', 'stroke-width': 1,
        'data-tip': '<b>R2 · Janus / Context Boundary</b><br>0.25 &le; FCR &le; 0.35.',
      });
      // R5 (NCPR > 0.35)
      svgEl(svg, 'polygon', {
        points: `${sx(0.35)},${sy(0)} ${sx(1)},${sy(0)} ${sx(0.675)},${sy(0.325)}`,
        fill: '#dbeafe', opacity: 0.75, stroke: '#2563eb', 'stroke-width': 1,
        'data-tip': '<b>R5 · Polyelectrolyte (+)</b><br>NCPR &gt; +0.35 (swollen coils).',
      });
      // R4 (NCPR < -0.35)
      svgEl(svg, 'polygon', {
        points: `${sx(0)},${sy(0.35)} ${sx(0)},${sy(1)} ${sx(0.325)},${sy(0.675)}`,
        fill: '#fee2e2', opacity: 0.75, stroke: '#dc2626', 'stroke-width': 1,
        'data-tip': '<b>R4 · Polyelectrolyte (-)</b><br>NCPR &lt; -0.35 (swollen coils).',
      });
      // R3 (FCR > 0.35, |NCPR| <= 0.35)
      svgEl(svg, 'polygon', {
        points: `${sx(0.35)},${sy(0)} ${sx(0.675)},${sy(0.325)} ${sx(0.325)},${sy(0.675)} ${sx(0)},${sy(0.35)}`,
        fill: '#ede9fe', opacity: 0.72, stroke: '#7c3aed', 'stroke-width': 1,
        'data-tip': '<b>R3 · Strong Polyampholyte</b><br>FCR &gt; 0.35, |NCPR| &le; 0.35 (kappa-governed).',
      });

      // Labels for regions
      [
        ['R1', 0.07, 0.06, '#065f46'],
        ['R2', 0.14, 0.16, '#92400e'],
        ['R3', 0.30, 0.32, '#5b21b6'],
        ['R5(+)', 0.62, 0.10, '#1e40af'],
        ['R4(-)', 0.10, 0.62, '#991b1b'],
      ].forEach(([txt, fp, fn, col]) => {
        svgEl(svg, 'text', { x: sx(fp), y: sy(fn), fill: col, 'font-size': 10.5, 'font-weight': 700, 'text-anchor': 'middle' }, txt);
      });

      // Axis ticks
      svgEl(svg, 'text', { x: x0 + w / 2, y: 298, fill: pal.ink, 'font-size': 11.5, 'font-weight': 700, 'text-anchor': 'middle' }, 'f_+ (Positive fraction)');
      svgEl(svg, 'text', { x: 16, y: y0 - h / 2, fill: pal.ink, 'font-size': 11.5, 'font-weight': 700, 'text-anchor': 'middle', transform: `rotate(-90 16 ${y0 - h / 2})` }, 'f_- (Negative fraction)');

      // Current construct marker
      svgEl(svg, 'circle', {
        cx: sx(m.f_plus), cy: sy(m.f_minus), r: 6.5, fill: pal.secondary, stroke: '#ffffff', 'stroke-width': 2,
        'data-tip': `<b>${esc(r.construct.name)}</b><br>f+=${m.f_plus.toFixed(3)}, f-=${m.f_minus.toFixed(3)}<br>Region ${m.das_pappu_region}`,
      });

      // Right panel: kappa vs Omega_arom (x: 325..550, y: 45..265)
      const rx0 = 325, ry0 = 265, rw = 220, rh = 220;
      svgEl(svg, 'rect', { x: rx0, y: ry0 - rh, width: rw, height: rh, fill: '#f8fbf9', stroke: pal.axis, 'stroke-width': 1.2 });
      // Arrest danger zone (Omega_arom > 0.5)
      svgEl(svg, 'rect', { x: rx0, y: ry0 - rh, width: rw, height: rh * 0.5, fill: '#fee2e2', opacity: 0.45 });
      svgEl(svg, 'line', { x1: rx0, y1: ry0 - rh * 0.5, x2: rx0 + rw, y2: ry0 - rh * 0.5, stroke: '#dc2626', 'stroke-dasharray': '4 3', 'stroke-width': 1 });
      svgEl(svg, 'line', { x1: rx0 + rw * 0.5, y1: ry0 - rh, x2: rx0 + rw * 0.5, y2: ry0, stroke: pal.muted, 'stroke-dasharray': '4 3', 'stroke-width': 1 });

      svgEl(svg, 'text', { x: rx0 + rw - 6, y: ry0 - rh + 14, fill: '#991b1b', 'font-size': 10, 'font-weight': 700, 'text-anchor': 'end' }, 'Clustered Aromatics -> Gel/Fibril');
      svgEl(svg, 'text', { x: rx0 + rw - 6, y: ry0 - 8, fill: '#065f46', 'font-size': 10, 'font-weight': 700, 'text-anchor': 'end' }, 'Uniform Stickers -> Reversible LLPS');

      const px = rx0 + m.kappa * rw;
      const py = ry0 - m.omega_arom * rh;
      svgEl(svg, 'circle', {
        cx: px, cy: py, r: 7, fill: pal.primary, stroke: '#ffffff', 'stroke-width': 2,
        'data-tip': `<b>Patterning Coordinates</b><br>&kappa; = ${m.kappa.toFixed(4)}<br>&Omega;_arom = ${m.omega_arom.toFixed(4)}`,
      });
      svgEl(svg, 'text', { x: rx0 + rw / 2, y: 298, fill: pal.ink, 'font-size': 11.5, 'font-weight': 700, 'text-anchor': 'middle' }, 'Charge Asymmetry κ (0 → 1)');
      svgEl(svg, 'text', { x: rx0 - 14, y: ry0 - rh / 2, fill: pal.ink, 'font-size': 11.5, 'font-weight': 700, 'text-anchor': 'middle', transform: `rotate(-90 ${rx0 - 14} ${ry0 - rh / 2})` }, 'Aromatic Clustering Ω_arom');

      const leftExp = get('left-explain');
      if (leftExp) {
        leftExp.textContent = audienceText(
          `${r.construct.name} sits in charge region ${m.das_pappu_region}. Balanced charges keep chains flexible, while clustered aromatic stickers (Ω_arom=${m.omega_arom.toFixed(2)}) nudge droplets toward gels or fibrils.`,
          `${r.construct.name} maps to Das–Pappu ${m.das_pappu_region} (FCR=${m.fcr.toFixed(3)}, NCPR=${m.ncpr_discrete.toFixed(3)}), κ=${m.kappa.toFixed(4)}, and aromatic clustering Ω_arom=${m.omega_arom.toFixed(3)}.`,
          `Das & Pappu (2013) ${m.das_pappu_region} (FCR=${m.fcr.toFixed(4)}, NCPR_disc=${m.ncpr_discrete.toFixed(4)}, κ=${m.kappa.toFixed(5)} across 5/6-aa blobs) + Martin et al. (2020) cyclic Ω_arom=${m.omega_arom.toFixed(5)} (${m.n_aromatic} aromatics; gel risk above 0.50).`
        );
      }
    } else if (state.leftTab === 'forces') {
      UI.setText('left-plot-title', 'Sticker–Spacer Interaction Force Decomposition (Wang 2018 / Sawle–Ghosh)');
      const items = [
        ['Arg/Lys–Arom Cation–π', d.u_catpi, pal.primary],
        ['Tyr/Phe/Trp π–π Stacking', d.u_pipi, '#d97706'],
        ['Gln/Asn/Ser H-Bond Network', d.u_qns, '#0d9488'],
        ['Hydrophobic Aliphatic', d.u_hydrophobic, '#7c3aed'],
        ['SCD Charge Patterning', d.u_elec_pattern, '#2563eb'],
        ['Net-Charge Repulsion (NCPR²)', d.u_ncpr_penalty, '#dc2626'],
      ];
      const maxMag = Math.max(0.5, ...items.map(it => Math.abs(it[1])));
      const zeroX = 240;
      const scale = 270 / maxMag;
      svgEl(svg, 'line', { x1: zeroX, y1: 30, x2: zeroX, y2: 280, stroke: pal.axis, 'stroke-width': 1.4 });
      items.forEach(([label, val, col], idx) => {
        const y = 46 + idx * 38;
        const bw = Math.abs(val) * scale;
        const bx = val >= 0 ? zeroX : zeroX - bw;
        svgEl(svg, 'text', { x: 18, y: y + 16, fill: pal.ink, 'font-size': 11.5, 'font-weight': 650 }, label);
        svgEl(svg, 'rect', {
          x: bx, y, width: Math.max(2, bw), height: 22, rx: 4, fill: col, opacity: 0.88,
          'data-tip': `<b>${label}</b><br>Contribution = ${val.toFixed(4)} k_BT eq.`,
        });
        svgEl(svg, 'text', {
          x: val >= 0 ? bx + bw + 6 : bx - 6, y: y + 15,
          fill: pal.ink, 'font-size': 11, 'font-weight': 700,
          'text-anchor': val >= 0 ? 'start' : 'end',
        }, val.toFixed(3));
      });
      svgEl(svg, 'text', { x: 400, y: 304, fill: pal.muted, 'font-size': 11, 'text-anchor': 'middle' }, `Debye screening f_scr([NaCl]=${state.env.saltMM} mM) = ${d.f_scr.toFixed(3)} · Total Δg_drive = ${d.dg_drive_kBT.toFixed(2)} k_BT`);
      const leftExp = get('left-explain');
      if (leftExp) {
        const csatTxt = Number.isFinite(d.csat_uM) ? d.csat_uM.toFixed(2) + ' μM' : 'sub-critical';
        const csatHi = Number.isFinite(d.csat_uM) ? d.csat_uM.toFixed(3) + ' μM' : 'sub-critical';
        leftExp.textContent = audienceText(
          `Cation–π (u=${d.u_catpi.toFixed(2)}) and π–π (u=${d.u_pipi.toFixed(2)}) stickers act as molecular Velcro pulling chains into droplets; higher salt weakens charge terms and raises the concentration needed to demix (${csatTxt}).`,
          `Cation–π (u=${d.u_catpi.toFixed(3)}) and π–π (u=${d.u_pipi.toFixed(3)}) combine with Q/N/S H-bonding (${d.u_qns.toFixed(3)}) to set χ_eff=${d.chi_eff.toFixed(3)} (c_sat=${csatTxt}).`,
          `Wang et al. (2018) / Sawle & Ghosh (2015) calibration (DOC-04/DOC-02): χ_eff=${d.chi_eff.toFixed(5)} vs χ_c=${d.chi_c.toFixed(5)} (n_eff=${d.n_eff.toFixed(1)}, f_scr=${d.f_scr.toFixed(4)}), Δg_drive=${d.dg_drive_kBT.toFixed(3)} k_BT; Flory–Huggins binodal c_sat=${csatHi} (mu_residual=${d.mu_residual.toExponential(2)}).`
        );
      }
    } else if (state.leftTab === 'phase2d') {
      UI.setText('left-plot-title', '2D Phase Diagrams: Temperature T–c & Reentrant RNA Coacervation');
      // Left: T vs log10(c) (x: 55..275, y: 40..265)
      const lx = 55, ly = 265, lw = 215, lh = 220;
      svgEl(svg, 'rect', { x: lx, y: ly - lh, width: lw, height: lh, fill: '#f8fbf9', stroke: pal.axis });
      const temps = [4, 10, 16, 22, 28, 34, 40, 46, 52];
      const dilPts = [];
      const densePts = [];
      const logMap = c => {
        const lc = Math.log10(Math.max(0.05, Math.min(2000, c)));
        return lx + ((lc - Math.log10(0.05)) / (Math.log10(2000) - Math.log10(0.05))) * lw;
      };
      const tMap = t => ly - ((t - 4) / 48) * lh;
      temps.forEach(t => {
        const resT = E.computeDrivingForces(m, { ...state.env, tempC: t });
        if (resT.phase_separated) {
          dilPts.push(`${logMap(resT.csat_uM).toFixed(1)},${tMap(t).toFixed(1)}`);
          densePts.unshift(`${logMap(resT.cdense_uM).toFixed(1)},${tMap(t).toFixed(1)}`);
        }
      });
      if (dilPts.length >= 2) {
        const polyPts = [...dilPts, ...densePts].join(' ');
        svgEl(svg, 'polygon', { points: polyPts, fill: pal.primary, opacity: 0.16, stroke: pal.primary, 'stroke-width': 2 });
      } else {
        svgEl(svg, 'text', { x: lx + lw / 2, y: ly - lh / 2, fill: pal.muted, 'font-size': 10.5, 'font-weight': 650, 'text-anchor': 'middle' }, 'Sub-critical across 4–52 °C');
      }
      svgEl(svg, 'circle', {
        cx: logMap(state.env.c0UM), cy: tMap(Math.min(52, Math.max(4, state.env.tempC))), r: 5.5,
        fill: pal.secondary, stroke: '#fff', 'stroke-width': 1.8,
        'data-tip': `<b>Current State</b><br>T=${state.env.tempC} °C, C₀=${state.env.c0UM.toFixed(1)} μM`,
      });
      svgEl(svg, 'text', { x: lx + lw / 2, y: 298, fill: pal.ink, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle' }, 'log₁₀ [Protein] (0.05 → 2000 μM)');
      svgEl(svg, 'text', { x: 18, y: ly - lh / 2, fill: pal.ink, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', transform: `rotate(-90 18 ${ly - lh / 2})` }, 'Temp T (°C)');

      // Right: Reentrant RNA:Protein ratio (x: 335..555, y: 40..265)
      const rx = 335, ry = 265, rw = 215, rh = 220;
      svgEl(svg, 'rect', { x: rx, y: ry - rh, width: rw, height: rh, fill: '#f8fbf9', stroke: pal.axis });
      const rVals = [];
      for (let i = 0; i <= 30; i++) rVals.push(i * 0.1);
      const rPts = rVals.map(rv => {
        const dr = E.computeDrivingForces(m, { ...state.env, rnaRatio: rv });
        const px = rx + (rv / 3.0) * rw;
        const py = ry - ((dr.dchi_rna + 0.05) / 0.18) * rh;
        return `${px.toFixed(1)},${Math.max(ry - rh + 4, Math.min(ry - 4, py)).toFixed(1)}`;
      }).join(' ');
      const zeroY = ry - (0.05 / 0.18) * rh;
      svgEl(svg, 'line', { x1: rx, y1: zeroY, x2: rx + rw, y2: zeroY, stroke: pal.muted, 'stroke-dasharray': '4 3' });
      svgEl(svg, 'polyline', { points: rPts, fill: 'none', stroke: pal.accent, 'stroke-width': 2.5 });
      const curRx = rx + (state.env.rnaRatio / 3.0) * rw;
      const curRy = ry - ((d.dchi_rna + 0.05) / 0.18) * rh;
      svgEl(svg, 'circle', {
        cx: curRx, cy: Math.max(ry - rh + 4, Math.min(ry - 4, curRy)), r: 5.5,
        fill: pal.secondary, stroke: '#fff', 'stroke-width': 1.8,
        'data-tip': `<b>RNA:Protein = ${state.env.rnaRatio.toFixed(2)}</b><br>r* = ${d.r_star_rna.toFixed(2)}<br>${d.rna_regime}`,
      });
      svgEl(svg, 'text', { x: rx + rw / 2, y: 298, fill: pal.ink, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle' }, 'RNA : Protein Ratio (r* = ' + d.r_star_rna.toFixed(2) + ')');
      svgEl(svg, 'text', { x: rx + rw / 2, y: 34, fill: pal.accent, 'font-size': 10.5, 'font-weight': 700, 'text-anchor': 'middle' }, d.rna_regime);
      const leftExp = get('left-explain');
      if (leftExp) {
        leftExp.textContent = audienceText(
          `This construct follows a ${d.thermo_mode} temperature profile. Small amounts of RNA help bridge chains into droplets, whereas excess RNA flips the net charge and dissolves the condensate.`,
          `Thermal binodal mode: ${d.thermo_mode}. Reentrant RNA coacervation peaks near stoichiometric charge neutrality r* = ${d.r_star_rna.toFixed(2)} and dissolves via charge inversion above ~1.8 r*.`,
          `${d.thermo_mode} Flory–Huggins binodal (c_ref=580 μM, mu_residual=${d.mu_residual.toExponential(2)}, DOC-03/DOC-05) coupled to reentrant RNA coacervation (r*=${d.r_star_rna.toFixed(3)}, Δχ_RNA=${d.dchi_rna.toFixed(4)}, ${d.rna_regime}).`
        );
      }
    } else {
      UI.setText('left-plot-title', 'Ribeiro et al. (2019) Hydration Entropy ΔH vs -TΔS_H2O');
      const bars = [
        ['ΔH_demix', d.dH_demix_kJ, '#2563eb'],
        ['-T ΔS_H2O', d.minus_TdS_H2O_kJ, '#0d9488'],
        ['ΔG_demix', d.dG_demix_kJ, d.dG_demix_kJ < 0 ? pal.primary : '#dc2626'],
      ];
      const baseY = 165;
      svgEl(svg, 'line', { x1: 60, y1: baseY, x2: 530, y2: baseY, stroke: pal.axis, 'stroke-width': 1.5 });
      bars.forEach(([lbl, val, col], idx) => {
        const bx = 110 + idx * 140;
        const bh = Math.min(115, Math.abs(val) * 20);
        const by = val >= 0 ? baseY - bh : baseY;
        svgEl(svg, 'rect', {
          x: bx, y: by, width: 72, height: Math.max(3, bh), rx: 5, fill: col, opacity: 0.88,
          'data-tip': `<b>${lbl}</b><br>${val.toFixed(3)} kJ/mol`,
        });
        svgEl(svg, 'text', { x: bx + 36, y: val >= 0 ? by - 7 : by + bh + 15, fill: pal.ink, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }, `${val.toFixed(2)} kJ/mol`);
        svgEl(svg, 'text', { x: bx + 36, y: 298, fill: pal.ink, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }, lbl);
      });
      svgEl(svg, 'text', { x: 295, y: 28, fill: pal.primary, 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }, `Mode: ${d.thermo_mode} · ΔS_H2O = +${d.dS_h2o_J_molK.toFixed(2)} J/(mol·K) · T = ${state.env.tempC} °C`);
      const leftExp = get('left-explain');
      if (leftExp) {
        leftExp.textContent = audienceText(
          `Shedding ordered water molecules from protein surfaces provides an entropic boost (-TΔS_H2O = ${d.minus_TdS_H2O_kJ.toFixed(2)} kJ/mol) that helps droplets form (net ΔG = ${d.dG_demix_kJ.toFixed(2)} kJ/mol).`,
          `Hydration water release contributes -TΔS_H2O = ${d.minus_TdS_H2O_kJ.toFixed(2)} kJ/mol against enthalpic ΔH = ${d.dH_demix_kJ.toFixed(2)} kJ/mol (net ΔG = ${d.dG_demix_kJ.toFixed(2)} kJ/mol).`,
          `Ribeiro et al. (2019, Nat. Rev. Chem. 3:552, DOC-05): ${d.thermo_mode} hydration budget at T=${(273.15 + state.env.tempC).toFixed(2)} K gives ΔS_H2O=+${d.dS_h2o_J_molK.toFixed(2)} J/(mol·K), ΔH=${d.dH_demix_kJ.toFixed(3)} kJ/mol, -TΔS=${d.minus_TdS_H2O_kJ.toFixed(3)} kJ/mol, ΔG_demix=${d.dG_demix_kJ.toFixed(3)} kJ/mol.`
        );
      }
    }

    bindTooltip(svg, get('grammar-tooltip'));
  }

  function renderLayeringCanvas() {
    const cvs = get('layering-canvas');
    const r = state.lastResult;
    if (!cvs || !r) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const W = cvs.width;
    const H = cvs.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#06151a';
    ctx.fillRect(0, 0, W, H);

    const lay = r.layering;
    const cb = state.cbMode;
    const colA = cb ? '#e69f00' : '#f59e0b';
    const colB = cb ? '#0072b2' : '#2dd4bf';
    const colClient = cb ? '#cc79a7' : '#f472b6';

    // Left stage: 2D cross-section of multiphase condensate
    const cx = 148;
    const cy = 162;

    // Soft radial ambient glow
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 125);
    grad.addColorStop(0, 'rgba(45, 212, 191, 0.25)');
    grad.addColorStop(1, 'rgba(6, 21, 26, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.fill();

    if (lay.topology.includes('Concentric Core-Shell')) {
      // B outer shell, A inner core
      ctx.fillStyle = colB;
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.arc(cx, cy, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colB;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = colA;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (lay.topology.includes('Inverted Core-Shell')) {
      ctx.fillStyle = colA;
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.arc(cx, cy, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colA;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = colB;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (lay.topology.includes('Homogeneous')) {
      ctx.fillStyle = '#38bdf8';
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(cx, cy, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // Partial wetting Janus lobes
      ctx.fillStyle = colA;
      ctx.globalAlpha = 0.60;
      ctx.beginPath();
      ctx.arc(cx - 32, cy, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colA;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = colB;
      ctx.globalAlpha = 0.56;
      ctx.beginPath();
      ctx.arc(cx + 34, cy, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colB;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Client probe molecules partitioning
    ctx.fillStyle = colClient;
    for (let i = 0; i < 14; i++) {
      const ang = (i * 2.39996);
      const rad = lay.client_kp > 2 ? 12 + (i % 4) * 9 : 45 + (i % 5) * 9;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e2f6f0';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`A: ${r.construct.id}  |  B: ${r.partner.id}`, cx, 26);
    ctx.fillStyle = '#94d3cb';
    ctx.font = '11px monospace';
    ctx.fillText(`Client ${lay.clientLabel}: K_p = ${lay.client_kp.toFixed(2)}`, cx, H - 16);

    // Right side: Surface-tension triangle & Spreading Coefficients
    const rx = 310;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e4f5f0';
    ctx.font = 'bold 12.5px Inter, sans-serif';
    ctx.fillText('Interfacial Tensions (μN/m)', rx, 28);

    const gData = [
      ['γ_AC (A–Solvent)', lay.gamma_AC_uN_m, colA],
      ['γ_BC (B–Solvent)', lay.gamma_BC_uN_m, colB],
      ['γ_AB (A–B Core)', lay.gamma_AB_uN_m, '#a78bfa'],
    ];
    const maxG = Math.max(2.0, lay.gamma_AC_uN_m, lay.gamma_BC_uN_m, lay.gamma_AB_uN_m);
    gData.forEach(([lbl, val, col], idx) => {
      const y = 48 + idx * 36;
      ctx.fillStyle = '#bfd8d2';
      ctx.font = '11px monospace';
      ctx.fillText(`${lbl}: ${val.toFixed(2)}`, rx, y);
      ctx.fillStyle = '#11303a';
      ctx.fillRect(rx, y + 6, 200, 12);
      ctx.fillStyle = col;
      ctx.fillRect(rx, y + 6, Math.max(4, (val / maxG) * 196), 12);
    });

    ctx.fillStyle = '#e4f5f0';
    ctx.font = 'bold 12.5px Inter, sans-serif';
    ctx.fillText('Spreading Coefficients S_i', rx, 178);
    const sData = [
      ['S_A (A engulfs B)', lay.S_A],
      ['S_B (B engulfs A)', lay.S_B],
      ['S_C (Solvent wets)', lay.S_C],
    ];
    const zeroS = rx + 100;
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(zeroS, 192);
    ctx.lineTo(zeroS, 294);
    ctx.stroke();

    const maxAbsS = Math.max(1.5, Math.abs(lay.S_A), Math.abs(lay.S_B), Math.abs(lay.S_C));
    sData.forEach(([lbl, val], idx) => {
      const y = 196 + idx * 32;
      ctx.fillStyle = '#c8e4de';
      ctx.font = '10.5px monospace';
      ctx.fillText(`${lbl}: ${val >= 0 ? '+' : ''}${val.toFixed(2)}`, rx, y);
      const bw = Math.min(92, (Math.abs(val) / maxAbsS) * 92);
      ctx.fillStyle = val > 0 ? '#10b981' : '#f43f5e';
      ctx.fillRect(val >= 0 ? zeroS : zeroS - bw, y + 6, Math.max(3, bw), 10);
    });

    UI.setText('right-stage-tag', lay.topology);
    UI.setText(
      'right-stage-metrics',
      audienceText(
        `Droplet architecture: ${lay.topology}. Surface tensions determine whether scaffold B wraps around A as an outer shell or mixes evenly (client K_p=${lay.client_kp.toFixed(2)}).`,
        `Feric (2016) · γ_AC=${lay.gamma_AC_uN_m.toFixed(2)} · γ_BC=${lay.gamma_BC_uN_m.toFixed(2)} · γ_AB=${lay.gamma_AB_uN_m.toFixed(2)} μN/m · S_A=${lay.S_A.toFixed(2)}, S_B=${lay.S_B.toFixed(2)}, S_C=${lay.S_C.toFixed(2)}`,
        `Feric et al. (2016) / DOC-05 · γ_AC=${lay.gamma_AC_uN_m.toFixed(3)} · γ_BC=${lay.gamma_BC_uN_m.toFixed(3)} · γ_AB=${lay.gamma_AB_uN_m.toFixed(3)} μN/m · S_A=${lay.S_A.toFixed(3)}, S_B=${lay.S_B.toFixed(3)}, S_C=${lay.S_C.toFixed(3)} · ${lay.clientLabel} K_p=${lay.client_kp.toFixed(3)}`
      )
    );
  }

  function renderOdeCanvas() {
    const cvs = get('ode-canvas');
    const r = state.lastResult;
    if (!cvs || !r) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const W = cvs.width;
    const H = cvs.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#06151a';
    ctx.fillRect(0, 0, W, H);

    const a = r.aging;
    const x0 = 54, y0 = 280, pw = 456, ph = 225;
    ctx.strokeStyle = '#1e4652';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = y0 - (g / 4) * ph;
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + pw, gy);
      ctx.stroke();
      ctx.fillStyle = '#9ec5bf';
      ctx.font = '10.5px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${g * 25}%`, x0 - 8, gy + 4);
    }
    [0, 12, 24, 36, 48].forEach(t => {
      const gx = x0 + (t / 48) * pw;
      ctx.beginPath();
      ctx.moveTo(gx, y0 - ph);
      ctx.lineTo(gx, y0);
      ctx.stroke();
      ctx.fillStyle = '#9ec5bf';
      ctx.textAlign = 'center';
      ctx.fillText(`${t}h`, gx, y0 + 16);
    });

    const cb = state.cbMode;
    const series = [
      ['Liquid L(t)', a.L, cb ? '#56b4e9' : '#2dd4bf'],
      ['Gel / LARKS G(t)', a.G, cb ? '#e69f00' : '#f59e0b'],
      ['Cross-β Fibril F(t)', a.F, cb ? '#d55e00' : '#fb7185'],
    ];
    series.forEach(([, arr, col]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const px = x0 + (a.times[i] / 48.0) * pw;
        const py = y0 - arr[i] * ph;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    });

    // Legend
    series.forEach(([lbl, arr, col], idx) => {
      const lx = x0 + idx * 155;
      ctx.fillStyle = col;
      ctx.fillRect(lx, 20, 12, 12);
      ctx.fillStyle = '#e7f5f1';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${lbl}: ${(arr[arr.length - 1] * 100).toFixed(1)}%`, lx + 17, 30);
    });

    const prot = E.PROTEOSTASIS_MODES[state.proteostasis] || E.PROTEOSTASIS_MODES.none;
    UI.setText('right-stage-tag', `${a.aging_regime} · ${prot.force_pN} pN`);
    UI.setText(
      'right-stage-metrics',
      audienceText(
        `48-hour droplet fate (${prot.label}): ${(a.final_state.L * 100).toFixed(0)}% liquid, ${(a.final_state.G * 100).toFixed(0)}% gel, ${(a.final_state.F * 100).toFixed(0)}% solid fibril.`,
        `48h RK4 ODE · k_LG=${a.k_LG_per_h.toFixed(3)}/h · k_GF=${a.k_GF_per_h.toFixed(3)}/h · k_rescue=${a.k_rescue_GL_per_h.toFixed(3)}/h · k_disagg=${a.k_disagg_FG_per_h.toFixed(3)}/h · L+G+F=${a.final_state.mass_sum.toFixed(9)}`,
        `48h RK4 ODE (dt=0.25 h, mass_sum=${a.final_state.mass_sum.toFixed(9)}, DOC-09/DOC-02) · k_LG=${a.k_LG_per_h.toFixed(4)}/h · k_GF=${a.k_GF_per_h.toFixed(4)}/h · k_rescue=${a.k_rescue_GL_per_h.toFixed(4)}/h · k_disagg=${a.k_disagg_FG_per_h.toFixed(4)}/h · Force=${prot.force_pN} pN`
      )
    );
  }

  function buildPlateSvgHtml(imgId) {
    // Programmatic SVG scientific plate reconstructions for IMG-01..IMG-16 & XUE-FIG-1..7 (zero <img> tags)
    const rawId = String(imgId || 'IMG-01').trim();
    const upperId = rawId.toUpperCase();
    const xueMatch = upperId.match(/^XUE[-_\s]*FIG[-_\s]*(\d+)/);
    if (xueMatch) {
      const fNum = parseInt(xueMatch[1], 10) || 1;
      const xueLabels = {
        1: 'Monomer -> Oligomer -> Droplet -> Gel -> Fibril',
        2: 'In Vitro FRAP: Tau-GFP (210.7 uM) vs FUS-GFP',
        3: 'Super-Enhancer MED1/BRD4 & Nanog Coalescence',
        4: 'alpha-Synuclein 24h Liquid -> 48h Solid Puncta',
        5: 'Cryo-EM Fibrils: hnRNPA2 (6WQK) / hnRNPA1 (7BX7)',
        6: 'Rotor & Turn-On Sensors: AggFluor vs AggTag',
        7: 'Tau smFRET & IAPP 3w-22w Polymorphs (8AWT)',
      };
      const lbl = xueLabels[fNum] || `Xue 2025 Fig. ${fNum} Continuum`;
      return `<svg class="lg-plate-svg" viewBox="0 0 260 88" role="img" aria-label="${esc(rawId)} Xue 2025 figure plate">
        <rect width="260" height="88" fill="#06151a" rx="5"/>
        <circle cx="38" cy="48" r="11" fill="#38bdf8" opacity="0.78"/>
        <circle cx="98" cy="48" r="16" fill="#2dd4bf" opacity="0.72"/>
        <circle cx="164" cy="48" r="16" fill="#f5c451" opacity="0.72"/>
        <path d="M204,34 L244,34 M204,44 L244,44 M204,54 L244,54 M204,64 L244,64" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M52,48 L78,48 M118,48 L144,48 M184,48 L198,48" stroke="#9bd5ce" stroke-width="1.6"/>
        <text x="12" y="15" fill="#9bd5ce" font-size="8.6" font-family="monospace">${esc(rawId)} · ${esc(lbl)}</text>
        <text x="12" y="80" fill="#7dd3fc" font-size="8.2" font-family="monospace">Xue et al. (2025) Commun. Chem. 8:370</text>
      </svg>`;
    }

    const idNum = parseInt(upperId.replace(/\D+/g, ''), 10) || 1;
    if (idNum <= 3) {
      const sub = idNum === 1 ? 'Fig. 1a/b · Free IDP -> LLPS -> LSPT Funnel'
        : (idNum === 2 ? 'Fig. 5a/b · Crowding & RNA Hydration Release' : 'Fig. 6 · Thermal Unfolding & Shell Switching');
      return `<svg class="lg-plate-svg" viewBox="0 0 260 88" role="img" aria-label="${esc(rawId)} hydration energy plate">
        <rect width="260" height="88" fill="#06151a" rx="5"/>
        <path d="M18,24 Q70,68 115,52 T190,62 T242,74" fill="none" stroke="#5ce1e6" stroke-width="2.2"/>
        <circle cx="115" cy="52" r="5" fill="#f5c451"/><circle cx="215" cy="68" r="5" fill="#fb7185"/>
        <text x="12" y="15" fill="#9bd5ce" font-size="8.6" font-family="monospace">${esc(rawId)} · ${esc(sub)}</text>
        <text x="12" y="80" fill="#7dd3fc" font-size="8.2" font-family="monospace">Ribeiro 2019 · ΔS_H2O &gt; 0</text>
      </svg>`;
    }
    if (idNum <= 6) {
      const sub = idNum === 4 ? 'Fig. 1 · mIn1 Ht-REC (0.06% vs 3.00%)'
        : (idNum === 5 ? 'Fig. 2 · him-6/BLM 6.64% & Diakinesis' : 'Fig. 5 · Telomere Loss & DNA Combing');
      return `<svg class="lg-plate-svg" viewBox="0 0 260 88" role="img" aria-label="${esc(rawId)} genetic recombination plate">
        <rect width="260" height="88" fill="#06151a" rx="5"/>
        <rect x="20" y="64" width="32" height="10" fill="#2dd4bf"/><rect x="68" y="42" width="32" height="32" fill="#f5c451"/>
        <rect x="116" y="24" width="32" height="50" fill="#fb7185"/><rect x="164" y="54" width="32" height="20" fill="#38bdf8"/>
        <text x="12" y="15" fill="#9bd5ce" font-size="8.6" font-family="monospace">${esc(rawId)} · ${esc(sub)}</text>
      </svg>`;
    }
    if (idNum === 7) {
      return `<svg class="lg-plate-svg" viewBox="0 0 260 88" role="img" aria-label="IMG-07 spatial proteostasis tiers">
        <rect width="260" height="88" fill="#06151a" rx="5"/>
        <circle cx="42" cy="48" r="14" fill="#2dd4bf" opacity="0.72"/><circle cx="110" cy="48" r="18" fill="#f5c451" opacity="0.72"/>
        <circle cx="195" cy="48" r="23" fill="#fb7185" opacity="0.72"/>
        <text x="12" y="15" fill="#e2f6f0" font-size="8.4" font-family="monospace">IMG-07 · 1-15 nm -&gt; 20-200 nm -&gt; &gt;=2 um Tiers</text>
      </svg>`;
    }
    const studioSub = idNum <= 9 ? 'Studio Repo & Simulation QA'
      : (idNum <= 13 ? 'Structure Studio (8AW3 / TDH3)' : (idNum === 14 ? 'Tomography 4-Pane Cryo-ET' : 'LLPS Synchronized Pane 1-4'));
    return `<svg class="lg-plate-svg" viewBox="0 0 260 88" role="img" aria-label="${esc(rawId)} studio verification plate">
      <rect width="260" height="88" fill="#06151a" rx="5"/>
      <rect x="18" y="24" width="66" height="48" rx="4" fill="#0f3440" stroke="#2dd4bf"/>
      <rect x="96" y="24" width="66" height="48" rx="4" fill="#0f3440" stroke="#f5c451"/>
      <rect x="174" y="24" width="66" height="48" rx="4" fill="#0f3440" stroke="#fb7185"/>
      <text x="14" y="15" fill="#9bd5ce" font-size="8.5" font-family="monospace">${esc(rawId)} · ${esc(studioSub)}</text>
    </svg>`;
  }

  function renderCorpusExplorer() {
    const listEl = get('corpus-list');
    if (!listEl) return;
    const ds = getDataset();
    const hasBundle = Boolean(ds && (Array.isArray(ds.corpusDocuments) || Array.isArray(ds.constructs)));
    const kind = get('corpus-kind')?.value || 'docs';
    const q = (get('corpus-search')?.value || '').trim().toLowerCase();

    let rows = [];
    if (kind === 'docs') {
      rows = (ds.corpusDocuments || []).length ? ds.corpusDocuments : Array.from({ length: 18 }, (_, i) => ({
        id: `DOC-${String(i + 1).padStart(2, '0')}`,
        citation: `Uploaded Corpus Document DOC-${String(i + 1).padStart(2, '0')}`,
        doi: 'Offline Fallback',
        summary: 'Pre-bundled corpus document record (full metadata in LLPS_GRAMMAR_DATA).',
      }));
    } else if (kind === 'figures') {
      if ((ds.corpusFigures || []).length) {
        rows = ds.corpusFigures;
      } else {
        const imgRows = Array.from({ length: 16 }, (_, i) => ({
          id: `IMG-${String(i + 1).padStart(2, '0')}`,
          title: `Reference Figure Plate IMG-${String(i + 1).padStart(2, '0')}`,
          attribution: 'Uploaded corpus figure plate',
          summary: 'Programmatic SVG reconstruction of uploaded paper/studio plate.',
        }));
        const xueRows = Array.from({ length: 7 }, (_, i) => ({
          id: `XUE-FIG-${i + 1}`,
          title: `Xue et al. (2025) Figure ${i + 1}`,
          attribution: 'Commun. Chem. 8:370',
          summary: 'Programmatic SVG continuum / FRAP / Cryo-EM / sensor plate.',
        }));
        rows = [...imgRows, ...xueRows];
      }
    } else if (kind === 'motifs') {
      if ((ds.structuralMotifs || []).length) {
        rows = ds.structuralMotifs;
      } else {
        const hits = state.lastResult?.metrics?.motifs?.allHits || [];
        rows = hits.map((h, i) => ({
          id: `MOTIF-${i + 1}`,
          motif: h.motif,
          title: `${h.category}: ${h.motif}`,
          docId: state.constructId,
          summary: `Residues ${h.start}-${h.end} detected in active construct ${state.constructId}.`,
        }));
      }
    } else if (kind === 'modulators') {
      rows = (ds.proteostasisAndModulators || []).length
        ? ds.proteostasisAndModulators
        : Object.values(E.PROTEOSTASIS_MODES).map(p => ({
            id: p.id.toUpperCase(),
            name: p.label,
            docId: p.doc || 'DOC-09',
            mechanism: p.mechanism,
          }));
    } else {
      if ((ds.experimentalMeasurements || []).length) {
        rows = ds.experimentalMeasurements;
      } else if (state.lastResult) {
        const r = state.lastResult;
        rows = [
          {
            id: `OBS-${r.construct.id}-CSAT`,
            observable: 'Saturation Concentration c_sat',
            value: Number.isFinite(r.driving.csat_uM) ? r.driving.csat_uM.toFixed(3) : 'Sub-critical',
            unit: 'uM',
            condition: `T=${state.env.tempC} C, ${state.env.saltMM} mM NaCl, pH ${state.env.pH.toFixed(1)}`,
            source: r.construct.docIds.join(', '),
          },
          {
            id: `OBS-${r.construct.id}-DG`,
            observable: 'Hydration Demixing Free Energy ΔG_demix',
            value: r.driving.dG_demix_kJ.toFixed(3),
            unit: 'kJ/mol',
            condition: `${r.driving.thermo_mode} regime`,
            source: 'DOC-05',
          },
          {
            id: `OBS-${r.construct.id}-SB`,
            observable: 'Core-Shell Spreading Coefficient S_B',
            value: r.layering.S_B.toFixed(4),
            unit: 'uN/m',
            condition: `A=${r.construct.id}, B=${r.partner.id} (${r.layering.topology})`,
            source: 'Feric 2016',
          },
        ];
      }
    }

    const filtered = rows.filter(item => !q || JSON.stringify(item).toLowerCase().includes(q));
    const shown = filtered.slice(0, 60);

    listEl.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement('div');
      empty.className = 'lg-corpus-item';
      empty.innerHTML = `<span class="lg-corpus-tag">EMPTY</span><strong>No ${esc(kind)} records matched</strong><div>${hasBundle ? 'Clear or adjust the corpus search filter.' : 'Load studio/llps-grammar-data.js for full 1,797-record corpus synthesis.'}</div>`;
      listEl.appendChild(empty);
    } else {
      shown.forEach(item => {
        const card = document.createElement('div');
        card.className = 'lg-corpus-item';
        const idTag = item.id || item.figureId || item.imgId || item.docId || item.motifId || 'REC';
        const title = item.title || item.citation || item.name || item.motif || item.observable || idTag;
        const measText = item.value !== undefined ? `${item.value} ${item.unit ?? ''} (${item.condition ?? item.source ?? ''})`.trim() : '';
        const bodyText = item.summary || item.mechanism || item.description || item.caption || item.panels || measText;
        const meta = item.doi || item.pdbId || item.pdb || item.chemblId || item.uniprot || item.attribution || item.docId || '';
        const chemInfo = item.physchem
          ? `<div style="margin-top:4px;font-family:monospace;font-size:10.8px;color:#7ee8ef">${esc(item.physchem.formula)} · MW ${esc(item.physchem.mw_da)} Da · TPSA ${esc(item.physchem.tpsa_A2)} A² · HBD ${item.physchem.hbd}/HBA ${item.physchem.hba}</div>`
          : '';
        card.innerHTML = `<span class="lg-corpus-tag">${esc(idTag)}</span>`
          + (meta ? `<span class="lg-corpus-tag">${esc(meta)}</span>` : '')
          + `<strong>${esc(title)}</strong>`
          + `<div>${esc(bodyText)}</div>`
          + chemInfo
          + (kind === 'figures' ? buildPlateSvgHtml(idTag) : '');
        listEl.appendChild(card);
      });
    }

    UI.setText('right-stage-tag', `${filtered.length} records (${kind})`);
    UI.setText(
      'right-stage-metrics',
      audienceText(
        `Evidence Library · Showing ${shown.length} of ${filtered.length} ${kind} entries summarizing the experimental studies behind this workbench.`,
        `Corpus Synthesis Browser · Showing ${shown.length} of ${filtered.length} records (${hasBundle ? 'LLPS_GRAMMAR_DATA' : 'offline engine fallback'}).`,
        `Curated Corpus Audit (18 DOCs / 23 plates, ${hasBundle ? 'LLPS_GRAMMAR_DATA' : 'offline fallback'}) · Showing ${shown.length}/${filtered.length} ${kind} records with DOI/PDB/ChEMBL provenance.`
      )
    );
  }

  function renderRightStage() {
    const layerCvs = get('layering-canvas');
    const odeCvs = get('ode-canvas');
    const box = get('stage-canvas-box');
    const corpus = get('corpus-explorer');
    if (!layerCvs || !odeCvs || !box || !corpus) return;

    if (state.rightTab === 'layering') {
      UI.setText('right-plot-title', 'Multi-Layer Core–Shell Condensate & Interfacial Tension Triangle');
      box.hidden = false;
      corpus.hidden = true;
      layerCvs.hidden = false;
      odeCvs.hidden = true;
      renderLayeringCanvas();
    } else if (state.rightTab === 'ode') {
      UI.setText('right-plot-title', 'Aging & Proteostasis Disaggregase 48h ODE Trajectory');
      box.hidden = false;
      corpus.hidden = true;
      layerCvs.hidden = true;
      odeCvs.hidden = false;
      renderOdeCanvas();
    } else {
      UI.setText('right-plot-title', '18-Document & 16-Figure Corpus Synthesis Explorer');
      box.hidden = true;
      layerCvs.hidden = true;
      odeCvs.hidden = true;
      corpus.hidden = false;
      renderCorpusExplorer();
    }
  }

  function renderBenchmarkTable() {
    const tbody = get('grammar-table-body');
    if (!tbody) return;
    const q = (get('table-search')?.value || '').trim().toLowerCase();
    const list = getConstructList().map(normalizeConstructFields).filter(c => {
      if (!q) return true;
      return c.id.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.uniprot.toLowerCase().includes(q);
    });
    UI.setText('table-count-chip', `${list.length} rows`);

    const totalPages = Math.max(1, Math.ceil(list.length / state.tablePageSize));
    state.tablePage = Math.max(0, Math.min(totalPages - 1, state.tablePage));
    const slice = list.slice(state.tablePage * state.tablePageSize, (state.tablePage + 1) * state.tablePageSize);
    UI.setText('table-page-label', `Page ${state.tablePage + 1} / ${totalPages}`);

    tbody.replaceChildren();
    slice.forEach(c => {
      const m = E.computeSequenceMetrics(c.sequence, 7.4);
      const d = E.computeDrivingForces(m, { saltMM: 150, tempC: 22 });
      const tr = document.createElement('tr');
      if (c.id === state.constructId) tr.className = 'active-row';
      const csatTxt = Number.isFinite(d.csat_uM) ? fmtNum(d.csat_uM, 2) : 'Sub-crit';
      tr.innerHTML = `<td><strong>${esc(c.name)}</strong><br><span style="font-size:11px;color:var(--kw-muted)">${esc(c.uniprot)}</span></td>`
        + `<td>${m.length}</td>`
        + `<td>${m.fcr.toFixed(2)} / ${m.ncpr_ph >= 0 ? '+' : ''}${m.ncpr_ph.toFixed(2)}</td>`
        + `<td>${m.kappa.toFixed(3)} / ${m.omega_arom.toFixed(2)}</td>`
        + `<td>${esc(csatTxt)}</td>`
        + `<td><span class="tw-verdict ${d.phase_separated ? 'good' : 'neutral'}">${esc(m.das_pappu_region)} · ${esc(d.thermo_mode)}</span></td>`;
      tr.onclick = () => {
        if (get('construct-select')) get('construct-select').value = c.id;
        loadConstruct(c.id);
      };
      tbody.appendChild(tr);
    });
  }

  function renderCheckpoints() {
    const res = UI.renderChallenge({
      gridId: 'grammar-challenge',
      scoreId: 'grammar-score-pill',
      feedbackId: 'grammar-feedback',
      questions: CHALLENGES,
      answers: state.answers,
      prefix: 'Score',
      emptyMsg: 'Answer the 4 sequence-grammar checkpoints to validate your mechanistic intuition.',
      onAnswer: (qKey, optIdx) => {
        state.answers[qKey] = optIdx;
        renderCheckpoints();
        const hit = CHALLENGES.find(([k]) => k === qKey);
        const fb = get('grammar-feedback');
        if (hit && fb) fb.textContent = hit[1].explain;
      },
    });
    return res;
  }

  async function fetchWithTimeout(url, timeoutMs = 5000) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function setLookupStatus(msg, badgeTxt, cls = 'lg-seq-badge') {
    UI.setText('live-lookup-status', msg);
    const b = get('live-lookup-badge');
    if (b) {
      b.className = cls;
      b.textContent = badgeTxt;
    }
  }

  async function handleUniProtLookup() {
    const acc = (get('lookup-uniprot')?.value || '').trim().toUpperCase();
    if (!acc) return;
    setLookupStatus(`Querying UniProt ${acc} (5s timeout)...`, 'Querying UniProt...');
    try {
      const data = await fetchWithTimeout(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(acc)}.json`, 5000);
      const pname = data?.proteinDescription?.recommendedName?.fullName?.value || acc;
      const len = data?.sequence?.length || 0;
      setLookupStatus(`Live UniProt ${acc}: ${pname} (${len} aa) verified online.`, 'Live UniProt OK');
    } catch {
      const bundled = getConstructList().map(normalizeConstructFields).find(c => c.uniprot.toUpperCase().startsWith(acc));
      const fallbackMsg = bundled
        ? `Offline/timeout fallback: pre-bundled ${bundled.name} (${bundled.uniprot}, ${bundled.sequence.length} aa) loaded from LLPS_GRAMMAR_DATA.`
        : `Offline/timeout fallback: public UniProt unreachable; using pre-bundled LLPS_GRAMMAR_DATA (${getConstructList().length} constructs).`;
      setLookupStatus(fallbackMsg, 'Offline Fallback Ready', 'lg-seq-badge warn');
    }
  }

  async function handlePdbLookup() {
    const pdb = (get('lookup-pdb')?.value || '').trim().toUpperCase();
    if (!pdb) return;
    setLookupStatus(`Querying RCSB PDB ${pdb} (5s timeout)...`, 'Querying RCSB PDB...');
    try {
      const data = await fetchWithTimeout(`https://data.rcsb.org/rest/v1/core/entry/${encodeURIComponent(pdb)}`, 5000);
      const title = data?.struct?.title || pdb;
      const method = data?.exptl?.[0]?.method || 'Experimental';
      setLookupStatus(`Live RCSB PDB ${pdb} (${method}): ${title}`, 'Live PDB OK');
    } catch {
      const ds = getDataset();
      const motif = (ds.structuralMotifs || []).find(m => String(m.pdb || m.pdbId || '').toUpperCase() === pdb);
      const msg = motif
        ? `Offline/timeout fallback: PDB ${pdb} matched pre-bundled motif "${motif.name || motif.motif}" in LLPS_GRAMMAR_DATA.`
        : `Offline/timeout fallback: RCSB PDB ${pdb} unreachable; pre-bundled motif & structure records active.`;
      setLookupStatus(msg, 'Offline Fallback Ready', 'lg-seq-badge warn');
    }
  }

  async function handleChemblLookup() {
    const cid = (get('lookup-chembl')?.value || '').trim().toUpperCase();
    if (!cid) return;
    setLookupStatus(`Querying ChEMBL ${cid} (5s timeout)...`, 'Querying ChEMBL...');
    try {
      const data = await fetchWithTimeout(`https://www.ebi.ac.uk/chembl/api/data/molecule/${encodeURIComponent(cid)}.json`, 5000);
      const name = data?.pref_name || cid;
      const smiles = data?.molecule_structures?.canonical_smiles || '';
      setLookupStatus(`Live ChEMBL ${cid}: ${name}${smiles ? ' · SMILES ' + smiles : ''}`, 'Live ChEMBL OK');
    } catch {
      const ds = getDataset();
      const mod = (ds.proteostasisAndModulators || []).find(m => String(m.chemblId || m.id || '').toUpperCase() === cid);
      const msg = mod
        ? `Offline/timeout fallback: ${cid} matched pre-bundled "${mod.name || mod.label}" (${mod.mechanism || 'LLPS modulator'}).`
        : `Offline/timeout fallback: ChEMBL API unreachable; using pre-bundled modulator catalog.`;
      setLookupStatus(msg, 'Offline Fallback Ready', 'lg-seq-badge warn');
    }
  }

  function wireEvents() {
    get('construct-search')?.addEventListener('input', () => { refreshConstructSelect(); });
    get('family-filter')?.addEventListener('change', () => { refreshConstructSelect(); });
    get('construct-select')?.addEventListener('change', e => loadConstruct(e.target.value));
    get('seq-input')?.addEventListener('input', recomputeAll);

    document.querySelectorAll('[data-mut]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = btn.dataset.mut;
        if (op === 'RESET_WT') {
          loadConstruct(state.constructId);
          return;
        }
        const mutated = E.mutateSequence(get('seq-input')?.value || '', op);
        if (get('seq-input')) get('seq-input').value = mutated;
        recomputeAll();
      });
    });

    ['env-temp', 'env-nacl', 'env-ph', 'env-rna', 'env-atp', 'env-hex', 'env-ros', 'env-c0',
     'partner-select', 'proteostasis-select', 'client-select'].forEach(id => {
      get(id)?.addEventListener('input', recomputeAll);
      get(id)?.addEventListener('change', recomputeAll);
    });

    document.querySelectorAll('[data-ltab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.leftTab = btn.dataset.ltab;
        document.querySelectorAll('[data-ltab]').forEach(b => b.setAttribute('aria-selected', String(b === btn)));
        renderLeftPlot();
      });
    });

    document.querySelectorAll('[data-mech-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mechStep = Number(btn.dataset.mechStep) || 1;
        renderMechanismStage();
      });
    });
    get('mech-play-btn')?.addEventListener('click', () => {
      const btn = get('mech-play-btn');
      if (state.mechTimer) {
        clearInterval(state.mechTimer);
        state.mechTimer = null;
        if (btn) btn.textContent = '▶ Play Stages 1→5';
      } else {
        state.mechStep = (state.mechStep % 5) + 1;
        renderMechanismStage();
        if (btn) btn.textContent = '⏸ Pause Cascade';
        state.mechTimer = setInterval(() => {
          state.mechStep = (state.mechStep % 5) + 1;
          renderMechanismStage();
        }, 1250);
      }
    });

    document.querySelectorAll('[data-rtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.rightTab = btn.dataset.rtab;
        document.querySelectorAll('[data-rtab]').forEach(b => b.setAttribute('aria-selected', String(b === btn)));
        renderRightStage();
      });
    });

    document.querySelectorAll('button[data-audience]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.audience = btn.dataset.audience;
        document.querySelectorAll('button[data-audience]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        renderConstructSummary();
        renderLeftPlot();
        renderRightStage();
      });
    });

    get('toggle-cb')?.addEventListener('click', () => {
      state.cbMode = !state.cbMode;
      document.body.classList.toggle('cb-mode', state.cbMode);
      get('toggle-cb')?.setAttribute('aria-pressed', String(state.cbMode));
      renderLeftPlot();
      renderRightStage();
    });

    get('export-left-svg')?.addEventListener('click', () => downloadSvg(get('left-svg'), `${state.constructId}-${state.leftTab}.svg`));
    get('export-json')?.addEventListener('click', () => {
      if (!state.lastResult) return;
      downloadBlob(`${state.constructId}-llps-grammar.json`, JSON.stringify(state.lastResult, null, 2), 'application/json');
    });
    get('export-csv')?.addEventListener('click', () => {
      if (!state.lastResult) return;
      const r = state.lastResult;
      const rows = [
        ['construct', 'length', 'fcr', 'ncpr_ph', 'kappa', 'scd_ph', 'omega_arom', 'csat_uM', 'dG_demix_kJ', 'topology', 'L48', 'G48', 'F48'],
        [r.construct.id, r.metrics.length, r.metrics.fcr.toFixed(6), r.metrics.ncpr_ph.toFixed(6), r.metrics.kappa.toFixed(6), r.metrics.scd_ph.toFixed(6), r.metrics.omega_arom.toFixed(6), r.driving.csat_uM, r.driving.dG_demix_kJ.toFixed(4), r.layering.topology, r.aging.final_state.L.toFixed(4), r.aging.final_state.G.toFixed(4), r.aging.final_state.F.toFixed(4)],
      ];
      downloadBlob(`${state.constructId}-llps-grammar.csv`, rows.map(x => x.join(',')).join('\n') + '\n', 'text/csv');
    });

    get('save-evidence')?.addEventListener('click', () => {
      if (!state.lastResult || typeof evidenceRecords === 'undefined') return;
      const r = state.lastResult;
      const scoreInfo = renderCheckpoints();
      const val = Number.isFinite(r.driving.csat_uM) ? Number(r.driving.csat_uM.toFixed(4)) : 9999.0;
      evidenceRecords.capture({
        kind: 'simulated',
        title: `LLPS Grammar · ${r.construct.name}`,
        dataset: 'llps-grammar-150',
        metric: 'csat_uM',
        unit: 'uM',
        value: val,
        method: 'Sequence Sticker-Spacer + Flory-Huggins + RK4 Proteostasis ODE',
        source: `UniProt ${r.construct.uniprot}`,
        details: {
          comparisonKey: `llps-grammar:${r.construct.id}`,
          kappa: Number(r.metrics.kappa.toFixed(5)),
          omegaArom: Number(r.metrics.omega_arom.toFixed(5)),
          scd: Number(r.metrics.scd_ph.toFixed(4)),
          dG_demix_kJ: Number(r.driving.dG_demix_kJ.toFixed(3)),
          topology: r.layering.topology,
          selfCheckScore: scoreInfo.score,
          selfCheckTotal: scoreInfo.total,
        },
      });
      UI.setText('save-status', `Saved ${r.construct.id} grammar telemetry to Evidence Workspace.`);
    });

    get('corpus-kind')?.addEventListener('change', renderCorpusExplorer);
    get('corpus-search')?.addEventListener('input', renderCorpusExplorer);
    get('table-search')?.addEventListener('input', () => { state.tablePage = 0; renderBenchmarkTable(); });
    get('table-prev')?.addEventListener('click', () => { state.tablePage--; renderBenchmarkTable(); });
    get('table-next')?.addEventListener('click', () => { state.tablePage++; renderBenchmarkTable(); });

    get('btn-fetch-uniprot')?.addEventListener('click', handleUniProtLookup);
    get('btn-fetch-pdb')?.addEventListener('click', handlePdbLookup);
    get('btn-fetch-chembl')?.addEventListener('click', handleChemblLookup);
  }

  function boot() {
    populateSelectors();
    wireEvents();
    const params = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
    const reqId = params ? params.get('construct') : null;
    const reqProt = params ? params.get('proteostasis') : null;
    const reqStep = params ? Number(params.get('step')) : NaN;
    if (reqProt && E.PROTEOSTASIS_MODES[reqProt] && get('proteostasis-select')) {
      state.proteostasis = reqProt;
      get('proteostasis-select').value = reqProt;
    }
    if (Number.isFinite(reqStep) && reqStep >= 1 && reqStep <= 5) {
      state.mechStep = reqStep;
    }
    const initial = reqId && getConstructList().some(c => c.id === reqId) ? reqId : getConstructList()[0].id;
    if (get('construct-select')) get('construct-select').value = initial;
    loadConstruct(initial);
    renderCheckpoints();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
