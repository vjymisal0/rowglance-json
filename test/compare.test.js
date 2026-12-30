'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { compareJson } = require('..');
const { demo } = require('../bin/demo.js');

test('isolates the real price change among 1,000 reversed and retimestamped orders', () => {
  const { before, after, options } = demo();
  const noisy = compareJson(before, after, { rows: options.rows });
  assert.equal(noisy.counts.changed, 1000);
  const clean = compareJson(before, after, options);
  assert.deepEqual(clean.counts, { before: 1000, after: 1000, added: 0, removed: 0, changed: 1, unchanged: 999 });
  assert.deepEqual(clean.changed, [{ key: { id: 'ORD-1042' },
    changes: [{ path: 'price', before: 42, after: 52.5 }] }]);
});

test('empty snapshots and reordering are clean', () => {
  assert.equal(compareJson([], []).different, false);
  const rows = [{ id: 1, nested: { a: 2, b: 3 } }, { id: 2 }];
  const snapshot = JSON.stringify(rows);
  assert.equal(compareJson(rows, [{ id: 2 }, { nested: { b: 3, a: 2 }, id: 1 }]).different, false);
  assert.equal(JSON.stringify(rows), snapshot);
});

test('retains identifier types, leading zeros, case and surrounding spaces', () => {
  const a = [{ id: 1 }, { id: '01' }, { id: ' A' }];
  const b = [{ id: '1' }, { id: 'a' }, { id: '01' }];
  const r = compareJson(a, b);
  assert.deepEqual(r.added, [{ id: '1' }, { id: 'a' }]);
  assert.deepEqual(r.removed, [{ id: 1 }, { id: ' A' }]);
  assert.equal(r.counts.unchanged, 1);
});

test('distinguishes a missing property from null and a number from a string', () => {
  const r = compareJson([{ id: 0, a: null, b: 4 }], [{ id: 0, b: '4', c: null }]);
  assert.deepEqual(r.changed[0].changes, [
    { path: 'a', before: null }, { path: 'b', before: 4, after: '4' }, { path: 'c', after: null }
  ]);
});

test('nested lists preserve order, including added elements', () => {
  const r = compareJson([{ id: 'k', a: ['a', 'b'] }], [{ id: 'k', a: ['b', 'a', true] }]);
  assert.deepEqual(r.changed[0].changes.map(d => d.path), ['a.0', 'a.1', 'a.2']);
});

test('compound keys distinguish parts that contain punctuation', () => {
  const a = [{ store: { id: 'a:b' }, sku: 'c' }, { store: { id: 'a' }, sku: 'b:c' }];
  const r = compareJson(a, [...a].reverse(), { key: ['store.id', 'sku'] });
  assert.equal(r.counts.unchanged, 2);
});

test('handles dotted field names, slashes and tildes via JSON Pointer', () => {
  const before = { 'a/b': [{ 'row.id': 4, 'v~x': 6, 'extra.value': 5 }] };
  const after = { 'a/b': [{ 'row.id': 4, 'v~x': 20, 'extra.value': 3 }] };
  const r = compareJson(before, after, { rows: '/a~1b', key: '/row.id', ignore: '/v~0x' });
  assert.deepEqual(r.changed[0].changes, [{ path: '/extra.value', before: 5, after: 3 }]);
});

test('ignores exact paths and prunes them inside entirely new objects', () => {
  const r = compareJson([{ id: 1 }], [{ id: 1, m: { stamp: 'omit-me', count: 2 } }], { ignore: 'm.stamp' });
  assert.ok(!JSON.stringify(r).includes('omit-me'));
  assert.equal(r.changed[0].changes[0].after.count, 2);
  assert.equal(compareJson([{ id: 1, version: 1 }], [{ id: 1, version: 2 }], { ignore: 'version' }).different, false);
});

test('handles unusual JSON property names as ordinary data', () => {
  const one = JSON.parse('[{"__proto__":"z","constructor":4}]');
  const two = JSON.parse('[{"__proto__":"z","constructor":5}]');
  assert.equal(compareJson(one, two, { key: '__proto__' }).changed[0].changes[0].path, 'constructor');
  assert.throws(() => compareJson([{}], [], { key: 'toString' }), /needs a nonblank/);
});

test('fails on missing, ambiguous and unsafe IDs', () => {
  for (const id of [undefined, false, null, ' ', {}, [], 9007199254740992, 1.1]) {
    assert.throws(() => compareJson([{ id }], []), /safe integer/);
  }
  assert.throws(() => compareJson([], [{ id: 'a' }, { id: 'a' }]), /After row 2 has a duplicate ID/);
  assert.throws(() => compareJson([{ id: 1, price: Infinity }], []), /Unsafe JSON number/);
});

test('rejects ambiguous options and invalid inputs', () => {
  for (const key of [[], ['id', '/id'], 'a..b', '', '/~2']) {
    assert.throws(() => compareJson([], [], { key }));
  }
  assert.throws(() => compareJson([], [], { key: 'item.id', ignore: 'item' }), /Cannot ignore/);
  assert.throws(() => compareJson([], [], { ignore: 'id' }), /Cannot ignore/);
  assert.throws(() => compareJson({}, []), /array/);
  assert.throws(() => compareJson([7], []), /object/);
  const doc = { id: 1 };
  doc.loop = doc;
  assert.throws(() => compareJson([doc], []), /acyclic/);
});

test('accepts plain records from another JavaScript context, as fetch returns them inside Jest', () => {
  const foreign = text => vm.runInNewContext('JSON.parse(text)', { text });
  const r = compareJson(foreign('[{"id":1,"a":{"b":[1]}}]'), [{ id: 1, a: { b: [2] } }]);
  assert.deepEqual(r.changed[0].changes, [{ path: 'a.b.0', before: 1, after: 2 }]);
  class Price { amount = 1; }
  for (const a of [new Date(0), new Map(), new Price(), vm.runInNewContext('new Date(0)')]) {
    assert.throws(() => compareJson([{ id: 1, a }], []), /Expected plain JSON records/);
  }
});

test('null options mean the defaults', () => {
  assert.deepEqual(compareJson([{ id: 1 }], [], null), compareJson([{ id: 1 }], []));
});
