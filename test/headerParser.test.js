import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHeader, parseHeader, validateHeader, migrateData } from '../index.js';

const fields = ['appId', 'system', 'version'];

test('buildHeader joins values in field order', () => {
  assert.equal(buildHeader(fields, { version: 2, system: 'CLOCK', appId: 'APP' }, '|'), 'APP|CLOCK|2');
});

test('buildHeader reports missing fields', () => {
  assert.throws(() => buildHeader(fields, { appId: 'APP' }, '|'), /missing header fields: system, version/);
});

test('buildHeader refuses values that would break the file', () => {
  assert.throws(() => buildHeader(fields, { appId: 'A|B', system: 'S', version: '1' }, '|'), /cannot contain/);
  assert.throws(() => buildHeader(fields, { appId: 'A\nB', system: 'S', version: '1' }, '|'), /cannot contain/);
});

test('parseHeader maps parts to fields and rejects wrong counts', () => {
  assert.deepEqual(parseHeader('APP|CLOCK|2', fields, '|'), { appId: 'APP', system: 'CLOCK', version: '2' });
  assert.equal(parseHeader('APP|CLOCK', fields, '|'), null);
  assert.equal(parseHeader('', fields, '|'), null);
});

test('validateHeader only accepts a strict true', () => {
  assert.deepEqual(validateHeader({ a: 1 }, () => true), { valid: true, error: null });
  assert.equal(validateHeader({ a: 1 }, () => 1).valid, false);
  assert.match(validateHeader({ a: 1 }, () => { throw new Error('boom'); }).error, /boom/);
  assert.equal(validateHeader(null, () => true).valid, false);
});

test('migrateData passes through without a migrate function and wraps errors', () => {
  assert.equal(migrateData({}, 5, undefined), 5);
  assert.equal(migrateData({}, 5, (_f, d) => d * 2), 10);
  assert.throws(() => migrateData({}, 5, () => { throw new Error('nope'); }), /migration failed: nope/);
});

test('a single blank field round-trips without changing the file format', () => {
  const blank = buildHeader(['build'], { build: '' }, '|');
  assert.equal(blank, '');
  assert.deepEqual(parseHeader(blank, ['build'], '|'), { build: '' });
});

test('header fields must be supplied as own properties and retain their names', () => {
  assert.throws(() => buildHeader(['version'], Object.create({ version: 1 }), '|'), /missing header/);
  const values = { ['__proto__']: 'label' };
  assert.deepEqual(parseHeader(buildHeader(['__proto__'], values, '|'), ['__proto__'], '|'), values);
});

test('rejects headers that would change on decoding', () => {
  assert.throws(() => buildHeader(['left', 'right'], { left: 'a', right: 'b' }, 'aa'), /overlap/);
  assert.throws(() => buildHeader(['left'], { left: '\uFEFFA' }, '|'), /byte order mark/);
});
