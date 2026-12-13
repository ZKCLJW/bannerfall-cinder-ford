// Tiny WebAudio synth: every sound is generated, no audio files ship.
// The context is created lazily on the first user gesture (browser policy).

const Sfx = (() => {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.5;
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    select() { tone(660, 0.07, 'triangle', 0.35); },
    step() { noise(0.05, 0.12, 700); },
    sword() { noise(0.16, 0.5, 3400); tone(1180, 0.14, 'square', 0.12, 420); },
    bow() { tone(300, 0.16, 'sawtooth', 0.16, 90); noise(0.1, 0.2, 2400, 0.03); },
    fire() { noise(0.42, 0.55, 900); tone(160, 0.4, 'sawtooth', 0.2, 60); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.32, null, i * 0.09)); },
    hurt() { tone(190, 0.18, 'square', 0.3, 90); },
    death() { tone(320, 0.55, 'triangle', 0.4, 55); noise(0.4, 0.3, 500, 0.05); },
    horn() { [392, 392, 523].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.22, null, i * 0.16)); },
    victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.38, null, i * 0.15)); },
    defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.36, null, i * 0.2)); },
  };
})();
