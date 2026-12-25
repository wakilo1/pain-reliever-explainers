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
function medPill(p, { x = 0, y = 0, label = '', color = MED.accent, size = 21, o = 1 } = {}) {
  const g = G(p, { x, y, o });
  const body = mk('rect', { x: -75, y: -23, width: 150, height: 46, rx: 23, fill: MED.pillBg, stroke: color, 'stroke-width': 3 }, g);
  const cap = mk('rect', { x: -73, y: -21, width: 14, height: 42, rx: 7, fill: color }, g);
  const t = T(g, label, { x: 6, y: 7, size, weight: 700, fill: MED.chalk, anchor: 'middle' });
  const realW = medMeasureText(t, size);
  const w = Math.max(130, Math.ceil(realW + 52));
  body.setAttribute('x', -w / 2);
  body.setAttribute('width', w);
  cap.setAttribute('x', -w / 2 + 2);
  g._w = w;
  g._rect = body;
  g._text = t;
  return g;
}
