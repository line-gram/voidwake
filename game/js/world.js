/* The Kestrel Reach: one fixed, deterministic 9000 x 9000 system. */
(function (VW) {
  'use strict';

  function makeSite(data) {
    const crates = data.crates.slice();
    return {
      id: data.id,
      name: data.name,
      kind: data.kind,
      x: data.x,
      y: data.y,
      angle: data.angle || 0,
      seed: data.seed,
      core: !!data.core,
      fuelLeft: data.fuel,
      cratesLeft: crates,
      cratesTotal: crates.length,
      coreTaken: false,
      discovered: false,
      scanned: false,
      visits: 0,
      drawR: data.drawR || 64,
      hazardR: data.hazardR || 0,
      scanSummary: data.scanSummary,
      flavor: data.flavor,
    };
  }

  VW.World = {};

  VW.World.create = function (seed) {
    const rng = VW.makeRng((seed || VW.SEED) ^ 0x5a17);
    const planets = [
      { id: 'veyra', name: 'VEYRA', type: 'ice', x: 1880, y: 2560, r: 486, seed: 11, angle: -0.3, ring: false },
      { id: 'oshun', name: 'OSHUN', type: 'ocean', x: 6420, y: 2740, r: 612, seed: 22, angle: 0.32, ring: true },
      { id: 'tarn', name: 'TARN', type: 'rock', x: 7100, y: 6280, r: 424, seed: 33, angle: -0.55, ring: false },
      { id: 'sable', name: 'SABLE', type: 'gas', x: 2420, y: 6920, r: 742, seed: 44, angle: 0.18, ring: false },
      { id: 'morrow', name: 'MORROW', type: 'moon', x: 5180, y: 880, r: 118, seed: 55, angle: 0.9, ring: false },
    ];

    const relay = {
      id: 'relay',
      name: 'RELAY NINE',
      kind: 'station',
      x: 4080,
      y: 1490,
      r: 168,
      dockRange: VW.REACH.dock,
      discovered: true,
      scanned: true,
      core: false,
      flavor: 'ORBITAL SALVAGE EXCHANGE · BERTH 09',
    };

    const sites = [
      makeSite({
        id: 'halcyon', name: 'ISV HALCYON', kind: 'wreck', x: 3420, y: 2060, angle: -0.38,
        seed: 101, core: true, fuel: 26, crates: [170, 170], drawR: 92,
        scanSummary: 'BEACON CORE · 26 FUEL · 340 CR SURVEY TAPES',
        flavor: 'SURVEY SHIP · LOST WITH KESTREL · 400 YEARS',
      }),
      makeSite({
        id: 'osric', name: 'FLEET TENDER OSRIC', kind: 'tender', x: 7380, y: 3220, angle: -1.08,
        seed: 202, core: true, fuel: 20, crates: [155, 155, 155, 155], drawR: 122,
        scanSummary: 'BEACON CORE · 20 FUEL · 620 CR CRATES',
        flavor: 'FLEET TENDER · CARGO SPINE INTACT',
      }),
      makeSite({
        id: 'aerostat', name: 'SABLE AEROSTAT', kind: 'platform', x: 2420, y: 5996, angle: 0.12,
        seed: 303, core: true, fuel: 22, crates: [160, 160, 160], drawR: 82,
        scanSummary: 'BEACON CORE · 22 FUEL · 480 CR ASSAY',
        flavor: 'SURFACE PLATFORM · UPPER CLOUD DECK',
      }),
      makeSite({
        id: 'cryo', name: 'VEYRA CRYO FIELD', kind: 'surface', x: 2270, y: 2180, angle: -0.7,
        seed: 404, core: false, fuel: 14, crates: [137, 137, 136], drawR: 72,
        scanSummary: '14 FUEL · 410 CR FROZEN SAMPLES',
        flavor: 'SURFACE SURVEY · CRYO VAULT 3',
      }),
      makeSite({
        id: 'dust', name: 'DUST RUNNER', kind: 'wreck', x: 1520, y: 4860, angle: 0.72,
        seed: 505, core: false, fuel: 30, crates: [140, 140], drawR: 66,
        scanSummary: '30 FUEL · 280 CR CLAIM CHIPS',
        flavor: 'COURIER WRECK · TRANSPONDER STILL HOT',
      }),
      makeSite({
        id: 'tarn', name: 'TARN COLONY RUINS', kind: 'ruins', x: 7100, y: 5800, angle: 0.2,
        seed: 606, core: false, fuel: 0, crates: [140, 140, 140, 140], drawR: 92,
        scanSummary: '560 CR ARCHIVE CORES · NO FUEL',
        flavor: 'SURFACE RUINS · ARCHIVE DOME BREACHED',
      }),
      makeSite({
        id: 'quiet', name: 'THE QUIET', kind: 'anomaly', x: 5350, y: 3880, angle: -0.2,
        seed: 707, core: false, fuel: 0, crates: [180, 180, 180, 180, 180, 180, 160], drawR: 88,
        hazardR: 190,
        scanSummary: 'HAZARD · 980 CR LATTICE · 260 CR READINGS',
        flavor: 'GRAVITY ANOMALY · HULL SHEAR WARNING',
      }),
    ];

    const belts = [
      { name: 'HALCYON DRIFT', x: 2940, y: 1830, inner: 275, outer: 600, count: 7 },
      { name: 'GLASS VERGE', x: 6140, y: 1840, inner: 260, outer: 690, count: 8 },
      { name: 'EMBER SHOAL', x: 3260, y: 3360, inner: 280, outer: 860, count: 10 },
      { name: 'SABLE WAKE', x: 3500, y: 6480, inner: 280, outer: 900, count: 10 },
    ];

    const asteroids = [];
    belts.forEach(function (belt, beltIndex) {
      let accepted = 0;
      let attempts = 0;
      while (accepted < belt.count && attempts < belt.count * 80) {
        attempts += 1;
        const a = rng() * Math.PI * 2;
        const rr = VW.lerp(belt.inner, belt.outer, Math.sqrt(rng()));
        const x = belt.x + Math.cos(a) * rr;
        const y = belt.y + Math.sin(a) * rr;
        const radius = 10 + Math.pow(rng(), 1.6) * 22;
        if (x < 260 || y < 260 || x > VW.WORLD - 260 || y > VW.WORLD - 260) continue;
        if (VW.dist(x, y, relay.x, relay.y) < 420) continue;
        if (VW.dist(x, y, 3420, 2060) < 250) continue;
        let blocked = false;
        for (let i = 0; i < planets.length; i += 1) {
          if (VW.dist(x, y, planets[i].x, planets[i].y) < planets[i].r + 78) { blocked = true; break; }
        }
        if (blocked) continue;
        for (let i = 0; i < sites.length; i += 1) {
          if (VW.dist(x, y, sites[i].x, sites[i].y) < sites[i].drawR + 58) { blocked = true; break; }
        }
        if (blocked) continue;
        const shape = [];
        const points = 7 + Math.floor(rng() * 5);
        for (let j = 0; j < points; j += 1) {
          const angle = j / points * Math.PI * 2;
          const variance = 0.62 + rng() * 0.42;
          shape.push([Math.cos(angle) * radius * variance, Math.sin(angle) * radius * variance]);
        }
        asteroids.push({
          id: 'rock-' + beltIndex + '-' + accepted,
          x: x, y: y, r: radius, seed: Math.floor(rng() * 1e9), rot: rng() * Math.PI * 2,
          spin: (rng() - 0.5) * 0.09, driftX: (rng() - 0.5) * 0.8, driftY: (rng() - 0.5) * 0.8,
          shape: shape, belt: belt.name,
        });
        accepted += 1;
      }
    });

    const nebulae = [
      { x: 1680, y: 2920, r: 1750, color: '29, 111, 142', alpha: 0.20 },
      { x: 6180, y: 1820, r: 1480, color: '95, 72, 156', alpha: 0.16 },
      { x: 7080, y: 6320, r: 2100, color: '132, 68, 38', alpha: 0.14 },
      { x: 1600, y: 6880, r: 1880, color: '29, 105, 92', alpha: 0.12 },
      { x: 4750, y: 4620, r: 2600, color: '49, 82, 116', alpha: 0.13 },
    ];

    return {
      seed: seed || VW.SEED,
      size: VW.WORLD,
      star: { x: 4500, y: 4500, r: 268, name: 'KESTREL', kind: 'deadstar' },
      planets: planets,
      relay: relay,
      sites: sites,
      asteroids: asteroids,
      belts: belts,
      nebulae: nebulae,
    };
  };

  VW.World.targets = function (world) {
    return [world.relay].concat(world.sites);
  };

  VW.World.byId = function (world, id) {
    if (id === 'relay') return world.relay;
    for (let i = 0; i < world.sites.length; i += 1) {
      if (world.sites[i].id === id) return world.sites[i];
    }
    return null;
  };

  VW.World.dockPoint = function (relay) {
    return { x: relay.x + 141, y: relay.y + 91, angle: 0.54 };
  };

  VW.World.siteHasLoot = function (site) {
    return !!site && (site.core && !site.coreTaken || site.fuelLeft > 0 || site.cratesLeft.length > 0);
  };

  VW.World.remainingLabel = function (site) {
    if (!site) return '';
    if (!site.discovered) return 'UNRESOLVED SIGNAL';
    const parts = [];
    if (site.core && !site.coreTaken) parts.push('BEACON CORE');
    if (site.fuelLeft > 0) parts.push(Math.round(site.fuelLeft) + ' FUEL');
    if (site.cratesLeft.length > 0) parts.push(site.cratesLeft.length + ' CRATE' + (site.cratesLeft.length === 1 ? '' : 'S'));
    return parts.length ? parts.join(' · ') : 'SALVAGE EXHAUSTED';
  };

  VW.World.remainingCredits = function (site) {
    let total = 0;
    for (let i = 0; i < site.cratesLeft.length; i += 1) total += site.cratesLeft[i];
    return total;
  };

  VW.World.siteTitle = function (site) {
    if (!site) return '';
    return site.kind === 'station' ? site.name : site.name;
  };
})(window.VW);
