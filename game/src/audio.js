// Synthesised sound only: engine hum that follows the throttle, wind,
// ring chimes, touchdown thump and the crash. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const noise = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buf; noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass"; windFilter.frequency.value = 900;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      noise.connect(windFilter).connect(windGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null) {
    if (!ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    unlock: ensure,
    setEngine(throttle, speed, running) {
      if (!ctx || !engine) return;
      engine.frequency.value = 52 + throttle * 88;
      engineGain.gain.value = running ? 0.028 + throttle * 0.05 : 0;
      windGain.gain.value = Math.min(0.05, speed / 4200);
    },
    ring() { tone(880, 0.16); setTimeout(() => tone(1318, 0.24), 90); },
    warning() { tone(660, 0.12, "square", 0.05); },
    touchdown(hard) { tone(hard ? 70 : 110, 0.3, "sine", 0.3, 45); },
    crash() { tone(160, 0.9, "sawtooth", 0.25, 34); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34), i * 130)); },
  };
}
