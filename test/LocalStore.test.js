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
