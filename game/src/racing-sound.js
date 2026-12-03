// Synthesized sound: no audio files, every sound is built in WebAudio.
// The engine is a sawtooth whose pitch follows speed, the skid is filtered
// noise, and the beeps and chimes are short sine bursts.
export function createRacingSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  /** Build the audio graph on the first user gesture (browsers demand one). */
  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1100;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  /** One short sine beep: frequency in Hz, length in seconds. */
  function beep(freq, length, when = 0, volume = 0.16) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  return {
    /** Call from any user gesture so the browser unlocks audio. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    /** The engine note follows speed; the skid follows sliding. */
    engine(speed, drifting, offTrack) {
      if (!ctx || muted) return;
      const target = 55 + Math.abs(speed) * 0.32;
      engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(0.045 + Math.abs(speed) / 500 * 0.05, ctx.currentTime, 0.1);
      noiseGain.gain.setTargetAtTime(drifting || offTrack ? 0.05 : 0, ctx.currentTime, 0.08);
    },
    /** Silence the engine when the race is not running. */
    idle() {
      if (!ctx) return;
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      noiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.16, 0, final ? 0.2 : 0.14);
    },
    lapChime() {
      beep(660, 0.12);
      beep(880, 0.18, 0.1);
    },
    finishFanfare() {
      beep(523, 0.16);
      beep(659, 0.16, 0.14);
      beep(784, 0.22, 0.28);
      beep(1047, 0.4, 0.44, 0.2);
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        noiseGain.gain.value = 0;
      }
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
