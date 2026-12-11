/**
 * Minimal browser fakes so the library can be tested in Node without extra dependencies.
 */

export class FakeStorage {
  constructor() { this._map = new Map(); }
  get length() { return this._map.size; }
  key(i) { return [...this._map.keys()][i] ?? null; }
  getItem(k) { return this._map.has(k) ? this._map.get(k) : null; }
  setItem(k, v) { this._map.set(String(k), String(v)); }
  removeItem(k) { this._map.delete(k); }
  clear() { this._map.clear(); }
}

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.style = {};
    this.parentNode = null;
    this._listeners = {};
    this.files = null;
  }
  addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); }
  dispatch(type) { (this._listeners[type] || []).forEach(fn => fn({ target: this })); }
  click() { this.clicked = true; }
}

/**
 * Installs fake window/document/FileReader globals.
 * @param {Object} [opts]
 * @param {string} [opts.fileText] - Text returned by FileReader for any file
 * @returns {{ body: { children: FakeElement[] }, restore: Function, storage: FakeStorage, readerErrors: Error[] }}
 */
export function installBrowser({ fileText = '' } = {}) {
  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    FileReader: globalThis.FileReader,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL
  };

  const storage = new FakeStorage();
  const body = {
    children: [],
    appendChild(el) { el.parentNode = this; this.children.push(el); },
    removeChild(el) { this.children = this.children.filter(c => c !== el); el.parentNode = null; }
  };

  globalThis.window = { localStorage: storage };
  globalThis.document = { body, createElement: tag => new FakeElement(tag) };
  const readerErrors = [];
  globalThis.FileReader = class {
    readAsText() {
      this.result = fileText;
      // Errors thrown from onload would be uncaught in a real browser; record them instead.
      queueMicrotask(() => {
        try { this.onload?.(); } catch (err) { readerErrors.push(err); }
      });
    }
  };
  URL.createObjectURL = () => 'blob:fake';
  URL.revokeObjectURL = () => {};

  const restore = () => {
    for (const k of ['window', 'document', 'FileReader']) {
      if (saved[k] === undefined) delete globalThis[k];
      else globalThis[k] = saved[k];
    }
    URL.createObjectURL = saved.createObjectURL;
    URL.revokeObjectURL = saved.revokeObjectURL;
  };

  return { body, storage, restore, readerErrors };
}
