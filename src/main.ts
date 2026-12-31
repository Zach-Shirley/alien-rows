import './style.css';
import { CART_Y, Game, H as FH, SOIL, SLOW_TIME, TRIPLE_TIME, W as NARROW, WIDE, pattern, type Hue, type Kind, type Level } from './engine';
import { COLOR, SPORE, drawAlien, drawCart, drawMist, drawShroom, drawSpore, paintSky } from './art';
import { setRush, sfx } from './audio';
import { isMusicOn, isMuted, setMusic, setMuted, unlock } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene'), g = cv.getContext('2d')!;
const KEY = 'alien-rows.save';
const LEVELS: Level[] = ['easy', 'normal', 'hard'];
interface Save { diff: Level; wave: Record<Level, number>; best: Record<Level, number>; learned: number }
const save: Save = { diff: 'normal', wave: { easy: 1, normal: 1, hard: 1 }, best: { easy: 0, normal: 0, hard: 0 }, learned: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* a broken save starts fresh */ }
if (!LEVELS.includes(save.diff)) save.diff = 'normal';
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
/** waves 1, 6, 11… are checkpoints */
const checkpoint = (w: number) => Math.floor((w - 1) / 5) * 5 + 1;

let FW = innerWidth > innerHeight ? WIDE : NARROW;   // field width: wide screens get a wider field
let game = new Game('easy', 1, 7, FW);
let state: 'menu' | 'play' | 'paused' | 'over' = 'menu';
let W = 0, H = 0, S = 1, ox = 0, oy = 0, dpr = 1, clock = 0, shake = 0, tilt = 0, red = 0;
let sky: HTMLCanvasElement | null = null;
const pops: { x: number; y: number; text: string; t: number; hue: string }[] = [];
const bits: { x: number; y: number; vx: number; vy: number; t: number; color: string; r: number }[] = [];
const coarse = matchMedia('(pointer: coarse)').matches;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  const top = H < 520 ? 4 : 54;
  S = Math.min(W / FW, (H - top) / (FH + 6));
  ox = (W - FW * S) / 2; oy = top + (H - top - (FH + 6) * S) * 0.45;
  $('hint').style.setProperty('--side', `${Math.max(130, Math.min(190, ox - 14))}px`);
  sky = document.createElement('canvas'); sky.width = cv.width; sky.height = cv.height;
  sky.addEventListener('contextrestored', resize);   // the browser can drop it when graphics memory is short: paint it again
  const q = sky.getContext('2d')!; q.scale(dpr, dpr); paintSky(q, W, H, oy + (SOIL + 10) * S);
}
addEventListener('resize', resize); resize();

function draw() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#1b1848'; g.fillRect(0, 0, W, H);   // always wipe the last frame, even if the sky picture is lost
  if (sky) g.drawImage(sky, 0, 0, W, H);
  for (let i = 0; i < 14; i++) { const a = 0.5 + 0.5 * Math.sin(clock * (1 + i % 3 * 0.6) + i * 2); g.fillStyle = `rgba(255,255,255,${0.7 * a})`; g.beginPath(); g.arc((i * 0.137 % 1) * W, (i * 0.291 % 0.7) * H, 1.5, 0, 7); g.fill(); }
  g.save(); g.translate(ox + (Math.random() - 0.5) * shake * 12, oy + (Math.random() - 0.5) * shake * 12); g.scale(S, S);
  if (W > FW * S + 60) { // soft rails at the edges of the field on wide screens
    const top = -oy / S; for (const x of [0, FW]) { const q = g.createLinearGradient(x - 14, 0, x + 14, 0); q.addColorStop(0, 'rgba(140,200,255,0)'); q.addColorStop(0.5, 'rgba(140,200,255,.28)'); q.addColorStop(1, 'rgba(140,200,255,0)'); g.fillStyle = q; g.fillRect(x - 14, top, 28, SOIL + 10 - top); }
  }
  for (const m of game.shrooms) if (m.hue === 'blue') drawMist(g, m, clock);
  for (const m of game.shrooms) drawShroom(g, m, clock);
  for (const s of game.shots) { g.fillStyle = 'rgba(190,255,120,.35)'; g.beginPath(); g.ellipse(s.x, s.y + 5, 5, 12, 0, 0, 7); g.fill(); g.fillStyle = '#eaffb0'; g.beginPath(); g.ellipse(s.x, s.y, 3, 7, 0, 0, 7); g.fill(); }
  for (const a of game.aliens) if (a.y > -oy / S - 30) drawAlien(g, a, clock, game.x);
  for (const a of game.aliens) if (a.kind === 'boss') { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(a.x - 42, a.y - 54, 84, 8, 4); g.fill(); g.fillStyle = '#ff6fae'; g.beginPath(); g.roundRect(a.x - 41, a.y - 53, 82 * Math.max(0.04, a.hp / a.max), 6, 3); g.fill(); }
  for (const s of game.spores) drawSpore(g, s.x, s.y, 9, clock, s.hue);
  for (const s of game.ashots) { g.save(); g.translate(s.x, s.y); g.rotate(Math.atan2(-s.vx, s.vy)); g.fillStyle = 'rgba(255,70,30,.38)'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.fillStyle = '#ff4326'; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 1, 5, -0.4, Math.PI + 0.4); g.lineTo(0, -11); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  if (state !== 'menu') {
    if (!(game.phase === 'hurt' && game.lives <= 0 && game.timer < 0.8) && game.phase !== 'over' && (game.invuln <= 0 || Math.floor(clock * 12) % 2)) drawCart(g, game.x, CART_Y, clock, tilt, game.triple, game.phase === 'hurt');
    let by = CART_Y + 22;
    for (const [left, col] of [[game.triple / TRIPLE_TIME, SPORE.gold.ball], [game.slow / SLOW_TIME, SPORE.blue.ball]] as [number, string][]) if (left > 0) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(game.x - 20, by, 40, 4); g.fillStyle = col; g.fillRect(game.x - 20, by, 40 * left, 4); by += 6; }
    if (game.shield && game.phase !== 'over') { g.strokeStyle = SPORE.pink.ball; g.fillStyle = 'rgba(255,130,195,.16)'; g.lineWidth = 2.5; g.beginPath(); g.arc(game.x, CART_Y - 4, 31 + Math.sin(clock * 5), 0, 7); g.fill(); g.stroke(); }
  }
  for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 0.6); g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const p of pops) { g.globalAlpha = Math.max(0, Math.min(1, 2 - p.t * 2.4)); g.font = '900 16px ui-rounded, system-ui, sans-serif'; const x = Math.max(40, Math.min(FW - 40, p.x)); g.lineWidth = 4; g.strokeStyle = 'rgba(12,10,40,.85)'; g.strokeText(p.text, x, p.y - p.t * 34); g.fillStyle = p.hue; g.fillText(p.text, x, p.y - p.t * 34); }
  g.globalAlpha = 1; g.restore();
  if (game.slow > 0 && state !== 'menu') { g.fillStyle = `rgba(90,170,255,${0.13 * Math.min(1, game.slow * 2)})`; g.fillRect(0, 0, W, H); }
  if (red > 0) { g.fillStyle = `rgba(255,50,90,${red * 0.35})`; g.fillRect(0, 0, W, H); }
}
function burst(x: number, y: number, color: string, n: number, v = 130) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = v * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, color, r: 1.5 + Math.random() * 3 }); } }
const say = (x: number, y: number, text: string, hue = '#fff') => pops.push({ x, y, text, t: 0, hue });

// ---------- loop ----------
let last = performance.now(), acc = 0;
const keys = { l: false, r: false, f: false };
let finger: { id: number; x: number } | null = null;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (state !== 'paused') {
    clock += dt; shake = Math.max(0, shake - dt * 2.5); red = Math.max(0, red - dt * 2);
    for (const p of pops) p.t += dt;
    while (pops.length && pops[0].t > 0.85) pops.shift();
    for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 120 * dt; }
    while (bits.length && bits[0].t > 0.6) bits.shift();
  }
  if (state === 'play') {
    const was = game.x;
    game.move = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); game.firing = keys.f || !!finger;
    acc += dt; while (acc >= 1 / 120) { acc -= 1 / 120; game.step(1 / 120); }
    tilt += (Math.max(-1, Math.min(1, (game.x - was) / Math.max(dt, 0.004) / 270)) - tilt) * 0.2;
    setRush(game.phase === 'play' ? 1 - game.aliens.length / game.total : 0);
    events(); hud(); hints();
  }
  draw();
}
const NAMES: Record<string, string> = { march: 'The march', sway: 'The big sway', split: 'Two by two', ring: 'Rings', snake: 'The long train', boss: 'Big Gulp!' };
const CATCH: Record<Hue, string> = { gold: 'Triple shot!', pink: 'Shield!', blue: 'Slow aliens!' };
const GROWS: Record<Hue, string> = { gold: 'Shooter', pink: 'Tough cover', blue: 'Slow mist' };
const TIP: Record<Hue, string> = { gold: 'Gold: catch it for triple shots, or let it land to grow a shooter', pink: 'Pink: catch it for a shield, or let it land to grow tough cover', blue: 'Blue: catch it to slow the aliens, or let it land to grow a slow mist' };
const BIT: Record<Hue, number> = { gold: 4, pink: 8, blue: 16 };   // which colours this player has already used
const learn = (h: Hue) => { save.learned |= BIT[h]; };
function events() {
  for (const e of game.drain()) switch (e.type) {
    case 'fire': sfx('fire'); break;
    case 'puff': sfx('puff'); burst(e.x, SOIL - 40, '#b8ffd8', 5, 60); break;
    case 'hit': sfx('hit'); burst(e.x, e.y, '#fff', 4, 80); break;
    case 'pop': sfx(e.kind === 'boss' ? 'boss' : 'pop'); burst(e.x, e.y, COLOR[e.kind as Kind], e.kind === 'boss' ? 50 : 12, e.kind === 'boss' ? 260 : 130); if (e.kind === 'boss') shake = 0.8; say(e.x, e.y, `+${e.points}`, e.points >= 40 ? '#ffe36b' : '#fff'); break;
    case 'spore': sfx('spore'); break;
    case 'grow': sfx(e.size === 3 ? 'bloom' : 'grow'); burst(e.x, SOIL, SPORE[e.hue].ball, 10, 90); say(e.x, SOIL - 60, e.size === 3 ? 'Full grown!' : GROWS[e.hue], SPORE[e.hue].ball); learn(e.hue); break;
    case 'catch': sfx('catch'); burst(game.x, CART_Y - 10, SPORE[e.hue].ball, 14); say(game.x, CART_Y - 40, CATCH[e.hue], SPORE[e.hue].ball); learn(e.hue); break;
    case 'shield': sfx('block'); burst(game.x, CART_Y - 6, SPORE.pink.ball, 22, 170); say(game.x, CART_Y - 40, 'Shield used', SPORE.pink.ball); break;
    case 'block': sfx('block'); burst(e.x, SOIL - 14, '#f6ead8', 8, 90); break;
    case 'ashot': sfx('ashot'); break;
    case 'dive': sfx('dive'); break;
    case 'hurt': sfx('hurt'); shake = 1; red = 1; burst(game.x, CART_Y, '#ff8f5a', 22, 180); if (e.why === 'landed') banner('They landed!', game.lives > 0 ? 'Pushed back. Stop them sooner!' : ''); break;
    case 'wave': sfx('wave'); banner(`Wave ${e.wave}`, NAMES[pattern(e.wave)]); if (state === 'play') record(); break;
    case 'clear': sfx('clear'); banner('Wave cleared!', `+${e.bonus}`); record(); break;
    case 'life': sfx('life'); say(FW / 2, 420, 'Extra life!', '#ff9fb5'); break;
    case 'over': over(); break;
  }
}
function record() { const d = game.diff; save.wave[d] = Math.max(save.wave[d], checkpoint(game.wave)); save.best[d] = Math.max(save.best[d], game.score); store(); }
let hudTag = '';
function hud() {
  const tag = [game.lives, game.score, game.wave].join(); if (tag === hudTag) return; hudTag = tag;
  $('lives').textContent = game.lives > 3 ? `❤ ${game.lives}` : '❤'.repeat(Math.max(0, game.lives)) || '♡'; $('score').textContent = String(game.score); $('wave').textContent = String(game.wave);
}
function hints() {
  let text = '';
  if (!(save.learned & 1)) { text = coarse ? 'Hold and drag to move and shoot' : 'Arrow keys to move, hold Space to shoot'; if (game.popped >= 4) { save.learned |= 1; store(); } }
  else { const s = game.spores.find(q => !(save.learned & BIT[q.hue ?? 'gold'])); if (s) text = TIP[s.hue ?? 'gold']; }
  const h = $('hint'); if (h.textContent !== text) h.textContent = text; h.hidden = !text;
}
function banner(text: string, small = '') { const b = $('banner'); b.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); } b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

function start(wave: number) {
  FW = innerWidth > innerHeight ? WIDE : NARROW; resize();
  game = new Game(save.diff, wave, undefined, FW); hudTag = ''; acc = 0; pops.length = bits.length = 0; keys.l = keys.r = keys.f = false; finger = null;
  bestBefore = save.best[save.diff]; state = 'play'; show(null); $('hud').hidden = false; hud();
}
let bestBefore = 0;
function over() {
  state = 'over'; sfx('over'); record();
  const was = bestBefore, w = checkpoint(game.wave);
  $('end-score').textContent = String(game.score);
  $('end-text').textContent = `Reached wave ${game.wave}. ${game.score > was ? (was ? `New best score! It was ${was}.` : '') : `Your best is ${was}.`}`;
  $('again').textContent = w > 1 ? `Try again from wave ${w}` : 'Try again';
  $('hint').hidden = true; show('end');
}
function pause() { if (state !== 'play') return; state = 'paused'; record(); keys.l = keys.r = keys.f = false; finger = null; show('paused'); }
function resume() { if (state !== 'paused') return; state = 'play'; show(null); last = performance.now(); }
const OVER = ['menu', 'how', 'paused', 'end'];
function show(id: string | null) { for (const o of OVER) $(o).hidden = o !== id; (document.activeElement as HTMLElement | null)?.blur(); sync(); }
function menu() { state = 'menu'; $('hud').hidden = true; $('hint').hidden = true; FW = innerWidth > innerHeight ? WIDE : NARROW; resize(); game = new Game('easy', 1, 7, FW); game.phase = 'play'; game.aliens = []; ([[40, 'gold'], [110, 'pink'], [FW - 95, 'blue'], [FW - 35, 'gold']] as [number, Hue][]).forEach(([x, h]) => { game.plant(x, h); if (x !== 110) game.plant(x, h); }); show('menu'); }
function sync() {
  for (const d of LEVELS) $(`d-${d}`).setAttribute('aria-pressed', String(save.diff === d));
  const w = save.wave[save.diff], b = save.best[save.diff];
  $('play').textContent = w > 1 ? `Play from wave ${w}` : 'Play'; $('fresh').hidden = w < 2;
  $('records').textContent = b ? `Best score ${b}` : '';
  for (const id of ['mute', 'mute2', 'mute3']) { $(id).textContent = id === 'mute' ? (isMuted() ? '🔇' : '🔊') : isMuted() ? '🔇 Sound off' : '🔊 Sound on'; $(id).setAttribute('aria-pressed', String(!isMuted())); }
  for (const id of ['music', 'music3']) { $(id).textContent = isMusicOn() ? '♪ Music on' : '♪ Music off'; $(id).setAttribute('aria-pressed', String(isMusicOn())); }
}
const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', () => start(save.wave[save.diff])); click('fresh', () => start(1));
for (const d of LEVELS) click(`d-${d}`, () => { save.diff = d; store(); sync(); });
click('how-btn', () => show('how')); click('how-close', menu);
click('pause', pause); click('resume', resume); click('restart', () => start(checkpoint(game.wave))); click('quit', menu);
click('again', () => start(checkpoint(game.wave))); click('end-menu', menu);
for (const id of ['mute', 'mute2', 'mute3']) click(id, () => { setMuted(!isMuted()); sync(); if (id === 'mute') $(id).blur(); });
for (const id of ['music', 'music3']) click(id, () => { setMusic(!isMusicOn()); sync(); });

function key(e: KeyboardEvent, on: boolean) {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.l = on; else if (k === 'arrowright' || k === 'd') keys.r = on; else if (k === ' ' || k === 'arrowup' || k === 'w') keys.f = on; else return false;
  return true;
}
addEventListener('keydown', e => {
  unlock(); const k = e.key.toLowerCase();
  if (state === 'play' && key(e, true)) { e.preventDefault(); return; }
  if (e.repeat) return;
  if (k === 'enter' && document.activeElement === document.body) { if (state === 'over') { e.preventDefault(); $('again').click(); } else if (state === 'menu' && !$('menu').hidden) { e.preventDefault(); $('play').click(); } }
  if (k === 'm') { setMuted(!isMuted()); sync(); }
  if (k === 'p' || k === 'escape') { if (state === 'play') pause(); else if (state === 'paused') resume(); else if (k === 'escape') menu(); }
});
addEventListener('keyup', e => key(e, false));
// hold anywhere to shoot; slide to move
cv.addEventListener('pointerdown', e => { unlock(); if (state === 'play') finger = { id: e.pointerId, x: e.clientX }; });
addEventListener('pointermove', e => { if (!finger || e.pointerId !== finger.id || state !== 'play') return; if (game.phase !== 'hurt') game.x = Math.max(20, Math.min(FW - 20, game.x + (e.clientX - finger.x) / S * 1.3)); finger.x = e.clientX; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (finger && (e as PointerEvent).pointerId === finger.id) finger = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => { keys.l = keys.r = keys.f = false; pause(); });   // clicking into another window pauses too
addEventListener('contextmenu', e => e.preventDefault());

menu(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
(window as unknown as Record<string, unknown>).__rows = { get game() { return game; }, get state() { return state; }, start, save, keys };
