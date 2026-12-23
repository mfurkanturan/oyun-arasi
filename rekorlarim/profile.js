// Profilim: günlük seriler, favoriler, son oynananlar ve rekorlar tek sayfada.
import { loadFirebaseClient } from '../cloud-sync.js?v=202612232011';
import { DAILY_IDS, dailyStatus } from '../daily.js?v=202612232011';
import { gameTile } from '../game-related.js?v=202612232011';
import { recordsFor } from './records.js?v=202612232011';

const games = window.OYUN_ARASI_GAMES;
const library = window.OyunArasiLibrary;
const byId = new Map(games.map(game => [game.id, game]));
const $ = selector => document.querySelector(selector);
const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

function recordCard(game, rows) {
  const card = make('li', 'record-card');
  const link = make('a', 'record-game');
  link.href = `../${game.href}`;
  link.append(Object.assign(document.createElement('img'), { src: `../${game.image}`, alt: '', loading: 'lazy' }), make('strong', '', game.title));
  const values = document.createElement('dl');
  for (const { label, text } of rows) {
    const wrap = document.createElement('div');
    wrap.append(make('dt', '', label), make('dd', '', text));
    values.append(wrap);
  }
  card.append(link, values);
  return card;
}

function stat(value, label) {
  const item = make('li', 'profile-stat');
  item.append(make('strong', '', value), make('span', '', label));
  return item;
}

function showTiles(section, list) {
  $(section).hidden = !list.length;
  $(`${section} .tile-row`).replaceChildren(...list.map(game => gameTile(game, '../')));
}

let profileStats = null;
let signedIn = false;

function render() {
  const favorites = library.favorites().map(id => byId.get(id)).filter(Boolean);
  const recent = library.recent().map(entry => byId.get(entry.id)).filter(Boolean);
  const results = games.map(game => ({ game, ...recordsFor(game.id, profileStats) }));
  const played = results.filter(result => result.hasAny);

  $('#profile-stats').replaceChildren(
    ...DAILY_IDS.map(id => stat(`${dailyStatus(id).streak} gün`, `${byId.get(id).title} serisi`)),
    stat(played.length, 'rekorlu oyun'),
    stat(favorites.length, 'favori')
  );
  showTiles('#favorites', favorites);
  showTiles('#recent', recent);
  $('#records-list').replaceChildren(...played.map(({ game, rows }) => recordCard(game, rows)));
  $('#records-empty').hidden = played.length > 0;
  showTiles('#unplayed', results.filter(result => !result.hasAny).map(result => result.game));
  $('#profile-note').textContent = signedIn
    ? 'Hesabındaki tüm cihazların en iyi sonuçları gösteriliyor.'
    : 'Kayıtların bu cihazda. Giriş yaparsan diğer cihazlarındakiler de burada birleşir.';
}

render();
window.addEventListener('oyunarasi-library-changed', render);
window.addEventListener('storage', render);
window.addEventListener('pageshow', event => { if (event.persisted) render(); });
loadFirebaseClient()
  .then(({ platformFirebase }) => platformFirebase.onAuthStateChanged(async user => {
    profileStats = null;
    signedIn = false;
    if (user) {
      try { profileStats = (await platformFirebase.loadProfile(user))?.gameStats || null; signedIn = true; } catch { /* Bu cihazdaki rekorlar gösterilir. */ }
    }
    render();
  }))
  .catch(() => {});
