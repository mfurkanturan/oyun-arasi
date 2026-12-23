// Klasik Okey — pure rules and bot decisions. Tile ids are stable physical pieces (0–105).
export const COLORS = Object.freeze(['kırmızı', 'mavi', 'sarı', 'siyah']);
export const MATCH_TARGET = 5;

export function createSet() {
  return [0, 1, 2, 3].flatMap(color => Array.from({ length: 13 }, (_, number) =>
    [0, 1].map(copy => ({ id: color * 26 + number * 2 + copy, color, number: number + 1, fake: false }))
  ).flat()).concat([
    { id: 104, color: null, number: null, fake: true },
    { id: 105, color: null, number: null, fake: true }
  ]);
}

export function nextFace(indicator) {
  return { color: indicator.color, number: indicator.number === 13 ? 1 : indicator.number + 1 };
}

const faceKey = tile => tile.fake ? 'fake' : `${tile.color}:${tile.number}`;
const effectiveFace = (tile, jokerFace) => tile.fake ? jokerFace : { color: tile.color, number: tile.number };
const isWild = (tile, jokerFace) => !tile.fake && tile.color === jokerFace.color && tile.number === jokerFace.number;

function validSetFast(tiles) {
  if (tiles.length < 3 || tiles.length > 4) return false;
  let natNum = -1;
  let colorMask = 0;
  let natCount = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const t = tiles[i];
    if (t.wild) continue;
    if (natNum === -1) natNum = t.number;
    else if (t.number !== natNum) return false;
    const cBit = 1 << t.color;
    if (colorMask & cBit) return false;
    colorMask |= cBit;
    natCount += 1;
  }
  return natCount + (tiles.length - natCount) <= 4;
}

function validRunFast(tiles) {
  if (tiles.length < 3 || tiles.length > 13) return false;
  let natColor = -1;
  let numMask = 0;
  let natCount = 0;
  let minNum = 14;
  let maxNum = 0;
  let hasOne = false;
  for (let i = 0; i < tiles.length; i += 1) {
    const t = tiles[i];
    if (t.wild) continue;
    if (natColor === -1) natColor = t.color;
    else if (t.color !== natColor) return false;
    const n = t.number;
    if (n === 1) hasOne = true;
    if (n < minNum) minNum = n;
    if (n > maxNum) maxNum = n;
    const nBit = 1 << n;
    if (numMask & nBit) return false;
    numMask |= nBit;
    natCount += 1;
  }
  if (natCount === 0) return true;
  const len = tiles.length;
  const minStart = Math.max(1, maxNum - len + 1);
  const maxStart = Math.min(minNum, 14 - len);
  for (let s = minStart; s <= maxStart; s += 1) {
    let mask = 0;
    for (let j = 0; j < len; j += 1) mask |= (1 << (s + j));
    if ((numMask & mask) === numMask) return true;
  }
  if (hasOne) {
    const s = 15 - len;
    if (s >= 1 && s <= 13) {
      let mask = 1 << 1;
      for (let j = 0; j < len - 1; j += 1) mask |= (1 << (s + j));
      if ((numMask & mask) === numMask) return true;
    }
  }
  return false;
}

function fastGroupType(tiles) {
  if (validSetFast(tiles)) return 'set';
  if (validRunFast(tiles)) return 'run';
  return null;
}

function maskGroups(hand, jokerFace, minSize = 3) {
  const norm = hand.map(tile => ({
    id: tile.id,
    color: tile.fake ? jokerFace.color : tile.color,
    number: tile.fake ? jokerFace.number : tile.number,
    wild: !tile.fake && tile.color === jokerFace.color && tile.number === jokerFace.number
  }));
  const candidates = Array.from({ length: hand.length }, () => []);
  const limit = 1 << hand.length;
  const buf = [];
  for (let mask = 1; mask < limit; mask += 1) {
    const size = popcount(mask);
    if (size < minSize || size > 13) continue;
    buf.length = 0;
    for (let i = 0; i < norm.length; i += 1) {
      if (mask & (1 << i)) buf.push(norm[i]);
    }
    const type = fastGroupType(buf);
    if (type) {
      for (let i = 0; i < norm.length; i += 1) {
        if (mask & (1 << i)) candidates[i].push({ mask, type });
      }
    }
  }
  return candidates;
}

const popcount = value => { let n = value; n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

function solveMelds(hand, jokerFace) {
  if (!hand.length) return { count: 0, groups: [] };
  const groups = maskGroups(hand, jokerFace);
  const memo = new Map([[0, { count: 0, groups: [] }]]);
  const full = (1 << hand.length) - 1;
  const solve = mask => {
    if (memo.has(mask)) return memo.get(mask);
    const first = 1 << trailingIndex(mask);
    const skipped = solve(mask ^ first);
    let best = { count: skipped.count, groups: skipped.groups };
    for (const candidate of groups[trailingIndex(mask)]) {
      if ((candidate.mask & first) === 0 || (candidate.mask & mask) !== candidate.mask) continue;
      const tail = solve(mask ^ candidate.mask);
      const total = popcount(candidate.mask) + tail.count;
      if (total > best.count) {
        best = { count: total, groups: [{ type: candidate.type, tiles: indexes(candidate.mask, hand) }, ...tail.groups] };
      }
    }
    memo.set(mask, best);
    return best;
  };
  return solve(full);
}

function trailingIndex(mask) { let i = 0; while ((mask & (1 << i)) === 0) i += 1; return i; }
function indexes(mask, hand) { return hand.filter((_, i) => mask & (1 << i)); }

function pairFace(tile, jokerFace) { return tile.fake ? `${jokerFace.color}:${jokerFace.number}` : faceKey(tile); }

function isSevenPairs(hand, jokerFace) {
  if (hand.length !== 14) return false;
  const wilds = hand.filter(tile => isWild(tile, jokerFace)).length;
  const faces = new Map();
  for (const tile of hand) {
    if (isWild(tile, jokerFace)) continue;
    const key = pairFace(tile, jokerFace);
    faces.set(key, (faces.get(key) || 0) + 1);
  }
  let pairs = 0;
  let singles = 0;
  for (const count of faces.values()) { pairs += Math.floor(count / 2); singles += count % 2; }
  if (wilds < singles) return false;
  return pairs + singles + Math.floor((wilds - singles) / 2) >= 7;
}

export function bestArrangement(hand, indicator) {
  if (!Array.isArray(hand) || !indicator) return { covered: 0, groups: [], sevenPairs: false };
  const jokerFace = nextFace(indicator);
  const result = solveMelds(hand, jokerFace);
  return { covered: result.count, groups: result.groups, sevenPairs: isSevenPairs(hand, jokerFace) };
}

export function canFinish(hand, indicator) {
  if (!Array.isArray(hand) || hand.length !== 14 || !indicator) return false;
  const arrangement = bestArrangement(hand, indicator);
  return arrangement.covered === 14 || arrangement.sevenPairs;
}

export function sortHand(hand, indicator, mode = 'series') {
  const jokerFace = nextFace(indicator);
  const faceOrder = tile => {
    if (isWild(tile, jokerFace)) return 1000;
    const face = effectiveFace(tile, jokerFace);
    return mode === 'pairs' ? face.number * 5 + face.color : face.color * 20 + face.number;
  };
  return [...hand].sort((a, b) => mode === 'pairs'
    ? faceOrder(a) - faceOrder(b) || a.id - b.id
    : faceOrder(a) - faceOrder(b) || a.id - b.id);
}

// Istakada taşı istenen yuvaya koyar ve yeni yerleşimi döndürür (layout: taş kimliği → yuva; cols: bir sıradaki yuva sayısı).
// Yuva doluysa aynı sıradaki taşlar en yakın boşluğa doğru kayar; taş aynı sıradan geliyorsa boşalttığı yere doğru.
// Sırada hiç boşluk yoksa iki taş yer değiştirir.
export function moveOnRack(layout, tileId, target, cols) {
  const from = layout[tileId];
  const next = { ...layout, [tileId]: target };
  const at = new Map(Object.entries(layout).filter(([id]) => Number(id) !== Number(tileId)).map(([id, slot]) => [slot, id]));
  if (from === target || !at.has(target)) return next;
  const rowStart = Math.floor(target / cols) * cols;
  const inRow = slot => slot >= rowStart && slot < rowStart + cols;
  const gap = direction => {
    let slot = target;
    while (inRow(slot) && at.has(slot)) slot += direction;
    return inRow(slot) ? slot : null;
  };
  const order = Number.isInteger(from) && inRow(from) && from < target ? [-1, 1] : [1, -1];
  for (const direction of order) {
    const empty = gap(direction);
    if (empty === null) continue;
    for (let slot = target; slot !== empty; slot += direction) next[at.get(slot)] = slot + direction;
    return next;
  }
  if (Number.isInteger(from)) next[at.get(target)] = from;
  return next;
}

function shuffledSet(random) {
  const tiles = createSet();
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

export function canClaimIndicator(state, player = 0) {
  if (!state || state.indicatorClaimed || !state.indicator || !Array.isArray(state.hands?.[player])) return false;
  const totalDiscards = state.discards.reduce((sum, pile) => sum + pile.length, 0);
  if (totalDiscards > (state.dealer === player ? 0 : 1)) return false;
  const ind = state.indicator;
  return state.hands[player].some(tile => !tile.fake && tile.color === ind.color && tile.number === ind.number);
}

export function declareIndicator(state, player = 0) {
  if (!canClaimIndicator(state, player)) return state;
  const next = clone(state);
  next.indicatorClaimed = true;
  next.indicatorClaimer = player;
  next.wins[player] += 1;
  next.lastAction = { type: 'indicator', player };
  if (next.wins[player] >= next.target) {
    next.phase = 'match-over';
    next.matchWinner = player;
  }
  return next;
}

export function createRound(random = Math.random, dealer = 0) {
  const wall = shuffledSet(random);
  // Gösterge sahte okey olamaz (okey yüzü belirsiz kalırdı): sondan ilk gerçek taş gösterge olur.
  let indicatorAt = wall.length - 1;
  while (wall[indicatorAt].fake) indicatorAt -= 1;
  const [indicator] = wall.splice(indicatorAt, 1);
  const hands = [[], [], [], []];
  // Dealer seat gets 15; each other seat gets 14. Dealer makes the first discard.
  for (let round = 0; round < 15; round += 1) {
    for (let offset = 0; offset < 4; offset += 1) {
      const seat = (dealer + offset) % 4;
      if (round < (offset === 0 ? 15 : 14)) hands[seat].push(wall.pop());
    }
  }
  return {
    v: 1, phase: 'discard', dealer, turn: dealer, indicator, joker: nextFace(indicator),
    wall, hands, discards: [[], [], [], []], wins: [0, 0, 0, 0], roundWinner: null,
    matchWinner: null, target: MATCH_TARGET, rounds: 0, lastAction: null,
    indicatorClaimed: false, indicatorClaimer: null, finishType: null
  };
}

function clone(state) {
  return { ...state, indicator: { ...state.indicator }, joker: { ...state.joker },
    wall: [...state.wall], hands: state.hands.map(hand => [...hand]), discards: state.discards.map(pile => [...pile]),
    wins: [...state.wins], lastAction: state.lastAction ? { ...state.lastAction } : null,
    indicatorClaimed: Boolean(state.indicatorClaimed), indicatorClaimer: state.indicatorClaimer ?? null,
    finishType: state.finishType ?? null };
}

export function drawFromWall(state, player = state.turn) {
  if (state.phase !== 'draw' || player !== state.turn || state.wall.length === 0) return state;
  const next = clone(state);
  next.hands[player].push(next.wall.pop());
  next.phase = 'discard';
  next.lastAction = { type: 'draw-wall', player };
  return next;
}

export function drawDiscard(state, player = state.turn) {
  if (state.phase !== 'draw' || player !== state.turn) return state;
  const previous = (player + 3) % 4;
  if (!state.discards[previous].length) return state;
  const next = clone(state);
  next.hands[player].push(next.discards[previous].pop());
  next.phase = 'discard';
  next.lastAction = { type: 'draw-discard', player };
  return next;
}

export function discardTile(state, player, tileId) {
  if (state.phase !== 'discard' || player !== state.turn) return state;
  const index = state.hands[player].findIndex(tile => tile.id === tileId);
  if (index < 0 || state.hands[player].length !== 15) return state;
  const next = clone(state);
  const [tile] = next.hands[player].splice(index, 1);
  next.discards[player].push(tile);
  next.lastAction = { type: 'discard', player, tileId };
  if (canFinish(next.hands[player], next.indicator)) {
    next.phase = 'round-over';
    next.roundWinner = player;
    const wildDiscard = isWild(tile, next.joker);
    const sevenPairs = isSevenPairs(next.hands[player], next.joker);
    let finishType = 'normal';
    let winCount = 1;
    if (wildDiscard && sevenPairs) {
      finishType = 'okey-pairs';
      winCount = 4;
    } else if (wildDiscard) {
      finishType = 'okey';
      winCount = 2;
    } else if (sevenPairs) {
      finishType = 'pairs';
      winCount = 2;
    }
    next.finishType = finishType;
    next.wins[player] += winCount;
    next.rounds += 1;
    if (next.wins[player] >= next.target) { next.phase = 'match-over'; next.matchWinner = player; }
  } else if (!next.wall.length) {
    next.phase = 'round-over';
    next.rounds += 1;
  } else {
    next.phase = 'draw';
    next.turn = (player + 1) % 4;
  }
  return next;
}

export function nextRound(state, random = Math.random) {
  if (!['round-over', 'match-over'].includes(state.phase) || state.phase === 'match-over') return state;
  const next = createRound(random, (state.dealer + 1) % 4);
  next.wins = [...state.wins];
  next.rounds = state.rounds;
  next.target = state.target;
  return next;
}

function scoreDiscard(hand, indicator, removeIndex) {
  const remainder = hand.filter((_, i) => i !== removeIndex);
  const result = bestArrangement(remainder, indicator);
  return result.sevenPairs ? 14 : result.covered;
}

export function chooseBotDiscard(hand, indicator, level = 'medium', random = Math.random, seenDiscards = []) {
  if (!hand.length) return null;
  if (level === 'easy') return hand[Math.floor(random() * hand.length)].id;
  const seenFaces = new Map();
  for (const tile of seenDiscards) {
    const key = faceKey(tile);
    seenFaces.set(key, (seenFaces.get(key) || 0) + 1);
  }
  const scoreCache = new Map();
  const scored = hand.map((tile, index) => {
    const key = faceKey(tile);
    let score = scoreCache.get(key);
    if (score === undefined) {
      score = scoreDiscard(hand, indicator, index);
      scoreCache.set(key, score);
    }
    return {
      id: tile.id,
      score,
      knownCopies: level === 'hard' ? seenFaces.get(key) || 0 : 0,
      noise: random()
    };
  });
  scored.sort((a, b) => b.score - a.score || b.knownCopies - a.knownCopies || a.noise - b.noise);
  if (level === 'medium' && random() < 0.2 && scored.length > 1) return scored[1].id;
  return scored[0].id;
}

export function botTurn(state, level = 'medium', random = Math.random) {
  if (state.turn === 0) return state;
  const player = state.turn;
  let current = state;
  if (canClaimIndicator(current, player)) {
    current = declareIndicator(current, player);
    if (current.phase === 'match-over') return current;
  }
  if (current.phase === 'discard') {
    return discardTile(current, player, chooseBotDiscard(current.hands[player], current.indicator, level, random, current.discards.flat()));
  }
  if (current.phase !== 'draw') return current;
  const top = current.discards[(player + 3) % 4].at(-1);
  let next = current;
  if (top && level !== 'easy') {
    const withDiscard = [...current.hands[player], top];
    const discardScore = bestArrangement(withDiscard, current.indicator).covered;
    const currentScore = bestArrangement(current.hands[player], current.indicator).covered;
    if (discardScore >= currentScore + 3) next = drawDiscard(current, player);
  }
  if (next === current) next = drawFromWall(current, player);
  if (next.phase !== 'discard') return { ...clone(current), phase: 'round-over', rounds: current.rounds + 1, lastAction: { type: 'wall-empty' } };
  return discardTile(next, player, chooseBotDiscard(next.hands[player], next.indicator, level, random, next.discards.flat()));
}

export function isValidRound(state) {
  if (!state || state.v !== 1 || !['draw', 'discard', 'round-over', 'match-over'].includes(state.phase)) return false;
  if (!Array.isArray(state.hands) || state.hands.length !== 4 || !Array.isArray(state.discards) || state.discards.length !== 4) return false;
  if (!Array.isArray(state.wall) || !Array.isArray(state.wins) || state.wins.length !== 4 || !Number.isInteger(state.turn) || state.turn < 0 || state.turn > 3) return false;
  const all = [state.indicator, ...state.wall, ...state.hands.flat(), ...state.discards.flat()];
  return all.length === 106 && new Set(all.map(tile => tile.id)).size === 106 && all.every(tile => Number.isInteger(tile.id) && tile.id >= 0 && tile.id <= 105)
    && (state.phase !== 'discard' || state.hands[state.turn].length === 15)
    && (state.phase !== 'draw' || state.hands[state.turn].length === 14);
}
