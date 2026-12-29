'use strict';
/**
 * Shared Papermorph-grade vector medical primitives (med.js).
 * Designed for 1600x900 chalkboard stage, zero text overflow, continuous motion.
 */
const MED = {
  accent: '#f06565',
  blood: '#e05353',
  bloodLight: '#f48787',
  vein: '#5a94d6',
  vesselWall: '#b94c4c',
  kidney: '#c97b63',
  brain: '#e8b4a8',
  lung: '#7ea8be',
  gold: '#f2b84b',
  green: '#6fd38a',
  blue: '#6ec2f7',
  purple: '#b08af5',
  chalk: '#edf3ef',
  dim: '#9ab0a7',
  board: '#1b2824',
  pillBg: '#16211e',
};

// Crisp section tag (pandemic/ch01 style: thin accent bar + uppercase label)
function medSectionTag(p, label, t0 = 0.1) {
  const g = G(p, { o: 0 });
  mk('rect', { x: 68, y: 44, width: 5, height: 28, rx: 2, fill: MED.accent }, g);
  T(g, label.toUpperCase(), {
    x: 86, y: 66, size: 22, weight: 700, fill: MED.dim, anchor: 'start',
    'letter-spacing': '0.08em',
  });
  show(g, t0, 0.4);
  return g;
}

// Measure real rendered SVG text width using getComputedTextLength(), with uiW fallback
function medMeasureText(tEl, fallbackSize = 24) {
  try {
    const len = tEl.getComputedTextLength();
    if (len && isFinite(len) && len > 0) return len;
  } catch (_) {}
  return uiW(tEl.textContent || '', fallbackSize);
}

// Fit text strictly inside [boxX + padX, boxX + boxW - padX] by wrapping to up to 2 tspans or scaling down
function medFitBoxText(parent, text, boxX, boxY, boxW, {
  size = 22,
  minSize = 14,
  fill = MED.chalk,
  weight = 700,
  anchor = 'middle',
  maxLines = 2,
  lineHeight = 1.24,
  padX = 18,
  centerV = true,
} = {}) {
  const availW = Math.max(24, boxW - padX * 2);
  const tx = anchor === 'start' ? boxX + padX : anchor === 'end' ? boxX + boxW - padX : boxX + boxW / 2;
  const t = T(parent, text, { x: tx, y: boxY, size, weight, fill, anchor });

  const fits = () => medMeasureText(t, size) <= availW;
  if (fits()) return t;

  let curSize = size;
  const words = String(text).trim().split(/\s+/);

  const setLines = (lines, sz) => {
    t.textContent = '';
    t.setAttribute('font-size', sz);
    const dyPx = sz * lineHeight;
    const startY = centerV ? boxY - ((lines.length - 1) * dyPx) / 2 : boxY;
    put(t, { x: tx, y: startY });
    lines.forEach((ln, idx) => {
      const sp = mk('tspan', { x: 0, dy: idx === 0 ? 0 : dyPx }, t);
      sp.textContent = ln;
    });
  };

  const maxLineWidth = (sz) => {
    const sps = t.querySelectorAll('tspan');
    if (!sps.length) return medMeasureText(t, sz);
    let m = 0;
    sps.forEach((sp) => {
      try {
        const w = sp.getComputedTextLength();
        if (w > m) m = w;
      } catch (_) {}
    });
    return m || medMeasureText(t, sz);
  };

  if (maxLines >= 2 && words.length >= 2) {
    // Try balanced 2-line split first
    let bestSplit = null;
    let bestMax = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      setLines([l1, l2], curSize);
      const mw = maxLineWidth(curSize);
      if (mw < bestMax) {
        bestMax = mw;
        bestSplit = [l1, l2];
      }
    }
    if (bestSplit) setLines(bestSplit, curSize);
    while (maxLineWidth(curSize) > availW && curSize > minSize) {
      curSize = Math.max(minSize, curSize - 1);
      setLines(bestSplit, curSize);
    }
    return t;
  }

  while (medMeasureText(t, curSize) > availW && curSize > minSize) {
    curSize = Math.max(minSize, curSize - 1);
    t.setAttribute('font-size', curSize);
  }
  return t;
}

// Compact top-right badge (measured with getComputedTextLength, never overflows)
function medBadge(p, kind, t0 = 0.25, y = 42) {
  const isExam = kind === 'exam';
  const text = isExam ? '★ POINT D’EXAMEN BEPC' : '⚠ MISE À JOUR 2025';
  const color = isExam ? MED.gold : MED.accent;
  const bg = isExam ? 'rgba(242,184,75,0.16)' : 'rgba(240,101,101,0.18)';
  const g = G(p, { x: 1200, y, o: 0 });
  const r = mk('rect', { x: 0, y: 0, width: 220, height: 38, rx: 19, fill: bg, stroke: color, 'stroke-width': 2 }, g);
  const t = T(g, text, { x: 110, y: 25, size: 18, weight: 700, fill: color, anchor: 'middle' });
  const realW = medMeasureText(t, 18);
  const w = Math.max(190, Math.ceil(realW + 38));
  r.setAttribute('width', w);
  put(t, { x: w / 2, y: 25 });
  put(g, { x: 1532 - w, y });
  show(g, t0, 0.4);
  return g;
}

// Colored inline chalkboard text (ch09 style — no boxes!)
function medRuns(p, parts, { x = 800, y = 140, size = 44, anchor = 'middle', weight = 700, o = 0 } = {}) {
  const t = T(p, '', { x, y, size, anchor, weight, o });
  parts.forEach(([s, c]) => {
    const sp = mk('tspan', { fill: c || MED.chalk }, t);
    sp.textContent = s;
  });
  return t;
}

// Auto-sized floating chalkboard label (measured via getComputedTextLength, zero overflow)
function medLabel(p, text, { x = 0, y = 0, size = 28, fill = MED.chalk, anchor = 'middle', o = 1, bg = 'rgba(20,30,27,0.90)', stroke = 'none' } = {}) {
  const g = G(p, { x, y, o });
  const padX = 18;
  const r = mk('rect', { x: -40, y: -size, width: 80, height: size + 20, rx: 10, fill: bg, stroke, 'stroke-width': stroke === 'none' ? 0 : 2 }, g);
  const tx = anchor === 'start' ? padX : anchor === 'end' ? -padX : 0;
  const t = T(g, text, { x: tx, y: 0, size, weight: 700, fill, anchor });

  const fit = () => {
    const realW = medMeasureText(t, size);
    const w = Math.max(56, Math.ceil(realW + padX * 2));
    const rx = anchor === 'start' ? 0 : anchor === 'end' ? -w : -w / 2;
    let ry = -(size * 0.78 + 7), rh = Math.ceil(size + 20);
    try {
      const bb = t.getBBox();
      if (bb && bb.height > 0) {
        ry = Math.floor(bb.y - 8);
        rh = Math.ceil(bb.height + 16);
      }
    } catch (_) {}
    r.setAttribute('x', rx);
    r.setAttribute('y', ry);
    r.setAttribute('width', w);
    r.setAttribute('height', rh);
    g._w = w;
    g._h = rh;
  };
  fit();

  g._rect = r; g._text = t; g._size = size; g._anchor = anchor;
  g.setText = (s, newFill) => {
    t.textContent = s;
    if (newFill) t.setAttribute('fill', newFill);
    fit();
  };
  return g;
}

// Directional arrow path string
function medArrowPath(x1, y1, x2, y2, head = 14) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L;
  const ax = x2 - head * ux - head * 0.55 * uy, ay = y2 - head * uy + head * 0.55 * ux;
  const bx = x2 - head * ux + head * 0.55 * uy, by = y2 - head * uy - head * 0.55 * ux;
  return `M${x1} ${y1}L${x2} ${y2}M${ax} ${ay}L${x2} ${y2}L${bx} ${by}`;
}

// Anatomical beating heart
function medHeart(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  const body = G(g);
  // Aortic arch
  path(body, 'M-18 -64 C-18 -115, 42 -118, 46 -64 L46 -40', { stroke: '#d64545', 'stroke-width': 20, fill: 'none', 'stroke-linecap': 'round' });
  path(body, 'M-4 -102 L-8 -124 M14 -105 L14 -128 M30 -98 L36 -118', { stroke: '#d64545', 'stroke-width': 8, 'stroke-linecap': 'round' });
  // Superior vena cava
  path(body, 'M-52 -96 L-44 -48', { stroke: MED.vein, 'stroke-width': 16, 'stroke-linecap': 'round' });
  // Myocardium
  path(body, 'M0 86 C-56 48, -88 -8, -76 -52 C-66 -84, -22 -84, 0 -54 C22 -84, 68 -84, 76 -48 C86 -4, 52 50, 0 86 Z', {
    fill: '#cf3e44', stroke: '#f59898', 'stroke-width': 3,
  });
  // Highlight sheen
  path(body, 'M-46 -44 C-52 -20, -38 14, -14 38', { stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' });
  // Coronary vessel detail
  path(body, 'M-6 -46 C4 -10, 18 18, 8 56 M8 6 L34 18', { stroke: '#8c1d24', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' });
  g._body = body;
  g.beat = (t, bpm = 72) => {
    const ph = ((t * bpm / 60) % 1);
    const k = ph < 0.14 ? 1 + 0.08 * Math.sin(ph / 0.14 * Math.PI)
            : ph < 0.28 ? 1 + 0.04 * Math.sin((ph - 0.14) / 0.14 * Math.PI)
            : 1;
    put(body, { s: k });
  };
  return g;
}

// Living arterial vessel with flowing RBCs and smooth constriction/dilation
function medVessel(p, { x = 0, y = 0, w = 520, h = 92, rbcCount = 12, o = 1 } = {}) {
  const g = G(p, { x, y, o });
  const lumen = mk('rect', { x: 0, y: -h / 2, width: w, height: h, rx: h / 2, fill: '#471b1e' }, g);
  const topWall = mk('rect', { x: 0, y: -h / 2 - 10, width: w, height: 12, rx: 6, fill: MED.vesselWall }, g);
  const botWall = mk('rect', { x: 0, y: h / 2 - 2, width: w, height: 12, rx: 6, fill: MED.vesselWall }, g);
  const cells = [];
  for (let i = 0; i < rbcCount; i++) {
    const cg = G(g);
    mk('ellipse', { cx: 0, cy: 0, rx: 14, ry: 9, fill: '#eb4d55', stroke: '#f79c9c', 'stroke-width': 1.5 }, cg);
    mk('ellipse', { cx: 0, cy: 0, rx: 6, ry: 3.5, fill: '#b82c34' }, cg);
    cells.push({ el: cg, phase: i / rbcCount, lane: ((i % 3) - 1) * 0.28 });
  }
  let curScale = 1;
  g.setWidthScale = (k) => {
    curScale = k;
    const ch = h * k;
    lumen.setAttribute('y', -ch / 2);
    lumen.setAttribute('height', ch);
    topWall.setAttribute('y', -ch / 2 - 10);
    botWall.setAttribute('y', ch / 2 - 2);
  };
  g.tick = (t, speed = 0.28) => {
    for (const c of cells) {
      const u = (c.phase + t * speed) % 1;
      const cx = 20 + u * (w - 40);
      const cy = c.lane * h * curScale + Math.sin(t * 4 + c.phase * 12) * 3;
      put(c.el, { x: cx, y: cy });
    }
  };
  return g;
}

// Clean organs
function medBrain(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  path(g, 'M-48 16 C-68 12, -74 -20, -54 -38 C-48 -62, -14 -72, 12 -64 C40 -72, 70 -50, 68 -18 C74 4, 58 26, 32 26 L12 26 C4 36, -8 40, -18 32 L-18 46 L-34 46 L-34 24 Z', {
    fill: '#d9968c', stroke: '#f5cdc6', 'stroke-width': 3,
  });
  path(g, 'M-36 -24 C-20 -36, 0 -30, 8 -14 M-18 0 C0 -10, 22 -4, 34 8 M16 -42 C32 -38, 44 -22, 40 -6', {
    stroke: '#9e5d54', 'stroke-width': 3.5, fill: 'none', 'stroke-linecap': 'round',
  });
  return g;
}

function medKidney(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  path(g, 'M-10 -58 C34 -64, 56 -28, 52 10 C48 48, 22 66, -10 56 C-34 48, -32 22, -16 12 C-6 6, -6 -8, -16 -14 C-32 -24, -34 -52, -10 -58 Z', {
    fill: '#b86852', stroke: '#e8a592', 'stroke-width': 3,
  });
  path(g, 'M-18 -2 L-48 -2 M-18 8 L-48 18', { stroke: MED.blood, 'stroke-width': 6, 'stroke-linecap': 'round' });
  return g;
}

function medEye(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  path(g, 'M-64 0 C-36 -42, 36 -42, 64 0 C36 42, -36 42, -64 0 Z', { fill: '#e8ece9', stroke: '#9ab0a7', 'stroke-width': 3 });
  mk('circle', { cx: 0, cy: 0, r: 22, fill: '#4e87a8' }, g);
  mk('circle', { cx: 0, cy: 0, r: 10, fill: '#121c18' }, g);
  mk('circle', { cx: -6, cy: -6, r: 4, fill: '#fff', opacity: 0.85 }, g);
  return g;
}

function medLungs(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  path(g, 'M0 -56 L0 -18 M0 -18 L-22 0 M0 -18 L22 0', { stroke: '#a8c7d9', 'stroke-width': 8, 'stroke-linecap': 'round' });
  path(g, 'M-10 -24 C-46 -26, -62 12, -56 46 C-50 62, -18 58, -10 38 Z', { fill: '#6c95ab', stroke: '#a8c7d9', 'stroke-width': 2.5 });
  path(g, 'M10 -24 C46 -26, 62 12, 56 46 C50 62, 18 58, 10 38 Z', { fill: '#6c95ab', stroke: '#a8c7d9', 'stroke-width': 2.5 });
  return g;
}

// Automated BP Monitor (MPAC-OS) with live updating digits
function medMonitor(p, { x = 0, y = 0, s = 1, sys = 124, dia = 78, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  mk('rect', { x: -100, y: -76, width: 200, height: 152, rx: 18, fill: '#263631', stroke: '#5d7a70', 'stroke-width': 3 }, g);
  mk('rect', { x: -82, y: -58, width: 164, height: 92, rx: 10, fill: '#101a17', stroke: '#3a524a', 'stroke-width': 2 }, g);
  const sysT = T(g, String(sys), { x: -12, y: -12, size: 42, weight: 800, fill: MED.green, anchor: 'end' });
  T(g, '/', { x: 0, y: -12, size: 36, weight: 700, fill: MED.dim, anchor: 'middle' });
  const diaT = T(g, String(dia), { x: 12, y: -12, size: 42, weight: 800, fill: MED.green, anchor: 'start' });
  T(g, 'mmHg · MPAC-OS', { x: 0, y: 20, size: 15, weight: 600, fill: MED.dim, anchor: 'middle' });
  mk('circle', { cx: 0, cy: 54, r: 12, fill: MED.accent }, g);
  g.setBP = (sv, dv, col) => {
    sysT.textContent = String(Math.round(sv));
    diaT.textContent = String(Math.round(dv));
    if (col) { sysT.setAttribute('fill', col); diaT.setAttribute('fill', col); }
  };
  return g;
}

// Seated patient arm + BP cuff with animated arm elevation
function medArmCuff(p, { x = 0, y = 0, s = 1, armDeg = 0, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  // Chair back & torso
  mk('rect', { x: -78, y: -60, width: 16, height: 150, rx: 6, fill: '#475c54' }, g);
  mk('rect', { x: -62, y: 78, width: 120, height: 16, rx: 6, fill: '#475c54' }, g);
  mk('circle', { cx: -20, cy: -88, r: 28, fill: '#d6a485' }, g);
  mk('rect', { x: -54, y: -56, width: 68, height: 130, rx: 22, fill: '#4c7a91' }, g);
  // Heart level dashed guide
  path(g, 'M-20 -10 H170', { stroke: MED.gold, 'stroke-width': 2.5, 'stroke-dasharray': '8 8', opacity: 0.7 });
  // Pivoting arm + cuff
  const arm = G(g, { x: 4, y: -32, r: armDeg });
  mk('rect', { x: 0, y: -14, width: 132, height: 28, rx: 14, fill: '#d6a485' }, arm);
  const cuff = mk('rect', { x: 24, y: -20, width: 48, height: 40, rx: 8, fill: '#354b5e', stroke: '#87b2d4', 'stroke-width': 2.5 }, arm);
  g._arm = arm; g._cuff = cuff;
  g.setArm = (deg, squeeze = 0) => {
    put(arm, { r: deg });
    cuff.setAttribute('y', -20 - squeeze * 4);
    cuff.setAttribute('height', 40 + squeeze * 8);
  };
  return g;
}

// Interactive & Animated Glomerulus (Nephron + Afferent / Efferent + GFR)
function medGlomerulus(p, { x = 800, y = 410, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  // Bowman's capsule
  path(g, 'M-95 -115 C-15 -140, 115 -110, 120 0 C115 110, -15 140, -95 115', {
    fill: 'rgba(110,194,247,0.09)', stroke: MED.blue, 'stroke-width': 5, 'stroke-linecap': 'round',
  });
  // Tubule exit at right
  path(g, 'M118 -20 L220 -20 M118 20 L220 20', { stroke: MED.blue, 'stroke-width': 5 });
  // Afferent arteriole (top-left entering)
  const affLumen = path(g, 'M-300 -64 Q-170 -64 -76 -30', { stroke: MED.blood, 'stroke-width': 32, fill: 'none', 'stroke-linecap': 'round' });
  const affWall  = path(g, 'M-300 -64 Q-170 -64 -76 -30', { stroke: '#f7a1a1', 'stroke-width': 36, fill: 'none', opacity: 0.25, 'stroke-linecap': 'round' });
  // Efferent arteriole (bottom-left exiting)
  const effLumen = path(g, 'M-76 30 Q-170 64 -300 64', { stroke: '#c94242', 'stroke-width': 24, fill: 'none', 'stroke-linecap': 'round' });
  const effWall  = path(g, 'M-76 30 Q-170 64 -300 64', { stroke: '#f7a1a1', 'stroke-width': 28, fill: 'none', opacity: 0.25, 'stroke-linecap': 'round' });
  // Capillary tuft inside Bowman's capsule
  const tuft = G(g);
  path(tuft, 'M-76 -28 C-40 -70, 50 -70, 62 -18 C72 28, 12 68, -32 48 C-56 36, -34 -24, 18 -24 C56 -24, 52 24, 8 28 C-26 30, -54 24, -76 28', {
    stroke: MED.blood, 'stroke-width': 16, fill: 'rgba(224,83,83,0.22)', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  });
  // Filtrate drops flowing into tubule
  const drops = Array.from({ length: 5 }, (_, i) => ({
    el: mk('circle', { cx: 130 + i * 22, cy: 0, r: 6, fill: MED.gold }, g),
    phase: i / 5,
  }));
  // Flowing RBCs in afferent & efferent
  const rbcs = Array.from({ length: 8 }, (_, i) => ({
    el: mk('circle', { cx: 0, cy: 0, r: 6, fill: '#ff8a8a' }, g),
    phase: i / 8,
  }));
  // Labels
  const affLab = medLabel(g, 'Afférente (entrée)', { x: -225, y: -110, size: 22, fill: MED.chalk });
  const effLab = medLabel(g, 'Efférente (sortie)', { x: -225, y: 120, size: 22, fill: MED.chalk });
  const gfrLab = medLabel(g, 'DFG : 100 %', { x: 245, y: -56, size: 26, fill: MED.green });

  const state = { ieca: 0, ains: 0, diur: 0 };
  function render() {
    // AINS pinches afferent; Diuretic reduces volume/inflow; IECA/ARA dilates efferent
    const affW = Math.max(10, 32 - 18 * state.ains - 6 * state.diur);
    const effW = Math.min(44, 22 + 16 * state.ieca);
    affLumen.setAttribute('stroke-width', affW);
    affWall.setAttribute('stroke-width', affW + 6);
    effLumen.setAttribute('stroke-width', effW);
    effWall.setAttribute('stroke-width', effW + 6);

    // Compute glomerular filtration pressure (0..100%)
    let gfr = 100 - 14 * state.ieca - 22 * state.ains - 12 * state.diur;
    if (state.ieca > 0.5 && state.ains > 0.5) gfr -= 28;
    if (state.ieca > 0.5 && state.ains > 0.5 && state.diur > 0.5) gfr = 18;
    gfr = Math.max(15, Math.min(100, Math.round(gfr)));
    const col = gfr >= 75 ? MED.green : gfr >= 45 ? MED.gold : MED.accent;
    gfrLab.setText(`DFG : ${gfr} %`, col);
    put(tuft, { s: 0.72 + 0.28 * (gfr / 100) });
    g._gfr = gfr;
  }
  render();

  g.v = state;
  g.set = (next) => { Object.assign(state, next); render(); };
  g.to = (next, at, dur = 1.0, ease = io) => {
    const start = Object.assign({}, state);
    return prog((q) => {
      for (const k of Object.keys(next)) state[k] = start[k] + (next[k] - start[k]) * q;
      render();
    }, at, dur, ease);
  };
  g.tick = (t) => {
    const flow = Math.max(0.15, (g._gfr || 100) / 100);
    for (const d of drops) {
      const u = (d.phase + t * 0.45 * flow) % 1;
      put(d.el, { x: 112 + u * 110, y: Math.sin(u * 6) * 6, o: 0.3 + 0.7 * flow });
    }
    for (const r of rbcs) {
      const u = (r.phase + t * 0.4 * flow) % 1;
      if (u < 0.5) {
        const k = u * 2;
        put(r.el, { x: -290 + k * 214, y: -64 + k * k * 34 });
      } else {
        const k = (u - 0.5) * 2;
        put(r.el, { x: -76 - k * 214, y: 30 + k * 34 });
      }
    }
  };
  g._affHit = [-340, -100, 260, 75];
  g._effHit = [-340, 25, 260, 80];
  return g;
}

// Capillary bed for Amlodipine ankle edema & IECA/ARA venular relief
function medCapillaryBed(p, { x = 800, y = 430, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  // Interstitial tissue pocket below capillary
  const pocket = mk('ellipse', { cx: 0, cy: 110, rx: 165, ry: 55, fill: 'rgba(110,194,247,0.08)', stroke: MED.blue, 'stroke-width': 2, 'stroke-dasharray': '6 6' }, g);
  const art = path(g, 'M-360 0 L-130 0', { stroke: MED.blood, 'stroke-width': 26, 'stroke-linecap': 'round' });
  const cap = path(g, 'M-130 0 L130 0', { stroke: '#c46c9e', 'stroke-width': 20, 'stroke-dasharray': '14 8' });
  const ven = path(g, 'M130 0 L360 0', { stroke: MED.vein, 'stroke-width': 22, 'stroke-linecap': 'round' });
  const leaks = Array.from({ length: 8 }, (_, i) => ({
    el: mk('circle', { cx: -90 + i * 26, cy: 20, r: 7, fill: MED.blue, opacity: 0 }, g),
    x0: -90 + i * 26,
    phase: i / 8,
  }));
  medLabel(g, 'Artériole', { x: -245, y: -56, size: 24, fill: MED.bloodLight });
  medLabel(g, 'Capillaire', { x: 0, y: -56, size: 24, fill: MED.chalk });
  medLabel(g, 'Veinule', { x: 245, y: -56, size: 24, fill: MED.blue });
  const edLab = medLabel(g, 'Équilibre normal', { x: 0, y: 122, size: 24, fill: MED.green });

  let artOpen = 0, venOpen = 0;
  g.set = (a, v) => {
    artOpen = a; venOpen = v;
    art.setAttribute('stroke-width', 26 + 22 * artOpen);
    ven.setAttribute('stroke-width', 22 + 22 * venOpen);
    const pool = Math.max(0, artOpen - venOpen);
    pocket.setAttribute('fill', `rgba(110,194,247,${0.08 + 0.34 * pool})`);
    pocket.setAttribute('ry', 46 + 26 * pool);
    if (pool > 0.5) edLab.setText('Œdème des chevilles !', MED.gold);
    else if (venOpen > 0.5) edLab.setText('Pression drainée (IECA/ARA)', MED.green);
    else edLab.setText('Équilibre normal', MED.green);
  };
  g.tick = (t) => {
    const pool = Math.max(0, artOpen - venOpen);
    for (const l of leaks) {
      const u = (l.phase + t * 0.6) % 1;
      put(l.el, { x: l.x0, y: 18 + u * 86, o: pool * (1 - u * 0.5) });
    }
  };
  return g;
}

// Vector pill with dynamically measured centered text (zero overflow)
function medPill(p, { x = 0, y = 0, label = '', color = MED.accent, size = 18, o = 1 } = {}) {
  const g = G(p, { x, y, o });
  const body = mk('rect', { x: -75, y: -19, width: 150, height: 38, rx: 19, fill: 'rgba(15, 22, 19, 0.88)', stroke: color, 'stroke-width': 1.8 }, g);
  const dot = mk('circle', { cx: -58, cy: 0, r: 4.5, fill: color }, g);
  const t = T(g, label, { x: 7, y: 6, size, weight: 700, fill: color, anchor: 'middle' });
  const realW = medMeasureText(t, size);
  const w = Math.max(130, Math.ceil(realW + 46));
  body.setAttribute('x', -w / 2);
  body.setAttribute('width', w);
  dot.setAttribute('cx', -w / 2 + 16);
  g._w = w;
  g._rect = body;
  g._text = t;
  return g;
}

/* ============================================================================
   CLINICAL ATELIER v4 — DECLARATIVE EDITORIAL KIT (window.AT)
   Zero raw coordinates · Zero rainbow borders · Zero nested boxes · Zero emojis
   ============================================================================ */
const AT = (() => {
  const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function mood(m, label) {
    if (window.__atelierSetMood) window.__atelierSetMood(m, label);
    else document.documentElement.setAttribute('data-mood', m || 'neutral');
  }

  function moodTrack(D, stops) {
    if (!Array.isArray(stops) || !stops.length) return;
    const ordered = stops.slice().sort((a, b) => a[0] - b[0]);
    mood(ordered[0][1], ordered[0][2]);
    let lastIdx = 0;
    clockRun((t) => {
      let idx = 0;
      for (let i = 0; i < ordered.length; i++) {
        if (t >= ordered[i][0]) idx = i;
      }
      if (idx !== lastIdx) {
        lastIdx = idx;
        mood(ordered[idx][1], ordered[idx][2]);
      }
    }, D);
  }

  function text(p, str, attrs = {}) {
    const { cls = 'at-ink at-sans', ...rest } = attrs;
    const el = mk('text', { class: cls, ...rest }, p);
    el.textContent = str;
    return el;
  }

  function fitText(p, str, x, y, maxW, {
    size = 15.5,
    minSize = 12,
    weight = 500,
    cls = 'at-ink2 at-sans',
    anchor = 'start',
    maxLines = 2,
    lineHeight = 1.32,
  } = {}) {
    const t = mk('text', {
      x, y,
      'font-size': size,
      'font-weight': weight,
      'text-anchor': anchor,
      class: cls,
    }, p);
    t.textContent = String(str ?? '');
    if (medMeasureText(t, size) <= maxW) return t;

    const words = String(str ?? '').trim().split(/\s+/);
    let curSize = size;

    const renderLines = (lines, sz) => {
      t.textContent = '';
      t.setAttribute('font-size', sz);
      const dy = sz * lineHeight;
      lines.forEach((ln, idx) => {
        const sp = mk('tspan', { x, dy: idx === 0 ? 0 : dy }, t);
        sp.textContent = ln;
      });
    };

    const maxLineW = (sz) => {
      const sps = t.querySelectorAll('tspan');
      if (!sps.length) return medMeasureText(t, sz);
      let m = 0;
      sps.forEach((sp) => {
        try { const w = sp.getComputedTextLength(); if (w > m) m = w; } catch (_) {}
      });
      return m || medMeasureText(t, sz);
    };

    if (maxLines >= 2 && words.length >= 2) {
      // Greedy line wrapping up to maxLines
      const wrapAt = (sz) => {
        const lines = [];
        let cur = '';
        for (const w of words) {
          const cand = cur ? `${cur} ${w}` : w;
          t.textContent = cand;
          t.setAttribute('font-size', sz);
          if (cur && medMeasureText(t, sz) > maxW && lines.length < maxLines - 1) {
            lines.push(cur);
            cur = w;
          } else {
            cur = cand;
          }
        }
        if (cur) lines.push(cur);
        return lines;
      };
      let lines = wrapAt(curSize);
      renderLines(lines, curSize);
      while (maxLineW(curSize) > maxW && curSize > minSize) {
        curSize = Math.max(minSize, curSize - 0.8);
        lines = wrapAt(curSize);
        renderLines(lines, curSize);
      }
      return t;
    }

    while (medMeasureText(t, curSize) > maxW && curSize > minSize) {
      curSize = Math.max(minSize, curSize - 0.8);
      t.setAttribute('font-size', curSize);
    }
    return t;
  }

  function rule(p, x1, y1, x2, y2, sw = 1) {
    return mk('line', { x1, y1, x2, y2, class: 'at-hairline', 'stroke-width': sw }, p);
  }

  function icon(p, kind, x, y, cls = 'at-ink2-stroke') {
    const g = G(p, { x, y });
    const base = { fill: 'none', class: cls, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    switch (kind) {
      case 'alert':
        mk('path', { d: 'M0 -9.5 L9.5 8 H-9.5 Z M0 -3 V2 M0 5.4 V5.5', ...base }, g);
        break;
      case 'check':
        mk('path', { d: 'M-7.5 0.5 L-2 6 L8 -5', ...base }, g);
        break;
      case 'ban':
        mk('circle', { cx: 0, cy: 0, r: 8.8, ...base }, g);
        mk('line', { x1: -5.8, y1: -5.8, x2: 5.8, y2: 5.8, ...base }, g);
        break;
      case 'clock':
        mk('circle', { cx: 0, cy: 0, r: 8.8, ...base }, g);
        mk('path', { d: 'M0 -4.8 V0 L3.8 2.4', ...base }, g);
        break;
      case 'pill':
        mk('rect', { x: -8.5, y: -4.2, width: 17, height: 8.4, rx: 4.2, transform: 'rotate(-30)', ...base }, g);
        mk('line', { x1: -1.4, y1: -3.8, x2: 1.4, y2: 3.8, ...base }, g);
        break;
      case 'lung':
        mk('path', { d: 'M0 -8.5 V0 M0 -3 C-6.5 -3 -9.5 2 -8.5 7.5 C-5 8.5 -2 6.5 -2 2.5 M0 -3 C6.5 -3 9.5 2 8.5 7.5 C5 8.5 2 6.5 2 2.5', ...base }, g);
        break;
      case 'bone':
        mk('path', { d: 'M-6.8 -3.8 C-8.8 -5.8 -8.8 -8.8 -5.8 -8.8 C-3.8 -8.8 -2.8 -6.8 -2.8 -4.8 L2.8 4.8 C2.8 6.8 3.8 8.8 5.8 8.8 C8.8 8.8 8.8 5.8 6.8 3.8', ...base }, g);
        break;
      case 'heart':
        mk('path', { d: 'M0 8 C-7.5 3 -9.5 -2 -7.5 -5.8 C-5.5 -9 -1.5 -8.2 0 -5 C1.5 -8.2 5.5 -9 7.5 -5.8 C9.5 -2 7.5 3 0 8 Z', ...base }, g);
        break;
      case 'brain':
        mk('path', { d: 'M-1 -8 C-6 -8 -9 -4.5 -8 0 C-9.5 3.5 -6.5 8 -1 7.5 V-8 M1 -8 C6 -8 9 -4.5 8 0 C9.5 3.5 6.5 8 1 7.5 V-8', ...base }, g);
        break;
      case 'kidney':
        mk('path', { d: 'M-2 -8.5 C4 -9.5 8 -4 7.5 1.5 C7 7 3 9.5 -2 8 C-5.5 7 -5 3 -2.5 1.5 C-1 0.5 -1 -1.5 -2.5 -2.5 C-5 -4 -5.5 -7.5 -2 -8.5 Z', ...base }, g);
        break;
      case 'bed':
        mk('path', { d: 'M-9.5 4 L9.5 -3 M-8.5 4 V8 M8.5 -2 V8 M-5 2 C-5 -1 -1 -1 -1 1', ...base }, g);
        break;
      case 'shield':
        mk('path', { d: 'M0 -9.5 L8 -6 V1 C8 5.5 4.5 8.5 0 10 C-4.5 8.5 -8 5.5 -8 1 V-6 Z', ...base }, g);
        break;
      case 'scale':
        mk('path', { d: 'M0 -8 V8 M-6 8 H6 M-8 -4 H8 M-8 -4 L-10.5 2 H-5.5 Z M8 -4 L5.5 2 H10.5 Z', ...base }, g);
        break;
      default: // spark
        mk('path', { d: 'M0 -8.5 L2.4 -2.4 L8.5 0 L2.4 2.4 L0 8.5 L-2.4 2.4 L-8.5 0 L-2.4 -2.4 Z', ...base }, g);
        break;
    }
    return g;
  }

  function header(p, title, subtitle) {
    fitText(p, title, 86, 74, 1080, { size: 30, minSize: 22, weight: 600, cls: 'at-ink at-display', maxLines: 1 });
    if (subtitle) {
      fitText(p, subtitle, 86, 104, 1140, { size: 15.5, minSize: 13, weight: 500, cls: 'at-ink2 at-sans', maxLines: 1 });
    }
    rule(p, 86, 122, 1514, 122, 1);
  }

  function caption(p, str, cls = 'at-ink2') {
    const g = G(p, { o: 0 });
    rule(g, 86, 720, 1514, 720, 1);
    g._text = fitText(g, str, 86, 754, 1428, { size: 17, minSize: 14, weight: 600, cls: cls + ' at-sans', maxLines: 1 });
    return g;
  }

  function intro(p, D, { tag, title, subtitle, rule1, rule1Mark, anchors = [], rule2Mark } = {}) {
    mood('neutral', tag || `Chapitre ${CHAPTER.label ?? CHAPTER.number}`);
    const wavePath = path(p, 'M160 606 Q480 572 800 606 T1440 606', {
      fill: 'none', class: 'at-hairline', 'stroke-width': 1.8,
    });
    const wLen = wavePath.getTotalLength();
    const pulse = mk('circle', { cx: 0, cy: 0, r: 5, class: 'at-accent-fill' }, p);
    const pt0 = wavePath.getPointAtLength(0.2 * wLen);
    put(pulse, { x: pt0.x, y: pt0.y });
    if (!REDUCED_MOTION) {
      clockRun((t) => {
        const pt = wavePath.getPointAtLength(((t * 0.08 + 0.2) % 1) * wLen);
        put(pulse, { x: pt.x, y: pt.y });
      }, D);
    }

    const titleG = G(p, { o: 0, y: 18 });
    if (tag) {
      fitText(titleG, tag, 800, 158, 1280, { size: 16, minSize: 13, weight: 600, anchor: 'middle', cls: 'at-accent at-sans', maxLines: 1 });
    }
    fitText(titleG, title || CHAPTER.title, 800, 242, 1360, { size: 66, minSize: 38, weight: 600, anchor: 'middle', cls: 'at-ink at-display', maxLines: 1 });
    if (subtitle) {
      fitText(titleG, subtitle, 800, 298, 1320, { size: 23, minSize: 17, weight: 500, anchor: 'middle', cls: 'at-ink2 at-sans', maxLines: 1 });
    }
    tw(titleG, { o: 1, y: 0 }, 0.15, 0.85, out);

    if (rule1 && rule1Mark !== undefined) {
      const r1 = G(p, { o: 0, y: 12 });
      mk('rect', { x: 220, y: 368, width: 1160, height: 76, rx: 14, class: 'at-surface', 'stroke-width': 1.2 }, r1);
      icon(r1, 'spark', 256, 406, 'at-accent-stroke');
      fitText(r1, rule1, 284, 412, 1068, { size: 17, minSize: 13.5, weight: 600, cls: 'at-ink at-sans', maxLines: 2 });
      tw(r1, { o: 1, y: 0 }, rule1Mark, 0.5, out);
    }

    if (anchors.length && rule2Mark !== undefined) {
      const r2 = G(p, { o: 0, y: 12 });
      const n = Math.min(4, anchors.length);
      const colW = 1280 / n;
      anchors.slice(0, n).forEach(([big, sub], i) => {
        const ax = 160 + i * colW;
        fitText(r2, big, ax, 682, colW - 28, { size: 22, minSize: 17, weight: 700, cls: 'at-ink at-display', maxLines: 1 });
        fitText(r2, sub, ax, 710, colW - 28, { size: 14.5, minSize: 12, weight: 500, cls: 'at-ink2 at-sans', maxLines: 1 });
        if (i < n - 1) rule(r2, ax + colW - 18, 656, ax + colW - 18, 718, 1);
      });
      tw(r2, { o: 1, y: 0 }, rule2Mark, 0.55, out);
    }
  }

  function blanksStage(p, D, { title, subtitle, bigLabel = '4 repères', subLabel = '' } = {}) {
    mood('exam', 'Rappel éclair · Repères numériques');
    header(p, title || 'Repères chiffrés essentiels', subtitle || 'Complétez les valeurs clés ci-dessous');
    const ringG = G(p, { x: 800, y: 278 });
    mk('circle', { cx: 0, cy: 0, r: 80, class: 'at-surface', 'stroke-width': 2.2, 'stroke-dasharray': '10 8' }, ringG);
    fitText(p, bigLabel, 800, 272, 200, { size: 28, minSize: 20, weight: 700, anchor: 'middle', cls: 'at-ink at-display', maxLines: 1 });
    if (subLabel) {
      fitText(p, subLabel, 800, 304, 380, { size: 14.5, minSize: 12, weight: 600, anchor: 'middle', cls: 'at-accent at-sans', maxLines: 1 });
    }
    if (!REDUCED_MOTION) clockRun((t) => put(ringG, { r: t * 10 }), D);
  }

  function renderCol(parent, x, colW, spec) {
    const g = G(parent);
    let cy = 172;
    if (spec.header) {
      const hCls = spec.header.cls || 'at-ink';
      const strokeCls = hCls === 'at-bad' ? 'at-bad-stroke' : hCls === 'at-good' ? 'at-good-stroke' : hCls === 'at-warn' ? 'at-warn-stroke' : 'at-ink2-stroke';
      let tx = x;
      if (spec.header.icon) {
        icon(g, spec.header.icon, x + 12, cy - 6, strokeCls);
        tx = x + 36;
      }
      fitText(g, spec.header.title, tx, cy, colW - (tx - x), { size: 19.5, minSize: 16, weight: 700, cls: hCls + ' at-display', maxLines: 1 });
      cy += 42;
    }

    const drawCallout = (c) => {
      if (!c) return;
      const cg = G(g, c.mark !== undefined ? { o: 0, y: 10 } : {});
      const boxCls = c.tone === 'bad' ? 'at-bad-box' : c.tone === 'good' ? 'at-good-box' : c.tone === 'warn' ? 'at-warn-box' : 'at-surface';
      const hdCls = c.tone === 'bad' ? 'at-bad' : c.tone === 'good' ? 'at-good' : c.tone === 'warn' ? 'at-warn' : 'at-ink';
      const stCls = c.tone === 'bad' ? 'at-bad-stroke' : c.tone === 'good' ? 'at-good-stroke' : c.tone === 'warn' ? 'at-warn-stroke' : 'at-ink2-stroke';
      const lines = c.lines || [];
      const boxY = c.y ?? cy;
      const boxH = c.h ?? Math.max(118, 60 + lines.length * 32);
      mk('rect', { x, y: boxY, width: colW, height: boxH, rx: 14, class: boxCls, 'stroke-width': 1.2 }, cg);
      let titleX = x + 22;
      if (c.icon) {
        icon(cg, c.icon, x + 26, boxY + 30, stCls);
        titleX = x + 50;
      }
      fitText(cg, c.title || '', titleX, boxY + 35, colW - (titleX - x) - 18, { size: 16, minSize: 13.5, weight: 700, cls: hdCls + ' at-sans', maxLines: 1 });
      lines.forEach((ln, idx) => {
        const txt = typeof ln === 'string' ? ln : ln.text;
        const lCls = typeof ln === 'string' ? (idx === 0 ? 'at-ink' : 'at-ink2') : (ln.cls || 'at-ink2');
        const lW = typeof ln === 'string' ? (idx === 0 ? 600 : 500) : (ln.weight || 500);
        fitText(cg, txt, x + 22, boxY + 70 + idx * 32, colW - 44, { size: 15, minSize: 12.5, weight: lW, cls: lCls + ' at-sans', maxLines: 2, lineHeight: 1.24 });
      });
      if (c.mark !== undefined) tw(cg, { o: 1, y: 0 }, c.mark, 0.5, out);
      cy = boxY + boxH + 24;
    };

    const drawRows = (rows) => {
      if (!rows || !rows.length) return;
      const avail = (spec.callout && !spec.calloutFirst ? 440 : 600) - cy;
      const step = Math.min(94, Math.max(66, Math.floor(avail / rows.length)));
      rows.forEach((r, idx) => {
        const ry = cy + idx * step;
        let rx = x;
        if (r.icon) {
          icon(g, r.icon, x + 14, ry + 6, r.iconCls || 'at-ink2-stroke');
          rx = x + 42;
        }
        fitText(g, r.title, rx, ry + 2, colW - (rx - x), { size: 16.5, minSize: 14, weight: 700, cls: (r.cls || 'at-ink') + ' at-sans', maxLines: 1 });
        if (r.desc) {
          fitText(g, r.desc, rx, ry + 28, colW - (rx - x), { size: 14.5, minSize: 12.5, weight: 500, cls: 'at-ink2 at-sans', maxLines: 2, lineHeight: 1.24 });
        }
        if (idx < rows.length - 1) rule(g, rx, ry + step - 18, x + colW, ry + step - 18, 1);
      });
      cy += rows.length * step + 10;
    };

    if (spec.calloutFirst) {
      drawCallout(spec.callout);
      drawRows(spec.rows);
    } else {
      drawRows(spec.rows);
      drawCallout(spec.callout);
    }

    if (spec.footer) {
      fitText(g, spec.footer.text, x, 648, colW, { size: 15, minSize: 12.5, weight: 600, cls: (spec.footer.cls || 'at-accent') + ' at-sans', maxLines: 2 });
    }
    return g;
  }

  function twoCol(p, { left, right, splitMark, dimLeft = true, leftMark } = {}) {
    const leftG = renderCol(p, 86, 656, left || {});
    if (leftMark !== undefined) {
      put(leftG, { o: 0, x: -12 });
      tw(leftG, { o: 1, x: 0 }, leftMark, 0.5, out);
    }
    rule(p, 784, 150, 784, 662, 1);
    const rightG = renderCol(p, 824, 690, right || {});
    if (splitMark !== undefined) {
      put(rightG, { o: 0, x: 12 });
      tw(rightG, { o: 1, x: 0 }, splitMark, 0.55, out);
      if (dimLeft) tw(leftG, { o: 0.34 }, splitMark, 0.45, out);
    }
    return { leftG, rightG };
  }

  function table(p, { headers = ['Classe', 'Effet clinique', 'Efficacité', 'Place'], rows = [], topY = 162 } = {}) {
    const g = G(p);
    const hasBar = rows.some(r => typeof r.pct === 'number');
    text(g, headers[0] || '', { x: 86, y: topY, 'font-size': 13.5, 'font-weight': 700, cls: 'at-ink3 at-sans' });
    text(g, headers[1] || '', { x: 420, y: topY, 'font-size': 13.5, 'font-weight': 700, cls: 'at-ink3 at-sans' });
    if (hasBar && headers[2]) text(g, headers[2], { x: 1120, y: topY, 'font-size': 13.5, 'font-weight': 700, cls: 'at-ink3 at-sans' });
    const lastH = hasBar ? (headers[3] || '') : (headers[2] || '');
    if (lastH) text(g, lastH, { x: 1514, y: topY, 'font-size': 13.5, 'font-weight': 700, 'text-anchor': 'end', cls: 'at-ink3 at-sans' });
    rule(g, 86, topY + 12, 1514, topY + 12, 1);

    const step = rows.length <= 4 ? 62 : 52;
    rows.forEach((r, i) => {
      const y = topY + 54 + i * step;
      if (r.highlight) {
        mk('rect', { x: 76, y: y - 28, width: 1448, height: step - 12, rx: 10, class: 'at-good-box', 'stroke-width': 1.1 }, g);
      }
      fitText(g, r.name, 92, y, 314, { size: 16, minSize: 13.5, weight: 700, cls: (r.highlight ? 'at-good' : 'at-ink') + ' at-sans', maxLines: 1 });
      fitText(g, r.desc, 420, y, hasBar ? 680 : 860, { size: 15, minSize: 12.5, weight: 500, cls: (r.highlight ? 'at-ink' : 'at-ink2') + ' at-sans', maxLines: 1 });
      if (hasBar && typeof r.pct === 'number') {
        mk('rect', { x: 1120, y: y - 10, width: 160, height: 8, rx: 4, class: 'at-surface2' }, g);
        mk('rect', { x: 1120, y: y - 10, width: Math.max(8, 1.6 * r.pct).toFixed(1), height: 8, rx: 4, class: r.highlight ? 'at-good-fill' : 'at-surface2', fill: r.highlight ? undefined : 'rgba(244,241,234,0.34)' }, g);
      }
      if (r.tag) {
        fitText(g, r.tag, 1504, y, 220, { size: 14.5, minSize: 12, weight: 600, anchor: 'end', cls: (r.highlight ? 'at-good' : 'at-ink2') + ' at-sans', maxLines: 1 });
      }
      if (!r.highlight && i < rows.length - 1) rule(g, 86, y + Math.round(step * 0.42), 1514, y + Math.round(step * 0.42), 0.8);
    });
    return g;
  }

  function steps(p, { y = 458, title, items = [], note, noteCls = 'at-warn' } = {}) {
    const g = G(p);
    if (title) {
      fitText(g, title, 86, y, 1428, { size: 20, minSize: 16, weight: 700, cls: 'at-ink at-display', maxLines: 1 });
    }
    const n = Math.max(1, items.length);
    const colW = 1428 / n;
    items.forEach((st, i) => {
      const x = 86 + i * colW;
      text(g, String(st.num ?? i + 1), { x, y: y + 62, 'font-size': 30, 'font-weight': 700, cls: 'at-accent at-display' });
      fitText(g, st.title, x + 34, y + 57, colW - 56, { size: 16.5, minSize: 14, weight: 700, cls: 'at-ink at-sans', maxLines: 1 });
      fitText(g, st.desc, x, y + 92, colW - 26, { size: 14.5, minSize: 12.5, weight: 500, cls: 'at-ink2 at-sans', maxLines: 2, lineHeight: 1.26 });
      if (i < n - 1) rule(g, x + colW - 16, y + 32, x + colW - 16, y + 114, 1);
    });
    if (note) {
      fitText(g, note, 86, y + 168, 1428, { size: 15, minSize: 13, weight: 600, cls: noteCls + ' at-sans', maxLines: 1 });
    }
    return g;
  }

  function summary2x2(p, { title, subtitle, cards = [], recapMark, endMark, statsText } = {}) {
    mood('action', `Synthèse · Chapitre ${CHAPTER.label ?? CHAPTER.number}`);
    header(p, title || `Synthèse réflexe · Chapitre ${CHAPTER.label ?? CHAPTER.number}`, subtitle || 'Quatre automatismes essentiels pour l’examen BEPC');
    rule(p, 784, 152, 784, 624, 1);
    rule(p, 86, 388, 1514, 388, 1);

    const coords = [[86, 184], [824, 184], [86, 436], [824, 436]];
    cards.slice(0, 4).forEach(([hd, l1, l2], i) => {
      const [x, y] = coords[i];
      const g = G(p, { o: 0, y: 12 });
      fitText(g, hd, x, y, 668, { size: 20.5, minSize: 16, weight: 700, cls: 'at-ink at-display', maxLines: 1 });
      fitText(g, l1, x, y + 38, 668, { size: 15.5, minSize: 13, weight: 600, cls: 'at-ink2 at-sans', maxLines: 2, lineHeight: 1.28 });
      if (l2) fitText(g, l2, x, y + 86, 668, { size: 14.5, minSize: 12.5, weight: 500, cls: 'at-ink3 at-sans', maxLines: 2, lineHeight: 1.28 });
      const tStart = typeof recapMark === 'function' ? recapMark(i * 0.45) : (recapMark ?? 0.2) + i * 0.45;
      tw(g, { o: 1, y: 0 }, tStart, 0.45, out);
    });

    const stats = typeof pebcBankStats === 'function' ? pebcBankStats() : { answered: 0, total: 0, correct: 0 };
    const line = statsText || `Annales BEPC complétées dans cette leçon : ${stats.answered} / ${stats.total} (1er essai : ${stats.correct} exactes)`;
    const foot = caption(p, line, 'at-good');
    if (endMark !== undefined) show(foot, endMark);
    else put(foot, { o: 1 });
  }

  return {
    REDUCED_MOTION,
    mood,
    moodTrack,
    text,
    fitText,
    rule,
    icon,
    header,
    caption,
    intro,
    blanksStage,
    twoCol,
    table,
    steps,
    summary2x2,
  };
})();
window.AT = AT;
