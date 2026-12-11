import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../index.js';
import { installBrowser } from './helpers.js';

let env;
beforeEach(() => { env = installBrowser(); });
afterEach(() => env.restore());

test('default namespace is "cfiob"', () => {
  const store = new LocalStore();
  store.set('a', 1);
  assert.equal(env.storage.getItem('cfiob:a'), '1');
});

test('get/set/remove round trip with fallback', () => {
  const store = new LocalStore('app');
  assert.equal(store.get('missing', 'fb'), 'fb');
  assert.equal(store.set('obj', { x: 1 }), true);
  assert.deepEqual(store.get('obj'), { x: 1 });
  assert.equal(store.remove('obj'), true);
  assert.equal(store.get('obj', 'gone'), 'gone');
});

test('corrupted values return the fallback', () => {
  const store = new LocalStore('app');
  env.storage.setItem('app:bad', '{not json');
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal(store.get('bad', 'fb'), 'fb');
  } finally {
    console.error = original;
  }
});

test('keys and clear only touch their own namespace', () => {
  const a = new LocalStore('a');
  const b = new LocalStore('b');
  a.set('one', 1); a.set('two', 2); b.set('one', 1);
  assert.deepEqual(a.keys().sort(), ['one', 'two']);
  assert.equal(a.clear(), true);
  assert.deepEqual(a.keys(), []);
  assert.deepEqual(b.keys(), ['one']);
});

test('is SSR safe when window is missing', () => {
  env.restore();
  const store = new LocalStore('x');
  assert.equal(store.get('k', 'fb'), 'fb');
  assert.equal(store.set('k', 1), false);
  assert.equal(store.remove('k'), false);
  assert.deepEqual(store.keys(), []);
  assert.equal(store.clear(), false);
  env = installBrowser();
});

test('rejects an empty or non-string namespace', () => {
  assert.throws(() => new LocalStore(''), /namespace must be a non-empty string/);
  assert.throws(() => new LocalStore(42), /namespace must be a non-empty string/);
});

test('a bulk clear does not touch a more specific namespace', () => {
  const parent = new LocalStore('app');
  const child = new LocalStore('app:clock');
  parent.set('settings', 1);
  child.set('alarms', [7]);
  assert.deepEqual(parent.keys(), ['settings']);
  assert.equal(parent.clear(), false);
  assert.equal(parent.get('settings'), null);
  assert.deepEqual(child.get('alarms'), [7]);
  assert.equal(child.clear(), true);
  assert.equal(parent.clear(), true);
});

test('ambiguous legacy entries are available by their known key but excluded from bulk operations', () => {
  const store = new LocalStore('app');
  env.storage.setItem('app:legacy:entry', '42');
  assert.deepEqual(store.keys(), []);
  assert.equal(store.clear(), false);
  assert.equal(store.get('legacy:entry'), 42);
});

test('clear reports unavailable storage instead of false success', () => {
  Object.defineProperty(window, 'localStorage', {
    get() { throw new Error('Storage blocked'); }
  });
  const original = console.error;
  console.error = () => {};
  try {
    const store = new LocalStore('app');
    assert.deepEqual(store.keys(), []);
    assert.equal(store.clear(), false);
  } finally {
    console.error = original;
  }
});
