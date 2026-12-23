// Tam ekran: düğme, F ve Esc tuşları, geri tuşu, yön ipucu ve ekranın açık kalması.
// Görünüm her zaman bizim sabit konumlu yerleşimimizle yapılır (panel.is-fullscreen). Tarayıcı tam ekranı
// destekleniyorsa ek olarak <html> üzerinde istenir; böylece adres çubuğu gizlenir ama panel dışındaki pencereler
// (sonuç penceresi, bildirim) de görünmeye devam eder. Desteklenmiyorsa (iPhone) aynı yerleşim yedek mod olarak
// açılır ve geri tuşu tam ekrandan çıkar. Tahtanın boyunu game-fit.js hesaplar.
export const FULLSCREEN_OPTIONS = {
  tavla: { orientation: 'landscape' },
  okey: { orientation: 'landscape' },
  pisti: { orientation: 'landscape' },
  'dort-tas': { orientation: 'landscape' },
  harfane: { key: false },
  'mayin-tarlasi': { key: false },
  'platform-macera': { orientation: 'landscape' },
  tetris: { orientation: 'portrait' },
  araba: { orientation: 'portrait' },
  'balon-patlat': { orientation: 'portrait' },
  parkur: { orientation: 'portrait' },
  uzay: { orientation: 'portrait' },
  'denge-topu': { orientation: 'portrait' },
  'mini-golf': { orientation: 'portrait' },
  'blok-kirici': { orientation: 'portrait' }
};
const FULLSCREEN_ICONS = {
  enter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path d="M8 8 3 3m13 5 5-5M8 16l-5 5m13-5 5 5"/></svg>',
  exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/><path d="M3 3l5 5m13-5-5 5M3 21l5-5m13 5-5-5"/></svg>'
};

export function setupFullscreen(panel, button, fit, options = {}) {
  const settings = { key: true, orientation: null, ...options };
  const root = document.documentElement;
  const coarse = matchMedia('(pointer: coarse)');
  const portrait = matchMedia('(orientation: portrait)');
  let active = false;
  let native = false;
  let historyEntry = false;
  let wakeLock = null;
  let savedScroll = 0;
  let restoreUntil = 0;
  let previousRestoration = null;
  let hint = null;
  let hintDismissed = false;

  const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const typing = element => element instanceof HTMLElement && (element.isContentEditable || element.matches('input:not([type="button"], [type="checkbox"], [type="radio"], [type="range"]), textarea, select'));

  function updateButton() {
    button.innerHTML = active ? FULLSCREEN_ICONS.exit : FULLSCREEN_ICONS.enter;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Tam ekrandan çık' : 'Tam ekran');
    button.title = active ? 'Tam ekrandan çık (Esc)' : settings.key ? 'Tam ekran (F)' : 'Tam ekran';
  }

  function notify() {
    window.dispatchEvent(new CustomEvent('game:fullscreenchange', { detail: { active } }));
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  function updateHint() {
    const wrong = active && settings.orientation && coarse.matches && (settings.orientation === 'landscape') === portrait.matches;
    if (!wrong || hintDismissed) {
      if (hint) { hint.remove(); hint = null; }
      return;
    }
    if (hint) return;
    hint = document.createElement('div');
    hint.className = 'fs-rotate-hint';
    hint.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = settings.orientation === 'landscape' ? '↻ Daha rahat oynamak için telefonu yan çevir' : '↻ Daha rahat oynamak için telefonu dik tut';
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'İpucunu kapat');
    close.textContent = '✕';
    close.addEventListener('click', () => { hintDismissed = true; updateHint(); });
    hint.append(text, close);
    panel.append(hint);
    // İçeriği itmeyen, kendiliğinden kaybolan bir bildirim: 6 saniye sonra ya da ✕ ile kapanır.
    setTimeout(() => { if (hint) { hintDismissed = true; updateHint(); } }, 6000);
  }

  async function lockOrientation() {
    if (settings.orientation && native && coarse.matches) {
      try { await screen.orientation?.lock?.(settings.orientation); } catch { /* Kilit desteklenmiyorsa ipucu gösterilir. */ }
    }
    updateHint();
  }

  async function requestWakeLock() {
    if (!active || !navigator.wakeLock || (wakeLock && !wakeLock.released)) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch { wakeLock = null; }
  }

  async function enter() {
    if (active) return;
    active = true;
    savedScroll = window.scrollY;
    // Tarayıcı tam ekranı kullanıcı tıklamasının içinde, ilk await'ten önce istenmeli.
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    let pending = null;
    if (request && !nativeElement()) {
      try { pending = request.call(root, { navigationUI: 'hide' }); } catch { pending = null; }
    }
    root.classList.add('game-fs-open');
    panel.classList.add('is-fullscreen');
    panel.setAttribute('tabindex', '-1');
    updateButton();
    // Oyun tam ekrandayken paneli gizlerse (örneğin ana menüye dönüş) tam ekrandan çıkılır.
    fit.setFullscreen(true, () => exit());
    if (!panel.contains(document.activeElement) || document.activeElement === button) panel.focus({ preventScroll: true });
    notify();
    try { await pending; } catch { /* Yedek mod kullanılır. */ }
    if (!active) {
      // Tarayıcı tam ekranı açılırken vazgeçildiyse tarayıcı da tam ekranda kalmasın.
      if (pending && nativeElement()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
      return;
    }
    native = Boolean(nativeElement());
    if (!native) {
      // Geri tuşu tam ekrandan çıksın; tarayıcı çıkışta eski kaydırma konumunu kendi başına geri yüklemesin.
      if ('scrollRestoration' in history) { previousRestoration = history.scrollRestoration; history.scrollRestoration = 'manual'; }
      history.pushState({ ...(history.state || {}), gameFullscreen: true }, '');
      historyEntry = true;
    }
    lockOrientation();
    requestWakeLock();
  }

  function exit({ fromHistory = false } = {}) {
    if (!active) return;
    active = false;
    root.classList.remove('game-fs-open');
    panel.classList.remove('is-fullscreen');
    panel.removeAttribute('tabindex');
    fit.setFullscreen(false);
    hint?.remove();
    hint = null;
    wakeLock?.release?.().catch(() => {});
    wakeLock = null;
    try { screen.orientation?.unlock?.(); } catch { /* Kilit yoksa yapılacak bir şey yok. */ }
    if (nativeElement()) {
      const leave = document.exitFullscreen || document.webkitExitFullscreen;
      try { leave?.call(document)?.catch?.(() => {}); } catch { /* Zaten çıkılmış olabilir. */ }
    }
    native = false;
    if (historyEntry) {
      historyEntry = false;
      if (!fromHistory && history.state?.gameFullscreen) history.back();
    }
    // Tarayıcı tam ekrandan çıkış ve geçmişe dönüş kaydırmayı eşzamansız değiştirebilir; kısa süre konumu koru.
    restoreUntil = performance.now() + 600;
    restoreScroll();
    updateButton();
    button.focus({ preventScroll: true });
    notify();
  }

  function restoreScroll() {
    if (active || performance.now() > restoreUntil) return;
    window.scrollTo({ top: savedScroll, behavior: 'instant' });
    if (previousRestoration && !historyEntry) {
      requestAnimationFrame(() => { if (previousRestoration && !active) { history.scrollRestoration = previousRestoration; previousRestoration = null; } });
    }
  }

  button.addEventListener('click', event => {
    event.preventDefault();
    if (active) exit(); else enter();
  });
  const onNativeChange = () => {
    if (nativeElement()) { native = true; return; }
    if (active && native) exit();
    else restoreScroll();
  };
  document.addEventListener('fullscreenchange', onNativeChange);
  document.addEventListener('webkitfullscreenchange', onNativeChange);
  window.addEventListener('popstate', () => {
    if (active && historyEntry && !history.state?.gameFullscreen) { historyEntry = false; exit({ fromHistory: true }); }
    else { restoreScroll(); requestAnimationFrame(restoreScroll); }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active && !native) {
      event.preventDefault();
      event.stopImmediatePropagation();
      exit();
      return;
    }
    if (!settings.key || (event.key !== 'f' && event.key !== 'F') || event.repeat || event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (active) exit(); else enter();
  }, true);
  portrait.addEventListener?.('change', () => { updateHint(); fit.schedule(); });
  coarse.addEventListener?.('change', updateHint);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') requestWakeLock(); });
  updateButton();
}
