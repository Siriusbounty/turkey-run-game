// All sound, synthesized with WebAudio: no audio files, nothing fetched.
// A gobble, jump chirps, pickup plucks, a thud, fanfares, and a little
// banjo-ish pluck loop for music. Created lazily on the first user gesture
// (browsers block audio before one) and muted with M.

const MELODY = [
  [523, 0.5], [659, 0.5], [784, 0.5], [659, 0.5],
  [587, 0.5], [698, 0.5], [880, 1.0], [698, 0.5],
  [784, 0.5], [659, 0.5], [587, 0.5], [523, 0.5],
  [587, 0.5], [659, 0.5], [587, 1.0], [0, 0.5],
];
const BASS = [131, 131, 196, 165, 131, 131, 196, 220];

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when, slideTo) {
    if (!context || muted) return;
    const start = context.currentTime + (when || 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type || 'square';
    oscillator.frequency.setValueAtTime(freq, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume || 0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume, when, lowpass) {
    if (!context || muted) return;
    const start = context.currentTime + (when || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 800;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume || 0.25, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function pluck(freq, when, volume) {
    if (!context || muted) return;
    const start = context.currentTime + (when || 0);
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(freq, start);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume || 0.18, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    oscillator.connect(gain);
    gain.connect(musicGain);
    oscillator.start(start);
    oscillator.stop(start + 0.3);
  }

  function musicStep() {
    if (!context || muted) return;
    const slot = step % 16;
    const note = MELODY[slot];
    if (note[0] > 0) pluck(note[0], 0, 0.2);
    if (slot % 2 === 0) pluck(BASS[(slot / 2) % 8], 0, 0.14);
    step += 1;
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
      if (context && !musicTimer) musicTimer = window.setInterval(musicStep, 250);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(320, 0.16, 'square', 0.14, 0, 640);
    },
    dash() {
      noise(0.18, 0.2, 0, 2400);
    },
    pickup() {
      tone(660, 0.1, 'triangle', 0.2, 0);
      tone(990, 0.14, 'triangle', 0.2, 0.07);
    },
    pumpkin() {
      tone(523, 0.1, 'triangle', 0.2, 0);
      tone(659, 0.1, 'triangle', 0.2, 0.08);
      tone(784, 0.16, 'triangle', 0.2, 0.16);
    },
    feather() {
      tone(784, 0.12, 'sine', 0.22, 0);
      tone(1047, 0.2, 'sine', 0.22, 0.1);
    },
    hit() {
      noise(0.25, 0.3, 0, 500);
      tone(140, 0.3, 'sawtooth', 0.22, 0, 60);
    },
    gobble() {
      // A turkey gobble: a run of fast descending clucks.
      for (let index = 0; index < 6; index += 1) {
        tone(420 - index * 35, 0.07, 'square', 0.16, index * 0.08);
      }
      tone(180, 0.25, 'square', 0.14, 0.5, 120);
    },
    spotted() {
      tone(220, 0.12, 'sawtooth', 0.18, 0);
      tone(220, 0.12, 'sawtooth', 0.18, 0.18);
    },
    stageClear() {
      [523, 659, 784, 1047].forEach((freq, index) => tone(freq, 0.16, 'triangle', 0.2, index * 0.1));
    },
    escape() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((freq, index) => tone(freq, 0.22, 'triangle', 0.22, index * 0.13));
    },
    caught() {
      [392, 330, 262, 196].forEach((freq, index) => tone(freq, 0.3, 'sawtooth', 0.18, index * 0.22));
    },
  };
}
