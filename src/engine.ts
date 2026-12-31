// Alien Rows rules: hungry aliens come down in rows over a mushroom moon. Some carry a glowing spore.
// Pop a carrier and its spore falls. Catch it for a power you use now, or let it land and it grows into a
// mushroom that helps for longer. Each colour does its own thing:
//   gold  catch: triple shots        grow: a mushroom that shoots back
//   pink  catch: a shield            grow: wide, tough cover
//   blue  catch: slows every alien   grow: a mist that slows shots and divers

export const W = 400, WIDE = 760, H = 600;   // the field is 400 across on an upright screen, 760 on a wide one
export const CART_Y = 572, SOIL = 548, LAND_LINE = 505;
export type Level = 'easy' | 'normal' | 'hard';
export type Kind = 'puff' | 'chomp' | 'zip' | 'boss';
export type Pattern = 'march' | 'sway' | 'split' | 'ring' | 'snake' | 'boss';
export type Hue = 'gold' | 'pink' | 'blue';
export interface Spore { x: number; y: number; hue?: Hue }
export interface Alien {
  hue?: Hue;   // the colour of the spore it carries
  id: number; kind: Kind; hp: number; max: number; col: number; row: number; pod: boolean;
  x: number; y: number; mode: 'row' | 'dive' | 'back'; t: number; vx: number; charge: number; flash: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number }
export interface Shroom { x: number; size: number; hp: number; t: number; pop: number; hue: Hue }
export type Event =
  | { type: 'fire' } | { type: 'puff'; x: number } | { type: 'hit'; x: number; y: number } | { type: 'pop'; x: number; y: number; kind: Kind; points: number }
  | { type: 'spore'; hue: Hue } | { type: 'shield' } | { type: 'grow'; x: number; size: number; hue: Hue } | { type: 'catch'; hue: Hue } | { type: 'block'; x: number; size: number }
  | { type: 'ashot' } | { type: 'dive' } | { type: 'hurt'; why: 'shot' | 'bump' | 'landed' } | { type: 'wave'; wave: number } | { type: 'clear'; bonus: number } | { type: 'life' } | { type: 'over' };

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const TUNE = {
  easy: { speed: 0.7, fire: 1.75, shot: 125, dive: 8, lives: 4 },
  normal: { speed: 1, fire: 1.15, shot: 165, dive: 5.5, lives: 3 },
  hard: { speed: 1.3, fire: 0.75, shot: 205, dive: 3.8, lives: 3 },
};
const ORDER: Pattern[] = ['march', 'sway', 'split', 'ring', 'boss', 'snake', 'march', 'ring', 'split', 'boss'];
export const pattern = (wave: number) => ORDER[(wave - 1) % ORDER.length];
export const MAX_SHROOMS = 7, MAX_SIZE = 3, SLOW_TIME = 4, TRIPLE_TIME = 6;
/** New colours arrive one wave at a time. */
export const huesFor = (wave: number): Hue[] => wave < 2 ? ['gold'] : wave < 3 ? ['gold', 'pink'] : ['gold', 'pink', 'blue'];
/** How far to each side a mushroom covers, and how far a blue one's mist reaches. */
export const reach = (m: Shroom) => 13 + m.size * (m.hue === 'pink' ? 8 : 4);
export const mist = (m: Shroom) => 44 + m.size * 18;
export const MIST_TOP = SOIL - 210;

/** Seconds between a gold mushroom's shots, by size. */
export const SHROOM_RELOAD = [0, 3.4, 2.5, 1.8];

export class Game {
  wave: number; score = 0; lives: number; phase: 'intro' | 'play' | 'hurt' | 'clear' | 'over' = 'intro';
  timer = 0; t = 0; x = W / 2; firing = false; move = 0; invuln = 0; triple = 0; shield = false; slow = 0;
  aliens: Alien[] = []; shots: Shot[] = []; ashots: Shot[] = []; spores: Spore[] = []; shrooms: Shroom[] = [];
  total = 1; ph = 0; fx = 0; fy = 0; dir = 1; drop = 0; popped = 0;
  events: Event[] = [];
  private r: () => number; private id = 1; private cool = 0; private nextShot = 1.5; private nextDive = 6; private podHits = 0;

  constructor(public diff: Level = 'normal', wave = 1, seed = (Math.random() * 1e9) | 0, public w = W) {
    this.x = w / 2; this.wave = wave; this.r = rng(seed); this.lives = this.tune.lives; this.spawn();
  }
  get tune() { return TUNE[this.diff]; }
  get pattern() { return pattern(this.wave); }
  get wide() { return this.w > 500; }
  get cols() { return this.pattern === 'split' ? (this.wide ? 12 : 8) : this.wide ? 11 : 7; }
  get ringIn() { return this.wide ? 9 : 7; }
  drain() { const e = this.events; this.events = []; return e; }
  /** everything gets a little faster each wave, up to a point */
  get pace() { return this.tune.speed * Math.min(1.7, 1 + 0.045 * (this.wave - 1)); }

  spawn() {
    const n = this.wave, p = this.pattern, round = Math.floor((n - 1) / 5);
    this.aliens = []; this.ashots = []; this.shots = [];   // spores still falling from the last wave keep falling
    this.ph = this.fx = this.fy = this.drop = this.podHits = 0; this.dir = 1;
    const add = (kind: Kind, col: number, row: number) => { const hp = kind === 'boss' ? 18 + 6 * round : kind === 'chomp' ? 2 : 1; this.aliens.push({ id: this.id++, kind, hp, max: hp, col, row, pod: false, x: 0, y: -60, mode: 'row', t: 0, vx: 0, charge: 0, flash: 0 }); };
    const rows = Math.min(5, 3 + Math.floor(n / 4));
    const kindFor = (row: number): Kind => (row === 0 && n >= 3 ? 'chomp' : row === 1 && n >= 2 ? 'zip' : 'puff');
    if (p === 'boss') { add('boss', 0, 0); for (let i = 0; i < Math.min(8, 2 + round); i++) add(round && i % 2 ? 'zip' : 'puff', i, 1); }
    else if (p === 'ring') { for (let i = 0; i < this.ringIn; i++) add(i % 2 ? 'zip' : 'chomp', i, 0); for (let i = 0; i < Math.min(14, 11 + round) + (this.wide ? 4 : 0); i++) add('puff', i, 1); }
    else if (p === 'snake') for (let i = 0; i < Math.min(28, 20 + round * 2) + (this.wide ? 6 : 0); i++) add(i % 7 === 0 ? 'chomp' : i % 3 === 0 ? 'zip' : 'puff', i, 0);
    else for (let y = 0; y < rows; y++) for (let x = 0; x < this.cols; x++) add(kindFor(y), x, y);
    const small = this.aliens.filter(a => a.kind !== 'boss');
    const pods = Math.max(3, Math.round(small.length / 4));
    for (let i = 0; i < pods && i < small.length; i++) { let a; do a = small[Math.floor(this.r() * small.length)]; while (a.pod); a.pod = true; const hs = huesFor(n); a.hue = hs[(i + n) % hs.length]; }
    this.total = this.aliens.length; this.nextShot = 1.4; this.nextDive = this.tune.dive;
    this.phase = 'intro'; this.timer = 1.6;
    this.place(); this.events.push({ type: 'wave', wave: n });
  }
  /** where an alien belongs in the formation right now */
  slot(a: Alien): { x: number; y: number } {
    const n = this.total, W = this.w, mid = (this.cols - 1) / 2, big = this.wide ? 1 : 0;
    if (a.kind === 'boss') return { x: W / 2 + Math.sin(this.ph * 0.8) * (100 + 40 * big), y: 130 + Math.sin(this.ph * 1.7) * 26 + this.fy };
    switch (this.pattern) {
      case 'march': return { x: W / 2 + (a.col - mid) * 42 + this.fx, y: 90 + a.row * 38 + this.fy };
      case 'sway': return { x: W / 2 + (a.col - mid) * 44 + Math.sin(this.ph * 1.25 + a.row * 0.75) * (48 + 72 * big), y: 90 + a.row * 38 + this.fy };
      case 'split': { const h = this.cols / 2, s = a.col < h ? -1 : 1; return { x: W / 2 + s * (28 + (s < 0 ? h - 1 - a.col : a.col - h) * 38) + Math.sin(this.ph) * (34 + 36 * big) * (a.row % 2 ? -1 : 1), y: 90 + a.row * 38 + this.fy + s * Math.sin(this.ph * 0.7) * 34 }; }
      case 'ring': { const k = a.row ? n - this.ringIn : this.ringIn, q = (a.col / k) * Math.PI * 2 + this.ph * (a.row ? -0.45 : 0.7), rad = a.row ? 116 : 58; return { x: W / 2 + Math.sin(this.ph * 0.6) * (60 + 50 * big) + Math.cos(q) * rad * (1 + 0.6 * big), y: 185 + Math.sin(q) * rad * 0.85 + this.fy }; }
      case 'snake': {
        const L = W - 80, D = 36, s = this.fx - a.col * 36;
        if (s < 0) return { x: 40, y: 84 + s };
        const run = Math.floor(s / (L + D)), k = s - run * (L + D), right = run % 2 === 0;
        const along = Math.min(L, k), y = 84 + run * D + Math.max(0, k - L);
        return { x: right ? 40 + along : W - 40 - along, y };
      }
      default: { const q = (a.col / Math.max(1, n - 1)) * Math.PI * 2 + this.ph * 1.1; const boss = this.aliens.find(b => b.kind === 'boss'); const bx = boss?.x ?? W / 2, by = boss?.y ?? 130; return { x: bx + Math.cos(q) * 78, y: by + Math.sin(q) * 62 }; }
    }
  }
  private place() { for (const a of this.aliens) if (a.mode === 'row') { const s = this.slot(a); a.x = s.x; a.y = s.y; } }

  step(dt: number) {
    this.t += dt;
    if (this.phase === 'over') return;
    if (this.phase === 'hurt') {
      if ((this.timer -= dt) > 0) return;
      if (this.lives <= 0) { this.phase = 'over'; this.events.push({ type: 'over' }); return; }
      this.phase = 'play'; this.invuln = 2; this.ashots = [];
      for (const a of this.aliens) if (a.mode === 'dive') a.mode = 'back';
    }
    if (this.phase === 'intro' && (this.timer -= dt) <= 0) this.phase = 'play';
    if (this.phase === 'clear') { this.moveCart(dt); this.stepSpores(dt); this.stepShots(dt); if ((this.timer -= dt) <= 0) { this.wave++; this.spawn(); } return; }
    this.invuln = Math.max(0, this.invuln - dt); this.triple = Math.max(0, this.triple - dt); this.slow = Math.max(0, this.slow - dt);
    const adt = this.slow > 0 ? dt * 0.45 : dt;   // time for the aliens
    this.moveCart(dt); this.formation(adt); this.stepShots(dt); this.stepSpores(dt);
    if (this.phase === 'play') { this.attack(adt); this.stepAlienShots(adt); this.stepShrooms(dt); this.touching(); }
    if (this.phase === 'play' && !this.aliens.length) {
      const bonus = 100 + 20 * this.shrooms.reduce((s, m) => s + m.size, 0); this.score += bonus;
      this.phase = 'clear'; this.timer = 2.2; this.ashots = []; this.events.push({ type: 'clear', bonus });
      if (this.pattern === 'boss' && this.lives < 5) { this.lives++; this.events.push({ type: 'life' }); }
    }
  }
  private moveCart(dt: number) {
    this.x = Math.max(20, Math.min(this.w - 20, this.x + this.move * (this.wide ? 400 : 270) * dt));
    this.cool -= dt;
    if (this.firing && this.cool <= 0) {
      this.cool = this.wide ? 0.25 : 0.3;
      this.shots.push({ x: this.x, y: CART_Y - 26, vx: 0, vy: -520 });
      if (this.triple > 0) for (const s of [-1, 1]) this.shots.push({ x: this.x + s * 8, y: CART_Y - 20, vx: s * 70, vy: -510 });
      this.events.push({ type: 'fire' });
    }
  }
  private formation(dt: number) {
    const live = this.aliens.length / this.total, k = this.pace * (1 + 1.1 * (1 - live));
    this.ph += dt * k;
    const p = this.pattern;
    if (p === 'march') {
      const step = (this.wide ? 48 : 34) * k * dt;
      if (this.drop > 0) { const d = Math.min(this.drop, 60 * dt); this.drop -= d; this.fy += d; }
      this.fx += this.dir * step;
      const xs = this.aliens.filter(a => a.mode === 'row').map(a => a.x);
      if (xs.length && ((this.dir > 0 && Math.max(...xs) > this.w - 26) || (this.dir < 0 && Math.min(...xs) < 26))) { this.dir = this.dir > 0 ? -1 : 1; this.drop += 14; }
    } else if (p === 'snake') this.fx += (this.wide ? 92 : 62) * k * dt;
    else if (p !== 'boss') this.fy += (p === 'ring' ? 2.6 : 3.4) * k * dt;
    for (const a of this.aliens) {
      a.flash = Math.max(0, a.flash - dt); a.t += dt;
      const s = this.slot(a);
      if (a.mode === 'row') { a.x = s.x; a.y = s.y - (this.phase === 'intro' ? Math.max(0, this.timer / 1.6) ** 2 * (260 + a.row * 40) : 0); }
      else if (a.mode === 'dive') {
        a.vx += Math.sign(this.x - a.x) * 260 * dt; a.vx = Math.max(-130, Math.min(130, a.vx));
        const k = this.misty(a.x, a.y) ? 0.5 : 1;
        a.x = Math.max(14, Math.min(this.w - 14, a.x + a.vx * k * dt)); a.y += (150 + 40 * this.pace) * k * dt;
        if (a.y > H + 30) { a.mode = 'back'; a.y = -30; a.x = s.x; }
      } else {
        const dx = s.x - a.x, dy = s.y - a.y, d = Math.hypot(dx, dy), v = 460 * dt;
        if (d <= v + 1) a.mode = 'row'; else { a.x += dx / d * v; a.y += dy / d * v; }
      }
    }
    if (this.phase === 'play' && this.aliens.some(a => a.mode === 'row' ? a.y > LAND_LINE : a.mode === 'back' && this.slot(a).y > LAND_LINE + 20)) {
      this.hurt('landed');
      this.fy = Math.max(-40, this.fy - 190); if (p === 'snake') this.fx = Math.max(0, this.fx - 1900);
      this.place();
    }
  }
  private attack(dt: number) {
    const lively = this.aliens.filter(a => a.y > 20 && a.y < 440);
    for (const a of this.aliens) if (a.charge > 0 && (a.charge -= dt) <= 0) {
      a.charge = 0; this.events.push({ type: 'ashot' });
      const v = this.tune.shot * Math.min(1.35, 1 + 0.02 * this.wave);
      if (a.kind === 'boss') { const base = Math.atan2(this.x - a.x, CART_Y - a.y) * 0.6; for (const q of this.wave === 5 ? [-0.2, 0.2] : this.diff === 'hard' && this.wave > 10 ? [-0.45, -0.15, 0.15, 0.45] : [-0.4, 0, 0.4]) this.ashots.push({ x: a.x, y: a.y + 30, vx: Math.sin(base + q) * v, vy: Math.cos(base + q) * v }); }
      else this.ashots.push({ x: a.x, y: a.y + 12, vx: 0, vy: v });
    }
    this.nextShot -= dt;
    if (this.nextShot <= 0 && lively.length) {
      this.nextShot = (this.tune.fire / Math.min(1.5, 1 + 0.03 * (this.wave - 1))) * (0.6 + 0.8 * this.r()) * (this.wide ? 1.25 : 1) * ([2, 1.4][this.wave - 1] ?? (this.wave === 5 ? 1.3 : this.wave === 10 ? 1.3 : 1));   // gentle first waves and first bosses
      const boss = lively.find(a => a.kind === 'boss' && a.charge <= 0);
      // often one near the cart, so standing still is never safe for long
      const pick = boss && this.r() < 0.5 ? boss : this.r() < 0.4 ? [...lively].sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0] : lively[Math.floor(this.r() * lively.length)];
      if (pick.charge <= 0 && pick.mode === 'row') pick.charge = 0.45;
    }
    if (this.wave >= 2 && (this.nextDive -= dt) <= 0) {
      this.nextDive = this.tune.dive * (0.7 + 0.6 * this.r());
      const zips = lively.filter(a => a.mode === 'row' && a.kind === 'zip');
      const pool = zips.length ? zips : this.aliens.length <= 3 ? lively.filter(a => a.mode === 'row' && a.kind !== 'boss') : [];
      if (pool.length) { const a = pool[Math.floor(this.r() * pool.length)]; a.mode = 'dive'; a.vx = 0; this.events.push({ type: 'dive' }); }
    }
  }
  private stepShots(dt: number) {
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      for (const a of this.aliens) {
        const r = a.kind === 'boss' ? 44 : 17;
        if (Math.abs(s.x - a.x) < r && Math.abs(s.y - a.y) < r) { s.y = -99; this.damage(a); break; }
      }
    }
    this.shots = this.shots.filter(s => s.y > -20);
  }
  private damage(a: Alien) {
    a.hp--; a.flash = 0.12;
    if (a.kind === 'boss' && a.hp > 0 && ++this.podHits % 7 === 0) { const hs = huesFor(this.wave), hue = hs[Math.floor(this.r() * hs.length)]; this.spores.push({ x: a.x, y: a.y + 30, hue }); this.events.push({ type: 'spore', hue }); }
    if (a.hp > 0) { this.events.push({ type: 'hit', x: a.x, y: a.y }); return; }
    const points = ({ puff: 10, chomp: 20, zip: 30, boss: 500 }[a.kind]) * (a.mode === 'dive' ? 2 : 1);
    this.score += points; this.popped++;
    if (a.pod) { const hue = a.hue ?? 'gold'; this.spores.push({ x: a.x, y: a.y, hue }); this.events.push({ type: 'spore', hue }); }
    this.events.push({ type: 'pop', x: a.x, y: a.y, kind: a.kind, points });
    this.aliens.splice(this.aliens.indexOf(a), 1);
    if (a.kind === 'boss') for (const b of [...this.aliens]) this.damage(b);
  }
  private stepSpores(dt: number) {
    for (const s of this.spores) {
      s.y += 125 * dt;
      if (s.y >= SOIL) {
        if (Math.abs(s.x - this.x) < 28) {
          const hue = s.hue ?? 'gold';
          if (hue === 'gold') this.triple = TRIPLE_TIME; else if (hue === 'pink') this.shield = true; else this.slow = SLOW_TIME;
          this.score += 10; this.events.push({ type: 'catch', hue });
        } else this.plant(s.x, s.hue);
      }
    }
    this.spores = this.spores.filter(s => s.y < SOIL);
  }
  plant(x: number, hue: Hue = 'gold') {
    x = Math.max(24, Math.min(this.w - 24, x));
    const near = [...this.shrooms].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    let m = near && (Math.abs(near.x - x) < 34 || this.shrooms.length >= MAX_SHROOMS) ? near : null;
    if (m) m.size = Math.min(MAX_SIZE, m.size + 1); else { m = { x, size: 1, hp: 1, t: 2, pop: 0, hue }; this.shrooms.push(m); }
    m.hp = m.hue === 'pink' ? m.size * 3 : m.size + 1;
    m.pop = 0.4; this.events.push({ type: 'grow', x: m.x, size: m.size, hue: m.hue });
  }
  private stepShrooms(dt: number) {
    for (const m of this.shrooms) {
      m.pop = Math.max(0, m.pop - dt);
      if (m.hue === 'gold' && (m.t -= dt) <= 0) { m.t = SHROOM_RELOAD[m.size]; m.pop = 0.25; this.shots.push({ x: m.x, y: SOIL - 30, vx: 0, vy: -360 }); this.events.push({ type: 'puff', x: m.x }); }
    }
  }
  /** Is this spot inside a blue mushroom's mist? */
  misty(x: number, y: number) { return y > MIST_TOP && this.shrooms.some(m => m.hue === 'blue' && Math.abs(m.x - x) < mist(m)); }
  private bite(m: Shroom) { m.hp--; m.size = m.hue === 'pink' ? Math.ceil(m.hp / 3) : Math.min(m.size, m.hp); m.pop = 0.3; this.events.push({ type: 'block', x: m.x, size: m.size }); if (m.size <= 0) this.shrooms.splice(this.shrooms.indexOf(m), 1); }
  private stepAlienShots(dt: number) {
    for (const s of this.ashots) {
      const k = this.misty(s.x, s.y) ? 0.5 : 1;
      s.x += s.vx * k * dt; s.y += s.vy * k * dt;
      if (s.y > SOIL - 22 && s.y < SOIL + 6) { const m = this.shrooms.find(q => Math.abs(q.x - s.x) < reach(q)); if (m) { this.bite(m); s.y = H + 99; } }
      if (s.y > CART_Y - 18 && s.y < CART_Y + 14 && Math.abs(s.x - this.x) < 19) { s.y = H + 99; this.hurt('shot'); }
    }
    this.ashots = this.ashots.filter(s => s.y < H + 20);
  }
  private touching() {
    for (const a of this.aliens) if (a.mode === 'dive') {
      const m = this.shrooms.find(q => Math.abs(q.x - a.x) < Math.max(26, reach(q)) && Math.abs(SOIL - 8 - a.y) < 18);
      if (m) { this.bite(m); a.mode = 'back'; a.y = -30; continue; }
      if (Math.abs(a.x - this.x) < 30 && Math.abs(a.y - CART_Y) < 26) { this.hurt('bump'); a.mode = 'back'; a.y = -30; }
    }
  }
  private hurt(why: 'shot' | 'bump' | 'landed') {
    if (this.phase !== 'play' || (this.invuln > 0 && why !== 'landed')) return;
    if (this.shield && why !== 'landed') { this.shield = false; this.invuln = 1; this.events.push({ type: 'shield' }); return; }
    this.lives--; this.triple = 0; this.phase = 'hurt'; this.timer = 1.1; this.events.push({ type: 'hurt', why });
  }
}
