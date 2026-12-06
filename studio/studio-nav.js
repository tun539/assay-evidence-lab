'use strict';

(() => {
  const STORAGE_KEY = 'assay-evidence-records-v1';
  const REPO_URL = 'https://github.com/tun539/assay-evidence-lab';

  function getSavedCount() {
    try {
      if (typeof evidenceRecords !== 'undefined' && typeof evidenceRecords.count === 'function') {
        return evidenceRecords.count();
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }

  function currentPageName() {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return file || 'index.html';
  }

  function createLink(href, text, options = {}) {
    const a = document.createElement('a');
    a.href = href;
    if (options.className) a.className = options.className;
    if (options.current) a.setAttribute('aria-current', 'page');
    if (options.external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.append(text);
    return a;
  }

  function assetQuerySuffix() {
    if (typeof document === 'undefined') return '';
    const navTag = document.querySelector('script[src*="studio-nav.js"]');
    const src = navTag ? (navTag.getAttribute('src') || '') : '';
    const q = src.indexOf('?');
    return q >= 0 ? src.slice(q) : '';
  }

  function ensureStudioPrefs(onReady) {
    if (typeof document === 'undefined') return;
    const qs = assetQuerySuffix();
    if (!document.querySelector('link[href*="studio-prefs.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'studio-prefs.css' + qs;
      document.head.append(link);
    }
    if (typeof StudioPrefs !== 'undefined') {
      onReady();
      return;
    }
    const existing = document.querySelector('script[src*="studio-prefs.js"]');
    if (existing) {
      existing.addEventListener('load', onReady, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'studio-prefs.js' + qs;
    script.onload = onReady;
    document.head.append(script);
  }

  function getHeaderTranslations() {
    return typeof StudioPrefs !== 'undefined' ? StudioPrefs.t() : {
      atlas: '3D atlas',
      labs: 'Labs',
      workspace: 'Evidence workspace',
      resources: 'Resources',
    };
  }

  function localizeHeader(header) {
    if (!header) return;
    const rightBox = header.querySelector('.studio-header-right');
    if (!rightBox) {
      buildHeader(header);
      return;
    }
    const tr = getHeaderTranslations();
    const atlasEl = header.querySelector('[data-sp-nav="atlas"]');
    const labsEl = header.querySelector('[data-sp-nav="labs"]');
    const wsEl = header.querySelector('[data-sp-nav="workspace"]');
    const resEl = header.querySelector('[data-sp-nav="resources"]');
    if (atlasEl) atlasEl.textContent = tr.atlas;
    if (labsEl) labsEl.textContent = tr.labs;
    if (wsEl) wsEl.textContent = tr.workspace;
    if (resEl) resEl.textContent = tr.resources;
    if (typeof StudioPrefs !== 'undefined') {
      StudioPrefs.mountHeaderTools(rightBox);
    }
  }

  function buildHeader(header) {
    const page = (header.dataset.page || currentPageName()).toLowerCase();
    const labsHref = page === 'index.html' ? '#labs-title' : 'index.html#labs-title';
    const tr = getHeaderTranslations();

    header.replaceChildren();

    const brand = document.createElement('a');
    brand.className = 'studio-brand';
    brand.href = 'index.html';
    if (page === 'index.html') brand.setAttribute('aria-current', 'page');
    const mark = document.createElement('span');
    mark.className = 'studio-brand-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '∿';
    const name = document.createElement('span');
    name.textContent = 'Assay Evidence Studio';
    brand.append(mark, name);

    const nav = document.createElement('nav');
    nav.className = 'site-nav';
    nav.setAttribute('aria-label', 'Main navigation');
    const atlasLink = createLink('atlas.html', tr.atlas, { current: page === 'atlas.html' });
    atlasLink.dataset.spNav = 'atlas';
    const labsLink = createLink(labsHref, tr.labs);
    labsLink.dataset.spNav = 'labs';
    nav.append(atlasLink, labsLink);

    const workspaceLink = createLink('workspace.html', '', {
      className: 'workspace-link',
      current: page === 'workspace.html',
    });
    const wsLabel = document.createElement('span');
    wsLabel.dataset.spNav = 'workspace';
    wsLabel.textContent = tr.workspace;
    const badge = document.createElement('span');
    badge.className = 'workspace-badge';
    badge.dataset.evidenceCount = '';
    badge.hidden = true;
    badge.setAttribute('aria-label', 'saved evidence records');
    workspaceLink.append(wsLabel, badge);
    nav.append(workspaceLink);

    const menu = document.createElement('details');
    menu.className = 'studio-menu';
    const summary = document.createElement('summary');
    summary.dataset.spNav = 'resources';
    summary.textContent = tr.resources;
    const panel = document.createElement('nav');
    panel.className = 'studio-menu-panel';
    panel.setAttribute('aria-label', 'Resources');

    const resources = [
      ['structure.html', '3D molecular studio (18 models)'],
      ['dna.html', '3D gene & DNA lab (10 genes)'],
      ['training.html', 'BioAI Training & RL Foundry (24 trains)'],
      ['condensates.html', 'Condensates, FRAP & PySCF DFT lab'],
      ['atomistic.html', 'Atomistic ML & Eipgen 182-model lab'],
      ['molecular.html', 'Molecular learning lab (molML)'],
      ['kinetics.html', 'Kinetics & OOD workbench (6 models)'],
      ['practical.html', 'Enzyme kinetics practical (CSV)'],
      ['simulation.html', 'Simulation & ML force-field lab'],
      ['tomography.html', 'Inside the specimen · Cryo-ET (6 solvers)'],
      ['llps.html', 'Inside the condensate · LLPS & FRAP'],
      ['llps-grammar.html', 'Sequence LLPS grammar & phase layering'],
      ['transport.html', '3D molecular transport & SPT lab'],
      ['audit.html', 'Cellpose & AlphaFold audit lab'],
      ['expression.html', 'Gene expression atlas (7,129 probes)'],
      ['cellgemma.html', 'CellGemma E4B Perturbation Studio'],
      ['research.html', 'Calibration & utility benchmark'],
      ['language.html', 'Language & physics lab (EN/ES)'],
      ['linked.html', 'Linked protein explorer'],
      ['customize.html', 'Customize & deploy', true],
      ['methods.html', 'Methods and sources'],
      [REPO_URL, 'GitHub repository', false, true],
    ];
    for (const [href, label, divider, external] of resources) {
      panel.append(createLink(href, label, {
        className: divider ? 'menu-divider' : '',
        current: !external && page === href,
        external,
      }));
    }
    menu.append(summary, panel);

    const rightBox = document.createElement('div');
    rightBox.className = 'studio-header-right';
    rightBox.append(nav, menu);

    header.append(brand, rightBox);

    ensureStudioPrefs(() => {
      if (typeof StudioPrefs !== 'undefined') {
        StudioPrefs.applyDom();
        localizeHeader(header);
        if (typeof StudioPrefs.syncPageBar === 'function') {
          StudioPrefs.syncPageBar(page);
        }
      }
    });

    document.addEventListener('click', event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        summary.focus();
      }
    });

    const contextLinks = [];
    if (header.dataset.mission) {
      contextLinks.push(['atlas.html#' + header.dataset.mission, '← Research mission']);
    }
    if (header.dataset.methods) {
      contextLinks.push(['methods.html#' + header.dataset.methods, 'Methods & sources']);
    }
    if (header.dataset.relatedHref && header.dataset.relatedLabel) {
      contextLinks.push([header.dataset.relatedHref, header.dataset.relatedLabel]);
    }
    if (contextLinks.length && !document.querySelector('.studio-context-bar')) {
      const bar = document.createElement('nav');
      bar.className = 'studio-context-bar';
      bar.setAttribute('aria-label', 'Lab context');
      contextLinks.forEach(([href, label]) => {
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        bar.append(createLink(href, label, { external: isExternal }));
      });
      header.insertAdjacentElement('afterend', bar);
    }
  }

  function syncBadges() {
    const count = getSavedCount();
    document.querySelectorAll('[data-evidence-count]').forEach(badge => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
      badge.title = count + (count === 1 ? ' saved evidence record' : ' saved evidence records');
    });
  }

  function init() {
    const header = document.querySelector('header.studio-header');
    if (header) buildHeader(header);
    syncBadges();
  }

  window.addEventListener('assay-evidence-change', syncBadges);
  window.addEventListener('studio-prefs-change', () => {
    const header = document.querySelector('header.studio-header');
    if (header) {
      localizeHeader(header);
      syncBadges();
    }
  });
  window.addEventListener('storage', event => {
    if (!event.key || event.key === STORAGE_KEY) syncBadges();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
