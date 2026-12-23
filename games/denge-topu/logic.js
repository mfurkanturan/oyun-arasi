// 3D Denge Topu — saf oyun kuralları ve deterministik fizik/mantık motoru.
// DOM veya Three.js bağımlılığı içermez; step() dünyayı bir zaman dilimi ilerletir.

export const BASE_SPEED = 22; // m/s
export const MAX_SPEED = 50;
export const GRAVITY = 32;
export const BALL_RADIUS = 0.5;
export const HOLD_ACCELERATION = 108; // m/s², tuş basılıyken

export function createGame(seed = 98765) {
  const initialTracks = [];
  let nextZ = 0;
  // Başlangıç için 4 düz güvenli platform
  for (let i = 0; i < 4; i++) {
    initialTracks.push({
      id: i + 1,
      x: 0,
      y: 0,
      z: nextZ,
      width: 5.5,
      length: 30,
      obstacles: [],
      gems: []
    });
    nextZ += 30;
  }

  return {
    status: 'ready', // 'ready' | 'running' | 'paused' | 'over'
    seed,
    score: 0,
    distance: 0,
    gems: 0,
    speed: BASE_SPEED,
    ball: {
      x: 0,
      y: BALL_RADIUS,
      z: 0,
      vx: 0,
      vy: 0,
      vz: BASE_SPEED,
      rollAngle: 0,
      tilt: 0,
      isGrounded: true
    },
    tracks: initialTracks,
    nextTrackZ: nextZ,
    nextTrackX: 0,
    nextId: 10
  };
}

function pseudoRandom(seed) {
  const next = (seed * 1664525 + 1013904223) >>> 0;
  return [next, next / 4294967296];
}

// dir: +1 dünyanın +X yönü. Dokunmatik düğmedeki tek itiş.
export function steer(game, dir) {
  if (game.status !== 'running') return game;
  const steerPower = 18;
  return {
    ...game,
    ball: {
      ...game.ball,
      vx: Math.max(-14, Math.min(14, game.ball.vx + dir * steerPower * 0.1)),
      tilt: dir * 0.35
    }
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

  let current = { ...game, ball: { ...game.ball } };
  let seed = current.seed;
  let nextId = current.nextId;

  // Girdi işleme
  if (input.steer) {
    // Basılı tutulan tuş: saniyedeki ivme sabittir, kare hızına bağlı değildir.
    current.ball = {
      ...current.ball,
      vx: Math.max(-14, Math.min(14, current.ball.vx + input.steer * HOLD_ACCELERATION * dt)),
      tilt: input.steer * 0.35
    };
  } else if (input.targetX !== undefined) {
    // Fare veya dokunmatik doğrudan x konumu
    const dx = input.targetX - current.ball.x;
    current.ball.vx = Math.sign(dx) * Math.min(Math.abs(dx) * 8, 16);
    current.ball.tilt = Math.sign(dx) * Math.min(Math.abs(dx) * 0.2, 0.4);
  } else {
    // Sürtünme ile yatay hızı yavaşlat
    current.ball.vx *= Math.max(0, 1 - 6 * dt);
    current.ball.tilt *= Math.max(0, 1 - 8 * dt);
  }

  // Hız ve İlerleme
  const speed = Math.min(MAX_SPEED, BASE_SPEED + (current.distance / 90));
  const movedZ = speed * dt;
  const distance = current.distance + movedZ;

  let ball = { ...current.ball };
  ball.z += movedZ;
  ball.x += ball.vx * dt;
  ball.rollAngle += (speed / BALL_RADIUS) * dt;

  // Topun bulunduğu platformu bul
  let activeTrack = null;
  for (const track of current.tracks) {
    if (ball.z >= track.z - 2 && ball.z <= track.z + track.length + 2) {
      activeTrack = track;
      break;
    }
  }

  let isGrounded = false;
  if (activeTrack) {
    const halfW = activeTrack.width / 2;
    const onPlatformX = Math.abs(ball.x - activeTrack.x) <= halfW + 0.1;

    if (onPlatformX) {
      const surfaceY = activeTrack.y + BALL_RADIUS;
      if (ball.y <= surfaceY + 0.15 && ball.y >= surfaceY - 0.5) {
        ball.y = surfaceY;
        ball.vy = 0;
        isGrounded = true;
      }
    }
  }

  // Yerçekimi (boşluktaysa düşer)
  if (!isGrounded) {
    ball.vy -= GRAVITY * dt;
    ball.y += ball.vy * dt;
  }
  ball.isGrounded = isGrounded;

  // Uçuruma Düşme Kontrolü
  let isGameOver = false;
  if (ball.y < -12) {
    isGameOver = true;
  }

  // Yeni Platform Üretimi (Sonsuz Yol)
  let tracks = [...current.tracks];
  let nextTrackZ = current.nextTrackZ;
  let nextTrackX = current.nextTrackX;

  while (nextTrackZ < ball.z + 140) {
    let rnd;
    [seed, rnd] = pseudoRandom(seed);
    const xOffset = (rnd - 0.5) * 3.5;
    nextTrackX = Math.max(-6, Math.min(6, nextTrackX + xOffset));

    [seed, rnd] = pseudoRandom(seed);
    const width = 4.0 + rnd * 2.0;
    const length = 26 + rnd * 12;

    // Platform üzerine engel ve elmas üret
    const obstacles = [];
    const gems = [];

    // Engel üretimi (Kırmızı Piramit / Küp)
    [seed, rnd] = pseudoRandom(seed);
    if (rnd > 0.25) {
      const obsCount = Math.floor(rnd * 2) + 1;
      for (let oi = 0; oi < obsCount; oi++) {
        [seed, rnd] = pseudoRandom(seed);
        const ox = nextTrackX + (rnd - 0.5) * (width - 1.2);
        obstacles.push({
          id: nextId++,
          x: ox,
          y: BALL_RADIUS,
          z: nextTrackZ + 8 + oi * 10,
          radius: 0.55
        });
      }
    }

    // Elmas üretimi (Mavi / Prizma)
    [seed, rnd] = pseudoRandom(seed);
    if (rnd > 0.35) {
      const gx = nextTrackX + (rnd - 0.5) * (width - 1.6);
      gems.push({
        id: nextId++,
        x: gx,
        y: BALL_RADIUS + 0.4,
        z: nextTrackZ + 15
      });
    }

    tracks.push({
      id: nextId++,
      x: nextTrackX,
      y: 0,
      z: nextTrackZ,
      width,
      length,
      obstacles,
      gems
    });

    nextTrackZ += length + 0.5; // neredeyse kesintisiz veya küçük geçişler
  }

  // Arkada kalan eski platformları temizle
  tracks = tracks.filter(t => (t.z + t.length) > (ball.z - 25));

  // Engel ve Elmas Çarpışma Kontrolleri
  let collectedGems = 0;
  tracks = tracks.map(track => {
    // Engeller
    for (const obs of track.obstacles) {
      const dist = Math.hypot(ball.x - obs.x, ball.y - obs.y, ball.z - obs.z);
      if (dist < (BALL_RADIUS + obs.radius)) {
        isGameOver = true;
        break;
      }
    }

    // Elmaslar
    const gems = track.gems.filter(gem => {
      const dist = Math.hypot(ball.x - gem.x, ball.y - gem.y, ball.z - gem.z);
      if (dist < 1.1) {
        collectedGems += 1;
        return false;
      }
      return true;
    });
    return gems.length === track.gems.length ? track : { ...track, gems };
  });

  const newGems = current.gems + collectedGems;
  const newScore = Math.floor(distance) + newGems * 10;

  return {
    ...current,
    status: isGameOver ? 'over' : 'running',
    seed,
    distance,
    score: newScore,
    gems: newGems,
    speed,
    ball,
    tracks,
    nextTrackZ,
    nextTrackX,
    nextId
  };
}
