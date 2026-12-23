// Oyun kartı ve "Bunları da dene" önerileri. Kart, Profilim sayfasında da kullanılır.
export function gameTile(game, base) {
  const tile = document.createElement('a');
  tile.className = 'more-tile';
  tile.href = base + game.href;
  const art = Object.assign(document.createElement('span'), { className: 'more-art' });
  art.append(Object.assign(document.createElement('img'), { src: base + game.image, alt: '', loading: 'lazy' }));
  const name = Object.assign(document.createElement('strong'), { className: 'more-name', textContent: game.title });
  tile.append(art, name);
  return tile;
}

// Önce aynı türden oyunlar, sonra diğerleri; her grup kendi içinde her ziyarette yeniden karışır.
export function pickRelated(games, currentId, limit, random = Math.random) {
  const current = games.find(game => game.id === currentId);
  return games
    .filter(game => game.id !== currentId)
    .map(game => ({ game, rank: (game.category === current?.category ? 0 : 1) + random() * 0.99 }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ game }) => game);
}

export function renderRelated(container, games, currentId, base) {
  container.replaceChildren(...pickRelated(games, currentId, Number(container.dataset.limit) || 8).map(game => gameTile(game, base)));
}
