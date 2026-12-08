'use strict';

/**
 * End-to-end Chrome CDP capture for Studio 1UBQ structure measurements,
 * Measurement CSV / Contacts CSV Blobs, and missing-CA negative test via #load-pdb.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const STUDIO_DIR = path.join(ROOT, 'studio');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.csv': 'text/csv' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function findBrowser() {
  const cands = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of cands) if (fs.existsSync(p)) return p;
  throw new Error('No headless Chrome/Edge binary found; set CHROME_PATH.');
}

async function startStaticServer() {
  const server = http.createServer((req, res) => {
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
  return server;
}

async function openCdpSession(browser) {
  const cdpPort = await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => { const p = probe.address().port; probe.close(() => resolve(p)); });
  });
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aes-1ubq-cdp-'));
  const proc = spawn(browser, [
    '--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`,
    '--window-size=1366,900', '--no-first-run', '--no-default-browser-check',
    '--disable-gpu-sandbox', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader',
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
    'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
      wsUrl = list.find(t => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) { proc.kill(); throw new Error('Chrome CDP connect failed.'); }
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let mid = 0;
  const pend = new Map();
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.id && pend.has(d.id)) {
      const p = pend.get(d.id);
      pend.delete(d.id);
      d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++mid; pend.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  return { proc, profileDir, ws, send };
}

function makeMissingGlu16Pdb(srcPath) {
  const raw = fs.readFileSync(srcPath, 'utf8');
  const filtered = raw.split(/\r?\n/).filter(ln => !(
    ln.startsWith('ATOM  ') && ln.slice(12, 16).trim() === 'CA' &&
    ln.slice(17, 20).trim() === 'GLU' && ln[21] === 'A' &&
    parseInt(ln.slice(22, 26), 10) === 16
  ));
  const tmpFile = path.join(os.tmpdir(), `1UBQ_no_GLU16_CA_${process.pid}.pdb`);
  fs.writeFileSync(tmpFile, filtered.join('\n'), 'utf8');
  return tmpFile;
}

async function run() {
  const fixturePdb = path.join(ROOT, 'evidence', 'fixtures', '1UBQ.pdb');
  if (!fs.existsSync(fixturePdb)) throw new Error(`Missing fixture ${fixturePdb}`);
  const browser = findBrowser();
  const server = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const cdp = await openCdpSession(browser);
  const tmpMissingPdb = makeMissingGlu16Pdb(fixturePdb);

  try {
    const { send } = cdp;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('DOM.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        window.__capturedBlobs = [];
        const origCreate = URL.createObjectURL.bind(URL);
        URL.createObjectURL = function(blob) {
          const url = origCreate(blob);
          const idx = window.__capturedBlobs.length;
          window.__capturedBlobs.push({ url, text: null });
          if (blob && typeof blob.text === 'function') blob.text().then(t => { window.__capturedBlobs[idx].text = t; });
          return url;
        };
      })();`,
    });

    await send('Page.navigate', { url: `${baseUrl}structure.html?qa=${Date.now()}` });
    for (let i = 0; i < 40; i++) {
      const r = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && document.getElementById("protein")?.options.length > 5', returnByValue: true });
      if (r.result?.value) break;
      await sleep(150);
    }

    const evalVal = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
    const waitEval = async (predicateExpr, timeoutMs = 6000, stepMs = 50) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const val = await evalVal(predicateExpr);
        if (val) return val;
        await sleep(stepMs);
      }
      throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${predicateExpr}`);
    };

    await evalVal(`(() => {
      const p = document.getElementById('protein');
      p.value = '1UBQ';
      p.dispatchEvent(new Event('change'));
    })()`);
    await waitEval(`(() => {
      const h = document.getElementById('heading')?.textContent || '';
      const a = document.getElementById('a')?.options.length || 0;
      const b = document.getElementById('b')?.options.length || 0;
      return h.includes('1UBQ') && a >= 76 && b >= 76;
    })()`, 8000);
    const setupOk = await evalVal(`(() => {
      document.getElementById('cut').value = '8';
      document.getElementById('sep').value = '0';
      document.getElementById('sep').dispatchEvent(new Event('change'));
      return { heading: document.getElementById('heading').textContent, aLen: document.getElementById('a').options.length };
    })()`);

    // Capture full Contacts CSV at cutoff 8, min_sep 0
    await evalVal(`(() => { window.__capturedBlobs.length = 0; document.getElementById('edges').click(); })()`);
    const contactsCsv = await waitEval(`(() => {
      const last = window.__capturedBlobs[window.__capturedBlobs.length - 1];
      return (last && typeof last.text === 'string' && last.text.length > 0) ? last.text : null;
    })()`, 5000);

    const pairs = [['MET 1', 'GLN 2'], ['MET 1', 'GLU 16'], ['MET 1', 'ILE 44']];
    const positiveResults = [];
    for (const [labelA, labelB] of pairs) {
      await evalVal(`(() => {
        const findVal = (sel, lbl) => [...sel.options].find(o => o.text.trim() === lbl)?.value;
        const sa = document.getElementById('a'), sb = document.getElementById('b');
        sa.value = findVal(sa, ${JSON.stringify(labelA)});
        sb.value = findVal(sb, ${JSON.stringify(labelB)});
        sa.dispatchEvent(new Event('change'));
        window.__capturedBlobs.length = 0;
        document.getElementById('save').click();
      })()`);
      await waitEval(`(() => {
        const last = window.__capturedBlobs[window.__capturedBlobs.length - 1];
        return Boolean(last && typeof last.text === 'string' && last.text.length > 0);
      })()`, 5000);
      const snap = await evalVal(`({
        heading: document.getElementById('heading').textContent,
        labelA: document.getElementById('a').selectedOptions[0]?.text,
        labelB: document.getElementById('b').selectedOptions[0]?.text,
        reading: document.getElementById('reading').textContent,
        gap: document.getElementById('gap').textContent,
        csvText: window.__capturedBlobs[window.__capturedBlobs.length - 1]?.text || '',
      })`);
      positiveResults.push(snap);
    }

    // Phase A Negative Test: load 1UBQ without Chain A GLU 16 CA via real #load-pdb file input
    const docRoot = await send('DOM.getDocument', { depth: 1 });
    const fileInput = await send('DOM.querySelector', { nodeId: docRoot.root.nodeId, selector: '#load-pdb' });
    await send('DOM.setFileInputFiles', { nodeId: fileInput.nodeId, files: [tmpMissingPdb] });
    await waitEval(`(() => {
      const sb = document.getElementById('b');
      const st = document.getElementById('load-status')?.textContent || '';
      const hasMissing16 = sb && [...sb.options].some(o => o.value === 'missing:A:16');
      return hasMissing16 && st.trim().length > 0;
    })()`, 8000);

    const negativeResults = await evalVal(`(async () => {
      const loadStatus = document.getElementById('load-status').textContent;
      const sa = document.getElementById('a'), sb = document.getElementById('b');
      const opts = [...sb.options].map(o => ({ text: o.text, value: o.value }));
      const opt15 = opts.find(o => o.text.includes('LEU 15'));
      const opt16 = opts.find(o => o.value === 'missing:A:16');
      const opt17 = opts.find(o => o.text.includes('VAL 17'));
      const opt1 = [...sa.options].find(o => o.text.includes('MET 1'));
      const opt44 = opts.find(o => o.text.includes('ILE 44'));

      // 1) Try selecting missing GLU 16 pair
      sa.value = opt1.value;
      sb.value = opt16 ? opt16.value : '';
      sb.dispatchEvent(new Event('change'));
      window.__capturedBlobs.length = 0;
      const beforeSaveLen = window.__capturedBlobs.length;
      document.getElementById('save').click();
      const missingSnap = {
        reading: document.getElementById('reading').textContent,
        gap: document.getElementById('gap').textContent,
        saveDisabled: document.getElementById('save').disabled,
        saveEvidenceDisabled: document.getElementById('save-evidence').disabled,
        blobEmitted: window.__capturedBlobs.length > beforeSaveLen,
      };

      // 2) Confirm valid neighboring/other pair (MET 1 - ILE 44) still measures accurately
      sb.value = opt44.value;
      sb.dispatchEvent(new Event('change'));
      window.__capturedBlobs.length = 0;
      document.getElementById('save').click();
      for (let k = 0; k < 60; k++) {
        const last = window.__capturedBlobs[window.__capturedBlobs.length - 1];
        if (last && typeof last.text === 'string' && last.text.length > 0) break;
        await new Promise(r => setTimeout(r, 50));
      }
      const validSnap = {
        reading: document.getElementById('reading').textContent,
        saveDisabled: document.getElementById('save').disabled,
        csvText: window.__capturedBlobs[window.__capturedBlobs.length - 1]?.text || '',
      };

      return { loadStatus, opt15, opt16, opt17, missingSnap, validSnap };
    })()`);

    console.log(JSON.stringify({ setupOk, positiveResults, contactsCsv, negativeResults }, null, 2));
  } finally {
    try { cdp.ws.close(); } catch {}
    try { cdp.proc.kill(); } catch {}
    try { fs.rmSync(cdp.profileDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpMissingPdb, { force: true }); } catch {}
    server.close();
  }
}

run().catch(err => { console.error(err); process.exit(1); });
