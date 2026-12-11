import { test } from 'node:test';
import assert from 'node:assert/strict';
import ClientBridge from '../index.js';
import { installBrowser } from './helpers.js';

const makeBridge = (extra = {}) => new ClientBridge({
  header: {
    fields: ['appId', 'system', 'version'],
    validate: ({ appId }) => appId === 'APP',
    ...extra
  },
  storage: { namespace: 'test' }
});

test('constructor validates options', () => {
  assert.throws(() => new ClientBridge(), /options.header is required/);
  assert.throws(() => new ClientBridge({ header: { fields: [], validate: () => true } }), /non-empty array/);
  assert.throws(() => new ClientBridge({ header: { fields: ['a'] } }), /validate must be a function/);
  assert.throws(() => new ClientBridge({ header: { fields: ['a', 'a'], validate: () => true } }), /duplicates/);
  assert.throws(() => new ClientBridge({ header: { fields: ['a'], delimiter: '', validate: () => true } }), /delimiter/);
  assert.throws(() => new ClientBridge({ header: { fields: ['a'], validate: () => true, migrate: 'x' } }), /migrate/);
});

test('exported content can be parsed back (round trip)', () => {
  const bridge = makeBridge();
  const data = { timers: [{ id: 1, label: 'Morning PT' }], note: 'line\nbreak' };
  const contents = bridge._buildContents(data, { appId: 'APP', system: 'CLOCK', version: '1' });
  assert.equal(contents.split('\n').length, 2);
  const result = bridge._parseContents(contents);
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, data);
  assert.deepEqual(result.fields, { appId: 'APP', system: 'CLOCK', version: '1' });
});

test('accepts Windows line endings, a byte order mark and pretty-printed JSON', () => {
  const bridge = makeBridge();
  const result = bridge._parseContents('﻿APP|CLOCK|1\r\n{\r\n  "a": 1\r\n}\r\n');
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, { a: 1 });
  assert.equal(result.fields.version, '1');
});

test('reports each kind of bad file with the right code', () => {
  const bridge = makeBridge();
  assert.equal(bridge._parseContents('APP|CLOCK|1').error.code, 'INVALID_FORMAT');
  assert.equal(bridge._parseContents('APP|CLOCK|1\n   ').error.code, 'INVALID_FORMAT');
  assert.equal(bridge._parseContents('APP|CLOCK\n{}').error.code, 'INVALID_FORMAT');
  assert.equal(bridge._parseContents('OTHER|CLOCK|1\n{}').error.code, 'INVALID_HEADER');
  assert.equal(bridge._parseContents('APP|CLOCK|1\n{oops').error.code, 'INVALID_DATA');
});

test('migrate runs on import and its errors are INVALID_DATA', () => {
  const ok = makeBridge({ migrate: ({ version }, data) => (version === '1' ? { upgraded: data } : data) });
  assert.deepEqual(ok._parseContents('APP|CLOCK|1\n5').data, { upgraded: 5 });

  const bad = makeBridge({ migrate: () => { throw new Error('old'); } });
  const result = bad._parseContents('APP|CLOCK|1\n5');
  assert.equal(result.error.code, 'INVALID_DATA');
  assert.match(result.error.message, /migration failed: old/);
});

test('export refuses undefined data', () => {
  const bridge = makeBridge();
  assert.throws(() => bridge._buildContents(undefined, { appId: 'APP', system: 'S', version: '1' }), /JSON serializable/);
});

test('exportFile returns false outside the browser and true in it', () => {
  const bridge = makeBridge();
  assert.equal(bridge.exportFile({ data: 1, filename: 'x.dat', headerValues: { appId: 'APP', system: 'S', version: '1' } }), false);

  const env = installBrowser();
  try {
    assert.equal(bridge.exportFile({ data: 1, filename: 'x.dat', headerValues: { appId: 'APP', system: 'S', version: '1' } }), true);
    assert.equal(env.body.children.length, 0, 'download link is removed from the page');

    const original = console.error;
    console.error = () => {};
    try {
      assert.equal(bridge.exportFile({ data: 1, filename: 'x.dat', headerValues: { appId: 'APP' } }), false);
    } finally {
      console.error = original;
    }
  } finally {
    env.restore();
  }
});

test('importFile calls onError with SSR_ERROR outside the browser', () => {
  const bridge = makeBridge();
  let err;
  bridge.importFile({ onSuccess: () => assert.fail(), onError: e => { err = e; } });
  assert.equal(err.code, 'SSR_ERROR');
  assert.throws(() => bridge.importFile({}), TypeError);
});

test('importFile reads the chosen file and cleans up the input', async () => {
  const env = installBrowser({ fileText: 'APP|CLOCK|1\n{"a":1}' });
  try {
    const bridge = makeBridge();
    const done = new Promise((resolve, reject) => {
      bridge.importFile({ onSuccess: (data, fields) => resolve({ data, fields }), onError: reject, accept: '.json' });
    });
    const input = env.body.children[0];
    assert.equal(input.accept, '.json');
    assert.equal(input.clicked, true);
    input.files = [{ name: 'x.json' }];
    input.dispatch('change');
    const { data, fields } = await done;
    assert.deepEqual(data, { a: 1 });
    assert.equal(fields.system, 'CLOCK');
    assert.equal(env.body.children.length, 0);
  } finally {
    env.restore();
  }
});

test('cancelling the picker removes the input and calls onCancel', () => {
  const env = installBrowser();
  try {
    const bridge = makeBridge();
    let cancelled = false;
    bridge.importFile({ onSuccess: () => assert.fail(), onError: () => assert.fail(), onCancel: () => { cancelled = true; } });
    env.body.children[0].dispatch('cancel');
    assert.equal(cancelled, true);
    assert.equal(env.body.children.length, 0);
  } finally {
    env.restore();
  }
});

test('an error thrown by onSuccess is not reported as a READ_ERROR', async () => {
  const env = installBrowser({ fileText: 'APP|CLOCK|1\n1' });
  try {
    const bridge = makeBridge();
    let onErrorCalled = false;
    bridge.importFile({
      onSuccess: () => { throw new Error('app bug'); },
      onError: () => { onErrorCalled = true; }
    });
    const input = env.body.children[0];
    input.files = [{ name: 'x.dat' }];
    input.dispatch('change');
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(env.readerErrors.length, 1);
    assert.match(env.readerErrors[0].message, /app bug/);
    assert.equal(onErrorCalled, false);
  } finally {
    env.restore();
  }
});

test('FileBridge is still exported as an alias of ClientBridge', async () => {
  const mod = await import('../index.js');
  assert.equal(mod.FileBridge, mod.ClientBridge);
  assert.equal(mod.default, mod.ClientBridge);
});
