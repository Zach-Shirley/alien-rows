import { describe, expect, it } from 'vitest';
import { CART_Y, Game, W, WIDE, MAX_SHROOMS, MAX_SIZE, SOIL, pattern } from '../src/engine';
import { drive } from './bot';

const DT = 1 / 60;
const ready = (g: Game) => { while (g.phase === 'intro') g.step(DT); g.drain(); };

describe('waves', () => {
  it('every formation stays on screen sideways and can be shot', () => {
    for (let w = 1; w <= 20; w++) {
      const g = new Game('normal', w, w); ready(g);
      for (let t = 0; t < 25; t += DT) {
        g.invuln = 9; g.step(DT); if (g.phase !== 'play') break;
        for (const a of g.aliens) if (a.x < 8 || a.x > W - 8) throw new Error(`wave ${w} ${pattern(w)} t ${t.toFixed(1)} x ${a.x}`);
      }
      expect(g.aliens.some(a => a.pod)).toBe(true);
    }
  }, 60000);
  it('aliens that reach the ground cost a life and get pushed back up', () => {
    for (const w of [1, 2, 3, 4, 6]) {
      const g = new Game('hard', w, 3); ready(g); g.ashots = [];
      for (let t = 0; t < 240 && g.phase === 'play'; t += DT) { g.invuln = 9; for (const a of g.aliens) if (a.mode === 'dive') a.mode = 'back'; g.step(DT); }
      expect(g.drain().some(e => e.type === 'hurt' && e.why === 'landed')).toBe(true);
      const y = Math.max(...g.aliens.map(a => a.y)); expect(y).toBeLessThan(480);
    }
  }, 60000);
});
describe('spores and mushrooms', () => {
  it('a spore that lands grows a mushroom, landing again makes it bigger, up to three', () => {
    const g = new Game('easy', 1, 1); ready(g); g.x = 350;
    for (let i = 0; i < 5; i++) { g.spores.push({ x: 100 + i, y: SOIL - 1 }); g.step(DT); }
    expect(g.shrooms.length).toBe(1); expect(g.shrooms[0].size).toBe(MAX_SIZE);
    for (let x = 30; x < W; x += 36) g.plant(x);
    expect(g.shrooms.length).toBeLessThanOrEqual(MAX_SHROOMS);
  });
  it('catching a spore gives triple shots instead', () => {
    const g = new Game('easy', 1, 1); ready(g); g.x = 100; g.spores.push({ x: 100, y: SOIL - 1 }); g.step(DT);
    expect(g.shrooms.length).toBe(0); expect(g.triple).toBeGreaterThan(5);
    g.shots = []; g.firing = true; g.step(DT); expect(g.shots.length).toBe(3);
  });
  it('a mushroom stops a shot and shrinks; the cart behind it is safe', () => {
    const g = new Game('easy', 1, 1); ready(g); g.x = 100; g.plant(100); g.plant(100);
    g.ashots.push({ x: 100, y: SOIL - 40, vx: 0, vy: 200 });
    for (let i = 0; i < 30; i++) g.step(DT);
    expect(g.phase).toBe('play'); expect(g.shrooms[0].size).toBe(1);
  });
  it('a full-grown mushroom shoots back', () => {
    const g = new Game('easy', 1, 1); ready(g); for (let i = 0; i < 3; i++) g.plant(200);
    let puffs = 0; for (let t = 0; t < 6; t += DT) { g.invuln = 9; g.step(DT); puffs += g.drain().filter(e => e.type === 'puff').length; }
    expect(puffs).toBeGreaterThanOrEqual(2);
  });
});
describe('lives', () => {
  it('a hit costs one life, then the cart is safe for a moment', () => {
    const g = new Game('normal', 1, 1); ready(g);
    const hit = () => g.ashots.push({ x: g.x, y: CART_Y - 20, vx: 0, vy: 200 });
    hit(); g.step(DT); expect(g.lives).toBe(2);
    while (g.phase === 'hurt') g.step(DT);
    hit(); g.step(DT); expect(g.lives).toBe(2);
  });
});
describe('difficulty', () => {
  it('a simple bot gets further on easy than on hard', () => {
    const far = (d: 'easy' | 'hard') => { let n = 0; for (let i = 1; i <= 4; i++) { const g = new Game(d, 1, i); for (let t = 0, f = 0; t < 400 && g.phase !== 'over'; t += DT) { if (f++ % 4 === 0) drive(g); g.step(DT); } n += g.wave; } return n; };
    expect(far('easy')).toBeGreaterThan(far('hard'));
  }, 120000);
  it('no wave can stall: a diver on its way back always gets home, or the wave lands', () => {
    for (const w of [W, WIDE]) for (let wave = 2; wave <= 11; wave++) {
      const g = new Game('hard', wave, 3, w); g.lives = 1;
      for (let i = 0; i < 60; i++) g.step(1 / 30);
      g.aliens.splice(1); const a = g.aliens[0];
      for (let i = 0; i < 30 * 240 && g.phase === 'play'; i++) { g.invuln = 1; g.step(1 / 30); if (g.aliens.length) expect(a.y).toBeLessThan(700); }
    }
  });
});
