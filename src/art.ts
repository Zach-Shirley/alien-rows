import { MIST_TOP, SHROOM_RELOAD, SOIL, mist, type Alien, type Hue, type Kind, type Shroom } from './engine';

type G = CanvasRenderingContext2D;
export const COLOR: Record<Kind, string> = { puff: '#ff7ac0', chomp: '#37d6c3', zip: '#ffd34d', boss: '#b06bff' };
/** Spore colours: the glow, the ball, its outline, and the mushroom cap it grows. */
export const SPORE: Record<Hue, { glow: string; ball: string; edge: string; cap: string }> = {
  gold: { glow: '255,214,80', ball: '#ffe36b', edge: '#7a5200', cap: '#ffb52e' },
  pink: { glow: '255,120,190', ball: '#ff9fd0', edge: '#7a1c50', cap: '#ff6fae' },
  blue: { glow: '110,200,255', ball: '#a5e2ff', edge: '#14507a', cap: '#4cb4ff' },
};
const INK = '#161238';

/** Sky, moons and hills fill the whole window; only the stars twinkle. */
export function paintSky(g: G, W: number, H: number, ground: number) {
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#0b0d2c'); s.addColorStop(0.55, '#262163'); s.addColorStop(0.9, '#6a3b86'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < W * H / 4500; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.5})`; g.beginPath(); g.arc(r() * W, r() * ground, 0.5 + r() * 1.1, 0, 7); g.fill(); }
  const ball = (x: number, y: number, R: number, a: string, b: string) => { const q = g.createRadialGradient(x - R * 0.4, y - R * 0.4, R * 0.1, x, y, R); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); };
  ball(W * 0.84, H * 0.2, Math.min(70, W * 0.12), '#f7b7a0', '#8d4a7c');
  g.strokeStyle = 'rgba(255,215,190,.4)'; g.lineWidth = 5; g.beginPath(); g.ellipse(W * 0.84, H * 0.2, Math.min(112, W * 0.19), 18, -0.3, 0.35, Math.PI - 0.2); g.stroke();
  ball(W * 0.13, H * 0.34, 20, '#cfe3ff', '#6276b8');
  const hills = (y: number, amp: number, len: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y - amp * (Math.sin(x / len) + 0.6 * Math.sin(x / len * 2.3 + 2))); g.lineTo(W, H); g.fill(); };
  hills(ground - 34, 18, 90, '#4a2c74'); hills(ground - 12, 12, 60, '#3a245f');
  const d = g.createLinearGradient(0, ground, 0, H); d.addColorStop(0, '#2b7a6a'); d.addColorStop(0.12, '#1d4b57'); d.addColorStop(1, '#121a3a'); g.fillStyle = d; g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#4ff0b0'; g.fillRect(0, ground, W, 2);
  for (let x = 0; x < W; x += 9) { g.fillStyle = r() < 0.5 ? '#39c79a' : '#2a9a80'; g.beginPath(); g.moveTo(x, ground + 2); g.lineTo(x + 2 + r() * 3, ground - 4 - r() * 5); g.lineTo(x + 6, ground + 2); g.fill(); }
  for (let i = 0; i < W / 14; i++) { g.fillStyle = 'rgba(120,255,210,.1)'; g.beginPath(); g.ellipse(r() * W, ground + 18 + r() * (H - ground), 5 + r() * 14, 3 + r() * 4, 0, 0, 7); g.fill(); }
}

function eyes(g: G, dx: number, y: number, r: number, lx: number, angry: boolean) {
  for (const s of [-1, 1]) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * dx, y, r, 0, 7); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(s * dx + lx * r * 0.4, y + r * 0.25, r * 0.52, 0, 7); g.fill();
    if (angry) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(s * (dx + r), y - r * 1.3); g.lineTo(s * (dx - r), y - r * 0.6); g.stroke(); }
  }
}
export function drawAlien(g: G, a: Alien, t: number, cartX: number) {
  const beat = Math.sin(t * 5 + a.col * 0.9 + a.row), lx = Math.max(-1, Math.min(1, (cartX - a.x) / 90)), C = COLOR[a.kind];
  g.save(); g.translate(a.x, a.y);
  if (a.charge > 0) g.translate(Math.sin(t * 60) * 1.6, 0);
  if (a.mode === 'dive') g.rotate(Math.max(-0.5, Math.min(0.5, -a.vx / 200)));
  g.scale(1 + beat * 0.05, 1 - beat * 0.05);
  g.lineWidth = 2.5; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.fillStyle = a.flash > 0 ? '#fff' : C;
  const open = a.charge > 0;
  switch (a.kind) {
    case 'puff': {
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 5, -10); g.quadraticCurveTo(s * 7, -18, s * 11, -17); g.stroke(); g.beginPath(); g.arc(s * 11, -17, 2.6, 0, 7); g.fill(); g.stroke(); }
      g.beginPath(); for (let i = 0; i <= 24; i++) { const q = i / 24 * Math.PI * 2, R = 13.5 + Math.cos(q * 8 + t * 2) * 1.6; g.lineTo(Math.cos(q) * R, Math.sin(q) * R); } g.closePath(); g.stroke(); g.fill();
      eyes(g, 5, -2, 4, lx, false);
      g.fillStyle = INK; g.beginPath(); open ? g.ellipse(0, 6, 4, 4.5, 0, 0, 7) : g.arc(0, 4.5, 3.4, 0, Math.PI); g.fill();
      break;
    }
    case 'chomp': {
      g.beginPath(); g.roundRect(-15, -13, 30, 26, 11); g.stroke(); g.fill();
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 13, 13, 4, 3.5, 0, 0, 7); g.stroke(); g.fill(); }
      eyes(g, 6, -6, 4, lx, true);
      g.fillStyle = '#5b1742'; g.beginPath(); g.roundRect(-11, 1, 22, open ? 11 : 8, 4); g.fill();
      g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 4.2 - 2, 1); g.lineTo(i * 4.2 + 2, 1); g.lineTo(i * 4.2, 5); g.fill(); }
      if (a.hp < a.max) { g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(8, -13); g.lineTo(5, -8); g.lineTo(9, -5); g.stroke(); }
      break;
    }
    case 'zip': {
      const f = Math.sin(t * 24 + a.id);
      g.fillStyle = 'rgba(255,255,255,.75)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 13, -5, 8, 4 + f * 2, s * -0.5, 0, 7); g.stroke(); g.fill(); }
      g.fillStyle = a.flash > 0 ? '#fff' : C; g.beginPath(); g.moveTo(0, 15); g.quadraticCurveTo(-13, 2, -10, -7); g.quadraticCurveTo(0, -17, 10, -7); g.quadraticCurveTo(13, 2, 0, 15); g.stroke(); g.fill();
      g.fillStyle = '#c9721a'; g.fillRect(-6, 4, 12, 3);
      eyes(g, 4.2, -4, 3.6, lx, a.mode === 'dive');
      break;
    }
    case 'boss': {
      g.lineWidth = 4;
      for (let i = -2; i <= 2; i++) { g.strokeStyle = INK; g.lineWidth = 11; const q = Math.sin(t * 3 + i) * 7; g.beginPath(); g.moveTo(i * 15, 22); g.quadraticCurveTo(i * 17 + q, 38, i * 20 - q, 48); g.stroke(); g.strokeStyle = C; g.lineWidth = 6; g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 4; g.fillStyle = a.flash > 0 ? '#fff' : C; g.beginPath(); g.ellipse(0, 0, 46, 34, 0, 0, 7); g.stroke(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.2)'; for (const [x, y, r] of [[-26, -14, 6], [-12, -24, 4], [22, -20, 7], [32, -4, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      eyes(g, 15, -6, 10, lx, true);
      g.fillStyle = '#471056'; g.beginPath(); g.ellipse(0, 16, 20, open ? 13 : 7, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 8 - 3.5, 10); g.lineTo(i * 8 + 3.5, 10); g.lineTo(i * 8, 17); g.fill(); }
      break;
    }
  }
  g.restore();
  if (a.pod) drawSpore(g, a.x, a.y + 17 + beat, 5.5, t, a.hue);
}
export function drawSpore(g: G, x: number, y: number, r: number, t: number, hue: Hue = 'gold') {
  const c = SPORE[hue];
  g.fillStyle = `rgba(${c.glow},${0.25 + 0.12 * Math.sin(t * 7)})`; g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill();
  g.fillStyle = c.ball; g.strokeStyle = c.edge; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
  // a mark as well as a colour: three bars, a shield, a snowflake
  g.strokeStyle = c.edge; g.fillStyle = c.edge; g.lineWidth = r * 0.24; g.lineCap = 'round'; g.beginPath();
  if (hue === 'gold') { for (const s of [-1, 0, 1]) { g.moveTo(x + s * r * 0.4, y + r * 0.4); g.lineTo(x + s * r * 0.4, y - r * (s ? 0.2 : 0.5)); } g.stroke(); }
  else if (hue === 'pink') { g.moveTo(x - r * 0.45, y - r * 0.4); g.lineTo(x + r * 0.45, y - r * 0.4); g.lineTo(x + r * 0.38, y + r * 0.1); g.lineTo(x, y + r * 0.6); g.lineTo(x - r * 0.38, y + r * 0.1); g.fill(); }
  else { for (let i = 0; i < 3; i++) { const q = i * Math.PI / 3 + 0.5; g.moveTo(x - Math.cos(q) * r * 0.6, y - Math.sin(q) * r * 0.6); g.lineTo(x + Math.cos(q) * r * 0.6, y + Math.sin(q) * r * 0.6); } g.stroke(); }
}
/** The slow mist that rises over a blue mushroom. */
export function drawMist(g: G, m: Shroom, t: number) {
  const w = mist(m), q = g.createLinearGradient(0, MIST_TOP, 0, SOIL); q.addColorStop(0, 'rgba(120,205,255,0)'); q.addColorStop(0.35, 'rgba(120,205,255,.2)'); q.addColorStop(1, 'rgba(120,205,255,.3)');
  g.fillStyle = q; g.beginPath(); g.roundRect(m.x - w, MIST_TOP, w * 2, SOIL - MIST_TOP, 26); g.fill();
  g.fillStyle = 'rgba(225,245,255,.7)';
  for (let i = 0; i < 9; i++) { const k = (t * 0.12 + i * 0.37) % 1; g.beginPath(); g.arc(m.x + Math.sin(i * 2.4 + t * 0.6) * w * 0.8, SOIL - k * (SOIL - MIST_TOP), 1.6 * (1 - k) + 0.5, 0, 7); g.fill(); }
}
export function drawShroom(g: G, m: Shroom, t: number) {
  const k = [0, 0.62, 0.85, 1.12][m.size], pop = 1 + Math.sin(m.pop * 20) * m.pop * 0.5, cap = SPORE[m.hue].cap;
  g.save(); g.translate(m.x, SOIL + 8); g.scale(k / pop * (m.hue === 'pink' ? 1.45 : 1), k * pop);
  g.fillStyle = 'rgba(140,255,220,.16)'; g.beginPath(); g.arc(0, -22, 34, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.fillStyle = '#f6ead8'; g.beginPath(); g.moveTo(-7, 0); g.quadraticCurveTo(-4, -14, -6, -22); g.lineTo(6, -22); g.quadraticCurveTo(4, -14, 7, 0); g.closePath(); g.stroke(); g.fill();
  g.fillStyle = cap; g.beginPath(); g.moveTo(-23, -18); g.quadraticCurveTo(-20, -42, 0, -43); g.quadraticCurveTo(20, -42, 23, -18); g.quadraticCurveTo(0, -11, -23, -18); g.stroke(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[-9, -29, 3.6], [6, -34, 3], [12, -23, 2.6], [-1, -21, 2.2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  if (m.hue === 'pink' && m.hp < m.size * 3) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(5, -42); g.lineTo(2, -34); g.lineTo(7, -29); if (m.hp < m.size * 3 - 1) { g.moveTo(-14, -36); g.lineTo(-9, -30); g.lineTo(-13, -24); } g.stroke(); }
  if (m.hue === 'gold') { g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 2.8, -9, 1.3, 0, 7); g.fill(); } const c = Math.max(0, 1 - m.t / SHROOM_RELOAD[m.size]); g.strokeStyle = `rgba(255,255,255,${0.3 + 0.5 * c})`; g.lineWidth = 2; g.beginPath(); g.arc(0, -46, 4, -Math.PI / 2, -Math.PI / 2 + c * 6.28); g.stroke(); }
  g.restore();
}
/** The gardener: a snail-shell hover cart with a seed cannon. */
export function drawCart(g: G, x: number, y: number, t: number, tilt: number, triple: number, hurt: boolean) {
  g.save(); g.translate(x, y + Math.sin(t * 4) * 1.2); g.rotate(tilt * 0.08);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 18, 22, 4, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.fillStyle = triple > 0 ? '#ffe36b' : '#7dffb2';   // cannon
  for (const s of triple > 0 ? [-0.35, 0, 0.35] : [0]) { g.save(); g.rotate(s); g.beginPath(); g.roundRect(-4, -27, 8, 16, 3); g.stroke(); g.fill(); g.restore(); }
  g.fillStyle = '#e9edff'; g.beginPath(); g.roundRect(-21, -5, 42, 17, 8); g.stroke(); g.fill();
  g.fillStyle = '#ff8f5a'; g.beginPath(); g.roundRect(-21, 4, 42, 8, 4); g.fill();
  g.fillStyle = hurt ? '#ffb3b3' : '#ffcf8f'; g.beginPath(); g.arc(0, -7, 9.5, 0, 7); g.stroke(); g.fill();        // driver
  g.fillStyle = '#e04f6d'; g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(-9, -20, 0, -20); g.quadraticCurveTo(9, -20, 12, -8); g.quadraticCurveTo(0, -12, -12, -8); g.stroke(); g.fill();
  g.fillStyle = '#fff'; for (const [a, b] of [[-5, -14], [4, -16], [7, -12]]) { g.beginPath(); g.arc(a, b, 1.7, 0, 7); g.fill(); }
  g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 3.3, -5.5, 1.5, 0, 7); g.fill(); }
  g.fillStyle = '#8ad8ff'; for (const s of [-1, 0, 1]) { g.beginPath(); g.ellipse(s * 12, 15 + Math.sin(t * 18 + s) * 1.2, 3.4, 2.4, 0, 0, 7); g.fill(); }
  g.restore();
}
