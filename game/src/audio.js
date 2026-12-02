// Aurora Ridge GP — sound, all synthesised with WebAudio: no audio files, no
// network. Engine hum follows speed, tyres hiss in a drift, and the countdown,
// lap chime and finish fanfare are short oscillator phrases.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidGain = null;
let muted = false;

export function initAudio() {
  window.addEventListener('pointerdown', ensureAudio, { once: true });
  window.addEventListener('keydown', ensureAudio, { once: true });
}

function ensureAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Engine: two detuned saws through a low-pass, pitch follows speed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 82;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    osc2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    osc2.start();
    engineOsc._mate = osc2;
    // Skid: looped white noise through a band-pass, gain driven by drift.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(band);
    band.connect(skidGain);
    skidGain.connect(ctx.destination);
    noise.start();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (engineGain) engineGain.gain.value = 0;
  if (skidGain) skidGain.gain.value = 0;
}
export function isMuted() { return muted; }

// Called every frame while racing: engine pitch from speed, skid from slip.
export function updateAudio(speedRatio, slip) {
  if (!ctx || muted) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const now = ctx.currentTime;
  engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.06, now, 0.05);
  engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165, now, 0.06);
  engineOsc._mate.frequency.setTargetAtTime(78 + speedRatio * 248, now, 0.06);
  skidGain.gain.setTargetAtTime(Math.min(0.09, slip * 0.12), now, 0.05);
}

function beep(freq, start, duration, type = 'sine', volume = 0.16) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.05);
}

export function playCountdownBeep(final) {
  beep(final ? 880 : 440, 0, final ? 0.5 : 0.18, 'square', final ? 0.2 : 0.12);
}

export function playLapChime() {
  beep(660, 0, 0.12);
  beep(990, 0.1, 0.2);
}

export function playFinishFanfare() {
  [523, 659, 784, 1047].forEach((freq, i) => beep(freq, i * 0.12, 0.22, 'triangle', 0.18));
}

export function playBump() {
  beep(140, 0, 0.09, 'sawtooth', 0.12);
}
