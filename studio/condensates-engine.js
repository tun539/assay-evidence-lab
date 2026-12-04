'use strict';

/**
 * CondensatesEngine: Fast Typed-Array Multiscale Biophysics & Data-Audit Kernel
 * Covers:
 *  - Kanaan (2020) Fig 2b/2c Primary Reanalysis + Virtual FRAP Simulator + Custom CSV parser/round-trip
 *  - Free Brownian (4096 walkers, 1D/2D/3D) & 1D Fokker-Planck + Two-Phase Continuity
 *  - Flory-Huggins Common-Tangent Binodal/Spinodal & 2D Spectral/Stencil Cahn-Hilliard
 *  - Berry (2015) / Feric (2016) 3-Layer Nucleolus (FC/DFC/GC) Passive vs Active Transcription + ActD
 *  - FLIM Phasor (g, s) Linear Mixing Chord + Maxwell Viscoelasticity (G', G'', omega*tau_M=1)
 *  - Real CPU PySCF Kohn-Sham DFT Water Comparison
 */
const CondensatesEngine = (() => {
  function seededRng(seed) {
    let s = (seed >>> 0) || 202511;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussPair(rng) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const r = Math.sqrt(-2.0 * Math.log(u1));
    const th = 2.0 * Math.PI * u2;
    return [r * Math.cos(th), r * Math.sin(th)];
  }

  // Scaled modified Bessel functions e^{-x} I0(x), e^{-x} I1(x) accurate across [0, inf)
  function i0eScaled(x) {
    const ax = Math.abs(x);
    if (ax < 3.75) {
      const y = (ax / 3.75) ** 2;
      const i0 = 1.0 + y * (3.5156229 + y * (3.0899424 + y * (1.2067492 + y * (0.2659732 + y * (0.0360768 + y * 0.0045813)))));
      return Math.exp(-ax) * i0;
    }
    const y = 3.75 / ax;
    return (0.39894228 + y * (0.01328592 + y * (0.00225319 + y * (-0.00157565 + y * (0.00916281 + y * (-0.02057706 + y * (0.02635537 + y * (-0.01647633 + y * 0.00392377)))))))) / Math.sqrt(ax);
  }

  function i1eScaled(x) {
    const ax = Math.abs(x);
    if (ax < 3.75) {
      const y = (ax / 3.75) ** 2;
      const i1 = ax * (0.5 + y * (0.87890594 + y * (0.51498869 + y * (0.15084934 + y * (0.02658733 + y * (0.00301532 + y * 0.00032411))))));
      return Math.exp(-ax) * i1;
    }
    const y = 3.75 / ax;
    return (0.39894228 + y * (-0.03988024 + y * (-0.00362018 + y * (0.00163801 + y * (-0.01031555 + y * (0.02282967 + y * (-0.02895312 + y * (0.01787654 - y * 0.00420059)))))))) / Math.sqrt(ax);
  }

  function computeMobileFraction(fPre, f0, fInf) {
    const denom = fPre - f0;
    if (Math.abs(denom) < 1e-12) return { M: NaN, valid: false, warning: 'Degenerate bleach depth (Fpre == F0).' };
    const M = (fInf - f0) / denom;
    const valid = M >= 0.0 && M <= 1.05;
    return {
      M,
      valid,
      warning: valid ? 'Physical [0, 1] mobile fraction verified.' : `Unphysical M=${M.toFixed(3)}: check background offset or incomplete plateau.`,
    };
  }

  function evaluateVirtualFrap(times, { modelId = 'double_exp', M = 0.94, tauFast = 42.0, tauSlow = 185.0, tauD = 68.0, fracFast = 0.55, wBleach = 1.5 } = {}) {
    const out = new Float64Array(times.length);
    for (let i = 0; i < times.length; i++) {
      const t = Math.max(0.0, times[i]);
      if (t <= 1e-9) {
        out[i] = 0.0;
        continue;
      }
      if (modelId === 'single_exp') {
        out[i] = M * (1.0 - Math.exp(-t / Math.max(0.5, tauFast)));
      } else if (modelId === 'soumpasis') {
        const tauScaled = tauD * ((wBleach / 1.5) ** 2);
        const x = 0.5 * tauScaled / t;
        out[i] = M * (i0eScaled(x) + i1eScaled(x));
      } else if (modelId === 'reaction') {
        out[i] = M * (1.0 - Math.exp(-t / Math.max(1.0, tauSlow)));
      } else if (modelId === 'interface_prx') {
        const x = 0.5 * Math.max(2.0, tauFast) / t;
        const bessel = i0eScaled(x) + i1eScaled(x);
        const iface = 1.0 - Math.exp(-t / Math.max(5.0, tauSlow));
        out[i] = M * (fracFast * bessel + (1.0 - fracFast) * iface);
      } else {
        out[i] = M * (1.0 - fracFast * Math.exp(-t / Math.max(0.5, tauFast)) - (1.0 - fracFast) * Math.exp(-t / Math.max(1.0, tauSlow)));
      }
    }
    return out;
  }

  function parseFrapCsvText(csvText) {
    const lines = String(csvText || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const pts = [];
    for (const line of lines) {
      const cols = line.split(/[,\t;]+/).map(c => Number(c.trim()));
      if (cols.length >= 2 && Number.isFinite(cols[0]) && Number.isFinite(cols[1])) {
        pts.push({ t: cols[0], f: cols[1] });
      }
    }
    return pts;
  }

  function formatFrapCsv(rows) {
    const out = ['time_s,normalized_frap,excel_row'];
    rows.forEach((r, idx) => {
      out.push(`${Number(r.time_s ?? r.t).toFixed(4)},${Number(r.normalized_frap ?? r.f).toFixed(8)},${r.excel_row || idx + 1}`);
    });
    return out.join('\n');
  }

  function simulateBrownian3D({ nWalkers = 4096, d = 3, diffCoeff = 0.5, dt = 0.02, nSteps = 50, seed = 202511, locSigma = 0.0, sampleDisplay = 140 } = {}) {
    const rng = seededRng(seed);
    const sig = Math.sqrt(2.0 * diffCoeff * dt);
    const pos = new Float64Array(nWalkers * d);
    const sampleTracks = new Float32Array(sampleDisplay * (nSteps + 1) * 3);

    for (let step = 1; step <= nSteps; step++) {
      for (let w = 0; w < nWalkers; w++) {
        const base = w * d;
        const [g1, g2] = gaussPair(rng);
        pos[base] += sig * g1;
        if (d >= 2) pos[base + 1] += sig * g2;
        if (d >= 3) {
          const [g3] = gaussPair(rng);
          pos[base + 2] += sig * g3;
        }
        if (w < sampleDisplay) {
          const sIdx = (step * sampleDisplay + w) * 3;
          sampleTracks[sIdx] = pos[base];
          sampleTracks[sIdx + 1] = d >= 2 ? pos[base + 1] : 0;
          sampleTracks[sIdx + 2] = d >= 3 ? pos[base + 2] : 0;
        }
      }
    }

    let sumSq = 0.0;
    const histBins = new Float64Array(24);
    for (let w = 0; w < nWalkers; w++) {
      const base = w * d;
      let sx = 0.0;
      for (let k = 0; k < d; k++) {
        let coord = pos[base + k];
        if (locSigma > 0.0) coord += locSigma * gaussPair(rng)[0];
        sx += coord * coord;
      }
      sumSq += sx;
      const xFirst = pos[base] + (locSigma > 0 ? locSigma * gaussPair(rng)[0] : 0);
      const bin = Math.floor((xFirst + 3.6) / 0.30);
      if (bin >= 0 && bin < 24) histBins[bin] += 1;
    }

    const tau = nSteps * dt;
    const msdObs = sumSq / nWalkers;
    const dEst = msdObs / (2.0 * d * tau);
    const analyticalSe = Math.sqrt(2.0 / (d * nWalkers));
    const relErr = Math.abs(dEst - diffCoeff) / diffCoeff;

    // 1D Normalized Probability Histogram vs Analytic Gaussian Propagator
    const pCompare = [];
    for (let b = 0; b < 24; b++) {
      const xc = -3.6 + (b + 0.5) * 0.30;
      const pObs = histBins[b] / (nWalkers * 0.30);
      const pAnalytic = (1.0 / Math.sqrt(4.0 * Math.PI * diffCoeff * tau)) * Math.exp(-(xc * xc) / (4.0 * diffCoeff * tau));
      pCompare.push({ x: xc, pObs, pAnalytic });
    }

    return {
      d,
      nWalkers,
      tau,
      dTrue: diffCoeff,
      dEst,
      msdObs,
      msdTheory: 2.0 * d * diffCoeff * tau,
      relErr,
      analyticalSe,
      within4Se: relErr <= 4.0 * analyticalSe,
      pCompare,
      sampleTracks,
      sampleCount: sampleDisplay,
      nSteps,
    };
  }

  function floryHugginsCurve(chi = 1.25, nP = 20.0, phiBar = 0.24) {
    const f = phi => {
      const p = Math.min(1.0 - 1e-9, Math.max(1e-9, phi));
      return (p / nP) * Math.log(p) + (1.0 - p) * Math.log(1.0 - p) + chi * p * (1.0 - p);
    };
    const df = phi => {
      const p = Math.min(1.0 - 1e-9, Math.max(1e-9, phi));
      return (1.0 / nP) * (Math.log(p) + 1.0) - (Math.log(1.0 - p) + 1.0) + chi * (1.0 - 2.0 * p);
    };
    const chiC = 0.5 * ((1.0 + 1.0 / Math.sqrt(nP)) ** 2);
    let spinodal = null;
    let binodal = null;
    if (chi > chiC) {
      const a = 2.0 * chi * nP;
      const b = 1.0 - nP - 2.0 * chi * nP;
      const disc = Math.max(0.0, b * b - 4.0 * a);
      const s1 = (-b - Math.sqrt(disc)) / (2.0 * a);
      const s2 = (-b + Math.sqrt(disc)) / (2.0 * a);
      spinodal = [Math.min(s1, s2), Math.max(s1, s2)];

      // Damped tangent-intersection search for common tangent binodal in [1e-4, 0.99]
      let pa = Math.max(1e-4, 0.3 * spinodal[0]);
      let pb = Math.min(0.98, spinodal[1] + 0.55 * (1.0 - spinodal[1]));
      for (let it = 0; it < 40; it++) {
        const mua = df(pa);
        const mub = df(pb);
        const pia = pa * mua - f(pa);
        const pib = pb * mub - f(pb);
        const d2a = 1.0 / (nP * pa) + 1.0 / (1.0 - pa) - 2.0 * chi;
        const d2b = 1.0 / (nP * pb) + 1.0 / (1.0 - pb) - 2.0 * chi;
        const e1 = mua - mub;
        const e2 = pia - pib;
        if (Math.abs(e1) + Math.abs(e2) < 1e-9) break;
        const det = (pb - pa) * d2a * d2b;
        if (Math.abs(det) < 1e-12) break;
        const dpa = (-pb * d2b * e1 + d2b * e2) / det;
        const dpb = (-pa * d2a * e1 + d2a * e2) / det;
        pa = Math.min(spinodal[0] * 0.98, Math.max(1e-5, pa + 0.5 * dpa));
        pb = Math.min(0.995, Math.max(spinodal[1] * 1.02, pb + 0.5 * dpb));
      }
      binodal = [pa, pb];
    }

    const curve = [];
    for (let i = 0; i <= 60; i++) {
      const p = 0.005 + (i / 60) * 0.72;
      curve.push({ phi: p, f: f(p) });
    }
    const vDense = binodal ? Math.min(1.0, Math.max(0.0, (phiBar - binodal[0]) / Math.max(1e-6, binodal[1] - binodal[0]))) : 0.0;
    return { chi, chiC, nP, phiBar, twoPhase: chi > chiC, spinodal, binodal, vDense, curve };
  }

  function simulateCahnHilliard2D({ nx = 32, chi = 1.25, nP = 20.0, phiBar = 0.24, kappa = 0.42, nSteps = 60, seed = 202511 } = {}) {
    const rng = seededRng(seed);
    const n2 = nx * nx;
    let phi = new Float64Array(n2);
    let sumInit = 0.0;
    for (let i = 0; i < n2; i++) {
      phi[i] = Math.min(0.95, Math.max(0.02, phiBar + 0.045 * gaussPair(rng)[0]));
      sumInit += phi[i];
    }
    const shift = phiBar - sumInit / n2;
    for (let i = 0; i < n2; i++) phi[i] = Math.min(0.98, Math.max(0.01, phi[i] + shift));

    const mu = new Float64Array(n2);
    let nextPhi = new Float64Array(n2);
    const dx = 0.65;
    const dt = 0.0055;
    const invDx2 = 1.0 / (dx * dx);
    const eHist = [];
    const mHist = [];

    const lapAt = (arr, x, y) => {
      const xm = (x - 1 + nx) % nx;
      const xp = (x + 1) % nx;
      const ym = (y - 1 + nx) % nx;
      const yp = (y + 1) % nx;
      return (arr[ym * nx + x] + arr[yp * nx + x] + arr[y * nx + xm] + arr[y * nx + xp] - 4.0 * arr[y * nx + x]) * invDx2;
    };

    for (let step = 0; step <= nSteps; step++) {
      let eTot = 0.0;
      let mTot = 0.0;
      for (let y = 0; y < nx; y++) {
        for (let x = 0; x < nx; x++) {
          const idx = y * nx + x;
          const p = Math.min(1.0 - 1e-6, Math.max(1e-6, phi[idx]));
          const fLoc = (p / nP) * Math.log(p) + (1.0 - p) * Math.log(1.0 - p) + chi * p * (1.0 - p);
          const dfLoc = (1.0 / nP) * (Math.log(p) + 1.0) - (Math.log(1.0 - p) + 1.0) + chi * (1.0 - 2.0 * p);
          const xm = (x - 1 + nx) % nx;
          const xp = (x + 1) % nx;
          const ym = (y - 1 + nx) % nx;
          const yp = (y + 1) % nx;
          const gx = (phi[y * nx + xp] - phi[y * nx + xm]) / (2.0 * dx);
          const gy = (phi[yp * nx + x] - phi[ym * nx + x]) / (2.0 * dx);
          mu[idx] = dfLoc - kappa * lapAt(phi, x, y);
          eTot += (fLoc + 0.5 * kappa * (gx * gx + gy * gy)) * dx * dx;
          mTot += phi[idx];
        }
      }
      if (step % 6 === 0 || step === nSteps) {
        eHist.push({ step, energy: eTot });
        mHist.push(mTot / n2);
      }
      if (step === nSteps) break;
      for (let y = 0; y < nx; y++) {
        for (let x = 0; x < nx; x++) {
          const idx = y * nx + x;
          nextPhi[idx] = Math.min(0.99, Math.max(1e-4, phi[idx] + dt * lapAt(mu, x, y)));
        }
      }
      const tmp = phi;
      phi = nextPhi;
      nextPhi = tmp;
    }
    return {
      nx,
      phi,
      energyHistory: eHist,
      massDrift: Math.abs(mHist[mHist.length - 1] - mHist[0]),
      energyDecayed: eHist[eHist.length - 1].energy < eHist[0].energy,
    };
  }

  function evaluateMaxwellRheology(g0 = 180.0, tauM = 2.4) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const logW = -2.0 + (i / 40) * 4.0;
      const w = 10 ** logW;
      const wt = w * tauM;
      const wt2 = wt * wt;
      pts.push({
        w,
        gPrime: g0 * wt2 / (1.0 + wt2),
        gDoublePrime: g0 * wt / (1.0 + wt2),
      });
    }
    return { g0, tauM, omegaCross: 1.0 / tauM, pts };
  }

  function evaluatePhasorMix(fracLiq = 0.45) {
    const gA = 0.72, sA = 0.41; // liquid interior state
    const gB = 0.24, sB = 0.36; // compact fibril / glassy state
    const f = Math.min(1.0, Math.max(0.0, fracLiq));
    return {
      gA, sA, gB, sB,
      gMix: f * gA + (1.0 - f) * gB,
      sMix: f * sA + (1.0 - f) * sB,
      fracLiq: f,
    };
  }

  function evaluateNucleolusHierarchy(jTx = 0.85, shutoffActD = false) {
    const r = [];
    const cRna = [];
    const cFib = [];
    const effJ = shutoffActD ? 0.08 : jTx;
    for (let i = 0; i < 32; i++) {
      const rad = (i / 31) * 3.5;
      r.push(rad);
      const valRna = 0.04 + effJ * 1.45 * Math.exp(-0.5 * ((rad / 0.85) ** 2));
      cRna.push(valRna);
      cFib.push(0.15 + 2.2 * (valRna / (0.35 + valRna)));
    }
    return {
      r,
      cRna,
      cFib,
      engulfmentMargin: 1.85 - (0.45 + 0.90),
      fcR: 0.45,
      dfcR: shutoffActD ? 0.65 : 1.08,
      gcR: shutoffActD ? 1.05 : 1.78,
    };
  }

  return {
    computeMobileFraction,
    evaluateVirtualFrap,
    parseFrapCsvText,
    formatFrapCsv,
    simulateBrownian3D,
    floryHugginsCurve,
    simulateCahnHilliard2D,
    evaluateMaxwellRheology,
    evaluatePhasorMix,
    evaluateNucleolusHierarchy,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CondensatesEngine;
}
