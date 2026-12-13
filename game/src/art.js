// Canvas art for Bannerfall: painted tiles and little heraldic unit figures.
// A fixed per-tile hash keeps the scatter of grass and stones stable.

function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTile(ctx, ch, x, y, t) {
  const px = x * TILE;
  const py = y * TILE;
  const shade = tileHash(x, y, 1) * 0.09;
  // Base ground: meadow greens, warmer toward the road.
  const base = ch === '~' ? '#2d5a74' : ch === 'r' || ch === '=' ? '#8a6f4d' : '#4d6b34';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = `rgba(0,0,0,${shade})`;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(255,246,200,0.05)';
  ctx.fillRect(px, py, TILE, 3);

  if (ch === '.' || ch === 'F' || ch === 'H') {
    ctx.strokeStyle = 'rgba(30,52,20,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const gx = px + 6 + tileHash(x, y, 10 + i) * (TILE - 12);
      const gy = py + 10 + tileHash(x, y, 30 + i) * (TILE - 16);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 5, gy - 7);
      ctx.stroke();
    }
  }
  if (ch === 'r') {
    ctx.fillStyle = 'rgba(70,52,32,0.5)';
    for (let i = 0; i < 4; i++) {
      const sx = px + 8 + tileHash(x, y, 50 + i) * (TILE - 16);
      const sy = py + 8 + tileHash(x, y, 60 + i) * (TILE - 16);
      ctx.beginPath(); ctx.ellipse(sx, sy, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,44,26,0.35)';
    ctx.fillRect(px, py + 14, TILE, 5);
    ctx.fillRect(px, py + TILE - 19, TILE, 5);
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,228,245,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 20 + Math.sin(t / 700 + x + i) * 2;
      const off = ((t / 40 + tileHash(x, y, i) * 30) % 26) - 13;
      ctx.beginPath();
      ctx.moveTo(px + 6 + off, wy);
      ctx.quadraticCurveTo(px + 20 + off, wy - 5, px + 34 + off, wy);
      ctx.quadraticCurveTo(px + 46 + off, wy + 5, px + 58 + off, wy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(px, py, 4, TILE);
    ctx.fillRect(px + TILE - 4, py, 4, TILE);
  }
  if (ch === '=') {
    ctx.fillStyle = '#9b8a72';
    ctx.fillRect(px + 2, py + 6, TILE - 4, TILE - 12);
    ctx.strokeStyle = 'rgba(60,50,38,0.7)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 2, py + 6 + i * 13); ctx.lineTo(px + TILE - 2, py + 6 + i * 13); ctx.stroke();
    }
    ctx.fillStyle = '#6e5c44';
    ctx.fillRect(px, py + 2, TILE, 6);
    ctx.fillRect(px, py + TILE - 8, TILE, 6);
  }
  if (ch === 'F') {
    const trees = [[20, 26, 15], [44, 20, 12], [33, 44, 17], [14, 48, 10]];
    for (const [tx, ty, r] of trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(px + tx + 3, py + ty + r * 0.8, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a4028';
      ctx.fillRect(px + tx - 2, py + ty + r * 0.4, 4, 9);
      ctx.fillStyle = '#2c4f24';
      ctx.beginPath(); ctx.arc(px + tx, py + ty, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a6630';
      ctx.beginPath(); ctx.arc(px + tx - r * 0.3, py + ty - r * 0.35, r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(244,180,80,0.5)';
      ctx.beginPath(); ctx.arc(px + tx + r * 0.35, py + ty - r * 0.5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (ch === 'H') {
    ctx.fillStyle = '#6d7a44';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + TILE - 8);
    ctx.quadraticCurveTo(px + TILE / 2, py + 2, px + TILE - 4, py + TILE - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,190,0.35)';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 9, py + 16);
    ctx.quadraticCurveTo(px + TILE / 2, py + 6, px + TILE / 2 + 9, py + 16);
    ctx.quadraticCurveTo(px + TILE / 2, py + 22, px + TILE / 2 - 9, py + 16);
    ctx.fill();
  }
  if (ch === '^') {
    ctx.fillStyle = '#5c554c';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + TILE - 4); ctx.lineTo(px + 22, py + 10); ctx.lineTo(px + 40, py + TILE - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a7266';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + TILE - 4); ctx.lineTo(px + 46, py + 18); ctx.lineTo(px + TILE - 2, py + TILE - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(px + 17, py + 20); ctx.lineTo(px + 22, py + 10); ctx.lineTo(px + 27, py + 20);
    ctx.lineTo(px + 22, py + 24); ctx.closePath(); ctx.fill();
  }
  if (ch === 'T') {
    ctx.fillStyle = '#7d7466';
    ctx.fillRect(px + 10, py + 14, TILE - 20, TILE - 18);
    ctx.fillStyle = '#948a78';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 6, 8, 10);
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(px + TILE / 2 - 6, py + TILE - 24, 12, 20);
    ctx.fillStyle = '#f4c95d';
    ctx.fillRect(px + TILE / 2 - 3, py + 24, 6, 8);
    ctx.strokeStyle = '#3c352c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 14); ctx.lineTo(px + TILE / 2, py - 2); ctx.stroke();
    ctx.fillStyle = '#2e6db4';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py - 2); ctx.lineTo(px + TILE / 2 + 15, py + 3); ctx.lineTo(px + TILE / 2, py + 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,26,14,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

const CLASS_LOOK = {
  knight:  { body: '#c8ccd4', trim: '#2e6db4', plume: '#f4c95d' },
  lancer:  { body: '#3f7d5a', trim: '#d8b25c', plume: '#e8e2d4' },
  archer:  { body: '#5a7d3a', trim: '#8a5a2e', plume: '#c0392b' },
  pyre:    { body: '#8e3b2e', trim: '#f4a03c', plume: '#f4a03c' },
  cleric:  { body: '#e8e0cc', trim: '#c9a227', plume: '#ffffff' },
  brute:   { body: '#5c4a3a', trim: '#b03a2e', plume: '#2b2b2b' },
  skirm:   { body: '#4a4a55', trim: '#b03a2e', plume: '#b03a2e' },
  hexer:   { body: '#4a2e5a', trim: '#9b59b6', plume: '#9b59b6' },
  warlord: { body: '#33261e', trim: '#e67e22', plume: '#e67e22' },
};

// One little heraldic figure standing on its tile. bob is a 0..1 idle phase,
// flash > 0 paints the figure white (just hit), dim greys out a spent unit.
function drawUnit(ctx, unit, cx, cy, bob, flash, dim) {
  const look = CLASS_LOOK[unit.cls];
  const foe = unit.side === 'foe';
  const lift = Math.sin(bob * Math.PI * 2) * 1.6;
  const s = unit.cls === 'warlord' || unit.cls === 'brute' ? 1.14 : 1;

  ctx.save();
  ctx.translate(cx, cy - lift);
  ctx.scale(s, s);
  if (dim) ctx.globalAlpha = 0.55;

  // Ground shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 22 + lift, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = foe ? 'rgba(255,90,70,0.9)' : 'rgba(110,180,255,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 22 + lift, 18, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  const body = flash > 0 ? '#ffffff' : look.body;
  const trim = flash > 0 ? '#ffe9b0' : look.trim;

  // Cloak / robe skirt.
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-11, 22); ctx.quadraticCurveTo(-13, 2, -7, -6);
  ctx.lineTo(7, -6); ctx.quadraticCurveTo(13, 2, 11, 22);
  ctx.closePath(); ctx.fill();
  // Torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-8, 20); ctx.quadraticCurveTo(-9, -2, -6, -9);
  ctx.lineTo(6, -9); ctx.quadraticCurveTo(9, -2, 8, 20);
  ctx.closePath(); ctx.fill();
  // Belt.
  ctx.fillStyle = 'rgba(40,28,16,0.85)';
  ctx.fillRect(-7.5, 6, 15, 3.4);
  // Head.
  ctx.fillStyle = flash > 0 ? '#fff' : '#e8b98d';
  ctx.beginPath(); ctx.arc(0, -15, 6.4, 0, Math.PI * 2); ctx.fill();
  // Helm / hood / hat per class.
  ctx.fillStyle = trim;
  if (unit.cls === 'knight' || unit.cls === 'warlord' || unit.cls === 'brute') {
    ctx.beginPath(); ctx.arc(0, -16, 7, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-7, -16, 14, 3);
    ctx.fillStyle = look.plume;
    ctx.beginPath();
    ctx.moveTo(-1, -23); ctx.quadraticCurveTo(9, -26, 12, -18);
    ctx.quadraticCurveTo(5, -19, 1, -19); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'pyre' || unit.cls === 'hexer' || unit.cls === 'cleric') {
    ctx.beginPath();
    ctx.moveTo(-8, -11); ctx.lineTo(0, -27); ctx.lineTo(8, -11);
    ctx.quadraticCurveTo(0, -15, -8, -11); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, -17, 6.8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.fillRect(-8.5, -17.5, 17, 2.6);
  }
  // Weapon, held toward the foe side.
  const dir = foe ? -1 : 1;
  ctx.strokeStyle = '#d9dde3';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (unit.cls === 'archer') {
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(dir * 11, 0, 12, -1.25, 1.25, dir < 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dir * 11 + Math.cos(-1.25) * 12 * dir, Math.sin(-1.25) * 12);
    ctx.lineTo(dir * 11 + Math.cos(1.25) * 12 * dir, Math.sin(1.25) * 12);
    ctx.stroke();
  } else if (unit.cls === 'lancer' || unit.cls === 'skirm') {
    ctx.strokeStyle = '#a87c4f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(dir * 8, 16); ctx.lineTo(dir * 15, -24); ctx.stroke();
    ctx.fillStyle = '#d9dde3';
    ctx.beginPath();
    ctx.moveTo(dir * 15, -29); ctx.lineTo(dir * 18.5, -21); ctx.lineTo(dir * 12, -21);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'pyre' || unit.cls === 'hexer' || unit.cls === 'cleric') {
    ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(dir * 9, 18); ctx.lineTo(dir * 12, -18); ctx.stroke();
    ctx.fillStyle = unit.cls === 'cleric' ? '#ffe9b0' : unit.cls === 'pyre' ? '#ff9d3c' : '#c39bd3';
    ctx.beginPath(); ctx.arc(dir * 12.5, -21, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(dir * 12.5, -21, 1.8, 0, Math.PI * 2); ctx.fill();
  } else {
    // Sword and shield.
    ctx.beginPath(); ctx.moveTo(dir * 9, 4); ctx.lineTo(dir * 17, -13); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-dir * 6, -4); ctx.lineTo(-dir * 14, -4); ctx.lineTo(-dir * 14, 8);
    ctx.quadraticCurveTo(-dir * 10, 15, -dir * 6, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-dir * 11, -2, 2, 9);
  }
  ctx.restore();

  // HP bar above the figure.
  const w = 40;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,5,0.75)';
  ctx.fillRect(cx - w / 2 - 1, cy - 42, w + 2, 7);
  ctx.fillStyle = frac > 0.5 ? '#6fce4e' : frac > 0.25 ? '#f0b93c' : '#e74c3c';
  ctx.fillRect(cx - w / 2, cy - 41, w * frac, 5);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(unit.hp)), cx, cy - 45);
}
