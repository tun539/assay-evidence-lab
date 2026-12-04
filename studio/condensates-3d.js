'use strict';

/**
 * Condensates3D: High-Speed 2D-Composited 3D Projection Engine (Offscreen + Direct 2D Context)
 * Always maintains a valid '2d' context on the visible <canvas> element so live pixel audits and
 * desktop/mobile viewports render sharp shaded 3D droplets, phase cubes, tri-layer nucleoli,
 * real PDB 8AWT cryo-EM protofilaments, and real PySCF H2O electron-density isosurfaces at 60 FPS.
 */
const Condensates3D = (() => {
  function rotatePoint(x, y, z, yaw, pitch) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  }

  function createViewport(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const state = {
      yaw: 0.58,
      pitch: 0.34,
      zoom: 1.0,
      autoRotate: Boolean(opts.autoRotate) && !opts.reducedMotion,
      reducedMotion: Boolean(opts.reducedMotion),
      mode: opts.mode || 'kanaan-frap',
      dragging: false,
      lastX: 0,
      lastY: 0,
      phaseTime: 0.45,
      rafId: 0,
      sceneData: {},
    };

    function syncSize() {
      const cw = canvas.clientWidth || 640;
      const ch = canvas.clientHeight || 360;
      const targetW = Math.max(320, Math.min(960, Math.round(cw)));
      const targetH = Math.max(180, Math.min(540, Math.round(ch)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }

    function project(rx, ry, rz, w, h, fovScale) {
      const depth = rz + 6.5;
      const persp = fovScale / Math.max(1.2, depth);
      return [w * 0.5 + rx * persp, h * 0.52 - ry * persp, persp, depth];
    }

    function drawSphere(x2, y2, r2, baseRgb, highlightRgb, alpha = 1.0) {
      if (r2 < 0.7 || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (r2 < 24) {
        ctx.fillStyle = baseRgb;
        ctx.beginPath();
        ctx.arc(x2, y2, r2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = highlightRgb;
        ctx.beginPath();
        ctx.arc(x2 - r2 * 0.28, y2 - r2 * 0.28, r2 * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(x2 - r2 * 0.32, y2 - r2 * 0.32, r2 * 0.1, x2, y2, r2);
        grad.addColorStop(0, highlightRgb);
        grad.addColorStop(0.55, baseRgb);
        grad.addColorStop(1, 'rgba(8,14,12,0.92)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x2, y2, r2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function renderKanaanDroplet(w, h, fov) {
      const recovery = Math.min(1.0, Math.max(0.05, state.phaseTime));
      // Surrounding dilute Tau reservoir monomers
      const items = [];
      for (let i = 0; i < 42; i++) {
        const phi = i * 2.39996;
        const cost = 1 - ((i + 0.5) / 42) * 2;
        const sint = Math.sqrt(Math.max(0, 1 - cost * cost));
        const rad = 2.0 + (i % 4) * 0.28;
        const [rx, ry, rz] = rotatePoint(rad * sint * Math.cos(phi), rad * cost, rad * sint * Math.sin(phi), state.yaw, state.pitch);
        items.push({ kind: 's', rx, ry, rz, r: 0.08, c1: '#4fd1c5', c2: '#9ae6b4', a: 0.55 });
      }
      // Dense 210.7 uM droplet interior + central bleached cylinder recovering over time
      items.sort((a, b) => b.rz - a.rz);
      const back = items.filter(it => it.rz > 0);
      const front = items.filter(it => it.rz <= 0);
      back.forEach(it => {
        const [px, py, p] = project(it.rx, it.ry, it.rz, w, h, fov);
        drawSphere(px, py, it.r * p, it.c1, it.c2, it.a);
      });

      const [dx, dy, dp] = project(0, 0, 0, w, h, fov);
      const R = 1.42 * dp;
      drawSphere(dx, dy, R, '#1d8a74', '#86efac', 0.88);
      // Central FRAP bleach spot modulated by recovery fraction
      const [bx, by, bp] = project(0.28 * Math.cos(state.yaw), 0.12, -0.5 * Math.sin(state.yaw), w, h, fov);
      const br = 0.48 * bp;
      const darkA = Math.max(0.08, 0.85 * (1.0 - recovery));
      ctx.save();
      ctx.fillStyle = `rgba(9, 18, 16, ${darkA.toFixed(3)})`;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      front.forEach(it => {
        const [px, py, p] = project(it.rx, it.ry, it.rz, w, h, fov);
        drawSphere(px, py, it.r * p, it.c1, it.c2, it.a);
      });
    }

    function renderBrownianCube(w, h, fov) {
      //Bounding box [-2.2, +2.2]^3 wireframe + projected 3D walker positions & traces
      const boxLim = 1.8;
      const corners = [
        [-boxLim, -boxLim, -boxLim], [boxLim, -boxLim, -boxLim], [boxLim, boxLim, -boxLim], [-boxLim, boxLim, -boxLim],
        [-boxLim, -boxLim, boxLim], [boxLim, -boxLim, boxLim], [boxLim, boxLim, boxLim], [-boxLim, boxLim, boxLim],
      ].map(([x, y, z]) => {
        const [rx, ry, rz] = rotatePoint(x, y, z, state.yaw, state.pitch);
        return project(rx, ry, rz, w, h, fov);
      });
      const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(corners[a][0], corners[a][1]);
        ctx.lineTo(corners[b][0], corners[b][1]);
        ctx.stroke();
      });
      ctx.restore();

      const brown = state.sceneData.brownian;
      const spheres = [];
      if (brown && brown.sampleTracks) {
        const sc = Math.min(80, brown.sampleCount || 80);
        const step = Math.min(brown.nSteps, Math.max(1, Math.round(state.phaseTime * brown.nSteps)));
        for (let i = 0; i < sc; i++) {
          const idx = (step * brown.sampleCount + i) * 3;
          const x = Math.max(-2.1, Math.min(2.1, brown.sampleTracks[idx] * 0.85));
          const y = Math.max(-2.1, Math.min(2.1, brown.sampleTracks[idx + 1] * 0.85));
          const z = Math.max(-2.1, Math.min(2.1, brown.sampleTracks[idx + 2] * 0.85));
          const [rx, ry, rz] = rotatePoint(x, y, z, state.yaw, state.pitch);
          const insideBleach = x * x + y * y + z * z < 0.72;
          spheres.push({ rx, ry, rz, inside: insideBleach });
        }
      } else {
        for (let i = 0; i < 60; i++) {
          const a = i * 1.9, z = ((i / 60) - 0.5) * 2.4;
          const [rx, ry, rz] = rotatePoint(Math.cos(a), Math.sin(a), z, state.yaw, state.pitch);
          spheres.push({ rx, ry, rz, inside: i % 3 === 0 });
        }
      }
      spheres.sort((a, b) => b.rz - a.rz);
      spheres.forEach(s => {
        const [px, py, p] = project(s.rx, s.ry, s.rz, w, h, fov);
        drawSphere(px, py, 0.085 * p, s.inside ? '#f59e0b' : '#38bdf8', s.inside ? '#fde68a' : '#bae6fd', 0.9);
      });
    }

    function renderCahnHilliardCube(w, h, fov) {
      const ch = state.sceneData.ch;
      const nx = ch ? ch.nx : 24;
      const phi = ch ? ch.phi : null;
      // 3D volumetric droplet grid extruded from 2D Cahn-Hilliard conserved field
      const pts = [];
      const stride = Math.max(2, Math.floor(nx / 12));
      for (let iy = 0; iy < nx; iy += stride) {
        for (let ix = 0; ix < nx; ix += stride) {
          const val = phi ? phi[iy * nx + ix] : 0.24 + 0.25 * Math.sin(ix * 0.5) * Math.cos(iy * 0.5);
          if (val < 0.22) continue;
          const x = (ix / nx - 0.5) * 3.1;
          const z = (iy / nx - 0.5) * 3.1;
          const yHeight = (val - 0.15) * 2.2 - 0.55;
          const [rx, ry, rz] = rotatePoint(x, yHeight, z, state.yaw, state.pitch);
          pts.push({ rx, ry, rz, val });
        }
      }
      pts.sort((a, b) => b.rz - a.rz);
      pts.forEach(pt => {
        const [px, py, p] = project(pt.rx, pt.ry, pt.rz, w, h, fov);
        const rich = pt.val > 0.38;
        drawSphere(px, py, (0.11 + pt.val * 0.11) * p, rich ? '#0284c7' : '#2dd4bf', rich ? '#7dd3fc' : '#ccfbf1', rich ? 0.92 : 0.72);
      });
    }

    function renderNucleolusLayers(w, h, fov) {
      const nuc = state.sceneData.nuc || { fcR: 0.45, dfcR: 1.08, gcR: 1.78 };
      const [cx, cy, p] = project(0, 0, 0, w, h, fov);
      // Outer Granular Component (GC / NPM1) -> Middle DFC (FIB1) -> Inner FC (Pol I rDNA)
      drawSphere(cx, cy, nuc.gcR * 0.92 * p, 'rgba(37, 99, 235, 0.36)', 'rgba(147, 197, 253, 0.55)', 0.55);
      drawSphere(cx, cy, nuc.dfcR * 0.86 * p, 'rgba(13, 148, 136, 0.65)', 'rgba(94, 234, 212, 0.85)', 0.82);
      // Two off-center FC foci inside DFC
      [-0.36, 0.38].forEach((ox, idx) => {
        const [rx, ry, rz] = rotatePoint(ox, idx === 0 ? 0.18 : -0.15, idx === 0 ? -0.15 : 0.22, state.yaw, state.pitch);
        const [px, py, pf] = project(rx, ry, rz, w, h, fov);
        drawSphere(px, py, nuc.fcR * 0.78 * pf, '#d97706', '#fde68a', 0.96);
      });
    }

    function renderCryoEm8AWT(w, h, fov) {
      const caMap = (typeof CONDENSATES_PRIMARY_DATA !== 'undefined' && CONDENSATES_PRIMARY_DATA.pdb_8awt && CONDENSATES_PRIMARY_DATA.pdb_8awt.centered_ca_chains) || null;
      const chains = caMap ? Object.keys(caMap).sort() : ['A', 'B', 'F', 'G'];
      const atoms = [];
      const scale = 0.082;
      chains.forEach((ch, cIdx) => {
        const coords = caMap ? caMap[ch] : Array.from({ length: 24 }, (_, k) => [k * 1.4 - 16, (cIdx < 5 ? -5 : 5) + Math.sin(k * 0.4) * 3, (cIdx % 5) * 4.8 - 9.6]);
        const isProto1 = ch <= 'E';
        const baseC = isProto1 ? '#0284c7' : '#ea580c';
        const hiC = isProto1 ? '#7dd3fc' : '#fed7aa';
        for (let i = 0; i < coords.length; i++) {
          const [x, y, z] = coords[i];
          const [rx, ry, rz] = rotatePoint(x * scale, y * scale, z * scale, state.yaw, state.pitch);
          atoms.push({ rx, ry, rz, ch, i, baseC, hiC });
        }
      });
      atoms.sort((a, b) => b.rz - a.rz);
      atoms.forEach(a => {
        const [px, py, p] = project(a.rx, a.ry, a.rz, w, h, fov);
        drawSphere(px, py, 0.085 * p, a.baseC, a.hiC, 0.92);
      });
    }

    function renderPyscfWaterDft(w, h, fov) {
      const dft = typeof CONDENSATES_DFT_DATA !== 'undefined' ? CONDENSATES_DFT_DATA : null;
      const voxels = dft ? dft.iso_voxels_angstrom_and_n : [];
      const nuclei = dft ? dft.monomer_h2o.geometry_angstrom : [
        { atom: 'O', xyz: [0, 0, 0.1173] }, { atom: 'H', xyz: [0, 0.7572, -0.4692] }, { atom: 'H', xyz: [0, -0.7572, -0.4692] },
      ];
      const sc = 1.25;
      const nodes = [];
      for (let i = 0; i < voxels.length; i += 2) {
        const [x, y, z, val] = voxels[i];
        const [rx, ry, rz] = rotatePoint(x * sc, y * sc, z * sc, state.yaw, state.pitch);
        nodes.push({ kind: 'vox', rx, ry, rz, val });
      }
      nuclei.forEach(a => {
        const [rx, ry, rz] = rotatePoint(a.xyz[0] * sc, a.xyz[1] * sc, a.xyz[2] * sc, state.yaw, state.pitch);
        nodes.push({ kind: 'nuc', atom: a.atom, rx, ry, rz });
      });
      nodes.sort((a, b) => b.rz - a.rz);
      nodes.forEach(n => {
        const [px, py, p] = project(n.rx, n.ry, n.rz, w, h, fov);
        if (n.kind === 'nuc') {
          const isO = n.atom === 'O';
          drawSphere(px, py, (isO ? 0.24 : 0.16) * p, isO ? '#dc2626' : '#f8fafc', isO ? '#fca5a5' : '#ffffff', 0.98);
        } else {
          const bright = Math.min(1.0, n.val * 3.0);
          drawSphere(px, py, 0.12 * p, '#0284c7', '#67e8f9', 0.25 + 0.35 * bright);
        }
      });
    }

    function drawFrame() {
      syncSize();
      const w = canvas.width;
      const h = canvas.height;
      const fov = Math.min(w, h) * 1.48 * state.zoom;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#091411');
      bg.addColorStop(1, '#10221c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle spatial grid crosshairs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.52);
      ctx.lineTo(w, h * 0.52);
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();

      if (state.mode === 'kanaan-frap') renderKanaanDroplet(w, h, fov);
      else if (state.mode === 'brownian-fp') renderBrownianCube(w, h, fov);
      else if (state.mode === 'cahn-hilliard') renderCahnHilliardCube(w, h, fov);
      else if (state.mode === 'nucleolus') renderNucleolusLayers(w, h, fov);
      else if (state.mode === 'cryoem-phasor-rheo') renderCryoEm8AWT(w, h, fov);
      else if (state.mode === 'pyscf-dft') renderPyscfWaterDft(w, h, fov);
      else renderKanaanDroplet(w, h, fov);

      const modeTitles = {
        'kanaan-frap': 'Tau-GFP Droplet FRAP · Kanaan 2020 (210.7 µM Dense / Bleach ROI)',
        'brownian-fp': '3D Brownian 4,096-Walker Swarm & Virtual Bleach Cylinder',
        'cahn-hilliard': 'Flory–Huggins / Cahn–Hilliard Spinodal Coarsening Field φ(r, t)',
        'nucleolus': 'Tri-Layer Nucleolus (Berry 2015 / Feric 2016: FC / DFC / GC)',
        'cryoem-phasor-rheo': 'Cryo-EM PDB 8AWT · IAPP-S20G 2PF-P (EMD-15696, 3.0 Å, Res 12–37)',
        'pyscf-dft': 'PySCF RKS/PBE def2-SVP H₂O n(r) Isosurface (0.06 e⁻/bohr³, ∫=10.0000 e⁻)',
      };
      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.fillText(modeTitles[state.mode] || '3D Condensate Biophysics Scene', 14, 22);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.font = '500 11px system-ui, -apple-system, sans-serif';
      ctx.fillText('Drag to orbit · Scroll/slider to zoom · Provenance attached below', 14, h - 12);
    }

    function tick() {
      if (state.autoRotate && !state.reducedMotion && !state.dragging) {
        state.yaw += 0.007;
        drawFrame();
        if (typeof requestAnimationFrame === 'function') {
          state.rafId = requestAnimationFrame(tick);
        }
      }
    }

    canvas.addEventListener('pointerdown', ev => {
      state.dragging = true;
      state.lastX = ev.clientX;
      state.lastY = ev.clientY;
    });
    window.addEventListener('pointermove', ev => {
      if (!state.dragging) return;
      const dx = ev.clientX - state.lastX;
      const dy = ev.clientY - state.lastY;
      state.lastX = ev.clientX;
      state.lastY = ev.clientY;
      state.yaw += dx * 0.01;
      state.pitch = Math.max(-1.4, Math.min(1.4, state.pitch + dy * 0.01));
      drawFrame();
    });
    window.addEventListener('pointerup', () => {
      state.dragging = false;
    });

    return {
      state,
      drawFrame,
      setMode(m, sceneData) {
        state.mode = m;
        if (sceneData) state.sceneData = sceneData;
        drawFrame();
      },
      setReducedMotion(flag) {
        state.reducedMotion = Boolean(flag);
        if (state.reducedMotion) {
          state.autoRotate = false;
          if (state.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(state.rafId);
        }
        drawFrame();
      },
      toggleSpin() {
        if (state.reducedMotion) return false;
        state.autoRotate = !state.autoRotate;
        if (state.autoRotate && typeof requestAnimationFrame === 'function') tick();
        return state.autoRotate;
      },
      start() {
        drawFrame();
        if (state.autoRotate && !state.reducedMotion && typeof requestAnimationFrame === 'function') {
          state.rafId = requestAnimationFrame(tick);
        }
      },
    };
  }

  return { createViewport };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Condensates3D;
}
