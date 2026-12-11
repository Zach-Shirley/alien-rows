import { CART_Y, W, type Game } from '../src/engine';
/** A simple player: dodges what is about to land on it, otherwise lines up with the lowest alien. */
export function drive(g: Game) {
  g.firing = true;
  const danger = (x: number) => {
    let d = 0;
    for (const s of g.ashots) { const t = (CART_Y - s.y) / s.vy; if (t > 0 && t < 0.9 && Math.abs(s.x + s.vx * t - x) < 28 && !g.shrooms.some(m => Math.abs(m.x - s.x) < 14)) d += 1 / (t + 0.1); }
    for (const a of g.aliens) if (a.mode === 'dive' && a.y > 350 && Math.abs(a.x - x) < 50) d += 3;
    return d;
  };
  let target = g.x; const low = [...g.aliens].sort((a, b) => b.y - a.y)[0];
  if (low) target = low.x;
  let best = g.x, bs = Infinity;
  for (let x = 20; x <= W - 20; x += 12) { const s = danger(x) * 400 + (danger((x + g.x) / 2) * 60) + Math.abs(x - target) + Math.abs(x - g.x) * 0.2; if (s < bs) { bs = s; best = x; } }
  g.move = Math.abs(best - g.x) < 5 ? 0 : Math.sign(best - g.x);
}
