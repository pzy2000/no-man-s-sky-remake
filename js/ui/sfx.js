// 简易音效（WebAudio 合成，无需外部文件）
const NMS = window.NMS = window.NMS || {};

NMS.Sfx = (function () {
  let ctx = null;

  function ensureCtx() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function beep(freq, dur, type, vol, slideTo) {
    const c = ensureCtx();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }

  return {
    click() { beep(880, 0.06, 'square', 0.05); },
    pickup() { beep(520, 0.12, 'triangle', 0.12, 980); },
    craft() { beep(440, 0.1, 'sine', 0.1); setTimeout(() => beep(660, 0.12, 'sine', 0.1), 70); },
    place() { beep(300, 0.18, 'sine', 0.13, 220); },
    error() { beep(160, 0.22, 'sawtooth', 0.08); },
    warp() { beep(180, 1.1, 'sine', 0.15, 900); },
  };
})();
