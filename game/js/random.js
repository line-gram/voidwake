/* Deterministic random numbers, value noise and tiny maths helpers. */
(function (VW) {
  'use strict';

  VW.makeRng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  VW.clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };

  VW.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  VW.smooth = function (t) {
    return t * t * (3 - 2 * t);
  };

  VW.smoothstep = function (a, b, v) {
    const t = VW.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  VW.dist2 = function (ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  };

  VW.dist = function (ax, ay, bx, by) {
    return Math.sqrt(VW.dist2(ax, ay, bx, by));
  };

  VW.angleNorm = function (a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  VW.angleTo = function (ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  };

  VW.bearing = function (ax, ay, bx, by) {
    return ((Math.atan2(by - ay, bx - ax) * 180 / Math.PI) + 450) % 360;
  };

  VW.pad2 = function (n) {
    return n < 10 ? '0' + n : String(n);
  };

  VW.fmtTime = function (seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return VW.pad2(Math.floor(s / 60)) + ':' + VW.pad2(s % 60);
  };

  VW.fmtCredits = function (n) {
    return Math.round(n).toLocaleString('en-US');
  };

  VW.hash2 = function (x, y, seed) {
    let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ (seed | 0);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  };

  function softNoise(x, y, seed) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = VW.smooth(x - xi);
    const ty = VW.smooth(y - yi);
    const a = VW.hash2(xi, yi, seed);
    const b = VW.hash2(xi + 1, yi, seed);
    const c = VW.hash2(xi, yi + 1, seed);
    const d = VW.hash2(xi + 1, yi + 1, seed);
    return VW.lerp(VW.lerp(a, b, tx), VW.lerp(c, d, tx), ty);
  }

  VW.noise2 = function (x, y, seed) {
    return softNoise(x, y, seed || 0);
  };

  VW.fbm2 = function (x, y, seed, octaves) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = x;
    let fy = y;
    const count = octaves || 4;
    for (let i = 0; i < count; i += 1) {
      sum += softNoise(fx, fy, seed + i * 131) * amp;
      norm += amp;
      amp *= 0.5;
      fx *= 2.03;
      fy *= 2.01;
    }
    return sum / norm;
  };

  VW.randRange = function (rng, lo, hi) {
    return lo + (hi - lo) * rng();
  };

  VW.pick = function (rng, list) {
    return list[Math.floor(rng() * list.length) % list.length];
  };
})(window.VW);
