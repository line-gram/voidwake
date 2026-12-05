/* Newtonian skiff: thrust, brake, fuel, air, hull, cargo and impacts. */
(function (VW) {
  'use strict';

  VW.Ship = {};

  VW.Ship.create = function (x, y, angle) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      angle: angle || 0,
      fuel: VW.RES.fuelMax,
      air: VW.RES.airMax,
      hull: VW.RES.hullMax,
      cargo: [],
      credits: 0,
      cores: 0,
      thrusting: false,
      braking: false,
      collideCd: 0,
      lastHullFx: 0,
    };
  };

  VW.Ship.speed = function (ship) {
    return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  };

  VW.Ship.cargoCount = function (ship) {
    return ship.cargo.length;
  };

  VW.Ship.cargoValue = function (ship) {
    let total = 0;
    for (let i = 0; i < ship.cargo.length; i += 1) total += ship.cargo[i];
    return total;
  };

  VW.Ship.damage = function (state, amount, source) {
    const ship = state.ship;
    if (!ship || amount <= 0 || state.mode === 'end') return;
    ship.hull = Math.max(0, ship.hull - amount);
    if (state.time - ship.lastHullFx > 0.35) {
      ship.lastHullFx = state.time;
      VW.Audio.hull();
      state.shake = Math.min(18, (state.shake || 0) + 5 + amount * 0.7);
      if (ship.hull > 0) VW.Hud.log(state, 'HULL IMPACT // ' + source + ' · −' + Math.ceil(amount) + ' integrity', 'danger');
    }
  };

  function reflect(ship, nx, ny, impact, bounciness) {
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot < 0) {
      ship.vx -= (1 + bounciness) * dot * nx;
      ship.vy -= (1 + bounciness) * dot * ny;
    }
    ship.vx *= 0.68;
    ship.vy *= 0.68;
    return Math.abs(dot);
  }

  VW.Ship.update = function (state, dt) {
    const ship = state.ship;
    const input = state.input;
    ship.collideCd = Math.max(0, ship.collideCd - dt);

    const turn = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    if (turn !== 0) ship.angle = VW.angleNorm(ship.angle + turn * VW.SHIP.turnRate * dt);

    const wantThrust = !!input.thrust && state.mode === 'playing' && ship.fuel > 0;
    ship.thrusting = wantThrust;
    if (wantThrust) {
      const burn = Math.min(ship.fuel, VW.SHIP.fuelBurn * dt);
      ship.fuel = Math.max(0, ship.fuel - burn);
      ship.vx += Math.cos(ship.angle) * VW.SHIP.accel * dt;
      ship.vy += Math.sin(ship.angle) * VW.SHIP.accel * dt;
    }

    const speedBeforeBrake = VW.Ship.speed(ship);
    ship.braking = !!input.brake && speedBeforeBrake > 1 && state.mode === 'playing';
    if (ship.braking) {
      const dv = Math.min(speedBeforeBrake, VW.SHIP.brakeAccel * dt);
      ship.vx -= ship.vx / speedBeforeBrake * dv;
      ship.vy -= ship.vy / speedBeforeBrake * dv;
    }

    const speed = VW.Ship.speed(ship);
    if (speed > VW.SHIP.maxSpeed) {
      ship.vx = ship.vx / speed * VW.SHIP.maxSpeed;
      ship.vy = ship.vy / speed * VW.SHIP.maxSpeed;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    const world = state.world;
    const margin = 32;
    if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.55; }
    if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.55; }
    if (ship.x > VW.WORLD - margin) { ship.x = VW.WORLD - margin; ship.vx = -Math.abs(ship.vx) * 0.55; }
    if (ship.y > VW.WORLD - margin) { ship.y = VW.WORLD - margin; ship.vy = -Math.abs(ship.vy) * 0.55; }

    const bodies = [world.star].concat(world.planets);
    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      const dx = ship.x - body.x;
      const dy = ship.y - body.y;
      const min = body.r + VW.SHIP.radius;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = body.x + nx * min;
        ship.y = body.y + ny * min;
        const impact = reflect(ship, nx, ny, 0.22);
        if (impact > 42 && ship.collideCd <= 0) {
          ship.collideCd = 0.65;
          VW.Ship.damage(state, VW.clamp((impact - 35) * 0.14, 3, 24), body.name || 'KESTREL');
          VW.fx(state, 'debris', ship.x, ship.y, { count: 12, color: VW.PALETTE.danger, speed: 90 });
        }
      }
    }

    for (let i = 0; i < world.asteroids.length; i += 1) {
      const rock = world.asteroids[i];
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const min = rock.r + VW.SHIP.radius;
      if (dx * dx + dy * dy < min * min) {
        const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const nx = dx / d;
        const ny = dy / d;
        ship.x = rock.x + nx * min;
        ship.y = rock.y + ny * min;
        const impact = reflect(ship, nx, ny, 0.35);
        if (impact > 38 && ship.collideCd <= 0) {
          ship.collideCd = 0.55;
          VW.Ship.damage(state, VW.clamp((impact - 30) * 0.12, 2, 16), 'ASTEROID');
          VW.fx(state, 'debris', ship.x, ship.y, { count: 10, color: VW.PALETTE.amber, speed: 80 });
        }
      }
    }

    for (let i = 0; i < world.sites.length; i += 1) {
      const site = world.sites[i];
      if (!site.hazardR) continue;
      const d = VW.dist(ship.x, ship.y, site.x, site.y);
      if (d < site.hazardR + VW.SHIP.radius) {
        const depth = 1 - VW.clamp(d / site.hazardR, 0, 1);
        VW.Ship.damage(state, (1.8 + depth * 6.2) * dt, 'THE QUIET');
        if (Math.random() < dt * 4) VW.fx(state, 'spark', ship.x, ship.y, { count: 1, color: VW.PALETTE.danger, speed: 75 });
      }
    }

    if (ship.hull <= 0) VW.finish(state, false, 'HULL LOST');
    return ship;
  };

  VW.Ship.aimAt = function (ship, x, y) {
    ship.angle = VW.angleTo(ship.x, ship.y, x, y);
  };
})(window.VW);
