// render.js — paints the whole room on one canvas, every frame.
// A clockmaker's study at night, seen in a single frame: moonlit window,
// bookshelf, grandfather clock stopped at 7:24, oil lamp on the desk,
// a painting of a moonlit ferry, an iron safe with a keypad, and the
// door on the right wearing all three of its locks. Everything is drawn
// with vector shapes and seeded pseudo-random detail — no image assets,
// so the room looks identical on every load.

import {
  W, H, ITEMS, ITEM_ORDER, HOTSPOTS, HUD_BUTTONS, INVENTORY, inventorySlot,
  PANELS, closeButton, keypadKeys, dialWheels, TITLE_START, WIN_AGAIN, inside,
} from './layout.js';

// Deterministic detail: stars, book spines and floor grain never change.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const rng = seeded(724);
const STARS = Array.from({ length: 90 }, () => ({ x: rng(), y: rng(), r: 0.6 + rng() * 1.5, tw: rng() * 6.28 }));
const BOOK_COLORS = ['#7a3b2e', '#2e5a6b', '#6b5a2e', '#4a2e5a', '#2e6b46', '#8a6a3b', '#5a2e3b', '#33506e', '#71563a', '#3f6b5a'];
const SHELVES = [];
for (let shelf = 0; shelf < 4; shelf++) {
  const books = [];
  let x = 0;
  while (x < 140) {
    const w = 9 + rng() * 13;
    books.push({ x, w, h: 52 + rng() * 26, c: BOOK_COLORS[Math.floor(rng() * BOOK_COLORS.length)], lean: rng() < 0.08 ? 0.12 : 0 });
    x += w + 1.5;
  }
  SHELVES.push(books);
}
const DUST = Array.from({ length: 46 }, () => ({ x: rng(), y: rng(), r: 0.8 + rng() * 1.8, ph: rng() * 6.28, sp: 0.12 + rng() * 0.3 }));

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, style) { rr(ctx, x, y, w, h, r); ctx.fillStyle = style; ctx.fill(); }
function line(ctx, x1, y1, x2, y2, style, width = 1) {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function text(ctx, str, x, y, { font = `16px ${SANS}`, color = '#f3e5c8', align = 'center', baseline = 'middle' } = {}) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}
function woodPanel(ctx, x, y, w, h, base, dark, light) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, light); g.addColorStop(0.12, base); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// ---------------------------------------------------------------- room shell
function drawRoom(ctx, state, t) {
  // Back wall with damask stripes and wainscot.
  const wall = ctx.createLinearGradient(0, 0, 0, 540);
  wall.addColorStop(0, '#4b3626'); wall.addColorStop(0.7, '#3d2b1e'); wall.addColorStop(1, '#33241a');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, 545);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, 470); ctx.clip();
  for (let x = 24; x < W; x += 64) {
    ctx.fillStyle = 'rgba(255,214,150,0.045)';
    ctx.fillRect(x, 0, 26, 470);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(x + 26, 0, 3, 470);
  }
  // Diamond damask dots.
  ctx.fillStyle = 'rgba(240,200,140,0.07)';
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 20; col++) {
      const x = 44 + col * 64 + (row % 2) * 32;
      const y = 52 + row * 62;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
  }
  ctx.restore();
  // Picture rail + wainscot.
  ctx.fillStyle = '#2a1c11'; ctx.fillRect(0, 66, W, 5);
  ctx.fillStyle = 'rgba(255,220,170,0.18)'; ctx.fillRect(0, 71, W, 2);
  const wains = ctx.createLinearGradient(0, 470, 0, 545);
  wains.addColorStop(0, '#4a3018'); wains.addColorStop(1, '#2e1d0e');
  ctx.fillStyle = wains; ctx.fillRect(0, 470, W, 75);
  ctx.fillStyle = '#5d3f20'; ctx.fillRect(0, 466, W, 6);
  for (let x = 36; x < W - 60; x += 118) {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    ctx.strokeRect(x, 482, 92, 50);
    ctx.strokeStyle = 'rgba(255,214,150,0.10)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, 486, 84, 42);
  }
  // Floor: planks converging toward the back wall.
  const floor = ctx.createLinearGradient(0, 545, 0, H);
  floor.addColorStop(0, '#3a2716'); floor.addColorStop(1, '#241608');
  ctx.fillStyle = floor; ctx.fillRect(0, 545, W, H - 545);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  for (let i = -6; i <= 14; i++) {
    line(ctx, 640 + i * 74, 545, 640 + i * 132, H, 'rgba(0,0,0,0.45)', 2);
  }
  for (let i = 0; i < 4; i++) {
    const y = 566 + i * i * 7 + i * 26;
    line(ctx, 0, y, W, y, 'rgba(0,0,0,0.35)', 2);
    line(ctx, 0, y + 2, W, y + 2, 'rgba(255,200,140,0.06)', 1);
  }
  ctx.fillStyle = '#1d1208'; ctx.fillRect(0, 540, W, 6);
  drawRug(ctx);
  // Warm pools of light: lamp (left) and a soft centre glow.
  if (state.lampOn) {
    const flicker = 0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 3.7 + 1.3);
    const g = ctx.createRadialGradient(192, 410, 10, 192, 410, 430 * flicker);
    g.addColorStop(0, 'rgba(255,196,96,0.42)');
    g.addColorStop(0.45, 'rgba(255,170,70,0.16)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 760, H);
  }
  const moon = ctx.createRadialGradient(255, 200, 20, 255, 200, 380);
  moon.addColorStop(0, 'rgba(150,180,230,0.20)');
  moon.addColorStop(1, 'rgba(150,180,230,0)');
  ctx.fillStyle = moon; ctx.fillRect(0, 0, 700, 560);
  // A slanted moonbeam shaft from the window across the floorboards,
  // breathing very slowly so the still room feels alive.
  const beamA = 0.10 + 0.025 * Math.sin(t * 0.45);
  const beam = ctx.createLinearGradient(180, 120, 620, 640);
  beam.addColorStop(0, `rgba(190,212,248,${beamA.toFixed(3)})`);
  beam.addColorStop(1, 'rgba(190,212,248,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(196, 110); ctx.lineTo(344, 110);
  ctx.lineTo(668, 640); ctx.lineTo(408, 640);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(200,220,252,${(beamA * 0.55).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(238, 110); ctx.lineTo(300, 110);
  ctx.lineTo(586, 640); ctx.lineTo(492, 640);
  ctx.closePath(); ctx.fill();
  // Vignette.
  const v = ctx.createRadialGradient(640, 350, 380, 640, 360, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,4,2,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function drawRug(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(452, 552); ctx.lineTo(912, 552); ctx.lineTo(968, 642); ctx.lineTo(396, 642);
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#5e2430'; ctx.fillRect(380, 545, 610, 110);
  ctx.fillStyle = '#6e2b39'; ctx.fillRect(420, 560, 530, 74);
  ctx.strokeStyle = '#c9a35c'; ctx.lineWidth = 3;
  ctx.strokeRect(436, 566, 498, 62);
  ctx.strokeStyle = 'rgba(201,163,92,0.55)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const x = 478 + i * 54;
    ctx.save(); ctx.translate(x, 597); ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-13, -13, 26, 26); ctx.restore();
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(x, 597, 3, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // Fringe.
  ctx.strokeStyle = 'rgba(220,190,140,0.5)'; ctx.lineWidth = 2;
  for (let x = 404; x < 962; x += 12) line(ctx, x, 642, x - 4, 652, 'rgba(220,190,140,0.45)', 2);
}

// ------------------------------------------------------------------- window
function drawWindow(ctx, t) {
  const x = 152, y = 96, w = 206, h = 244;
  // Night sky.
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#0d1830'); sky.addColorStop(0.65, '#16264a'); sky.addColorStop(1, '#24365e');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (const s of STARS) {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.9 + s.tw));
    ctx.fillStyle = `rgba(235,242,255,${(a * 0.9).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x + s.x * w, y + s.y * h * 0.8, s.r, 0, 6.29); ctx.fill();
  }
  // The moon, high and clear — the room's plain-sight clue.
  const mg = ctx.createRadialGradient(x + 148, y + 62, 8, x + 148, y + 62, 74);
  mg.addColorStop(0, 'rgba(240,246,255,0.85)'); mg.addColorStop(0.35, 'rgba(200,218,250,0.28)'); mg.addColorStop(1, 'rgba(200,218,250,0)');
  ctx.fillStyle = mg; ctx.fillRect(x + 60, y - 10, 180, 160);
  ctx.fillStyle = '#eef3fd';
  ctx.beginPath(); ctx.arc(x + 148, y + 62, 27, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(180,196,224,0.55)';
  [[-9, -6, 6], [8, 10, 4.5], [12, -12, 3.6], [-14, 12, 3.2]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(x + 148 + dx, y + 62 + dy, r, 0, 6.29); ctx.fill();
  });
  // Rooftops and chimneys.
  ctx.fillStyle = '#0a1224';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + 196); ctx.lineTo(x + 44, y + 168); ctx.lineTo(x + 88, y + 196);
  ctx.lineTo(x + 88, y + 206); ctx.lineTo(x + 132, y + 182); ctx.lineTo(x + 176, y + 206);
  ctx.lineTo(x + w, y + 190); ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x + 58, y + 146, 12, 30);
  ctx.fillRect(x + 158, y + 162, 11, 26);
  // Lit windows across the street.
  ctx.fillStyle = 'rgba(255,196,96,0.9)';
  [[26, 212], [104, 218], [150, 222], [186, 208]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 7, 9));
  ctx.restore();
  // Frame and muntins.
  ctx.strokeStyle = '#241407'; ctx.lineWidth = 10; ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
  ctx.strokeStyle = '#4a2f16'; ctx.lineWidth = 4; ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  line(ctx, x + w / 2, y, x + w / 2, y + h, '#3a2410', 6);
  line(ctx, x, y + h / 3, x + w, y + h / 3, '#3a2410', 5);
  line(ctx, x, y + (2 * h) / 3, x + w, y + (2 * h) / 3, '#3a2410', 5);
  // Curtains.
  for (const side of [0, 1]) {
    const cx = side ? x + w + 4 : x - 4;
    const dir = side ? 1 : -1;
    const cg = ctx.createLinearGradient(cx, 0, cx + dir * 44, 0);
    cg.addColorStop(0, '#5e2430'); cg.addColorStop(0.5, '#7c3040'); cg.addColorStop(1, '#481a24');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(cx, y - 16);
    ctx.quadraticCurveTo(cx + dir * 46, y + 60, cx + dir * 30, y + 170);
    ctx.quadraticCurveTo(cx + dir * 44, y + 236, cx + dir * 36, y + h + 26);
    ctx.lineTo(cx - dir * 6, y + h + 26);
    ctx.quadraticCurveTo(cx - dir * 2, y + 130, cx, y - 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * i * 10, y - 8);
      ctx.quadraticCurveTo(cx + dir * (10 + i * 8), y + 140, cx + dir * (6 + i * 8), y + h + 18);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(cx + dir * 26, y + 196, 6, 0, 6.29); ctx.fill();
  }
  line(ctx, x - 34, y - 18, x + w + 34, y - 18, '#8a6a3b', 5);
  ctx.fillStyle = '#c9a35c';
  ctx.beginPath(); ctx.arc(x - 38, y - 18, 7, 0, 6.29); ctx.arc(x + w + 38, y - 18, 7, 0, 6.29); ctx.fill();
  // Sill with a small potted plant.
  woodPanel(ctx, x - 16, y + h + 6, w + 32, 12, '#4a3018', '#2e1d0e', '#65451f');
  ctx.fillStyle = '#8a4a30';
  ctx.beginPath();
  ctx.moveTo(x + 22, y + h + 6); ctx.lineTo(x + 27, y + h - 16); ctx.lineTo(x + 51, y + h - 16); ctx.lineTo(x + 56, y + h + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3f6b46'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.34;
    ctx.beginPath();
    ctx.moveTo(x + 39, y + h - 16);
    ctx.quadraticCurveTo(x + 39 + Math.cos(a) * 16, y + h - 16 + Math.sin(a) * 20,
      x + 39 + Math.cos(a) * 26, y + h - 16 + Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

// ---------------------------------------------------------------- bookshelf
function drawBookshelf(ctx) {
  const x = 396, y = 116, w = 160, h = 386;
  woodPanel(ctx, x - 8, y - 10, w + 16, h + 16, '#3d2812', '#241608', '#553818');
  ctx.fillStyle = '#1c1108'; ctx.fillRect(x, y, w, h);
  for (let shelf = 0; shelf < 4; shelf++) {
    const sy = y + 8 + shelf * 94;
    for (const b of SHELVES[shelf]) {
      ctx.save();
      ctx.translate(x + 8 + b.x + b.w / 2, sy + 80);
      ctx.rotate(b.lean);
      const g = ctx.createLinearGradient(-b.w / 2, 0, b.w / 2, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.3, b.c); g.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = g;
      ctx.fillRect(-b.w / 2, -b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(230,200,140,0.65)';
      ctx.fillRect(-b.w / 2 + 1.5, -b.h + 7, b.w - 3, 2);
      ctx.fillRect(-b.w / 2 + 1.5, -13, b.w - 3, 2);
      ctx.restore();
    }
    woodPanel(ctx, x - 2, sy + 80, w + 4, 9, '#4a3018', '#2e1d0e', '#65451f');
  }
  // A brass hourglass and a leaning stack on top.
  ctx.fillStyle = '#c9a35c';
  ctx.fillRect(x + 18, y - 34, 30, 5); ctx.fillRect(x + 18, y - 12, 30, 5);
  ctx.fillStyle = 'rgba(200,225,245,0.5)';
  ctx.beginPath();
  ctx.moveTo(x + 21, y - 29); ctx.lineTo(x + 45, y - 29); ctx.lineTo(x + 36, y - 19);
  ctx.lineTo(x + 45, y - 12); ctx.lineTo(x + 21, y - 12); ctx.lineTo(x + 30, y - 19);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8d9ae';
  ctx.beginPath(); ctx.moveTo(x + 27, y - 27); ctx.lineTo(x + 39, y - 27); ctx.lineTo(x + 33, y - 20); ctx.closePath(); ctx.fill();
  ['#7a3b2e', '#2e5a6b', '#6b5a2e'].forEach((c, i) => {
    ctx.fillStyle = c; ctx.fillRect(x + 96 + i * 3, y - 22 - i * 11, 52 - i * 6, 10);
    ctx.fillStyle = 'rgba(240,225,190,0.8)'; ctx.fillRect(x + 98 + i * 3, y - 20 - i * 11, 48 - i * 6, 2);
  });
}

// -------------------------------------------------------------------- clock
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
function drawClockFace(ctx, cx, cy, r, { numerals = true } = {}) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
  g.addColorStop(0, '#f7ecd2'); g.addColorStop(0.8, '#ecd9ae'); g.addColorStop(1, '#d9bd84');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,64,32,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    line(ctx,
      cx + Math.sin(a) * r * (big ? 0.86 : 0.9), cy - Math.cos(a) * r * (big ? 0.86 : 0.9),
      cx + Math.sin(a) * r * 0.95, cy - Math.cos(a) * r * 0.95,
      '#5a4020', big ? Math.max(2, r * 0.035) : 1);
  }
  if (numerals) {
    ROMAN.forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2;
      const hot = n === 'VII' || n === 'IIII';
      text(ctx, n, cx + Math.sin(a) * r * 0.68, cy - Math.cos(a) * r * 0.68, {
        font: `bold ${Math.round(r * (n.length > 3 ? 0.19 : 0.24))}px ${SERIF}`,
        color: hot ? '#8a2e1e' : '#3d2b14',
      });
    });
  }
  // Hands stopped at 7:24 — hour hand just past VII, minute hand on IIII.
  const hourA = ((7 + 24 / 60) / 12) * Math.PI * 2;
  const minA = (24 / 60) * Math.PI * 2;
  ctx.lineCap = 'round';
  line(ctx, cx, cy, cx + Math.sin(hourA) * r * 0.48, cy - Math.cos(hourA) * r * 0.48, '#2a1c0c', Math.max(3, r * 0.07));
  line(ctx, cx, cy, cx + Math.sin(minA) * r * 0.72, cy - Math.cos(minA) * r * 0.72, '#2a1c0c', Math.max(2, r * 0.045));
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#8a2e1e';
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, r * 0.07), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c9a35c';
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.5, r * 0.03), 0, 6.29); ctx.fill();
}

function drawClock(ctx, state, t) {
  const x = 588, y = 70, w = 116, h = 452;
  // Case with arched bonnet and finials.
  woodPanel(ctx, x, y + 26, w, h - 26, '#4a2c14', '#2a180a', '#65401c');
  ctx.fillStyle = '#55341a';
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 44);
  ctx.quadraticCurveTo(x + w / 2, y - 26, x + w + 6, y + 44);
  ctx.lineTo(x + w + 6, y + 58); ctx.lineTo(x - 6, y + 58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  for (const fx of [x + 4, x + w / 2, x + w - 4]) {
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(fx, y - (fx === x + w / 2 ? 16 : 2), 6, 0, 6.29); ctx.fill();
    ctx.fillRect(fx - 2, y - (fx === x + w / 2 ? 12 : 0), 4, 10);
  }
  // Glazed door over the face.
  ctx.fillStyle = '#2a180a'; ctx.fillRect(x + 8, y + 46, w - 16, 128);
  drawClockFace(ctx, x + w / 2, y + 110, 54);
  ctx.fillStyle = 'rgba(220,235,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 168); ctx.lineTo(x + 52, y + 52); ctx.lineTo(x + 74, y + 52); ctx.lineTo(x + 40, y + 168);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#1d1106'; ctx.lineWidth = 3; ctx.strokeRect(x + 8, y + 46, w - 16, 128);
  // Waist: pendulum behind glass; the case door opens with the brass key.
  const px = x + 16, py = y + 190, pw = w - 32, ph = 196;
  ctx.fillStyle = '#170d05'; ctx.fillRect(px, py, pw, ph);
  const swing = Math.sin(t * 2.1) * 0.32;
  const bobX = x + w / 2 + Math.sin(swing) * 118;
  const bobY = py + 26 + Math.cos(swing) * 118;
  line(ctx, x + w / 2, py + 26, bobX, bobY, '#a8823f', 3);
  const bg = ctx.createRadialGradient(bobX - 6, bobY - 6, 3, bobX, bobY, 21);
  bg.addColorStop(0, '#f0d48a'); bg.addColorStop(1, '#9a742f');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(bobX, bobY, 20, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6e521f'; ctx.lineWidth = 2; ctx.stroke();
  // Weights on chains.
  for (const wx of [px + 13, px + pw - 13]) {
    ctx.strokeStyle = 'rgba(200,170,110,0.6)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]); line(ctx, wx, py + 4, wx, py + 96, 'rgba(200,170,110,0.6)', 1.5);
    ctx.setLineDash([]);
    const wg = ctx.createLinearGradient(wx - 7, 0, wx + 7, 0);
    wg.addColorStop(0, '#6e521f'); wg.addColorStop(0.5, '#d9b45c'); wg.addColorStop(1, '#6e521f');
    ctx.fillStyle = wg; fillRR(ctx, wx - 7, py + 96, 14, 44, 6, wg);
  }
  if (state.flags.clock) {
    // Open case door swung to the left, note and screwdriver taken.
    ctx.save();
    ctx.translate(px, py);
    ctx.transform(0.42, 0.06, 0, 1, 0, 0);
    woodPanel(ctx, -pw, 0, pw, ph, '#4a2c14', '#2a180a', '#65401c');
    ctx.fillStyle = 'rgba(220,235,255,0.14)'; ctx.fillRect(-pw + 9, 10, pw - 18, ph - 20);
    ctx.strokeStyle = '#1d1106'; ctx.lineWidth = 3; ctx.strokeRect(-pw + 9, 10, pw - 18, ph - 20);
    ctx.restore();
    text(ctx, 'case open', x + w / 2, py + ph - 16, { font: `italic 13px ${SERIF}`, color: '#d9c491' });
  } else {
    ctx.fillStyle = 'rgba(220,235,255,0.08)'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#1d1106'; ctx.lineWidth = 3; ctx.strokeRect(px, py, pw, ph);
    // Little brass lock on the case door.
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(px + pw - 11, py + ph / 2, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2a180a';
    ctx.beginPath(); ctx.arc(px + pw - 11, py + ph / 2 - 2, 2.4, 0, 6.29); ctx.fill();
    ctx.fillRect(px + pw - 12.4, py + ph / 2 - 1, 2.8, 6);
  }
  // Plinth.
  woodPanel(ctx, x - 6, y + h - 34, w + 12, 34, '#3d2812', '#201306', '#553818');
  ctx.strokeStyle = 'rgba(201,163,92,0.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 12, y + h - 27, w - 24, 20);
  text(ctx, 'TEMPUS FUGIT', x + w / 2, y + h - 17, { font: `11px ${SERIF}`, color: '#c9a35c' });
}

// ----------------------------------------------------------------- painting
function drawPainting(ctx, t) {
  const x = 740, y = 100, w = 188, h = 160;
  // Gilt frame.
  const fg = ctx.createLinearGradient(x, y, x + w, y + h);
  fg.addColorStop(0, '#d9b45c'); fg.addColorStop(0.5, '#9a742f'); fg.addColorStop(1, '#c9a35c');
  ctx.fillStyle = fg; ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  ctx.strokeStyle = 'rgba(60,40,10,0.7)'; ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
  // The Night Ferry: a boat under a big moon — the dial word in plain sight.
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#101d3a'); sky.addColorStop(0.62, '#1d3358'); sky.addColorStop(0.63, '#14263f'); sky.addColorStop(1, '#0c1a2e');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let i = 0; i < 26; i++) {
    const s = STARS[i];
    ctx.fillStyle = 'rgba(235,242,255,0.75)';
    ctx.beginPath(); ctx.arc(x + s.x * w, y + s.y * h * 0.55, s.r * 0.8, 0, 6.29); ctx.fill();
  }
  const mg = ctx.createRadialGradient(x + 138, y + 44, 6, x + 138, y + 44, 62);
  mg.addColorStop(0, 'rgba(240,246,255,0.9)'); mg.addColorStop(1, 'rgba(200,218,250,0)');
  ctx.fillStyle = mg; ctx.fillRect(x + 70, y - 6, 130, 110);
  ctx.fillStyle = '#eef3fd';
  ctx.beginPath(); ctx.arc(x + 138, y + 44, 23, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(180,196,224,0.5)';
  [[-7, -4, 5], [7, 8, 3.6], [10, -10, 3]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(x + 138 + dx, y + 44 + dy, r, 0, 6.29); ctx.fill();
  });
  // Moonpath on the water.
  for (let i = 0; i < 9; i++) {
    const wy = y + 104 + i * 6.5;
    const ww = 16 + i * 5 + Math.sin(t * 1.4 + i * 1.7) * 5;
    ctx.fillStyle = `rgba(220,233,252,${(0.5 - i * 0.045).toFixed(3)})`;
    ctx.fillRect(x + 138 - ww / 2, wy, ww, 2.4);
  }
  // Ferry silhouette with a lantern.
  ctx.fillStyle = '#060d1a';
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 118); ctx.lineTo(x + 104, y + 118);
  ctx.lineTo(x + 92, y + 132); ctx.lineTo(x + 46, y + 132);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x + 66, y + 66, 3.4, 52);
  ctx.beginPath();
  ctx.moveTo(x + 70, y + 70); ctx.lineTo(x + 70, y + 112); ctx.lineTo(x + 96, y + 112);
  ctx.closePath();
  ctx.fillStyle = 'rgba(238,230,210,0.92)'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 66, y + 76); ctx.lineTo(x + 66, y + 112); ctx.lineTo(x + 46, y + 112);
  ctx.closePath();
  ctx.fillStyle = 'rgba(214,202,176,0.9)'; ctx.fill();
  const lg = ctx.createRadialGradient(x + 40, y + 108, 2, x + 40, y + 108, 26);
  lg.addColorStop(0, 'rgba(255,210,120,0.95)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lg; ctx.fillRect(x + 12, y + 80, 56, 56);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(x + 40, y + 108, 3.4, 0, 6.29); ctx.fill();
  ctx.restore();
  // Brass nameplate.
  fillRR(ctx, x + w / 2 - 62, y + h + 16, 124, 20, 3, '#8a6a3b');
  text(ctx, '\u201cTHE NIGHT FERRY\u201d', x + w / 2, y + h + 26, { font: `11px ${SERIF}`, color: '#241608' });
}

// --------------------------------------------------------------------- safe
function drawSafe(ctx, state) {
  const x = 756, y = 334, w = 156, h = 170;
  // Cabinet it stands on.
  woodPanel(ctx, x - 12, y + h, w + 24, 14, '#4a3018', '#2e1d0e', '#65451f');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 20, w * 0.62, 10, 0, 0, 6.29); ctx.fill();
  const body = ctx.createLinearGradient(x, y, x + w, y + h);
  body.addColorStop(0, '#4d545c'); body.addColorStop(0.5, '#394048'); body.addColorStop(1, '#262c33');
  fillRR(ctx, x, y, w, h, 10, body);
  ctx.strokeStyle = '#14181d'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 10); ctx.stroke();
  // Rivets.
  ctx.fillStyle = '#79828c';
  for (const [rx, ry] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14], [w / 2, 14], [w / 2, h - 14]]) {
    ctx.beginPath(); ctx.arc(x + rx, y + ry, 4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#aeb8c2';
    ctx.beginPath(); ctx.arc(x + rx - 1.2, y + ry - 1.2, 1.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#79828c';
  }
  if (state.flags.safe) {
    // Door swung open, dark interior, the iron key already taken.
    ctx.fillStyle = '#0d0f12'; fillRR(ctx, x + 16, y + 16, w - 32, h - 32, 6, '#0d0f12');
    ctx.fillStyle = 'rgba(255,210,130,0.13)'; fillRR(ctx, x + 16, y + 16, w - 32, 34, 6, 'rgba(255,210,130,0.13)');
    // Stacked coin rolls and a ledger left inside.
    for (let i = 0; i < 3; i++) {
      fillRR(ctx, x + 30 + i * 34, y + h - 52, 28, 16, 4, '#7a3b2e');
      ctx.fillStyle = '#e8d9ae'; ctx.fillRect(x + 30 + i * 34, y + h - 47, 28, 3);
    }
    ctx.fillStyle = '#2e5a6b'; ctx.fillRect(x + 26, y + 44, 52, 66);
    ctx.fillStyle = '#e8d9ae'; ctx.fillRect(x + 32, y + 50, 40, 54);
    text(ctx, 'LEDGER', x + 52, y + 66, { font: `bold 11px ${SERIF}`, color: '#5a4020' });
    ctx.strokeStyle = 'rgba(90,64,32,0.6)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) line(ctx, x + 38, y + 80 + i * 7, x + 66, y + 80 + i * 7, 'rgba(90,64,32,0.6)', 1);
    // Open door panel to the right.
    ctx.save();
    ctx.translate(x + w - 10, y + 10);
    ctx.transform(0.36, 0.05, 0, 1, 0, 0);
    fillRR(ctx, 0, 0, w - 24, h - 20, 8, '#454d56');
    ctx.strokeStyle = '#14181d'; ctx.lineWidth = 3; rr(ctx, 0, 0, w - 24, h - 20, 8); ctx.stroke();
    ctx.restore();
    text(ctx, 'SAFE OPEN', x + w / 2 - 6, y + 30, { font: `bold 13px ${SANS}`, color: '#9fd89a' });
  } else {
    // Closed door: keypad, display, handle wheel.
    fillRR(ctx, x + 14, y + 14, w - 28, h - 28, 8, '#31383f');
    ctx.strokeStyle = '#171c21'; ctx.lineWidth = 2; rr(ctx, x + 14, y + 14, w - 28, h - 28, 8); ctx.stroke();
    text(ctx, 'KEYPAD SAFE', x + w / 2, y + 32, { font: `bold 12px ${SANS}`, color: '#c8d2dc' });
    // Display showing entry dots.
    fillRR(ctx, x + 34, y + 44, w - 68, 26, 4, '#10161c');
    const entered = state.codeEntry.length;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < entered ? '#ffd678' : 'rgba(200,215,230,0.28)';
      ctx.beginPath(); ctx.arc(x + w / 2 - 27 + i * 18, y + 57, 5, 0, 6.29); ctx.fill();
    }
    // Mini keypad grid.
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const kx = x + 40 + c * 28;
        const ky = y + 80 + r * 17;
        fillRR(ctx, kx, ky, 22, 13, 3, '#20262d');
        ctx.fillStyle = 'rgba(230,240,250,0.75)';
        ctx.beginPath(); ctx.arc(kx + 11, ky + 6.5, 1.8, 0, 6.29); ctx.fill();
      }
    }
    // Handle wheel.
    ctx.strokeStyle = '#79828c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + w - 34, y + 108, 17, 0, 6.29); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      line(ctx, x + w - 34, y + 108, x + w - 34 + Math.cos(a) * 17, y + 108 + Math.sin(a) * 17, '#79828c', 4);
    }
    ctx.fillStyle = '#aeb8c2';
    ctx.beginPath(); ctx.arc(x + w - 34, y + 108, 5, 0, 6.29); ctx.fill();
  }
}

// ---------------------------------------------------------------- desk+lamp
function drawLamp(ctx, state, t) {
  const x = 192, baseY = 470;
  // Brass oil lamp with glass chimney.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, baseY + 4, 42, 8, 0, 0, 6.29); ctx.fill();
  const brass = ctx.createLinearGradient(x - 34, 0, x + 34, 0);
  brass.addColorStop(0, '#7a5a24'); brass.addColorStop(0.45, '#e3bc62'); brass.addColorStop(1, '#7a5a24');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.moveTo(x - 34, baseY); ctx.quadraticCurveTo(x - 30, baseY - 26, x - 13, baseY - 32);
  ctx.lineTo(x + 13, baseY - 32); ctx.quadraticCurveTo(x + 30, baseY - 26, x + 34, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 8, baseY - 44, 16, 14);
  ctx.beginPath(); ctx.arc(x + 30, baseY - 38, 6, 0, 6.29); ctx.fill();
  if (state.lampOn) {
    const flick = Math.sin(t * 13) * 1.6 + Math.sin(t * 7.3) * 1.2;
    const fg = ctx.createRadialGradient(x, baseY - 62, 2, x, baseY - 62, 34);
    fg.addColorStop(0, 'rgba(255,236,180,0.95)');
    fg.addColorStop(0.4, 'rgba(255,190,90,0.55)');
    fg.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = fg; ctx.fillRect(x - 36, baseY - 100, 72, 76);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - 46);
    ctx.quadraticCurveTo(x - 7 + flick, baseY - 66, x + flick * 1.4, baseY - 82);
    ctx.quadraticCurveTo(x + 7 + flick, baseY - 66, x + 6, baseY - 46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.moveTo(x - 3.4, baseY - 46);
    ctx.quadraticCurveTo(x - 3 + flick, baseY - 58, x + flick, baseY - 68);
    ctx.quadraticCurveTo(x + 3 + flick, baseY - 58, x + 3.4, baseY - 46);
    ctx.closePath(); ctx.fill();
  }
  // Glass chimney.
  ctx.strokeStyle = 'rgba(220,235,250,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 11, baseY - 44);
  ctx.quadraticCurveTo(x - 15, baseY - 74, x - 9, baseY - 96);
  ctx.lineTo(x + 9, baseY - 96);
  ctx.quadraticCurveTo(x + 15, baseY - 74, x + 11, baseY - 44);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,235,250,0.07)';
  ctx.beginPath();
  ctx.moveTo(x - 11, baseY - 44);
  ctx.quadraticCurveTo(x - 15, baseY - 74, x - 9, baseY - 96);
  ctx.lineTo(x + 9, baseY - 96);
  ctx.quadraticCurveTo(x + 15, baseY - 74, x + 11, baseY - 44);
  ctx.closePath(); ctx.fill();
}

function drawDesk(ctx, state, t) {
  const x = 112, topY = 466, w = 348;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, 592, w * 0.56, 14, 0, 0, 6.29); ctx.fill();
  // Legs and body.
  woodPanel(ctx, x + 14, topY + 18, 26, 112, '#3d2812', '#241608', '#553818');
  woodPanel(ctx, x + w - 40, topY + 18, 26, 112, '#3d2812', '#241608', '#553818');
  woodPanel(ctx, x + 6, topY + 14, w - 12, 86, '#4a3018', '#2e1d0e', '#65451f');
  // Left cupboard door, right drawer (the searchable one).
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 24, topY + 28, 150, 60);
  ctx.strokeStyle = 'rgba(255,214,150,0.12)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 30, topY + 34, 138, 48);
  ctx.fillStyle = '#c9a35c';
  ctx.beginPath(); ctx.arc(x + 162, topY + 58, 5, 0, 6.29); ctx.fill();
  const dx = 318, dy = 492, dw = 128, dh = 62;
  if (state.flags.drawer) {
    // Drawer pulled out toward the viewer, empty but for dust and a pencil.
    ctx.fillStyle = '#170d05'; ctx.fillRect(dx, dy, dw, dh);
    ctx.save();
    ctx.translate(0, 26);
    woodPanel(ctx, dx - 8, dy + 8, dw + 16, dh - 6, '#553818', '#33200e', '#77501f');
    ctx.fillStyle = '#2a1a0c'; ctx.fillRect(dx, dy + 14, dw, 20);
    ctx.strokeStyle = '#e8b64d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    line(ctx, dx + 26, dy + 26, dx + 74, dy + 22, '#e8b64d', 4);
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(dx + dw / 2, dy + 46, 6, 0, 6.29); ctx.fill();
    ctx.restore();
    text(ctx, 'drawer open', dx + dw / 2, dy - 12, { font: `italic 13px ${SERIF}`, color: '#d9c491' });
  } else {
    woodPanel(ctx, dx, dy, dw, dh, '#553818', '#33200e', '#77501f');
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(dx + 8, dy + 8, dw - 16, dh - 16);
    ctx.fillStyle = '#c9a35c';
    ctx.beginPath(); ctx.arc(dx + dw / 2, dy + dh / 2, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2a180a';
    ctx.beginPath(); ctx.arc(dx + dw / 2, dy + dh / 2 - 2, 2.4, 0, 6.29); ctx.fill();
    ctx.fillRect(dx + dw / 2 - 1.4, dy + dh / 2 - 1, 2.8, 7);
  }
  // Desktop with a warm sheen.
  const top = ctx.createLinearGradient(x, topY - 8, x, topY + 16);
  top.addColorStop(0, '#7a5226'); top.addColorStop(0.4, '#5d3f1c'); top.addColorStop(1, '#3d2812');
  fillRR(ctx, x - 8, topY - 8, w + 16, 24, 5, top);
  ctx.fillStyle = 'rgba(255,210,140,0.20)'; ctx.fillRect(x - 8, topY - 8, w + 16, 3);
  drawLamp(ctx, state, t);
  // Papers, an open notebook of gear sketches, ink pot, spectacles, mug.
  ctx.save(); ctx.translate(300, topY - 12); ctx.rotate(-0.06);
  ctx.fillStyle = '#e9dcbc'; ctx.fillRect(-52, -6, 104, 14);
  ctx.fillStyle = '#f4ead0'; ctx.fillRect(-56, -12, 104, 14);
  ctx.strokeStyle = 'rgba(90,64,32,0.65)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-28, -5, 11, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    line(ctx, -28 + Math.cos(a) * 11, -5 + Math.sin(a) * 11, -28 + Math.cos(a) * 15, -5 + Math.sin(a) * 15, 'rgba(90,64,32,0.65)', 2.4);
  }
  for (let i = 0; i < 3; i++) line(ctx, 2, -9 + i * 5, 40 - i * 7, -9 + i * 5, 'rgba(90,64,32,0.55)', 1.4);
  ctx.restore();
  ctx.fillStyle = '#1c2733'; fillRR(ctx, 380, topY - 24, 20, 16, 3, '#1c2733');
  ctx.fillStyle = '#0d1218'; ctx.beginPath(); ctx.ellipse(390, topY - 24, 10, 3.4, 0, 0, 6.29); ctx.fill();
  line(ctx, 392, topY - 26, 408, topY - 48, '#d9c491', 2.4);
  ctx.strokeStyle = 'rgba(220,220,230,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(252, topY - 16, 9, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.arc(272, topY - 16, 9, 0, 6.29); ctx.stroke();
  line(ctx, 261, topY - 18, 263, topY - 18, 'rgba(220,220,230,0.8)', 1.6);
  const mug = ctx.createLinearGradient(420, 0, 446, 0);
  mug.addColorStop(0, '#6b2e3b'); mug.addColorStop(0.5, '#96485a'); mug.addColorStop(1, '#5a2430');
  fillRR(ctx, 420, topY - 30, 26, 24, 4, mug);
  ctx.strokeStyle = '#96485a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(450, topY - 18, 8, -1.2, 1.2); ctx.stroke();
  if (state.lampOn) {
    ctx.strokeStyle = 'rgba(240,240,245,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const sx = 429 + i * 9;
      ctx.moveTo(sx, topY - 34);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2 + i * 2) * 4, topY - 46, sx + Math.sin(t * 2 + i * 2 + 1) * 5, topY - 58);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // Chair tucked at the desk.
  ctx.fillStyle = '#33200e';
  ctx.fillRect(196, 540, 12, 52); ctx.fillRect(262, 540, 12, 52);
  woodPanel(ctx, 188, 528, 94, 14, '#4a3018', '#2e1d0e', '#65451f');
  ctx.fillStyle = '#5e2430'; fillRR(ctx, 192, 518, 86, 13, 5, '#5e2430');
}

// ------------------------------------------------------------- door + locks
function drawPadlock(ctx, cx, cy, open, scale = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // Shackle.
  ctx.strokeStyle = '#aeb8c2'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath();
  if (open) {
    ctx.arc(4, -26, 17, Math.PI * 0.95, Math.PI * 2.15);
  } else {
    ctx.arc(0, -20, 17, Math.PI, 0);
    line(ctx, -17, -20, -17, -4, '#aeb8c2', 8);
    line(ctx, 17, -20, 17, -4, '#aeb8c2', 8);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Body.
  const g = ctx.createLinearGradient(-26, 0, 26, 0);
  g.addColorStop(0, open ? '#5a6b4a' : '#8a6a3b');
  g.addColorStop(0.5, open ? '#93a87c' : '#d9b45c');
  g.addColorStop(1, open ? '#4a5a3c' : '#7a5a24');
  fillRR(ctx, -27, -8, 54, 48, 8, g);
  ctx.strokeStyle = 'rgba(30,20,8,0.65)'; ctx.lineWidth = 2;
  rr(ctx, -27, -8, 54, 48, 8); ctx.stroke();
  ctx.fillStyle = '#241608';
  ctx.beginPath(); ctx.arc(0, 12, 6, 0, 6.29); ctx.fill();
  ctx.fillRect(-2.6, 14, 5.2, 12);
  ctx.restore();
}

function drawChain(ctx, x1, y1, x2, y2, sag, broken) {
  const links = 13;
  for (let i = 0; i <= links; i++) {
    if (broken && i > 4 && i < 9) continue;
    const p = i / links;
    const x = x1 + (x2 - x1) * p;
    const y = y1 + (y2 - y1) * p + Math.sin(p * Math.PI) * sag + (broken ? Math.abs(p - 0.5) * 46 : 0);
    ctx.save(); ctx.translate(x, y); ctx.rotate((i % 2 ? 0.5 : -0.5) + (broken ? (p - 0.5) * 1.6 : 0));
    ctx.strokeStyle = '#79828c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 5.4, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,230,240,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(-1, -1.4, 7, 3.6, 0, Math.PI, Math.PI * 1.7); ctx.stroke();
    ctx.restore();
  }
}

function lockBadge(ctx, x, y, n, open) {
  ctx.fillStyle = open ? '#3f6b46' : '#8a2e1e';
  ctx.beginPath(); ctx.arc(x, y, 15, 0, 6.29); ctx.fill();
  ctx.strokeStyle = open ? '#9fd89a' : '#e8a08a'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, open ? '\u2713' : String(n), x, y + 1, { font: `bold 15px ${SANS}`, color: '#fff6e0' });
}

function drawDoor(ctx, state, t) {
  const x = 990, y = 88, w = 188, h = 482;
  // Frame and step.
  woodPanel(ctx, x - 14, y - 14, w + 28, h + 20, '#33200e', '#1d1106', '#4a2f16');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 16, w * 0.66, 12, 0, 0, 6.29); ctx.fill();

  if (state.flags.door) {
    // Open doorway: dawn light spills in, stairs beyond.
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#ffe9b8'); g.addColorStop(0.55, '#f7cd82'); g.addColorStop(1, '#d99a4d');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(122,84,40,0.55)';
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 18, y + h - 44 - i * 42, w - 36 - i * 16, 12);
    ctx.fillStyle = 'rgba(255,250,230,0.85)';
    ctx.beginPath(); ctx.arc(x + w - 52, y + 84, 30, 0, 6.29); ctx.fill();
    // The door itself, swung toward the viewer on the left hinge.
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(0.34, 0.045, 0, 1, 0, 0);
    woodPanel(ctx, -w, 0, w, h, '#5d3a1a', '#33200e', '#7a5226');
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3;
    ctx.strokeRect(-w + 22, 34, w - 44, 150);
    ctx.strokeRect(-w + 22, 216, w - 44, 150);
    ctx.restore();
    // Light spill on the floor.
    const spill = ctx.createLinearGradient(x, y + h, x - 130, y + h + 66);
    spill.addColorStop(0, 'rgba(255,220,150,0.5)'); spill.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w - 60, y + h + 72); ctx.lineTo(x - 150, y + h + 72);
    ctx.closePath(); ctx.fill();
    text(ctx, 'OPEN', x + w / 2, y + 34, { font: `bold 22px ${SERIF}`, color: '#7a4a16' });
    return;
  }

  // Closed door: vertical planks, two recessed panels, iron studs.
  const dg = ctx.createLinearGradient(x, y, x + w, y);
  dg.addColorStop(0, '#4a2c14'); dg.addColorStop(0.5, '#5f3c1c'); dg.addColorStop(1, '#3d2410');
  ctx.fillStyle = dg; ctx.fillRect(x, y, w, h);
  for (let i = 1; i < 5; i++) {
    line(ctx, x + (w / 5) * i, y, x + (w / 5) * i, y + h, 'rgba(0,0,0,0.4)', 2);
    line(ctx, x + (w / 5) * i + 2, y, x + (w / 5) * i + 2, y + h, 'rgba(255,214,150,0.07)', 1);
  }
  for (const py of [y + 30, y + 392]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 24, py, w - 48, py === y + 30 ? 92 : 62);
    ctx.strokeStyle = 'rgba(255,214,150,0.14)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 30, py + 6, w - 60, (py === y + 30 ? 92 : 62) - 12);
  }
  ctx.fillStyle = '#2c3138';
  for (let i = 0; i < 6; i++) {
    for (const sx of [x + 12, x + w - 12]) {
      ctx.beginPath(); ctx.arc(sx, y + 36 + i * 82, 4.4, 0, 6.29); ctx.fill();
    }
  }
  // Keyhole light: a thread of dawn under the door.
  ctx.fillStyle = 'rgba(255,220,150,0.75)'; ctx.fillRect(x + 4, y + h - 3, w - 8, 3);

  // LOCK 1 — padlock on a screwed hasp plate (left edge).
  const haspX = 1006, haspY = 224;
  if (state.flags.padlock) {
    // Plate removed: screw holes and a pale outline remain; padlock hangs open.
    ctx.fillStyle = 'rgba(240,220,180,0.10)'; ctx.fillRect(haspX - 34, haspY - 30, 76, 66);
    ctx.fillStyle = '#1d1106';
    for (const [ox, oy] of [[-26, -22], [34, -22], [-26, 28], [34, 28]]) {
      ctx.beginPath(); ctx.arc(haspX + ox, haspY + oy, 3.4, 0, 6.29); ctx.fill();
    }
    drawPadlock(ctx, haspX + 40, haspY + 52, true, 0.8);
    text(ctx, 'plate off', haspX + 4, haspY - 44, { font: `italic 13px ${SERIF}`, color: '#bfe3b8' });
  } else {
    fillRR(ctx, haspX - 36, haspY - 32, 80, 70, 6, '#394048');
    ctx.strokeStyle = '#14181d'; ctx.lineWidth = 2.5; rr(ctx, haspX - 36, haspY - 32, 80, 70, 6); ctx.stroke();
    ctx.fillStyle = '#aeb8c2';
    for (const [ox, oy] of [[-27, -23], [35, -23], [-27, 29], [35, 29]]) {
      ctx.beginPath(); ctx.arc(haspX + ox, haspY + oy, 4.6, 0, 6.29); ctx.fill();
      line(ctx, haspX + ox - 3, haspY + oy, haspX + ox + 3, haspY + oy, '#394048', 1.8);
    }
    drawPadlock(ctx, haspX + 4, haspY + 16, false, 0.92);
  }
  lockBadge(ctx, 986, 204, 1, state.flags.padlock);

  // LOCK 2 — chain across the door, held by the letter-dial lock.
  drawChain(ctx, x - 4, 322, x + w + 4, 322, 26, state.flags.chain);
  const dialX = x + w / 2, dialY = 348;
  const lg = ctx.createLinearGradient(dialX - 66, dialY, dialX + 66, dialY);
  lg.addColorStop(0, state.flags.chain ? '#4a5a3c' : '#394048');
  lg.addColorStop(0.5, state.flags.chain ? '#6b7f57' : '#59636e');
  lg.addColorStop(1, state.flags.chain ? '#3c4a30' : '#2c333b');
  fillRR(ctx, dialX - 68, dialY - 27, 136, 54, 10, lg);
  ctx.strokeStyle = '#14181d'; ctx.lineWidth = 2.5; rr(ctx, dialX - 68, dialY - 27, 136, 54, 10); ctx.stroke();
  state.dial.forEach((letter, i) => {
    const wx = dialX - 48 + i * 32;
    fillRR(ctx, wx - 13, dialY - 18, 26, 36, 4, '#141a20');
    text(ctx, letter, wx, dialY + 1, { font: `bold 24px ${SERIF}`, color: state.flags.chain ? '#bfe3b8' : '#ffd678' });
  });
  if (state.flags.chain) {
    text(ctx, 'chain loose', dialX, dialY + 44, { font: `italic 13px ${SERIF}`, color: '#bfe3b8' });
  }
  lockBadge(ctx, 986, 308, 2, state.flags.chain);

  // LOCK 3 — iron keyhole plate and ring handle.
  const kx = 1048, ky = 468;
  fillRR(ctx, kx - 30, ky - 40, 60, 86, 26, '#2c3138');
  ctx.strokeStyle = '#59636e'; ctx.lineWidth = 2.5; rr(ctx, kx - 30, ky - 40, 60, 86, 26); ctx.stroke();
  ctx.fillStyle = state.flags.door ? '#ffd678' : '#0c0e11';
  ctx.beginPath(); ctx.arc(kx, ky - 12, 10, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(kx - 6, ky - 8); ctx.lineTo(kx + 6, ky - 8); ctx.lineTo(kx + 9, ky + 18); ctx.lineTo(kx - 9, ky + 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#79828c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(kx + 62, ky + 6, 21, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#59636e';
  ctx.beginPath(); ctx.arc(kx + 62, ky - 16, 8, 0, 6.29); ctx.fill();
  lockBadge(ctx, 986, 436, 3, state.flags.door);
  text(ctx, 'THREE LOCKS', x + w / 2, y + 16, { font: `bold 13px ${SANS}`, color: '#e8d9ae' });
}

// --------------------------------------------------------------- item icons
export function drawItemIcon(ctx, id, cx, cy, s = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  if (id === 'brassKey' || id === 'ironKey') {
    const main = id === 'brassKey' ? '#e3bc62' : '#aeb8c2';
    const dark = id === 'brassKey' ? '#8a6a2b' : '#59636e';
    ctx.strokeStyle = main; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(-14, 0, 10, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-14, 0, 6.4, 0, 6.29); ctx.stroke();
    line(ctx, -4, 0, 24, 0, main, 5.4);
    line(ctx, 15, 0, 15, 10, main, 5);
    line(ctx, 23, 0, 23, 13, main, 5);
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.arc(-1, 0, 4.4, 0, 6.29); ctx.fill();
  } else if (id === 'note') {
    ctx.rotate(-0.08);
    ctx.fillStyle = '#f0e2c0';
    ctx.beginPath();
    ctx.moveTo(-17, -20); ctx.lineTo(10, -20); ctx.lineTo(18, -12);
    ctx.lineTo(18, 20); ctx.lineTo(-17, 20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,50,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#dcc9a0';
    ctx.beginPath(); ctx.moveTo(10, -20); ctx.lineTo(10, -12); ctx.lineTo(18, -12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,32,0.75)'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-11, -9 + i * 8);
      ctx.quadraticCurveTo(-2, -12 + i * 8, 6, -9 + i * 8);
      ctx.quadraticCurveTo(10, -7 + i * 8, 12 - (i % 2) * 5, -9 + i * 8);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#8a2e1e';
    ctx.beginPath(); ctx.arc(9, 14, 4.6, 0, 6.29); ctx.fill();
  } else if (id === 'screwdriver') {
    ctx.rotate(0.7);
    const hg = ctx.createLinearGradient(-8, 0, 8, 0);
    hg.addColorStop(0, '#6b2432'); hg.addColorStop(0.5, '#a03a4a'); hg.addColorStop(1, '#5e1e2b');
    fillRR(ctx, -8, 2, 16, 26, 7, hg);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) line(ctx, -8, 9 + i * 7, 8, 9 + i * 7, 'rgba(0,0,0,0.35)', 1.4);
    ctx.fillStyle = '#c9a35c'; ctx.fillRect(-7, -3, 14, 6);
    const sg = ctx.createLinearGradient(-3.4, 0, 3.4, 0);
    sg.addColorStop(0, '#79828c'); sg.addColorStop(0.5, '#d7dee6'); sg.addColorStop(1, '#79828c');
    ctx.fillStyle = sg; ctx.fillRect(-3.4, -30, 6.8, 27);
    ctx.beginPath();
    ctx.moveTo(-3.4, -30); ctx.lineTo(3.4, -30); ctx.lineTo(1.8, -37); ctx.lineTo(-1.8, -37);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ HUD etc
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawHud(ctx, state) {
  // Top bar.
  const g = ctx.createLinearGradient(0, 0, 0, 56);
  g.addColorStop(0, 'rgba(24,14,7,0.92)'); g.addColorStop(1, 'rgba(24,14,7,0.72)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = 'rgba(201,163,92,0.55)'; ctx.fillRect(0, 55, W, 1.6);
  // Lantern mark + title.
  ctx.fillStyle = '#ffd678';
  ctx.beginPath(); ctx.arc(34, 28, 9, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c9a35c'; ctx.lineWidth = 2.4;
  ctx.strokeRect(24, 15, 20, 26);
  line(ctx, 34, 15, 34, 8, '#c9a35c', 2.4);
  text(ctx, 'THE LANTERN CLOCK ROOM', 54, 22, { font: `bold 19px ${SERIF}`, color: '#f3e5c8', align: 'left' });
  text(ctx, 'One room. Three locks. Out before dawn.', 54, 42, { font: `12.5px ${SANS}`, color: '#c8ae7e', align: 'left' });
  // Timer, clicks, lock progress.
  const openCount = [state.flags.padlock, state.flags.chain, state.flags.door].filter(Boolean).length;
  fillRR(ctx, 520, 12, 118, 34, 8, 'rgba(255,240,210,0.08)');
  text(ctx, `\u23f1 ${fmtTime(state.elapsed)}`, 579, 29, { font: `bold 18px ${SANS}`, color: '#ffe9b8' });
  fillRR(ctx, 648, 12, 108, 34, 8, 'rgba(255,240,210,0.08)');
  text(ctx, `${state.clicks} clicks`, 702, 29, { font: `15px ${SANS}`, color: '#e8d9ae' });
  text(ctx, 'LOCKS', 796, 29, { font: `bold 12px ${SANS}`, color: '#c8ae7e' });
  [state.flags.padlock, state.flags.chain, state.flags.door].forEach((open, i) => {
    lockBadge(ctx, 842 + i * 40, 29, i + 1, open);
  });
  text(ctx, `${openCount}/3`, 968, 29, { font: `bold 14px ${SANS}`, color: '#e8d9ae' });
  for (const b of HUD_BUTTONS) {
    const hover = state.hoverButton === b.id;
    fillRR(ctx, b.x, b.y, b.w, b.h, 8, hover ? 'rgba(255,214,150,0.30)' : 'rgba(255,240,210,0.10)');
    ctx.strokeStyle = hover ? '#ffd678' : 'rgba(201,163,92,0.6)'; ctx.lineWidth = 1.6;
    rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.stroke();
    const label = b.id === 'mute' ? (state.muted ? 'Muted' : 'Sound') : b.label;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, { font: `bold 14px ${SANS}`, color: '#ffe9b8' });
  }
}

function drawInventory(ctx, state) {
  const totalW = ITEM_ORDER.length * INVENTORY.slot + (ITEM_ORDER.length - 1) * INVENTORY.gap;
  const barX = INVENTORY.x - 92;
  const g = ctx.createLinearGradient(0, 628, 0, H);
  g.addColorStop(0, 'rgba(24,14,7,0.88)'); g.addColorStop(1, 'rgba(16,9,4,0.96)');
  ctx.fillStyle = g; ctx.fillRect(0, 628, W, H - 628);
  ctx.fillStyle = 'rgba(201,163,92,0.55)'; ctx.fillRect(0, 628, W, 1.6);
  text(ctx, 'INVENTORY', barX + 6, 656, { font: `bold 13px ${SANS}`, color: '#c8ae7e', align: 'left' });
  text(ctx, `${state.inventory.length} of 4 found`, barX + 6, 678, { font: `12px ${SANS}`, color: '#9a8260', align: 'left' });
  text(ctx, 'click item \u00b7 keys 1\u20134', barX + 6, 698, { font: `11px ${SANS}`, color: '#7a6647', align: 'left' });
  ITEM_ORDER.forEach((id, i) => {
    const r = inventorySlot(i);
    const have = state.inventory.includes(id);
    const selected = state.selected === id;
    const hover = state.hoverItem === id;
    fillRR(ctx, r.x, r.y, r.w, r.h, 10,
      selected ? 'rgba(255,196,96,0.30)' : have ? 'rgba(255,240,210,0.13)' : 'rgba(255,255,255,0.045)');
    ctx.strokeStyle = selected ? '#ffd678' : hover && have ? '#c9a35c' : 'rgba(201,163,92,0.4)';
    ctx.lineWidth = selected ? 2.6 : 1.6;
    rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
    if (have) {
      drawItemIcon(ctx, id, r.x + r.w / 2, r.y + 26, 0.92);
      text(ctx, ITEMS[id].name, r.x + r.w / 2, r.y + 54, { font: `bold 12.5px ${SANS}`, color: '#ffe9b8' });
      if (selected) text(ctx, 'IN HAND', r.x + r.w / 2, r.y - 9, { font: `bold 10.5px ${SANS}`, color: '#ffd678' });
    } else {
      ctx.strokeStyle = 'rgba(220,200,160,0.25)'; ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]); rr(ctx, r.x + 9, r.y + 9, r.w - 18, r.h - 18, 7); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '?', r.x + r.w / 2, r.y + r.h / 2, { font: `bold 20px ${SERIF}`, color: 'rgba(220,200,160,0.35)' });
    }
    text(ctx, String(i + 1), r.x + 11, r.y + 11, { font: `bold 11px ${SANS}`, color: 'rgba(232,217,174,0.65)' });
  });
  // Message toast to the right of the slots.
  const msgX = INVENTORY.x + totalW + 26;
  const msgW = W - msgX - 22;
  if (state.message) {
    fillRR(ctx, msgX, INVENTORY.y, msgW, INVENTORY.h, 10, 'rgba(255,240,210,0.10)');
    ctx.strokeStyle = 'rgba(201,163,92,0.45)'; ctx.lineWidth = 1.4;
    rr(ctx, msgX, INVENTORY.y, msgW, INVENTORY.h, 10); ctx.stroke();
    wrapText(ctx, state.message, msgX + 14, INVENTORY.y + 12, msgW - 28, 17, `14.5px ${SANS}`, '#f7ecd2');
  }
  // Objective line, left of the inventory label area is the room; put goal top-left of bar.
  text(ctx, state.objective || '', 24, 656, { font: `italic 14px ${SERIF}`, color: '#d9c491', align: 'left' });
}

function wrapText(ctx, str, x, y, maxW, lh, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const words = str.split(' ');
  let lineStr = '';
  let cy = y;
  for (const word of words) {
    const trial = lineStr ? `${lineStr} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && lineStr) {
      ctx.fillText(lineStr, x, cy);
      cy += lh;
      lineStr = word;
    } else lineStr = trial;
  }
  if (lineStr) ctx.fillText(lineStr, x, cy);
  return cy + lh;
}

function drawHover(ctx, state) {
  if (state.mode !== 'playing' || state.overlay) return;
  const hs = HOTSPOTS.find((h) => h.id === state.hoverId);
  if (!hs) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,120,0.9)'; ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 5]);
  rr(ctx, hs.x + 3, hs.y + 3, hs.w - 6, hs.h - 6, 10); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,214,120,0.08)';
  rr(ctx, hs.x + 3, hs.y + 3, hs.w - 6, hs.h - 6, 10); ctx.fill();
  ctx.restore();
  // Label tag above the hotspot (or below if near the top).
  ctx.font = `bold 14px ${SANS}`;
  const tw = ctx.measureText(hs.label).width + 24;
  const lx = Math.max(10, Math.min(W - tw - 10, hs.x + hs.w / 2 - tw / 2));
  const ly = hs.y > 110 ? hs.y - 38 : hs.y + hs.h + 8;
  fillRR(ctx, lx, ly, tw, 30, 8, 'rgba(20,12,5,0.92)');
  ctx.strokeStyle = '#c9a35c'; ctx.lineWidth = 1.4; rr(ctx, lx, ly, tw, 30, 8); ctx.stroke();
  text(ctx, hs.label, lx + tw / 2, ly + 16, { font: `bold 14px ${SANS}`, color: '#ffe9b8' });
}

// ----------------------------------------------------------------- overlays
function panelBase(ctx, p, title) {
  ctx.fillStyle = 'rgba(10,5,2,0.62)'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  g.addColorStop(0, '#3d2a18'); g.addColorStop(1, '#2a1c0f');
  fillRR(ctx, p.x, p.y, p.w, p.h, 16, g);
  ctx.strokeStyle = '#c9a35c'; ctx.lineWidth = 2.4; rr(ctx, p.x, p.y, p.w, p.h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,163,92,0.35)'; ctx.lineWidth = 1.2;
  rr(ctx, p.x + 7, p.y + 7, p.w - 14, p.h - 14, 12); ctx.stroke();
  if (title) text(ctx, title, p.x + p.w / 2, p.y + 34, { font: `bold 24px ${SERIF}`, color: '#ffe9b8' });
  const c = closeButton(p);
  fillRR(ctx, c.x, c.y, c.w, c.h, 9, 'rgba(255,240,210,0.12)');
  ctx.strokeStyle = 'rgba(201,163,92,0.7)'; ctx.lineWidth = 1.6; rr(ctx, c.x, c.y, c.w, c.h, 9); ctx.stroke();
  text(ctx, '\u2715', c.x + c.w / 2, c.y + c.h / 2 + 1, { font: `bold 16px ${SANS}`, color: '#ffe9b8' });
}

function drawNoteOverlay(ctx) {
  const p = PANELS.note;
  panelBase(ctx, p, 'The torn note');
  // Aged paper.
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + 236); ctx.rotate(-0.015);
  const g = ctx.createLinearGradient(-190, -160, 190, 160);
  g.addColorStop(0, '#f4ead0'); g.addColorStop(1, '#e2d0a4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-196, -158); ctx.lineTo(150, -166); ctx.lineTo(196, -120);
  ctx.lineTo(188, 158); ctx.lineTo(-188, 164); ctx.lineTo(-198, 40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,50,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(160,120,70,0.18)';
  ctx.beginPath(); ctx.ellipse(120, 96, 52, 30, 0.4, 0, 6.29); ctx.fill();
  const ink = '#3a2a16';
  text(ctx, 'If you are reading this, the door', 0, -116, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'has locked itself again. Sorry.', 0, -80, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'The safe takes the hour my clock', 0, -26, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'stopped \u2014 four figures, as written', 0, 10, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'on its face.', 0, 46, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'The chain answers to whatever', 0, 98, { font: `italic 25px ${SERIF}`, color: ink });
  text(ctx, 'hangs over the ferry.', 0, 134, { font: `italic 25px ${SERIF}`, color: ink });
  ctx.restore();
  text(ctx, 'Esc or \u2715 to put it down', p.x + p.w / 2, p.y + p.h - 24, { font: `13px ${SANS}`, color: '#c8ae7e' });
}

function drawClockOverlay(ctx, state) {
  const p = PANELS.clock;
  panelBase(ctx, p, 'The grandfather clock');
  drawClockFace(ctx, p.x + p.w / 2, p.y + 216, 138);
  text(ctx, 'Stopped dead. The hands have not moved in years:', p.x + p.w / 2, p.y + 392, { font: `16px ${SANS}`, color: '#e8d9ae' });
  text(ctx, 'hour hand just past VII \u00b7 minute hand on IIII', p.x + p.w / 2, p.y + 420, { font: `bold 17px ${SANS}`, color: '#ffd678' });
  text(ctx, state.flags.clock
    ? 'The case door stands open \u2014 note and screwdriver taken.'
    : 'A small brass lock guards the pendulum case.',
  p.x + p.w / 2, p.y + 456, { font: `italic 15px ${SERIF}`, color: '#c8ae7e' });
  text(ctx, 'Esc or \u2715 to step back', p.x + p.w / 2, p.y + p.h - 24, { font: `13px ${SANS}`, color: '#c8ae7e' });
}

function drawKeypadOverlay(ctx, state, t) {
  const p = PANELS.keypad;
  panelBase(ctx, p, 'Safe keypad');
  const shake = state.shakeUntil > t ? Math.sin(t * 55) * 7 : 0;
  ctx.save(); ctx.translate(shake, 0);
  // Display.
  fillRR(ctx, p.x + 42, p.y + 66, p.w - 84, 76, 10, '#10161c');
  ctx.strokeStyle = 'rgba(160,190,220,0.4)'; ctx.lineWidth = 2;
  rr(ctx, p.x + 42, p.y + 66, p.w - 84, 76, 10); ctx.stroke();
  const shown = state.codeEntry.padEnd(4, '\u00b7').split('').join('  ');
  text(ctx, shown, p.x + p.w / 2, p.y + 100, { font: `bold 44px ${SANS}`, color: '#ffd678' });
  text(ctx, state.flags.safe ? 'UNLOCKED' : 'ENTER 4-DIGIT CODE', p.x + p.w / 2, p.y + 130, {
    font: `bold 12px ${SANS}`, color: state.flags.safe ? '#9fd89a' : '#8fa8bc',
  });
  for (const key of keypadKeys()) {
    const hover = state.hoverKey === key.label;
    fillRR(ctx, key.x, key.y, key.w, key.h, 10, hover ? '#4d5866' : '#31383f');
    ctx.strokeStyle = hover ? '#ffd678' : '#171c21'; ctx.lineWidth = hover ? 2.4 : 2;
    rr(ctx, key.x, key.y, key.w, key.h, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(key.x + 6, key.y + 4, key.w - 12, 8);
    text(ctx, key.label, key.x + key.w / 2, key.y + key.h / 2 + 1, {
      font: `bold ${key.label === 'DEL' ? 20 : 28}px ${SANS}`,
      color: key.label === 'C' || key.label === 'DEL' ? '#e8a08a' : '#f0f4f8',
    });
  }
  ctx.restore();
  text(ctx, 'Type digits on your keyboard too \u00b7 Esc to step back', p.x + p.w / 2, p.y + p.h - 22, { font: `13px ${SANS}`, color: '#c8ae7e' });
}

function drawDialOverlay(ctx, state) {
  const p = PANELS.dial;
  panelBase(ctx, p, 'Lock 2 \u2014 the letter dials');
  text(ctx, 'Four brass wheels hold the chain. Click a wheel or its arrows,', p.x + p.w / 2, p.y + 74, { font: `16px ${SANS}`, color: '#e8d9ae' });
  text(ctx, 'or use \u2190 \u2192 to choose and \u2191 \u2193 to turn.', p.x + p.w / 2, p.y + 98, { font: `16px ${SANS}`, color: '#e8d9ae' });
  // Chain across the top of the panel.
  drawChain(ctx, p.x + 26, p.y + 122, p.x + p.w - 26, p.y + 122, 12, state.flags.chain);
  dialWheels().forEach((wheel, i) => {
    const focused = state.dialFocus === i;
    const letter = state.dial[i];
    const prev = String.fromCharCode(65 + ((letter.charCodeAt(0) - 65 + 25) % 26));
    const next = String.fromCharCode(65 + ((letter.charCodeAt(0) - 65 + 1) % 26));
    for (const [rect, glyph] of [[wheel.up, '\u25b2'], [wheel.down, '\u25bc']]) {
      const hover = state.hoverDial === `${i}${glyph === '\u25b2' ? 'u' : 'd'}`;
      fillRR(ctx, rect.x, rect.y, rect.w, rect.h, 9, hover ? 'rgba(255,214,150,0.32)' : 'rgba(255,240,210,0.12)');
      ctx.strokeStyle = hover ? '#ffd678' : 'rgba(201,163,92,0.6)'; ctx.lineWidth = 1.6;
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 9); ctx.stroke();
      text(ctx, glyph, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, { font: `17px ${SANS}`, color: '#ffe9b8' });
    }
    const wg = ctx.createLinearGradient(wheel.wheel.x, 0, wheel.wheel.x + wheel.wheel.w, 0);
    wg.addColorStop(0, '#5a4420'); wg.addColorStop(0.5, '#c9a35c'); wg.addColorStop(1, '#5a4420');
    fillRR(ctx, wheel.wheel.x, wheel.wheel.y, wheel.wheel.w, wheel.wheel.h, 12, wg);
    ctx.strokeStyle = focused ? '#ffd678' : '#2a1c0c'; ctx.lineWidth = focused ? 3.4 : 2.2;
    rr(ctx, wheel.wheel.x, wheel.wheel.y, wheel.wheel.w, wheel.wheel.h, 12); ctx.stroke();
    fillRR(ctx, wheel.wheel.x + 8, wheel.wheel.y + 30, wheel.wheel.w - 16, 44, 7, '#1d1408');
    text(ctx, prev, wheel.cx, wheel.wheel.y + 17, { font: `bold 19px ${SERIF}`, color: 'rgba(42,28,12,0.55)' });
    text(ctx, letter, wheel.cx, wheel.wheel.y + 53, {
      font: `bold 42px ${SERIF}`,
      color: state.flags.chain ? '#bfe3b8' : '#ffd678',
    });
    text(ctx, next, wheel.cx, wheel.wheel.y + 90, { font: `bold 19px ${SERIF}`, color: 'rgba(42,28,12,0.55)' });
  });
  text(ctx, state.flags.chain
    ? 'The word was right \u2014 the chain hangs loose.'
    : 'What hangs over the ferry in the painting?',
  p.x + p.w / 2, p.y + p.h - 26, { font: `italic 15.5px ${SERIF}`, color: state.flags.chain ? '#bfe3b8' : '#c8ae7e' });
}

function drawHelpOverlay(ctx) {
  const p = PANELS.help;
  panelBase(ctx, p, 'How to escape');
  const lines = [
    ['Search the room', 'Click furniture to look closer. Hovering names what you can touch.'],
    ['Inventory', 'Found items land in the bar below. Click one (or press 1\u20134) to hold it, then click where it belongs.'],
    ['Three locks', 'The door wears a padlock plate, a letter-dial chain and an iron keyhole. Open all three.'],
    ['Keypad & dials', 'The safe wants a 4-digit code; the chain wants a 4-letter word. Both clues are in plain sight.'],
    ['Keys', 'Digits type on the keypad \u00b7 arrows turn the dials \u00b7 H help \u00b7 I hint \u00b7 M sound \u00b7 R restart \u00b7 Esc close'],
  ];
  let y = p.y + 92;
  for (const [head, body] of lines) {
    text(ctx, head, p.x + 44, y, { font: `bold 17px ${SERIF}`, color: '#ffd678', align: 'left' });
    y = wrapText(ctx, body, p.x + 44, y + 14, p.w - 88, 21, `15.5px ${SANS}`, '#f0e2c0') + 18;
  }
  text(ctx, 'Esc or \u2715 to return to the room', p.x + p.w / 2, p.y + p.h - 24, { font: `13px ${SANS}`, color: '#c8ae7e' });
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(12,6,2,0.45)'; ctx.fillRect(0, 56, W, 572);
  const cx = W / 2;
  // Lantern glow behind the title.
  const g = ctx.createRadialGradient(cx, 268, 30, cx, 268, 430);
  g.addColorStop(0, 'rgba(255,196,96,0.30)'); g.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - 460, 60, 920, 520);
  text(ctx, 'T H E', cx, 168, { font: `bold 21px ${SERIF}`, color: '#e8c98a' });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  text(ctx, 'LANTERN CLOCK', cx, 230, { font: `bold 86px ${SERIF}`, color: '#fff0cd' });
  text(ctx, 'ROOM', cx, 314, { font: `bold 86px ${SERIF}`, color: '#ffd678' });
  ctx.restore();
  line(ctx, cx - 210, 362, cx - 26, 362, '#c9a35c', 2);
  line(ctx, cx + 26, 362, cx + 210, 362, '#c9a35c', 2);
  ctx.save(); ctx.translate(cx, 362); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd678'; ctx.fillRect(-7, -7, 14, 14); ctx.restore();
  text(ctx, 'A clockmaker\u2019s study, locked from the inside.', cx, 396, { font: `italic 21px ${SERIF}`, color: '#f3e5c8' });
  text(ctx, 'Search one room, mind the clue in plain sight, and open all three locks before dawn.', cx, 428, { font: `16.5px ${SANS}`, color: '#e0cda2' });
  const b = TITLE_START;
  const hover = state.hoverButton === 'start';
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  const bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  bg.addColorStop(0, hover ? '#a87c34' : '#8a6528'); bg.addColorStop(1, hover ? '#7a5a24' : '#654a1c');
  fillRR(ctx, b.x, b.y, b.w, b.h, 14, bg);
  ctx.strokeStyle = `rgba(255,214,120,${(0.65 + pulse * 0.35).toFixed(3)})`;
  ctx.lineWidth = 2.6; rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
  text(ctx, '\u25b6  Start escaping', cx, b.y + b.h / 2 + 1, { font: `bold 23px ${SANS}`, color: '#fff6e0' });
  text(ctx, 'Mouse + keyboard \u00b7 H for help \u00b7 I for a hint \u00b7 M for sound', cx, 562, { font: `14px ${SANS}`, color: '#c8ae7e' });
}

function drawWin(ctx, state) {
  const p = PANELS.win;
  ctx.fillStyle = 'rgba(20,12,4,0.38)'; ctx.fillRect(0, 56, W, 572);
  const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  g.addColorStop(0, '#463216'); g.addColorStop(1, '#2e2010');
  fillRR(ctx, p.x, p.y, p.w, p.h, 18, g);
  ctx.strokeStyle = '#ffd678'; ctx.lineWidth = 2.6; rr(ctx, p.x, p.y, p.w, p.h, 18); ctx.stroke();
  text(ctx, 'YOU ESCAPED!', p.x + p.w / 2, p.y + 58, { font: `bold 46px ${SERIF}`, color: '#ffe9b8' });
  text(ctx, 'Dawn over the rooftops, and the clock still reads 7:24.', p.x + p.w / 2, p.y + 100, { font: `italic 16.5px ${SERIF}`, color: '#e8d9ae' });
  // Stars.
  for (let i = 0; i < 3; i++) {
    const sx = p.x + p.w / 2 + (i - 1) * 76;
    const sy = p.y + 152;
    const lit = i < state.stars;
    ctx.save(); ctx.translate(sx, sy);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 15 : 34;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = lit ? '#ffd678' : 'rgba(220,200,160,0.18)';
    ctx.fill();
    ctx.strokeStyle = lit ? '#c9932f' : 'rgba(220,200,160,0.35)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  const rows = [
    ['Time', fmtTime(state.elapsed)],
    ['Clicks', String(state.clicks)],
    ['Hints used', String(state.hintsUsed)],
    ['Locks opened', '3 / 3'],
  ];
  rows.forEach(([k, v], i) => {
    const ry = p.y + 204 + i * 32;
    text(ctx, k, p.x + 130, ry, { font: `16px ${SANS}`, color: '#c8ae7e', align: 'left' });
    text(ctx, v, p.x + p.w - 130, ry, { font: `bold 17px ${SANS}`, color: '#fff0cd', align: 'right' });
    if (i < rows.length - 1) line(ctx, p.x + 130, ry + 17, p.x + p.w - 130, ry + 17, 'rgba(201,163,92,0.3)', 1);
  });
  const b = WIN_AGAIN;
  const hover = state.hoverButton === 'again';
  fillRR(ctx, b.x, b.y, b.w, b.h, 13, hover ? '#a87c34' : '#8a6528');
  ctx.strokeStyle = '#ffd678'; ctx.lineWidth = 2.4; rr(ctx, b.x, b.y, b.w, b.h, 13); ctx.stroke();
  text(ctx, 'Play again  (R)', b.x + b.w / 2, b.y + b.h / 2 + 1, { font: `bold 19px ${SANS}`, color: '#fff6e0' });
}

// --------------------------------------------------------------------- main
export function draw(ctx, state, t) {
  drawRoom(ctx, state, t);
  drawWindow(ctx, t);
  drawBookshelf(ctx);
  drawPainting(ctx, t);
  drawClock(ctx, state, t);
  drawSafe(ctx, state);
  drawDesk(ctx, state, t);
  drawDoor(ctx, state, t);
  // Drifting dust in the lamplight.
  if (state.lampOn) {
    for (const d of DUST) {
      const x = 90 + d.x * 760 + Math.sin(t * d.sp + d.ph) * 16;
      const y = 130 + ((d.y + t * 0.008 * d.sp) % 1) * 430;
      const a = 0.10 + 0.14 * Math.abs(Math.sin(t * 0.7 + d.ph));
      ctx.fillStyle = `rgba(255,226,170,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, d.r, 0, 6.29); ctx.fill();
    }
  }
  drawHover(ctx, state);
  drawHud(ctx, state);
  drawInventory(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  else if (state.overlay === 'note') drawNoteOverlay(ctx);
  else if (state.overlay === 'clock') drawClockOverlay(ctx, state);
  else if (state.overlay === 'keypad') drawKeypadOverlay(ctx, state, t);
  else if (state.overlay === 'dial') drawDialOverlay(ctx, state);
  else if (state.overlay === 'help') drawHelpOverlay(ctx);
  else if (state.mode === 'won') drawWin(ctx, state);
}

export { inside };
