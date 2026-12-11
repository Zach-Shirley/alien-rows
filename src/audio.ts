import { fx, isMuted, mtof, music, noise, now, setup, tone } from './sound';

// Music: an original wobbly space march in E minor. It gets quicker as the rows thin out.
const ROOT = [40, 40, 43, 45, 40, 40, 36, 35];
const LEAD = [
  [76, -1, -1, 79, -1, -1, 78, 76], [71, -1, -1, -1, 74, -1, 76, -1], [74, -1, -1, 79, -1, -1, 83, -1], [81, -1, 79, -1, 76, -1, -1, -1],
  [76, -1, -1, 79, -1, -1, 78, 76], [83, -1, -1, -1, 79, -1, 76, -1], [72, -1, 76, -1, 79, -1, 76, -1], [75, -1, -1, 78, -1, -1, 81, -1],
];
let rush = 0;
export const setRush = (v: number) => { rush = v; };
setup('alien-rows', 0.32, (t, s) => {
  const bar = Math.floor(s / 8) % 8, pos = s % 8, r = ROOT[bar], round = Math.floor(s / 64) % 4;
  if (pos % 2 === 0) tone(music, t, mtof(r + (pos === 4 ? 7 : pos === 6 ? 12 : 0)), 0.16, 0.16, 'triangle');
  if (pos % 4 === 0) tone(music, t, 110, 0.3, 0.12, 'sine', 42);
  if (pos % 4 === 2) noise(music, t, 0.1, 0.08, 1900);
  if (pos % 2 === 1) noise(music, t, 0.025, 0.03, 7500, 'highpass');
  const n = LEAD[bar][pos];
  if (n > 0 && round > 0) { tone(music, t, mtof(n), 0.06, 0.28, 'sine', mtof(n) * 1.01, 0.03); tone(music, t, mtof(n + 12) * 1.004, 0.018, 0.2, 'triangle'); }
  return 0.235 - 0.07 * rush;
});

export type Sfx = 'fire' | 'puff' | 'hit' | 'pop' | 'boss' | 'spore' | 'grow' | 'bloom' | 'catch' | 'block' | 'ashot' | 'dive' | 'hurt' | 'wave' | 'clear' | 'life' | 'over' | 'click';
let chain = 0, lastPop = 0;
export function sfx(k: Sfx) {
  const t = now(); if (t === null || isMuted()) return;
  const seq = (ms: number[], gap: number, vol: number, dur: number, type: OscillatorType = 'triangle') => ms.forEach((m, i) => tone(fx, t + i * gap, mtof(m), vol, dur, type));
  switch (k) {
    case 'fire': tone(fx, t, 820, 0.05, 0.09, 'triangle', 380); break;
    case 'puff': noise(fx, t, 0.07, 0.15, 1400); tone(fx, t, 300, 0.06, 0.12, 'sine', 600); break;
    case 'hit': tone(fx, t, 260, 0.1, 0.08, 'square', 180); break;
    case 'pop': { chain = t - lastPop < 0.9 ? Math.min(chain + 1, 9) : 0; lastPop = t; const m = 67 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][chain]; tone(fx, t, mtof(m), 0.13, 0.12, 'triangle', mtof(m + 12)); noise(fx, t, 0.14, 0.12, 1100); break; }
    case 'boss': noise(fx, t, 0.35, 0.9, 300, 'lowpass'); seq([76, 71, 67, 64, 59], 0.08, 0.14, 0.2, 'square'); break;
    case 'spore': seq([88, 91], 0.07, 0.05, 0.2, 'sine'); break;
    case 'grow': tone(fx, t, 180, 0.16, 0.22, 'sine', 420); break;
    case 'bloom': seq([64, 68, 71, 76], 0.07, 0.11, 0.25); break;
    case 'catch': seq([71, 76, 79, 83, 88], 0.045, 0.1, 0.14); break;
    case 'block': noise(fx, t, 0.18, 0.12, 600); tone(fx, t, 240, 0.1, 0.1, 'triangle', 130); break;
    case 'ashot': tone(fx, t, 420, 0.035, 0.16, 'sawtooth', 200); break;
    case 'dive': tone(fx, t, 900, 0.06, 0.5, 'sawtooth', 260); break;
    case 'hurt': noise(fx, t, 0.35, 0.5, 500); tone(fx, t, 260, 0.16, 0.5, 'sawtooth', 60); break;
    case 'wave': seq([64, 67, 71], 0.1, 0.1, 0.2, 'square'); break;
    case 'clear': seq([64, 68, 71, 76, 80, 83], 0.08, 0.12, 0.28); break;
    case 'life': seq([83, 88, 92], 0.08, 0.1, 0.25); break;
    case 'over': seq([64, 62, 59, 52], 0.2, 0.14, 0.35); break;
    case 'click': tone(fx, t, 700, 0.07, 0.05, 'triangle'); break;
  }
}
