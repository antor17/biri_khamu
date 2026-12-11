// Blow detection: pure functions with no browser APIs, so they can be unit tested.
(function (root) {
  // Peak of the normalised autocorrelation in the voice pitch range (70-400 Hz).
  // Voiced speech and music score high; breath noise scores low.
  function periodicity(samples, sampleRate) {
    const step = Math.max(1, Math.round(sampleRate / 12000));
    const x = [];
    for (let i = 0; i < samples.length; i += step) x.push(samples[i]);
    const rate = sampleRate / step;
    const minLag = Math.floor(rate / 400), maxLag = Math.min(Math.floor(rate / 70), x.length >> 1);
    let best = 0, dipped = false;
    for (let lag = 1; lag <= maxLag; lag++) {
      let ab = 0, aa = 0, bb = 0;
      for (let i = 0; i + lag < x.length; i++) {
        ab += x[i] * x[i + lag]; aa += x[i] * x[i]; bb += x[i + lag] * x[i + lag];
      }
      const r = ab / (Math.sqrt(aa * bb) || 1);
      if (r < 0.3) dipped = true;           // skip the trivial peak near lag 0
      if (dipped && lag >= minLag && r > best) best = r;
    }
    return best;
  }

  // Share of 20-4000 Hz energy that sits below 500 Hz. Takes dB values from an AnalyserNode.
  function lowRatio(db, binHz) {
    let low = 0, all = 0;
    for (let i = 1; i < db.length; i++) {
      const f = i * binHz;
      if (f < 20) continue;
      if (f > 4000) break;
      const p = Math.pow(10, db[i] / 10);
      all += p;
      if (f <= 500) low += p;
    }
    return all ? low / all : 0;
  }

  function createDetector() {
    let floor = 0.005, aboveMs = 0, belowMs = 0, blowing = false;
    return {
      // f = {rms, low, period}; sensitivity 0..100; dt in milliseconds
      update(f, sensitivity, dt) {
        const base = 0.12 - 0.00108 * sensitivity;
        const threshold = Math.max(base, Math.min(floor * 3, 0.2));
        const hit = f.rms > (blowing ? threshold * 0.7 : threshold) && f.low > 0.35 && f.period < 0.6;
        if (hit) { aboveMs += dt; belowMs = 0; } else { belowMs += dt; aboveMs = 0; }
        if (!blowing && aboveMs >= 90) blowing = true;
        if (blowing && belowMs >= 160) blowing = false;
        if (!hit && !blowing) floor = floor * 0.97 + Math.min(f.rms, 0.08) * 0.03;
        const strength = blowing ? Math.max(0.3, Math.min(1, 0.3 + (f.rms - threshold) * 3)) : 0;
        return { blowing, strength, threshold };
      },
      reset() { aboveMs = belowMs = 0; blowing = false; }
    };
  }

  const api = { periodicity, lowRatio, createDetector };
  if (typeof module !== "undefined") module.exports = api;
  else root.Detector = api;
})(this);
