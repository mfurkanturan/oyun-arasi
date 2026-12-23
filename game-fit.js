// Oyun panelini ekrana sığdırır. Tahta boyunu çerçevenin genişliğinden alır; burada o genişlik (--fs-fit-w), paneldeki
// her şey görünür yüksekliğe sığacak şekilde hesaplanır. Aynı hesap iki yerde kullanılır:
//   sayfa içinde   başlığın altında kalan yükseklik (telefonda kapalı; orada sayfa kayar)
//   tam ekranda    panelin kendisi (game-fullscreen.js)
const MAX_WIDTH = 1600;
const MIN_WIDTH = 120;
const MIN_WIDTH_INLINE = 300;
const BOTTOM_GAP = 14;

export function createFit(panel, { fit: selector = '.board-frame' } = {}) {
  const roomy = matchMedia('(min-width: 761px) and (min-height: 560px)');
  const target = () => panel.querySelector(selector);
  let fullscreen = false;
  let fitWidth = 0;
  let frame = 0;
  let stableKey = '';
  let onHidden = null;

  const enabled = () => fullscreen || roomy.matches;

  function room() {
    const style = getComputedStyle(panel);
    const vertical = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const height = fullscreen ? panel.clientHeight : window.innerHeight - (panel.getBoundingClientRect().top + window.scrollY) - BOTTOM_GAP;
    return {
      width: panel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      height: height - vertical,
      gap: parseFloat(style.rowGap) || 0
    };
  }

  const keyOf = ({ width, height }, element) => `${Math.round(width)}x${Math.round(height)}:${Math.round(element.getBoundingClientRect().height)}`;

  // Tahta yüksekliği genişlikle (yaklaşık) doğrusal değişir: iki ölçüm varsa eğimle (sekant), yoksa oranla yaklaşılır.
  // Tahta bir üst ya da alt sınıra takılırsa birkaç adım denenir; sonunda sığan en geniş değer seçilir.
  function run() {
    frame = 0;
    const element = target();
    if (!enabled() || !element) return;
    element.setAttribute('data-fs-fit', '');
    panel.classList.add('is-fitted');
    const available = room();
    const minWidth = fullscreen ? MIN_WIDTH : MIN_WIDTH_INLINE;
    const maxWidth = Math.max(minWidth, Math.min(available.width, MAX_WIDTH));
    const clampWidth = value => Math.min(maxWidth, Math.max(minWidth, value));
    const flowChildren = [...panel.children].filter(child => {
      const position = getComputedStyle(child).position;
      return child.getClientRects().length && position !== 'absolute' && position !== 'fixed';
    });
    // Sütun düzeninde yükseklikler toplanır; bir oyun tam ekranı ızgaraya çevirdiyse (yan yana düzen) kapladığı alan ölçülür.
    const grid = getComputedStyle(panel).display === 'grid';
    const contentHeight = () => {
      if (grid) {
        const rects = flowChildren.map(child => child.getBoundingClientRect());
        return Math.max(...rects.map(rect => rect.bottom)) - Math.min(...rects.map(rect => rect.top));
      }
      return flowChildren.reduce((sum, child) => sum + child.getBoundingClientRect().height, 0) + available.gap * Math.max(0, flowChildren.length - 1);
    };
    // Tahtasını JS ile ölçen oyunlar (Mahjong, Soliter, Araba, 3B oyunlar) bu olayı dinleyip hemen yeniden ölçer;
    // böylece her deneme aynı karede doğru yüksekliği verir.
    const apply = value => {
      panel.style.setProperty('--fs-fit-w', `${Math.floor(value)}px`);
      window.dispatchEvent(new CustomEvent('game:fullscreenfit', { detail: { width: Math.floor(value) } }));
    };
    const measure = () => ({ height: element.getBoundingClientRect().height, excess: contentHeight() - available.height });
    let last = null;
    const slopeAt = (w, h) => (last && Math.abs(last.width - w) > 0.5 && Math.abs(last.height - h) >= 0.5 ? (h - last.height) / (w - last.width) : 0);

    let width = clampWidth(fitWidth || maxWidth);
    apply(width);
    let { height, excess } = measure();
    let bestFit = excess <= 1 ? { width, excess } : null;
    let probe = null;
    for (let i = 0; i < 14; i += 1) {
      if (Math.abs(excess) <= 1 || height <= 0) break;
      if (excess < 0 && width >= maxWidth) break;
      const slope = slopeAt(width, height);
      let next;
      if (probe) next = width * 0.75;
      else if (slope > 0) next = width - excess / slope;
      else next = width * Math.max(0.3, (height - excess) / height);
      next = clampWidth(next);
      if (excess > 0 && next > width - 1) next = Math.max(minWidth, width - 1);
      if (Math.abs(next - width) < 0.5) break;
      const before = { width, height, excess };
      last = { width, height };
      width = next;
      apply(width);
      ({ height, excess } = measure());
      if (Math.abs(height - before.height) >= 0.5) {
        if (excess <= 1 && (!bestFit || width > bestFit.width)) bestFit = { width, excess };
        probe = null;
        continue;
      }
      // Tepki yok: tahta bir sınıra takıldı. Boşluk varsa daha genişte kalmanın anlamı yok, geri dön.
      if (before.excess < 0) {
        width = before.width;
        apply(width);
        ({ height, excess } = measure());
        break;
      }
      // Taşma varsa sınırın altına inmek için birkaç adım daha daralt; hiç tepki yoksa son tepki veren genişliğe dön.
      probe ||= { width: before.width, steps: 0 };
      probe.steps += 1;
      if (probe.steps > 5 || width <= minWidth) {
        width = probe.width;
        apply(width);
        ({ height, excess } = measure());
        break;
      }
    }
    // Döngü taşarak bittiyse doğrulanmış ve sığan en geniş değere dön.
    if (excess > 1 && bestFit) { width = bestFit.width; excess = bestFit.excess; apply(width); }
    fitWidth = width;
    // Son çare: hiçbir genişlik sığdıramıyorsa içerik kesilmesin, tam ekrandaki panel kaydırılabilir olsun.
    panel.classList.toggle('fs-overflow', fullscreen && excess > 1);
    stableKey = keyOf(available, element);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    fitWidth = 0;
    stableKey = '';
    panel.classList.remove('is-fitted', 'fs-overflow');
    panel.style.removeProperty('--fs-fit-w');
    target()?.removeAttribute('data-fs-fit');
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(run);
  }

  // Ekran ya da oyunun kendisi köklü değişti: önceki genişliği unut, baştan hesapla.
  function refresh() {
    clear();
    run();
  }

  // Kendi genişlik değişikliğimizin tetiklediği gözlemler yok sayılır; yalnızca ekran ya da içerik değişince sığdırılır.
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    const element = target();
    if (!enabled() || !element) return;
    if (!panel.getClientRects().length) { onHidden?.(); return; }
    if (keyOf(room(), element) !== stableKey) schedule();
  }) : null;
  observer?.observe(panel);
  if (target()) observer?.observe(target());

  roomy.addEventListener('change', () => { if (!fullscreen) refresh(); });
  window.addEventListener('resize', schedule);
  window.addEventListener('game:layoutchange', refresh);

  return {
    refresh,
    schedule,
    setFullscreen(active, hidden = null) {
      fullscreen = active;
      onHidden = hidden;
      refresh();
    }
  };
}
