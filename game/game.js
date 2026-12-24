'use strict';
/* Lumen Vale — Parcel Roads. An original static canvas open-world game.
   Cross a 3200x2400 vale on foot, by pony cart or by sail boat: deliver three
   parcels between its districts, then light three beacons before the timer ends. */
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const VW = 1280, VH = 720;
const WORLD = { w: 3200, h: 2400 };
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

/* Deterministic RNG so every visit (and every screenshot) shows the same vale. */
let seed = 20261224;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/* ---- geography ------------------------------------------------------- */
/* River: a spline of points running north-south, crossed by one stone bridge. */
const RIVER = [[2050, -60], [1980, 420], [2120, 900], [2010, 1320], [2150, 1780], [2060, 2460]];
const BRIDGE = { x: 2042, y: 1120, w: 240, h: 74 };
const LAKE = { x: 430, y: 1960, rx: 430, ry: 300 };
function riverX(y) {
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [x1, y1] = RIVER[i], [x2, y2] = RIVER[i + 1];
    if (y >= y1 && y <= y2) return x1 + (x2 - x1) * ((y - y1) / (y2 - y1));
  }
  return RIVER[RIVER.length - 1][0];
}
function inWater(x, y) {
  if (Math.abs(x - riverX(y)) < 78) return true;
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}
function onBridge(x, y) {
  return Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(y - BRIDGE.y) < BRIDGE.h / 2;
}

/* Roads: polylines joining the districts; the highlighted route follows them. */
const ROADS = [
  [[420, 1780], [760, 1560], [1180, 1400], [1560, 1240], [2042, 1120], [2480, 1040], [2860, 900]],
  [[1560, 1240], [1500, 900], [1420, 560], [1500, 300]],
  [[1180, 1400], [1050, 980], [900, 620], [760, 380]],
  [[2480, 1040], [2620, 1420], [2760, 1780]],
  [[760, 1560], [700, 1900], [760, 2140]],
];
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / L, 0, 1);
  return dist(px, py, x1 + dx * t, y1 + dy * t);
}
function nearRoad(x, y, pad) {
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++)
      if (distToSeg(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]) < pad) return true;
  return false;
}

/* Landmarks double as quest anchors and minimap labels. */
const LANDMARKS = [
  { id: 'lighthouse', name: 'Gullspire Lighthouse', x: 300, y: 1680, icon: 'light' },
  { id: 'harbor', name: 'Brinehaven Harbor', x: 560, y: 1830, icon: 'anchor' },
  { id: 'market', name: 'Marigold Market', x: 1560, y: 1180, icon: 'stall' },
  { id: 'clock', name: 'Clock Tower', x: 1490, y: 1040, icon: 'clock' },
  { id: 'windmill', name: 'Wheatwind Mill', x: 1080, y: 1520, icon: 'mill' },
  { id: 'forest', name: 'Elderpine Forest', x: 760, y: 480, icon: 'pine' },
  { id: 'castle', name: 'Thornkeep Castle', x: 1520, y: 280, icon: 'castle' },
  { id: 'bridge', name: 'Stonebridge', x: 2042, y: 1010, icon: 'bridge' },
  { id: 'mountain', name: 'Frostcap Peak', x: 2820, y: 420, icon: 'peak' },
  { id: 'ruins', name: 'Sunken Ruins', x: 2780, y: 1850, icon: 'ruin' },
];
const lm = id => LANDMARKS.find(l => l.id === id);

/* Houses, trees, rocks, cacti, flowers: scattered once, kept off roads/water. */
const houses = [], trees = [], rocks = [], cacti = [], flowers = [], stalls = [];
const ROOFS = ['#c0392b', '#e67e22', '#8e44ad', '#2471a3', '#b03a5b', '#ca6f1e'];
function scatter(list, n, x0, x1, y0, y1, make) {
  let tries = 0;
  while (list.length < n && tries++ < n * 30) {
    const x = rr(x0, x1), y = rr(y0, y1);
    if (inWater(x, y) || nearRoad(x, y, 62)) continue;
    if (LANDMARKS.some(l => dist(x, y, l.x, l.y) < 120)) continue;
    list.push(make(x, y));
  }
}
scatter(houses, 26, 1180, 1960, 820, 1560, (x, y) => ({ x, y, w: rr(64, 104), h: rr(52, 80), roof: pick(ROOFS), wall: pick(['#fdf2d8', '#f7e3c3', '#eaf2f8', '#fdecea']) }));
scatter(houses, 40, 300, 900, 1500, 1750, (x, y) => ({ x, y, w: rr(58, 92), h: rr(48, 72), roof: pick(ROOFS), wall: pick(['#fdf2d8', '#d6eaf8', '#fdecea']) }));
scatter(trees, 150, 80, 1900, 80, 2300, (x, y) => ({ x, y, s: rr(0.75, 1.5), pine: x < 1250 && y < 950 || rnd() < 0.3, hue: pick(['#1e8449', '#229954', '#27ae60', '#196f3d', '#b7950b']) }));
scatter(trees, 190, 220, 2180, 60, 2320, (x, y) => ({ x, y, s: rr(0.7, 1.4), pine: rnd() < 0.45, hue: pick(['#1e8449', '#229954', '#27ae60', '#7d6608']) }));
scatter(rocks, 46, 2250, 3150, 80, 900, (x, y) => ({ x, y, s: rr(16, 52) }));
scatter(cacti, 42, 2320, 3140, 1380, 2320, (x, y) => ({ x, y, s: rr(0.7, 1.4) }));
for (let i = 0; i < 260; i++) {
  const x = rr(60, 3140), y = rr(60, 2340);
  if (!inWater(x, y)) flowers.push({ x, y, c: pick(['#f9e79f', '#f5b7d0', '#ffffff', '#f1948a', '#aed6f1']) });
}
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  stalls.push({ x: 1560 + Math.cos(a) * rr(150, 240), y: 1180 + Math.sin(a) * rr(130, 200), c: pick(ROOFS), fruit: pick(['#f39c12', '#e74c3c', '#27ae60', '#8e44ad']) });
}
const peaks = [];
for (let i = 0; i < 26; i++) peaks.push({ x: rr(2280, 3160), y: rr(40, 820), s: rr(90, 210) });
peaks.sort((a, b) => a.y - b.y);

/* Collectible sun-coins sprinkled along the roads. */
const coins = [];
for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
  const [x1, y1] = road[i], [x2, y2] = road[i + 1];
  const n = Math.floor(dist(x1, y1, x2, y2) / 210);
  for (let j = 1; j <= n; j++) coins.push({ x: x1 + (x2 - x1) * j / (n + 1) + rr(-46, 46), y: y1 + (y2 - y1) * j / (n + 1) + rr(-46, 46), got: false });
}

/* Wandering villagers with home districts. */
const NPC_COLORS = ['#2874a6', '#b03a5b', '#229954', '#ca6f1e', '#7d3c98', '#148f77'];
const npcs = [];
for (let i = 0; i < 18; i++) {
  const home = pick([lm('market'), lm('harbor'), lm('forest'), lm('windmill'), lm('bridge')]);
  npcs.push({ x: home.x + rr(-220, 220), y: home.y + rr(-180, 180), hx: home.x, hy: home.y, tx: 0, ty: 0, t: rr(0, 3), c: pick(NPC_COLORS), ph: rr(0, 6) });
}

/* ---- quest chain ----------------------------------------------------- */
const QUESTS = [
  { kind: 'pickup', at: 'harbor', text: 'Collect the parcel at Brinehaven Harbor' },
  { kind: 'deliver', at: 'market', text: 'Deliver the parcel to Marigold Market' },
  { kind: 'pickup', at: 'market', text: 'Collect the parcel at Marigold Market' },
  { kind: 'deliver', at: 'castle', text: 'Deliver the parcel to Thornkeep Castle' },
  { kind: 'pickup', at: 'forest', text: 'Collect the parcel in Elderpine Forest' },
  { kind: 'deliver', at: 'ruins', text: 'Deliver the parcel to the Sunken Ruins' },
  { kind: 'beacon', at: 'lighthouse', text: 'Light the Gullspire beacon' },
  { kind: 'beacon', at: 'mountain', text: 'Light the Frostcap beacon' },
  { kind: 'beacon', at: 'windmill', text: 'Light the Wheatwind beacon' },
];

/* ---- state ----------------------------------------------------------- */
const S = {
  t: 0, quest: 0, carrying: false, coins: 0, timer: 600, won: false, lost: false,
  night: false, rain: false, zoom: 1, msg: '', msgT: 0, beacons: {},
  player: { x: 700, y: 1700, vx: 0, vy: 0, face: 1, walk: 0, moving: false },
  vehicle: null, // 'cart' | 'boat'
  cart: { x: 830, y: 1620, a: -0.5 },
  boat: { x: 470, y: 1960, a: 0.4 },
  clickTarget: null, dust: [],
};
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'e') toggleVehicle();
  if (e.key.toLowerCase() === 'n') S.night = !S.night;
  if (e.key.toLowerCase() === 't') S.rain = !S.rain;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('click', e => {
  const r = cv.getBoundingClientRect();
  const sx = (e.clientX - r.left) / r.width * VW, sy = (e.clientY - r.top) / r.height * VH;
  const cam = camera();
  S.clickTarget = { x: cam.x + (sx - VW / 2) / S.zoom, y: cam.y + (sy - VH / 2) / S.zoom };
});
cv.addEventListener('wheel', e => { S.zoom = clamp(S.zoom - Math.sign(e.deltaY) * 0.08, 0.62, 1.5); }, { passive: true });

function camera() {
  const hw = VW / 2 / S.zoom, hh = VH / 2 / S.zoom;
  return {
    x: clamp(S.player.x, hw, WORLD.w - hw),
    y: clamp(S.player.y, hh, WORLD.h - hh),
  };
}
function say(text) { S.msg = text; S.msgT = 4; }
function toggleVehicle() {
  const p = S.player;
  if (S.vehicle) {
    if (S.vehicle === 'boat' && inWater(p.x, p.y) && !onBridge(p.x, p.y)) { say('Sail to shore or the dock to step off the boat.'); return; }
    say(S.vehicle === 'cart' ? 'You hop off the pony cart.' : 'You step off the boat.');
    S.vehicle = null; return;
  }
  if (dist(p.x, p.y, S.cart.x, S.cart.y) < 90) { S.vehicle = 'cart'; say('Riding the pony cart — much faster on roads!'); }
  else if (dist(p.x, p.y, S.boat.x, S.boat.y) < 110) { S.vehicle = 'boat'; say('Sailing! The boat crosses lake and river.'); }
  else say('Find the pony cart or the sail boat, then press E.');
}
function blocked(x, y) {
  if (x < 36 || y < 36 || x > WORLD.w - 36 || y > WORLD.h - 36) return true;
  const water = inWater(x, y) && !onBridge(x, y);
  if (water && S.vehicle !== 'boat') return true;
  if (!water && S.vehicle === 'boat' && !onBridge(x, y)) return true;
  for (const h of houses)
    if (Math.abs(x - h.x) < h.w / 2 + 14 && Math.abs(y - h.y) < h.h / 2 + 12) return true;
  return false;
}

/* ---- update ---------------------------------------------------------- */
function update(dt) {
  if (S.won || S.lost) return;
  S.t += dt;
  S.timer -= dt;
  if (S.timer <= 0) { S.timer = 0; S.lost = true; return; }
  if (S.msgT > 0) S.msgT -= dt;
  const p = S.player;
  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (!dx && !dy && S.clickTarget) {
    const d = dist(p.x, p.y, S.clickTarget.x, S.clickTarget.y);
    if (d < 16) S.clickTarget = null;
    else { dx = (S.clickTarget.x - p.x) / d; dy = (S.clickTarget.y - p.y) / d; }
  } else if (dx || dy) S.clickTarget = null;
  const len = Math.hypot(dx, dy) || 1;
  const base = S.vehicle === 'cart' ? 430 : S.vehicle === 'boat' ? 380 : 235;
  const speed = base * (keys.shift ? 1.45 : 1) * (S.vehicle === 'cart' && nearRoad(p.x, p.y, 58) ? 1.25 : 1);
  p.moving = !!(dx || dy);
  if (p.moving) {
    const nx = p.x + dx / len * speed * dt, ny = p.y + dy / len * speed * dt;
    if (!blocked(nx, p.y)) p.x = nx;
    if (!blocked(p.x, ny)) p.y = ny;
    if (dx) p.face = dx > 0 ? 1 : -1;
    p.walk += dt * (S.vehicle ? 4 : 11);
    if (S.vehicle === 'cart') { S.cart.x = p.x; S.cart.y = p.y; S.cart.a = Math.atan2(dy, dx); }
    if (S.vehicle === 'boat') { S.boat.x = p.x; S.boat.y = p.y; S.boat.a = Math.atan2(dy, dx); }
    if ((S.vehicle || keys.shift) && rnd() < 0.55)
      S.dust.push({ x: p.x - dx / len * 30 + rr(-12, 12), y: p.y + 22 + rr(-5, 5), r: rr(6, 13), life: 0.7 });
  }
  for (const d of S.dust) { d.life -= dt; d.r += dt * 26; d.y -= dt * 14; }
  S.dust = S.dust.filter(d => d.life > 0);
  for (const c of coins) if (!c.got && dist(p.x, p.y, c.x, c.y) < 42) { c.got = true; S.coins++; say('Sun-coin collected (' + S.coins + ')'); }
  for (const n of npcs) {
    n.t -= dt;
    if (n.t <= 0) { n.t = rr(2, 5); n.tx = n.hx + rr(-280, 280); n.ty = n.hy + rr(-220, 220); }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 8) { n.x += (n.tx - n.x) / d * 55 * dt; n.y += (n.ty - n.y) / d * 55 * dt; n.ph += dt * 8; }
  }
  for (const n of npcs) { /* villagers skirt the market fountain */
    const fd = dist(n.x, n.y, 1560, 1180);
    if (fd < 78 && fd > 0) { n.x = 1560 + (n.x - 1560) / fd * 78; n.y = 1180 + (n.y - 1180) / fd * 78; }
  }
  const q = QUESTS[S.quest];
  if (q) {
    const target = lm(q.at);
    if (dist(p.x, p.y, target.x, target.y) < 105) {
      if (q.kind === 'pickup') { S.carrying = true; say('Parcel collected — follow the golden route!'); }
      if (q.kind === 'deliver') { S.carrying = false; say('Parcel delivered. The vale thanks you!'); }
      if (q.kind === 'beacon') { S.beacons[q.at] = true; say('Beacon lit! Its light sweeps the vale.'); }
      S.quest++;
      if (S.quest >= QUESTS.length) S.won = true;
    }
  }
}

/* ---- drawing helpers ------------------------------------------------- */
function rr2(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function label(x, y, text, size, color) {
  ctx.font = 'bold ' + (size || 21) + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(24,36,24,0.65)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || '#fff8e6';
  ctx.fillText(text, x, y);
}
function shadow(x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}

/* Terrain: district washes, fields, desert, snow, lake and river. */
function drawTerrain(cam) {
  const x0 = cam.x - VW / 2 / S.zoom - 80, y0 = cam.y - VH / 2 / S.zoom - 80;
  const x1 = cam.x + VW / 2 / S.zoom + 80, y1 = cam.y + VH / 2 / S.zoom + 80;
  ctx.fillStyle = '#79c25e'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  /* meadow patches */
  ctx.fillStyle = '#8fd06f';
  for (let i = 0; i < 40; i++) {
    const px = (i * 613) % WORLD.w, py = (i * 389) % WORLD.h;
    ctx.beginPath(); ctx.ellipse(px, py, 260, 150, i, 0, 7); ctx.fill();
  }
  /* farm fields near the windmill */
  const fieldCols = ['#e9c46a', '#a7c957', '#dda15e', '#90be6d', '#f4d35e', '#bc6c25'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = fieldCols[i];
    ctx.fillRect(880 + (i % 3) * 230, 1620 + Math.floor(i / 3) * 190, 214, 174);
    ctx.strokeStyle = 'rgba(90,60,20,0.35)'; ctx.lineWidth = 3;
    for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.moveTo(880 + (i % 3) * 230, 1620 + Math.floor(i / 3) * 190 + r * 29); ctx.lineTo(1094 + (i % 3) * 230, 1620 + Math.floor(i / 3) * 190 + r * 29); ctx.stroke(); }
  }
  /* desert (south-east) and snowy heights (north-east) */
  const desert = ctx.createLinearGradient(2250, 1300, 3200, 2400);
  desert.addColorStop(0, '#e8c97a'); desert.addColorStop(1, '#dcb45e');
  ctx.fillStyle = desert;
  ctx.beginPath(); ctx.moveTo(2220, 1260); ctx.quadraticCurveTo(2600, 1180, 3200, 1300);
  ctx.lineTo(3200, 2400); ctx.lineTo(2280, 2400); ctx.quadraticCurveTo(2180, 1800, 2220, 1260); ctx.fill();
  ctx.fillStyle = 'rgba(190,150,70,0.5)';
  for (let i = 0; i < 22; i++) { ctx.beginPath(); ctx.ellipse(2350 + (i * 173) % 800, 1400 + (i * 211) % 920, 130, 34, 0.4, 0, 7); ctx.fill(); }
  const snow = ctx.createLinearGradient(2200, 0, 3200, 900);
  snow.addColorStop(0, '#b8c9d9'); snow.addColorStop(1, '#e8f1f8');
  ctx.fillStyle = snow;
  ctx.beginPath(); ctx.moveTo(2180, 0); ctx.lineTo(3200, 0); ctx.lineTo(3200, 980);
  ctx.quadraticCurveTo(2650, 860, 2260, 1020); ctx.quadraticCurveTo(2140, 500, 2180, 0); ctx.fill();
  /* forest floor wash */
  ctx.fillStyle = 'rgba(27,94,52,0.35)';
  ctx.beginPath(); ctx.ellipse(760, 520, 620, 480, 0.2, 0, 7); ctx.fill();
  /* lake + river */
  const water = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  water.addColorStop(0, '#3fa7d6'); water.addColorStop(1, '#2277aa');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 6, LAKE.ry + 6, 0, 0, 7); ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 176;
  ctx.beginPath(); RIVER.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  ctx.strokeStyle = water; ctx.lineWidth = 156;
  ctx.beginPath(); RIVER.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  /* animated sparkle on the water */
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const wy = (i * 197 + S.t * 26) % WORLD.h, wx = riverX(wy) + Math.sin(i * 7 + S.t) * 44;
    ctx.beginPath(); ctx.moveTo(wx - 26, wy); ctx.lineTo(wx + 26, wy); ctx.stroke();
    const lx = LAKE.x + Math.sin(i * 3.1) * 300, ly = LAKE.y + Math.cos(i * 2.3) * 200;
    ctx.beginPath(); ctx.moveTo(lx - 24, ly); ctx.lineTo(lx + 24, ly); ctx.stroke();
  }
  /* harbor dock */
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(430, 1886, 300, 30);
  ctx.fillStyle = '#6e4525';
  for (let i = 0; i < 10; i++) ctx.fillRect(438 + i * 30, 1886, 5, 30);
  /* flowers */
  for (const f of flowers) {
    if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue;
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7dc6f'; ctx.beginPath(); ctx.arc(f.x, f.y, 2, 0, 7); ctx.fill();
  }
}

/* Roads and the golden quest route (nearest road path, simplified to a
   straight dashed guide with waypoint diamonds so it always reads clearly). */
function drawRoads() {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 54;
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = '#e3c98f'; ctx.lineWidth = 42;
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,110,60,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([26, 30]);
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  /* stone bridge over the river */
  ctx.fillStyle = '#9aa5ad'; ctx.fillRect(BRIDGE.x - BRIDGE.w / 2, BRIDGE.y - BRIDGE.h / 2, BRIDGE.w, BRIDGE.h);
  ctx.fillStyle = '#7d8a93';
  for (let i = 0; i < 8; i++) ctx.fillRect(BRIDGE.x - BRIDGE.w / 2 + i * 30, BRIDGE.y - BRIDGE.h / 2, 4, BRIDGE.h);
  ctx.fillStyle = '#5d6d7e';
  ctx.fillRect(BRIDGE.x - BRIDGE.w / 2, BRIDGE.y - BRIDGE.h / 2 - 10, BRIDGE.w, 12);
  ctx.fillRect(BRIDGE.x - BRIDGE.w / 2, BRIDGE.y + BRIDGE.h / 2 - 2, BRIDGE.w, 12);
  /* golden route to the current objective */
  const q = QUESTS[S.quest];
  if (q && !S.won) {
    const target = lm(q.at), p = S.player;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 9; ctx.setLineDash([30, 22]);
    ctx.lineDashOffset = -S.t * 90;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.setLineDash([]);
    const d = dist(p.x, p.y, target.x, target.y), n = Math.floor(d / 190);
    ctx.fillStyle = '#ffd23f';
    for (let i = 1; i <= n; i++) {
      const wx = p.x + (target.x - p.x) * i / (n + 1), wy = p.y + (target.y - p.y) * i / (n + 1);
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-9, -9, 18, 18); ctx.restore();
    }
    /* pulsing objective ring + bouncing marker */
    const pulse = 62 + Math.sin(S.t * 4) * 12;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(target.x, target.y, pulse, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    const bob = Math.sin(S.t * 5) * 10;
    ctx.beginPath();
    ctx.moveTo(target.x - 20, target.y - 118 + bob); ctx.lineTo(target.x + 20, target.y - 118 + bob);
    ctx.lineTo(target.x, target.y - 82 + bob); ctx.closePath(); ctx.fill();
    label(target.x, target.y - 132 + bob, q.kind === 'beacon' ? 'LIGHT IT' : q.kind === 'pickup' ? 'PARCEL' : 'DELIVER', 24, '#ffd23f');
  }
  if (S.clickTarget) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(S.clickTarget.x, S.clickTarget.y, 18 + Math.sin(S.t * 6) * 5, 0, 7); ctx.stroke();
  }
}

/* ---- world objects --------------------------------------------------- */
function drawHouse(h) {
  shadow(h.x, h.y + h.h / 2 + 8, h.w * 0.62, 14);
  ctx.fillStyle = h.wall; ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 3;
  ctx.strokeRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 12, h.y - h.h / 2 + 6); ctx.lineTo(h.x, h.y - h.h / 2 - 40);
  ctx.lineTo(h.x + h.w / 2 + 12, h.y - h.h / 2 + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(h.x - 11, h.y + h.h / 2 - 34, 22, 34);
  ctx.fillStyle = S.night ? '#ffd76a' : '#aed6f1';
  ctx.fillRect(h.x - h.w / 2 + 12, h.y - 8, 18, 18);
  ctx.fillRect(h.x + h.w / 2 - 30, h.y - 8, 18, 18);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(h.x + h.w / 4, h.y - h.h / 2 - 34, 14, 26);
}
function drawTree(t) {
  shadow(t.x, t.y + 16 * t.s, 30 * t.s, 10 * t.s);
  ctx.fillStyle = '#6e4525'; ctx.fillRect(t.x - 5 * t.s, t.y, 10 * t.s, 22 * t.s);
  if (t.pine) {
    ctx.fillStyle = t.hue;
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * t.s, y = t.y - i * 30 * t.s;
      ctx.beginPath(); ctx.moveTo(t.x - w / 2, y + 8); ctx.lineTo(t.x, y - 44 * t.s); ctx.lineTo(t.x + w / 2, y + 8); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = t.hue;
    ctx.beginPath(); ctx.arc(t.x, t.y - 34 * t.s, 34 * t.s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x - 24 * t.s, t.y - 16 * t.s, 23 * t.s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x + 24 * t.s, t.y - 16 * t.s, 23 * t.s, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(t.x - 12 * t.s, t.y - 48 * t.s, 15 * t.s, 0, 7); ctx.fill();
    ctx.fillStyle = '#e74c3c';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(t.x + Math.sin(i * 9 + t.x) * 24 * t.s, t.y - (20 + i * 9) * t.s, 4.5, 0, 7); ctx.fill(); }
  }
}
function beaconGlow(x, y, lit) {
  if (!lit) return;
  const g = ctx.createRadialGradient(x, y, 10, x, y, 260);
  g.addColorStop(0, 'rgba(255,214,90,0.75)'); g.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 260, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,140,0.35)';
  const a = S.t * 0.7;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * 520, y + Math.sin(a) * 520 - 60);
  ctx.lineTo(x + Math.cos(a) * 520, y + Math.sin(a) * 520 + 60); ctx.closePath(); ctx.fill();
}
function drawLandmarks() {
  /* Frostcap peaks behind everything else in the north-east */
  for (const pk of peaks) {
    ctx.fillStyle = '#8fa6ba';
    ctx.beginPath(); ctx.moveTo(pk.x - pk.s, pk.y + pk.s * 0.7); ctx.lineTo(pk.x, pk.y - pk.s); ctx.lineTo(pk.x + pk.s, pk.y + pk.s * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(pk.x - pk.s * 0.34, pk.y - pk.s * 0.42); ctx.lineTo(pk.x, pk.y - pk.s); ctx.lineTo(pk.x + pk.s * 0.34, pk.y - pk.s * 0.42);
    ctx.lineTo(pk.x + pk.s * 0.14, pk.y - pk.s * 0.3); ctx.lineTo(pk.x, pk.y - pk.s * 0.44); ctx.lineTo(pk.x - pk.s * 0.14, pk.y - pk.s * 0.3); ctx.closePath(); ctx.fill();
  }
  /* Gullspire Lighthouse */
  const lh = lm('lighthouse');
  beaconGlow(lh.x, lh.y - 150, S.beacons.lighthouse);
  shadow(lh.x, lh.y + 14, 62, 16);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e74c3c' : '#fdfefe';
    const w = 74 - i * 8;
    ctx.fillRect(lh.x - w / 2, lh.y - i * 34 - 34, w, 34);
  }
  ctx.fillStyle = '#2c3e50'; ctx.fillRect(lh.x - 30, lh.y - 206, 60, 36);
  ctx.fillStyle = S.beacons.lighthouse || S.night ? '#ffe27a' : '#aed6f1';
  ctx.beginPath(); ctx.arc(lh.x, lh.y - 188, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(lh.x - 40, lh.y - 206); ctx.lineTo(lh.x, lh.y - 244); ctx.lineTo(lh.x + 40, lh.y - 206); ctx.closePath(); ctx.fill();
  /* harbor boats + crates */
  for (let i = 0; i < 4; i++) drawBoat(300 + i * 150, 2080 + (i % 2) * 120, 0.3 * i, ['#c0392b', '#2471a3', '#229954', '#ca6f1e'][i], false);
  ctx.fillStyle = '#b07a45';
  for (let i = 0; i < 7; i++) ctx.fillRect(520 + (i % 3) * 44, 1760 + Math.floor(i / 3) * 42, 38, 38);
  ctx.strokeStyle = '#7a4f24'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) ctx.strokeRect(520 + (i % 3) * 44, 1760 + Math.floor(i / 3) * 42, 38, 38);
  /* market stalls + fountain */
  for (const st of stalls) {
    shadow(st.x, st.y + 30, 52, 12);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(st.x - 44, st.y - 6, 88, 40);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : st.c; ctx.fillRect(st.x - 52 + i * 21, st.y - 44, 21, 40); }
    ctx.fillStyle = st.fruit;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(st.x - 30 + i * 15, st.y + 8, 7, 0, 7); ctx.fill(); }
  }
  const mk = lm('market');
  ctx.fillStyle = '#aebfd0'; ctx.beginPath(); ctx.arc(mk.x, mk.y, 56, 0, 7); ctx.fill();
  ctx.fillStyle = '#4db2e8'; ctx.beginPath(); ctx.arc(mk.x, mk.y, 44, 0, 7); ctx.fill();
  ctx.fillStyle = '#dfe9f2'; ctx.fillRect(mk.x - 10, mk.y - 66, 20, 66);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(mk.x, mk.y - 66); ctx.quadraticCurveTo(mk.x + i * 22, mk.y - 96, mk.x + i * 30, mk.y - 12); ctx.stroke(); }
  /* clock tower */
  const ck = lm('clock');
  shadow(ck.x, ck.y + 16, 56, 14);
  ctx.fillStyle = '#d5c6a8'; ctx.fillRect(ck.x - 38, ck.y - 220, 76, 220);
  ctx.strokeStyle = 'rgba(100,80,50,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(ck.x - 38, ck.y - 220, 76, 220);
  ctx.fillStyle = '#fdfefe'; ctx.beginPath(); ctx.arc(ck.x, ck.y - 178, 32, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ck.x, ck.y - 178, 32, 0, 7); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ck.x, ck.y - 178); ctx.lineTo(ck.x + 16, ck.y - 190); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ck.x, ck.y - 178); ctx.lineTo(ck.x - 6, ck.y - 200); ctx.stroke();
  ctx.fillStyle = '#7d3c98';
  ctx.beginPath(); ctx.moveTo(ck.x - 50, ck.y - 220); ctx.lineTo(ck.x, ck.y - 292); ctx.lineTo(ck.x + 50, ck.y - 220); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(ck.x, ck.y - 296, 8, 0, 7); ctx.fill();
  /* windmill */
  const wm = lm('windmill');
  beaconGlow(wm.x, wm.y - 150, S.beacons.windmill);
  shadow(wm.x, wm.y + 14, 66, 15);
  ctx.fillStyle = '#f2e3c6';
  ctx.beginPath(); ctx.moveTo(wm.x - 52, wm.y); ctx.lineTo(wm.x - 30, wm.y - 168); ctx.lineTo(wm.x + 30, wm.y - 168); ctx.lineTo(wm.x + 52, wm.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b03a5b';
  ctx.beginPath(); ctx.moveTo(wm.x - 42, wm.y - 168); ctx.lineTo(wm.x, wm.y - 216); ctx.lineTo(wm.x + 42, wm.y - 168); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(wm.x, wm.y - 150); ctx.rotate(S.t * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#fdfefe'; ctx.fillRect(-9, -118, 34, 104);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4; ctx.strokeRect(-9, -118, 34, 104);
  }
  ctx.restore();
  ctx.fillStyle = '#6e4525'; ctx.fillRect(wm.x - 14, wm.y - 52, 28, 52);
  /* Thornkeep Castle */
  const cs = lm('castle');
  shadow(cs.x, cs.y + 30, 170, 24);
  ctx.fillStyle = '#a9b4c0'; ctx.fillRect(cs.x - 150, cs.y - 120, 300, 150);
  ctx.strokeStyle = 'rgba(70,85,100,0.6)'; ctx.lineWidth = 3; ctx.strokeRect(cs.x - 150, cs.y - 120, 300, 150);
  for (const tx of [-150, 96]) {
    ctx.fillStyle = '#97a5b4'; ctx.fillRect(cs.x + tx, cs.y - 216, 56, 246);
    ctx.fillStyle = '#5d6d7e';
    for (let i = 0; i < 3; i++) ctx.fillRect(cs.x + tx + i * 20, cs.y - 236, 14, 22);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(cs.x + tx + 28, cs.y - 236); ctx.lineTo(cs.x + tx + 28, cs.y - 278); ctx.lineTo(cs.x + tx + 66, cs.y - 264); ctx.lineTo(cs.x + tx + 28, cs.y - 252); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#4a3a28';
  ctx.beginPath(); ctx.moveTo(cs.x - 38, cs.y + 30); ctx.lineTo(cs.x - 38, cs.y - 40);
  ctx.quadraticCurveTo(cs.x, cs.y - 84, cs.x + 38, cs.y - 40); ctx.lineTo(cs.x + 38, cs.y + 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = S.night ? '#ffd76a' : '#2e4057';
  for (let i = 0; i < 5; i++) ctx.fillRect(cs.x - 118 + i * 54, cs.y - 92, 20, 30);
  /* Frostcap beacon cairn */
  const mt = lm('mountain');
  beaconGlow(mt.x, mt.y - 70, S.beacons.mountain);
  ctx.fillStyle = '#7d8a93';
  ctx.beginPath(); ctx.moveTo(mt.x - 66, mt.y + 26); ctx.lineTo(mt.x, mt.y - 66); ctx.lineTo(mt.x + 66, mt.y + 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = S.beacons.mountain ? '#ffb347' : '#5d6d7e';
  ctx.beginPath(); ctx.arc(mt.x, mt.y - 76, 18 + (S.beacons.mountain ? Math.sin(S.t * 9) * 4 : 0), 0, 7); ctx.fill();
  /* Sunken Ruins: broken pillars and a fallen arch */
  const rn = lm('ruins');
  shadow(rn.x, rn.y + 36, 190, 22);
  ctx.fillStyle = '#d9c9a3';
  const pillarH = [150, 96, 176, 70, 132, 110];
  for (let i = 0; i < 6; i++) {
    const px = rn.x - 170 + i * 68;
    ctx.fillRect(px, rn.y - pillarH[i], 34, pillarH[i] + 30);
    ctx.fillRect(px - 6, rn.y - pillarH[i] - 14, 46, 16);
    ctx.strokeStyle = 'rgba(120,100,60,0.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(px, rn.y - pillarH[i], 34, pillarH[i] + 30);
  }
  ctx.save(); ctx.translate(rn.x + 30, rn.y + 66); ctx.rotate(0.32);
  ctx.fillStyle = '#cbb98f'; ctx.fillRect(-130, -18, 260, 36); ctx.restore();
  ctx.fillStyle = '#b7950b'; ctx.beginPath(); ctx.arc(rn.x, rn.y - 196, 26, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7dc6f'; ctx.beginPath(); ctx.arc(rn.x, rn.y - 196, 17, 0, 7); ctx.fill();
  /* district + landmark labels */
  label(lh.x + 40, lh.y + 66, 'Gullspire Lighthouse', 23);
  label(560, 1968, 'Brinehaven Harbor', 25);
  label(mk.x, mk.y + 150, 'Marigold Market', 27);
  label(ck.x, ck.y + 52, 'Clock Tower', 22);
  label(wm.x, wm.y + 52, 'Wheatwind Mill', 23);
  label(760, 250, 'Elderpine Forest', 27);
  label(cs.x, cs.y + 84, 'Thornkeep Castle', 26);
  label(BRIDGE.x, BRIDGE.y - 84, 'Stonebridge', 23);
  label(mt.x, mt.y + 84, 'Frostcap Peak', 25);
  label(rn.x, rn.y + 150, 'Sunken Ruins', 26);
}
function drawBoat(x, y, a, hull, withSail) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  shadow(0, 16, 62, 14);
  ctx.fillStyle = hull;
  ctx.beginPath(); ctx.moveTo(-64, -18); ctx.lineTo(64, -18); ctx.lineTo(42, 22); ctx.lineTo(-42, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-58, -24, 116, 10);
  ctx.fillStyle = '#6e4525'; ctx.fillRect(-4, -104, 8, 88);
  if (withSail !== false) {
    ctx.fillStyle = '#fdfefe';
    ctx.beginPath(); ctx.moveTo(6, -100); ctx.lineTo(6, -26); ctx.lineTo(56, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5b7d0';
    ctx.beginPath(); ctx.moveTo(-6, -96); ctx.lineTo(-6, -26); ctx.lineTo(-44, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(30, -94); ctx.lineTo(0, -84); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawCart(x, y, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  shadow(0, 26, 84, 16);
  /* pony */
  ctx.fillStyle = '#a9713f';
  ctx.beginPath(); ctx.ellipse(74, 0, 40, 22, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(112, -14, 19, 13, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#6e4525';
  ctx.beginPath(); ctx.ellipse(96, -20, 20, 9, -0.7, 0, 7); ctx.fill();
  const trot = S.vehicle === 'cart' && S.player.moving ? Math.sin(S.t * 14) * 8 : 0;
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const [lx, ph] of [[52, 0], [52, 3], [96, 3], [96, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + Math.sin(ph + trot) * 7, 40); ctx.stroke();
  }
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(-16, 0); ctx.stroke();
  /* wagon */
  ctx.fillStyle = '#b07a45'; ctx.fillRect(-78, -34, 96, 62);
  ctx.strokeStyle = '#7a4f24'; ctx.lineWidth = 4; ctx.strokeRect(-78, -34, 96, 62);
  ctx.fillStyle = '#e67e22';
  ctx.beginPath(); ctx.moveTo(-84, -34); ctx.quadraticCurveTo(-30, -84, 24, -34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7dc6f';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-62 + i * 26, -46 - Math.sin(i) * 8, 9, 0, 7); ctx.fill(); }
  for (const wx of [-58, 2]) {
    ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.arc(wx, 34, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#d7b98a'; ctx.beginPath(); ctx.arc(wx, 34, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d7b98a'; ctx.lineWidth = 4;
    const spin = S.t * (S.vehicle === 'cart' && S.player.moving ? 6 : 0);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(wx, 34);
      ctx.lineTo(wx + Math.cos(spin + i * 2.1) * 18, 34 + Math.sin(spin + i * 2.1) * 18); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawPerson(x, y, coat, face, walk, moving, hero) {
  const bob = moving ? Math.abs(Math.sin(walk)) * 5 : Math.sin(S.t * 2 + x) * 1.5;
  shadow(x, y + 26, 20, 7);
  const swing = moving ? Math.sin(walk) * 13 : 0;
  ctx.strokeStyle = '#34495e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 2 - bob); ctx.lineTo(x + swing, y + 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 2 - bob); ctx.lineTo(x - swing, y + 26); ctx.stroke();
  ctx.fillStyle = coat;
  rr2(x - 15, y - 34 - bob, 30, 40, 11); ctx.fill();
  ctx.strokeStyle = coat; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x - 14, y - 26 - bob); ctx.lineTo(x - 20, y - 2 - bob - swing * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 14, y - 26 - bob); ctx.lineTo(x + 20, y - 2 - bob + swing * 0.6); ctx.stroke();
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(x, y - 48 - bob, 15, 0, 7); ctx.fill();
  ctx.fillStyle = hero ? '#7a3b12' : '#4a3220';
  ctx.beginPath(); ctx.arc(x, y - 54 - bob, 15, Math.PI, 0); ctx.fill();
  if (hero) {
    ctx.fillStyle = '#1abc9c';
    ctx.beginPath(); ctx.moveTo(x - 21, y - 56 - bob); ctx.lineTo(x + 21, y - 56 - bob); ctx.lineTo(x, y - 82 - bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y - 84 - bob, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#e74c3c'; rr2(x - 16, y - 38 - bob, 32, 10, 5); ctx.fill();
    if (S.carrying) {
      ctx.fillStyle = '#c98d4b'; ctx.fillRect(x + 14 * face, y - 30 - bob, 26, 22);
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
      ctx.strokeRect(x + 14 * face, y - 30 - bob, 26, 22);
      ctx.beginPath(); ctx.moveTo(x + 14 * face, y - 19 - bob); ctx.lineTo(x + 14 * face + 26, y - 19 - bob); ctx.stroke();
    }
  }
  ctx.fillStyle = '#2c3e50';
  ctx.beginPath(); ctx.arc(x + 5 * face, y - 48 - bob, 2.4, 0, 7); ctx.fill();
}

/* The golden guide, redrawn above houses and trees so it always reads. */
function drawRouteOverlay() {
  const q = QUESTS[S.quest];
  if (!q || S.won) return;
  const target = lm(q.at), p = S.player;
  ctx.strokeStyle = 'rgba(255,210,63,0.9)'; ctx.lineWidth = 7; ctx.setLineDash([30, 22]);
  ctx.lineDashOffset = -S.t * 90; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(target.x, target.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(target.x, target.y, 62 + Math.sin(S.t * 4) * 12, 0, 7); ctx.stroke();
}

/* ---- HUD + minimap --------------------------------------------------- */
function fmtTime(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
function drawHUD() {
  ctx.save();
  /* objective panel */
  ctx.fillStyle = 'rgba(18,30,46,0.82)'; rr2(18, 16, 470, 118, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; rr2(18, 16, 470, 118, 16); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('Lumen Vale — Parcel Roads', 38, 50);
  const q = QUESTS[S.quest];
  ctx.fillStyle = '#fff8e6'; ctx.font = '20px Georgia, serif';
  ctx.fillText(S.won ? 'All parcels delivered, all beacons lit!' : q ? q.text : '', 38, 82);
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#aed6f1';
  const done = S.quest, total = QUESTS.length;
  const targetDist = q && !S.won ? Math.round(dist(S.player.x, S.player.y, lm(q.at).x, lm(q.at).y) / 10) : 0;
  ctx.fillText('Quest ' + Math.min(done + 1, total) + '/' + total + '   Sun-coins ' + S.coins + '/' + coins.length +
    '   Time ' + fmtTime(S.timer) + (targetDist ? '   Objective ' + targetDist + 'm' : '') +
    (S.vehicle ? '   Riding: ' + S.vehicle : S.carrying ? '   Carrying parcel' : ''), 38, 112);
  /* progress pips */
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < done ? '#2ecc71' : i === done ? '#ffd23f' : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(528 + i * 26, 34, 9, 0, 7); ctx.fill();
  }
  if (S.msgT > 0 && S.msg) {
    ctx.font = 'bold 22px Georgia, serif';
    const w = ctx.measureText(S.msg).width + 44;
    ctx.fillStyle = 'rgba(18,30,46,0.85)'; rr2(VW / 2 - w / 2, VH - 92, w, 46, 23); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(S.msg, VW / 2, VH - 62);
  }
  /* minimap */
  const mw = 330, mh = 248, mx = VW - mw - 18, my = 16;
  ctx.fillStyle = 'rgba(18,30,46,0.85)'; rr2(mx - 8, my - 8, mw + 16, mh + 40, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; rr2(mx - 8, my - 8, mw + 16, mh + 40, 16); ctx.stroke();
  ctx.fillStyle = '#79c25e'; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#e8c97a'; ctx.fillRect(mx + mw * 0.7, my + mh * 0.52, mw * 0.3, mh * 0.48);
  ctx.fillStyle = '#e8f1f8'; ctx.fillRect(mx + mw * 0.68, my, mw * 0.32, mh * 0.4);
  ctx.fillStyle = 'rgba(27,94,52,0.55)';
  ctx.beginPath(); ctx.ellipse(mx + mw * 0.24, my + mh * 0.22, mw * 0.19, mh * 0.2, 0, 0, 7); ctx.fill();
  const sx = x => mx + x / WORLD.w * mw, sy = y => my + y / WORLD.h * mh;
  ctx.fillStyle = '#3fa7d6';
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x), sy(LAKE.y), LAKE.rx / WORLD.w * mw, LAKE.ry / WORLD.h * mh, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3fa7d6'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); RIVER.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.stroke();
  ctx.strokeStyle = '#e3c98f'; ctx.lineWidth = 4;
  for (const road of ROADS) {
    ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.stroke();
  }
  if (q && !S.won) {
    const target = lm(q.at);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(sx(S.player.x), sy(S.player.y)); ctx.lineTo(sx(target.x), sy(target.y)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(sx(target.x), sy(target.y), 8 + Math.sin(S.t * 5) * 2, 0, 7); ctx.fill();
  }
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.arc(sx(l.x), sy(l.y), 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(18,30,46,0.85)'; ctx.lineWidth = 3;
    const shortName = l.name.replace('Gullspire ', '').replace('Brinehaven ', '').replace('Marigold ', '')
      .replace('Wheatwind ', '').replace('Elderpine ', '').replace('Thornkeep ', '')
      .replace('Frostcap ', '').replace('Sunken ', '');
    const dy = l.id === 'clock' ? -14 : l.id === 'market' ? 18 : l.id === 'bridge' ? -14 : -8;
    ctx.strokeText(shortName, sx(l.x), sy(l.y) + dy);
    ctx.fillStyle = '#fff8e6';
    ctx.fillText(shortName, sx(l.x), sy(l.y) + dy);
  }
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx(S.player.x), sy(S.player.y), 7, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('MAP OF THE VALE', mx + 4, my + mh + 26);
  ctx.fillStyle = '#aed6f1'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText((S.night ? 'Night' : 'Day') + (S.rain ? ' · Rain' : ''), mx + mw - 4, my + mh + 26);
  ctx.restore();
}

/* ---- render ---------------------------------------------------------- */
function render() {
  const cam = camera();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#79c25e'; ctx.fillRect(0, 0, VW, VH);
  ctx.translate(VW / 2, VH / 2); ctx.scale(S.zoom, S.zoom); ctx.translate(-cam.x, -cam.y);
  drawTerrain(cam);
  drawRoads();
  const x0 = cam.x - VW / 2 / S.zoom - 160, x1 = cam.x + VW / 2 / S.zoom + 160;
  const y0 = cam.y - VH / 2 / S.zoom - 260, y1 = cam.y + VH / 2 / S.zoom + 160;
  const vis = o => o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1;
  for (const c of coins) if (!c.got && vis(c)) {
    const bob = Math.sin(S.t * 4 + c.x) * 4;
    ctx.fillStyle = '#f7dc6f'; ctx.beginPath(); ctx.arc(c.x, c.y + bob, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b7950b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c.x, c.y + bob, 13, 0, 7); ctx.stroke();
    ctx.fillStyle = '#b7950b'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('S', c.x, c.y + bob + 5);
  }
  for (const r of rocks) if (vis(r)) {
    ctx.fillStyle = '#95a5a6';
    ctx.beginPath(); ctx.moveTo(r.x - r.s, r.y + r.s * 0.6); ctx.lineTo(r.x - r.s * 0.3, r.y - r.s);
    ctx.lineTo(r.x + r.s * 0.7, r.y - r.s * 0.5); ctx.lineTo(r.x + r.s, r.y + r.s * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(r.x, r.y - r.s * 0.8, r.s * 0.28, 0, 7); ctx.fill();
  }
  for (const c of cacti) if (vis(c)) {
    ctx.strokeStyle = '#1e8449'; ctx.lineWidth = 15 * c.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - 64 * c.s); ctx.stroke();
    ctx.lineWidth = 11 * c.s;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 36 * c.s); ctx.lineTo(c.x - 26 * c.s, c.y - 36 * c.s); ctx.lineTo(c.x - 26 * c.s, c.y - 58 * c.s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 26 * c.s); ctx.lineTo(c.x + 26 * c.s, c.y - 26 * c.s); ctx.lineTo(c.x + 26 * c.s, c.y - 50 * c.s); ctx.stroke();
    ctx.fillStyle = '#f5b7d0'; ctx.beginPath(); ctx.arc(c.x, c.y - 70 * c.s, 7, 0, 7); ctx.fill();
  }
  drawLandmarks();
  const sorted = [...houses.filter(vis).map(h => ({ y: h.y, f: () => drawHouse(h) })),
                  ...trees.filter(vis).map(t => ({ y: t.y, f: () => drawTree(t) }))];
  sorted.sort((a, b) => a.y - b.y).forEach(o => o.f());
  drawRouteOverlay();
  for (const d of S.dust) {
    ctx.fillStyle = 'rgba(226,205,160,' + (d.life * 0.55).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  }
  if (S.vehicle !== 'boat') drawBoat(S.boat.x, S.boat.y, S.boat.a, '#2471a3', true);
  if (S.vehicle !== 'cart') drawCart(S.cart.x, S.cart.y, S.cart.a);
  for (const n of npcs) if (vis(n)) drawPerson(n.x, n.y, n.c, 1, n.ph, true, false);
  const p = S.player;
  if (S.vehicle === 'cart') { drawCart(p.x, p.y + 8, S.cart.a); drawPerson(p.x - 34, p.y - 26, '#e67e22', p.face, 0, false, true); }
  else if (S.vehicle === 'boat') { drawBoat(p.x, p.y + 10, S.boat.a, '#2471a3', true); drawPerson(p.x, p.y - 8, '#e67e22', p.face, 0, false, true); }
  else drawPerson(p.x, p.y, '#e67e22', p.face, p.walk, p.moving, true);
  /* weather + night overlays in screen space */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (S.night) {
    ctx.fillStyle = 'rgba(10,18,52,0.42)'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#fdf6d8';
    for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.arc((i * 149) % VW, (i * 83) % 300, 1.8, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.arc(1120, 86, 34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(10,18,52,0.9)'; ctx.beginPath(); ctx.arc(1106, 76, 30, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(VW / 2, VH / 2, 60, VW / 2, VH / 2, 430);
    g.addColorStop(0, 'rgba(255,220,130,0.20)'); g.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  }
  if (S.rain) {
    ctx.strokeStyle = 'rgba(190,225,255,0.65)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 130; i++) {
      const rx = (i * 97 + S.t * 420) % (VW + 80) - 40;
      const ry = (i * 61 + S.t * 760) % VH;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 26); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(70,100,140,0.16)'; ctx.fillRect(0, 0, VW, VH);
  }
  drawHUD();
  drawObjectiveArrow(cam);
  if (S.won || S.lost) {
    ctx.fillStyle = 'rgba(12,22,38,0.68)'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = 'rgba(253,246,227,0.97)'; rr2(VW / 2 - 380, VH / 2 - 190, 760, 380, 26); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; rr2(VW / 2 - 380, VH / 2 - 190, 760, 380, 26); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = S.won ? '#1e8449' : '#c0392b';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(S.won ? 'The Vale Shines Again!' : 'Dusk Fell on the Vale', VW / 2, VH / 2 - 96);
    ctx.fillStyle = '#34495e'; ctx.font = '25px Georgia, serif';
    ctx.fillText(S.won ? 'Three parcels delivered and three beacons lit.' : 'The beacons stayed dark this time.', VW / 2, VH / 2 - 40);
    ctx.fillText('Sun-coins: ' + S.coins + ' / ' + coins.length + '    Time left: ' + fmtTime(S.timer), VW / 2, VH / 2 + 12);
    ctx.font = 'bold 24px Georgia, serif'; ctx.fillStyle = '#b7950b';
    ctx.fillText('Reload the page to cross the vale again', VW / 2, VH / 2 + 82);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#e74c3c', '#f7dc6f', '#2ecc71', '#5dade2'][i % 4];
      ctx.save(); ctx.translate(VW / 2 - 330 + (i * 53) % 660, VH / 2 - 150 + (i * 37) % 300);
      ctx.rotate(i); ctx.fillRect(-7, -3, 14, 6); ctx.restore();
    }
  }
}

/* Edge arrow pointing at the objective when it is off-screen. */
function drawObjectiveArrow(cam) {
  const q = QUESTS[S.quest];
  if (!q || S.won) return;
  const target = lm(q.at);
  const sx = VW / 2 + (target.x - cam.x) * S.zoom, sy = VH / 2 + (target.y - cam.y) * S.zoom;
  if (sx > 40 && sx < VW - 40 && sy > 40 && sy < VH - 40) return;
  let ex = clamp(sx, 70, VW - 70);
  const ey = clamp(sy, 190, VH - 130);
  if (ey < 330) ex = Math.min(ex, VW - 420); /* keep clear of the minimap */
  const a = Math.atan2(sy - VH / 2, sx - VW / 2);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = 'rgba(18,30,46,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-18, -22); ctx.lineTo(-8, 0); ctx.lineTo(-18, 22); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  label(ex, ey + 46, Math.round(dist(S.player.x, S.player.y, target.x, target.y) / 10) + 'm', 20, '#ffd23f');
}

/* ---- screenshot presets: real scenes of this same game, paused ------- */
function applyShot(n) {
  S.t = 12.5;
  if (n === '1') { /* cover: harbor, lighthouse, cart, route to the parcel */
    S.player.x = 760; S.player.y = 1660; S.quest = 0; S.coins = 3;
    S.cart.x = 900; S.cart.y = 1590; S.cart.a = -0.5; S.zoom = 0.92;
    say('Collect the parcel at Brinehaven Harbor — press E for the cart');
  } else if (n === '2') { /* market + clock tower, carrying a parcel */
    S.player.x = 1420; S.player.y = 1300; S.quest = 1; S.carrying = true; S.coins = 9;
    S.cart.x = 1330; S.cart.y = 1360; S.cart.a = 0.4; S.zoom = 0.95;
    say('Deliver the parcel to Marigold Market');
  } else if (n === '3') { /* night: castle road, first beacon lit, rain off */
    S.player.x = 1500; S.player.y = 640; S.quest = 7; S.coins = 17;
    S.beacons.lighthouse = true; S.night = true; S.zoom = 0.9;
    S.cart.x = 1500; S.cart.y = 640; S.cart.a = -1.2; S.vehicle = 'cart';
    say('Beacon lit at Gullspire — ride north to Frostcap');
  } else if (n === '4') { /* desert ruins delivery, boat route done, near win */
    S.player.x = 2620; S.player.y = 1720; S.quest = 5; S.carrying = true; S.coins = 18;
    S.cart.x = 2620; S.cart.y = 1720; S.cart.a = 0.7; S.vehicle = 'cart'; S.zoom = 0.92;
    say('Deliver the last parcel to the Sunken Ruins');
  }
  S.msgT = 99; S.timer = 512;
  for (let i = 0; i < S.coins; i++) if (coins[i]) coins[i].got = true;
}
if (SHOT) applyShot(SHOT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
