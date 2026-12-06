'use strict';

/**
 * Global Studio Preferences, Bilingual EN/VI Dictionary, Multi-Audience Persona Sync,
 * Interactive Scientific Glossary, Accessibility Controls, Permalinks, and Guided Tours.
 */
const StudioPrefs = (() => {
  const PREFS_KEY = 'assay-studio-prefs-v1';

  const DEFAULT_PREFS = {
    lang: 'en',
    audience: 'student', // explorer | student | biologist | researcher
    colorblind: false,
    highContrast: false,
    reducedMotion: false,
    largeText: false,
  };

  const GLOSSARY = [
    {
      id: 'plddt',
      term: 'pLDDT',
      tag: 'AlphaFold 0–100',
      en: {
        plain: 'A 0–100 confidence score showing how sure AlphaFold is about each residue’s local 3D shape. Dark blue (>90) is rigid and reliable; orange (<50) is flexible or disordered.',
        tech: 'Predicted Local Distance Difference Test (lDDT-Cα). Evaluates local stereochemical agreement; <50 strongly correlates with intrinsic disorder (IDR).',
      },
      vi: {
        plain: 'Thang điểm 0–100 cho biết AlphaFold tự tin đến đâu ở từng vị trí amino acid. Xanh đậm (>90) là rất chính xác; cam (<50) thường là vùng linh động hoặc vô định hình.',
        tech: 'Predicted Local Distance Difference Test (lDDT-Cα). Đánh giá sai lệch khoảng cách cục bộ từng residue; vùng <50 tương quan chặt với vùng mất trật tự nội tại (IDR).',
      },
    },
    {
      id: 'pae',
      term: 'PAE (Expected Position Error)',
      tag: 'Ångströms',
      en: {
        plain: 'A 2D map showing how accurately two parts of a protein or complex are positioned relative to each other. Deep green squares mean domains lock together reliably.',
        tech: 'Predicted Aligned Error in Ångströms when aligning on residue x and scoring residue y. Off-diagonal dark green blocks indicate confident domain-domain or inter-chain packing.',
      },
      vi: {
        plain: 'Bản đồ nhiệt 2D cho biết hai miền hoặc hai chuỗi có đặt đúng vị trí tương đối với nhau không. Ô xanh lục đậm nghĩa là chúng gắn kết chắc chắn.',
        tech: 'Sai số vị trí kỳ vọng (Å) khi căn chỉnh trên residue x và đo sai lệch tại residue y. Khối xanh lục đậm ngoài đường chéo biểu thị tương tác miền/chuỗi đáng tin cậy.',
      },
    },
    {
      id: 'ptm_iptm',
      term: 'pTM & ipTM',
      tag: '0.00 – 1.00',
      en: {
        plain: 'Overall fold quality (pTM) and interface quality between chains like protein + RNA (ipTM). Scores above 0.75 mean the complex docks reliably.',
        tech: 'Predicted Template Modeling score (pTM) estimates global topology; interface pTM (ipTM) weights inter-chain residue pairs to audit multi-entity assemblies.',
      },
      vi: {
        plain: 'Điểm đánh giá hình dạng tổng thể (pTM) và độ khớp tại bề mặt tiếp xúc giữa các chuỗi như Protein–RNA (ipTM). Trên 0.75 là cấu trúc phức hợp rất đáng tin.',
        tech: 'pTM ước lượng độ chính xác tô-pô toàn cục; ipTM đánh giá riêng cặp residue liên chuỗi để kiểm chứng phức hợp đa phân tử.',
      },
    },
    {
      id: 'mm',
      term: 'Michaelis–Menten (Vmax & Km)',
      tag: 'Enzyme Kinetics',
      en: {
        plain: 'Vmax is an enzyme’s top speed when flooded with substrate; Km is the substrate concentration needed to reach half that speed (lower Km = tighter binding).',
        tech: 'Hyperbolic initial-rate law v = Vmax·[S]/(Km + [S]). Km is an apparent half-saturation constant governed by binding and catalytic turnover.',
      },
      vi: {
        plain: 'Vmax là tốc độ tối đa khi enzyme bão hòa cơ chất; Km là nồng độ cơ chất để đạt 50% Vmax (Km càng nhỏ enzyme bám cơ chất càng chặt).',
        tech: 'Định luật tốc độ ban đầu v = Vmax·[S]/(Km + [S]). Km là hằng số bán bão hòa biểu kiến phụ thuộc cả ái lực gắn và bước xúc tác.',
      },
    },
    {
      id: 'qpolicy',
      term: 'Active-Learning Q-Policy',
      tag: 'RL · molML',
      en: {
        plain: 'Instead of testing every concentration blindly, the AI observes one low-dose rate and picks the single next dose most likely to identify the enzyme family.',
        tech: 'Tabular epsilon-greedy Q-learning over discretized anchor-rate bins selecting the second concentration maximizing Gaussian-decoder family accuracy.',
      },
      vi: {
        plain: 'Thay vì đo dàn trải mọi nồng độ, AI nhìn kết quả đo đầu tiên rồi chọn đúng 1 nồng độ kế tiếp giúp phân biệt họ enzyme chính xác nhất.',
        tech: 'Học tăng cường Q-learning trên các bin tốc độ neo để chọn liều đo thứ 2 tối đa hóa độ chính xác phân loại họ động học qua bộ giải mã Gaussian.',
      },
    },
    {
      id: 'ood',
      term: 'In-Domain vs OOD Extrapolation',
      tag: 'ML Audit',
      en: {
        plain: 'In-domain tests interpolate inside measured conditions; Out-of-Distribution (OOD) tests push into unseen extremes where naive models often fail.',
        tech: 'Evaluates generalization beyond the training distribution (e.g., endpoint concentrations or high-displacement anharmonic force regimes) to expose brittle fits.',
      },
      vi: {
        plain: 'Kiểm thử nội suy nằm trong vùng đã đo; Ngoại suy ngoài phân phối (OOD) thử thách mô hình ở vùng biên chưa từng thấy—nơi mô hình yếu dễ sụp đổ.',
        tech: 'Đánh giá khả năng tổng quát hóa ngoài miền huấn luyện (liều biên cực trị hoặc thế năng phi điều hòa) nhằm phát hiện rò rỉ hoặc quá khớp.',
      },
    },
    {
      id: 'stripes',
      term: 'Pocket Contacts & SMILES (molML)',
      tag: 'Cheminformatics',
      en: {
        plain: 'SMILES writes a molecule as compact text; interaction fingerprints track which H-bonds and hydrophobic contacts hold the substrate inside the enzyme pocket.',
        tech: 'Inspired by molML (molforge, STRIPES, ChemLint): pairs canonical 2D SMILES descriptors with 3D residue-ligand contact dynamics and leakage-free splits.',
      },
      vi: {
        plain: 'SMILES mã hóa cấu trúc phân tử thành chuỗi ký tự; dấu vân tay tương tác ghi lại các liên kết hydro và kỵ nước giữ cơ chất trong túi xúc tác enzyme.',
        tech: 'Lấy cảm hứng từ hệ sinh thái molML (molforge, STRIPES, ChemLint): kết hợp đặc trưng 2D SMILES với động lực học túi gắn 3D và kiểm định chia tập sạch.',
      },
    },
    {
      id: 'calibration',
      term: 'Calibration: AUROC vs Brier & ECE',
      tag: 'ML Reliability',
      en: {
        plain: 'AUROC only checks whether positives outrank negatives; Brier and ECE check if predicted 80% risk truly happens 80% of the time.',
        tech: 'Murphy (1973) decomposes Brier Score into Uncertainty − Resolution + Reliability; 10-bin Expected Calibration Error (ECE) audits probability trustworthiness.',
      },
      vi: {
        plain: 'AUROC chỉ đo thứ hạng cao/thấp; Brier và ECE kiểm tra xem mô hình dự đoán rủi ro 80% thì thực tế có đúng khoảng 80% hay bị tự tin thái quá.',
        tech: 'Phân rã Murphy (1973) tách Brier Score thành Uncertainty − Resolution + Reliability; ECE 10 khoảng đo sai số hiệu chuẩn xác suất lâm sàng.',
      },
    },
    {
      id: 'hamiltonian_nn',
      term: 'Hamiltonian Neural Potential (F = −∇U)',
      tag: 'Physics DL',
      en: {
        plain: 'Predicts a single scalar energy surface first so forces derive strictly from downhill slopes, conserving total energy during long MD runs.',
        tech: 'Softplus C∞ neural potential computing conservative forces F_θ = −∇_q U_θ(q) with zero curl (∇×F = 0), preventing Velocity Verlet energy blow-up.',
      },
      vi: {
        plain: 'Học bề mặt thế năng vô hướng trước rồi lấy đạo hàm âm làm lực, giúp bảo toàn năng lượng trong mô phỏng động lực học phân tử dài hạn.',
        tech: 'Mạng thế năng Softplus C∞ tính lực bảo toàn F_θ = −∇_q U_θ(q) triệt tiêu xoáy (∇×F = 0), tránh trôi năng lượng ΔH khi tích phân Velocity Verlet.',
      },
    },
    {
      id: 'rl_per_sac',
      term: 'Deep RL: Dueling PER, Dyna-UCB & SAC',
      tag: 'Reinforcement Learning',
      en: {
        plain: 'RL agents learn sequential lab experiments or molecular barrier crossings rather than static one-shot predictions.',
        tech: 'Dueling PER replays high-TD transitions; Dyna ensemble adds epistemic σ_UCB curiosity; SAC optimizes twin-Q soft Bellman entropy in continuous spaces.',
      },
      vi: {
        plain: 'Tác nhân học tăng cường học chuỗi quyết định thí nghiệm tối ưu hoặc vượt rào thế năng theo từng bước thay vì dự đoán đơn lẻ.',
        tech: 'Dueling PER ưu tiên mẫu có sai số TD lớn; Dyna ensemble cộng thưởng bất định σ_UCB; SAC tối ưu chính sách liên tục cực đại entropy với Twin-Q.',
      },
    },
    {
      id: 'stability_selection',
      term: 'Stability Selection (p ≫ n Anti-Leakage)',
      tag: 'Genomics ML',
      en: {
        plain: 'Tests models across 100 random subsamples of training patients so noisy genes appearing in thousands of probes drop out reliably.',
        tech: 'Combines ElasticNet L1/L2 penalties inside strict training-only pipelines over bootstrap subsamples to bound false discoveries on 7,129 Golub probes.',
      },
      vi: {
        plain: 'Lặp chọn mẫu ngẫu nhiên 100 lần chỉ trên tập huấn luyện để lọc ra các gen dấu ấn ổn định thật sự thay vì nhiễu ngẫu nhiên trong 7.129 đầu dò.',
        tech: 'Kết hợp phạt ElasticNet L1/L2 trong pipeline cô lập tập test trên các lát cắt bootstrap nhằm kiểm soát tỷ lệ chọn nhầm ở bài toán p ≫ n.',
      },
    },
    {
      id: 'cryo_lpd',
      term: 'Missing-Wedge Cryo-ET & Learned Primal-Dual',
      tag: 'Bio-Imaging',
      en: {
        plain: 'Microscopes cannot tilt a full 180° without hitting the grid; unrolled neural solvers combine physics projections with learned denoising.',
        tech: 'Alternates Radon forward/adjoint data-consistency steps Aᵀ(Ax − y) with learned proximal CNN blocks across ±60° limited-angle sinograms.',
      },
      vi: {
        plain: 'Kính hiển vi không thể nghiêng đủ 180° nên thiếu dữ liệu nêm góc; mạng lặp Primal-Dual kết hợp phương trình vật lý và khử nhiễu học sâu.',
        tech: 'Xen kẽ bước nhất quán dữ liệu Radon Aᵀ(Ax − y) với khối CNN proximal học sâu trên sinogram khuyết nêm ±60° chuẩn FRC 0.143.',
      },
    },
    {
      id: 'llps_coexistence',
      term: 'LLPS Binodal, N&B Border & FRAP Arrest',
      tag: 'Biophysics',
      en: {
        plain: 'Proteins cross a saturation threshold c_sat into liquid droplets that later harden; RICS diffusion slows sharply at droplet boundaries.',
        tech: 'Common-tangent Flory-Huggins coexistence (Δμ_s=Δμ_p=0) predicts c_sat and [C_dense]; aged Tau/FUS droplets lose FRAP recovery while boundary N&B variance spikes.',
      },
      vi: {
        plain: 'Protein vượt ngưỡng bão hòa c_sat sẽ tách pha thành giọt lỏng và dần cứng lại; khuếch tán RICS giảm mạnh tại màng biên giọt.',
        tech: 'Cân bằng Flory–Huggins xác định ngưỡng c_sat và mật độ giọt; quá trình già hóa làm sụt giảm hồi phục FRAP đồng thời tăng phương sai N&B tại ranh giới pha.',
      },
    },
    {
      id: 'llps_grammar',
      term: 'Stickers & Spacers (κ, SCD, Ω_arom)',
      tag: 'Sequence LLPS',
      en: {
        plain: 'Stickers (Arg, Tyr, Phe, Gln/Asn) form weak transient crosslinks that drive droplet assembly, while flexible spacers (Gly, Ser, Pro) keep condensates fluid; κ and Ω_arom score how tightly charges or aromatics cluster along the sequence.',
        tech: 'Multivalent sticker–spacer lattice grammar: Arg–Tyr cation–π & π–π aromatic stickers set c_sat, Das–Pappu κ & Sawle–Ghosh SCD quantify charge patterning, Martin Ω_arom scores aromatic clustering, and Feric spreading S_B governs core–shell phase layering.',
      },
      vi: {
        plain: 'Các điểm dính (Arg, Tyr, Phe, Gln/Asn) tạo liên kết yếu thuận nghịch giúp hình thành giọt, còn vùng đệm (Gly, Ser, Pro) giữ tính lỏng; κ và Ω_arom đo mức độ gom cụm điện tích hoặc vòng thơm trên chuỗi.',
        tech: 'Ngữ pháp mạng đa hóa trị sticker–spacer: tương tác cation–π Arg–Tyr và π–π quyết định ngưỡng c_sat, κ (Das–Pappu) và SCD đo phân bố điện tích, Ω_arom đo cụm vòng thơm và hệ số lan truyền S_B quyết định phân tầng lõi–vỏ.',
      },
    },
  ];

  const UI_I18N = {
    en: {
      atlas: '3D atlas',
      labs: 'Labs',
      workspace: 'Evidence workspace',
      resources: 'Resources',
      prefsBtn: 'Audience & A11y',
      glossaryBtn: 'Glossary & Keys',
      searchBtn: 'Quick Jump (Ctrl+K)',
      quickJumpTitle: 'Quick Jump · Labs, Models & AI Trainings',
      searchQuickJump: 'Jump to lab, protein (e.g. 8AW3, TP53), or AI train (e.g. SAC, EGNN, Stacking)...',
      prefsTitle: 'Audience & Accessibility Settings',
      glossaryTitle: 'Scientific Glossary & 3D Keyboard Guide',
      searchGlossary: 'Search terms (e.g. pLDDT, PAE, Km, OOD)...',
      personaHeading: 'Choose your perspective',
      a11yHeading: 'Visual & Motor Accessibility',
      shortcutsHeading: '3D Viewport Keyboard Controls',
      tourBtn: 'Guided Tour',
      colabBtn: 'PyTorch / RL Colab ↗',
      pageBarLabel: 'Audience perspective and quick tools',
      tourNext: 'Next →',
      tourPrev: '← Back',
      tourDone: 'Finish tour',
      tourSkip: 'Close',
      copiedLink: 'Shareable link copied to clipboard!',
      personas: {
        explorer: ['Explorer', 'Plain-language analogies & guided visual discovery'],
        student: ['Student', 'Interactive checkpoints linking DNA, 3D folds & ML'],
        biologist: ['Biologist', 'Active-site pockets, pLDDT, ligands & .pdb/.cif upload'],
        researcher: ['Researcher', 'PAE/OOD diagnostics, calibration & JSON/CSV packets'],
      },
      toggles: {
        colorblind: ['Okabe–Ito Colorblind-Safe Palette', 'Applies perceptual colorblind-safe ramps across 3D, matrices, and SVG charts'],
        highContrast: ['High-Contrast Surfaces', 'Crisp black borders and maximum text contrast (WCAG AAA)'],
        reducedMotion: ['Reduced Motion', 'Disables auto-orbit spin and smooth camera transitions'],
        largeText: ['Readable / Dyslexia-Friendly Typography', 'Increases line spacing and base font size across labs'],
      },
    },
    vi: {
      atlas: 'Bản đồ 3D',
      labs: 'Phòng Lab',
      workspace: 'Kho bằng chứng',
      resources: 'Danh mục Lab',
      prefsBtn: 'Đối tượng & Tiếp cận',
      glossaryBtn: 'Thuật ngữ & Phím tắt',
      searchBtn: 'Tìm nhanh (Ctrl+K)',
      quickJumpTitle: 'Đi nhanh tới Phòng Lab, Protein & Mô hình AI',
      searchQuickJump: 'Tìm phòng lab, cấu trúc (vd: 8AW3, TP53), hoặc mô hình (SAC, EGNN, Stacking)...',
      prefsTitle: 'Tùy chỉnh Đối tượng & Khả năng tiếp cận',
      glossaryTitle: 'Từ điển Khoa học & Phím tắt 3D',
      searchGlossary: 'Tìm thuật ngữ (ví dụ: pLDDT, PAE, Km, OOD)...',
      personaHeading: 'Chọn vai trò & chiều sâu nội dung',
      a11yHeading: 'Hỗ trợ Thị giác & Thao tác',
      shortcutsHeading: 'Điều khiển 3D bằng Bàn phím',
      tourBtn: 'Hướng dẫn nhanh',
      colabBtn: 'PyTorch / RL Colab ↗',
      pageBarLabel: 'Góc nhìn đối tượng và công cụ nhanh',
      tourNext: 'Tiếp →',
      tourPrev: '← Trước',
      tourDone: 'Hoàn tất',
      tourSkip: 'Đóng',
      copiedLink: 'Đã sao chép liên kết chia sẻ!',
      personas: {
        explorer: ['Khám phá', 'Giải thích trực quan, không cần nền tảng chuyên sâu'],
        student: ['Học sinh / SV', 'Bài tập liên kết DNA, cấu trúc 3D và mô hình ML'],
        biologist: ['Nhà sinh học', 'Túi gắn hoạt động, pLDDT, ligand & tải file .pdb/.cif'],
        researcher: ['Nhà nghiên cứu', 'Chẩn đoán PAE/OOD, hiệu chuẩn & xuất JSON/CSV chuẩn'],
      },
      toggles: {
        colorblind: ['Bảng màu thân thiện mù màu (Okabe–Ito)', 'Đồng bộ trên mô hình 3D, ma trận PAE và mọi biểu đồ SVG'],
        highContrast: ['Độ tương phản cao', 'Tăng viền đậm và độ tương phản chữ tối đa (WCAG AAA)'],
        reducedMotion: ['Giảm chuyển động', 'Tắt tự xoay 3D và hiệu ứng chuyển cảnh mượt'],
        largeText: ['Cỡ chữ lớn & dễ đọc', 'Tăng khoảng cách dòng và cỡ chữ toàn trang'],
      },
    },
  };

  function readPrefs() {
    const prefs = { ...DEFAULT_PREFS };
    try {
      const raw = globalThis.localStorage?.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.lang === 'en' || parsed.lang === 'vi') prefs.lang = parsed.lang;
          if (['explorer', 'student', 'biologist', 'researcher'].includes(parsed.audience)) {
            prefs.audience = parsed.audience;
          }
          prefs.colorblind = Boolean(parsed.colorblind);
          prefs.highContrast = Boolean(parsed.highContrast);
          prefs.reducedMotion = Boolean(parsed.reducedMotion);
          prefs.largeText = Boolean(parsed.largeText);
        }
      } else if (globalThis.matchMedia && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        prefs.reducedMotion = true;
      }
      const urlAud = new URLSearchParams(globalThis.location?.search || '').get('audience');
      if (['explorer', 'student', 'biologist', 'researcher'].includes(urlAud)) {
        prefs.audience = urlAud;
      }
      const urlLang = new URLSearchParams(globalThis.location?.search || '').get('lang');
      if (urlLang === 'en' || urlLang === 'vi') prefs.lang = urlLang;
    } catch {}
    return prefs;
  }

  let current = readPrefs();

  function applyDom(p = current) {
    if (typeof document === 'undefined' || !document.body) return;
    document.documentElement.lang = p.lang;
    document.body.classList.toggle('cb-mode', p.colorblind);
    document.body.classList.toggle('hc-mode', p.highContrast);
    document.body.classList.toggle('rm-mode', p.reducedMotion);
    document.body.classList.toggle('lg-text', p.largeText);
    document.body.dataset.audience = p.audience;
    document.body.dataset.lang = p.lang;
  }

  function save(partial) {
    current = { ...current, ...partial };
    try {
      globalThis.localStorage?.setItem(PREFS_KEY, JSON.stringify(current));
    } catch {}
    applyDom(current);
    if (typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      globalThis.dispatchEvent(new CustomEvent('studio-prefs-change', { detail: { ...current } }));
    }
    return { ...current };
  }

  function t() {
    return UI_I18N[current.lang] || UI_I18N.en;
  }

  function showToast(msg) {
    if (typeof document === 'undefined') return;
    let toast = document.getElementById('sp-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'sp-toast';
      toast.className = 'sp-toast';
      toast.setAttribute('role', 'status');
      toast.hidden = true;
      document.body.append(toast);
    }
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.hidden = true; }, 2600);
  }

  function copyPermalink(extraParams = {}) {
    if (typeof location === 'undefined') return '';
    const url = new URL(location.href);
    url.searchParams.set('audience', current.audience);
    url.searchParams.set('lang', current.lang);
    for (const [k, v] of Object.entries(extraParams)) {
      if (v === null || v === undefined || v === '') url.searchParams.delete(k);
      else url.searchParams.set(k, String(v));
    }
    const str = url.toString();
    try {
      history.replaceState(null, '', url);
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(str);
    } catch {}
    showToast(t().copiedLink);
    return str;
  }

  function ensureModalRoot() {
    if (typeof document === 'undefined') return null;
    let back = document.getElementById('sp-modal-backdrop');
    if (!back) {
      back = document.createElement('div');
      back.id = 'sp-modal-backdrop';
      back.className = 'sp-popover-backdrop';
      back.hidden = true;
      back.innerHTML = '<div class="sp-modal" role="dialog" aria-modal="true" aria-labelledby="sp-modal-title"><div class="sp-modal-head"><h2 id="sp-modal-title"></h2><button type="button" class="sp-close-btn" id="sp-modal-close" aria-label="Close">✕</button></div><div id="sp-modal-body"></div></div>';
      document.body.append(back);
      back.onclick = e => { if (e.target === back) closeModal(); };
      back.querySelector('#sp-modal-close').onclick = closeModal;
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !back.hidden) closeModal();
      });
    }
    return back;
  }

  function closeModal() {
    const back = document.getElementById('sp-modal-backdrop');
    if (back) back.hidden = true;
  }

  function openPrefsModal() {
    const back = ensureModalRoot();
    if (!back) return;
    const tr = t();
    back.querySelector('#sp-modal-title').textContent = tr.prefsTitle;
    const body = back.querySelector('#sp-modal-body');

    const personaCards = Object.entries(tr.personas).map(([id, [label, desc]]) => {
      const pressed = current.audience === id;
      return `<button type="button" class="sp-persona-card" data-sp-persona="${id}" aria-pressed="${pressed}"><strong>${label}</strong><span>${desc}</span></button>`;
    }).join('');

    const toggleRows = Object.entries(tr.toggles).map(([key, [label, desc]]) => {
      const checked = Boolean(current[key]);
      return `<div class="sp-toggle-row"><div><strong>${label}</strong><small>${desc}</small></div><button type="button" class="sp-tool-btn" data-sp-toggle="${key}" aria-pressed="${checked}">${checked ? 'ON' : 'OFF'}</button></div>`;
    }).join('');

    body.innerHTML = `
      <p style="margin:0 0 8px;font-weight:700;font-size:13px">${tr.personaHeading}</p>
      <div class="sp-persona-grid">${personaCards}</div>
      <p style="margin:0 0 8px;font-weight:700;font-size:13px">${tr.a11yHeading}</p>
      <div class="sp-toggle-list">${toggleRows}</div>
    `;

    body.querySelectorAll('[data-sp-persona]').forEach(btn => {
      btn.onclick = () => {
        save({ audience: btn.dataset.spPersona });
        openPrefsModal();
      };
    });
    body.querySelectorAll('[data-sp-toggle]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.spToggle;
        save({ [k]: !current[k] });
        openPrefsModal();
      };
    });
    back.hidden = false;
  }

  function openGlossaryModal(focusTermId) {
    const back = ensureModalRoot();
    if (!back) return;
    const tr = t();
    const lang = current.lang;
    const isTech = current.audience === 'researcher' || current.audience === 'biologist';
    back.querySelector('#sp-modal-title').textContent = tr.glossaryTitle;
    const body = back.querySelector('#sp-modal-body');

    body.innerHTML = `
      <input type="search" id="sp-glossary-q" class="sp-glossary-search" placeholder="${tr.searchGlossary}" value="${focusTermId || ''}">
      <div id="sp-glossary-items" class="sp-glossary-list"></div>
      <p style="margin:14px 0 6px;font-weight:700;font-size:13px">${tr.shortcutsHeading}</p>
      <div class="sp-shortcut-grid">
        <div class="sp-shortcut-item"><span>Orbit 3D molecule</span><kbd>← ↑ ↓ →</kbd></div>
        <div class="sp-shortcut-item"><span>Zoom in / out</span><kbd>+ / −</kbd></div>
        <div class="sp-shortcut-item"><span>Reset camera</span><kbd>R</kbd></div>
        <div class="sp-shortcut-item"><span>Toggle auto-spin</span><kbd>Space</kbd></div>
        <div class="sp-shortcut-item"><span>Open glossary &amp; keys</span><kbd>?</kbd></div>
        <div class="sp-shortcut-item"><span>Pick Residue B in 3D</span><kbd>Shift + Click</kbd></div>
      </div>
    `;

    const listEl = body.querySelector('#sp-glossary-items');
    const qInput = body.querySelector('#sp-glossary-q');
    const renderTerms = q => {
      const needle = (q || '').trim().toLowerCase();
      const matched = GLOSSARY.filter(g => {
        if (!needle) return true;
        const copy = g[lang] || g.en;
        return g.id.includes(needle) || g.term.toLowerCase().includes(needle) || copy.plain.toLowerCase().includes(needle) || copy.tech.toLowerCase().includes(needle);
      });
      listEl.innerHTML = matched.map(g => {
        const copy = g[lang] || g.en;
        return `<article class="sp-term-card"><header><strong>${g.term}</strong><code>${g.tag}</code></header><p>${isTech ? copy.tech : copy.plain}</p></article>`;
      }).join('') || '<p style="margin:0;color:var(--sp-muted)">No matching term found.</p>';
    };
    renderTerms(focusTermId || '');
    qInput.oninput = () => renderTerms(qInput.value);
    back.hidden = false;
  }

  const QUICK_INDEX = [
    ['BioAI Training & RL Foundry (24 trains)', 'Lab', 'training.html', 'Deep Learning RL Machine Learning notebooks Colab benchmarks'],
    ['Condensates, Imaging & PySCF DFT Lab', 'Lab', 'condensates.html', 'Xue 2025 LLPS 155 refs Kanaan 2020 FRAP Brownian Cahn-Hilliard Nucleolus 8AWT PySCF DFT'],
    ['Atomistic ML & Eipgen 182-Model Suite', 'Lab', 'atomistic.html', 'Eipgen cKDTree SchNet DimeNet PaiNN MACE SQM Delta-ML CGnet mlcolvar VES EMLE'],
    ['DL-1 FoldingEGNN · AlphaFold 8 Å Contact GNN', 'AI Train', 'training.html?train=dl1-folding-egnn', 'E(3) GNN Bessel pLDDT structure OOD TP53 TDH3'],
    ['DL-2 CodonFoldTransformer · KEGG DNA → Q3 Fold', 'AI Train', 'training.html?train=dl2-codon-transformer', 'Transformer Conv1D codons DNA secondary structure'],
    ['DL-3 HNN_MullerMorseNet · Conservative Force Field', 'AI Train', 'training.html?train=dl3-hnn-symplectic', 'Hamiltonian Softplus Verlet energy drift MACE physics'],
    ['DL-4 TomoLPD + SPT-TCN · Cryo-ET & Anomalous Diffusion', 'AI Train', 'training.html?train=dl4-tomo-lpd-tcn', 'Learned Primal Dual missing wedge CTRW fBm'],
    ['DL-5 Sobolev SchNet + DimeNet Analytical Forces', 'AI Train', 'training.html?train=dl5-sobolev-schnet-dimenet', 'Sobolev autograd E(3) force matching Eipgen atomistic'],
    ['DL-6 MACE ν=3 4-Body Chiral + Verlet MD', 'AI Train', 'training.html?train=dl6-mace-nu3-chiral', 'MACE tensor product body order Verlet Hamiltonian drift'],
    ['DL-7 Inverse Cahn-Hilliard Phase-Field PINN', 'AI Train', 'training.html?train=dl7-pinn-cahn-hilliard', 'PINN Flory Huggins chi kappa condensate PDE inversion'],
    ['DL-8 PySCF H2O DeepDFT + Polarizable EMLE', 'AI Train', 'training.html?train=dl8-deepdft-emle-water', 'PySCF PBE def2-SVP electron density Becke EMLE induction'],
    ['RL-1 AdaptiveCryoTilt · Dueling PER DQN', 'AI Train', 'training.html?train=rl1-cryotilt-dueling-dqn', 'Cryo-ET electron dose active tilt acquisition'],
    ['RL-2 DynaBioKinetics · 5-Head Ensemble + UCB', 'AI Train', 'training.html?train=rl2-dyna-kinetics-ensemble', 'Dyna-Q epistemic UCB sequential assay doses'],
    ['RL-3 SAC_CrypticPocket_BiasAgent · Continuous MD', 'AI Train', 'training.html?train=rl3-sac-cryptic-pocket', 'Soft Actor Critic Langevin barrier crossing BioEmu'],
    ['RL-4 ShieldedGrammarA2C · Safe EN/ES Control', 'AI Train', 'training.html?train=rl4-shielded-grammar-a2c', 'Advantage Actor Critic symbolic shield bilingual weights'],
    ['RL-5 Active Dual-Radius FRAP Design PPO', 'AI Train', 'training.html?train=rl5-active-frap-doptimal', 'FRAP Fisher log-det diffusion reaction D_in k_off'],
    ['RL-6 Adaptive Optical Tweezers Chirp SAC', 'AI Train', 'training.html?train=rl6-adaptive-trap-chirp', 'Maxwell microrheology crossover Jawerth tau_M Fisher'],
    ['RL-7 TICA + VES-NN Barrier Nucleation RL', 'AI Train', 'training.html?train=rl7-ves-mlcolvar-nucleation', 'mlcolvar VES enhanced sampling barrier crossing PMF'],
    ['RL-8 Shielded OptoDroplet Cry2-IDR Control', 'AI Train', 'training.html?train=rl8-shielded-optodroplet', 'Shin 2017 optodroplet reversible phase aging shield'],
    ['ML-1 WDBC Stacking + Platt Calibration (569 rows)', 'AI Train', 'training.html?train=ml1-wdbc-stacking-cal', 'nested CV AUROC Brier ECE Murphy clinical cytology'],
    ['ML-2 Golub 7,129-Probe ElasticNet Stability', 'AI Train', 'training.html?train=ml2-golub-elasticnet', 'microarray leukemia CST3 CD33 anti-leakage'],
    ['ML-3 Cellpose Mask-Failure HistGB Auditor', 'AI Train', 'training.html?train=ml3-cellpose-mask-hgb', 'Hungarian IoU merge split QA microscopy'],
    ['ML-4 Kinetics Laplace Evidence Selector (Puromycin)', 'AI Train', 'training.html?train=ml4-kinetics-laplace-bic', 'Treloar Vmax Km AICc nonlinear least squares'],
    ['ML-5 LLPS Sticker-Spacer GBDT + Cahn-Hilliard', 'AI Train', 'training.html?train=ml5-llps-grammar-gbdt', 'FUS aromatic sticker phase diagram morphology ROC-AUC'],
    ['ML-6 Nuclear Permutation, Phasor & Wiener ML', 'AI Train', 'training.html?train=ml6-phasor-wiener-imaging', 'Sabari 2018 colocalization null AggFluor phasor deconvolution'],
    ['ML-7 SOAP + GAP Kernel Energy Regression', 'AI Train', 'training.html?train=ml7-soap-gap-kernel', 'Bartok Csanyi SOAP zeta=4 power spectrum atomistic GAP'],
    ['ML-8 Extended Hückel SQM + Δ-ML & OOD Gate', 'AI Train', 'training.html?train=ml8-sqm-deltaml-ood', 'EHM semiempirical delta learning Mahalanobis OOD'],
    ['3D Molecular Studio (PDB 8AW3 + 18 models)', '3D Lab', 'structure.html', 'WebGL2 AlphaFold PAE pLDDT TP53 TDH3 HBB SOD1 1MBO 1BNA 1UBQ'],
    ['3D Gene & DNA Lab (10 KEGG genes)', '3D Lab', 'dna.html', 'B-DNA MT-ATP6 TP53 TDH3 rbcL INS recA SOD1 codon'],
    ['Molecular Learning Lab (molML + 3D Catalysis)', 'AI + 3D', 'molecular.html', 'Q-policy SMILES STRIPES ChemLint GAPDH P00359'],
    ['Kinetics & OOD Benchmark Workbench (6 models)', 'Assay Lab', 'kinetics.html', 'Hill Haldane Lineweaver Burk Fisher SSE AICc'],
    ['Enzyme Kinetics Practical (CSV + Colab Fit)', 'Assay Lab', 'practical.html', 'Puromycin LOCO leave-one-concentration-out'],
    ['Simulation & ML Force-Field Workbench', 'Physics', 'simulation.html', 'MACE Verlet BAOAB BioEmu Ramachandran Muller-Brown'],
    ['Inside the Specimen · Cryo-ET Tomography', 'Imaging', 'tomography.html', 'SIRT SART FBP WBP MLEM CS-TV FRC 0.143 CTF'],
    ['Inside the Condensate · LLPS & Maturation', 'Biophysics', 'llps.html', 'Flory-Huggins Tau HP1a FUS CBX5 SNCA FRAP N&B RICS Ostwald'],
    ['Sequence-Level LLPS & Phase Layering (150 seqs)', 'Biophysics', 'llps-grammar.html', 'stickers spacers Arg Tyr kappa SCD Omega_arom RNA core shell disaggregase Hsp70 Hsp104 LARKS'],
    ['3D Molecular Transport & SPT Workbench', 'Physics', 'transport.html', 'AnDi fBm CTRW Spot-On CVE CRLB FRAP Stokes-Einstein'],
    ['Cellpose & AlphaFold Audit Workbench', 'Audit', 'audit.html', 'Hungarian IoU Panoptic PQ pLDDT pTM ECE'],
    ['Gene Expression Atlas (7,129 Golub Probes)', 'Genomics', 'expression.html', 'ALL AML ROC PR waterfall cohort replication'],
    ['Research Calibration Benchmark (569 WDBC)', 'Calibration', 'research.html', 'AUROC Brier ECE Murphy Decision Curve Net Benefit'],
    ['Language & Physics 3D Lab (EN/ES)', 'Safety', 'language.html', 'Bag-of-Words softmax grammar gate beam compression'],
    ['Evidence Workspace (SHA-256 Packets)', 'Workspace', 'workspace.html', 'compare signed export Markdown CSV rubric'],
    ['Methods, Sources & Notebooks', 'Docs', 'methods.html', 'datasets formulas citations GitHub Colab'],
  ];

  function openQuickJump() {
    const back = ensureModalRoot();
    if (!back) return;
    const tr = t();
    back.querySelector('#sp-modal-title').textContent = tr.quickJumpTitle;
    const body = back.querySelector('#sp-modal-body');
    body.innerHTML = `
      <input type="search" id="sp-jump-q" class="sp-glossary-search" placeholder="${tr.searchQuickJump}">
      <div id="sp-jump-items" class="sp-glossary-list"></div>
    `;
    const listEl = body.querySelector('#sp-jump-items');
    const qInput = body.querySelector('#sp-jump-q');
    const renderRows = q => {
      const words = (q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = QUICK_INDEX.filter(item => {
        if (!words.length) return true;
        const hay = `${item[0]} ${item[1]} ${item[2]} ${item[3]}`.toLowerCase();
        return words.every(w => hay.includes(w));
      }).slice(0, 14);
      listEl.innerHTML = hits.map(([title, kind, href]) => (
        `<a class="sp-term-card" href="${href}" style="display:block;text-decoration:none;color:inherit"><header><strong>${title}</strong><code>${kind}</code></header><p style="margin:2px 0 0;font-size:12px;color:var(--sp-muted)">${href}</p></a>`
      )).join('') || '<p style="margin:0;color:var(--sp-muted)">No matching Studio page, gene, or training run.</p>';
    };
    renderRows('');
    qInput.oninput = () => renderRows(qInput.value);
    back.hidden = false;
    try { qInput.focus(); } catch {}
  }

  let tourState = null;

  function endTour() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.sp-tour-highlight').forEach(el => el.classList.remove('sp-tour-highlight'));
    const box = document.getElementById('sp-tour-banner');
    if (box) box.hidden = true;
    tourState = null;
  }

  function renderTourStep() {
    if (!tourState || typeof document === 'undefined') return;
    document.querySelectorAll('.sp-tour-highlight').forEach(el => el.classList.remove('sp-tour-highlight'));
    const step = tourState.steps[tourState.idx];
    const target = step.selector ? document.querySelector(step.selector) : null;
    if (target) {
      target.classList.add('sp-tour-highlight');
      target.scrollIntoView({ behavior: current.reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }
    let box = document.getElementById('sp-tour-banner');
    if (!box) {
      box = document.createElement('aside');
      box.id = 'sp-tour-banner';
      box.className = 'sp-tour-banner';
      box.setAttribute('aria-live', 'polite');
      document.body.append(box);
    }
    const tr = t();
    const isLast = tourState.idx >= tourState.steps.length - 1;
    box.innerHTML = `
      <p class="sp-tour-step">Step ${tourState.idx + 1} / ${tourState.steps.length}</p>
      <h3>${step.title}</h3>
      <p>${step.body}</p>
      <div class="sp-tour-actions">
        <button type="button" id="sp-tour-skip">${tr.tourSkip}</button>
        <div style="display:flex;gap:6px">
          ${tourState.idx > 0 ? `<button type="button" id="sp-tour-prev">${tr.tourPrev}</button>` : ''}
          <button type="button" id="sp-tour-next" class="primary">${isLast ? tr.tourDone : tr.tourNext}</button>
        </div>
      </div>
    `;
    box.hidden = false;
    box.querySelector('#sp-tour-skip').onclick = endTour;
    const prev = box.querySelector('#sp-tour-prev');
    if (prev) prev.onclick = () => { tourState.idx--; renderTourStep(); };
    box.querySelector('#sp-tour-next').onclick = () => {
      if (isLast) endTour();
      else { tourState.idx++; renderTourStep(); }
    };
  }

  function startTour(steps) {
    if (!Array.isArray(steps) || !steps.length) return;
    tourState = { steps, idx: 0 };
    renderTourStep();
  }

  function mountHeaderTools(container) {
    if (!container || typeof document === 'undefined') return;
    const tr = t();
    let wrap = container.querySelector('.sp-header-tools');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'sp-header-tools';
      wrap.innerHTML = `
        <div class="sp-lang-pill" role="group" aria-label="Language">
          <button type="button" data-sp-lang="en">EN</button>
          <button type="button" data-sp-lang="vi">VI</button>
        </div>
        <button type="button" class="sp-tool-btn" id="sp-open-search" title="Quick Jump (Ctrl+K)">⌘K</button>
        <button type="button" class="sp-tool-btn" id="sp-open-prefs" title="Audience & Accessibility"></button>
        <button type="button" class="sp-tool-btn" id="sp-open-glossary" title="Glossary & Keyboard Shortcuts (?)">?</button>
      `;
      container.append(wrap);
      wrap.querySelectorAll('[data-sp-lang]').forEach(btn => {
        btn.onclick = () => save({ lang: btn.dataset.spLang });
      });
      wrap.querySelector('#sp-open-search').onclick = openQuickJump;
      wrap.querySelector('#sp-open-prefs').onclick = openPrefsModal;
      wrap.querySelector('#sp-open-glossary').onclick = () => openGlossaryModal('');
    }
    wrap.querySelectorAll('[data-sp-lang]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.spLang === current.lang));
    });
    const searchBtn = wrap.querySelector('#sp-open-search');
    if (searchBtn) searchBtn.setAttribute('aria-label', tr.searchBtn);
    const prefsBtn = wrap.querySelector('#sp-open-prefs');
    if (prefsBtn) prefsBtn.textContent = tr.prefsBtn;
  }

  const COLAB_URL = 'https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/BioAI_PyTorch_ML_RL_Suite.ipynb';

  const PAGE_META = {
    'kinetics.html': {
      h1Vi: 'Xưởng kiểm định Động học Enzyme & Mô hình OOD',
      leadVi: 'Kiểm chứng các định luật tốc độ cơ chế có tổng quát hóa sang nồng độ cơ chất chưa thấy—tách biệt nội suy trong miền với ngoại suy biên ngoài phân phối (OOD) trên 9 đồ thị chẩn đoán.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Compare how quickly enzymes reach top speed (Vmax) and why fitting inside measured doses can fail at extremes.',
          vi: 'Quan sát enzyme đạt tốc độ tối đa (Vmax) và vì sao khớp tốt ở giữa vẫn có thể sai lệch mạnh ở nồng độ cực trị.',
        },
        student: {
          en: 'Toggle Saturation vs Lineweaver–Burk / Eadie–Hofstee plots and click holdout cells to inspect OOD extrapolation cliffs.',
          vi: 'Chuyển qua lại đồ thị bão hòa với Lineweaver–Burk / Eadie–Hofstee và bấm ô kiểm thử để xem sai số ngoại suy OOD.',
        },
        biologist: {
          en: 'Distinguish competitive (Km), non-competitive (Vmax), Hill cooperativity, and Haldane substrate inhibition across replicates.',
          vi: 'Phân biệt ức chế cạnh tranh (Km), không cạnh tranh (Vmax), hợp tác Hill và ức chế cơ chất Haldane trên các lần lặp.',
        },
        researcher: {
          en: 'Audit AICc weights, Lin CCC, pure-replicate noise floor s_pure, F₀.₉₅ SSE contours, and Fisher active-learning leverage.',
          vi: 'Kiểm định trọng số AICc, Lin CCC, ngưỡng nhiễu lặp s_pure, đồng mức tin cậy F₀.₉₅ và đòn bẩy Fisher học chủ động.',
        },
      },
      tour: [
        {
          selector: '.kw-control-bar',
          titleEn: '1. Dataset, Holdout Split & 6 Hypotheses',
          titleVi: '1. Tập dữ liệu, Chia giữ lại & 6 Giả thuyết',
          bodyEn: 'Switch between Treloar Puromycin, mechanistic inhibition/cooperativity benchmarks, or custom CSVs and hold out any concentration.',
          bodyVi: 'Chuyển đổi giữa Puromycin, các mô hình ức chế/hợp tác hoặc CSV riêng và giữ lại một nồng độ để kiểm thử OOD.',
        },
        {
          selector: '#curves',
          titleEn: '2. Rate Laws & Classical Linearizations',
          titleVi: '2. Đường cong Tốc độ & Tuyến tính hóa',
          bodyEn: 'Compare nonlinear saturation against Lineweaver–Burk, Eadie–Hofstee, and Hanes–Woolf coordinate transforms.',
          bodyVi: 'Đối chiếu đường cong bão hòa phi tuyến với các phép biến đổi tọa độ Lineweaver–Burk, Eadie–Hofstee và Hanes–Woolf.',
        },
        {
          selector: '#contour-canvas',
          titleEn: '3. 2D Parameter SSE Contours',
          titleVi: '3. Bản đồ Đồng mức Tham số SSE 2D',
          bodyEn: 'Inspect exact F₀.₉₅ joint confidence regions over Vmax and Km to see when parameter uncertainties separate.',
          bodyVi: 'Quan sát vùng tin cậy liên hợp F₀.₉₅ trên không gian Vmax–Km để biết khi nào các tham số tách biệt rõ.',
        },
      ],
    },
    'tomography.html': {
      h1Vi: 'Bên trong mẫu vật · Chụp cắt lớp Cryo-ET',
      leadVi: 'Kiểm định cách tái tạo đại phân tử và mẫu chuẩn từ dữ liệu chiếu nghiêng thưa, nhiễu hoặc khuyết nêm qua 6 bộ giải: Fourier (FBP/WBP), đại số (SIRT/SART), Poisson (MLEM) và nén cảm biến (CS-TV).',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'See how 2D shadow projections (sinograms) rebuild a hidden 3D macromolecule slice—and what blurs when angles go missing.',
          vi: 'Khám phá cách ảnh chiếu 2D (sinogram) tái tạo lát cắt phân tử 3D ẩn—và điều gì bị nhòe khi thiếu góc chụp.',
        },
        student: {
          en: 'Compare FBP streaks vs iterative SIRT and CS-TV under a ±60° Cryo-ET missing wedge and electron-dose shot noise.',
          vi: 'So sánh vệt sọc FBP với SIRT lặp và CS-TV khi thiếu nêm góc ±60° và nhiễu liều điện tử thấp.',
        },
        biologist: {
          en: 'Inspect 10 AlphaFold & 4 PDB scattering slices with 300 kV CTF phase-flipping and gold-standard FRC 0.143 resolution.',
          vi: 'Khảo sát lát cắt tán xạ của 10 cấu trúc AlphaFold & 4 PDB với hiệu chỉnh CTF 300 kV và độ phân giải chuẩn FRC 0.143.',
        },
        researcher: {
          en: 'Audit transpose-exact Radon operators, L-curve λ*, Leave-One-Tilt-Out CV, and Kaipio–Somersalo inverse-crime bias.',
          vi: 'Kiểm định toán tử Radon chuyển vị chuẩn, đường cong L (λ*), kiểm chéo bỏ-1-góc và sai lệch "tội ác nghịch" 2×.',
        },
      },
      tour: [
        {
          selector: '.tw-controls-grid',
          titleEn: '1. Acquisition Physics & 6 Solvers',
          titleVi: '1. Vật lý Thu nhận & 6 Bộ giải Tái tạo',
          bodyEn: 'Adjust tilt counts, ±60° missing wedge, electron dose, 300 kV CTF, and compare FBP, WBP, SIRT, SART, MLEM, and CS-TV.',
          bodyVi: 'Điều chỉnh số góc chiếu, nêm khuyết ±60°, liều điện tử, CTF 300 kV và so sánh FBP, WBP, SIRT, SART, MLEM, CS-TV.',
        },
        {
          selector: '.tw-panes',
          titleEn: '2. 4-Pane Tilt-Series & Sinogram Stage',
          titleVi: '2. Sân khấu 4 Khung: 3D, Lát cắt & Sinogram',
          bodyEn: 'Watch the 3D beam fan, ground-truth slice, Radon sinogram, and live reconstruction update in lockstep.',
          bodyVi: 'Quan sát đồng bộ chùm tia 3D, lát cắt chuẩn, sinogram Radon và kết quả tái tạo tức thì.',
        },
        {
          selector: '#left-svg',
          titleEn: '3. FRC 0.143 & Fourier K-Space Diagnostics',
          titleVi: '3. Chẩn đoán FRC 0.143 & Không gian K',
          bodyEn: 'Measure effective resolution in Ångströms via Fourier Ring Correlation and inspect missing-wedge artifacts in 2D k-space.',
          bodyVi: 'Đo độ phân giải thực tế theo Ångström qua tương quan vòng Fourier và kiểm tra vùng khuyết nêm trong k-space.',
        },
      ],
    },
    'llps.html': {
      h1Vi: 'Bên trong giọt ngưng tụ',
      leadVi: 'Khảo sát tách pha lỏng–lỏng Flory–Huggins (binodal/spinodal), rào khuếch tán biên N&B/RICS, quy luật Ostwald (τ = −1.51) và sự già hóa FRAP trên 12 hệ protein.',
      colab: false,
      audienceNotes: {
        explorer: {
          en: 'See how disordered proteins gather into dynamic liquid droplets above a threshold concentration—and how aging turns fluids into gels.',
          vi: 'Khám phá cách protein rối tập hợp thành giọt lỏng khi vượt ngưỡng nồng độ—và cách giọt già hóa thành gel đặc.',
        },
        student: {
          en: 'Compare WT Tau 2N4R vs MTBR control, drag confocal scanline y₀ over the FRAP kymograph, and inspect temperature/salt dissolution.',
          vi: 'Đối chiếu Tau 2N4R với đối chứng MTBR, kéo đường quét y₀ trên giản đồ FRAP và thử hòa tan giọt bằng nhiệt độ hoặc muối NaCl.',
        },
        biologist: {
          en: 'Track how P301L & AT8 lower CDC (0.53–0.63 μM), accumulate TOC1 oligomers without ThS fibrils, and slow inert transport across borders.',
          vi: 'Theo dõi cách P301L và AT8 hạ ngưỡng CDC, tích tụ oligomer TOC1 nhưng âm tính ThS, và tạo rào cản RICS ở ranh giới giọt.',
        },
        researcher: {
          en: 'Inspect exact Δμ=0 Flory–Huggins coexistence tied to UniProt/OpenTargets targets, 2D Cahn–Hilliard slices, and Unity Catalog/MLflow exports.',
          vi: 'Kiểm định nghiệm cân bằng Flory–Huggins liên kết UniProt/OpenTargets, lát cắt Cahn–Hilliard và xuất chuẩn Unity Catalog/MLflow.',
        },
      },
      tour: [
        {
          selector: '.tw-controls-grid',
          titleEn: '1. Thermodynamic Buffer & Aging Controls',
          titleVi: '1. Môi trường Đệm, Nhiệt độ & Già hóa',
          bodyEn: 'Sweep [C₀], temperature (22 °C → 37 °C), salt (50 → 500 mM NaCl), PEG crowding, and 1,6-hexanediol across 12 verified constructs.',
          bodyVi: 'Điều chỉnh nồng độ, nhiệt độ (22 → 37 °C), NaCl (50 → 500 mM), PEG và 1,6-hexanediol trên 12 hệ protein kiểm chứng.',
        },
        {
          selector: '.tw-panes',
          titleEn: '2. 4-Pane Confocal & FRAP Kymograph Stage',
          titleVi: '2. Sân khấu 4 Khung: 3D, Lát cắt & Giản đồ FRAP',
          bodyEn: 'Move z through the 3D droplets, drag scanline y₀ to update the I(u, t) kymograph, and toggle Signed Δ or N&B Border Variance in Pane 4.',
          bodyVi: 'Trượt lát cắt z trong khối giọt 3D, kéo scanline y₀ xem kymograph FRAP và bật bản đồ vòng biên N&B ở Khung 4.',
        },
        {
          selector: '#left-svg',
          titleEn: '3. Binodal Phase Diagram, FRAP & Boundary RICS',
          titleVi: '3. Giản đồ Pha Binodal, FRAP & RICS Biên',
          bodyEn: 'Audit Flory–Huggins tie lines alongside Kanaan CDC regressions and Strom et al. (2017) Ostwald τ = −1.51 & RICS diffusion barriers.',
          bodyVi: 'Kiểm chứng tie-line Flory–Huggins cùng hồi quy CDC Kanaan và rào khuếch tán biên Strom (2017).',
        },
      ],
    },
    'transport.html': {
      h1Vi: 'Xưởng Vận chuyển Phân tử 3D & Theo dõi Đơn hạt (SPT)',
      leadVi: 'Theo dõi quần thể đại phân tử 3D qua 8 chế độ vận chuyển ngẫu nhiên (Brownian, fBm, CTRW, Spot-On) gắn với thủy động lực Stokes–Einstein từ AlphaFold/PDB và ước lượng nhiễu camera Michalet–Berglund.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Watch molecules jitter freely, ride cellular motors, or get trapped in chromatin pockets inside a 3D live-cell movie.',
          vi: 'Quan sát phân tử dao động tự do, trượt theo động cơ tế bào hoặc bị giữ trong bẫy chất nhiễm sắc trong không gian 3D.',
        },
        student: {
          en: 'Compare ensemble vs time-averaged MSD to spot ergodicity breaking (CTRW) vs viscoelastic fBm subdiffusion.',
          vi: 'Đối chiếu EA-MSD với TA-MSD để nhận diện phá vỡ tính ergodic (CTRW) so với khuếch tán nhớt đàn hồi fBm.',
        },
        biologist: {
          en: 'Couple AlphaFold/PDB radii of gyration via Stokes–Einstein hydrodynamics and inspect Spot-On bound vs free chromatin pools.',
          vi: 'Liên kết bán kính hồi chuyển AlphaFold/PDB qua Stokes–Einstein và đo tỷ lệ gắn/tự do Spot-On trên nhiễm sắc chất.',
        },
        researcher: {
          en: 'Benchmark Michalet–Berglund CVE ± CRLB against blurred OLS, Van Hove α₂ kurtosis, and 7-model held-out NLL/AIC inference.',
          vi: 'Đánh giá bộ ước lượng CVE ± CRLB trước nhiễu định vị/mờ chuyển động, độ nhọn Van Hove α₂ và suy luận NLL/AIC 7 mô hình.',
        },
      },
      tour: [
        {
          selector: '#world',
          titleEn: '1. 3D Live-Cell Single-Particle Stage',
          titleVi: '1. Sân khấu Theo dõi Đơn hạt 3D',
          bodyEn: 'Orbit 3D trajectories with ±1σ covariance ellipsoids, comet tails, and optional virtual FRAP bleach spheres.',
          bodyVi: 'Xoay không gian quỹ đạo 3D kèm elip hiệp phương sai ±1σ, đuôi sao chổi và vùng tẩy huỳnh quang FRAP ảo.',
        },
        {
          selector: '.tp-controls-card',
          titleEn: '2. Transport Regimes & Camera Blur',
          titleVi: '2. Chế độ Vận chuyển & Nhiễu Camera',
          bodyEn: 'Switch between Brownian, fBm, CTRW, Spot-On, and tune AlphaFold macromolecular tracers plus localization blur.',
          bodyVi: 'Chọn cơ chế Brownian, fBm, CTRW, Spot-On và tinh chỉnh phân tử AlphaFold cùng sai số định vị sCMOS.',
        },
        {
          selector: '.tp-analytics-grid',
          titleEn: '3. 10-Panel MSD, CVE & Inference Suite',
          titleVi: '3. 10 Đồ thị MSD, CVE & Suy luận Mô hình',
          bodyEn: 'Inspect anomalous exponent α̂, ergodicity breaking, CVE vs CRLB efficiency, and 7-model held-out Akaike weights.',
          bodyVi: 'Kiểm tra số mũ dị thường α̂, phá vỡ ergodic, hiệu suất CVE so với CRLB và trọng số Akaike 7 mô hình.',
        },
      ],
    },
    'audit.html': {
      h1Vi: 'Kiểm định Phân đoạn Cellpose & Độ tin cậy AlphaFold',
      leadVi: 'Kiểm định khớp đối tượng Hungarian, Panoptic Quality (PQ = SQ × RQ) và lỗi gộp/tách Cellpose song song với logit PredictedLDDTHead, entropy Shannon, hiệu chuẩn T* và ma trận PAE/pTM 48×48 AlphaFold DB v6.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Click any cell nucleus to see if AI merged or split it—and inspect where AlphaFold is confident vs uncertain along a protein.',
          vi: 'Nhấp vào từng nhân tế bào để xem AI có gộp nhầm hay tách đôi—và kiểm tra vùng AlphaFold chắc chắn hay mơ hồ trên chuỗi protein.',
        },
        student: {
          en: 'Sweep IoU threshold τ and shift Δx to see how Cellpose AP(τ) and Panoptic Quality react to tiny boundary errors.',
          vi: 'Kéo ngưỡng IoU τ và độ lệch Δx để thấy AP(τ) cùng Panoptic Quality biến đổi ra sao trước sai số biên nhỏ.',
        },
        biologist: {
          en: 'Compare 5 microscopy segmentation pipelines and inspect residue-level pLDDT logits & rigid PAE domain blocks across 12 structures.',
          vi: 'So sánh 5 thuật toán phân đoạn ảnh hiển vi và xem phân phối logit pLDDT, khối miền PAE cứng trên 12 cấu trúc sinh học.',
        },
        researcher: {
          en: 'Audit exact Kuhn–Munkres IoU assignment, Boundary F1, temperature-scaled ECE(T*), Shannon entropy Ĥ, and Jumper Eq. 38 pTM.',
          vi: 'Kiểm định gán cặp Kuhn–Munkres chuẩn, Boundary F1, ECE(T*) sau hiệu chuẩn nhiệt độ, entropy Ĥ và pTM theo Jumper Eq. 38.',
        },
      },
      tour: [
        {
          selector: '#mask-canvas',
          titleEn: '1. Track A · Cellpose Hungarian IoU Inspector',
          titleVi: '1. Track A · Kiểm định Phân đoạn Cellpose',
          bodyEn: 'Click any nucleus to inspect pairwise IoU, true-positive matching, and merge/split/shift failure taxonomy.',
          bodyVi: 'Nhấp vào từng nhân tế bào để xem IoU từng cặp, khớp 1-1 Hungarian và phân loại lỗi gộp/tách/dịch biên.',
        },
        {
          selector: '#pae-canvas',
          titleEn: '2. Track B · AlphaFold PAE & Logit Head',
          titleVi: '2. Track B · Ma trận PAE & Logit AlphaFold',
          bodyEn: 'Click the 48×48 PAE domain map or adjust temperature T* to inspect per-residue softmax logits and Shannon entropy.',
          bodyVi: 'Nhấp lên bản đồ miền PAE 48×48 hoặc chỉnh nhiệt độ T* để kiểm định phân phối logit và entropy từng residue.',
        },
        {
          selector: '.au-analytics-grid',
          titleEn: '3. Quantitative AP(τ) & Calibration Curves',
          titleVi: '3. Đường cong AP(τ) & Hiệu chuẩn ECE(T)',
          bodyEn: 'Switch tabs to audit COCO mAP@[.5:.95], Hungarian matrices, reliability diagrams, and the 12-structure atlas.',
          bodyVi: 'Chuyển tab để kiểm tra COCO mAP@[.5:.95], ma trận IoU, độ tin cậy hiệu chuẩn và toàn bộ 12 cấu trúc.',
        },
      ],
    },
    'research.html': {
      h1Vi: 'Khi nào xếp hạng tốt hơn mang lại xác suất chuẩn xác hơn?',
      leadVi: 'So sánh bốn họ mô hình huấn luyện trên cùng 569 mẫu tế bào học. Khảo sát năng lực xếp hạng (AUROC), sai số xác suất (Brier) và tác động khi thay đổi ngưỡng quyết định.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'A model can sort high-risk vs low-risk patients well yet still give poorly calibrated probability numbers.',
          vi: 'Một mô hình có thể xếp hạng nguy cơ tốt nhưng vẫn cho con số xác suất dự báo lệch khỏi thực tế.',
        },
        student: {
          en: 'Move the decision threshold slider to watch false positives and false negatives trade off across 569 cytology cases.',
          vi: 'Kéo thanh ngưỡng quyết định để quan sát sự đánh đổi giữa dương tính giả và âm tính giả trên 569 ca tế bào học.',
        },
        biologist: {
          en: 'Compare logistic regression, k-NN, RBF SVM, and random forest reliability before picking clinical operating points.',
          vi: 'Đối chiếu độ tin cậy xác suất của hồi quy logistic, k-NN, RBF SVM và random forest trước khi chọn ngưỡng sàng lọc.',
        },
        researcher: {
          en: 'Examine 5×4 nested CV fold AUROCs alongside 1,000-draw paired stratified bootstrap ΔBrier intervals.',
          vi: 'Kiểm định AUROC từng fold 5×4 lồng nhau cùng khoảng tin cậy bootstrap phân tầng bắt cặp 1.000 lần cho ΔBrier.',
        },
      },
      tour: [
        {
          selector: '#models',
          titleEn: '1. 5×4 Nested CV Model Comparison',
          titleVi: '1. Bảng So sánh Kiểm chéo Lồng nhau 5×4',
          bodyEn: 'Compare mean outer-fold AUROC ranking against pooled Brier probability error and paired bootstrap ΔBrier intervals.',
          bodyVi: 'So sánh xếp hạng AUROC trung bình với sai số xác suất Brier gộp và khoảng tin cậy ΔBrier bootstrap.',
        },
        {
          selector: '#reliability',
          titleEn: '2. Probability Reliability Diagram',
          titleVi: '2. Biểu đồ Độ tin cậy Xác suất',
          bodyEn: 'Points close to the dashed diagonal mean predicted probabilities match observed malignancy proportions.',
          bodyVi: 'Các điểm nằm sát đường chéo đứt nét chứng tỏ xác suất dự báo khớp với tỷ lệ thực tế.',
        },
        {
          selector: '#threshold',
          titleEn: '3. Interactive Decision Threshold Sandbox',
          titleVi: '3. Hộp thử Ngưỡng Quyết định Tương tác',
          bodyEn: 'Drag the cutoff slider to inspect live confusion counts, sensitivity, and specificity before saving to workspace.',
          bodyVi: 'Kéo thanh ngưỡng để xem ma trận nhầm lẫn, độ nhạy và độ đặc hiệu theo thời gian thực.',
        },
      ],
    },
    'practical.html': {
      h1Vi: 'Thực hành Động học Enzyme',
      leadVi: 'Hai chế phẩm có dùng chung một đường bão hòa không? Khớp tốc độ ban đầu, dự đoán nồng độ chưa thấy và bảo vệ giới hạn kết luận của bạn.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Load the classic enzyme dataset, click Fit, and test whether a drug shifts the saturation curve.',
          vi: 'Nạp bộ dữ liệu enzyme kinh điển, bấm Khớp mô hình và kiểm tra xem thuốc có làm dịch chuyển đường bão hòa không.',
        },
        student: {
          en: 'Write your hypothesis first, compare shared vs separate RMSE across concentration folds, and check the rubric.',
          vi: 'Ghi giả thuyết trước khi chạy, so sánh RMSE dùng chung với tách riêng theo từng nồng độ và đối chiếu rubric.',
        },
        biologist: {
          en: 'Upload your own conc,rate,state CSV with explicit units and evaluate apparent Vmax/Km shifts without overclaiming Kd.',
          vi: 'Tải CSV đo đạc riêng (conc,rate,state) kèm đơn vị chuẩn và đánh giá dịch chuyển Vmax/Km biểu kiến thận trọng.',
        },
        researcher: {
          en: 'Contrast observation-weighted vs equal-concentration RMSE across held-out folds and export a lossless JSON/CSV lab record.',
          vi: 'So sánh RMSE trọng số mẫu với trọng số đều theo nồng độ trên tập giữ lại và xuất hồ sơ thực hành JSON/CSV.',
        },
      },
      tour: [
        {
          selector: '#track',
          titleEn: '1. Select Practical Track & Hypothesis',
          titleVi: '1. Chọn Lộ trình & Ghi Giả thuyết',
          bodyEn: 'Pick Undergraduate (30 min) or Graduate (60 min) track and record your prediction before running the fit.',
          bodyVi: 'Chọn lộ trình Đại học (30 phút) hoặc Sau đại học (60 phút) và ghi giả thuyết trước khi khớp số liệu.',
        },
        {
          selector: '#example',
          titleEn: '2. Load Puromycin Data or Local CSV',
          titleVi: '2. Nạp Dữ liệu Puromycin hoặc File CSV',
          bodyEn: 'Populate the 23 published galactosyltransferase measurements or upload your own comma-separated assay file.',
          bodyVi: 'Nạp nhanh 23 phép đo galactosyltransferase công bố hoặc tải tệp CSV thực nghiệm từ máy của bạn.',
        },
        {
          selector: '#run',
          titleEn: '3. Fit & Validate Leave-One-Concentration-Out',
          titleVi: '3. Khớp & Kiểm định Bỏ-Một-Nồng-Độ',
          bodyEn: 'Run shared vs separate Michaelis–Menten nonlinear fits, inspect fold RMSEs, and save your record to the workspace.',
          bodyVi: 'Chạy khớp phi tuyến dùng chung và tách riêng, đối chiếu sai số từng nồng độ và lưu vào kho bằng chứng.',
        },
      ],
    },
    'language.html': {
      h1Vi: 'Phòng Lab Ngôn ngữ & Vật lý 3D',
      leadVi: 'Hai ngôn ngữ có thể điều khiển cùng một cảnh vật lý không? Theo dõi câu lệnh từ đếm từ (token) đến hành động có cấu trúc và thử lược bỏ từ.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Type an English or Spanish instruction like "drop the red ball" and watch AI translate words into 3D motion.',
          vi: 'Nhập lệnh tiếng Anh hoặc Tây Ban Nha như "drop the red ball" và xem AI biến ngôn từ thành chuyển động 3D.',
        },
        student: {
          en: 'Scrub the Transformation Timeline slider to see gradient-guided filler compression keep meaning while shrinking tokens.',
          vi: 'Kéo thanh giai đoạn chuyển hóa để thấy cơ chế nén theo gradient lược bỏ từ đệm mà vẫn giữ nguyên ý nghĩa.',
        },
        biologist: {
          en: 'Notice how an independent symbolic grammar gate withholds physical execution whenever out-of-scope words appear.',
          vi: 'Quan sát cổng kiểm tra văn phạm độc lập chặn thực thi vật lý khi đầu vào vượt ngoài miền từ vựng hợp lệ.',
        },
        researcher: {
          en: 'Inspect 12D class-weight vectors, k-NN semantic shortest paths, logit contribution beams, and Shannon class entropy.',
          vi: 'Khảo sát vector trọng số 12 chiều, đường đi ngắn nhất k-NN, tia đóng góp logit từng từ và entropy phân loại.',
        },
      },
      tour: [
        {
          selector: '#prompt',
          titleEn: '1. Bilingual Command Input',
          titleVi: '1. Nhập Câu lệnh Song ngữ',
          bodyEn: 'Test English or Spanish commands with filler words and check when the independent grammar validator accepts or withholds physics.',
          bodyVi: 'Thử nghiệm lệnh tiếng Anh hoặc Tây Ban Nha có kèm từ đệm và kiểm tra cổng xác thực văn phạm độc lập.',
        },
        {
          selector: '#scene',
          titleEn: '2. 4-Stage Transformation & 3D Physics',
          titleVi: '2. Chuỗi Biến đổi 4 Giai đoạn & Cảnh 3D',
          bodyEn: 'Drag the timeline slider from raw tokens to gradient-guided compression and play the resulting 3D ball/cube motion.',
          bodyVi: 'Kéo thanh giai đoạn từ token thô tới nén theo gradient và chạy mô phỏng rơi/trượt vật thể 3D.',
        },
        {
          selector: '#token',
          titleEn: '3. Weight-Space & Entropy Inspector',
          titleVi: '3. Khảo sát Không gian Trọng số & Entropy',
          bodyEn: 'Select any vocabulary token to view signed logit contributions, shortest semantic paths, and class entropy.',
          bodyVi: 'Chọn từng từ vựng để xem mức đóng góp logit có dấu, đường đi ngữ nghĩa ngắn nhất và entropy phân loại.',
        },
      ],
    },
    'training.html': {
      h1Vi: 'Xưởng Huấn luyện BioAI & RL (12 Mô hình)',
      leadVi: 'Khảo sát 12 quy trình huấn luyện chuyên sâu (Deep Learning, Học tăng cường Sâu và Học máy Cổ điển có hiệu chuẩn) liên thông trực tiếp giữa sổ tay Jupyter/Colab và các phòng lab trong Studio.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Compare 12 AI training runs across 3D proteins, DNA sequences, Cryo-ET microscopes, enzyme kinetics, and language control.',
          vi: 'So sánh 12 mô hình AI huấn luyện trên cấu trúc protein 3D, trình tự DNA, kính hiển vi Cryo-ET, động học enzyme và ngôn ngữ.',
        },
        student: {
          en: 'Filter DL, RL, and ML runs, scrub checkpoints on the learning curve, compare baseline ablations, and pass the 2-question check.',
          vi: 'Lọc 3 nhóm DL, RL, ML, kéo thanh lịch sử huấn luyện để xem độ hội tụ, đối chiếu baseline và trả lời câu hỏi kiểm tra.',
        },
        biologist: {
          en: 'Inspect target biological labs, provenance honesty tags (Repo Empirical vs Colab PyTorch Ref), and Colab-to-Studio JSON exports.',
          vi: 'Kiểm tra phòng lab sinh học tương ứng, nhãn nguồn gốc minh bạch và tải gói JSON kết nối trực tiếp vào phòng lab phân tích.',
        },
        researcher: {
          en: 'Audit OOD holdouts, conservative Verlet ΔH drift, PER/SAC/A2C objectives, nested CV calibration, and zero-leakage feature panels.',
          vi: 'Kiểm chứng tách tập OOD theo protein, bảo toàn năng lượng Verlet ΔH, thuật toán PER/SAC/A2C, hiệu chuẩn CV lồng và tránh rò rỉ dữ liệu.',
        },
      },
      tour: [
        {
          selector: '#tr-cat-filters',
          titleEn: '1. Filter DL, RL & ML Pipelines',
          titleVi: '1. Lọc 3 Nhóm Deep Learning, RL & ML',
          bodyEn: 'Switch between all 12 training pipelines or focus specifically on PyTorch DL, Reinforcement Learning, or Classical ML.',
          bodyVi: 'Chuyển nhanh giữa 12 quy trình hoặc lọc riêng nhóm Học sâu, Học tăng cường Sâu hay Học máy Hiệu chuẩn.',
        },
        {
          selector: '#tr-curve-svg',
          titleEn: '2. Trajectories & Baseline Ablations',
          titleVi: '2. Đường cong Hội tụ & Đối chiếu Baseline',
          bodyEn: 'Scrub training checkpoints live and toggle between generalization curves and multi-method ablation bars.',
          bodyVi: 'Kéo thanh bước huấn luyện và chuyển đổi giữa đường cong hội tụ với biểu đồ so sánh các phương pháp chuẩn.',
        },
        {
          selector: '#tr-table-body',
          titleEn: '3. 12-Run Leaderboard & Colab Bridges',
          titleVi: '3. Bảng 12 Mô hình & Liên kết Colab',
          bodyEn: 'Click any row to open its Colab Jupyter notebook, download compatible Studio JSON packets, or save into Workspace.',
          bodyVi: 'Chọn từng mô hình để mở sổ tay Colab tương ứng, tải tệp JSON đồng bộ vào Studio hoặc lưu vào Kho bằng chứng.',
        },
      ],
    },
    'workspace.html': {
      h1Vi: 'Kho bằng chứng & Đối chiếu',
      leadVi: 'Tổng hợp kết quả đo đạc, khoảng cách cấu trúc, kiểm chuẩn hiệu chuẩn, kiểm định an toàn ngôn ngữ và mô phỏng từ cả 12 phòng lab. Đối chiếu các lượt chạy tương thích và xuất gói dữ liệu ký SHA-256 độc lập.',
      colab: false,
      audienceNotes: {
        explorer: {
          en: 'This is your lab notebook: load the sample comparison or save runs from any lab to view them side by side.',
          vi: 'Đây là sổ tay lưu trữ: nạp mẫu so sánh có sẵn hoặc lưu kết quả từ bất kỳ phòng lab nào để đặt cạnh nhau.',
        },
        student: {
          en: 'Pick two runs with matching metrics, examine the delta bar chart, and write a brief claim + limitation review note.',
          vi: 'Chọn 2 lượt chạy cùng chỉ số, xem biểu đồ chênh lệch và ghi nhận định khoa học kèm giới hạn trước khi xuất.',
        },
        biologist: {
          en: 'Notice how Measured vs Simulated badges and comparisonKey guards prevent misleading subtraction across incompatible assays.',
          vi: 'Nhãn Đo đạc vs Mô phỏng cùng comparisonKey giúp ngăn phép trừ sai lệch giữa các phép đo khác bản chất.',
        },
        researcher: {
          en: 'Export portable assay-evidence/1 JSON packets, tabular CSVs, or peer-review Markdown reports directly from browser storage.',
          vi: 'Xuất gói dữ liệu chuẩn assay-evidence/1 (JSON), bảng CSV hoặc báo cáo phản biện Markdown trực tiếp từ trình duyệt.',
        },
      },
      tour: [
        {
          selector: '.toolbar',
          titleEn: '1. Filter Evidence by Type & Dataset',
          titleVi: '1. Lọc Bằng chứng theo Loại & Tập dữ liệu',
          bodyEn: 'Separate Measured from Simulated runs, filter by dataset, search methods, or sort by metric value.',
          bodyVi: 'Tách biệt kết quả Đo đạc với Mô phỏng, lọc theo tập dữ liệu, tìm phương pháp hoặc sắp xếp theo giá trị.',
        },
        {
          selector: '#records',
          titleEn: '2. Saved Lab Records',
          titleVi: '2. Thẻ Kết quả Đã lưu từ Các Lab',
          bodyEn: 'Check any two compatible records (or load the sample comparison above) to compare them side by side.',
          bodyVi: 'Chọn hai thẻ tương thích (hoặc nạp mẫu so sánh) để đối chiếu trực tiếp cạnh nhau.',
        },
        {
          selector: '#compare-panel',
          titleEn: '3. Side-by-Side Comparison & Export',
          titleVi: '3. So sánh Trực quan & Xuất Báo cáo',
          bodyEn: 'Inspect metric deltas, attach your review note, and export JSON, CSV, or Markdown packets.',
          bodyVi: 'Xem chênh lệch chỉ số, đính kèm ghi chú phản biện và xuất gói JSON, CSV hoặc Markdown.',
        },
      ],
    },
    'customize.html': {
      h1Vi: 'Tùy biến & Triển khai Studio',
      leadVi: 'Chỉnh sửa thương hiệu, bảng màu và danh sách thẻ phòng lab trực quan ngay trên trình duyệt. Xem trước tức thì rồi xuất bản lên GitHub Pages, Vercel, Netlify hoặc tên miền riêng.',
      colab: false,
      audienceNotes: {
        explorer: {
          en: 'Change the studio name, colors, and lab cards visually and preview your customized version in one click.',
          vi: 'Đổi tên studio, bảng màu và danh sách thẻ phòng lab trực quan rồi xem trước phiên bản riêng chỉ với một cú nhấp.',
        },
        student: {
          en: 'Try a color theme swatch and click "Apply live browser preview" to customize your local study workspace.',
          vi: 'Thử chọn bảng màu mới và bấm "Apply live browser preview" để cá nhân hóa giao diện học tập của bạn.',
        },
        biologist: {
          en: 'Tailor lab cards and workspace banners for your research group or course syllabus without writing code.',
          vi: 'Tùy chỉnh danh sách thẻ phòng lab và biểu ngữ cho nhóm nghiên cứu hoặc giáo trình giảng dạy mà không cần viết code.',
        },
        researcher: {
          en: 'Generate deterministic studio-config.js builds ready for static deployment on GitHub Pages, Vercel, Netlify, or Cloudflare.',
          vi: 'Xuất cấu hình studio-config.js hoàn chỉnh để triển khai tĩnh tức thì lên GitHub Pages, Vercel, Netlify hoặc Cloudflare.',
        },
      },
      tour: [
        {
          selector: '#brandName',
          titleEn: '1. Brand & Hero Copy',
          titleVi: '1. Thương hiệu & Tiêu đề Trang chủ',
          bodyEn: 'Edit the studio name, mark symbol, hero accent text, and repository URL in real time.',
          bodyVi: 'Chỉnh sửa tên studio, biểu tượng, tiêu đề chính và liên kết kho mã nguồn ngay lập tức.',
        },
        {
          selector: '#presets',
          titleEn: '2. Theme Palette & Colors',
          titleVi: '2. Bảng màu & Chủ đề Giao diện',
          bodyEn: 'Apply curated palettes like Botanical Forest or Deep Marine, or pick exact hex colors.',
          bodyVi: 'Chọn nhanh bộ màu dựng sẵn như Botanical Forest, Deep Marine hoặc tinh chỉnh từng mã màu hex.',
        },
        {
          selector: '#code-output',
          titleEn: '3. Live Preview & Generated Config',
          titleVi: '3. Xem trước & Xuất studio-config.js',
          bodyEn: 'Preview changes locally in your browser or copy/download studio-config.js to publish on any static host.',
          bodyVi: 'Xem trước ngay trên trình duyệt hoặc sao chép/tải studio-config.js để xuất bản lên mọi nền tảng tĩnh.',
        },
      ],
    },
    'methods.html': {
      h1Vi: 'Phương pháp & Nguồn dữ liệu',
      leadVi: 'Truy vết từng kết quả trong Assay Evidence Studio về tập dữ liệu gốc, công thức toán học, mã nguồn tham chiếu và giới hạn phạm vi đã biết.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Browse plain-language links to the public datasets, biological structures, and notebooks powering every lab.',
          vi: 'Tra cứu nguồn dữ liệu công khai, cấu trúc sinh học và sổ tay lập trình đứng sau từng phòng lab.',
        },
        student: {
          en: 'Follow the 10 KEGG gene entries, Puromycin kinetics citations, and the unified PyTorch/ML/RL starter notebooks.',
          vi: 'Theo dõi 10 mã gen KEGG, nguồn số liệu động học Puromycin và các sổ tay PyTorch/ML/RL đi kèm.',
        },
        biologist: {
          en: 'Verify RCSB PDB complex chains (8AW3, 1MBO, 1BNA), AlphaFold DB v6 accessions, and biological model assumptions.',
          vi: 'Kiểm tra danh sách chuỗi PDB (8AW3, 1MBO, 1BNA), mã truy cập AlphaFold DB v6 và giả định mô hình sinh học.',
        },
        researcher: {
          en: 'Audit pinned upstream commits (Cellpose a54cb48, AlphaFold c77e5d2, MACE 1f44a4b), exact equations, and offline CLI scripts.',
          vi: 'Đối chiếu commit gốc (Cellpose a54cb48, AlphaFold c77e5d2, MACE 1f44a4b), phương trình toán học và công cụ CLI ngoại tuyến.',
        },
      },
      tour: [
        {
          selector: '.toc',
          titleEn: '1. Section Jump Index',
          titleVi: '1. Mục lục Nhanh Toàn Studio',
          bodyEn: 'Jump directly to the dataset provenance, formulas, and caveats for any of the Studio workbenches.',
          bodyVi: 'Di chuyển nhanh tới nguồn dữ liệu, công thức toán học và giới hạn của từng phòng lab trong Studio.',
        },
        {
          selector: '#molecular',
          titleEn: '2. Unified PyTorch, ML & RL Suite',
          titleVi: '2. Bộ Notebook PyTorch, ML & RL',
          bodyEn: 'Access the heavyweight Colab suite covering KinResNet, GolubAttentionNet, PredictedLDDTHead, Double DQN, and PPO.',
          bodyVi: 'Truy cập notebook Colab hợp nhất gồm KinResNet, GolubAttentionNet, PredictedLDDTHead, Double DQN và PPO.',
        },
        {
          selector: '#audit',
          titleEn: '3. Upstream Numerical Specifications',
          titleVi: '3. Đặc tả Thuật toán Gốc Tham chiếu',
          bodyEn: 'Review pinned Cellpose, AlphaFold, MACE, BioEmu, TomoPy, and AnDi equations and offline verification scripts.',
          bodyVi: 'Xem các phương trình chuẩn từ Cellpose, AlphaFold, MACE, BioEmu, TomoPy, AnDi cùng bộ kiểm thử ngoại tuyến.',
        },
      ],
    },
    'llps-grammar.html': {
      h1Vi: 'Ngữ pháp Trình tự Amino Acid, Tách pha LLPS & Phân tầng Lõi–Vỏ',
      leadVi: 'Mô phỏng tách pha từ trình tự amino acid theo cơ chế stickers–spacers (cation–π Arg–Tyr, π–π, mạng H-bond Q/N/S), tham số κ/SCD/Ω_arom, entropy thủy hóa, đồng ngưng tụ RNA tái nhập và giải cứu sợi cross-β bởi Hsp70/Hsp104 trên 150 cấu trúc.',
      colab: false,
      audienceNotes: {
        explorer: {
          en: 'See how swapping just a few amino acids turns a soluble protein into a liquid droplet, a layered core–shell organelle, or an irreversible fibril.',
          vi: 'Khám phá cách thay đổi vài amino acid biến protein tan thành giọt lỏng, bào quan lõi–vỏ phân tầng hoặc sợi kết tụ.',
        },
        student: {
          en: 'Mutate stickers (Y→S, R→K) or scramble charge blocks (κ) to watch c_sat, Das–Pappu R1–R5 phase state, and RNA reentrant condensation respond live.',
          vi: 'Thử đột biến điểm dính (Y→S, R→K) hoặc xáo trộn khối điện tích (κ) để quan sát c_sat, vùng R1–R5 và hiện tượng tái hòa tan theo RNA.',
        },
        biologist: {
          en: 'Inspect LARKS/steric-zipper motifs, hydration ΔH vs −TΔS_H2O, two-component core–shell spreading S_B, and Hsp70+Hsp110/Hsp104 rescue kinetics across 150 constructs.',
          vi: 'Phân tích motif LARKS/zipper, entropy thủy hóa ΔH và −TΔS_H2O, hệ số lan truyền lõi–vỏ S_B và động học giải cứu Hsp70+Hsp110/Hsp104.',
        },
        researcher: {
          en: 'Audit exact Das–Pappu κ, Sawle–Ghosh SCD, Martin Ω_arom, Wang c_sat scaling, Feric γ_AB wetting, and 18-paper / 16-figure corpus provenance with optional live RCSB/UniProt/ChEMBL checks.',
          vi: 'Kiểm định chuẩn κ (Das–Pappu), SCD, Ω_arom, hàm mũ c_sat, sức căng bề mặt γ_AB và nguồn trích dẫn từ 18 tài liệu / 16 hình chuẩn.',
        },
      },
      tour: [
        {
          selector: '.lg-lab-grid',
          titleEn: '1. 150-Construct Library & Mutation Lab',
          titleVi: '1. Thư viện 150 Trình tự & Công cụ Đột biến',
          bodyEn: 'Select any curated sequence from the 18-paper corpus or edit the amino-acid sequence and trigger Y→S, R→K, or κ-scramble mutations.',
          bodyVi: 'Chọn trình tự từ kho 18 bài báo hoặc sửa trực tiếp chuỗi amino acid và kích hoạt đột biến Y→S, R→K hay đảo κ.',
        },
        {
          selector: '.tw-dual-grid',
          titleEn: '2. Sequence Grammar, Core–Shell Layering & Disaggregase ODE',
          titleVi: '2. Ngữ pháp Chuỗi, Phân tầng Lõi–Vỏ & Giải cứu Chaperone',
          bodyEn: 'Compare Das–Pappu R1–R5, interaction force decomposition, RNA reentrant curves, Feric core–shell wetting, and 48 h cross-β aging rescue.',
          bodyVi: 'Đối chiếu biểu đồ R1–R5, phân rã lực tương tác, đường cong RNA, phân tầng lõi–vỏ Feric và quỹ đạo giải cứu sợi cross-β 48 giờ.',
        },
      ],
    },
    'condensates.html': {
      h1Vi: 'Xưởng Ngưng tụ LLPS, Hình ảnh & DFT PySCF',
      leadVi: 'Kiểm chứng cách điểm ảnh hiển vi, đường cong FRAP, trường pha Cahn–Hilliard, sinh tạo hạch nhân 3 lớp, mật độ cryo-EM 8AWT và mật độ electron PySCF ánh xạ thành đại lượng vật lý.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Compare reversible liquid droplets with aged solid fibrils across 155 published papers and inspect real water electron clouds.',
          vi: 'Đối chiếu giọt lỏng thuận nghịch với sợi protein hóa già qua 155 bài báo và quan sát đám mây electron thật của nước.',
        },
        student: {
          en: 'Follow three questions per measurement: what is directly observed, the simplest model explaining it, and which raw file verifies it.',
          vi: 'Trả lời 3 câu hỏi chuẩn cho mỗi phép đo: quan sát gốc là gì, mô hình đơn giản nhất và tệp kiểm chứng độc lập.',
        },
        biologist: {
          en: 'Inspect Kanaan (2020) tau FRAP & droplet calibration, Xue et al. (2025) 7-figure evidence map, and 3-layer nucleolus biogenesis.',
          vi: 'Tra cứu dữ liệu gốc Kanaan (2020), bản đồ chứng cứ 7 hình Xue (2025) và động lực tạo hạch nhân 3 lớp FC/DFC/GC.',
        },
        researcher: {
          en: 'Audit AICc across 5 FRAP models, 4096-walker Brownian 4*SE vs Fokker–Planck, 8AWT cryo-EM zipper geometry, and CPU PySCF BSSE.',
          vi: 'Kiểm định AICc 5 mô hình FRAP, Brownian 4096 ±4 SE vs Fokker–Planck, hình học cryo-EM 8AWT và PySCF PBE/def2-SVP BSSE.',
        },
      },
      tour: [
        {
          selector: '#con-kpi-strip',
          titleEn: '1. Quantitative Condensate Telemetry',
          titleVi: '1. Chỉ số Vật lý & Bằng chứng Chính xác',
          bodyEn: 'Review verified readouts from Kanaan 2020 Source Data, Brownian/PDE solvers, PDB 8AWT, and CPU PySCF DFT.',
          bodyVi: 'Theo dõi các chỉ số đối chiếu trực tiếp với tệp Excel Kanaan 2020, mô phỏng PDE, PDB 8AWT và PySCF DFT.',
        },
        {
          selector: '.con-mode-bar',
          titleEn: '2. Six Multiscale Scientific Views',
          titleVi: '2. Sáu Góc nhìn Đa tỷ lệ (Macro → Quantum)',
          bodyEn: 'Switch between Kanaan FRAP, Brownian 4096/Fokker–Planck, Cahn–Hilliard FFT, Nucleolus FC/DFC/GC, 8AWT/Phasor/Maxwell, and PySCF DFT.',
          bodyVi: 'Chuyển đổi giữa FRAP, Brownian 4096, Cahn–Hilliard 2D/3D, Hạch nhân 3 lớp, 8AWT/Phasor/Maxwell và PySCF DFT.',
        },
        {
          selector: '#con-ledger-body',
          titleEn: '3. Full 155 + 28 Primary Evidence Inventory',
          titleVi: '3. Danh mục 155 + 28 Tài liệu Kiểm kê',
          bodyEn: 'Search and filter every reference from Xue et al. (2025) by PMC availability, reproducibility status, and primary source file.',
          bodyVi: 'Tìm kiếm toàn bộ 155 tài liệu bài tổng quan Xue (2025) cùng 28 nghiên cứu mở rộng kèm tình trạng tái lập.',
        },
      ],
    },
    'atomistic.html': {
      h1Vi: 'Học máy Nguyên tử & Bộ 182 Mô hình Eipgen',
      leadVi: 'Tổ chức lại toàn bộ kho Eipgen MIT (182 mô hình) với tìm kiếm lân cận cKDTree O(N log N), trường lực bảo toàn E(3), SQM Δ-learning, CGnet và nhúng QM/MM EMLE.',
      colab: true,
      audienceNotes: {
        explorer: {
          en: 'Browse all 6 pillars of Atomistic Machine Learning and benchmark how fast neighbor trees beat brute-force O(N²) loops.',
          vi: 'Khám phá 6 trụ cột của Học máy Nguyên tử và đo tốc độ tăng vọt khi dùng cây không gian cKDTree so với vòng lặp O(N²).',
        },
        student: {
          en: 'Compare SchNet, DimeNet, PaiNN, and MACE ν=3 analytical conservative forces against numerical finite-difference checks.',
          vi: 'So sánh lực bảo toàn giải tích của SchNet, DimeNet, PaiNN và MACE ν=3 trước phép thử sai phân hữu hạn.',
        },
        biologist: {
          en: 'Connect coarse-grained CGnet/AICG sticker polymers and VES enhanced sampling to protein condensate nucleation barriers.',
          vi: 'Liên hệ mô hình hạt thô CGnet/AICG và lấy mẫu tăng cường VES với hàng rào tạo nhân giọt ngưng tụ protein.',
        },
        researcher: {
          en: 'Audit 182 curated literature/code links, SO(3) Wigner bispectrum / SOAP GAP kernels, Extended Hückel Δ-ML, and Thole-damped EMLE.',
          vi: 'Kiểm định 182 công trình Eipgen, hạt nhân SOAP GAP, Extended Hückel Δ-ML và trường nhúng phân cực EMLE.',
        },
      },
      tour: [
        {
          selector: '#atom-kpi-strip',
          titleEn: '1. cKDTree Speedup & Force Parity',
          titleVi: '1. Tăng tốc cKDTree & Sai số Lực Bảo toàn',
          bodyEn: 'Check measured 183.7× neighbor-search speedup at N=1,024 atoms and analytical vs finite-difference force agreement (<2e-7 Ha/Å).',
          bodyVi: 'Xem tốc độ tăng 183.7× ở N=1,024 nguyên tử và sai số lực giải tích <2e-7 Ha/Å.',
        },
        {
          selector: '#atom-pillar-sel',
          titleEn: '2. Six Eipgen Pillars & O(N log N) Benchmark',
          titleVi: '2. Sáu Trụ cột Eipgen & Đồ thị Tăng tốc',
          bodyEn: 'Filter across Representations, Equivariant GNNs, SQM/DFT-ML, Coarse-Graining, Enhanced Sampling, and QM/MM.',
          bodyVi: 'Lọc theo 6 trụ cột kiến trúc và đối chiếu đường cong O(N²) so với O(N log N).',
        },
        {
          selector: '#atom-table-body',
          titleEn: '3. Complete Zero-Omission 182-Entry Index',
          titleVi: '3. Toàn bộ Danh mục 182 Mô hình Không Cắt Giảm',
          bodyEn: 'Every paper, codebase link, and mapped Python module from Eipgen MIT is indexed and searchable locally.',
          bodyVi: 'Mọi bài báo, kho mã nguồn và module Python tương ứng đều được lập chỉ mục đầy đủ.',
        },
      ],
    },
  };

  let activePage = '';
  let syncingLocalAudience = false;

  function syncLocalAudienceButtons() {
    if (typeof document === 'undefined') return;
    const btns = [...document.querySelectorAll('main [data-audience]')];
    if (!btns.length) return;
    for (const btn of btns) {
      if (!btn.dataset.spAudBound) {
        btn.dataset.spAudBound = '1';
        btn.addEventListener('click', () => {
          if (syncingLocalAudience) return;
          const next = btn.dataset.audience;
          if (next && next !== current.audience) save({ audience: next });
        });
      }
    }
    const match = btns.find(b => b.dataset.audience === current.audience);
    if (!match) return;
    if (match.getAttribute('aria-pressed') !== 'true') {
      syncingLocalAudience = true;
      try {
        btns.forEach(b => b.setAttribute('aria-pressed', String(b === match)));
        match.click();
      } catch {} finally {
        syncingLocalAudience = false;
      }
    }
  }

  function syncPageBar(pageName) {
    const key = String(pageName || '').toLowerCase();
    const meta = PAGE_META[key];
    if (!meta || typeof document === 'undefined') return;
    activePage = key;

    const isVi = current.lang === 'vi';
    const tr = t();
    const main = document.querySelector('main');
    const h1 = main ? main.querySelector('h1') : document.querySelector('h1');
    const lead = (h1 && h1.nextElementSibling && h1.nextElementSibling.tagName === 'P')
      ? h1.nextElementSibling
      : (main ? (main.querySelector('p.intro, p.kw-subtitle, p.tw-subtitle, p.tp-subtitle, p.au-subtitle') || main.querySelector('p')) : null);

    if (h1) {
      if (h1.dataset.spEn === undefined) h1.dataset.spEn = h1.textContent;
      h1.textContent = isVi ? meta.h1Vi : h1.dataset.spEn;
    }
    if (lead) {
      if (lead.dataset.spEn === undefined) lead.dataset.spEn = lead.textContent;
      else if (isVi && lead.textContent !== meta.leadVi) lead.dataset.spEn = lead.textContent;
      lead.textContent = isVi ? meta.leadVi : lead.dataset.spEn;
    }

    let bar = document.getElementById('sp-page-bar');
    if (!bar) {
      bar = document.createElement('aside');
      bar.id = 'sp-page-bar';
      bar.className = 'sp-page-bar';
      bar.innerHTML = `
        <div class="sp-page-bar-info">
          <span class="sp-aud-badge" id="sp-page-aud"></span>
          <p class="sp-page-note" id="sp-page-note"></p>
        </div>
        <div class="sp-page-bar-actions">
          <button type="button" class="sp-page-btn" id="sp-page-tour"></button>
          ${meta.colab ? `<a class="sp-page-btn primary" id="sp-page-colab" href="${COLAB_URL}" target="_blank" rel="noopener noreferrer"></a>` : ''}
        </div>
      `;
      if (main) {
        main.prepend(bar);
      } else {
        const header = document.querySelector('header.studio-header');
        if (header) header.insertAdjacentElement('afterend', bar);
        else if (document.body) document.body.prepend(bar);
      }
    }

    bar.setAttribute('aria-label', tr.pageBarLabel);
    const audBadge = bar.querySelector('#sp-page-aud');
    const noteEl = bar.querySelector('#sp-page-note');
    const tourBtn = bar.querySelector('#sp-page-tour');
    const colabLink = bar.querySelector('#sp-page-colab');

    const aud = ['explorer', 'student', 'biologist', 'researcher'].includes(current.audience)
      ? current.audience
      : 'student';
    const personaLabel = (tr.personas[aud] && tr.personas[aud][0]) || aud;
    const noteObj = meta.audienceNotes[aud] || meta.audienceNotes.student;
    if (audBadge) audBadge.textContent = personaLabel;
    if (noteEl) noteEl.textContent = isVi ? noteObj.vi : noteObj.en;
    if (tourBtn) {
      tourBtn.textContent = tr.tourBtn;
      tourBtn.onclick = () => {
        const vi = current.lang === 'vi';
        startTour(meta.tour.map(step => ({
          selector: step.selector,
          title: vi ? step.titleVi : step.titleEn,
          body: vi ? step.bodyVi : step.bodyEn,
        })));
      };
    }
    if (colabLink) {
      colabLink.textContent = tr.colabBtn;
      colabLink.hidden = !meta.colab;
    }

    syncLocalAudienceButtons();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => applyDom(current));
    } else {
      applyDom(current);
    }
    document.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      const inInput = ['input', 'textarea', 'select'].includes(tag);
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        openQuickJump();
        return;
      }
      if (!inInput && e.key === '/') {
        e.preventDefault();
        openQuickJump();
        return;
      }
      if (e.key === '?' && !inInput) {
        e.preventDefault();
        openGlossaryModal('');
      }
    });
  }

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('studio-prefs-change', () => {
      if (activePage) syncPageBar(activePage);
    });
  }

  return {
    get: () => ({ ...current }),
    save,
    t,
    pick: (enText, viText) => (current.lang === 'vi' ? viText : enText),
    applyDom,
    mountHeaderTools,
    syncPageBar,
    openPrefsModal,
    openGlossaryModal,
    openQuickJump,
    startTour,
    endTour,
    copyPermalink,
    showToast,
    GLOSSARY,
    PAGE_META,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StudioPrefs;
}
