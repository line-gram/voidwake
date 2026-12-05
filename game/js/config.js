/* VOIDWAKE — tuning constants and palette. */
var VW = window.VW || (window.VW = {});

VW.SEED = 20261204;
VW.WORLD = 9000;

VW.PALETTE = {
  void: '#04060d',
  cyan: '#7df2ff',
  mint: '#a6ffd8',
  amber: '#ffb648',
  ember: '#ff7a3d',
  danger: '#ff5d6c',
  ice: '#cfe9f5'
};

VW.SHIP = {
  accel: 262,
  brakeAccel: 212,
  maxSpeed: 352,
  turnRate: 3.15,
  fuelBurn: 4.2,
  radius: 15,
  dragNone: 0
};

VW.RES = {
  fuelMax: 90,
  airMax: 190,
  hullMax: 100,
  cargoMax: 6,
  airWarn: 55,
  dockAir: 20
};

VW.SCAN = {
  range: 820,
  cost: 2,
  cooldown: 1.1,
  ringSpeed: 700,
  corePing: 1500
};

VW.REACH = {
  salvage: 150,
  dock: 250,
  salvageTime: 1.35,
  dockTime: 1.0
};

VW.PRICES = {
  refuel: 300,
  refuelAmount: 48,
  repair: 260,
  repairAmount: 45,
  tow: 200
};

VW.CAM = {
  zoom: 0.82,
  follow: 3.6,
  lookahead: 0.5,
  titleZoom: 0.34,
  titleX: 5360,
  titleY: 2860
};

VW.SCORE = {
  core: 800,
  discovery: 40,
  airSecond: 4,
  contract: 500
};

VW.CONTRACT = {
  cores: 3,
  title: 'best-space-exploration-game-20261204-1200'
};
