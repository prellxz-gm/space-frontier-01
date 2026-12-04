// audio.js — Tiny WebAudio bleeps, generated, no audio files.
// Starts only after the first user gesture; every call is guarded so audio
// can never break the game. M toggles mute.

export function createAudio() {
  const audio = { ctx: null, muted: false, unlocked: false };
  audio.unlock = () => {
    if (audio.unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
      audio.unlocked = true;
    } catch { /* audio is optional */ }
  };
  audio.blip = (freq, dur = 0.08, type = 'sine', vol = 0.06) => {
    if (audio.muted || !audio.ctx) return;
    try {
      const t = audio.ctx.currentTime;
      const o = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audio.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  };
  audio.sample = () => { audio.blip(660, 0.1, 'sine', 0.08); setTimeout(() => audio.blip(990, 0.14, 'sine', 0.08), 90); };
  audio.discover = () => { audio.blip(520, 0.12, 'triangle', 0.09); setTimeout(() => audio.blip(780, 0.12, 'triangle', 0.09), 110); setTimeout(() => audio.blip(1040, 0.2, 'triangle', 0.09), 220); };
  audio.scan = () => audio.blip(440, 0.07, 'square', 0.03);
  audio.error = () => audio.blip(160, 0.16, 'sawtooth', 0.05);
  audio.win = () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => audio.blip(f, 0.25, 'triangle', 0.09), i * 140)); };
  return audio;
}
