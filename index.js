'use strict';

const list = value => Array.isArray(value) ? value : [value];

function parsePath(path) {
  if (typeof path !== 'string' || !path.trim()) throw new TypeError('Use a nonempty field path.');
  if (path.startsWith('/')) {
    if (/~(?![01])/.test(path)) throw new TypeError('Invalid JSON Pointer escape in ' + JSON.stringify(path));
    return path.slice(1).split('/').map(s => s.replaceAll('~1', '/').replaceAll('~0', '~'));
  }
  const parts = path.split('.');
  if (parts.includes('')) throw new TypeError('Empty field in ' + JSON.stringify(path) + '. Use a JSON Pointer instead.');
  return parts;
}

function displayPath(parts) {
  if (parts.every(p => /^[a-zA-Z0-9_$-]+$/.test(p))) return parts.join('.');
  return '/' + parts.map(s => s.replaceAll('~', '~0').replaceAll('/', '~1')).join('/');
}

function get(value, parts) {
  for (const field of parts) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, field)) return undefined;
    value = value[field];
  }
  return value;
}

function ignoreTree(paths, keys) {
  const root = new Map();
  for (const name of paths) {
    const path = parsePath(name);
    if (keys.some(key => path.length <= key.length && path.every((x, i) => x === key[i]))) {
      throw new Error('Cannot ignore an ID or a parent of the ID.');
    }
    let node = root;
    for (const field of path) {
      if (!node.has(field)) node.set(field, new Map());
      node = node.get(field);
    }
    node.skip = true;
  }
  return root;
}

// Objects made in another context, such as fetch results inside Jest, have their own Object.prototype.
function isPlain(value) {
  const proto = Object.getPrototypeOf(value);
  return proto === null || Object.getPrototypeOf(proto) === null;
}

// Project both sides before comparing. A value hidden by --ignore should never
// reappear inside a whole object when its parent is added or changes type.
function clean(value, masks, depth = 0) {
  if (depth > 128) throw new TypeError('Records must be acyclic and at most 128 levels deep.');
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
      throw new TypeError('Unsafe JSON number. Encode large identifiers as strings.');
    }
    return value;
  }
  if (Array.isArray(value)) {
    return Array.from(value, (child, i) => {
      const mask = masks?.get(String(i));
      if (mask?.skip) throw new TypeError('Ignore an array field or an object property, not an array position.');
      return clean(child, mask, depth + 1);
    });
  }
  if (typeof value !== 'object' || !isPlain(value)) {
    throw new TypeError('Expected plain JSON records.');
  }
  const out = Object.create(null);
  for (const [field, child] of Object.entries(value)) {
    const mask = masks?.get(field);
    if (!mask?.skip) out[field] = clean(child, mask, depth + 1);
  }
  return out;
}

function indexOfRows(input, label, rowPath, names, keys, masks) {
  const records = get(input, rowPath);
  if (!Array.isArray(records)) {
    throw new TypeError(label + ' must contain an array of records. Use --rows to select a nested array.');
  }
  const index = new Map();
  for (const [i, item] of records.entries()) {
    const at = label + ' row ' + (i + 1);
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new TypeError(at + ' must be a JSON object.');
    }
    const values = keys.map((parts, j) => {
      const value = get(item, parts);
      if ((typeof value === 'string' && value.trim()) || Number.isSafeInteger(value)) return value;
      throw new Error(at + ' needs a nonblank string or safe integer for ' + JSON.stringify(names[j]) + '.');
    });
    const id = JSON.stringify(values);
    const previous = index.get(id);
    if (previous) throw new Error(at + ' has a duplicate ID from row ' + previous.row + '. Choose a compound key.');
    index.set(id, { row: i + 1, key: Object.fromEntries(names.map((n, j) => [n, values[j]])),
      value: clean(item, masks) });
  }
  return index;
}

function diff(a, b, path, changes) {
  if (a === b) return;
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' &&
      Array.isArray(a) === Array.isArray(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      diff(a[key], b[key], [...path, key], changes);
    }
    return;
  }
  const change = { path: displayPath(path) };
  if (a !== undefined) change.before = a;
  if (b !== undefined) change.after = b;
  changes.push(change);
}

function compareJson(before, after, options) {
  const { rows, key = 'id', ignore = [] } = options ?? {};
  const names = list(key);
  const keys = names.map(parsePath);
  if (!keys.length || new Set(keys.map(k => JSON.stringify(k))).size !== keys.length) {
    throw new TypeError('Provide one or more distinct ID fields.');
  }
  const rowPath = rows === undefined ? [] : parsePath(rows);
  const ignored = list(ignore);
  const masks = ignoreTree(ignored, keys);
  const a = indexOfRows(before, 'Before', rowPath, names, keys, masks);
  const b = indexOfRows(after, 'After', rowPath, names, keys, masks);
  const added = [], removed = [], changed = [];
  let unchanged = 0;
  for (const [id, next] of b) {
    const old = a.get(id);
    if (!old) { added.push(next.key); continue; }
    const changes = [];
    diff(old.value, next.value, [], changes);
    if (changes.length) changed.push({ key: next.key, changes });
    else unchanged++;
  }
  for (const [id, old] of a) if (!b.has(id)) removed.push(old.key);
  return {
    different: Boolean(added.length || removed.length || changed.length),
    key: [...names], ignore: [...ignored],
    counts: { before: a.size, after: b.size, added: added.length, removed: removed.length,
      changed: changed.length, unchanged },
    added, removed, changed
  };
}

exports.compareJson = compareJson;
