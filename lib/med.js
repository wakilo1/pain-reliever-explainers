// PEBC Medical SVG Primitives — Reusable across all 139 chapter lessons (load after engine.js).
// Designed for the 1600×900 dark chalkboard stage (#182320) with crisp vector strokes, subtle depth, and tweenable parts.
'use strict';

const MED = {
  accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#f06565',
  chalk: '#ece8dc',
  dim: '#9aaba3',
  faint: '#5d7068',
  panel: '#202e2a',
  panel2: '#253530',
  edge: '#354a43',
  red: '#f06565',
  redDark: '#993333',
  blue: '#86c9e8',
  green: '#8fd6b0',
  amber: '#f0b45a',
  purple: '#bba8ee',
  pink: '#e8a0c8',
};

// Clean chalkboard card panel with optional header & accent bar.
function medPanel(p, x, y, w, h, { title = '', accent = MED.accent, fill = MED.panel, o = 1 } = {}) {
  const g = G(p, { x, y, o });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 18, fill, stroke: MED.edge, 'stroke-width': 2 }, g);
  if (accent) mk('rect', { x: 0, y: 18, width: 6, height: h - 36, rx: 3, fill: accent }, g);
  if (title) {
    T(g, title, { x: 24, y: 38, size: 22, weight: 700, fill: accent || MED.chalk });
    path(g, `M22 52H${w - 22}`, { stroke: MED.edge, 'stroke-width': 1.5 });
  }
  return g;
}

// Visually distinct Exam Point badge (always same place/style across all 139 chapters).
function medExamBadge(p, x, y, text = "★ POINT D'EXAMEN BEPC", { o = 0 } = {}) {
  const g = G(p, { x, y, o });
  const w = uiW(text, 20) + 34;
  mk('rect', { x: 0, y: 0, width: w, height: 38, rx: 19, fill: '#332815', stroke: MED.amber, 'stroke-width': 2 }, g);
  T(g, text, { x: 17, y: 26, size: 20, weight: 700, fill: MED.amber });
  return g;
}

// Visually distinct 2025 Guideline Update alert banner.
function medAlert2025(p, x, y, w, line1, line2 = '', { o = 0 } = {}) {
  const g = G(p, { x, y, o });
  const h = line2 ? 84 : 56;
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#1c2a3a', stroke: MED.blue, 'stroke-width': 2 }, g);
  mk('rect', { x: 0, y: 10, width: 6, height: h - 20, rx: 3, fill: MED.blue }, g);
  T(g, '⚠ MISE À JOUR 2025 · ' + line1, { x: 20, y: 34, size: 21, weight: 700, fill: MED.blue });
  if (line2) T(g, line2, { x: 20, y: 66, size: 20, weight: 500, fill: MED.chalk });
  return g;
}

// Pill / drug class badge with optional target arrow or icon.
function medDrugPill(p, x, y, label, sub = '', { color = MED.accent, w = 240, o = 1 } = {}) {
  const g = G(p, { x, y, o });
  const h = sub ? 66 : 44;
  mk('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 14, fill: MED.panel2, stroke: color, 'stroke-width': 2.5 }, g);
  T(g, label, { x: 0, y: sub ? -4 : 8, size: 23, weight: 700, fill: MED.chalk, anchor: 'middle' });
  if (sub) T(g, sub, { x: 0, y: 21, size: 17, weight: 500, fill: color, anchor: 'middle' });
  return g;
}

// Stylized anatomical Heart (centred at 0,0) with g._pulse for beating animation.
function medHeart(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  const pulse = G(g);
  // Aorta arch
  path(pulse, 'M-10 -46 C-10 -78, 28 -78, 28 -44', { stroke: MED.red, 'stroke-width': 16, 'stroke-linecap': 'round', fill: 'none' });
  path(pulse, 'M-10 -46 C-10 -78, 28 -78, 28 -44', { stroke: '#ffb3b3', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', opacity: .45 });
  // Heart body
  path(pulse, 'M0 58 C-46 28, -62 -10, -44 -36 C-28 -58, -4 -48, 0 -28 C4 -48, 28 -58, 44 -36 C62 -10, 46 28, 0 58 Z',
    { fill: '#b83b3b', stroke: '#f58b8b', 'stroke-width': 3 });
  // Highlight
  path(pulse, 'M-30 -24 C-36 -10, -32 10, -14 28', { stroke: '#ffcccc', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .35, fill: 'none' });
  g._pulse = pulse;
  return g;
}

// Cross-section Blood Vessel (horizontal) with adjustable lumen (constricted vs dilated).
function medVessel(p, { x = 0, y = 0, w = 220, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  const hw = w / 2;
  mk('rect', { x: -hw, y: -34, width: w, height: 68, rx: 12, fill: '#4a2026', stroke: '#e06b6b', 'stroke-width': 2.5 }, g);
  g._lumen = mk('rect', { x: -hw + 4, y: -18, width: w - 8, height: 36, rx: 8, fill: '#992b33' }, g);
  // Flowing RBC dots
  g._rbcs = [-60, -20, 20, 60].map(rx => mk('ellipse', { cx: rx, cy: 0, rx: 10, ry: 6, fill: '#ff7b7b', opacity: .85 }, g));
  return g;
}

// Stylized Kidney + Nephron/Glomerulus (for RAAS & Triple Whammy!).
function medKidney(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  // Bean silhouette
  path(g, 'M-18 -56 C-52 -56, -64 -18, -58 18 C-52 54, -22 64, 4 56 C22 50, 20 28, 12 16 C4 4, 4 -6, 12 -18 C20 -30, 18 -56, -18 -56 Z',
    { fill: '#6e323c', stroke: '#e08a94', 'stroke-width': 3 });
  // Glomerulus capillary tuft inside
  mk('circle', { cx: -22, cy: 0, r: 16, fill: '#9c414d', stroke: '#f5b5bc', 'stroke-width': 2 }, g);
  // Afferent (top-right in) & Efferent (bottom-right out) arterioles
  g._aff = path(g, 'M44 -20 L-8 -8', { stroke: MED.amber, 'stroke-width': 7, 'stroke-linecap': 'round' });
  g._eff = path(g, 'M-8 8 L44 20', { stroke: MED.blue, 'stroke-width': 7, 'stroke-linecap': 'round' });
  return g;
}

// Stylized Brain (for Stroke / AVC).
function medBrain(p, { x = 0, y = 0, s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  path(g, 'M-44 10 C-62 4, -62 -28, -40 -40 C-30 -62, 6 -64, 24 -48 C48 -50, 62 -26, 52 -4 C60 18, 40 40, 16 34 C4 42, -26 40, -34 26 C-44 24, -48 16, -44 10 Z',
    { fill: '#473c59', stroke: MED.purple, 'stroke-width': 3 });
  path(g, 'M-24 -26 C-8 -18, 8 -28, 22 -18 M-28 4 C-10 12, 10 -2, 26 8 M0 -46 V28',
    { stroke: '#c8b8eb', 'stroke-width': 2.5, fill: 'none', opacity: .55 });
  g._strokeSpot = mk('circle', { cx: 18, cy: -14, r: 12, fill: MED.red, opacity: 0 }, g);
  return g;
}

// Digital MPAC-OS Blood Pressure Monitor (shows systolic / diastolic cleanly).
function medMonitor(p, { x = 0, y = 0, sys = '130', dia = '80', s = 1, o = 1 } = {}) {
  const g = G(p, { x, y, s, o });
  mk('rect', { x: -85, y: -62, width: 170, height: 124, rx: 16, fill: '#263631', stroke: MED.edge, 'stroke-width': 3 }, g);
  mk('rect', { x: -69, y: -46, width: 138, height: 74, rx: 8, fill: '#101a17', stroke: '#3a5047', 'stroke-width': 1.5 }, g);
  g._sys = T(g, sys, { x: -8, y: -8, size: 34, weight: 800, fill: MED.chalk, anchor: 'end' });
  T(g, '/', { x: 0, y: -8, size: 30, weight: 600, fill: MED.dim, anchor: 'middle' });
  g._dia = T(g, dia, { x: 8, y: -8, size: 34, weight: 800, fill: MED.chalk, anchor: 'start' });
  T(g, 'mmHg · MPAC-OS', { x: 0, y: 18, size: 13, weight: 600, fill: MED.dim, anchor: 'middle' });
  mk('circle', { cx: 0, cy: 44, r: 9, fill: MED.accent }, g);
  return g;
}
