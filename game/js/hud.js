/* DOM instruments, survey log, map, docking ledger and end screen. */
(function (VW) {
  'use strict';

  const H = { refs: {}, lastLogRev: -1, lastMode: '', mapFrame: 0 };

  function byId(id) {
    return document.getElementById(id);
  }

  H.init = function () {
    const ids = [
      'hud', 'fuelGauge', 'fuelValue', 'fuelBar', 'airGauge', 'airValue', 'airBar', 'hullGauge',
      'hullValue', 'hullBar', 'coresValue', 'bankValue', 'cargoValue', 'foundValue', 'missionState',
      'missionClock', 'targetCard', 'targetIndex', 'targetName', 'targetMeta', 'targetLoot', 'targetHint',
      'logRows', 'logCount', 'scanState', 'mapCanvas', 'targetWrap', 'actionWrap', 'actionLabel',
      'actionPct', 'actionFill', 'prompt', 'promptKey', 'promptText', 'promptSub', 'distress',
      'distressTime', 'titleScreen', 'dockScreen', 'dockSold', 'dockAir', 'dockFuel', 'dockHull',
      'buyFuelBtn', 'buyFuelState', 'repairBtn', 'repairState', 'undockBtn', 'contractStatus',
      'dockTip', 'dockBank', 'pauseScreen', 'endScreen', 'endKicker', 'endTitle', 'endReason',
      'endCores', 'endCoresScore', 'endFound', 'endFoundScore', 'endAir', 'endAirScore',
      'endContract', 'endContractScore', 'endTotal', 'endStatFuel', 'endStatHull', 'endStatBank',
      'endStatTime', 'launchBtn', 'restartBtn', 'resumeBtn', 'surveyPanel', 'mapPanel', 'endCard',
    ];
    ids.forEach(function (id) { H.refs[id] = byId(id); });
    H.refs.surveyPanel = document.querySelector('.survey-panel');
    H.refs.mapPanel = document.querySelector('.map-panel');
    H.refs.endCard = H.refs.endScreen ? H.refs.endScreen.querySelector('.end-card') : null;

    H.refs.launchBtn.addEventListener('click', function () {
      VW.Audio.init();
      if (VW.startRun) VW.startRun();
    });
    H.refs.restartBtn.addEventListener('click', function () {
      VW.Audio.init();
      if (VW.startRun) VW.startRun();
    });
    H.refs.resumeBtn.addEventListener('click', function () {
      if (VW.togglePause) VW.togglePause();
    });
    H.refs.buyFuelBtn.addEventListener('click', function () { VW.Scan.buyFuel(VW.state); });
    H.refs.repairBtn.addEventListener('click', function () { VW.Scan.repairHull(VW.state); });
    H.refs.undockBtn.addEventListener('click', function () { VW.Scan.undock(VW.state); });
  };

  function setText(ref, value) {
    if (ref && ref.textContent !== value) ref.textContent = value;
  }

  function show(ref, visible) {
    if (!ref) return;
    ref.classList.toggle('is-hidden', !visible);
  }

  H.log = function (state, text, tone) {
    if (!state.log) state.log = [];
    state.log.push({ text: text, tone: tone || '', time: state.runTime || 0 });
    if (state.log.length > 30) state.log.shift();
    state.logRev = (state.logRev || 0) + 1;
  };

  function renderLog(state) {
    if (!H.refs.logRows || state.logRev === H.lastLogRev) return;
    H.lastLogRev = state.logRev;
    const rows = (state.log || []).slice(-6).reverse();
    let html = '';
    for (let i = 0; i < rows.length; i += 1) {
      const entry = rows[i];
      html += '<div class="log-row ' + entry.tone + '"><time>' + VW.fmtTime(entry.time) + '</time><span>' +
        String(entry.text).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span></div>';
    }
    H.refs.logRows.innerHTML = html;
    setText(H.refs.logCount, VW.pad2(Math.min(99, (state.log || []).length)));
  }

  function renderTarget(state) {
    const ship = state.ship;
    if (!ship) return;
    const target = VW.World.byId(state.world, state.targetId) || state.world.relay;
    const targets = VW.World.targets(state.world);
    let index = 0;
    for (let i = 0; i < targets.length; i += 1) if (targets[i].id === target.id) index = i;
    const d = VW.dist(ship.x, ship.y, target.x, target.y);
    setText(H.refs.targetIndex, VW.pad2(index + 1));
    setText(H.refs.targetName, target.name);
    setText(H.refs.targetMeta, Math.round(d) + ' km · ' + VW.pad2(Math.round(VW.bearing(ship.x, ship.y, target.x, target.y))) + '°');
    if (target.id === 'relay') {
      setText(H.refs.targetLoot, 'SAFE HARBOR · CARGO SOLD · FUEL');
      setText(H.refs.targetHint, d <= VW.REACH.dock ? 'HOLD E TO DOCK' : 'DOCK RANGE 250');
    } else if (target.discovered) {
      setText(H.refs.targetLoot, VW.World.remainingLabel(target));
      setText(H.refs.targetHint, d <= VW.REACH.salvage ? 'HOLD E TO SALVAGE' : 'SALVAGE RANGE 150');
    } else {
      setText(H.refs.targetLoot, 'UNRESOLVED SIGNAL · SCAN');
      setText(H.refs.targetHint, 'SPACE TO IDENTIFY');
    }
  }

  function renderGauges(state) {
    const ship = state.ship;
    if (!ship) return;
    const fuelPct = ship.fuel / VW.RES.fuelMax * 100;
    const airPct = ship.air / VW.RES.airMax * 100;
    const hullPct = ship.hull / VW.RES.hullMax * 100;
    H.refs.fuelBar.style.width = fuelPct.toFixed(1) + '%';
    H.refs.airBar.style.width = airPct.toFixed(1) + '%';
    H.refs.hullBar.style.width = hullPct.toFixed(1) + '%';
    setText(H.refs.fuelValue, String(Math.ceil(ship.fuel)));
    setText(H.refs.airValue, VW.fmtTime(ship.air));
    setText(H.refs.hullValue, String(Math.ceil(ship.hull)));
    setText(H.refs.coresValue, ship.cores + '/3');
    setText(H.refs.bankValue, VW.fmtCredits(ship.credits) + ' cr');
    setText(H.refs.cargoValue, ship.cargo.length + '/6');
    setText(H.refs.foundValue, (state.found || 0) + '/7');
    H.refs.fuelGauge.classList.toggle('low', ship.fuel <= 12);
    H.refs.airGauge.classList.toggle('low', ship.air <= VW.RES.airWarn);
    H.refs.hullGauge.classList.toggle('low', ship.hull <= 35);
    let mission = 'RECOVER 3 BEACON CORES';
    if (state.mode === 'docked') mission = ship.cores >= 3 ? 'CONTRACT READY' : 'RESUPPLY / RETURN TO FIELD';
    else if (ship.cores >= 3) mission = 'DOCK AT RELAY NINE';
    else if (ship.cores > 0) mission = 'RETURN ' + ship.cores + ' CORE' + (ship.cores > 1 ? 'S' : '') + ' TO RELAY NINE';
    setText(H.refs.missionState, mission);
    setText(H.refs.missionClock, VW.fmtTime(state.runTime || 0));
  }

  function renderPrompt(state) {
    const ship = state.ship;
    if (!ship || state.mode !== 'playing') {
      show(H.refs.prompt, false);
      return;
    }
    if (state.distressTime > 0) {
      show(H.refs.prompt, false);
      return;
    }
    show(H.refs.prompt, true);
    const near = state.near;
    if (state.hold && state.hold.active) {
      show(H.refs.prompt, false);
      return;
    }
    if (near) {
      setText(H.refs.promptKey, 'E');
      setText(H.refs.promptText, near.kind === 'dock' ? 'HOLD TO DOCK' : (near.target && near.target.kind === 'anomaly' ? 'HOLD TO SAMPLE' : (near.target && near.target.kind === 'surface' ? 'HOLD TO SURVEY' : 'HOLD TO CUT')));
      setText(H.refs.promptSub, near.target ? near.target.name + ' · ' + Math.round(near.distance) + ' km' : '');
    } else {
      setText(H.refs.promptKey, 'SPACE');
      setText(H.refs.promptText, ship.fuel >= VW.SCAN.cost ? 'SWEEP FOR SIGNALS' : 'LOW FUEL · RETURN TO RELAY NINE');
      setText(H.refs.promptSub, 'TAB cycles targets · hold E at a signal');
    }
  }

  function renderAction(state) {
    const hold = state.hold;
    if (!hold || !hold.active) {
      show(H.refs.actionWrap, false);
      return;
    }
    show(H.refs.actionWrap, true);
    const pct = VW.clamp(hold.progress || 0, 0, 1) * 100;
    setText(H.refs.actionLabel, hold.label || 'E WORKING');
    setText(H.refs.actionPct, Math.floor(pct) + '%');
    H.refs.actionFill.style.width = pct.toFixed(1) + '%';
  }

  function renderScanStatus(state) {
    const ship = state.ship;
    if (!ship) return;
    if (state.scanCd > 0) setText(H.refs.scanState, 'SCAN ' + state.scanCd.toFixed(1) + 's');
    else if (ship.fuel < VW.SCAN.cost) setText(H.refs.scanState, 'SCAN · LOW FUEL');
    else setText(H.refs.scanState, 'SCAN READY');
  }

  function renderMap(state) {
    const canvas = H.refs.mapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const Hh = canvas.height;
    const pad = 9;
    const scale = (W - pad * 2) / VW.WORLD;
    const sx = function (x) { return pad + x * scale; };
    const sy = function (y) { return pad + y * scale; };
    ctx.clearRect(0, 0, W, Hh);
    ctx.fillStyle = '#03070c';
    ctx.fillRect(0, 0, W, Hh);
    ctx.strokeStyle = 'rgba(125,242,255,0.08)';
    ctx.lineWidth = 0.6;
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(pad + (W - pad * 2) * i / 6, pad);
      ctx.lineTo(pad + (W - pad * 2) * i / 6, Hh - pad);
      ctx.moveTo(pad, pad + (Hh - pad * 2) * i / 6);
      ctx.lineTo(W - pad, pad + (Hh - pad * 2) * i / 6);
      ctx.stroke();
    }
    const world = state.world;
    ctx.fillStyle = 'rgba(255,182,72,0.3)';
    ctx.beginPath();
    ctx.arc(sx(world.star.x), sy(world.star.y), 5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < world.planets.length; i += 1) {
      const p = world.planets[i];
      ctx.fillStyle = 'rgba(76,126,142,0.42)';
      ctx.strokeStyle = 'rgba(125,242,255,0.18)';
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), Math.max(2.4, Math.min(13, p.r * scale)), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(sx(world.relay.x), sy(world.relay.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(166,255,216,0.8)';
    ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
    ctx.restore();
    for (let i = 0; i < world.sites.length; i += 1) {
      const s = world.sites[i];
      const x = sx(s.x);
      const y = sy(s.y);
      const isTarget = s.id === state.targetId;
      ctx.beginPath();
      ctx.arc(x, y, isTarget ? 5 : 3.1, 0, Math.PI * 2);
      if (s.discovered) {
        ctx.fillStyle = s.core && !s.coreTaken ? 'rgba(255,182,72,0.9)' : 'rgba(125,242,255,0.76)';
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(207,233,245,0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (isTarget) {
        ctx.strokeStyle = 'rgba(255,182,72,0.95)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const ship = state.ship;
    if (ship) {
      const x = sx(ship.x);
      const y = sy(ship.y);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ship.angle);
      ctx.fillStyle = '#a6ffd8';
      ctx.beginPath();
      ctx.moveTo(5.5, 0);
      ctx.lineTo(-3.7, -3.2);
      ctx.lineTo(-2.2, 0);
      ctx.lineTo(-3.7, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(125,242,255,0.28)';
    ctx.strokeRect(pad, pad, W - pad * 2, Hh - pad * 2);
  }

  function renderDock(state) {
    const ship = state.ship;
    const info = state.dockInfo || { sold: 0, airAdded: 0 };
    setText(H.refs.dockSold, '+' + VW.fmtCredits(info.sold || 0) + ' cr');
    setText(H.refs.dockAir, '+' + Math.round(info.airAdded || 0) + ' s');
    setText(H.refs.dockFuel, Math.ceil(ship.fuel) + ' / ' + VW.RES.fuelMax);
    setText(H.refs.dockHull, Math.ceil(ship.hull) + ' / ' + VW.RES.hullMax);
    setText(H.refs.dockBank, 'BANK ' + VW.fmtCredits(ship.credits) + ' CR');

    const canFuel = ship.credits >= VW.PRICES.refuel && ship.fuel < VW.RES.fuelMax;
    const fuelFull = ship.fuel >= VW.RES.fuelMax - 0.01;
    H.refs.buyFuelBtn.disabled = !canFuel;
    setText(H.refs.buyFuelState, fuelFull ? 'FULL' : (ship.credits < VW.PRICES.refuel ? 'NEED 300' : 'READY'));
    const canRepair = ship.credits >= VW.PRICES.repair && ship.hull < VW.RES.hullMax;
    const hullFull = ship.hull >= VW.RES.hullMax - 0.01;
    H.refs.repairBtn.disabled = !canRepair;
    setText(H.refs.repairState, hullFull ? 'FULL' : (ship.credits < VW.PRICES.repair ? 'NEED 260' : 'READY'));
    setText(H.refs.contractStatus, ship.cores >= 3 ? 'CONTRACT READY · PRESS ENTER TO CLOSE' : 'BEACON CORES ' + ship.cores + ' / 3');
    setText(H.refs.dockTip, ship.cores >= 3 ? 'THREE CORES ABOARD. CLOSE THE CONTRACT.' : 'RECOVERED CORES STAY ABOARD. SELL CARGO HERE.');
  }

  function renderDistress(state) {
    const visible = state.mode === 'playing' && state.distressActive && state.distressTime > 0;
    show(H.refs.distress, visible);
    if (visible) setText(H.refs.distressTime, state.distressTime.toFixed(1));
  }

  function renderEnd(state) {
    const result = state.result;
    if (!result) return;
    const won = !!result.won;
    setText(H.refs.endKicker, won ? 'CONTRACT CLOSED' : 'CONTRACT FAILED');
    H.refs.endTitle.innerHTML = won ? 'SIGNAL<br>RECOVERED' : (result.reason === 'AIR LOST' ? 'AIR<br>LOST' : result.reason === 'HULL LOST' ? 'HULL<br>LOST' : 'SIGNAL<br>LOST');
    setText(H.refs.endReason, won ? 'All three beacon cores delivered. The Kestrel Reach is awake again.' : (result.reason === 'AIR LOST' ? 'The reserve ran dry. The Marrow goes quiet among the wrecks.' : result.reason === 'HULL LOST' ? 'The hull gave way. The Kestrel Reach keeps what it catches.' : 'The contract ends without all three cores.'));
    setText(H.refs.endCores, result.cores + ' × 800');
    setText(H.refs.endCoresScore, '+' + VW.fmtCredits(result.coreScore));
    setText(H.refs.endFound, result.found + ' × 40');
    setText(H.refs.endFoundScore, '+' + VW.fmtCredits(result.foundScore));
    setText(H.refs.endAir, Math.floor(result.air) + ' s × 4');
    setText(H.refs.endAirScore, '+' + VW.fmtCredits(result.airScore));
    setText(H.refs.endContract, won ? 'COMPLETE' : '—');
    setText(H.refs.endContractScore, '+' + VW.fmtCredits(result.contractScore));
    setText(H.refs.endTotal, VW.fmtCredits(result.total));
    setText(H.refs.endStatFuel, 'FUEL ' + Math.ceil(state.ship.fuel));
    setText(H.refs.endStatHull, 'HULL ' + Math.ceil(state.ship.hull));
    setText(H.refs.endStatBank, 'BANK ' + VW.fmtCredits(state.ship.credits) + ' CR');
    setText(H.refs.endStatTime, 'RUN ' + VW.fmtTime(state.runTime || 0));
    if (H.refs.endCard) H.refs.endCard.classList.toggle('loss', !won);
  }

  H.update = function (state) {
    if (!state || !state.ship) return;
    const mode = state.mode;
    show(H.refs.hud, mode === 'playing' || mode === 'paused' || mode === 'docked');
    show(H.refs.titleScreen, mode === 'title');
    show(H.refs.dockScreen, mode === 'docked');
    show(H.refs.pauseScreen, mode === 'paused');
    show(H.refs.endScreen, mode === 'end');
    if (mode === 'end') {
      renderEnd(state);
      return;
    }
    if (mode === 'title') return;

    renderGauges(state);
    renderTarget(state);
    renderLog(state);
    renderScanStatus(state);
    renderPrompt(state);
    renderAction(state);
    renderDistress(state);
    if (mode === 'docked') renderDock(state);
    const hideFieldUi = mode === 'docked';
    show(H.refs.targetCard, !hideFieldUi);
    show(H.refs.surveyPanel, !hideFieldUi);
    show(H.refs.mapPanel, !hideFieldUi);
    if (mode !== 'docked') {
      H.mapFrame += 1;
      if (H.mapFrame % 2 === 0) renderMap(state);
    }
  };

  H.forceLogRefresh = function () {
    H.lastLogRev = -1;
  };

  VW.Hud = H;
})(window.VW);
