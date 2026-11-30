// Emberfall Isle — sound. One file, one job: tiny procedural WebAudio blips, no
// audio files at all. Everything is synthesized, so the game loads nothing.
export function createSfx() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noiseBurst(dur, vol) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  const sounds = {
    chop() { noiseBurst(0.08, 0.2); blip(180, 0.07, 'triangle', 0.1, 90); },
    mine() { blip(320, 0.06, 'square', 0.06, 140); noiseBurst(0.05, 0.12); },
    pick() { blip(660, 0.12, 'sine', 0.12, 990); },
    eat() { blip(440, 0.1, 'sine', 0.1, 330); setTimeout(() => blip(520, 0.1, 'sine', 0.1, 380), 90); },
    craft() { blip(523, 0.12, 'triangle', 0.12); setTimeout(() => blip(784, 0.16, 'triangle', 0.12), 110); },
    hurt() { blip(160, 0.25, 'sawtooth', 0.14, 70); },
    wolfDie() { blip(220, 0.3, 'sawtooth', 0.12, 55); },
    howl() { blip(420, 0.9, 'sine', 0.07, 640); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.12), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.1), i * 170)); },
  };

  return {
    play(name) {
      if (sounds[name]) sounds[name]();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    unlock() { ensure(); },
  };
}
