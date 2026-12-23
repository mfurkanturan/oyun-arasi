// Ana sayfadaki aramanın eşleştirme kuralı: öneri kutusu da oyun listesi de bunu kullanır, ikisi hep aynı sonucu verir.
(() => {
  const normalize = text => String(text).trim().toLocaleLowerCase('tr-TR');
  const textOf = game => `${game.title} ${game.tagline || ''} ${game.search || ''}`;
  const matches = (text, query) => normalize(text).includes(normalize(query));

  function find(games, query, limit = Infinity) {
    if (!normalize(query)) return [];
    return games.filter(game => matches(textOf(game), query)).slice(0, limit);
  }

  // Ok tuşlarıyla gezinme: sondan sonra başa, baştan önce sona döner.
  const move = (index, step, count) => (count ? (index + step + count) % count : -1);

  window.OyunArasiSearch = { textOf, matches, find, move };
})();
