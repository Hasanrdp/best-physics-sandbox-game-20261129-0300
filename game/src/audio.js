// Procedural sound for Tumbleforge: no audio files, just a small WebAudio
// synth. Everything is a short burst or slide, and the mixer only wakes up
// after the first user gesture, so the game never tries to play before the
// browser allows it. Muting flips one gain node.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  // The last time each sound played, in milliseconds: a tower coming down
  // fires a dozen break events in one frame, and they should sound like
  // one crack, not a machine gun.
  const lastPlayed = new Map();
  function throttled(name, minGapMs) {
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < minGapMs) return true;
    lastPlayed.set(name, now);
    return false;
  }

  function ensure() {
    if (ctx) return true;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return false;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    /** A wooden knock when a part is placed. */
    place() {
      tone(180, 0.09, 'triangle', 0.5, 120);
    },
    /** The cannon's deep boom. */
    fire() {
      noise(0.4, 0.9, 900);
      tone(70, 0.35, 'sine', 0.8, 38);
    },
    /** A nail snapping under load. */
    snap() {
      if (throttled('snap', 90)) return;
      noise(0.12, 0.6, 3200);
      tone(900, 0.08, 'square', 0.18, 300);
    },
    /** A soft thud when something scores. */
    score() {
      if (throttled('score', 120)) return;
      tone(520, 0.12, 'sine', 0.4, 760);
    },
    /** A small arpeggio on clearing a level. */
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        window.setTimeout(() => tone(freq, 0.22, 'triangle', 0.45), i * 110);
      });
    },
  };
}
