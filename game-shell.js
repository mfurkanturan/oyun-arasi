// Oyun sayfalarının ortak davranışları: oyun panelinin skor ve araç çubukları, favori düğmesi, öneriler ve
// "Nasıl oynanır?" kartı. Tam ekran game-fullscreen.js'te, ekrana sığdırma game-fit.js'tedir.
import { createFit } from './game-fit.js?v=202612231807';
import { FULLSCREEN_OPTIONS, setupFullscreen } from './game-fullscreen.js?v=202612231807';
import { renderRelated } from './game-related.js?v=202612231807';

const gameId = document.body.dataset.game;
const games = window.OYUN_ARASI_GAMES || [];
const game = games.find(item => item.id === gameId);
const library = window.OyunArasiLibrary;

const element = (tag, className) => Object.assign(document.createElement(tag), { className });

// "Nasıl oynanır?" masaüstü ve tablette hep açık, telefonda kapalı başlar.
const howCard = document.querySelector('#how-card');
if (howCard) {
  const wide = matchMedia('(min-width: 761px)');
  const sync = () => { howCard.open = wide.matches; };
  sync();
  wide.addEventListener('change', sync);
  howCard.querySelector('summary').addEventListener('click', event => { if (wide.matches) event.preventDefault(); });
}

const related = document.querySelector('[data-more-games]');
if (related) renderRelated(related, games, gameId, '../../');

function favoriteButton() {
  const button = element('button', 'favorite-toggle');
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8.5-5.2-8.5-11.2C3.5 6.6 5.8 4.5 8.4 4.5c1.6 0 2.8.8 3.6 2 .8-1.2 2-2 3.6-2 2.6 0 4.9 2.1 4.9 5.3C20.5 15.8 12 21 12 21z" /></svg>';
  const paint = () => {
    const on = library.isFavorite(gameId);
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', 'Favorilerime ekle');
    button.title = on ? 'Favorilerimden çıkar' : 'Favorilerime ekle';
  };
  button.addEventListener('click', () => { library.toggleFavorite(gameId); paint(); });
  window.addEventListener('oyunarasi-library-changed', paint);
  paint();
  return button;
}

// Panel üç sıradır: üstte skor çubuğu, ortada oyun, altta araç çubuğu (oyunun adı, düğmeleri, favori, tam ekran).
const panel = document.querySelector('.play-panel');
if (panel && game) {
  const bar = panel.querySelector('.play-bar');
  const scores = bar?.querySelector('.scores');
  const actions = bar?.querySelector('.actions');
  const status = panel.querySelector(':scope > .status');
  bar?.remove();

  if (scores || status) {
    const scorebar = element('div', 'play-scorebar');
    if (scores) scorebar.append(scores);
    if (status) scorebar.append(status);
    panel.prepend(scorebar);
  }

  const toolbar = element('div', 'play-toolbar');
  toolbar.append(Object.assign(element('strong', 'play-name'), { textContent: game.title }));
  if (actions) toolbar.append(actions);
  if (library) {
    library.recordPlay(gameId);
    toolbar.append(favoriteButton());
  }
  const fullscreen = element('button', 'fullscreen-button');
  fullscreen.type = 'button';
  toolbar.append(fullscreen);
  panel.append(toolbar);

  const options = FULLSCREEN_OPTIONS[gameId];
  const fit = createFit(panel, options);
  setupFullscreen(panel, fullscreen, fit, options);
  fit.refresh();
}
