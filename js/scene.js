// All canvas drawing: cigarette, ember, ash, lighter, flame and smoke.
(function () {
  const canvas = document.getElementById("scene");
  const g = canvas.getContext("2d");
  let w = 0, h = 0;
  const smoke = [], rings = [], flakes = [];
  const sprites = {};

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function sprite(rgb) {
    if (!sprites[rgb]) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d");
      const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, `rgba(${rgb},.55)`);
      grad.addColorStop(0.5, `rgba(${rgb},.22)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = grad; x.fillRect(0, 0, 64, 64);
      sprites[rgb] = c;
    }
    return sprites[rgb];
  }

  function geometry(burn, ash) {
    const L = Math.min(w * 0.74, h * 0.95, 430);
    const T = L * 0.095, F = L * 0.27;
    const paper = (L - F) * (1 - 0.9 * burn);
    const angle = -0.14;
    const x0 = (w - L) / 2, y0 = h * 0.47;
    const at = d => ({ x: x0 + Math.cos(angle) * d, y: y0 + Math.sin(angle) * d });
    return { L, T, F, paper, angle, x0, y0, ashLen: ash * L * 0.09, tip: at(F + paper), mouth: at(0) };
  }

  function box(x, y, bw, bh, r, fill) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, bw, bh, r); else g.rect(x, y, bw, bh);
    g.fillStyle = fill; g.fill();
  }

  function shade(y, bh, light, dark) {
    const s = g.createLinearGradient(0, y, 0, y + bh);
    s.addColorStop(0, dark); s.addColorStop(0.35, light); s.addColorStop(1, dark);
    return s;
  }

  function cigarette(geo, s) {
    const { T, F, paper, ashLen } = geo;
    g.save();
    g.translate(geo.x0, geo.y0); g.rotate(geo.angle);
    box(0, -T / 2, F, T, [T / 3, 0, 0, T / 3], shade(-T / 2, T, s.pack.filter, s.pack.filterDark));
    box(F - 5, -T / 2, 4, T, 0, s.pack.accent);
    box(F, -T / 2, paper, T, 0, shade(-T / 2, T, "#fffdf6", "#c9c5ba"));
    g.fillStyle = "#55525c"; g.font = `600 ${T * 0.46}px "Hind Siliguri",sans-serif`;
    g.textBaseline = "middle";
    if (paper > T * 3) g.fillText(s.name || s.pack.name, F + 8, 1, paper - 16);
    if (s.pack.capsule) {
      g.beginPath(); g.arc(F * 0.55, 0, T * 0.22, 0, Math.PI * 2);
      g.fillStyle = s.capsule ? "#bff7e6" : "#1f9d7a"; g.fill();
    }
    const tip = F + paper;
    if (s.lit || s.burn > 0) {
      box(tip - 3, -T / 2, 5, T, 0, "#3a2a22");
      if (ashLen > 1) {
        box(tip + 2, -T / 2 + 1, ashLen, T - 2, [0, T / 3, T / 3, 0], shade(-T / 2, T, "#b7b4b0", "#6f6c6a"));
      }
    }
    if (s.lit) {
      g.globalCompositeOperation = "lighter";
      const r = T * (0.9 + s.glow * 1.5);
      const e = g.createRadialGradient(tip, 0, 0, tip, 0, r);
      e.addColorStop(0, `rgba(255,${170 + s.glow * 70},80,${0.7 + s.glow * 0.3})`);
      e.addColorStop(0.35, `rgba(255,90,20,${0.35 + s.glow * 0.4})`);
      e.addColorStop(1, "rgba(255,60,0,0)");
      g.fillStyle = e; g.fillRect(tip - r, -r, r * 2, r * 2);
    }
    g.restore();
  }

  function flame(x, y, size, t) {
    const sway = Math.sin(t * 13) * size * 0.06 + Math.sin(t * 29) * size * 0.03;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const [scale, color] of [[1, "rgba(255,110,20,.75)"], [0.68, "rgba(255,200,60,.85)"], [0.34, "rgba(140,180,255,.9)"]]) {
      const fh = size * scale, fw = size * 0.3 * scale;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x - fw, y - fh * 0.15, x - fw * 0.5, y - fh * 0.6, x + sway * scale, y - fh);
      g.bezierCurveTo(x + fw * 0.5, y - fh * 0.6, x + fw, y - fh * 0.15, x, y);
      g.fillStyle = color; g.fill();
    }
    g.restore();
  }

  // Returns the clickable area of the lighter.
  function lighter(geo, s, t) {
    const H = Math.min(h * 0.27, 130), W = H * 0.46;
    const flameSize = H * 0.45;
    const rest = { x: w - W * 0.9 - 8, y: h - H - 10 };
    const use = { x: geo.tip.x + 6, y: geo.tip.y + flameSize * 0.78 };
    const k = s.rise * s.rise * (3 - 2 * s.rise);
    const x = rest.x + (use.x - rest.x) * k, y = rest.y + (use.y - rest.y) * k;
    const style = s.lighter;
    if (style.kind === "match") {
      box(rest.x - W * 0.8, h - H * 0.45, W * 1.6, H * 0.36, 8, style.body);
      box(rest.x - W * 0.8, h - H * 0.2, W * 1.6, H * 0.08, 0, "#5b3a29");
      if (s.open > 0.5) {
        box(x - 3, y, 6, H * 0.75, 3, "#d9b27c");
        g.beginPath(); g.ellipse(x, y + 2, 6, 9, 0, 0, Math.PI * 2); g.fillStyle = "#c63d2f"; g.fill();
      }
    } else {
      box(x - W / 2, y + H * 0.22, W, H * 0.78, style.kind === "plastic" ? W * 0.3 : 7, style.body);
      const gloss = g.createLinearGradient(x - W / 2, 0, x + W / 2, 0);
      gloss.addColorStop(0, "rgba(0,0,0,.35)"); gloss.addColorStop(0.3, "rgba(255,255,255,.35)"); gloss.addColorStop(1, "rgba(0,0,0,.4)");
      box(x - W / 2, y + H * 0.22, W, H * 0.78, style.kind === "plastic" ? W * 0.3 : 7, gloss);
      box(x - W * 0.32, y + H * 0.05, W * 0.64, H * 0.17, 3, "#a9adb8");
      g.beginPath(); g.arc(x + W * 0.2, y + H * 0.1, H * 0.07, 0, Math.PI * 2); g.fillStyle = "#4b4e5a"; g.fill();
      if (style.kind === "flip") {
        g.save();
        g.translate(x - W / 2, y + H * 0.22); g.rotate(-s.open * 2.2);
        box(0, -H * 0.27, W, H * 0.27, [8, 8, 2, 2], style.body);
        box(0, -H * 0.27, W, H * 0.27, [8, 8, 2, 2], gloss);
        g.restore();
      } else if (s.open < 0.5) {
        box(x - W * 0.36, y, W * 0.72, H * 0.22, 6, style.cap);
      }
    }
    if (s.flame) flame(x, y + 2, flameSize, t);
    return { x: x - W, y: y - 10, w: W * 2, h: H + 20 };
  }

  function emit(x, y, opts = {}) {
    if (smoke.length > 420) smoke.shift();
    smoke.push({
      x: x + (Math.random() - 0.5) * 6, y,
      vx: (opts.vx || 0) + (Math.random() - 0.5) * 14,
      vy: (opts.vy || -34) - Math.random() * 14,
      r: opts.r || 6, grow: opts.grow || 15,
      age: 0, life: opts.life || 3.2,
      alpha: opts.alpha || 0.5, seed: Math.random() * 9,
      img: sprite(opts.rgb || "220,222,235")
    });
  }

  function ring(x, y, rgb) { rings.push({ x, y, rx: 12, age: 0, rgb: rgb || "220,222,235" }); }

  function dropAsh(x, y) {
    for (let i = 0; i < 14; i++) {
      flakes.push({ x: x + Math.random() * 14, y, vx: (Math.random() - 0.5) * 40, vy: Math.random() * 20, r: 1 + Math.random() * 3 });
    }
  }

  function particles(dt, t) {
    for (let i = flakes.length - 1; i >= 0; i--) {
      const p = flakes[i];
      p.vy += 240 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.fillStyle = "#8d8a88"; g.fillRect(p.x, p.y, p.r, p.r);
      if (p.y > h) flakes.splice(i, 1);
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age > p.life) { smoke.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(t * 1.7 + p.seed + p.y * 0.025) * 18) * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99; p.r += p.grow * dt;
      const k = p.age / p.life;
      g.globalAlpha = p.alpha * Math.min(1, k * 6) * (1 - k);
      g.drawImage(p.img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const p = rings[i];
      p.age += dt;
      if (p.age > 2.6) { rings.splice(i, 1); continue; }
      p.y -= 55 * dt; p.rx += 30 * dt;
      g.globalAlpha = 1;
      for (const [lw, a] of [[16, 0.08], [9, 0.14], [4, 0.28]]) {
        g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.rx * 0.42, 0, 0, Math.PI * 2);
        g.lineWidth = lw; g.strokeStyle = `rgba(${p.rgb},${a * (1 - p.age / 2.6)})`; g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  window.Scene = {
    resize, geometry, emit, ring, dropAsh,
    draw(s, dt, t) {
      g.clearRect(0, 0, w, h);
      const geo = geometry(s.burn, s.ash);
      cigarette(geo, s);
      const hit = lighter(geo, s, t);
      particles(dt, t);
      return hit;
    }
  };
})();
