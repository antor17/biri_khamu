// Microphone input and synthesised sound effects (no audio files needed).
(function () {
  let ctx, analyser, stream, timeBuf, freqBuf, mutedUntil = 0;
  const detector = Detector.createDetector();

  function context() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && AC) ctx = new AC();
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  async function startMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw Object.assign(new Error("unsupported"), { name: "NotSupportedError" });
    }
    context();
    // Browser voice processing would filter out the breath noise we want to detect.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.2;
    ctx.createMediaStreamSource(stream).connect(analyser);
    timeBuf = new Float32Array(analyser.fftSize);
    freqBuf = new Float32Array(analyser.frequencyBinCount);
    detector.reset();
  }

  function stopMic() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = analyser = null;
  }

  function readMic(sensitivity, dt) {
    // Our own effects come out of the speaker, so ignore the mic while they play.
    if (!analyser || performance.now() < mutedUntil) { detector.reset(); return { blowing: false, strength: 0, level: 0 }; }
    analyser.getFloatTimeDomainData(timeBuf);
    analyser.getFloatFrequencyData(freqBuf);
    let sum = 0;
    for (const v of timeBuf) sum += v * v;
    const rms = Math.sqrt(sum / timeBuf.length);
    const loud = rms > 0.012;
    const result = detector.update({
      rms,
      low: loud ? Detector.lowRatio(freqBuf, ctx.sampleRate / analyser.fftSize) : 0,
      period: loud ? Detector.periodicity(timeBuf, ctx.sampleRate) : 0
    }, sensitivity, dt);
    return { ...result, level: Math.min(1, rms * 4) };
  }

  function noise(duration, filterType, freq, gain, delay = 0) {
    const c = context();
    if (!c) return;
    const len = Math.ceil(c.sampleRate * duration);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = filterType; f.frequency.value = freq; g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination);
    src.start(c.currentTime + delay);
  }

  function ping(freq, duration, gain) {
    const c = context();
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "triangle"; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + duration);
  }

  const effects = {
    open() { ping(2400, 0.18, 0.2); ping(3600, 0.12, 0.12); noise(0.05, "highpass", 3000, 0.4); },
    close() { ping(900, 0.08, 0.25); noise(0.04, "bandpass", 1500, 0.5); },
    strike() { noise(0.12, "highpass", 2500, 0.6); noise(0.35, "lowpass", 700, 0.35, 0.08); },
    click() { ping(1700, 0.06, 0.3); },
    crackle() { noise(0.015, "highpass", 4000, 0.12); }
  };

  let enabled = true;
  window.Sound = {
    startMic, stopMic, readMic,
    setEnabled(v) { enabled = v; },
    play(name) {
      if (!enabled) return;
      if (name !== "crackle") mutedUntil = performance.now() + 450;
      effects[name]();
    }
  };
})();
