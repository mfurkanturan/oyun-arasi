// Oyun sayfalarının ortak çalışma yardımcıları: sabit adımlı döngü, ekran yönü, klavye koruması, azaltılmış
// hareket tercihi ve rekor kaydı (cihaz + bulut). Oyun kuralları burada durmaz; onlar logic.js dosyalarındadır.
import { syncGameOnAccountChange } from './cloud-sync.js?v=202612231807';

// 3B oyunlarda kamera +Z yönüne bakar; bu bakışta ekranın sağı dünyanın −X yönüdür.
// Oyuncudan gelen her sağ/sol girdisi dünyaya bu çarpanla çevrilir.
export const SCREEN_RIGHT = -1;

// Fizik, ekranın yenileme hızından bağımsız olarak hep aynı küçük adımlarla ilerler.
export function createFixedStep({ step = 1 / 120, maxFrame = 0.1 } = {}) {
  let left = 0;
  return {
    advance(seconds, update) {
      left += Math.min(Math.max(seconds, 0), maxFrame);
      let count = 0;
      while (left >= step - 1e-9) {
        update(step);
        left -= step;
        count += 1;
      }
      return count;
    }
  };
}

// 60 karede "her karede %rate yaklaş" yumuşatmasının kare hızından bağımsız karşılığı.
export const smoothing = (rate, seconds) => 1 - (1 - rate) ** (seconds * 60);

// Oyuncu arama kutusu gibi bir alana yazıyorsa oyun kısayolları devreye girmez.
export function isTyping(event) {
  return Boolean(event.target?.closest?.('input, textarea, select, [contenteditable="true"]'));
}

export const prefersReducedMotion = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// 3B oyunlarda aynı görünen parçalar (lazer, engel, top) tek geometri ve malzemeyi paylaşır. Her parça kendi
// kopyasını üretseydi sahneden çıkarmak yetmez, ekran kartı belleği oyun boyunca dolardı.
export function createShared() {
  const made = new Map();
  return (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key);
  };
}

const finite = value => typeof value === 'number' && Number.isFinite(value);

// İki rekor kaydının her alanda iyi olanını seçer. Bozuk ya da eksik alan yok sayılır.
export function mergeBest(defaults, a, b, lowerIsBetter = []) {
  return Object.fromEntries(Object.entries(defaults).map(([name, fallback]) => {
    const values = [a?.[name], b?.[name]].filter(finite);
    if (!values.length) return [name, fallback];
    return [name, lowerIsBetter.includes(name) ? Math.min(...values) : Math.max(...values, fallback ?? -Infinity)];
  }));
}

// Yalnızca rekor saklayan oyunların kaydı: cihazda localStorage, girişliyse hesapta.
export function createRecords({ gameId, defaults, lowerIsBetter = [], onChange, onStatus }) {
  const key = `oyunarasi-${gameId}-v1`;
  const merge = (a, b) => mergeBest(defaults, a, b, lowerIsBetter);
  let value = merge(null, null);
  try { value = merge(JSON.parse(localStorage.getItem(key)), null); } catch {}

  const persist = () => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { onStatus?.('Kayıt kullanılamıyor; bu oturumda oynamaya devam edebilirsin.'); }
  };
  const cloud = syncGameOnAccountChange(gameId, {
    read: () => value,
    write: incoming => { value = merge(value, incoming); persist(); onChange?.(value); },
    isValid: incoming => Boolean(incoming) && Object.keys(defaults).some(name => finite(incoming[name])),
    merge,
    getStats: current => Object.fromEntries(Object.entries(current).filter(([, item]) => finite(item))),
    onStatus
  });
  onChange?.(value);

  return {
    get value() { return value; },
    submit(result) {
      value = merge(value, result);
      persist();
      onChange?.(value);
      cloud.save(value);
      return value;
    }
  };
}
