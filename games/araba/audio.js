// Web Audio API procedural sound synthesizer for Araba Yarışı
// Zero external files, zero latency, highly dynamic based on car RPM and physics.

let audioCtx = null;
let soundEnabled = true;

// Continuous audio nodes for engine and wind
let engineOsc1 = null;
let engineOsc2 = null;
let engineFilter = null;
let engineGain = null;

let windNoise = null;
let windFilter = null;
let windGain = null;

let screechGain = null;
let screechFilter = null;

function getContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// Generate a white noise buffer
function createNoiseBuffer(ctx, seconds = 2) {
  const bufferSize = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function initAudio() {
  const ctx = getContext();
  if (!ctx || engineGain) return;

  try {
    // 1. Dual oscillator engine synthesizer (sawtooth + triangle for rich growl)
    engineOsc1 = ctx.createOscillator();
    engineOsc2 = ctx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc2.type = 'triangle';

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    engineOsc1.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    engineOsc1.start();
    engineOsc2.start();

    // 2. Wind rush noise generator
    const noiseBuffer = createNoiseBuffer(ctx, 3);
    windNoise = ctx.createBufferSource();
    windNoise.buffer = noiseBuffer;
    windNoise.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 400;
    windFilter.Q.value = 1.2;

    windGain = ctx.createGain();
    windGain.gain.value = 0;

    windNoise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windNoise.start();

    // 3. Tire screech noise channel
    const screechNoise = ctx.createBufferSource();
    screechNoise.buffer = noiseBuffer;
    screechNoise.loop = true;

    screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1800;
    screechFilter.Q.value = 3.5;

    screechGain = ctx.createGain();
    screechGain.gain.value = 0;

    screechNoise.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(ctx.destination);
    screechNoise.start();
  } catch (e) {
    console.warn('Web Audio init skipped:', e);
  }
}

export function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  if (!soundEnabled) {
    if (engineGain) engineGain.gain.value = 0;
    if (windGain) windGain.gain.value = 0;
    if (screechGain) screechGain.gain.value = 0;
  }
}

export function isSoundEnabled() {
  return soundEnabled;
}

// Update continuous sound loops based on car speed, throttle, and tire load
export function updateAudioFrame(speedKmh, throttle = 1, braking = false, isDrifting = false, isPlaying = true) {
  if (!soundEnabled || !isPlaying) {
    if (engineGain) engineGain.gain.setTargetAtTime(0, audioCtx?.currentTime || 0, 0.05);
    if (windGain) windGain.gain.setTargetAtTime(0, audioCtx?.currentTime || 0, 0.05);
    if (screechGain) screechGain.gain.setTargetAtTime(0, audioCtx?.currentTime || 0, 0.05);
    return;
  }

  const ctx = getContext();
  if (!ctx) return;
  if (!engineGain) initAudio();
  if (!engineGain) return;

  const now = ctx.currentTime;

  // Engine Pitch (RPM formula: simulated 4-speed gearbox feeling)
  const normSpeed = Math.max(0, speedKmh);
  const gearSpeed = (normSpeed % 45) + 20;
  const baseFreq = 42 + gearSpeed * 1.8 + (throttle ? 18 : 0);
  const filterFreq = 180 + normSpeed * 4.5 + (throttle ? 220 : 0);

  engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
  engineOsc2.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
  engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.04);

  const targetEngineGain = Math.min(0.22, 0.07 + normSpeed * 0.0009 + (throttle ? 0.04 : 0));
  engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.04);

  // Wind Rush (kicks in above 60 km/h)
  const windAmount = normSpeed > 50 ? Math.min(0.18, ((normSpeed - 50) / 120) * 0.16) : 0;
  windGain.gain.setTargetAtTime(windAmount, now, 0.08);
  windFilter.frequency.setTargetAtTime(300 + normSpeed * 3, now, 0.08);

  // Tire Screech (during hard turns or high-speed braking)
  let targetScreech = 0;
  if (braking && normSpeed > 35) targetScreech = 0.14;
  else if (isDrifting && normSpeed > 40) targetScreech = 0.11;
  screechGain.gain.setTargetAtTime(targetScreech, now, 0.03);
}

// One-shot SFX: Makas / Close-call thrill whoosh
export function playCloseCall() {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // High melodic ping
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(1760, now + 0.18);

  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.24);

  // Air swoosh
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, 0.3);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1200, now);
  filter.frequency.exponentialRampToValueAtTime(400, now + 0.2);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.15, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.22);
}

// One-shot SFX: Nitro ignition & roar
export function playNitroIgnite() {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(480, now + 0.25);

  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

// One-shot SFX: Coin collected
export function playCoin() {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(987.77, now); // B5
  osc.frequency.setValueAtTime(1318.51, now + 0.08); // E6

  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

// One-shot SFX: Crash metal crunch and explosion
export function playCrash() {
  if (!soundEnabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1. Low explosion thud
  const osc = ctx.createOscillator();
  const oGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(25, now + 0.4);

  oGain.gain.setValueAtTime(0.35, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

  osc.connect(oGain);
  oGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);

  // 2. Heavy crunch noise
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, 0.8);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(150, now + 0.6);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.4, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.7);
}
