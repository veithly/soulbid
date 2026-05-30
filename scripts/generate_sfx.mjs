import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sampleRate = 44100;
const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(rootDir, "public", "audio");

mkdirSync(outDir, { recursive: true });

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function createBuffer(seconds) {
  return new Float32Array(Math.ceil(seconds * sampleRate));
}

function waveSample(type, phase) {
  const cycle = phase / (Math.PI * 2);
  const frac = cycle - Math.floor(cycle);
  if (type === "square") return Math.sin(phase) >= 0 ? 1 : -1;
  if (type === "triangle")
    return 1 - 4 * Math.abs(Math.round(frac - 0.25) - (frac - 0.25));
  if (type === "saw") return 2 * frac - 1;
  return Math.sin(phase);
}

function envelope(progress, attack, release, decay = 1) {
  const a = Math.max(attack, 0.0001);
  const r = Math.max(release, 0.0001);
  let env = 1;
  if (progress < a) env = progress / a;
  if (progress > 1 - r) env = Math.min(env, (1 - progress) / r);
  return Math.max(0, env) ** decay;
}

function addOsc(buffer, options) {
  const start = Math.floor((options.start ?? 0) * sampleRate);
  const length = Math.floor(options.duration * sampleRate);
  const wave = options.wave ?? "sine";
  const gain = options.gain ?? 0.35;
  const attack = (options.attack ?? 0.01) / options.duration;
  const release = (options.release ?? 0.08) / options.duration;
  const decay = options.decay ?? 1;
  let phase = 0;

  for (let i = 0; i < length; i += 1) {
    const idx = start + i;
    if (idx >= buffer.length) break;
    const p = i / Math.max(1, length - 1);
    const freq =
      typeof options.freq === "function"
        ? options.freq(p)
        : options.endFreq
          ? options.freq * (options.endFreq / options.freq) ** p
          : options.freq;
    phase += (Math.PI * 2 * freq) / sampleRate;
    buffer[idx] +=
      waveSample(wave, phase) * gain * envelope(p, attack, release, decay);
  }
}

function addNoise(buffer, options) {
  const start = Math.floor((options.start ?? 0) * sampleRate);
  const length = Math.floor(options.duration * sampleRate);
  const random = rng(options.seed ?? 1);
  const gain = options.gain ?? 0.2;
  const attack = (options.attack ?? 0.005) / options.duration;
  const release = (options.release ?? 0.08) / options.duration;
  let last = 0;

  for (let i = 0; i < length; i += 1) {
    const idx = start + i;
    if (idx >= buffer.length) break;
    const p = i / Math.max(1, length - 1);
    const raw = random() * 2 - 1;
    const high = raw - last * 0.78;
    last = raw;
    buffer[idx] +=
      high * gain * envelope(p, attack, release, options.decay ?? 1);
  }
}

function addChord(buffer, start, notes, duration, options = {}) {
  notes.forEach((freq, index) => {
    addOsc(buffer, {
      start,
      duration,
      freq,
      wave: options.wave ?? "square",
      gain: (options.gain ?? 0.12) / Math.sqrt(notes.length),
      attack: options.attack ?? 0.015,
      release: options.release ?? 0.12,
      decay: options.decay ?? 1,
    });
    if (options.sparkle) {
      addOsc(buffer, {
        start: start + 0.02 + index * 0.015,
        duration: duration * 0.45,
        freq: freq * 4,
        wave: "sine",
        gain: 0.045,
        attack: 0.003,
        release: 0.06,
      });
    }
  });
}

function normalize(buffer) {
  let peak = 0;
  for (const sample of buffer) peak = Math.max(peak, Math.abs(sample));
  const scale = peak > 0.98 ? 0.98 / peak : 1;
  return Float32Array.from(buffer, (sample) =>
    Math.max(-1, Math.min(1, sample * scale)),
  );
}

function encodeWav(buffer) {
  const dataSize = buffer.length * 2;
  const wav = Buffer.alloc(44 + dataSize);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < buffer.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, buffer[i]));
    wav.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return wav;
}

function writeSfx(filename, buffer) {
  writeFileSync(join(outDir, filename), encodeWav(normalize(buffer)));
  console.log(`wrote public/audio/${filename}`);
}

function buttonCoin() {
  const b = createBuffer(0.26);
  addOsc(b, {
    duration: 0.08,
    freq: 880,
    wave: "square",
    gain: 0.16,
    release: 0.03,
  });
  addOsc(b, {
    start: 0.07,
    duration: 0.16,
    freq: 1320,
    wave: "square",
    gain: 0.12,
    release: 0.05,
  });
  addOsc(b, {
    start: 0.02,
    duration: 0.18,
    freq: 2640,
    wave: "sine",
    gain: 0.04,
    release: 0.08,
  });
  return b;
}

function countdownTick() {
  const b = createBuffer(0.18);
  addOsc(b, {
    duration: 0.08,
    freq: 1100,
    wave: "square",
    gain: 0.14,
    release: 0.02,
  });
  addNoise(b, { duration: 0.035, gain: 0.035, seed: 11, release: 0.02 });
  return b;
}

function countdownFinal() {
  const b = createBuffer(1.25);
  [0, 0.28, 0.56].forEach((start, i) => {
    addOsc(b, {
      start,
      duration: 0.12,
      freq: 880 + i * 220,
      wave: "square",
      gain: 0.13,
      release: 0.04,
    });
  });
  addOsc(b, {
    start: 0.88,
    duration: 0.34,
    freq: 1760,
    wave: "square",
    gain: 0.2,
    release: 0.1,
  });
  addOsc(b, {
    start: 0.9,
    duration: 0.26,
    freq: 3520,
    wave: "sine",
    gain: 0.055,
    release: 0.08,
  });
  return b;
}

function promptReveal() {
  const b = createBuffer(2.4);
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((freq, i) => {
    addOsc(b, {
      start: i * 0.16,
      duration: 0.38,
      freq,
      wave: "square",
      gain: 0.11,
      release: 0.12,
    });
    addOsc(b, {
      start: i * 0.16 + 0.03,
      duration: 0.3,
      freq: freq * 3,
      wave: "sine",
      gain: 0.03,
      release: 0.09,
    });
  });
  addChord(b, 1.08, [523.25, 659.25, 783.99], 0.75, {
    gain: 0.18,
    sparkle: true,
  });
  addNoise(b, {
    start: 1.05,
    duration: 0.35,
    gain: 0.04,
    seed: 21,
    release: 0.18,
  });
  return b;
}

function hammerHit() {
  const b = createBuffer(0.72);
  addOsc(b, {
    duration: 0.36,
    freq: 165,
    endFreq: 38,
    wave: "sine",
    gain: 0.55,
    attack: 0.002,
    release: 0.24,
    decay: 1.6,
  });
  addOsc(b, {
    start: 0.01,
    duration: 0.22,
    freq: 82,
    endFreq: 35,
    wave: "triangle",
    gain: 0.28,
    release: 0.18,
  });
  addNoise(b, {
    duration: 0.12,
    gain: 0.18,
    seed: 31,
    release: 0.08,
    decay: 1.8,
  });
  addNoise(b, {
    start: 0.08,
    duration: 0.28,
    gain: 0.05,
    seed: 32,
    release: 0.22,
    decay: 1.4,
  });
  return b;
}

function priceRoll() {
  const b = createBuffer(2.6);
  for (let i = 0; i < 18; i += 1) {
    const start = i * 0.09;
    const freq = 740 + i * 58;
    addOsc(b, {
      start,
      duration: 0.12,
      freq,
      wave: "square",
      gain: 0.055,
      release: 0.045,
    });
    addOsc(b, {
      start: start + 0.02,
      duration: 0.1,
      freq: freq * 2,
      wave: "sine",
      gain: 0.025,
      release: 0.04,
    });
  }
  addChord(b, 1.65, [659.25, 830.61, 987.77, 1318.51], 0.78, {
    gain: 0.2,
    sparkle: true,
  });
  addNoise(b, {
    start: 1.62,
    duration: 0.55,
    gain: 0.045,
    seed: 41,
    release: 0.3,
  });
  return b;
}

function cardFlip() {
  const b = createBuffer(0.52);
  addNoise(b, {
    duration: 0.36,
    gain: 0.09,
    seed: 51,
    attack: 0.04,
    release: 0.16,
  });
  addOsc(b, {
    start: 0.06,
    duration: 0.35,
    freq: (p) => 300 + p * 1400,
    wave: "triangle",
    gain: 0.05,
    release: 0.12,
  });
  addOsc(b, {
    start: 0.34,
    duration: 0.1,
    freq: 980,
    wave: "square",
    gain: 0.07,
    release: 0.04,
  });
  return b;
}

function highTierFanfare() {
  const b = createBuffer(4.2);
  const seq = [
    [0, [523.25, 659.25, 783.99]],
    [0.42, [659.25, 830.61, 987.77]],
    [0.84, [783.99, 987.77, 1174.66]],
    [1.36, [1046.5, 1318.51, 1567.98]],
    [2.05, [783.99, 987.77, 1318.51]],
  ];
  seq.forEach(([start, notes]) =>
    addChord(b, start, notes, 0.55, {
      wave: "square",
      gain: 0.19,
      sparkle: true,
    }),
  );
  addNoise(b, {
    start: 1.25,
    duration: 0.8,
    gain: 0.045,
    seed: 61,
    release: 0.5,
  });
  addNoise(b, {
    start: 2.8,
    duration: 1.1,
    gain: 0.035,
    seed: 62,
    release: 0.65,
  });
  return b;
}

function failPrice() {
  const b = createBuffer(2.1);
  addOsc(b, {
    start: 0.08,
    duration: 1.35,
    freq: 392,
    endFreq: 146.83,
    wave: "saw",
    gain: 0.18,
    attack: 0.04,
    release: 0.22,
  });
  addOsc(b, {
    start: 0.12,
    duration: 1.15,
    freq: 196,
    endFreq: 73.42,
    wave: "triangle",
    gain: 0.11,
    attack: 0.04,
    release: 0.25,
  });
  addOsc(b, {
    start: 1.48,
    duration: 0.18,
    freq: 120,
    wave: "sine",
    gain: 0.12,
    release: 0.08,
  });
  addNoise(b, {
    start: 1.45,
    duration: 0.16,
    gain: 0.06,
    seed: 71,
    release: 0.08,
  });
  return b;
}

function confettiPop() {
  const b = createBuffer(1.35);
  addNoise(b, { duration: 0.2, gain: 0.11, seed: 81, release: 0.16 });
  [1174.66, 1567.98, 2093, 2637.02, 3135.96].forEach((freq, i) => {
    addOsc(b, {
      start: 0.08 + i * 0.08,
      duration: 0.34,
      freq,
      wave: "sine",
      gain: 0.045,
      release: 0.22,
    });
  });
  addNoise(b, {
    start: 0.18,
    duration: 0.9,
    gain: 0.035,
    seed: 82,
    release: 0.6,
  });
  return b;
}

const sfx = {
  "button-coin.wav": buttonCoin,
  "countdown-tick.wav": countdownTick,
  "countdown-final.wav": countdownFinal,
  "prompt-reveal.wav": promptReveal,
  "hammer-hit.wav": hammerHit,
  "price-roll.wav": priceRoll,
  "card-flip.wav": cardFlip,
  "high-tier-fanfare.wav": highTierFanfare,
  "fail-price.wav": failPrice,
  "confetti-pop.wav": confettiPop,
};

for (const [filename, render] of Object.entries(sfx)) {
  writeSfx(filename, render());
}
