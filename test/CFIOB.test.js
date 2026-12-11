import { test } from 'node:test';
import assert from 'node:assert/strict';
import CFIOB, { ERROR_CODES } from '../index.js';
import { buildFileContents, parseFileContents } from '../src/fileFormat.js';
import { installBrowser } from './helpers.js';

const FIELDS = ['appId', 'system', 'version'];
const validateApp = ({ appId }) => appId === 'APP';

// The file format helpers are pure, so they are tested directly with the same
// settings that makeBridge() uses.
const buildContents = (data, headerValues) =>
  buildFileContents({ fields: FIELDS, delimiter: '|', headerValues, data });
const parseContents = (contents, migrate) =>
  parseFileContents(contents, { fields: FIELDS, delimiter: '|', validate: validateApp, migrate });

const makeBridge = (extra = {}) => new CFIOB({
  header: {
    fields: ['appId', 'system', 'version'],
    validate: ({ appId }) => appId === 'APP',
    ...extra
  },
  storage: { namespace: 'test' }
});

test('constructor validates options', () => {
  assert.throws(() => new CFIOB(), /options.header is required/);
  assert.throws(() => new CFIOB({ header: { fields: [], validate: () => true } }), /non-empty array/);
  assert.throws(() => new CFIOB({ header: { fields: ['a'] } }), /validate must be a function/);
  assert.throws(() => new CFIOB({ header: { fields: ['a', 'a'], validate: () => true } }), /duplicates/);
  assert.throws(() => new CFIOB({ header: { fields: ['a'], delimiter: '', validate: () => true } }), /delimiter/);
  assert.throws(() => new CFIOB({ header: { fields: ['a'], validate: () => true, migrate: 'x' } }), /migrate/);
});

test('exported content can be parsed back (round trip)', () => {
  const data = { timers: [{ id: 1, label: 'Morning PT' }], note: 'line\nbreak' };
  const contents = buildContents(data, { appId: 'APP', system: 'CLOCK', version: '1' });
  assert.equal(contents.split('\n').length, 2);
  const result = parseContents(contents);
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, data);
  assert.deepEqual(result.fields, { appId: 'APP', system: 'CLOCK', version: '1' });
});

test('full file with a single blank header field retains its parsed data', () => {
  const options = { fields: ['version'], delimiter: '|', validate: ({ version }) => version === '' };
  const payload = { alarms: [7] };
  const file = buildFileContents({ ...options, headerValues: { version: '' }, data: payload });
  assert.deepEqual(parseFileContents(file, options), {
    ok: true, data: payload, fields: { version: '' }
  });
});

test('accepts Windows line endings, a byte order mark and pretty-printed JSON', () => {
  const result = parseContents('\uFEFFAPP|CLOCK|1\r\n{\r\n  "a": 1\r\n}\r\n');
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, { a: 1 });
  assert.equal(result.fields.version, '1');
});

test('reports each kind of bad file with the right code', () => {
  assert.equal(parseContents('APP|CLOCK|1').error.code, 'INVALID_FORMAT');
  assert.equal(parseContents('APP|CLOCK|1\n   ').error.code, 'INVALID_FORMAT');
  assert.equal(parseContents('APP|CLOCK\n{}').error.code, 'INVALID_FORMAT');
  assert.equal(parseContents('OTHER|CLOCK|1\n{}').error.code, 'INVALID_HEADER');
  assert.equal(parseContents('APP|CLOCK|1\n{oops').error.code, 'INVALID_DATA');
});

test('migrate runs on import and its errors are INVALID_DATA', () => {
  const upgrade = ({ version }, data) => (version === '1' ? { upgraded: data } : data);
  assert.deepEqual(parseContents('APP|CLOCK|1\n5', upgrade).data, { upgraded: 5 });

  const result = parseContents('APP|CLOCK|1\n5', () => { throw new Error('old'); });
  assert.equal(result.error.code, 'INVALID_DATA');
  assert.match(result.error.message, /migration failed: old/);
});

test('export refuses undefined data', () => {
  assert.throws(() => buildContents(undefined, { appId: 'APP', system: 'S', version: '1' }), /JSON serializable/);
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

test('canceling the picker removes the input and calls onCancel', () => {
  const env = installBrowser();
  try {
    const bridge = makeBridge();
    let canceled = false;
    bridge.importFile({ onSuccess: () => assert.fail(), onError: () => assert.fail(), onCancel: () => { canceled = true; } });
    env.body.children[0].dispatch('cancel');
    assert.equal(canceled, true);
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

test('FileBridge is still exported as an alias of CFIOB', async () => {
  const mod = await import('../index.js');
  assert.equal(mod.FileBridge, mod.CFIOB);
  assert.equal(mod.default, mod.CFIOB);
});

test('ERROR_CODES lists every error code and cannot be changed', () => {
  assert.deepEqual(Object.keys(ERROR_CODES).sort(), [
    'INVALID_DATA', 'INVALID_FORMAT', 'INVALID_HEADER', 'READ_ERROR', 'SSR_ERROR'
  ]);
  for (const [key, value] of Object.entries(ERROR_CODES)) assert.equal(key, value);
  assert.equal(Object.isFrozen(ERROR_CODES), true);
  assert.equal(parseContents('APP|CLOCK|1').error.code, ERROR_CODES.INVALID_FORMAT);
});

test('constructor rejects an empty storage namespace', () => {
  assert.throws(
    () => new CFIOB({ header: { fields: ['a'], validate: () => true }, storage: { namespace: '' } }),
    /namespace must be a non-empty string/
  );
});

test('internal settings are private and cannot be changed from outside', () => {
  const bridge = makeBridge();
  assert.equal(bridge._fields, undefined);
  assert.deepEqual(Object.keys(bridge), ['storage']);
});
