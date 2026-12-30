# rowglance-json

Compare two JSON snapshots by ID. Ignore timestamps, match reordered records and see exactly which fields changed. Includes a CLI, a JavaScript API, TypeScript declarations and a searchable offline HTML report. Zero runtime dependencies.

[![npm version](https://img.shields.io/npm/v/rowglance-json.svg)](https://www.npmjs.com/package/rowglance-json)
[![npm downloads](https://img.shields.io/npm/dm/rowglance-json.svg)](https://www.npmjs.com/package/rowglance-json)
[![CI](https://github.com/vjymisal0/rowglance-json/actions/workflows/ci.yml/badge.svg)](https://github.com/vjymisal0/rowglance-json/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Website and live demo](https://rowglance-json.vijaymisal.tech) · [Source on GitHub](https://github.com/vjymisal0/rowglance-json) · [npm package](https://www.npmjs.com/package/rowglance-json) · [Report an issue](https://github.com/vjymisal0/rowglance-json/issues)

## Try the demo

With Node.js 20 or newer, run the demo from any writable directory.

```sh
npx rowglance-json --demo --html demo.html
```

The [sample snapshots](https://github.com/vjymisal0/rowglance-json/tree/main/examples) show the same 1,000 orders in reverse order. Every timestamp changed, but only one price changed. Open `demo.html` and switch **Include timestamps** on and off to see the difference.

```text
1000 before · 1000 after
1 changed · 0 added · 0 removed · 999 unchanged

~ {"id":"ORD-1042"}
    "price"   42 → 52.5
```

## Compare files

Use `npx` for a one-off comparison, or install the CLI for your project with `npm install --save-dev rowglance-json`.

```sh
npx rowglance-json before.json after.json --rows data.orders --key id --ignore updatedAt
npx rowglance-json old.json new.json --key sku --key warehouse --html stock.html
npx rowglance-json expected.json actual.json --check --json
```

| Flag | Behavior |
| --- | --- |
| `--rows data.orders` | Select a list inside each document. Omit for a top-level array. |
| `--key id` | Match by an ID field. Defaults to `id`. Repeat for a compound key. |
| `--ignore meta.updatedAt` | Exclude one property or a whole subtree from every record. Repeat as needed. |
| `--json` | Write machine-readable output to stdout. |
| `--html report.html` | Write a standalone offline file. An existing file is never overwritten. |
| `--check` | Return exit code 1 when records differ. |
| `--demo` | Use synthetic data and preset options. No files needed. |

Use `-` in place of one input to read from stdin. Exit code 0 indicates success, including differences unless `--check` is enabled. Exit code 2 means invalid input or an operating error.

Field paths start at the document root for `--rows` and at the individual record for `--key` and `--ignore`. Use dot notation for ordinary paths. To match a literal field called `sku.id`, use the JSON Pointer `/sku.id`. JSON Pointer also supports `~0` for tilde and `~1` for slash.

## Use the library

```sh
npm install rowglance-json
```

```js
import { compareJson } from 'rowglance-json';

const before = [{ sku: '007', price: 42, updatedAt: 'Monday' }];
const after = [{ sku: '007', price: 52.5, updatedAt: 'Tuesday' }];
const report = compareJson(before, after, { key: 'sku', ignore: 'updatedAt' });

console.log(report.changed[0]);
// { key: { sku: '007' }, changes: [{ path: 'price', before: 42, after: 52.5 }] }
```

CommonJS works with `const { compareJson } = require('rowglance-json')`.

The result contains `counts`, `different`, `key` and `ignore`. The `added` and `removed` lists contain only IDs. Each record in `changed` has a `key` and its `changes`. A missing field has no `before` or `after` property on the corresponding side. An explicit `null` is preserved.

## Matching rules

- The selected list contains plain JSON objects. Every ID must be unique and present on its own side. An ID component must be a nonblank string or a safe integer. The values `"01"`, `"1"` and `1` are distinct.
- The selected list may be in any order. Array fields inside a record remain ordered. Object member order is ignored.
- An ID change appears as one removal and one addition. Properties outside the selected list are excluded.
- Ignored paths refer to object properties. They cannot hide a key or its parent. Ignoring a nonexistent property has no effect.
- Input files use UTF-8 and standard JSON parsing. Repeated object property names keep their last value. Numbers use JavaScript precision. Encode large IDs and exact decimal values as strings.
- The process holds both snapshots in memory. A record can be nested up to 128 levels deep.

Comparison runs locally. The HTML report contains the file names, key values for affected records and changed field values, including entries hidden by search or filters. Review it before sharing. Only the built-in synthetic demo has the timestamp switch.

## Development

Run `npm test` in a source checkout. Use `npm run demo` to try the CLI locally or `npm pack` to build the package archive. For CSV and TSV snapshots, see [Rowglance](https://www.npmjs.com/package/rowglance).

## License

MIT

## Support

[Sponsor this project on GitHub](https://github.com/sponsors/vjymisal0) or [buy me a coffee](https://buymeacoffee.com/vjymisal0).
