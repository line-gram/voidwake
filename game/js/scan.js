/* Scan, target, salvage, docking, settlement and purchase rules. */
(function (VW) {
  'use strict';

  const S = {};

  function actionLabel(near) {
    if (!near) return '';
    if (near.kind === 'dock') return 'E DOCKING · RELAY NINE';
    const site = near.target;
    if (site.kind === 'anomaly') return 'E SAMPLING · THE QUIET';
    if (site.kind === 'surface' || site.kind === 'platform' || site.kind === 'ruins') return 'E SURVEYING · ' + site.name;
    return 'E CUTTING IN - ' + site.name;
  }

  S.nearestInteraction = function (state) {
    const ship = state.ship;
    const world = state.world;
    if (!ship) return null;
    const dockDist = VW.dist(ship.x, ship.y, world.relay.x, world.relay.y);
    if (dockDist <= VW.REACH.dock) {
      return { kind: 'dock', target: world.relay, distance: dockDist, duration: VW.REACH.dockTime };
    }
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < world.sites.length; i += 1) {
      const site = world.sites[i];
      if (!VW.World.siteHasLoot(site)) continue;
      const d = VW.dist(ship.x, ship.y, site.x, site.y);
      if (d <= VW.REACH.salvage && d < bestDist) {
        bestDist = d;
        best = { kind: 'salvage', target: site, distance: d, duration: VW.REACH.salvageTime };
      }
    }
    return best;
  };

  function drawTextFloat(state, text, x, y, color) {
    VW.floatText(state, text, x, y, color);
  }

  function discover(state, site, fromTool) {
    if (site.discovered) return;
    site.discovered = true;
    site.scanned = true;
    state.found = (state.found || 0) + 1;
    const prefix = fromTool ? 'SALVAGE PROBE // ' : 'SURVEY // ';
    VW.Hud.log(state, prefix + site.name + ' — ' + site.scanSummary, site.core ? 'accent' : '');
    drawTextFloat(state, '+40 DISCOVERY', site.x, site.y - site.drawR - 16, VW.PALETTE.mint);
    VW.fx(state, 'spark', site.x, site.y, { count: site.core ? 22 : 12, color: site.core ? VW.PALETTE.amber : VW.PALETTE.cyan, speed: 120, life: 0.8 });
    if (site.core) VW.Audio.corePing ? VW.Audio.corePing() : null;
  }

  S.tryScan = function (state) {
    if (state.mode !== 'playing') return false;
    const ship = state.ship;
    if (state.scanCd > 0) {
      VW.Audio.error();
      return false;
    }
    if (ship.fuel < VW.SCAN.cost) {
      VW.Audio.error();
      VW.Hud.log(state, 'SCAN // insufficient fuel · 2 units required', 'warn');
      return false;
    }
    ship.fuel = Math.max(0, ship.fuel - VW.SCAN.cost);
    state.scanCd = VW.SCAN.cooldown;
    state.scan = { x: ship.x, y: ship.y, r: 12, life: 1.45, max: 1.45 };
    VW.Audio.scan();
    let hits = 0;
    for (let i = 0; i < state.world.sites.length; i += 1) {
      const site = state.world.sites[i];
      const d = VW.dist(ship.x, ship.y, site.x, site.y);
      if (d <= VW.SCAN.range && !site.discovered) {
        discover(state, site, false);
        hits += 1;
      } else if (d <= VW.SCAN.range && site.core && !site.coreTaken) {
        VW.fx(state, 'spark', site.x, site.y, { count: 4, color: VW.PALETTE.amber, speed: 55, life: 0.5 });
      }
    }
    if (hits === 0) {
      VW.Hud.log(state, 'SCAN // 820 km sweep clear · no new contact', '');
    } else {
      VW.Hud.log(state, 'SCAN // ' + hits + ' new contact' + (hits === 1 ? '' : 's') + ' logged', 'accent');
    }
    return true;
  };

  S.cycleTarget = function (state, direction) {
    if (!state || state.mode === 'title' || state.mode === 'end') return;
    const targets = VW.World.targets(state.world);
    let index = 0;
    for (let i = 0; i < targets.length; i += 1) if (targets[i].id === state.targetId) index = i;
    index = (index + (direction || 1) + targets.length) % targets.length;
    state.targetId = targets[index].id;
    VW.Audio.error();
  };

  function completeSalvage(state, near) {
    const ship = state.ship;
    const site = near.target;
    if (!site) return;
    if (!site.discovered) discover(state, site, true);
    const gains = [];
    let cargoTaken = 0;
    let cargoValue = 0;
    if (site.core && !site.coreTaken) {
      site.coreTaken = true;
      ship.cores = Math.min(3, ship.cores + 1);
      gains.push('BEACON CORE');
      VW.Audio.core();
      VW.fx(state, 'spark', site.x, site.y, { count: 36, color: VW.PALETTE.amber, speed: 165, life: 1.15 });
      drawTextFloat(state, 'BEACON CORE ACQUIRED', site.x, site.y - 42, VW.PALETTE.amber);
      if (ship.cores >= 3) VW.Hud.log(state, 'CONTRACT // all three cores aboard · dock at Relay Nine and press ENTER', 'accent');
    }
    if (site.fuelLeft > 0 && ship.fuel < VW.RES.fuelMax) {
      const fuel = Math.min(site.fuelLeft, VW.RES.fuelMax - ship.fuel);
      ship.fuel += fuel;
      site.fuelLeft -= fuel;
      gains.push('+' + Math.round(fuel) + ' FUEL');
      drawTextFloat(state, '+' + Math.round(fuel) + ' FUEL', site.x, site.y + 16, VW.PALETTE.cyan);
    }
    while (site.cratesLeft.length > 0 && ship.cargo.length < VW.RES.cargoMax) {
      const value = site.cratesLeft.shift();
      ship.cargo.push(value);
      cargoTaken += 1;
      cargoValue += value;
    }
    if (cargoTaken > 0) {
      gains.push(cargoTaken + ' CRATE' + (cargoTaken === 1 ? '' : 'S') + ' / ' + cargoValue + ' CR');
      drawTextFloat(state, '+' + cargoTaken + ' CARGO', site.x, site.y + 33, VW.PALETTE.mint);
    }
    site.visits += 1;
    if (gains.length === 0) {
      VW.Hud.log(state, 'SALVAGE // cargo hold full · sell cargo at Relay Nine', 'warn');
      VW.Audio.error();
    } else {
      VW.Hud.log(state, 'SALVAGE // ' + site.name + ' — ' + gains.join(' · '), 'accent');
      VW.Audio.harvest();
    }
    if ((site.fuelLeft > 0 || site.cratesLeft.length > 0) && VW.World.siteHasLoot(site)) {
      const remain = VW.World.remainingLabel(site);
      if (ship.cargo.length >= VW.RES.cargoMax || ship.fuel >= VW.RES.fuelMax) {
        VW.Hud.log(state, 'LEFT BEHIND // ' + remain, 'warn');
      }
    }
    VW.fx(state, 'debris', site.x, site.y, { count: 15, color: VW.PALETTE.cyan, speed: 100, life: 0.8 });
  }

  S.dockAtRelay = function (state, towed) {
    const ship = state.ship;
    const relay = state.world.relay;
    if (!ship) return;
    const airBefore = ship.air;
    const sold = VW.Ship.cargoValue(ship);
    ship.cargo = [];
    ship.credits += sold;
    const airAdded = Math.min(VW.RES.dockAir, VW.RES.airMax - airBefore);
    ship.air = Math.min(VW.RES.airMax, airBefore + VW.RES.dockAir);
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    ship.braking = false;
    const dock = VW.World.dockPoint(relay);
    ship.x = dock.x;
    ship.y = dock.y;
    ship.angle = dock.angle;
    state.mode = 'docked';
    state.dockInfo = { sold: sold, airAdded: airAdded, towed: !!towed };
    state.hold = null;
    state.near = null;
    state.distressTime = 0;
    state.distressActive = false;
    state.input.hold = false;
    VW.Audio.setEngine(0);
    VW.Audio.dock();
    if (sold > 0) VW.Hud.log(state, 'DOCK // cargo sold +' + sold + ' cr · air reserve +' + Math.round(airAdded) + ' s', 'accent');
    else VW.Hud.log(state, 'DOCK // Relay Nine berth 09 · air reserve +' + Math.round(airAdded) + ' s', 'accent');
    if (ship.cores >= 3) VW.Hud.log(state, 'CONTRACT READY // press ENTER to close', 'accent');
  };

  S.tow = function (state) {
    const ship = state.ship;
    ship.credits = Math.max(0, ship.credits - VW.PRICES.tow);
    VW.Audio.tow();
    VW.Hud.log(state, 'DISTRESS // tow to Relay Nine · fee ' + VW.PRICES.tow + ' cr', 'danger');
    S.dockAtRelay(state, true);
  };

  S.updateField = function (state, dt) {
    if (state.scan) {
      state.scan.r += VW.SCAN.ringSpeed * dt;
      state.scan.life -= dt;
      if (state.scan.life <= 0) state.scan = null;
    }
    if (state.mode !== 'playing') {
      state.near = null;
      state.hold = null;
      return;
    }
    state.scanCd = Math.max(0, state.scanCd - dt);
    const near = S.nearestInteraction(state);
    state.near = near;
    if (!state.input.hold || !near) {
      if (state.hold) {
        state.hold = null;
      }
      state.salvageTick = 0;
      return;
    }
    if (!state.hold || state.hold.target !== near.target || state.hold.kind !== near.kind) {
      state.hold = {
        kind: near.kind,
        target: near.target,
        duration: near.duration,
        progress: 0,
        active: true,
        label: actionLabel(near),
      };
    }
    state.hold.progress += dt / state.hold.duration;
    state.salvageTick = (state.salvageTick || 0) - dt;
    if (state.salvageTick <= 0 && near.kind === 'salvage') {
      state.salvageTick = 0.18;
      VW.Audio.salvage();
      const jitter = (state.fxrng ? state.fxrng() - 0.5 : Math.random() - 0.5) * 14;
      VW.fx(state, 'spark', near.target.x + jitter, near.target.y + jitter * 0.6, { count: 2, color: VW.PALETTE.cyan, speed: 80, life: 0.35 });
    }
    if (state.hold.progress >= 1) {
      const completed = state.hold.kind === 'dock' ? null : near.target;
      state.hold = null;
      if (near.kind === 'dock') S.dockAtRelay(state, false);
      else if (completed) completeSalvage(state, near);
    }
  };

  S.undock = function (state) {
    if (!state || state.mode !== 'docked') return;
    const ship = state.ship;
    const dock = VW.World.dockPoint(state.world.relay);
    ship.x = dock.x + 26;
    ship.y = dock.y + 22;
    ship.angle = dock.angle - 0.1;
    ship.vx = 0;
    ship.vy = 0;
    state.mode = 'playing';
    state.dockInfo = null;
    state.hold = null;
    state.near = null;
    state.distressTime = 7;
    state.distressActive = false;
    state.input.hold = false;
    VW.Audio.undock();
    VW.Hud.log(state, 'UNDOCK // Marrow clear of Relay Nine', 'accent');
  };

  S.buyFuel = function (state) {
    if (!state || state.mode !== 'docked') return;
    const ship = state.ship;
    if (ship.fuel >= VW.RES.fuelMax - 0.01) {
      VW.Audio.error();
      return;
    }
    if (ship.credits < VW.PRICES.refuel) {
      VW.Audio.error();
      VW.Hud.log(state, 'PURCHASE DENIED // refuel needs ' + VW.PRICES.refuel + ' cr', 'danger');
      return;
    }
    ship.credits -= VW.PRICES.refuel;
    const amount = Math.min(VW.PRICES.refuelAmount, VW.RES.fuelMax - ship.fuel);
    ship.fuel += amount;
    VW.Audio.buy();
    VW.Hud.log(state, 'SUPPLY // refuel +' + Math.round(amount) + ' · −' + VW.PRICES.refuel + ' cr', 'accent');
  };

  S.repairHull = function (state) {
    if (!state || state.mode !== 'docked') return;
    const ship = state.ship;
    if (ship.hull >= VW.RES.hullMax - 0.01) {
      VW.Audio.error();
      return;
    }
    if (ship.credits < VW.PRICES.repair) {
      VW.Audio.error();
      VW.Hud.log(state, 'PURCHASE DENIED // hull patch needs ' + VW.PRICES.repair + ' cr', 'danger');
      return;
    }
    ship.credits -= VW.PRICES.repair;
    const amount = Math.min(VW.PRICES.repairAmount, VW.RES.hullMax - ship.hull);
    ship.hull += amount;
    VW.Audio.buy();
    VW.Hud.log(state, 'SUPPLY // hull patch +' + Math.round(amount) + ' · −' + VW.PRICES.repair + ' cr', 'accent');
  };

  VW.Scan = S;
})(window.VW);
