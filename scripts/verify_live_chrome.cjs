'use strict';

/**
 * Reusable headless Chrome / Edge visual, pixel, WebGL2 & layout audit across all 18 Studio pages.
 * Serves `studio/` over localhost (or audits a --base-url live site) and verifies:
 *   - 0 console/runtime/WebGL2 errors
 *   - 0 horizontal layout overflows (scrollWidth <= clientWidth)
 *   - 0 unhydrated KPIs or stale placeholder '—' nodes
 *   - 0 blank visible canvases (sampled pixel color entropy >= 3 unique bins)
 *   - 0 empty SVG plots and 0 broken <img> elements
 *
 * Usage:
 *   node scripts/verify_live_chrome.cjs
 *   node scripts/verify_live_chrome.cjs --base-url https://tun539.github.io/assay-evidence-lab/
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.csv': 'text/csv',
};

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

const STUDIO_DIR = path.resolve(parseArg('--studio-dir') || path.join(ROOT, 'studio'));
const SHOTS_DIR = parseArg('--shots-dir') ? path.resolve(parseArg('--shots-dir')) : null;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  const browser = findBrowser();
  if (!browser) {
    console.error('No headless Chrome/Edge binary found. Set CHROME_PATH and retry.');
    process.exit(2);
  }

  let baseUrl = parseArg('--base-url');
  let server = null;
  if (!baseUrl) {
    server = http.createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0].replace(/^\/+/, '') || 'index.html');
      const full = path.resolve(STUDIO_DIR, rel);
      if (!full.startsWith(path.resolve(STUDIO_DIR)) || !fs.existsSync(full)) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/`;
  } else if (!baseUrl.endsWith('/')) {
    baseUrl += '/';
  }

  const cdpPort = await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const p = probe.address().port;
      probe.close(() => resolve(p));
    });
  });
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aes-chrome-qa-'));
  let stderrBuf = '';
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1366,900',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu-sandbox',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  proc.stderr?.on('data', chunk => {
    if (stderrBuf.length < 4000) stderrBuf += String(chunk);
  });

  try {
    let wsUrl = null;
    for (let i = 0; i < 100; i++) {
      if (proc.exitCode !== null) {
        throw new Error(`Chrome exited early (${proc.exitCode}): ${stderrBuf.trim()}`);
      }
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        wsUrl = list.find(t => t.type === 'page')?.webSocketDebuggerUrl;
        if (wsUrl) break;
      } catch {}
      await sleep(250);
    }
    if (!wsUrl) throw new Error(`Chrome DevTools WebSocket failed to connect: ${stderrBuf.trim()}`);

    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let mid = 0;
    const pend = new Map();
    const events = [];
    ws.onmessage = e => {
      const d = JSON.parse(e.data);
      if (d.id && pend.has(d.id)) {
        const p = pend.get(d.id);
        pend.delete(d.id);
        d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result);
      } else if (d.method) {
        events.push(d);
      }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++mid;
      pend.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });

    const htmlPages = fs.readdirSync(STUDIO_DIR).filter(f => f.endsWith('.html')).sort();
    if (SHOTS_DIR) fs.mkdirSync(SHOTS_DIR, { recursive: true });
    let totalIssues = 0;
    for (const p of htmlPages) {
      events.length = 0;
      await send('Page.navigate', { url: `${baseUrl}${p}?qa=${Date.now()}` });
      for (let w = 0; w < 30; w++) {
        await sleep(250);
        const st = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
        if (st.result?.value === 'complete') break;
      }
      await sleep(700);
      if (SHOTS_DIR) {
        const cap = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(SHOTS_DIR, p.replace(/\.html$/, '.png')), Buffer.from(cap.data, 'base64'));
      }

      const res = await send('Runtime.evaluate', {
        expression: `(() => {
          const overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
          const kpis = [...document.querySelectorAll('.sw-kpi,.kw-kpi,.ex-kpi,.ml-kpi,.tw-kpi,.tp-kpi,.au-kpi,.prac-kpi')].map(k => k.innerText.trim());
          const emptyKpi = kpis.filter(t => /^—$|\\n—$/m.test(t) || /METRIC \\d/i.test(t)).length;
          const svgs = [...document.querySelectorAll('svg')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 40 && r.height > 40; });
          const emptySvgs = svgs.filter(s => s.querySelectorAll('path,polyline,circle,rect,line,polygon').length === 0).length;
          const cvs = [...document.querySelectorAll('canvas')].filter(c => { const r = c.getBoundingClientRect(); return r.width > 40 && r.height > 40 && !c.hidden; });
          let blankCvs = 0;
          for (const c of cvs) {
            const ctx = c.getContext('2d');
            if (!ctx || !c.width || !c.height) { blankCvs++; continue; }
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            const uniq = new Set();
            for (let i = 0; i < d.length; i += Math.max(40, Math.floor(d.length / 2000) * 4)) {
              uniq.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
              if (uniq.size >= 4) break;
            }
            if (uniq.size < 3) blankCvs++;
          }
          const brokenImg = [...document.querySelectorAll('img')].filter(im => !im.complete || im.naturalWidth === 0).length;
          const dashNodes = [...document.querySelectorAll('[id]')].filter(el => !el.hidden && el.id !== 'build-date' && !el.id.includes('status') && (el.textContent.trim() === '—' || /^Initializing/i.test(el.textContent.trim()))).map(el => el.id);
          return { overflowX, emptyKpi, emptySvgs, cvs: cvs.length, blankCvs, brokenImg, dashNodes };
        })()`,
        returnByValue: true,
      });
      await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await sleep(80);
      const mobRes = await send('Runtime.evaluate', {
        expression: 'document.documentElement.scrollWidth > document.documentElement.clientWidth + 2',
        returnByValue: true,
      });
      const mobOverflowX = Boolean(mobRes.result?.value);
      await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
      const r = res.result?.value || {};
      const errs = events.filter(e =>
        e.method === 'Runtime.exceptionThrown' ||
        (e.method === 'Log.entryAdded' && e.params?.entry?.level === 'error' && !/favicon|build-info|404/.test(e.params?.entry?.text || ''))
      );
      const count = errs.length + (r.overflowX ? 1 : 0) + (mobOverflowX ? 1 : 0) + r.emptyKpi + r.emptySvgs + r.blankCvs + r.brokenImg + (r.dashNodes?.length || 0);
      totalIssues += count;
      console.log(`${p.padEnd(18)} | overflowX=${r.overflowX} | mobOver=${mobOverflowX} | blankCvs=${r.blankCvs}/${r.cvs} | emptySvg=${r.emptySvgs} | imgErr=${r.brokenImg} | dash=${r.dashNodes?.length || 0} | errs=${errs.length}`);
    }
    ws.close();
    if (totalIssues > 0) process.exitCode = 1;
    else console.log(`Verified ${htmlPages.length} Studio pages cleanly in headless browser.`);
  } finally {
    try { proc.kill(); } catch {}
    if (server) server.close();
    try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
}

run();
