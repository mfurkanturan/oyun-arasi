// Her oyunun en iyi sonuçları. Bu cihazdaki kayıtlar okunur; giriş yapılmışsa profildeki (tüm cihazlardan
// birleşik) istatistiklerle birleştirilir ve en iyi değer alınır. Sayfayı profile.js çizer.

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const byLevel = records => ({
  easy: { bestMs: records?.easy ?? null },
  medium: { bestMs: records?.medium ?? null },
  hard: { bestMs: records?.hard ?? null }
});

// Her oyunun yerel kaydı, profildeki gameStats ile aynı biçime çevrilir.
const LOCAL = {
  harfane: () => {
    const stats = read('harfane-state-v2-statistics')?.daily;
    const series = read('harfane-state-v2-series-progress');
    return { daily: stats || {}, sefer: series ? { level: series.level, best: series.best, completedRuns: series.completedRuns } : {} };
  },
  '2048': () => ({ bestScore: read('oyunarasi-2048-v1')?.best ?? 0 }),
  'mayin-tarlasi': () => byLevel(read('oyunarasi-mayin-tarlasi-v1')?.records),
  hafiza: () => {
    const records = read('oyunarasi-hafiza-v1')?.records || {};
    return { classic: records[8] || {}, expanded: records[18] || {} };
  },
  xox: () => {
    const scores = read('oyunarasi-xox-v1')?.scores || {};
    const x = scores.X || 0; const o = scores.O || 0; const draws = scores.draws || 0;
    return { rounds: x + o + draws, xWins: x, oWins: o, draws };
  },
  sudoku: () => byLevel(read('oyunarasi-sudoku-v1')?.records),
  sekil: () => ({ bestScore: read('oyunarasi-sekil-v1')?.game?.best ?? 0 }),
  'kelime-avi': () => byLevel(read('oyunarasi-kelime-avi-v1')?.records),
  'kelime-merdiveni': () => {
    const records = read('oyunarasi-kelime-merdiveni-v1')?.records || {};
    return { dailyWins: records.dailyWins || 0, bestStars: records.bestStars || 0, totalStars: records.totalStars || 0, seriesCompleted: records.seriesCompleted || 0 };
  },
  'balon-patlat': () => read('oyunarasi-balon-patlat-v1')?.records || {},
  tetris: () => read('oyunarasi-tetris-v1')?.records || {},
  soliter: () => {
    const records = read('oyunarasi-soliter-v1')?.records || {};
    return { wins: records.wins || 0, draw1: records[1] || {}, draw3: records[3] || {} };
  },
  mahjong: () => byLevel(read('oyunarasi-mahjong-v1')?.records),
  araba: () => read('oyunarasi-araba-v1')?.records || {},
  tavla: () => read('oyunarasi-tavla-v1')?.records || {},
  okey: () => read('oyunarasi-okey-v1')?.records || {},
  pisti: () => read('oyunarasi-pisti-v1')?.records || {},
  'dort-tas': () => read('oyunarasi-dort-tas-v1')?.records || {},
  'platform-macera': () => {
    const campaign = read('oyunarasi-platform-macera-v2')?.campaign || {};
    return { furthestLevel: campaign.furthestLevel || 0, completedLevels: campaign.completed?.length || 0,
      totalStars: Object.values(campaign.stars || {}).reduce((sum, stars) => sum + (Number(stars) || 0), 0),
      bestScore: Math.max(0, ...Object.values(campaign.bestScores || {}).filter(Number.isFinite)) };
  },
  parkur: () => read('oyunarasi-parkur-v1') || {},
  uzay: () => read('oyunarasi-uzay-v1') || {},
  'denge-topu': () => read('oyunarasi-denge-topu-v1') || {},
  'mini-golf': () => read('oyunarasi-mini-golf-v1') || {},
  'blok-kirici': () => read('oyunarasi-blok-kirici-v1') || {}
};

const time = value => {
  const seconds = Math.floor(value / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
const number = value => Number(value).toLocaleString('tr-TR');
const levelTimes = [['Kolay', 'easy.bestMs', time], ['Orta', 'medium.bestMs', time], ['Zor', 'hard.bestMs', time]];

// Gösterilecek alanlar: [etiket, yol, biçim]
const FIELDS = {
  harfane: [['Günlük oynanan', 'daily.played', number], ['Kazanma', 'daily.winRate', value => `%${value}`], ['Günlük seri', 'daily.streak', number], ['En iyi seri', 'daily.best', number], ['Sefer rekoru', 'sefer.best', value => `${value} / 70`]],
  '2048': [['En iyi skor', 'bestScore', number], ['Kazanılan oyun', 'wins', number]],
  'mayin-tarlasi': levelTimes,
  hafiza: [['Klasik süre', 'classic.bestMs', time], ['Klasik hamle', 'classic.bestMoves', number], ['Geniş süre', 'expanded.bestMs', time], ['Geniş hamle', 'expanded.bestMoves', number]],
  xox: [['Toplam tur', 'rounds', number], ['X galibiyeti', 'xWins', number], ['O galibiyeti', 'oWins', number], ['Beraberlik', 'draws', number]],
  sudoku: levelTimes,
  sekil: [['En iyi skor', 'bestScore', number]],
  'kelime-avi': levelTimes,
  'kelime-merdiveni': [['Günlük galibiyet', 'dailyWins', number], ['En iyi bulmaca', 'bestStars', value => `${number(value)} ★`], ['Toplam yıldız', 'totalStars', value => `${number(value)} ★`], ['Tamamlanan sefer', 'seriesCompleted', number]],
  'balon-patlat': [['En iyi skor', 'bestScore', number], ['En yüksek seviye', 'bestLevel', number], ['En çok doğru', 'bestCorrect', number], ['En uzun kombo', 'bestCombo', number], ['En iyi isabet', 'bestAccuracy', value => `%${number(value)}`]],
  tetris: [['En iyi skor', 'bestScore', number], ['En çok satır', 'bestLines', number]],
  soliter: [['Galibiyet', 'wins', number], ['1 kart süre', 'draw1.bestMs', time], ['3 kart süre', 'draw3.bestMs', time]],
  mahjong: levelTimes,
  araba: [['En iyi skor', 'bestScore', number], ['En uzun yol', 'bestDistance', value => `${number(value)} m`]],
  tavla: [['Maç galibiyeti', 'matchWins', number], ['Mars', 'marsWins', number], ['Zor bota karşı', 'hardWins', number]],
  okey: [['Maç galibiyeti', 'matchWins', number], ['El galibiyeti', 'roundWins', number], ['Zor bota karşı', 'hardWins', number]],
  pisti: [['Maç galibiyeti', 'matchWins', number], ['Pişti sayısı', 'pistiCount', number], ['En yüksek skor', 'bestScore', number]],
  'dort-tas': [['Toplam galibiyet', 'wins', number], ['Bot galibiyeti', 'botWins', number], ['Zor bot galibiyeti', 'hardWins', number], ['Aynı cihaz galibiyeti', 'localWins', number], ['Beraberlik', 'draws', number]],
  'platform-macera': [['En ileri bölüm', 'furthestLevel', value => `${number(value)} / 24`], ['Tamamlanan bölüm', 'completedLevels', number], ['Toplam yıldız', 'totalStars', value => `${number(value)} / 72`], ['En iyi skor', 'bestScore', number]],
  parkur: [['En iyi skor', 'bestScore', number], ['En uzun yol', 'bestDistance', value => `${number(value)} m`]],
  uzay: [['En iyi skor', 'bestScore', number], ['En yüksek dalga', 'bestWave', number]],
  'denge-topu': [['En iyi skor', 'bestScore', number], ['En uzun yol', 'bestDistance', value => `${number(value)} m`]],
  'mini-golf': [['En az vuruş', 'bestStrokes', number]],
  'blok-kirici': [['En iyi skor', 'bestScore', number]]
};

// Süre, hamle ve vuruşta küçük olan, diğer her şeyde büyük olan değer daha iyidir.
function best(a, b, key = '') {
  if (a && typeof a === 'object' && !Array.isArray(a)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b && typeof b === 'object' ? b : {})]);
    return Object.fromEntries([...keys].map(name => [name, best(a[name], b?.[name], name)]));
  }
  if (b && typeof b === 'object' && !Array.isArray(b)) return best(b, a, key);
  const valid = [a, b].filter(value => Number.isFinite(value));
  if (!valid.length) return a ?? b ?? null;
  return /(Ms|Moves|Strokes)$/.test(key) ? Math.min(...valid) : Math.max(...valid);
}

const pick = (object, path) => path.split('.').reduce((value, part) => value?.[part], object);
const meaningful = value => Number.isFinite(value) && value > 0;
// Hiç oynamamış birinde de 1 olan alanlar: tek başına "rekor var" saydırmaz.
const STARTS_AT_ONE = new Set(['bestWave', 'furthestLevel']);
const isRecord = row => meaningful(row.value) && !(STARTS_AT_ONE.has(row.path) && row.value === 1);

function statsFor(id, profileStats) {
  const merged = best(LOCAL[id]?.() || {}, profileStats?.[id] || {});
  if (id === 'harfane' && merged.daily) {
    const { played, wins } = merged.daily;
    merged.daily.winRate = played > 0 ? Math.round(((wins || 0) / played) * 100) : null;
  }
  return merged;
}

// Bir oyunun rekor satırları: { rows: [{ label, text }], hasAny }.
export function recordsFor(id, profileStats = null) {
  const stats = statsFor(id, profileStats);
  const rows = (FIELDS[id] || []).map(([label, path, format]) => ({ label, path, format, value: pick(stats, path) }));
  return {
    hasAny: rows.some(isRecord),
    rows: rows.map(({ label, format, value }) => ({ label, text: meaningful(value) ? format(value) : '—' }))
  };
}
