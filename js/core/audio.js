// Zero-Dependency Tactile Web Audio Synthesizer + Haptics

import { getSettings } from './storage.js';

let audioCtx = null;

// Warm C-major pentatonic scale frequencies spanning 2 octaves
const PENTATONIC = [
  261.63, 293.66, 329.63, 392.00, 440.00,
  523.25, 587.33, 659.25, 783.99, 880.00,
  1046.50, 1174.66, 1318.51,
];

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  if (!getSettings().sound) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, { type = 'sine', duration = 0.09, gain = 0.08, delay = 0, slideTo = null } = {}) {
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function haptic(pattern = 10) {
  if (!getSettings().haptics) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // iOS Safari ignores vibrate gracefully
  }
}

export function playStep(index = 0) {
  const note = PENTATONIC[Math.abs(index) % PENTATONIC.length];
  playTone(note, { type: 'triangle', duration: 0.085, gain: 0.065 });
  haptic(6);
}

export function playRetract(index = 0) {
  const note = PENTATONIC[Math.max(0, Math.abs(index) % PENTATONIC.length)] * 0.92;
  playTone(note, { type: 'sine', duration: 0.06, gain: 0.045 });
}

export function playCheckpoint() {
  playTone(587.33, { type: 'triangle', duration: 0.11, gain: 0.08 });
  playTone(880.0, { type: 'sine', duration: 0.16, gain: 0.075, delay: 0.05 });
  haptic(14);
}

export function playMarkX() {
  playTone(340, { type: 'triangle', duration: 0.045, gain: 0.045, slideTo: 260 });
  haptic(5);
}

export function playPlaceQueen() {
  playTone(523.25, { type: 'triangle', duration: 0.1, gain: 0.08 });
  playTone(783.99, { type: 'sine', duration: 0.15, gain: 0.075, delay: 0.045 });
  haptic(16);
}

export function playErase() {
  playTone(250, { type: 'sine', duration: 0.05, gain: 0.04, slideTo: 190 });
}

export function playBump() {
  playTone(150, { type: 'sawtooth', duration: 0.08, gain: 0.05, slideTo: 95 });
  haptic([12, 24, 12]);
}

export function playHint() {
  playTone(659.25, { type: 'sine', duration: 0.1, gain: 0.065 });
  playTone(987.77, { type: 'sine', duration: 0.16, gain: 0.06, delay: 0.07 });
}

export function playBonus() {
  playTone(523.25, { type: 'triangle', duration: 0.09, gain: 0.07 });
  playTone(659.25, { type: 'triangle', duration: 0.09, gain: 0.07, delay: 0.06 });
  playTone(1046.5, { type: 'sine', duration: 0.18, gain: 0.08, delay: 0.12 });
  haptic([14, 28, 18]);
}

export function playWin() {
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((f, idx) => {
    playTone(f, { type: 'triangle', duration: 0.34, gain: 0.075, delay: idx * 0.07 });
  });
  haptic([18, 40, 26]);
}
