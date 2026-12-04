// Lumen Drift — synthesized sound.
// One function, one job: make every sound from oscillators, no audio files.
// The context starts on the player's first key or click, so headless runs stay
// silent and a real browser still gets thrust, pings and chimes.

export function createAudio() {
  let context = null;
  let thrustOsc = null;
  let thrustGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      return true;
    } catch {
      return false;
    }
  }

  function blip(frequency, duration, type, volume, when = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    toggleMute() {
      muted = !muted;
      if (!muted) this.setThrust(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
    setThrust(on) {
      if (!ensure() || muted) {
        if (thrustGain) thrustGain.gain.value = 0;
        return;
      }
      if (on && !thrustOsc) {
        thrustOsc = context.createOscillator();
        thrustGain = context.createGain();
        thrustOsc.type = 'sawtooth';
        thrustOsc.frequency.value = 68;
        thrustGain.gain.value = 0.035;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        thrustOsc.connect(filter);
        filter.connect(thrustGain);
        thrustGain.connect(context.destination);
        thrustOsc.start();
      } else if (!on && thrustOsc) {
        thrustOsc.stop();
        thrustOsc = null;
        thrustGain = null;
      }
    },
    scanPing(progress) {
      blip(660 + progress * 660, 0.12, 'sine', 0.08);
    },
    discoveryChime() {
      blip(523, 0.25, 'sine', 0.12);
      blip(784, 0.35, 'sine', 0.12, 0.12);
      blip(1047, 0.45, 'sine', 0.1, 0.24);
    },
    dockChime() {
      blip(392, 0.2, 'sine', 0.1);
      blip(587, 0.3, 'sine', 0.1, 0.1);
    },
    hitAlert() {
      blip(180, 0.2, 'square', 0.09);
    },
    winFanfare() {
      blip(523, 0.3, 'sine', 0.12);
      blip(659, 0.3, 'sine', 0.12, 0.15);
      blip(784, 0.3, 'sine', 0.12, 0.3);
      blip(1047, 0.6, 'sine', 0.12, 0.45);
    },
  };
}
