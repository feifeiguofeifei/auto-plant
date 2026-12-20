// Lightweight procedural factory ambience (Web Audio). Off by default.
export function createAmbientAudio() {
  let ctx = null, master = null, running = false, timers = [], nodes = [];
  function start() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // Low hum bed: detuned saw/sine through lowpass
      const humGain = ctx.createGain(); humGain.gain.value = 0.16; humGain.connect(master);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 0.7; lp.connect(humGain);
      [49, 98, 147.5].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = i === 1 ? 'triangle' : 'sine'; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = i === 0 ? 0.5 : 0.2; o.connect(g); g.connect(lp); o.start(); nodes.push(o);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.035; const lg = ctx.createGain(); lg.gain.value = 3 + i * 2; lfo.connect(lg); lg.connect(o.frequency); lfo.start(); nodes.push(lfo);
      });
      // Brown-noise air handling bed
      const bufLen = ctx.sampleRate * 4; const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate); const d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < bufLen; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.55;
      const ng = ctx.createGain(); ng.gain.value = 0.18; src.connect(bp); bp.connect(ng); ng.connect(master); src.start(); nodes.push(src);
      // Periodic servo / pneumatic / weld foley
      const tick = () => {
        if (!running || !ctx) return;
        const now = ctx.currentTime;
        const kind = Math.random();
        if (kind < 0.45) {
          // servo sweep
          const o = ctx.createOscillator(); o.type = 'sawtooth'; const f0 = 110 + Math.random() * 90;
          o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f0 * (1.6 + Math.random() * 0.8), now + 0.6);
          const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 420 + Math.random() * 300; bp2.Q.value = 2.5;
          const g = ctx.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.035, now + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
          o.connect(bp2); bp2.connect(g); g.connect(master); o.start(now); o.stop(now + 0.8);
        } else if (kind < 0.78) {
          // pneumatic hiss
          const len = ctx.sampleRate * 0.45; const nb = ctx.createBuffer(1, len, ctx.sampleRate); const nd = nb.getChannelData(0);
          for (let i = 0; i < len; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
          const ns = ctx.createBufferSource(); ns.buffer = nb; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2800;
          const g = ctx.createGain(); g.gain.value = 0.045; ns.connect(hp); hp.connect(g); g.connect(master); ns.start(now);
        } else {
          // distant stamping thump
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(64, now); o.frequency.exponentialRampToValueAtTime(34, now + 0.28);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.09, now + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
          o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.45);
        }
        timers.push(setTimeout(tick, 1300 + Math.random() * 2600));
      };
      timers.push(setTimeout(tick, 600));
    }
    if (ctx.state === 'suspended') ctx.resume();
    running = true;
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.42, ctx.currentTime, 1.2);
    return true;
  }
  function stop() {
    running = false;
    if (ctx && master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.35); }
  }
  return { toggle() { if (running) { stop(); return false; } return start(); }, get on() { return running; } };
}
