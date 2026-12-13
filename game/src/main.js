// Bannerfall at Cinder Ford — a complete turn-based tactics battle.
// Five of the Banner hold a river ford against six of the Ashen warband.
// Units act in speed order each round; terrain, range and counters decide it.

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const terrainAt = (x, y) => TERRAIN[MAP_ROWS[y][x]];

let units = [];
let order = [];
let turnPtr = 0;
let round = 1;
let difficulty = 1;
let phase = 'move'; // move -> act (player), or 'busy' while animations/AI run
let skillArmed = false;
let preMove = null; // {x, y, movedTiles} for Undo
let hoverTile = null;
let cursor = { x: 5, y: 4 };
let floaters = [];
let gameOver = false;
let shotMode = new URLSearchParams(location.search).get('shot');

function makeUnits() {
  const diff = DIFFICULTY[difficulty];
  return ROSTER.map((r, i) => {
    const c = CLASSES[r.cls];
    const foe = r.side === 'foe';
    const maxHp = Math.round(c.hp * (foe ? diff.hpMul : 1));
    return {
      id: i, name: r.name, cls: r.cls, side: r.side, x: r.x, y: r.y,
      hp: maxHp, maxHp,
      atk: Math.round(c.atk * (foe ? diff.atkMul : 1)),
      def: c.def, move: c.move, rng: c.rng.slice(), spd: c.spd,
      skill: c.skill, alive: true, acted: false, guard: 0, flash: 0,
      drawX: r.x * TILE + TILE / 2, drawY: r.y * TILE + TILE / 2,
    };
  });
}

const unitAt = (x, y) => units.find((u) => u.alive && u.x === x && u.y === y);
const current = () => order[turnPtr] || null;

// Effective attack range: bows and ember reach one tile farther from a hill.
function rangeOf(unit, fromTile) {
  const t = fromTile || unit;
  const hillBonus = MAP_ROWS[t.y][t.x] === 'H' && (unit.cls === 'archer' || unit.cls === 'pyre') ? 1 : 0;
  return [unit.rng[0], unit.rng[1] + hillBonus];
}

function inRange(attacker, fromTile, target, bonus) {
  const [lo, hi] = rangeOf(attacker, fromTile);
  const d = Math.abs(fromTile.x - target.x) + Math.abs(fromTile.y - target.y);
  return d >= lo && d <= hi + (bonus || 0);
}

// Dijkstra over terrain costs. Foes block passage; allies may be passed
// through but no unit may end its move on an occupied tile.
function reachable(unit) {
  const best = new Map();
  const prev = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, 0);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    if (node.cost > best.get(key(node.x, node.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = node.x + dx;
      const ny = node.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(nx, ny).cost;
      if (!isFinite(step)) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = node.cost + step;
      if (cost > unit.move) continue;
      if (cost < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), cost);
        prev.set(key(nx, ny), key(node.x, node.y));
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  const tiles = new Map();
  for (const [k, cost] of best) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(x, y) && !(x === unit.x && y === unit.y)) continue;
    // Rebuild the path for animation and for Charge's distance check.
    const path = [];
    let cur = k;
    while (cur && cur !== start) {
      const [px, py] = cur.split(',').map(Number);
      path.unshift({ x: px, y: py });
      cur = prev.get(cur);
    }
    tiles.set(k, { x, y, cost, path });
  }
  return tiles;
}

function damageOf(attacker, defender, bonus) {
  const terrainDef = terrainAt(defender.x, defender.y).def;
  return Math.max(1, attacker.atk + (bonus || 0) - defender.def - defender.guard - terrainDef);
}

// What happens if attacker strikes defender from attacker's tile.
// Returns {dmg, counter} where counter is null when no reply is possible.
function forecast(attacker, defender, opts) {
  const o = opts || {};
  const dmg = damageOf(attacker, defender, o.bonus);
  let counter = null;
  if (!o.noCounter && defender.hp > dmg && inRange(defender, defender, attacker)) {
    counter = damageOf(defender, attacker);
  }
  return { dmg, counter, lethal: defender.hp <= dmg };
}

function log(html, cls) {
  const el = document.createElement('div');
  if (cls) el.className = cls;
  el.innerHTML = html;
  const box = $('log');
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function banner(text, holdMs) {
  const el = $('banner');
  el.textContent = text;
  el.style.opacity = '1';
  if (holdMs !== 0) setTimeout(() => { el.style.opacity = '0'; }, holdMs || 1300);
}

function addFloater(x, y, text, color) {
  floaters.push({ x: x * TILE + TILE / 2, y: y * TILE + 8, text, color, born: performance.now() });
}

async function animateMove(unit, path) {
  for (const step of path) {
    const tx = step.x * TILE + TILE / 2;
    const ty = step.y * TILE + TILE / 2;
    const sx = unit.drawX;
    const sy = unit.drawY;
    const t0 = performance.now();
    Sfx.step();
    await new Promise((resolve) => {
      const tick = () => {
        const p = Math.min(1, (performance.now() - t0) / 150);
        unit.drawX = sx + (tx - sx) * p;
        unit.drawY = sy + (ty - sy) * p - Math.sin(p * Math.PI) * 5;
        if (p < 1) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    unit.x = step.x;
    unit.y = step.y;
  }
  unit.drawX = unit.x * TILE + TILE / 2;
  unit.drawY = unit.y * TILE + TILE / 2;
}

function strikeSound(unit) {
  if (unit.cls === 'archer') Sfx.bow();
  else if (unit.cls === 'pyre' || unit.cls === 'hexer') Sfx.fire();
  else Sfx.sword();
}

async function applyDamage(source, target, amount, label) {
  target.hp -= amount;
  target.flash = 1;
  addFloater(target.x, target.y, '-' + amount + (label || ''), target.side === 'foe' ? '#ffb35c' : '#ff8a7a');
  log(`${source.name} hits ${target.name} for <b>${amount}</b>.`, source.side === 'foe' ? 'foe' : '');
  await sleep(420);
  target.flash = 0;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    Sfx.death();
    addFloater(target.x, target.y, 'FALLEN', '#ffffff');
    log(`<b>${target.name}</b> falls at the ford.`, target.side === 'foe' ? 'good' : 'foe');
    await sleep(450);
  }
}

// Resolve one attack, including splash (Ember Nova) and the counterattack.
async function resolveAttack(attacker, defender, opts) {
  const o = opts || {};
  strikeSound(attacker);
  const crit = Math.random() < 0.1;
  let dmg = damageOf(attacker, defender, o.bonus);
  if (crit) dmg = Math.round(dmg * 1.5);
  await applyDamage(attacker, defender, dmg, crit ? ' CRIT' : '');
  if (o.splash) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const splashTarget = unitAt(defender.x + dx, defender.y + dy);
      if (splashTarget && splashTarget.side !== attacker.side) {
        await applyDamage(attacker, splashTarget, Math.max(1, Math.floor(dmg / 2)), ' splash');
      }
    }
  }
  if (!o.noCounter && defender.alive && inRange(defender, defender, attacker)) {
    await sleep(220);
    strikeSound(defender);
    await applyDamage(defender, attacker, damageOf(defender, attacker), ' counter');
  }
}

function checkEnd() {
  const allies = units.some((u) => u.alive && u.side === 'ally');
  const foes = units.some((u) => u.alive && u.side === 'foe');
  if (allies && foes) return false;
  gameOver = true;
  phase = 'busy';
  const survivors = units.filter((u) => u.alive && u.side === 'ally').length;
  if (!foes) {
    Sfx.victory();
    banner('VICTORY', 0);
    showOverlay('⚑ VICTORY',
      `The ford is held and the banner still flies. ${survivors} of the five stand ` +
      `after ${round} round${round === 1 ? '' : 's'} on ${DIFFICULTY[difficulty].name}.`);
  } else {
    Sfx.defeat();
    banner('DEFEAT', 0);
    showOverlay('THE BANNER FALLS',
      `The Ashen warband takes Cinder Ford in round ${round}. ` +
      'Hold the bridge, use the forest, and let the fast units strike first.');
  }
  refreshPanel();
  return true;
}

function showOverlay(title, text) {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('overlay').style.display = 'grid';
}

function buildOrder() {
  order = units.filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'ally' ? -1 : 1));
  turnPtr = 0;
}

async function startRound(first) {
  for (const u of units) {
    u.acted = false;
    u.guard = 0;
    if (u.alive && terrainAt(u.x, u.y).heal) {
      const healed = Math.min(terrainAt(u.x, u.y).heal, u.maxHp - u.hp);
      if (healed > 0) {
        u.hp += healed;
        addFloater(u.x, u.y, '+' + healed, '#a8e063');
        log(`${u.name} rests at the toll-tower fort (+${healed} HP).`, 'good');
      }
    }
  }
  buildOrder();
  if (!first) {
    banner('ROUND ' + round);
    Sfx.horn();
    log(`— Round ${round} —`, 'sys');
    await sleep(900);
  }
  advance();
}

async function advance() {
  if (checkEnd()) return;
  while (turnPtr < order.length && !order[turnPtr].alive) turnPtr++;
  if (turnPtr >= order.length) {
    round++;
    await startRound(false);
    return;
  }
  const unit = current();
  skillArmed = false;
  preMove = null;
  cursor = { x: unit.x, y: unit.y };
  if (unit.side === 'foe') {
    phase = 'busy';
    refreshPanel();
    await sleep(650);
    await enemyAct(unit);
    unit.acted = true;
    turnPtr++;
    advance();
  } else {
    phase = 'move';
    log(`${unit.name} to act.`, 'sys');
    refreshPanel();
  }
}

async function finishPlayerTurn() {
  const unit = current();
  unit.acted = true;
  phase = 'busy';
  refreshPanel();
  await sleep(320);
  turnPtr++;
  advance();
}

// --- Enemy AI -------------------------------------------------------------
// Score every reachable tile by the best attack from it; otherwise advance
// on the nearest banner unit, favouring the bridge and defensive ground.
async function enemyAct(unit) {
  const tiles = reachable(unit);
  const allies = units.filter((u) => u.alive && u.side === 'ally');
  let best = null;
  for (const tile of tiles.values()) {
    const terrainDef = terrainAt(tile.x, tile.y).def;
    for (const target of allies) {
      if (!inRange(unit, tile, target)) continue;
      const dmg = damageOf(unit, target);
      let score = dmg * 3 + terrainDef * 2;
      if (target.hp <= dmg) score += 60;
      if (target.hp > dmg && inRange(target, target, tile)) {
        score -= damageOf(target, unit) * 2;
      }
      if (target.cls === 'cleric' || target.cls === 'pyre') score += 6;
      if (!best || score > best.score) best = { tile, target, score };
    }
  }
  if (best) {
    if (best.tile.path.length) await animateMove(unit, best.tile.path);
    await sleep(260);
    await resolveAttack(unit, best.target);
    return;
  }
  let bestTile = null;
  for (const tile of tiles.values()) {
    const nearest = Math.min(...allies.map((a) => Math.abs(a.x - tile.x) + Math.abs(a.y - tile.y)));
    const roadBonus = MAP_ROWS[tile.y][tile.x] === '=' ? 1.5 : 0;
    const score = -nearest * 4 + terrainAt(tile.x, tile.y).def * 2 + roadBonus;
    if (!bestTile || score > bestTile.score) bestTile = { tile, score };
  }
  if (bestTile && bestTile.tile.path.length) {
    await animateMove(unit, bestTile.tile.path);
    log(`${unit.name} advances on the ford.`, 'foe');
  } else {
    log(`${unit.name} holds its ground.`, 'foe');
  }
}

// --- Player actions -------------------------------------------------------
function targetsFor(unit) {
  const wantAlly = skillArmed && unit.skill === 'Mend';
  return units.filter((u) => u.alive && u !== unit &&
    (wantAlly ? u.side === 'ally' && u.hp < u.maxHp : u.side === 'foe') &&
    inRange(unit, unit, u, skillArmed && unit.skill === 'Longshot' ? 2 : 0));
}

function attackOptions(unit) {
  if (!skillArmed) return {};
  if (unit.skill === 'Longshot') return { bonus: 4, noCounter: true };
  if (unit.skill === 'Ember Nova') return { splash: true };
  if (unit.skill === 'Charge') {
    const moved = preMove ? preMove.movedTiles : 0;
    return { bonus: moved >= 3 ? 5 : 0 };
  }
  return {};
}

async function onTileClick(x, y) {
  if (gameOver || phase === 'busy') return;
  const unit = current();
  if (!unit || unit.side !== 'ally') return;
  Sfx.unlock();
  cursor = { x, y };

  if (phase === 'move') {
    const tile = reachable(unit).get(key(x, y));
    if (!tile) { Sfx.select(); refreshPanel(); return; }
    phase = 'busy';
    preMove = { x: unit.x, y: unit.y, movedTiles: tile.path.length };
    if (tile.path.length) await animateMove(unit, tile.path);
    phase = 'act';
    const foes = targetsFor(unit);
    $('hint').textContent = foes.length
      ? 'Choose a target in red, arm a skill, or Wait.'
      : 'No enemy in range — arm a skill or Wait.';
    refreshPanel();
    return;
  }

  if (phase === 'act') {
    const target = unitAt(x, y);
    if (target && targetsFor(unit).includes(target)) {
      phase = 'busy';
      if (skillArmed && unit.skill === 'Mend') {
        Sfx.heal();
        const healed = Math.min(14, target.maxHp - target.hp);
        target.hp += healed;
        addFloater(target.x, target.y, '+' + healed, '#a8e063');
        log(`${unit.name} mends ${target.name} (+${healed} HP).`, 'good');
        await sleep(600);
      } else {
        await resolveAttack(unit, target, attackOptions(unit));
      }
      skillArmed = false;
      finishPlayerTurn();
    }
  }
}

async function doWait() {
  if (phase !== 'act' && phase !== 'move') return;
  const unit = current();
  if (!unit || unit.side !== 'ally') return;
  if (skillArmed && unit.skill === 'Bulwark') {
    unit.guard = 4;
    log(`${unit.name} raises the shield — Bulwark (+4 DEF).`, 'good');
    addFloater(unit.x, unit.y, 'BULWARK', '#9fd0ff');
    Sfx.horn();
  } else {
    log(`${unit.name} waits.`, 'sys');
  }
  skillArmed = false;
  finishPlayerTurn();
}

async function doUndo() {
  const unit = current();
  if (phase !== 'act' || !preMove || !unit) return;
  phase = 'busy';
  unit.x = preMove.x;
  unit.y = preMove.y;
  unit.drawX = unit.x * TILE + TILE / 2;
  unit.drawY = unit.y * TILE + TILE / 2;
  preMove = null;
  skillArmed = false;
  phase = 'move';
  log(`${unit.name} steps back.`, 'sys');
  refreshPanel();
}

// --- Panel ----------------------------------------------------------------
function refreshPanel() {
  $('roundTitle').textContent = `Round ${round} — Turn order`;
  $('order').innerHTML = order.map((u, i) => {
    const cls = ['chip', u.side, i === turnPtr && u.alive ? 'now' : '',
      u.acted ? 'done' : '', !u.alive ? 'dead' : ''].join(' ');
    return `<span class="${cls}"><span class="dot">${u.name.replace('Ser ', '').replace('Sister ', '').replace('Warlord ', '')[0]}</span>${u.name.split(' ').pop()} · ${u.spd}</span>`;
  }).join('');

  const hovered = hoverTile ? unitAt(hoverTile.x, hoverTile.y) : null;
  const unit = hovered || current();
  if (unit) {
    const c = CLASSES[unit.cls];
    const frac = Math.max(0, unit.hp / unit.maxHp);
    $('unitBody').innerHTML =
      `<div class="name">${unit.name}${unit.guard ? ' 🛡' : ''}</div>` +
      `<div class="cls">${c.label} · ${unit.side === 'ally' ? 'Banner of the Ford' : 'Ashen warband'} · ${terrainAt(unit.x, unit.y).name}</div>` +
      `<div class="hpbar"><i class="${frac <= 0.3 ? 'low' : ''}" style="width:${frac * 100}%"></i></div>` +
      `<div class="stats">
         <div><b>${Math.ceil(unit.hp)}/${unit.maxHp}</b><span>HP</span></div>
         <div><b>${unit.atk}</b><span>Attack</span></div>
         <div><b>${unit.def + unit.guard}</b><span>Defence</span></div>
         <div><b>${unit.move}</b><span>Move</span></div>
         <div><b>${rangeOf(unit)[0]}–${rangeOf(unit)[1]}</b><span>Range</span></div>
         <div><b>${unit.spd}</b><span>Speed</span></div>
         <div><b>${terrainAt(unit.x, unit.y).def}</b><span>Terrain</span></div>
         <div><b>${unit.skill || '—'}</b><span>Skill</span></div>
       </div>` +
      (unit.skill ? `<div style="margin-top:7px;font-size:13px;color:#c9b48c"><i>${SKILL_TEXT[unit.skill]}</i></div>` : '');
  }

  const actor = current();
  const canAct = actor && actor.side === 'ally' && !gameOver;
  $('skillBtn').disabled = !(canAct && phase === 'act' && actor.skill);
  $('skillBtn').textContent = actor && actor.skill
    ? (skillArmed ? '✦ ' + actor.skill + ' armed' : '✦ ' + actor.skill) : '✦ Skill';
  $('waitBtn').disabled = !(canAct && (phase === 'act' || phase === 'move'));
  $('undoBtn').disabled = !(canAct && phase === 'act' && preMove);
  if (canAct && phase === 'move') {
    $('hint').textContent = `${actor.name}: click a blue tile to move (or Wait to hold).`;
  } else if (!canAct && !gameOver) {
    $('hint').textContent = 'The Ashen warband is moving…';
  }
  updateForecast();
}

function updateForecast() {
  const actor = current();
  const box = $('forecast');
  if (!actor || actor.side !== 'ally' || phase !== 'act' || !hoverTile) {
    box.style.display = 'none';
    return;
  }
  const target = unitAt(hoverTile.x, hoverTile.y);
  if (!target || !targetsFor(actor).includes(target)) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  if (skillArmed && actor.skill === 'Mend') {
    $('forecastBody').innerHTML =
      `<div class="vs"><span>${actor.name} → ${target.name}</span><span class="big">+${Math.min(14, target.maxHp - target.hp)} HP</span></div>`;
    return;
  }
  const f = forecast(actor, target, attackOptions(actor));
  $('forecastBody').innerHTML =
    `<div class="vs"><span>${actor.name} → ${target.name}</span><span class="big">${f.dmg} dmg${f.lethal ? ' ☠' : ''}</span></div>` +
    `<div class="vs" style="color:#c9b48c"><span>${target.name} HP ${Math.ceil(target.hp)} → ${Math.max(0, Math.ceil(target.hp - f.dmg))}</span>` +
    `<span>${f.counter === null ? 'no counter' : 'counter ' + f.counter}</span></div>` +
    `<div style="color:#9a855f;font-size:12.5px">10% critical ×1.5 · terrain ${terrainAt(target.x, target.y).name} +${terrainAt(target.x, target.y).def} DEF</div>`;
}

// --- Rendering ------------------------------------------------------------
function draw(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, MAP_ROWS[y][x], x, y, now);
  }

  const actor = current();
  if (actor && actor.alive && !gameOver) {
    if (phase === 'move' && actor.side === 'ally') {
      for (const tile of reachable(actor).values()) {
        ctx.fillStyle = 'rgba(70,150,255,0.34)';
        ctx.fillRect(tile.x * TILE + 2, tile.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(160,205,255,0.75)';
        ctx.strokeRect(tile.x * TILE + 2.5, tile.y * TILE + 2.5, TILE - 5, TILE - 5);
      }
    }
    if (phase === 'act' && actor.side === 'ally') {
      for (const target of targetsFor(actor)) {
        const heal = skillArmed && actor.skill === 'Mend';
        ctx.fillStyle = heal ? 'rgba(90,220,120,0.4)' : 'rgba(255,70,50,0.42)';
        ctx.fillRect(target.x * TILE + 2, target.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = heal ? '#a8e063' : '#ff6b57';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(target.x * TILE + 3, target.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    if (phase === 'busy' && actor.side === 'foe') {
      ctx.strokeStyle = 'rgba(255,90,70,0.95)';
      ctx.lineWidth = 3;
      ctx.strokeRect(actor.x * TILE + 3, actor.y * TILE + 3, TILE - 6, TILE - 6);
    }
    // Pulsing ring on whoever acts now.
    const pulse = 0.5 + Math.sin(now / 260) * 0.5;
    ctx.strokeStyle = `rgba(244,201,93,${0.45 + pulse * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(actor.drawX, actor.drawY + 22, 24 + pulse * 3, 9 + pulse * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (hoverTile && inBounds(hoverTile.x, hoverTile.y)) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(hoverTile.x * TILE + 1.5, hoverTile.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  ctx.strokeStyle = 'rgba(244,201,93,0.9)';
  ctx.lineWidth = 2;
  const cxp = cursor.x * TILE;
  const cyp = cursor.y * TILE;
  for (const [ox, oy, dx, dy] of [[3, 3, 1, 1], [TILE - 3, 3, -1, 1], [3, TILE - 3, 1, -1], [TILE - 3, TILE - 3, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cxp + ox + dx * 13, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy + dy * 13);
    ctx.stroke();
  }

  const sorted = units.filter((u) => u.alive).sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    const bob = ((now / 1400) + unit.id * 0.17) % 1;
    drawUnit(ctx, unit, unit.drawX, unit.drawY, bob, unit.flash, unit.acted && unit !== actor);
  }

  floaters = floaters.filter((f) => now - f.born < 1300);
  for (const f of floaters) {
    const p = (now - f.born) / 1300;
    ctx.globalAlpha = 1 - p * p;
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    const fy = f.y - p * 42;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(draw);
}

// --- Input ----------------------------------------------------------------
function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) * (canvas.width / rect.width) / TILE);
  const y = Math.floor((ev.clientY - rect.top) * (canvas.height / rect.height) / TILE);
  return inBounds(x, y) ? { x, y } : null;
}

canvas.addEventListener('mousemove', (ev) => {
  hoverTile = tileFromEvent(ev);
  refreshPanel();
});
canvas.addEventListener('click', (ev) => {
  const tile = tileFromEvent(ev);
  if (tile) onTileClick(tile.x, tile.y);
});
document.addEventListener('keydown', (ev) => {
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (moves[ev.key]) {
    cursor.x = Math.max(0, Math.min(COLS - 1, cursor.x + moves[ev.key][0]));
    cursor.y = Math.max(0, Math.min(ROWS - 1, cursor.y + moves[ev.key][1]));
    hoverTile = { ...cursor };
    ev.preventDefault();
    refreshPanel();
  } else if (ev.key === 'Enter') {
    onTileClick(cursor.x, cursor.y);
  } else if (ev.key === ' ') {
    ev.preventDefault();
    doWait();
  } else if (ev.key === 'Escape') {
    if (skillArmed) { skillArmed = false; refreshPanel(); }
    else doUndo();
  }
});
$('skillBtn').addEventListener('click', () => {
  const actor = current();
  if (!actor || phase !== 'act') return;
  skillArmed = !skillArmed;
  Sfx.select();
  if (skillArmed && actor.skill === 'Bulwark') {
    $('hint').textContent = 'Bulwark armed — press Wait to raise the shield.';
  }
  refreshPanel();
});
$('waitBtn').addEventListener('click', doWait);
$('undoBtn').addEventListener('click', doUndo);
$('restartBtn').addEventListener('click', () => newGame());
$('ovBtn').addEventListener('click', () => newGame());
$('diff').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button');
  if (!btn) return;
  difficulty = Number(btn.dataset.d);
  for (const b of $('diff').children) b.classList.toggle('on', b === btn);
  newGame();
});

// --- Screenshot staging (?shot=cover|move|enemy|victory) ------------------
// Real game states, arranged mid-battle so each frame shows the systems:
// ranges, turn order, forecast, terrain and the enemy phase.
function stageShot(name) {
  const byName = (n) => units.find((u) => u.name === n);
  const place = (n, x, y, hp) => {
    const u = byName(n);
    u.x = x; u.y = y;
    u.drawX = x * TILE + TILE / 2;
    u.drawY = y * TILE + TILE / 2;
    if (hp) u.hp = hp;
    return u;
  };
  round = 3;
  if (name === 'cover') {
    place('Ser Branna', 7, 4, 26);
    place('Tomm', 5, 5, 19);
    place('Pell', 5, 3, 22);
    place('Ivo', 3, 5, 15);
    place('Sister Wren', 3, 4, 23);
    place('Skarn', 8, 3, 14);
    place('Vess', 8, 6, 24);
    place('Odo', 8, 4, 29);
    place('Magg', 9, 3, 36);
    place('Yara', 10, 5, 21);
    place('Warlord Cask', 10, 4, 44);
    buildOrder();
    // Pell (archer) is acting: faster units have already gone.
    for (const u of order) { u.acted = u.spd > 9; }
    turnPtr = order.findIndex((u) => u.name === 'Pell');
    phase = 'act';
    preMove = { x: 3, y: 3, movedTiles: 1 };
    hoverTile = { x: 8, y: 3 };
    cursor = { x: 8, y: 3 };
    log('Pell lines up a shot on Skarn across the cinderwood.', 'sys');
    log('Ser Branna holds the bridge road.', 'good');
  } else if (name === 'move') {
    place('Ser Branna', 5, 4, 34);
    place('Tomm', 4, 6, 27);
    place('Pell', 3, 2, 22);
    place('Ivo', 2, 5, 20);
    place('Sister Wren', 2, 4, 23);
    place('Skarn', 8, 3, 24);
    place('Vess', 9, 6, 24);
    place('Odo', 9, 4, 36);
    place('Magg', 10, 3, 36);
    place('Yara', 11, 5, 21);
    place('Warlord Cask', 11, 4, 44);
    buildOrder();
    for (const u of order) { u.acted = u.spd > 5; }
    turnPtr = order.findIndex((u) => u.name === 'Ser Branna');
    round = 2;
    phase = 'move';
    hoverTile = { x: 7, y: 4 };
    cursor = { x: 7, y: 4 };
    log('Ser Branna weighs the bridge against the forest path.', 'sys');
  } else if (name === 'enemy') {
    place('Ser Branna', 7, 4, 18);
    place('Tomm', 6, 5, 12);
    place('Pell', 4, 3, 22);
    place('Ivo', 4, 6, 9);
    place('Sister Wren', 3, 4, 17);
    place('Skarn', 8, 3, 8);
    place('Vess', 8, 6, 16);
    place('Odo', 9, 4, 22);
    place('Magg', 9, 2, 30);
    place('Yara', 10, 5, 13);
    place('Warlord Cask', 9, 5, 38);
    buildOrder();
    for (const u of order) { u.acted = u.spd > 6; }
    turnPtr = order.findIndex((u) => u.name === 'Warlord Cask');
    phase = 'busy';
    banner('ASHEN PHASE', 0);
    log('Warlord Cask comes for the bridge himself.', 'foe');
    log('Ivo is barely standing — Wren must reach him.', 'foe');
  } else if (name === 'victory') {
    place('Ser Branna', 8, 4, 14);
    place('Tomm', 9, 5, 9);
    place('Pell', 6, 3, 22);
    place('Ivo', 6, 6, 11);
    place('Sister Wren', 8, 6, 20);
    for (const n of ['Skarn', 'Vess', 'Odo', 'Magg', 'Yara', 'Warlord Cask']) {
      const u = byName(n);
      u.alive = false; u.hp = 0;
    }
    round = 6;
    buildOrder();
    gameOver = true;
    phase = 'busy';
    banner('VICTORY', 0);
    log('<b>Warlord Cask</b> falls at the ford.', 'good');
    log('The banner still flies over Cinder Ford.', 'sys');
  }
  refreshPanel();
}

function newGame() {
  units = makeUnits();
  round = 1;
  gameOver = false;
  phase = 'move';
  skillArmed = false;
  preMove = null;
  floaters = [];
  $('overlay').style.display = 'none';
  $('banner').style.opacity = '0';
  $('log').innerHTML = '';
  for (const line of INTRO_LINES) log(line, 'sys');
  if (shotMode) {
    stageShot(shotMode);
  } else {
    banner('HOLD THE FORD');
    startRound(true);
  }
  refreshPanel();
}

newGame();
requestAnimationFrame(draw);
