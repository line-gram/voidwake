/* Procedural starfield, pixel planets, wrecks, station, skiff and effects. */
(function (VW) {
  'use strict';

  const TAU = Math.PI * 2;
  const R = { cache: { planets: {}, starfield: null } };

  function rgba(r, g, b, a) {
    return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')';
  }

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function circlePath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  R.resize = function (state) {
    const canvas = state.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(240, window.innerHeight);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }
    state.view = { w: width, h: height, dpr: dpr };
  };

  function planetPixel(type, lon, lat, seed) {
    const cLon = Math.cos(lon);
    const sLon = Math.sin(lon);
    let base = [100, 110, 120];
    let spec = 0;
    if (type === 'ice') {
      const n = VW.fbm2(cLon * 1.8 + 3.1, sLon * 1.8 + lat * 2.4, seed, 4);
      const ridge = Math.abs(VW.fbm2(cLon * 5.2, lat * 6.4 + seed * 0.01, seed + 21, 3) - 0.5) * 2;
      base = mix([70, 123, 155], [220, 243, 252], VW.smoothstep(0.34, 0.72, n));
      if (ridge > 0.67) base = mix(base, [44, 86, 108], (ridge - 0.67) * 1.8);
      if (Math.abs(lat) > 0.77) base = mix(base, [239, 250, 255], 0.65);
      spec = 0.26;
    } else if (type === 'ocean') {
      const land = VW.fbm2(cLon * 2.2 + 4.8, sLon * 2.2 + lat * 2.7, seed, 4);
      const detail = VW.fbm2(cLon * 7.1, lat * 7.1 + 1.2, seed + 50, 3);
      if (land > 0.535) {
        const shore = VW.smoothstep(0.535, 0.58, land);
        const green = mix([108, 125, 87], [49, 82, 77], detail);
        base = mix([164, 162, 120], green, shore);
      } else {
        base = mix([15, 43, 75], [32, 99, 126], VW.smoothstep(0.18, 0.54, land));
      }
      const clouds = VW.fbm2(cLon * 4.5 + 2.7, lat * 6.8 - 1.3, seed + 77, 4);
      const cloud = VW.smoothstep(0.53, 0.69, clouds) * 0.62;
      base = mix(base, [224, 237, 242], cloud);
      spec = 0.32;
    } else if (type === 'gas') {
      const warp = VW.fbm2(cLon * 2.3, lat * 4.1, seed + 10, 4);
      const band = Math.sin(lat * 17 + warp * 5 + seed * 0.07);
      const band2 = Math.sin(lat * 39 + warp * 9.2);
      base = mix([72, 48, 37], [202, 144, 91], (band + 1) * 0.5);
      base = mix(base, [238, 209, 157], Math.max(0, band2) * 0.22);
      base = mix(base, [99, 57, 42], (1 - Math.abs(band)) * 0.16);
      const storm = VW.fbm2(cLon * 9.4 + 1.7, lat * 8.2, seed + 91, 3);
      if (storm > 0.62 && storm < 0.69 && lat > -0.24 && lat < 0.1) base = mix(base, [230, 125, 74], 0.72);
      spec = 0.02;
    } else if (type === 'rock') {
      const n = VW.fbm2(cLon * 3.6, lat * 4.1, seed + 8, 4);
      const craters = VW.fbm2(cLon * 10.5 + 9.3, lat * 11.7, seed + 42, 3);
      base = mix([55, 43, 37], [160, 103, 68], VW.smoothstep(0.26, 0.76, n));
      if (craters < 0.31) base = mix(base, [44, 35, 32], (0.31 - craters) * 2.2);
      if (craters > 0.71) base = mix(base, [190, 137, 94], (craters - 0.71) * 1.8);
    } else if (type === 'moon') {
      const n = VW.fbm2(cLon * 4.2, lat * 5.7, seed + 13, 4);
      const craters = VW.fbm2(cLon * 13.2, lat * 14.1, seed + 31, 3);
      base = mix([70, 77, 83], [158, 166, 168], VW.smoothstep(0.28, 0.7, n));
      if (craters < 0.3) base = mix(base, [47, 52, 57], 0.8);
      if (craters > 0.73) base = mix(base, [197, 202, 199], 0.5);
    }
    return { base: base, spec: spec };
  }

  function makePlanetTexture(planet) {
    const size = Math.max(512, Math.min(768, Math.round(planet.r * 1.32)));
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);
    const data = image.data;
    const lx = -0.57;
    const ly = -0.54;
    const lz = 0.62;
    for (let y = 0; y < size; y += 1) {
      const ny = (y + 0.5) / size * 2 - 1;
      for (let x = 0; x < size; x += 1) {
        const nx = (x + 0.5) / size * 2 - 1;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        const lon = Math.atan2(nx, nz);
        const lat = Math.asin(ny);
        const sample = planetPixel(planet.type, lon, lat, planet.seed);
        const ndl = nx * lx + ny * ly + nz * lz;
        const diff = Math.max(0, ndl);
        const rim = Math.pow(1 - nz, 2.1);
        const shade = 0.105 + diff * 0.97 + rim * 0.14;
        const glint = sample.spec * Math.pow(diff, 22) * 255;
        const idx = (y * size + x) * 4;
        const edge = Math.min(1, (1 - Math.sqrt(d2)) * size * 0.5);
        data[idx] = VW.clamp(sample.base[0] * shade + glint * 0.82 + rim * 10, 0, 255);
        data[idx + 1] = VW.clamp(sample.base[1] * shade + glint * 0.92 + rim * 12, 0, 255);
        data[idx + 2] = VW.clamp(sample.base[2] * shade + glint + rim * 16, 0, 255);
        data[idx + 3] = Math.round(255 * VW.clamp(edge, 0, 1));
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function makeStarfield() {
    const size = 1800;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rng = VW.makeRng(0x57a4f13);
    for (let i = 0; i < 920; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const hot = rng();
      const radius = hot > 0.985 ? 2.4 : hot > 0.93 ? 1.3 : 0.55 + rng() * 0.55;
      const alpha = 0.16 + rng() * 0.7;
      const tint = rng();
      const color = tint > 0.84 ? '205,233,245' : tint > 0.62 ? '125,242,255' : '255,255,255';
      ctx.fillStyle = rgba(+color.split(',')[0], +color.split(',')[1], +color.split(',')[2], alpha);
      circlePath(ctx, x, y, radius);
      ctx.fill();
      if (hot > 0.993) {
        ctx.strokeStyle = 'rgba(125,242,255,' + (alpha * 0.34) + ')';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(x - 8, y);
        ctx.lineTo(x + 8, y);
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x, y + 8);
        ctx.stroke();
      }
    }
    return canvas;
  }

  R.init = function (state) {
    state.canvas = document.getElementById('game');
    state.ctx = state.canvas.getContext('2d');
    state.particles = state.particles || [];
    state.fxrng = state.fxrng || VW.makeRng((state.world.seed || VW.SEED) ^ 0x91e10da5);
    if (!R.cache.starfield) R.cache.starfield = makeStarfield();
    for (let i = 0; i < state.world.planets.length; i += 1) {
      const planet = state.world.planets[i];
      if (!R.cache.planets[planet.id]) R.cache.planets[planet.id] = makePlanetTexture(planet);
    }
    R.resize(state);
    if (!state.cam) state.cam = { x: VW.CAM.titleX, y: VW.CAM.titleY, zoom: VW.CAM.titleZoom };
  };

  function drawBackground(ctx, state, cam) {
    const w = state.view.w;
    const h = state.view.h;
    const grad = ctx.createLinearGradient(0, 0, w * 0.8, h);
    grad.addColorStop(0, '#07111c');
    grad.addColorStop(0.44, '#040711');
    grad.addColorStop(1, '#02040a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const tile = 1800;
    const offX = ((-cam.x * 0.055) % tile + tile) % tile - tile;
    const offY = ((-cam.y * 0.055) % tile + tile) % tile - tile;
    ctx.globalAlpha = 0.86;
    for (let x = offX; x < w + tile; x += tile) {
      for (let y = offY; y < h + tile; y += tile) {
        ctx.drawImage(R.cache.starfield, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < state.world.nebulae.length; i += 1) {
      const n = state.world.nebulae[i];
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, 'rgba(' + n.color + ',' + (n.alpha * 0.72) + ')');
      g.addColorStop(0.38, 'rgba(' + n.color + ',' + (n.alpha * 0.35) + ')');
      g.addColorStop(1, 'rgba(' + n.color + ',0)');
      ctx.fillStyle = g;
      circlePath(ctx, n.x, n.y, n.r);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDeadStar(ctx, state) {
    const star = state.world.star;
    const t = state.time || 0;
    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.globalCompositeOperation = 'screen';
    const glow = ctx.createRadialGradient(0, 0, star.r * 0.55, 0, 0, star.r * 4.5);
    glow.addColorStop(0, 'rgba(255,122,61,0.24)');
    glow.addColorStop(0.24, 'rgba(255,122,61,0.11)');
    glow.addColorStop(0.6, 'rgba(125,242,255,0.035)');
    glow.addColorStop(1, 'rgba(125,242,255,0)');
    ctx.fillStyle = glow;
    circlePath(ctx, 0, 0, star.r * 4.5);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    const body = ctx.createRadialGradient(-star.r * 0.24, -star.r * 0.3, 8, 0, 0, star.r);
    body.addColorStop(0, '#151b22');
    body.addColorStop(0.68, '#080b11');
    body.addColorStop(1, '#020307');
    ctx.fillStyle = body;
    circlePath(ctx, 0, 0, star.r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,61,0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();

    for (let i = 0; i < 14; i += 1) {
      const a = i / 14 * TAU + Math.sin(i * 7.1) * 0.18;
      const rr = star.r * (0.18 + VW.hash2(i, 3, 77) * 0.78);
      const len = star.r * (0.2 + VW.hash2(i, 8, 81) * 0.52);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rr * 0.35, Math.sin(a) * rr * 0.35);
      ctx.lineTo(Math.cos(a + 0.18) * (rr + len * 0.45), Math.sin(a + 0.18) * (rr + len * 0.45));
      ctx.lineTo(Math.cos(a - 0.08) * (rr + len), Math.sin(a - 0.08) * (rr + len));
      ctx.strokeStyle = 'rgba(255,122,61,' + (0.16 + Math.sin(t * 1.2 + i) * 0.06) + ')';
      ctx.lineWidth = 1.2 + VW.hash2(i, 2, 99) * 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRing(ctx, planet, front) {
    const rx = planet.r * 1.96;
    const ry = planet.r * 0.40;
    ctx.save();
    ctx.translate(planet.x, planet.y);
    ctx.rotate(planet.angle);
    ctx.scale(1, ry / rx);
    const bands = [
      [0.99, 0.26, 'rgba(206,224,228,0.12)'],
      [0.91, 0.15, 'rgba(236,205,151,0.25)'],
      [0.83, 0.07, 'rgba(93,139,152,0.22)'],
      [0.80, 0.025, 'rgba(255,255,255,0.30)'],
    ];
    for (let i = 0; i < bands.length; i += 1) {
      const band = bands[i];
      ctx.beginPath();
      if (front) ctx.arc(0, 0, rx * band[0], 0.04, Math.PI - 0.04);
      else ctx.arc(0, 0, rx * band[0], 0, TAU);
      ctx.strokeStyle = band[2];
      ctx.lineWidth = rx * band[1];
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanet(ctx, state, planet) {
    const texture = R.cache.planets[planet.id];
    if (planet.ring) {
      drawRing(ctx, planet, false);
    }
    const glow = ctx.createRadialGradient(planet.x, planet.y, planet.r * 0.78, planet.x, planet.y, planet.r * 1.2);
    glow.addColorStop(0, 'rgba(125,242,255,0.03)');
    glow.addColorStop(0.72, 'rgba(125,242,255,0.06)');
    glow.addColorStop(1, 'rgba(125,242,255,0)');
    ctx.fillStyle = glow;
    circlePath(ctx, planet.x, planet.y, planet.r * 1.2);
    ctx.fill();
    ctx.drawImage(texture, planet.x - planet.r, planet.y - planet.r, planet.r * 2, planet.r * 2);
    ctx.strokeStyle = planet.type === 'ice' ? 'rgba(207,233,245,0.35)' : 'rgba(125,242,255,0.18)';
    ctx.lineWidth = 1.4;
    circlePath(ctx, planet.x, planet.y, planet.r - 0.8);
    ctx.stroke();
    if (planet.ring) drawRing(ctx, planet, true);
    if (planet.id === 'oshun') {
      ctx.fillStyle = 'rgba(166,255,216,0.38)';
      circlePath(ctx, planet.x - planet.r * 0.25, planet.y - planet.r * 0.34, planet.r * 0.03);
      ctx.fill();
    }
  }

  function drawRock(ctx, rock, state) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot + (state.time || 0) * rock.spin);
    ctx.beginPath();
    for (let i = 0; i < rock.shape.length; i += 1) {
      const p = rock.shape[i];
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(-rock.r * 0.38, -rock.r * 0.45, 1, 0, 0, rock.r * 1.25);
    g.addColorStop(0, '#303844');
    g.addColorStop(0.55, '#151b24');
    g.addColorStop(1, '#070b10');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(163,179,188,0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-rock.r * 0.24, -rock.r * 0.25, rock.r * 0.28, 3.8, 5.7);
    ctx.strokeStyle = 'rgba(207,233,245,0.16)';
    ctx.stroke();
    if (rock.r > 24) {
      ctx.fillStyle = 'rgba(255,182,72,0.55)';
      circlePath(ctx, rock.r * 0.25, rock.r * 0.14, 1.1);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCoreGlow(ctx, x, y, t, color) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const pulse = 0.82 + Math.sin(t * 3.6) * 0.18;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 29 * pulse);
    g.addColorStop(0, 'rgba(255,247,210,0.98)');
    g.addColorStop(0.12, color || 'rgba(255,182,72,0.95)');
    g.addColorStop(0.48, color || 'rgba(255,182,72,0.25)');
    g.addColorStop(1, 'rgba(255,182,72,0)');
    ctx.fillStyle = g;
    circlePath(ctx, x, y, 29 * pulse);
    ctx.fill();
    ctx.strokeStyle = 'rgba(166,255,216,0.66)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 17 + Math.sin(t * 2.8) * 5, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawWreck(ctx, state, site) {
    const t = state.time || 0;
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(site.angle);
    const scale = site.kind === 'tender' ? 1.24 : 1;
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(4, 12, 88, 22, 0.2, 0, TAU);
    ctx.fill();

    const hull = '#17222d';
    const edge = 'rgba(137,168,183,0.72)';
    pathHull(ctx, [
      [-78, -9], [-56, -21], [-12, -19], [9, -11], [45, -15], [76, -5],
      [83, 4], [58, 13], [24, 12], [-8, 18], [-50, 17], [-80, 7],
    ], hull, edge, 1.4);
    ctx.fillStyle = '#0a1017';
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.lineTo(46, -8);
    ctx.lineTo(53, 10);
    ctx.lineTo(16, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,242,255,0.3)';
    ctx.stroke();

    for (let i = -54; i <= 29; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, -15);
      ctx.lineTo(i + 7, 8);
      ctx.strokeStyle = 'rgba(126,151,164,0.26)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,182,72,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, -17);
    ctx.lineTo(-18, -17);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,93,108,0.55)';
    ctx.beginPath();
    ctx.moveTo(-7, 16);
    ctx.lineTo(12, 16);
    ctx.stroke();

    ctx.fillStyle = '#111a22';
    ctx.strokeStyle = 'rgba(137,168,183,0.55)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.rect(-58 + i * 37, 13, 22, 8);
      ctx.fill();
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i += 1) {
      const px = -92 + VW.hash2(i, site.seed, 3) * 178;
      const py = -28 + VW.hash2(i, site.seed, 8) * 54;
      const pr = 1.1 + VW.hash2(i, site.seed, 12) * 4;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(VW.hash2(i, 6, site.seed) * TAU);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,122,61,0.34)' : 'rgba(141,174,185,0.25)';
      ctx.beginPath();
      ctx.moveTo(-pr * 1.7, -pr);
      ctx.lineTo(pr * 1.9, 0);
      ctx.lineTo(-pr, pr * 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (site.core && !site.coreTaken) {
      drawCoreGlow(ctx, 31, -2, t, 'rgba(255,182,72,0.9)');
      ctx.fillStyle = '#fff7d1';
      circlePath(ctx, 31, -2, 3.1);
      ctx.fill();
    }
    ctx.fillStyle = Math.sin(t * 4.4 + site.seed) > 0 ? 'rgba(125,242,255,0.95)' : 'rgba(125,242,255,0.28)';
    circlePath(ctx, -73, 2, 2.1);
    ctx.fill();
    ctx.restore();
  }

  function pathHull(ctx, points, fill, stroke, width) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 1) {
      if (i === 0) ctx.moveTo(points[i][0], points[i][1]);
      else ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawPlatform(ctx, state, site) {
    const t = state.time || 0;
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(site.angle);
    ctx.strokeStyle = 'rgba(125,242,255,0.45)';
    ctx.fillStyle = '#111c24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * TAU;
      const rr = site.kind === 'platform' ? 60 : 49;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(207,233,245,0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * TAU + 0.52;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 45, Math.sin(a) * 45);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? 'rgba(255,182,72,0.7)' : 'rgba(125,242,255,0.65)';
      circlePath(ctx, Math.cos(a) * 51, Math.sin(a) * 51, 1.5);
      ctx.fill();
    }
    ctx.fillStyle = '#1b2b34';
    ctx.strokeStyle = 'rgba(166,255,216,0.6)';
    ctx.beginPath();
    ctx.rect(-18, -11, 36, 22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, -40);
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 3.2) > 0 ? 'rgba(255,182,72,0.9)' : 'rgba(255,182,72,0.25)';
    circlePath(ctx, 0, -41, 3);
    ctx.fill();
    if (site.kind === 'surface') {
      ctx.strokeStyle = 'rgba(207,233,245,0.22)';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(0, 0, 69 + i * 10, i * 0.7, i * 0.7 + 1.6);
        ctx.stroke();
      }
    }
    if (site.kind === 'ruins') {
      ctx.strokeStyle = 'rgba(255,182,72,0.5)';
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(-35 + i * 35, 14, 22 - i * 3, Math.PI, TAU);
        ctx.stroke();
      }
    }
    if (site.core && !site.coreTaken) drawCoreGlow(ctx, 7, 0, t, 'rgba(255,182,72,0.9)');
    ctx.restore();
  }

  function drawAnomaly(ctx, state, site) {
    const t = state.time || 0;
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i += 1) {
      const a = t * (0.11 + i * 0.025) + i * 0.72;
      const rr = 30 + i * 29;
      ctx.save();
      ctx.rotate(a);
      ctx.scale(1, 0.34 + i * 0.055);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0.25, Math.PI * 1.75);
      ctx.strokeStyle = i % 2 ? 'rgba(255,122,61,0.18)' : 'rgba(125,242,255,0.25)';
      ctx.lineWidth = 3 + i * 0.6;
      ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 68);
    g.addColorStop(0, 'rgba(2,4,9,1)');
    g.addColorStop(0.45, 'rgba(29,87,100,0.42)');
    g.addColorStop(1, 'rgba(255,122,61,0)');
    ctx.fillStyle = g;
    circlePath(ctx, 0, 0, 68);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.setLineDash([6, 9]);
    ctx.strokeStyle = 'rgba(255,93,108,' + (0.3 + Math.sin(t * 2.2) * 0.12) + ')';
    ctx.lineWidth = 1.4;
    circlePath(ctx, 0, 0, site.hazardR);
    ctx.stroke();
    ctx.setLineDash([]);
    if (site.core && !site.coreTaken) drawCoreGlow(ctx, 0, 0, t, 'rgba(255,182,72,0.9)');
    ctx.restore();
  }

  function drawSite(ctx, state, site) {
    if (site.kind === 'wreck' || site.kind === 'tender') drawWreck(ctx, state, site);
    else if (site.kind === 'anomaly') drawAnomaly(ctx, state, site);
    else drawPlatform(ctx, state, site);
  }

  function drawStation(ctx, state) {
    const relay = state.world.relay;
    const t = state.time || 0;
    ctx.save();
    ctx.translate(relay.x, relay.y);
    ctx.globalCompositeOperation = 'screen';
    const halo = ctx.createRadialGradient(0, 0, 32, 0, 0, 240);
    halo.addColorStop(0, 'rgba(125,242,255,0.13)');
    halo.addColorStop(0.52, 'rgba(125,242,255,0.055)');
    halo.addColorStop(1, 'rgba(125,242,255,0)');
    ctx.fillStyle = halo;
    circlePath(ctx, 0, 0, 240);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.save();
    ctx.rotate(0.13);
    for (let side = -1; side <= 1; side += 2) {
      ctx.strokeStyle = 'rgba(144,167,177,0.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(side * 45, 0);
      ctx.lineTo(side * 128, 0);
      ctx.stroke();
      for (let panel = 0; panel < 3; panel += 1) {
        const px = side * (137 + panel * 55);
        ctx.fillStyle = '#0e2534';
        ctx.strokeStyle = 'rgba(125,242,255,0.5)';
        ctx.lineWidth = 1;
        ctx.fillRect(px - 25, -24, 50, 48);
        ctx.strokeRect(px - 25, -24, 50, 48);
        ctx.strokeStyle = 'rgba(125,242,255,0.18)';
        for (let i = 1; i < 4; i += 1) {
          ctx.beginPath();
          ctx.moveTo(px - 25, -24 + i * 12);
          ctx.lineTo(px + 25, -24 + i * 12);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(px, -24);
        ctx.lineTo(px, 24);
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(t * 0.034);
    for (let i = 0; i < 8; i += 1) {
      const a = i / 8 * TAU;
      ctx.strokeStyle = 'rgba(145,169,180,0.44)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
      ctx.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(-0.25);
    ctx.scale(1, 0.66);
    ctx.strokeStyle = '#516571';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(0, 0, 111, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125,242,255,0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 111, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 18; i += 1) {
      const a = i / 18 * TAU + t * 0.012;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,182,72,0.82)' : 'rgba(125,242,255,0.72)';
      circlePath(ctx, Math.cos(a) * 111, Math.sin(a) * 111, 1.7);
      ctx.fill();
    }
    ctx.restore();

    const hub = ctx.createRadialGradient(-13, -16, 2, 0, 0, 43);
    hub.addColorStop(0, '#47616c');
    hub.addColorStop(0.55, '#1d2a32');
    hub.addColorStop(1, '#0a1015');
    ctx.fillStyle = hub;
    circlePath(ctx, 0, 0, 42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(166,255,216,0.62)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(125,242,255,0.7)';
    circlePath(ctx, 0, 0, 6 + Math.sin(t * 2.6) * 1.2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(171,193,201,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(31, 30);
    ctx.lineTo(122, 83);
    ctx.lineTo(166, 97);
    ctx.stroke();
    ctx.fillStyle = '#24343d';
    ctx.strokeStyle = 'rgba(255,182,72,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(157, 87, 20, 21);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 5.1) > 0 ? '#ffb648' : '#5b4321';
    circlePath(ctx, 176, 84, 2.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,93,108,0.9)';
    circlePath(ctx, -42, -16, 2.2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ctx, state) {
    const ship = state.ship;
    if (!ship || state.mode === 'title') return;
    const t = state.time || 0;
    let x = ship.x;
    let y = ship.y;
    let angle = ship.angle;
    if (state.mode === 'docked') {
      const dock = VW.World.dockPoint(state.world.relay);
      x = dock.x;
      y = dock.y;
      angle = dock.angle;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (ship.thrusting && state.mode !== 'docked') {
      const flicker = 0.88 + Math.sin(t * 38) * 0.12 + Math.sin(t * 71) * 0.06;
      const len = (21 + VW.Ship.speed(ship) * 0.07) * flicker;
      ctx.globalCompositeOperation = 'screen';
      const flame = ctx.createLinearGradient(-20, 0, -20 - len, 0);
      flame.addColorStop(0, 'rgba(255,247,210,0.98)');
      flame.addColorStop(0.22, 'rgba(125,242,255,0.95)');
      flame.addColorStop(0.54, 'rgba(255,182,72,0.55)');
      flame.addColorStop(1, 'rgba(255,122,61,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(-20 - len, -2.4 + Math.sin(t * 33) * 1.2);
      ctx.lineTo(-20 - len * 0.72, 0);
      ctx.lineTo(-20 - len, 2.4 + Math.cos(t * 29) * 1.2);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();
      const glow = ctx.createRadialGradient(-21, 0, 1, -21, 0, 37);
      glow.addColorStop(0, 'rgba(125,242,255,0.55)');
      glow.addColorStop(1, 'rgba(125,242,255,0)');
      ctx.fillStyle = glow;
      circlePath(ctx, -21, 0, 37);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (ship.braking && state.mode !== 'docked') {
      ctx.fillStyle = 'rgba(255,182,72,0.52)';
      ctx.beginPath();
      ctx.moveTo(19, -4);
      ctx.lineTo(28, -8);
      ctx.lineTo(25, -2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(19, 4);
      ctx.lineTo(28, 8);
      ctx.lineTo(25, 2);
      ctx.closePath();
      ctx.fill();
    }
    pathHull(ctx, [
      [25, 0], [10, -8], [-8, -10], [-20, -9], [-23, -4], [-19, 0],
      [-23, 4], [-20, 9], [-8, 10], [10, 8],
    ], '#19242d', 'rgba(166,255,216,0.82)', 1.4);
    ctx.fillStyle = '#071115';
    ctx.beginPath();
    ctx.ellipse(5, 0, 10, 5.1, 0, 0, TAU);
    ctx.fill();
    const cockpit = ctx.createLinearGradient(-2, -5, 11, 4);
    cockpit.addColorStop(0, 'rgba(47,121,138,0.45)');
    cockpit.addColorStop(0.52, 'rgba(125,242,255,0.86)');
    cockpit.addColorStop(1, 'rgba(7,24,31,0.9)');
    ctx.fillStyle = cockpit;
    ctx.beginPath();
    ctx.ellipse(4, 0, 8.2, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(207,233,245,0.38)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,182,72,0.6)';
    ctx.beginPath();
    ctx.moveTo(-10, -8.5);
    ctx.lineTo(-4, -8.5);
    ctx.stroke();
    ctx.fillStyle = ship.air < VW.RES.airWarn ? 'rgba(255,93,108,0.95)' : 'rgba(166,255,216,0.9)';
    circlePath(ctx, -13, 0, 1.5);
    ctx.fill();
    if (state.mode === 'docked') {
      ctx.strokeStyle = 'rgba(166,255,216,0.4)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-42, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawTarget(ctx, state) {
    const ship = state.ship;
    if (!ship || !state.targetId || state.mode !== 'playing') return;
    const target = VW.World.byId(state.world, state.targetId);
    if (!target) return;
    const t = state.time || 0;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,182,72,0.62)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([9, 10]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.moveTo(ship.x + Math.cos(ship.angle) * 24, ship.y + Math.sin(ship.angle) * 24);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 19 + Math.sin(t * 3.1) * 2;
    ctx.strokeStyle = 'rgba(255,182,72,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, pulse, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2;
      ctx.moveTo(target.x + Math.cos(a) * (pulse + 7), target.y + Math.sin(a) * (pulse + 7));
      ctx.lineTo(target.x + Math.cos(a) * (pulse + 17), target.y + Math.sin(a) * (pulse + 17));
    }
    ctx.stroke();

    const title = target.name;
    const loot = target.id === 'relay' ? 'SAFE HARBOR · DOCK' : (target.discovered ? VW.World.remainingLabel(target) : 'UNRESOLVED SIGNAL · SCAN');
    ctx.font = '600 14px "Lucida Console", "Courier New", monospace';
    const tw = Math.max(ctx.measureText(title).width, ctx.measureText(loot).width);
    const lx = target.x + 27;
    const ly = target.y - 40;
    ctx.fillStyle = 'rgba(4,6,13,0.82)';
    ctx.fillRect(lx - 7, ly - 14, tw + 14, 34);
    ctx.strokeStyle = 'rgba(255,182,72,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx - 7, ly - 14, tw + 14, 34);
    ctx.fillStyle = '#ffb648';
    ctx.fillText(title, lx, ly);
    ctx.font = '500 10px "Lucida Console", "Courier New", monospace';
    ctx.fillStyle = target.core && !target.coreTaken ? '#a6ffd8' : 'rgba(207,233,245,0.7)';
    ctx.fillText(loot, lx, ly + 13);
    ctx.restore();
  }

  function updateParticles(state, dt) {
    const particles = state.particles;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.12, dt);
      p.vy *= Math.pow(0.12, dt);
      if (p.type === 'text') p.vy = -22;
      if (p.type === 'dust') p.vy += 4 * dt;
    }
  }

  function drawParticles(ctx, state) {
    const particles = state.particles;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const alpha = VW.clamp(p.life / p.max, 0, 1);
      if (p.type === 'text') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.font = '600 12px "Lucida Console", monospace';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'lighter';
      } else if (p.type === 'spark' || p.type === 'debris') {
        const len = p.type === 'spark' ? 5 : 2.4;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = alpha * 0.9;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.028 * len, p.y - p.vy * 0.028 * len);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillStyle = p.color;
        circlePath(ctx, p.x, p.y, p.size * (2 - alpha));
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawScan(ctx, state) {
    const scan = state.scan;
    if (!scan) return;
    const fade = VW.clamp(scan.life / scan.max, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = 'rgba(125,242,255,' + (fade * 0.74) + ')';
    ctx.lineWidth = 2.2;
    circlePath(ctx, scan.x, scan.y, scan.r);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(166,255,216,' + (fade * 0.25) + ')';
    ctx.lineWidth = 8;
    circlePath(ctx, scan.x, scan.y, Math.max(0, scan.r - 8));
    ctx.stroke();
    ctx.restore();
  }

  function drawSalvageBeam(ctx, state) {
    const action = state.hold;
    if (!action || action.kind !== 'salvage' || !action.active || !state.ship) return;
    const site = action.target;
    if (!site) return;
    const ship = state.ship;
    const t = state.time || 0;
    const noseX = ship.x + Math.cos(ship.angle) * 23;
    const noseY = ship.y + Math.sin(ship.angle) * 23;
    const jitter = Math.sin(t * 51) * 5 + Math.sin(t * 29) * 3;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = 'rgba(125,242,255,0.34)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(noseX, noseY);
    ctx.lineTo(site.x + jitter * 0.2, site.y + jitter);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(239,255,255,0.94)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(noseX, noseY);
    ctx.lineTo(site.x + jitter * 0.1, site.y + jitter * 0.7);
    ctx.stroke();
    const flare = 20 + Math.sin(t * 19) * 5;
    const hot = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, flare);
    hot.addColorStop(0, 'rgba(255,255,255,0.96)');
    hot.addColorStop(0.18, 'rgba(125,242,255,0.72)');
    hot.addColorStop(0.5, 'rgba(255,182,72,0.18)');
    hot.addColorStop(1, 'rgba(255,122,61,0)');
    ctx.fillStyle = hot;
    circlePath(ctx, site.x, site.y, flare);
    ctx.fill();
    for (let i = 0; i < 16; i += 1) {
      const a = t * (7 + i * 0.7) + i * 1.31;
      const len = 7 + (i % 5) * 5 + Math.sin(t * 25 + i) * 3;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,247,210,0.94)' : (i % 2 ? 'rgba(255,182,72,0.82)' : 'rgba(125,242,255,0.86)');
      ctx.lineWidth = 0.8 + (i % 3) * 0.5;
      ctx.beginPath();
      ctx.moveTo(site.x + Math.cos(a) * 5, site.y + Math.sin(a) * 5);
      ctx.lineTo(site.x + Math.cos(a) * len, site.y + Math.sin(a) * len);
      ctx.stroke();
    }
    for (let i = 0; i < 7; i += 1) {
      const a = t * (8 + i) + i * 1.8;
      const rr = 5 + i * 3;
      ctx.fillStyle = i % 2 ? 'rgba(255,182,72,0.92)' : 'rgba(125,242,255,0.9)';
      circlePath(ctx, site.x + Math.cos(a) * rr, site.y + Math.sin(a) * rr, 1.2 + (i % 3) * 0.5);
      ctx.fill();
    }
    ctx.restore();
  }

  R.updateCamera = function (state, dt) {
    if (state.mode === 'title') {
      state.cam.x = VW.CAM.titleX;
      state.cam.y = VW.CAM.titleY;
      state.cam.zoom = VW.CAM.titleZoom;
      return;
    }
    const ship = state.ship;
    if (!ship) return;
    const lookX = ship.x + ship.vx * VW.CAM.lookahead;
    const lookY = ship.y + ship.vy * VW.CAM.lookahead;
    const k = 1 - Math.exp(-VW.CAM.follow * dt);
    state.cam.x += (lookX - state.cam.x) * k;
    state.cam.y += (lookY - state.cam.y) * k;
    state.cam.zoom = VW.CAM.zoom;
    state.shake = Math.max(0, (state.shake || 0) - dt * 28);
  };

  R.frame = function (state, dt) {
    R.resize(state);
    const ctx = state.ctx;
    const view = state.view;
    const cam = state.cam;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    drawBackground(ctx, state, cam);

    const shake = state.shake || 0;
    const shakeX = shake ? Math.sin(state.time * 81) * shake * 0.55 : 0;
    const shakeY = shake ? Math.cos(state.time * 73) * shake * 0.45 : 0;
    ctx.save();
    ctx.translate(view.w / 2 + shakeX, view.h / 2 + shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    drawNebulae(ctx, state);
    drawDeadStar(ctx, state);
    for (let i = 0; i < state.world.planets.length; i += 1) drawPlanet(ctx, state, state.world.planets[i]);
    for (let i = 0; i < state.world.asteroids.length; i += 1) {
      const rock = state.world.asteroids[i];
      const margin = 120 / cam.zoom;
      if (Math.abs(rock.x - cam.x) < view.w / cam.zoom / 2 + margin && Math.abs(rock.y - cam.y) < view.h / cam.zoom / 2 + margin) {
        drawRock(ctx, rock, state);
      }
    }
    for (let i = 0; i < state.world.sites.length; i += 1) drawSite(ctx, state, state.world.sites[i]);
    drawStation(ctx, state);
    drawTarget(ctx, state);
    drawShip(ctx, state);
    updateParticles(state, dt);
    drawParticles(ctx, state);
    drawSalvageBeam(ctx, state);
    drawScan(ctx, state);
    ctx.restore();

    const vignette = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.24, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.76);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.72, 'rgba(0,0,0,0.10)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.w, view.h);
  };

  VW.Render = R;

  VW.fx = function (state, type, x, y, opts) {
    const o = opts || {};
    const rng = state.fxrng || Math.random;
    const count = o.count || 8;
    if (!state.particles) state.particles = [];
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length > 520) state.particles.shift();
      const angle = rng() * TAU;
      const speed = (o.speed || 70) * (0.35 + rng() * 0.9);
      state.particles.push({
        type: type,
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: (o.life || 0.65) * (0.6 + rng() * 0.55),
        max: o.life || 0.65,
        size: o.size || 1.2 + rng() * 1.8,
        color: o.color || VW.PALETTE.cyan,
      });
    }
  };

  VW.floatText = function (state, text, x, y, color) {
    if (!state.particles) state.particles = [];
    state.particles.push({
      type: 'text', text: text, x: x, y: y, vx: 0, vy: -22,
      life: 1.45, max: 1.45, size: 12, color: color || VW.PALETTE.mint,
    });
  };
})(window.VW);
