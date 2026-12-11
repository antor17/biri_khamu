// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const D = require("../js/detector.js");

const run = (features, ms = 400) => {
  const d = D.createDetector();
  let out;
  for (let t = 0; t < ms; t += 16) out = d.update(features, 60, 16);
  return out.blowing;
};

test("a sustained breath is a blow", () => assert.ok(run({ rms: 0.2, low: 0.8, period: 0.2 })));
test("a voice (periodic) is ignored", () => assert.ok(!run({ rms: 0.2, low: 0.8, period: 0.9 })));
test("a quiet room is ignored", () => assert.ok(!run({ rms: 0.004, low: 0.8, period: 0.2 })));
test("a very short bump is ignored", () => assert.ok(!run({ rms: 0.2, low: 0.8, period: 0.2 }, 48)));
test("a pure tone scores as periodic", () => {
  const tone = Float32Array.from({ length: 2048 }, (_, i) => Math.sin(2 * Math.PI * 170 * i / 48000));
  assert.ok(D.periodicity(tone, 48000) > 0.8);
});
