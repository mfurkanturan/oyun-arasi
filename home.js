// Ana sayfa: "Bugün", "Devam et" ve "Arkadaşınla oyna" kartları, kategori şeridi ve oyun ızgarası.
import { DAILY_IDS, dailyLabel, dailyStatus } from './daily.js?v=202612231807';
import { setupSearch } from './home-search.js?v=202612231807';

const search = window.OyunArasiSearch;
const library = window.OyunArasiLibrary;
const games = window.OYUN_ARASI_GAMES;
const byId = new Map(games.map(game => [game.id, game]));
const $ = selector => document.querySelector(selector);
const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const image = (src, className) => Object.assign(document.createElement('img'), { src, className, alt: '' });

const grid = $('#library-grid');
const searchInput = $('#game-search');
const toast = $('#toast');

// ---- Üst kartlar -------------------------------------------------------------------------------

function gameRow(game, note) {
  const row = make('a', 'pick');
  row.href = game.href;
  const text = make('span', 'pick-text');
  text.append(make('strong', '', game.title), make('small', '', note));
  row.append(image(game.image, 'pick-art'), text);
  return row;
}

function renderDaily() {
  $('#daily-date').textContent = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  $('#daily-list').replaceChildren(...DAILY_IDS.map(id => {
    const status = dailyStatus(id);
    const row = gameRow(byId.get(id), dailyLabel(status));
    row.classList.toggle('is-done', status.done);
    if (status.streak > 0) row.append(make('span', 'pick-streak', `${status.streak} gün`));
    return row;
  }));
}

// Hiç oyun oynanmadıysa bu kart "5 dakikalık mola" çizimiyle Harfle'yi önerir (index.html'deki hâli).
const firstVisitCard = $('#continue-card').cloneNode(true);
function renderContinue() {
  const last = library.recent().map(entry => byId.get(entry.id)).find(Boolean);
  if (!last) { $('#continue-card').replaceWith(firstVisitCard); return; }
  const card = make('a', 'home-card card-continue');
  card.id = 'continue-card';
  card.href = last.href;
  const text = make('span', 'continue-text');
  text.append(make('span', 'card-kicker', 'Devam et'), make('strong', 'continue-title', last.title), make('span', 'continue-tagline', last.tagline), make('span', 'card-button', 'Oyna'));
  card.append(image(last.image, 'continue-art'), text);
  $('#continue-card').replaceWith(card);
}

$('#friends-list').append(...games.filter(game => game.friends).map(game => gameRow(game, game.friends)));

// ---- Oyun ızgarası -----------------------------------------------------------------------------

function renderTile(game) {
  const tile = make('a', ['tile', game.size].filter(Boolean).join(' '));
  tile.href = game.href;
  tile.dataset.id = game.id;
  tile.dataset.category = game.category;
  tile.dataset.friends = String(Boolean(game.friends));
  tile.dataset.search = search.textOf(game);
  const art = image(game.image, 'tile-art');
  art.loading = 'lazy';
  const favorite = make('span', 'tile-fav', '♥');
  favorite.setAttribute('aria-hidden', 'true');
  tile.append(art, make('span', game.plain ? 'tile-name' : 'sr-only', game.title), favorite);
  return tile;
}
const tiles = games.map(renderTile);
grid.append(...tiles);

const FILTERS = [
  { id: 'all', title: 'Tüm oyunlar' },
  ...window.OYUN_ARASI_CATEGORIES,
  { id: 'friends', title: 'Arkadaşınla' },
  { id: 'fav', title: 'Favorilerim' }
];
// Eski bağlantılar (yer imleri, arama motorları) yeni kategorilere gider.
const OLD_FILTERS = { logic: 'puzzle', number: 'puzzle', classic: 'table' };
let filter = 'all';

const chips = FILTERS.map(({ id, title }) => {
  const chip = make('button', 'chip', title);
  chip.type = 'button';
  chip.dataset.filter = id;
  chip.addEventListener('click', () => selectFilter(id));
  return chip;
});
$('#filters').append(...chips);

function updateGrid() {
  const query = searchInput.value.trim().toLocaleLowerCase('tr-TR');
  const favorites = new Set(library.favorites());
  let count = 0;
  for (const card of tiles) {
    const { id, category, friends } = card.dataset;
    const inFilter = filter === 'all' || (filter === 'fav' ? favorites.has(id) : filter === 'friends' ? friends === 'true' : category === filter);
    card.hidden = !inFilter || Boolean(query && !search.matches(card.dataset.search, query));
    card.classList.toggle('is-fav', favorites.has(id));
    if (!card.hidden) count += 1;
  }
  chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter)));
  grid.classList.toggle('is-filtered', filter !== 'all' || Boolean(query));
  grid.hidden = count === 0;
  const empty = $('#library-empty');
  empty.hidden = count > 0;
  empty.textContent = filter === 'fav' && !query
    ? 'Henüz favorin yok. Oyunun altındaki kalbe basınca burada görünür.'
    : 'Bu aramayla eşleşen oyun yok.';
  $('#library-count').textContent = `${count} oyun`;
}

function selectFilter(id) {
  filter = id;
  updateGrid();
}

// Az hareket tercihinde sayfa kayarak değil, doğrudan gider.
const glide = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
const showGrid = behavior => $('#tum-oyunlar').scrollIntoView({ behavior, block: 'start' });

setupSearch(searchInput, games, { onQuery: updateGrid, onSubmit: () => { updateGrid(); showGrid(glide()); } });

// ---- Davet -------------------------------------------------------------------------------------

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

$('#invite').addEventListener('click', async () => {
  const data = { title: 'Oyun Arası', text: 'Gel birlikte oynayalım!', url: new URL('./', location.href).href };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(data.url);
      showToast('Bağlantı kopyalandı, arkadaşına gönder.');
    }
  } catch (error) {
    // Paylaşım penceresini kapatmak hata değildir.
    if (error?.name !== 'AbortError') showToast('Bağlantı kopyalanamadı. Adresi tarayıcının adres çubuğundan alabilirsin.');
  }
});

// ---- Açılış ------------------------------------------------------------------------------------

function refresh() {
  renderDaily();
  renderContinue();
  updateGrid();
}
refresh();
// Hesaptan gelen favoriler, başka sekmede oynanan oyunlar ve geri tuşuyla dönüş ekrana yansısın.
window.addEventListener('oyunarasi-library-changed', refresh);
window.addEventListener('storage', refresh);
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// Oyun sayfalarındaki arama kutusu ve bağlantılar buraya ?q=, ?ara ve ?kategori= ile gelir.
const params = new URLSearchParams(location.search);
const requested = params.get('kategori');
const wanted = Object.hasOwn(OLD_FILTERS, requested ?? '') ? OLD_FILTERS[requested] : requested;
if (params.get('q')) searchInput.value = params.get('q');
const known = FILTERS.some(({ id }) => id === wanted);
if (known) filter = wanted;
updateGrid();
if (params.get('q') || known) requestAnimationFrame(() => showGrid('instant'));
if (params.has('ara')) searchInput.focus();
