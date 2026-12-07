// Synthesised sound, no audio files: a WebAudio graph built once on the
// first user gesture (browsers refuse audio before one). Thrust is a
// filtered noise loop whose gain follows the throttle; scans, discoveries,
// damage and the shop are short oscillator blips. Nothing here is heard
// in a headless play-test — that is stated as a gap in VERIFICATION.md.

export function createAudio() {
  let context = null;
  let thrustGain = null;
  let muted = false;
  let thrustOn = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      thrustGain = context.createGain();
      thrustGain.gain.value = 0;
      noise.connect(filter).connect(thrustGain).connect(context.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(frequency, seconds, type, volume, slideTo) {
    if (!context || muted) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + seconds + 0.02);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    /** Call on the first gesture (key/click) so the browser unlocks audio. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    setThrust(on) {
      if (!ensure() || muted) return;
      thrustOn = on;
      try {
        thrustGain.gain.setTargetAtTime(on ? 0.05 : 0, context.currentTime, 0.08);
      } catch {
        // Ignore.
      }
    },
    scanTick() {
      blip(880, 0.09, 'sine', 0.12, 1320);
    },
    discovery() {
      blip(523, 0.16, 'sine', 0.16);
      window.setTimeout(() => blip(784, 0.22, 'sine', 0.16), 110);
    },
    damage() {
      blip(160, 0.25, 'square', 0.14, 70);
    },
    pulse() {
      blip(220, 0.18, 'triangle', 0.14, 660);
    },
    coin() {
      blip(1046, 0.1, 'sine', 0.1);
    },
    contract() {
      blip(392, 0.14, 'sine', 0.14);
      window.setTimeout(() => blip(523, 0.14, 'sine', 0.14), 100);
      window.setTimeout(() => blip(659, 0.2, 'sine', 0.14), 200);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => window.setTimeout(() => blip(f, 0.25, 'sine', 0.14), i * 130));
    },
    lose() {
      [330, 262, 196].forEach((f, i) => window.setTimeout(() => blip(f, 0.3, 'triangle', 0.12), i * 160));
    },
    toggleMute() {
      muted = !muted;
      if (thrustGain && context) {
        try {
          thrustGain.gain.setTargetAtTime(muted || !thrustOn ? 0 : 0.05, context.currentTime, 0.05);
        } catch {
          // Ignore.
        }
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
