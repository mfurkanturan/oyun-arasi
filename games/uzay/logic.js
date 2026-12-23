// 3D Uzay Avcısı — saf oyun kuralları ve deterministik mantık motoru.
// DOM veya Three.js bağımlılığı içermez; step() dünyayı bir zaman dilimi ilerletir.

export const SHIP_BOUNDS = { minX: -4.5, maxX: 4.5, minY: -2.8, maxY: 3.2 };
export const LASER_SPEED = 65;
export const ENEMY_SPEED = 14;

export function createGame(seed = 54321) {
  return {
    status: 'ready', // 'ready' | 'running' | 'paused' | 'over'
    seed,
    score: 0,
    wave: 1,
    kills: 0,
    distance: 0,
    ship: {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      roll: 0,
      shields: 3,
      maxShields: 3,
      invulnerableTimer: 0
    },
    fireCooldown: 0,
    spawnTimer: 0.5,
    lasers: [], // { id, x, y, z }
    enemies: [], // { id, x, y, z, type, hp, maxHp, radius, points, rotX, rotY }
    explosions: [], // { id, x, y, z, progress }
    nextId: 1
  };
}

function pseudoRandom(seed) {
  const next = (seed * 1664525 + 1013904223) >>> 0;
  return [next, next / 4294967296];
}

export function steer(game, dx, dy) {
  if (game.status !== 'running') return game;
  const targetX = Math.max(SHIP_BOUNDS.minX, Math.min(SHIP_BOUNDS.maxX, game.ship.targetX + dx));
  const targetY = Math.max(SHIP_BOUNDS.minY, Math.min(SHIP_BOUNDS.maxY, game.ship.targetY + dy));
  return {
    ...game,
    ship: {
      ...game.ship,
      targetX,
      targetY
    }
  };
}

export function shoot(game) {
  if (game.status !== 'running' || game.fireCooldown > 0) return game;
  let nextId = game.nextId;
  const lasers = [...game.lasers];
  const sx = game.ship.x;
  const sy = game.ship.y;

  // Çift namludan plazma atışı (sol ve sağ kanat ucu)
  lasers.push(
    { id: nextId++, x: sx - 0.55, y: sy - 0.05, z: 1.5 },
    { id: nextId++, x: sx + 0.55, y: sy - 0.05, z: 1.5 }
  );

  return {
    ...game,
    lasers,
    fireCooldown: 0.16, // atış hızı
    nextId
  };
}

export function start(game) {
  if (game.status === 'running') return game;
  return { ...game, status: 'running' };
}

export function pause(game) {
  if (game.status === 'running') return { ...game, status: 'paused' };
  if (game.status === 'paused') return { ...game, status: 'running' };
  return game;
}

export function step(game, dt, input = {}) {
  if (game.status !== 'running') return game;

  let current = { ...game };
  let seed = current.seed;
  let nextId = current.nextId;

  // Girdi işleme
  if (input.dx || input.dy) {
    current = steer(current, (input.dx || 0) * 12 * dt, (input.dy || 0) * 10 * dt);
  }
  if (input.targetX !== undefined && input.targetY !== undefined) {
    current.ship.targetX = Math.max(SHIP_BOUNDS.minX, Math.min(SHIP_BOUNDS.maxX, input.targetX));
    current.ship.targetY = Math.max(SHIP_BOUNDS.minY, Math.min(SHIP_BOUNDS.maxY, input.targetY));
  }

  // Ateş girdisi
  let fireCooldown = Math.max(0, current.fireCooldown - dt);
  current.fireCooldown = fireCooldown;
  if (input.fire) {
    current = shoot(current);
    fireCooldown = current.fireCooldown;
    nextId = current.nextId;
  }

  // Gemi yumuşak takibi ve yana yatış (banking roll)
  const ship = { ...current.ship };
  const easeX = 14 * dt;
  const easeY = 12 * dt;
  const prevX = ship.x;
  ship.x += (ship.targetX - ship.x) * easeX;
  ship.y += (ship.targetY - ship.y) * easeY;
  const vx = ship.x - prevX;
  ship.roll += (( -vx * 18 ) - ship.roll) * 10 * dt;
  ship.invulnerableTimer = Math.max(0, ship.invulnerableTimer - dt);

  // İlerleme ve dalgalar
  const distance = current.distance + 25 * dt;
  const wave = 1 + Math.floor(current.kills / 15);
  let spawnTimer = current.spawnTimer - dt;

  // Düşman ve Asteroit Üretimi
  let enemies = current.enemies.map(e => ({
    ...e,
    z: e.z - (e.vz || (ENEMY_SPEED + wave * 1.5)) * dt,
    x: e.x + (e.vx || 0) * dt,
    y: e.y + (e.vy || 0) * dt,
    rotX: e.rotX + 0.8 * dt,
    rotY: e.rotY + 1.2 * dt
  }));

  if (spawnTimer <= 0) {
    let rnd;
    [seed, rnd] = pseudoRandom(seed);
    const spawnX = (rnd * 8) - 4;
    [seed, rnd] = pseudoRandom(seed);
    const spawnY = (rnd * 5) - 2.2;
    [seed, rnd] = pseudoRandom(seed);

    let type = 'drone';
    let hp = 1;
    let radius = 0.8;
    let points = 50;

    if (rnd < 0.4) {
      type = 'asteroid';
      hp = 2;
      radius = 1.1;
      points = 75;
    } else if (rnd < 0.85) {
      type = 'drone';
      hp = 1;
      radius = 0.75;
      points = 50;
    } else {
      type = 'cruiser';
      hp = 4;
      radius = 1.4;
      points = 200;
    }

    const depth = rnd;
    let drift = 0;
    if (type === 'drone') {
      [seed, rnd] = pseudoRandom(seed);
      drift = (rnd - 0.5) * 2;
    }

    enemies.push({
      id: nextId++,
      x: spawnX,
      y: spawnY,
      z: 70 + depth * 10,
      type,
      hp,
      maxHp: hp,
      radius,
      points,
      vx: drift,
      vy: 0,
      vz: (type === 'drone' ? 18 : 14) + wave * 0.8,
      rotX: 0,
      rotY: 0
    });

    spawnTimer = Math.max(0.45, 1.2 - wave * 0.08);
  }

  // Lazerleri ilerlet
  let lasers = current.lasers
    .map(l => ({ ...l, z: l.z + LASER_SPEED * dt }))
    .filter(l => l.z < 80);

  // Lazer - Düşman Çarpışmaları
  let scoreGained = 0;
  let newKills = current.kills;
  let explosions = current.explosions
    .map(ex => ({ ...ex, progress: ex.progress + dt * 2.5 }))
    .filter(ex => ex.progress < 1);

  const survivingLasers = [];
  for (const laser of lasers) {
    let hit = false;
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;
      const distXY = Math.hypot(laser.x - enemy.x, laser.y - enemy.y);
      const distZ = Math.abs(laser.z - enemy.z);
      if (distXY < (enemy.radius + 0.4) && distZ < (enemy.radius + 3.0)) {
        hit = true;
        enemy.hp -= 1;
        if (enemy.hp <= 0) {
          scoreGained += enemy.points;
          newKills += 1;
          explosions.push({
            id: nextId++,
            x: enemy.x,
            y: enemy.y,
            z: enemy.z,
            progress: 0
          });
        }
        break;
      }
    }
    if (!hit) {
      survivingLasers.push(laser);
    }
  }

  // Düşman - Gemi Çarpışmaları
  let remainingEnemies = [];
  let isGameOver = false;

  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;

    // Geminin yanından geçip gidenler
    if (enemy.z < -6) {
      continue;
    }

    // Gemiye temas kontrolü (z aralığı -1 ile 1)
    const inZ = Math.abs(enemy.z - 0) < 1.2;
    const inXY = Math.hypot(enemy.x - ship.x, enemy.y - ship.y) < (enemy.radius + 0.6);

    if (inZ && inXY) {
      if (ship.invulnerableTimer <= 0) {
        ship.shields -= 1;
        ship.invulnerableTimer = 1.2;
        explosions.push({
          id: nextId++,
          x: ship.x,
          y: ship.y,
          z: 0,
          progress: 0
        });

        if (ship.shields <= 0) {
          isGameOver = true;
        }
      }
      // Düşman çarpışmada imha olur
      continue;
    }

    remainingEnemies.push(enemy);
  }

  return {
    ...current,
    status: isGameOver ? 'over' : 'running',
    seed,
    distance,
    score: current.score + scoreGained,
    wave,
    kills: newKills,
    ship,
    spawnTimer,
    lasers: survivingLasers,
    enemies: remainingEnemies,
    explosions,
    nextId
  };
}
