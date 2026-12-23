// Ortak modülleri tarayıcısız sınamak için en küçük sahte DOM. Yalnızca game-stage.js'in kullandığı kadarı vardır.
class Node {
  constructor(tag) { Object.assign(this, { tag, id: '', className: '', dataset: {}, attributes: {}, children: [], parent: null, listeners: {}, textContent: '', hidden: false, inert: false }); }
  get classList() {
    const names = () => this.className.split(' ').filter(Boolean);
    const set = list => { this.className = list.join(' '); };
    return {
      contains: name => names().includes(name),
      add: (...added) => set([...new Set([...names(), ...added])]),
      remove: (...gone) => set(names().filter(name => !gone.includes(name)))
    };
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  matches(selector) {
    return selector.split(',').some(part => {
      const name = part.trim();
      if (name.startsWith('#')) return this.id === name.slice(1);
      if (name === '[data-flow="overlay"]') return this.dataset.flow === 'overlay';
      return name.split('.').filter(Boolean).every(item => this.classList.contains(item));
    });
  }
  all() { return this.children.flatMap(child => [child, ...child.all()]); }
  querySelector(selector) { return this.all().find(node => node.matches(selector)) ?? null; }
  contains(node) { return node === this || this.all().includes(node); }
  closest(selector) { return this.matches(selector) ? this : this.parent?.closest(selector) ?? null; }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  click() { this.listeners.click?.forEach(listener => listener({ target: this })); }
  focus() { document.activeElement = this; }
  blur() { document.activeElement = document.body; }
}

export const node = (tag, props = {}) => Object.assign(new Node(tag), props);

export function installDom() {
  const body = new Node('body');
  globalThis.document = { body, activeElement: body, hidden: false, createElement: tag => new Node(tag), querySelector: selector => body.querySelector(selector), addEventListener() {}, removeEventListener() {} };
  globalThis.window = { dispatchEvent() {}, addEventListener() {} };
  return body;
}
