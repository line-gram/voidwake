/* Boot, input, game state and the animation loop. */
(function (VW) {
  'use strict';

  let state = null;
  let lastFrame = 0;

  function newShip(world) {
    const ship = VW.Ship.create(world.relay.x + 180, world.relay.y + 235, 2.72);
    ship.angle = VW.angleTo(ship.x, ship.y, 3420, 2060);
    return ship;
  }

  function resetLog(state) {
    state.log = [];
    state.logRev = (state.logRev || 0) + 1;
    VW.Hud.log(state, 'CONTRACT // recover 3 beacon cores · close at Relay Nine', 'accent');
    VW.Hud.log(state, 'RELAY NINE // dock within 250 · docking adds up to 20 s air', '');
    VW.Hud.log(state, 'NAV // Halcyon core ping is the nearest contract signal', '');
    VW.Hud.forceLogRefresh();
  }

  VW.startRun = function () {
    if (!state) return;
    state.world = VW.World.create(VW.SEED);
    state.ship = newShip(state.world);
    state.mode = 'playing';
    state.time = 0;
    state.runTime = 0;
    state.scanCd = 0;
    state.scan = null;
    state.hold = null;
    state.near = null;
    state.distressTime = 7;
    state.distressActive = false;
    state.found = 0;
    state.result = null;
    state.dockInfo = null;
    state.targetId = 'halcyon';
    state.shake = 0;
    state.particles = [];
    state.airWarned55 = false;
    state.airWarned20 = false;
    state.fuelWarned = false;
    state.salvageTick = 0;
    state.cam = { x: state.ship.x, y: state.ship.y, zoom: VW.CAM.zoom };
    state.input.thrust = false;
    state.input.brake = false;
    state.input.left = false;
    state.input.right = false;
    state.input.hold = false;
    VW.Render.init(state);
    VW.Render.updateCamera(state, 1);
    resetLog(state);
    VW.Audio.setEngine(0);
  };

  VW.togglePause = function () {
    if (!state) return;
    if (state.mode === 'playing') {
      state.mode = 'paused';
      state.input.thrust = false;
      state.input.brake = false;
      state.input.hold = false;
      VW.Audio.setEngine(0);
      VW.Hud.log(state, 'DRIVE HOLD // engines paused', '');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
    }
  };

  VW.finish = function (current, won, reason) {
    if (!current || current.mode === 'end') return;
    const ship = current.ship;
    const cores = Math.min(3, ship.cores);
    const found = current.found || 0;
    const air = Math.max(0, ship.air);
    const coreScore = cores * VW.SCORE.core;
    const foundScore = found * VW.SCORE.discovery;
    const airScore = Math.floor(air) * VW.SCORE.airSecond;
    const contractScore = won ? VW.SCORE.contract : 0;
    current.result = {
      won: !!won,
      reason: reason || '',
      cores: cores,
      found: found,
      air: air,
      coreScore: coreScore,
      foundScore: foundScore,
      airScore: airScore,
      contractScore: contractScore,
      total: coreScore + foundScore + airScore + contractScore,
    };
    current.mode = 'end';
    current.hold = null;
    current.near = null;
    current.scan = null;
    VW.Audio.setEngine(0);
    if (won) {
      VW.Audio.win();
      VW.Hud.log(current, 'CONTRACT CLOSED // all three cores delivered', 'accent');
    } else {
      VW.Audio.lose();
      VW.Hud.log(current, 'CONTRACT FAILED // ' + (reason || 'SIGNAL LOST'), 'danger');
    }
  };

  function updateAir(state, dt) {
    const ship = state.ship;
    ship.air = Math.max(0, ship.air - dt);
    if (ship.air <= VW.RES.airWarn && !state.airWarned55) {
      state.airWarned55 = true;
      VW.Audio.warn();
      VW.Hud.log(state, 'AIR // reserve below 55 s · look for Relay Nine', 'warn');
    }
    if (ship.air <= 20 && !state.airWarned20) {
      state.airWarned20 = true;
      VW.Audio.warn();
      VW.Hud.log(state, 'AIR // 20 s remaining · the reserve is critical', 'danger');
    }
    if (ship.air <= 0) {
      VW.finish(state, false, 'AIR LOST');
      return false;
    }
    return true;
  }

  function updateDistress(state, dt) {
    const ship = state.ship;
    const speed = VW.Ship.speed(ship);
    const stranded = ship.fuel <= 0.001 && speed < 8 && state.mode === 'playing';
    if (!stranded) {
      state.distressTime = 7;
      state.distressActive = false;
      return;
    }
    state.distressActive = true;
    state.distressTime -= dt;
    if (state.distressTime <= 0) {
      state.distressTime = 0;
      VW.Scan.tow(state);
    } else if (Math.floor(state.distressTime * 2) !== Math.floor((state.distressTime + dt) * 2)) {
      VW.Audio.warn();
    }
  }

  function update(state, dt) {
    state.time += dt;
    if (state.mode === 'playing') {
      state.runTime += dt;
      if (!updateAir(state, dt)) return;
      VW.Ship.update(state, dt);
      if (state.mode !== 'playing') return;
      VW.Scan.updateField(state, dt);
      if (state.mode !== 'playing') return;
      updateDistress(state, dt);
      if (state.ship.fuel <= 12 && !state.fuelWarned) {
        state.fuelWarned = true;
        VW.Hud.log(state, 'FUEL // 12 units · only Relay Nine sells a refill', 'warn');
      }
    } else if (state.mode === 'docked' || state.mode === 'paused' || state.mode === 'end') {
      state.scanCd = Math.max(0, state.scanCd - dt);
      if (state.scan) {
        state.scan.life -= dt;
        if (state.scan.life <= 0) state.scan = null;
      }
    }
  }

  function cycleTarget(direction) {
    VW.Scan.cycleTarget(state, direction);
  }

  function handleActionKey(event) {
    if (event.repeat) return;
    if (event.code === 'Enter') {
      if (state.mode === 'title' || state.mode === 'end') VW.startRun();
      else if (state.mode === 'docked') {
        if (state.ship.cores >= 3) VW.finish(state, true, 'CONTRACT CLOSED');
        else VW.Hud.log(state, 'CONTRACT // ' + state.ship.cores + '/3 cores aboard', 'warn');
      }
    } else if (event.code === 'Space') {
      VW.Scan.tryScan(state);
    } else if (event.code === 'Tab') {
      cycleTarget(event.shiftKey ? -1 : 1);
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (state.mode === 'docked') VW.Scan.undock(state);
      else VW.togglePause();
    } else if (event.code === 'KeyM') {
      const muted = VW.Audio.toggle();
      VW.Hud.log(state, 'AUDIO // ' + (muted ? 'muted' : 'synthesised channel online'), '');
    } else if (event.code === 'KeyF' && state.mode === 'docked') {
      VW.Scan.buyFuel(state);
    } else if (event.code === 'KeyG' && state.mode === 'docked') {
      VW.Scan.repairHull(state);
    } else if (event.code === 'KeyE' && state.mode === 'docked') {
      VW.Scan.undock(state);
    }
  }

  function bindInput() {
    window.addEventListener('keydown', function (event) {
      VW.Audio.init();
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(event.code) >= 0) event.preventDefault();
      if (event.code === 'KeyW') state.input.thrust = true;
      if (event.code === 'KeyS') state.input.brake = true;
      if (event.code === 'KeyA') state.input.left = true;
      if (event.code === 'KeyD') state.input.right = true;
      if (event.code === 'KeyE') state.input.hold = true;
      handleActionKey(event);
    });
    window.addEventListener('keyup', function (event) {
      if (event.code === 'KeyW') state.input.thrust = false;
      if (event.code === 'KeyS') state.input.brake = false;
      if (event.code === 'KeyA') state.input.left = false;
      if (event.code === 'KeyD') state.input.right = false;
      if (event.code === 'KeyE') state.input.hold = false;
    });
    const canvas = document.getElementById('game');
    canvas.addEventListener('pointerdown', function (event) {
      if (event.button === 0) {
        VW.Audio.init();
        state.input.thrust = true;
      }
    });
    window.addEventListener('pointerup', function (event) {
      if (event.button === 0) state.input.thrust = false;
    });
    window.addEventListener('blur', function () {
      if (!state) return;
      state.input.thrust = false;
      state.input.brake = false;
      state.input.left = false;
      state.input.right = false;
      state.input.hold = false;
      if (state.mode === 'playing') VW.togglePause();
    });
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    update(state, dt);
    VW.Render.updateCamera(state, dt);
    VW.Audio.setEngine(state.mode === 'playing' && state.ship.thrusting ? 1 : 0);
    VW.Render.frame(state, dt);
    VW.Hud.update(state);
    requestAnimationFrame(frame);
  }

  function boot() {
    const world = VW.World.create(VW.SEED);
    state = {
      mode: 'title',
      world: world,
      ship: newShip(world),
      input: { thrust: false, brake: false, left: false, right: false, hold: false },
      time: 0,
      runTime: 0,
      cam: { x: VW.CAM.titleX, y: VW.CAM.titleY, zoom: VW.CAM.titleZoom },
      scanCd: 0,
      scan: null,
      hold: null,
      near: null,
      targetId: 'halcyon',
      found: 0,
      log: [],
      logRev: 0,
      particles: [],
      dockInfo: null,
      distressTime: 7,
      distressActive: false,
      shake: 0,
      result: null,
      airWarned55: false,
      airWarned20: false,
      fuelWarned: false,
      salvageTick: 0,
    };
    VW.state = state;
    VW.Hud.init();
    VW.Render.init(state);
    resetLog(state);
    bindInput();
    requestAnimationFrame(frame);
  }

  VW.boot = boot;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.VW);
