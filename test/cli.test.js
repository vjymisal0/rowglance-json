'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const { readFileSync } = require('node:fs');
const { compareJson } = require('..');
const { renderReport } = require('../bin/report.js');

const bin = require.resolve('../bin/cli.js');
const before = resolve(__dirname, '../examples/before.json');
const after = resolve(__dirname, '../examples/after.json');
function cli(args, input = '') {
  const result = spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', input, windowsHide: true });
  if (result.error) throw result.error;
  return result;
}

test('supports --help, --version and --demo', () => {
  assert.match(cli(['--help']).stdout, /--ignore/);
  assert.equal(cli(['--version']).stdout.trim(), require('../package.json').version);
  const r = cli(['--demo']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /42 → 52.5/);
});

test('the on-disk snapshots match the built-in demo and CI returns 1 for changes', () => {
  const r = cli([before, after, '--rows', 'data.orders', '--key', 'id', '--ignore', 'updatedAt', '--json', '--check']);
  assert.equal(r.status, 1);
  assert.equal(r.stderr, '');
  assert.deepEqual(JSON.parse(r.stdout), JSON.parse(cli(['--demo', '--json']).stdout));
});

test('one snapshot can come from stdin and CI returns 0 when clean', () => {
  const r = cli(['-', before, '--rows', 'data.orders', '--check'], readFileSync(before));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /1000 unchanged/);
});

test('bad JSON and arguments exit 2 without printing the input', () => {
  for (const args of [['-', before], [before], ['-', '-'], ['--demo', '--rows', 'path'], ['--no-such-option']]) {
    const r = cli(args, 'do not echo this');
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /do not echo this/);
  }
});

test('refuses to overwrite an existing file', () => {
  const original = readFileSync(before, 'utf8');
  const r = cli(['--demo', '--html', before]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /EEXIST/);
  assert.equal(readFileSync(before, 'utf8'), original);
});

test('HTML encodes user content and excludes ignored fields and unchanged values', () => {
  const text = '</script><p>plain text</p>';
  const result = compareJson([{ id: 1, a: 'constant', b: text }], [{ id: 1, a: 'constant', b: 2, c: 'ignored-data' }],
    { ignore: 'c' });
  const report = renderReport({ result, files: [text, 'after'] });
  assert.ok(!report.includes(text));
  assert.doesNotMatch(report, /ignored-data|constant/);
  const data = JSON.parse(report.match(/id="payload">([^<]+)<\/script>/)[1]);
  assert.equal(data.result.changed[0].changes[0].before, text);
  assert.ok(!data.fullDemo);
});

test('names the file that is not UTF-8', () => {
  const r = cli(['-', before], Buffer.from('\ufeff[{"id":1}]', 'utf16le'));
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), 'rowglance-json: "-" is not valid UTF-8 text.');
});
