#!/usr/bin/env node
'use strict';

const { parseArgs, TextDecoder } = require('node:util');
const { readFileSync, writeFileSync } = require('node:fs');
const { basename } = require('node:path');
const { compareJson } = require('../index.js');
const { version } = require('../package.json');

const help = `rowglance-json ${version}

  rowglance-json before.json after.json [options]
  rowglance-json --demo [--json | --html report.html]

Compare two local JSON arrays by record ID. Use - for one file from stdin.

  --rows PATH    Path to an array in each document, such as data.orders
  --key PATH     ID field in each record, default id. Repeat for a compound key.
  --ignore PATH  Omit a property such as meta.updatedAt. Repeat as needed.
  --json         Write the comparison as JSON
  --html FILE    Save a searchable offline report without overwriting a file
  --check        Exit 1 when there are differences, useful in CI
  --demo         Try 1,000 sample orders with one changed price
  -h, --help     Show usage
  -v, --version  Print version

Field paths can use dot notation or JSON Pointer. Nested lists stay ordered.
Exit 0 for success, 1 for differences with --check, 2 for errors.`;

function read(file) {
  const bytes = readFileSync(file === '-' ? 0 : file);
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (e) {
    if (e.code !== 'ERR_ENCODING_INVALID_ENCODED_DATA') throw e;
    throw Error(`${JSON.stringify(file)} is not valid UTF-8 text.`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    const location = e.message.match(/line \d+ column \d+/)?.[0];
    throw Error(`Invalid JSON in ${JSON.stringify(file)}${location ? ' at ' + location : ''}.`);
  }
}

function display(value) {
  return value === undefined ? '(missing)' : JSON.stringify(value);
}

function summarize(result) {
  const { before, after, changed, added, removed, unchanged } = result.counts;
  const output = [
    `${before} before · ${after} after`,
    `${changed} changed · ${added} added · ${removed} removed · ${unchanged} unchanged`
  ];
  for (const { key, changes } of result.changed) {
    output.push('', '~ ' + display(key));
    for (const item of changes) {
      output.push(`    ${display(item.path)}   ${display(item.before)} → ${display(item.after)}`);
    }
  }
  for (const key of result.added) output.push('+ ' + display(key));
  for (const key of result.removed) output.push('- ' + display(key));
  return output.join('\n');
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      key: { type: 'string', multiple: true },
      rows: { type: 'string' },
      ignore: { type: 'string', multiple: true },
      html: { type: 'string' },
      json: { type: 'boolean' },
      demo: { type: 'boolean' },
      check: { type: 'boolean' },
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' }
    }
  });
  if (values.help) return console.log(help);
  if (values.version) return console.log(version);
  if (values.html === '') throw Error('Choose a file name for --html.');
  let before, after, options, files;
  if (values.demo) {
    if (positionals.length || values.key || values.ignore || values.rows !== undefined) {
      throw Error('The demo includes its own files and comparison options.');
    }
    ({ before, after, options } = require('./demo.js').demo());
    files = ['before.json', 'after.json'];
  } else {
    if (positionals.length !== 2 || positionals.every(path => path === '-')) {
      throw Error('Pass two JSON files or use --demo. Run --help for usage.');
    }
    [before, after] = positionals.map(read);
    options = { rows: values.rows, key: values.key, ignore: values.ignore };
    files = positionals.map(path => path === '-' ? 'stdin' : basename(path));
  }
  const result = compareJson(before, after, options);
  if (values.html) {
    // The secondary comparison is only for the built-in synthetic sample.
    const fullDemo = values.demo ? compareJson(before, after, { rows: options.rows }) : undefined;
    const html = require('./report.js').renderReport({ files, rows: options.rows, result, fullDemo });
    writeFileSync(values.html, html, { flag: 'wx' });
    console.error('Saved ' + JSON.stringify(values.html));
  }
  console.log(values.json ? JSON.stringify(result) : summarize(result));
  if (values.check && result.different) process.exitCode = 1;
}

try {
  main();
} catch (e) {
  console.error('rowglance-json: ' + e.message);
  process.exitCode = 2;
}
