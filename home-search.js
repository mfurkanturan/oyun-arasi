// Ana sayfadaki canlı arama: yazarken en iyi dört oyun kutunun altında açılır; ↑ ↓ ile gezilir, Enter seçili oyunu açar.
// Eşleştirme kuralları game-search.js'tedir.
const search = window.OyunArasiSearch;

export function setupSearch(input, games, { onQuery, onSubmit }) {
  const popover = Object.assign(document.createElement('div'), { className: 'search-popover', id: 'search-popover', hidden: true });
  let activeOption = -1;
  popover.setAttribute('role', 'listbox');
  popover.setAttribute('aria-label', 'Oyun önerileri');
  input.form.append(popover);
  for (const [name, value] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': popover.id })) input.setAttribute(name, value);
  const options = () => [...popover.querySelectorAll('.search-popover-item')];

  function close() {
    popover.hidden = true;
    activeOption = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function setActive(index) {
    activeOption = index;
    options().forEach((option, i) => {
      option.classList.toggle('active', i === index);
      option.setAttribute('aria-selected', String(i === index));
    });
    if (index >= 0) input.setAttribute('aria-activedescendant', `search-option-${index}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function renderOption(game, index) {
    const span = (name, text) => Object.assign(document.createElement('span'), { className: `search-popover-${name}`, textContent: text });
    const item = Object.assign(document.createElement('a'), { className: 'search-popover-item', id: `search-option-${index}`, href: game.href, tabIndex: -1 });
    item.setAttribute('role', 'option');
    const meta = span('meta', '');
    meta.append(span('title', game.title), span('tagline', game.tagline));
    const arrow = span('arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    item.append(Object.assign(document.createElement('img'), { className: 'search-popover-thumb', src: game.image, alt: '' }), meta, arrow);
    return item;
  }

  function open() {
    if (!input.value.trim()) { close(); return; }
    const found = search.find(games, input.value, 4);
    popover.replaceChildren(...(found.length
      ? found.map(renderOption)
      : [Object.assign(document.createElement('div'), { className: 'search-popover-empty', textContent: 'Eşleşen oyun bulunamadı' })]));
    popover.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(found.length ? 0 : -1);
  }

  input.addEventListener('input', () => { open(); onQuery(); });
  document.addEventListener('click', event => { if (!input.form.contains(event.target)) close(); });
  input.form.addEventListener('focusout', event => {
    if (event.relatedTarget && !input.form.contains(event.relatedTarget)) close();
  });
  input.addEventListener('keydown', event => {
    if (popover.hidden) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(search.move(activeOption, event.key === 'ArrowDown' ? 1 : -1, options().length));
    }
  });
  // Enter sayfayı yenilemesin: öneri açıksa seçili oyuna, değilse sonuçlara gitsin.
  input.form.addEventListener('submit', event => {
    event.preventDefault();
    const active = popover.hidden ? null : options()[activeOption];
    if (active) { window.location.href = active.href; return; }
    close();
    onSubmit();
  });
}
