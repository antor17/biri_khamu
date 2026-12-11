// App state, input handling and the main loop.
(function () {
  // Every brand here is made up.
  const PACKS = [
    { id: "megh", name: "মেঘমালা", c: "#e9edf7", a: "#4a67c9", glyph: "☁", filter: "#e9b872", filterDark: "#a8743a", accent: "#4a67c9", rgb: "220,224,240" },
    { id: "roddur", name: "সোনা রোদ", c: "#d9a634", a: "#4a2c0a", glyph: "☀", filter: "#d99a4e", filterDark: "#8e5a22", accent: "#e8c45a", rgb: "238,228,208" },
    { id: "pudina", name: "পুদিনা ক্লিক", c: "#0f6b58", a: "#bff7e6", glyph: "❄", filter: "#f4f1e8", filterDark: "#b9b4a4", accent: "#1f9d7a", rgb: "220,224,230", capsule: true },
    { id: "golap", name: "গোলাপি রাত", c: "#8d2f62", a: "#ffd3e6", glyph: "✿", filter: "#f3b4c8", filterDark: "#b86a86", accent: "#d65a8e", rgb: "245,214,232" }
  ];
  const LIGHTERS = [
    { id: "steel", name: "স্টিল ফ্লিপ", kind: "flip", body: "#8f95a6" },
    { id: "gold", name: "সোনালি ফ্লিপ", kind: "flip", body: "#c99a2e" },
    { id: "candy", name: "রঙিন", kind: "plastic", body: "#d9467a", cap: "#c7cad3" },
    { id: "match", name: "ম্যাচ", kind: "match", body: "#2f6f9f" }
  ];

  const $ = id => document.getElementById(id);
  const bn = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
  // Storage can be missing or blocked, so it is only a convenience.
  const store = {
    get(k, d) { try { return localStorage.getItem("fu." + k) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("fu." + k, v); } catch {} }
  };

  const s = {
    pack: PACKS.find(p => p.id === store.get("pack")) || PACKS[0],
    lighter: LIGHTERS.find(l => l.id === store.get("lighter")) || LIGHTERS[0],
    name: (new URLSearchParams(location.search).get("name") || store.get("name", "")).slice(0, 16),
    lit: false, burn: 0, ash: 0, glow: 0, capsule: false,
    open: 0, rise: 0, flame: false,
    done: Number(store.get("done", 0)) || 0
  };
  let isOpen = false, flameTime = 0, puffTime = 0, holding = false, micOn = false, lighterArea = null;
  let statusLock = 0;

  const say = (text, seconds = 0) => { $("status").textContent = text; statusLock = performance.now() + seconds * 1000; };

  function setOpen(v) {
    if (isOpen === v) return;
    isOpen = v;
    if (!v) s.flame = false;
    Sound.play(v ? "open" : "close");
    $("lighterBtn").textContent = v ? "আগুন জ্বালাও" : "লাইটার খোলো";
  }

  function strike() {
    if (s.burn >= 1) return;
    setOpen(true);
    s.flame = true; flameTime = 0;
    Sound.play("strike");
  }

  function lighterPress() {
    if (!isOpen) setOpen(true);
    else if (!s.flame) strike();
    else setOpen(false);
  }

  function light() {
    if (s.lit || s.burn >= 1) return;
    s.lit = true; s.glow = 1;
    flameTime = Math.max(flameTime, 1.4);
    say("জ্বলে গেছে 🔥 এবার ফুঁ দাও", 2.5);
  }

  function finish() {
    s.lit = false; s.burn = 1; s.done++;
    store.set("done", s.done);
    updateCount();
    $("newBtn").hidden = false;
    say("শেষ! চোখের যত্ন নিও 💛", 4);
  }

  function reset() {
    Object.assign(s, { lit: false, burn: 0, ash: 0, glow: 0, capsule: false, flame: false });
    setOpen(false);
    $("newBtn").hidden = true;
    say(micOn ? "ফুঁ দাও" : "মাইক চালু করো, তারপর ফুঁ দাও");
  }

  const smokeColor = () => (s.capsule ? "190,245,228" : s.pack.rgb);

  function exhale(duration) {
    if (!s.lit) return;
    const geo = Scene.geometry(s.burn, s.ash);
    if (duration < 0.45) { Scene.ring(geo.tip.x, geo.tip.y - 20, smokeColor()); return; }
    const n = Math.min(60, Math.round(duration * 28));
    for (let i = 0; i < n; i++) {
      Scene.emit(geo.mouth.x, geo.mouth.y, {
        vx: (Math.random() - 0.25) * 90, vy: -30 - Math.random() * 60,
        r: 12, grow: 28, life: 3 + Math.random() * 2, alpha: 0.55, rgb: smokeColor()
      });
    }
  }

  function choices(host, list, key, preview) {
    for (const item of list) {
      const b = document.createElement("button");
      b.className = "choice";
      b.setAttribute("aria-pressed", s[key].id === item.id);
      b.append(preview(item), item.name);
      b.onclick = () => {
        s[key] = item;
        store.set(key, item.id);
        [...host.children].forEach(c => c.setAttribute("aria-pressed", c === b));
        Sound.play("click");
        if (key === "pack") reset(); else setOpen(false);
      };
      host.append(b);
    }
  }

  choices($("packs"), PACKS, "pack", p => {
    const el = document.createElement("span");
    el.className = "pack";
    el.style.cssText = `--c:${p.c};--a:${p.a};--g:"${p.glyph}"`;
    return el;
  });
  choices($("lighters"), LIGHTERS, "lighter", l => {
    const el = document.createElement("span");
    el.className = "swatch";
    el.style.setProperty("--c", l.body);
    return el;
  });

  function greet() { $("greet").textContent = s.name ? `${s.name}, চোখ ভালো না হওয়া পর্যন্ত এটাই চলুক 🌙` : "চোখ ভালো না হওয়া পর্যন্ত, এটাই চলুক 🌙"; }
  function updateCount() { $("count").textContent = `আসল সিগারেট ছাড়াই: ${bn(s.done)}টা`; }
  $("nameInput").value = s.name;
  $("nameInput").oninput = e => { s.name = e.target.value.trim(); store.set("name", s.name); greet(); };
  greet(); updateCount();

  // Shake to flip the lighter. iOS asks for permission and only from a tap.
  let motionAsked = false, lastShake = 0, jolts = [];
  function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    const now = performance.now();
    if (Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8) < 11) return;
    jolts = jolts.filter(t => now - t < 600);
    if (!jolts.length || now - jolts[jolts.length - 1] > 90) jolts.push(now);
    if (jolts.length >= 2 && now - lastShake > 900) { lastShake = now; jolts = []; setOpen(!isOpen); }
  }
  async function enableShake() {
    if (motionAsked || !window.DeviceMotionEvent) return;
    motionAsked = true;
    try {
      if (typeof DeviceMotionEvent.requestPermission === "function" &&
          await DeviceMotionEvent.requestPermission() !== "granted") return;
      window.addEventListener("devicemotion", onMotion);
    } catch { motionAsked = false; }
  }

  $("micBtn").onclick = async () => {
    enableShake();
    if (micOn) {
      Sound.stopMic(); micOn = false;
      $("micBtn").textContent = "🎤 মাইক চালু করো";
      return;
    }
    $("micBtn").disabled = true;
    try {
      await Sound.startMic();
      micOn = true;
      $("micBtn").textContent = "মাইক বন্ধ করো";
      say("মাইকের কাছে ফুঁ দাও 🌬️");
    } catch (err) {
      say(err.name === "NotFoundError" ? "মাইক পাওয়া যায়নি। নিচের বাটন চেপে ধরো" : "এখানে মাইক চালু হলো না। নিচের বাটন চেপে ধরো", 6);
    } finally {
      $("micBtn").disabled = false;
    }
  };

  const hold = v => { holding = v; $("holdBtn").classList.toggle("on", v); };
  $("holdBtn").addEventListener("pointerdown", e => { enableShake(); e.target.setPointerCapture(e.pointerId); hold(true); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => $("holdBtn").addEventListener(ev, () => hold(false)));
  $("holdBtn").addEventListener("contextmenu", e => e.preventDefault());
  const isKey = e => (e.code === "Space" || e.code === "Enter") && (e.target === document.body || e.target === $("holdBtn"));
  window.addEventListener("keydown", e => { if (isKey(e)) { e.preventDefault(); hold(true); } });
  window.addEventListener("keyup", e => { if (isKey(e)) hold(false); });
  window.addEventListener("blur", () => hold(false));

  $("lighterBtn").onclick = () => { enableShake(); lighterPress(); };
  $("newBtn").onclick = reset;
  $("soundBtn").onclick = e => {
    const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
    e.currentTarget.setAttribute("aria-pressed", on);
    e.currentTarget.textContent = on ? "🔊" : "🔇";
    Sound.setEnabled(on);
  };

  $("scene").addEventListener("pointerdown", e => {
    enableShake();
    const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const a = lighterArea;
    if (a && x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h) return lighterPress();
    const geo = Scene.geometry(s.burn, s.ash);
    if (s.pack.capsule && Math.hypot(x - geo.mouth.x - geo.F * 0.55, y - geo.mouth.y) < 36 && !s.capsule) {
      s.capsule = true; Sound.play("click"); say("ক্লিক! পুদিনা চালু ❄️", 2);
    } else if (s.lit && s.ash > 0.15 && Math.hypot(x - geo.tip.x, y - geo.tip.y) < 60) {
      Scene.dropAsh(geo.tip.x, geo.tip.y); s.ash = 0; Sound.play("click");
    }
  });

  new ResizeObserver(Scene.resize).observe($("scene"));
  Scene.resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    const mic = Sound.readMic(Number($("sense").value), dt * 1000);
    const strength = holding ? 0.8 : mic.strength;
    const blowing = holding || mic.blowing;
    $("level").style.width = `${(holding ? 0.8 : mic.level) * 100}%`;

    if (blowing && s.burn < 1) {
      puffTime += dt;
      // A blow on an unlit cigarette brings the lighter up by itself.
      if (!s.lit) { if (!s.flame) strike(); else if (s.rise > 0.95) light(); }
    } else if (puffTime) {
      exhale(puffTime); puffTime = 0;
    }

    if (s.flame) {
      flameTime += dt;
      if (flameTime > 1.1 && s.rise > 0.95) light();
      if (flameTime > 2.2) setOpen(false);
    }
    s.open += ((isOpen ? 1 : 0) - s.open) * Math.min(1, dt * 14);
    s.rise = Math.max(0, Math.min(1, s.rise + (s.flame ? dt * 2.6 : -dt * 2)));
    s.glow += ((blowing && s.lit ? strength : 0) - s.glow) * Math.min(1, dt * 7);

    if (s.lit) {
      const used = dt * (blowing ? 0.07 * strength : 0.005);
      s.burn = Math.min(1, s.burn + used);
      s.ash += used * 7;
      const geo = Scene.geometry(s.burn, s.ash);
      if (s.ash > 1) { Scene.dropAsh(geo.tip.x, geo.tip.y); s.ash = 0; }
      const end = { x: geo.tip.x + geo.ashLen * 0.8, y: geo.tip.y };
      if (Math.random() < dt * 22) Scene.emit(end.x, end.y, { r: 3, grow: 9, alpha: 0.45, rgb: smokeColor() });
      if (blowing) {
        for (let i = 0; i < 2; i++) Scene.emit(end.x, end.y, { r: 7, grow: 24, alpha: 0.35 + strength * 0.3, vy: -50 - strength * 60, rgb: smokeColor() });
        if (Math.random() < dt * 14) Sound.play("crackle");
      }
      if (s.burn >= 1) finish();
    }

    if (!s.lit && s.burn === 0 && !s.flame && now > statusLock) {
      $("status").textContent = micOn ? "ফুঁ দাও 🌬️" : "মাইক চালু করো, তারপর ফুঁ দাও";
    } else if (s.lit && now > statusLock) {
      $("status").textContent = s.pack.capsule && !s.capsule ? "ফিল্টারের বিন্দুতে চাপ দাও: ক্লিক!" : s.ash > 0.5 ? "ছাই ঝাড়তে মাথায় চাপ দাও" : "ফুঁ দাও, ছোট ফুঁতে রিং 💨";
    }

    lighterArea = Scene.draw(s, dt, t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
