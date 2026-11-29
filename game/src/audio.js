// Synthesized sound effects for Tumbleforge: every sound is made with the
// Web Audio API, so the game ships no audio files at all. All calls are
// safe to make before any user gesture — they no-op until the player
// interacts — and shot mode never creates an audio context.

export function createAudio(enabled) {
  const audio = {
    enabled: !!enabled,
    ctx: null,
    master: null,
  };

  function ensure() {
    if (!audio.enabled) return null;
    try {
      if (!audio.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audio.ctx = new Ctx();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.22;
        audio.master.connect(audio.ctx.destination);
      }
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
      return audio.ctx;
    } catch {
      return null;
    }
  }

  function noiseBuffer(ctx, seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function burst(ctx, { duration, frequency, type = 'lowpass', gain = 0.5, slideTo = null }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, duration);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    if (slideTo !== null) filter.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start();
    src.stop(ctx.currentTime + duration);
  }

  function tone(ctx, { frequency, endFrequency = null, duration, type = 'sine', gain = 0.3 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    if (endFrequency !== null) osc.frequency.exponentialRampToValueAtTime(endFrequency, ctx.currentTime + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(audio.master);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    // Call once on the first pointer or key gesture.
    unlock() {
      ensure();
    },
    click() {
      const ctx = ensure();
      if (ctx) tone(ctx, { frequency: 660, duration: 0.06, type: 'triangle', gain: 0.15 });
    },
    place() {
      const ctx = ensure();
      if (ctx) {
        tone(ctx, { frequency: 320, endFrequency: 520, duration: 0.09, type: 'triangle', gain: 0.2 });
      }
    },
    thud(strength) {
      const ctx = ensure();
      if (!ctx) return;
      const s = Math.max(0.05, Math.min(1, strength));
      burst(ctx, { duration: 0.12, frequency: 220, gain: 0.25 + s * 0.45 });
    },
    pop() {
      const ctx = ensure();
      if (ctx) {
        tone(ctx, { frequency: 900, endFrequency: 240, duration: 0.12, type: 'sine', gain: 0.3 });
        burst(ctx, { duration: 0.08, frequency: 3000, type: 'highpass', gain: 0.15 });
      }
    },
    boom() {
      const ctx = ensure();
      if (!ctx) return;
      burst(ctx, { duration: 0.7, frequency: 900, slideTo: 90, gain: 0.9 });
      tone(ctx, { frequency: 110, endFrequency: 32, duration: 0.6, gain: 0.5 });
    },
    rocket() {
      const ctx = ensure();
      if (ctx) burst(ctx, { duration: 0.4, frequency: 1200, slideTo: 300, gain: 0.25 });
    },
    ring() {
      const ctx = ensure();
      if (!ctx) return;
      tone(ctx, { frequency: 880, duration: 0.15, type: 'sine', gain: 0.25 });
      tone(ctx, { frequency: 1318, duration: 0.25, type: 'sine', gain: 0.2 });
    },
    win() {
      const ctx = ensure();
      if (!ctx) return;
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(ctx, { frequency: f, duration: 0.3, type: 'triangle', gain: 0.25 }), i * 110);
      });
    },
  };
}
