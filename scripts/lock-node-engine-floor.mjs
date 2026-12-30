// Computes the lowest Node version that every locked package reachable from a
// pnpm importer accepts (the maximum of each package's engines.node lower
// bound). Used by scripts/lighthouse-ci.test.mjs so that a dependency change
// which raises the workspace Node floor cannot land while package.json still
// declares a lower `engines.node`.
import { readFileSync } from 'node:fs';

const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');

export function parseLock(text) {
  const importers = new Map();
  const engines = new Map();
  const snapshots = new Map();
  let section = null;
  let key = null;
  let sub = null;
  let depName = null;
  for (const line of text.split('\n')) {
    if (/^\S/.test(line)) {
      section = line.replace(/:\s*$/, '');
      key = null;
      continue;
    }
    if (!section || line.trim() === '') continue;
    const indent = line.match(/^ */)[0].length;
    const body = line.trim();
    if (indent === 2) {
      key = unquote(body.replace(/:\s*(\{\})?\s*$/, ''));
      sub = null;
      if (section === 'importers') importers.set(key, new Map());
      if (section === 'snapshots') snapshots.set(key, new Map());
      continue;
    }
    if (indent === 4) {
      sub = body.replace(/:.*$/, '');
      if (section === 'packages' && sub === 'engines') {
        const m = body.match(/node:\s*([^,}]+)/);
        if (m) engines.set(key, unquote(m[1]));
      }
      continue;
    }
    if (section === 'importers' && indent === 6 && /^(dependencies|devDependencies|optionalDependencies)$/.test(sub)) {
      depName = unquote(body.replace(/:\s*$/, ''));
      continue;
    }
    if (section === 'importers' && indent === 8 && body.startsWith('version:')) {
      importers.get(key).set(depName, unquote(body.slice('version:'.length)));
      continue;
    }
    if (section === 'snapshots' && indent === 6 && /^(dependencies|optionalDependencies)$/.test(sub)) {
      const i = body.indexOf(': ');
      snapshots.get(key).set(unquote(body.slice(0, i)), unquote(body.slice(i + 2)));
    }
  }
  return { importers, engines, snapshots };
}

const parseVersion = (v) => {
  const m = String(v).match(/(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/);
  if (!m) return [0, 0, 0];
  return [m[1], m[2], m[3]].map((n) => (n === undefined || n === 'x' || n === '*' ? 0 : Number(n)));
};
export const compareVersions = (a, b) => {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};

// Lowest version a range admits: the smallest lower bound across `||` alternatives.
export function rangeFloor(range) {
  let best = null;
  for (const alt of range.split('||')) {
    const comparators = alt.trim().split(/\s+/).filter(Boolean);
    let floor = [0, 0, 0];
    for (let i = 0; i < comparators.length; i += 1) {
      let c = comparators[i];
      if (/^(>=|>|\^|~|=)$/.test(c)) c += comparators[++i] ?? '';
      if (/^(<|<=)/.test(c) || c === '*' || c === 'x') continue;
      if (/^\d/.test(c) && comparators[i + 1] === '-') {
        floor = parseVersion(c);
        i += 2;
        continue;
      }
      const v = parseVersion(c.replace(/^(>=|>|\^|~|=)/, ''));
      if (c.startsWith('>') && !c.startsWith('>=')) v[2] += 1;
      if (compareVersions(v, floor) > 0) floor = v;
    }
    if (best === null || compareVersions(floor, best) < 0) best = floor;
  }
  return best ?? [0, 0, 0];
}

const packageKey = (name, ref) => `${name}@${ref.replace(/\(.*$/, '')}`;

// Returns { floor: [maj, min, patch], by: 'name@version (range)' } for the importer's closure.
export function importerNodeFloor(lock, importer) {
  const roots = lock.importers.get(importer);
  if (!roots) throw new Error(`importer ${importer} is not in the lockfile`);
  const seen = new Set();
  const queue = [...roots].filter(([, ref]) => !ref.startsWith('link:')).map(([name, ref]) => `${name}@${ref}`);
  let floor = [0, 0, 0];
  let by = null;
  while (queue.length > 0) {
    const snap = queue.pop();
    if (seen.has(snap)) continue;
    seen.add(snap);
    const at = snap.lastIndexOf('@', snap.indexOf('(') === -1 ? snap.length : snap.indexOf('('));
    const range = lock.engines.get(packageKey(snap.slice(0, at), snap.slice(at + 1)));
    if (range) {
      const f = rangeFloor(range);
      if (compareVersions(f, floor) > 0) {
        floor = f;
        by = `${snap.replace(/\(.*$/, '')} (${range})`;
      }
    }
    for (const [name, ref] of lock.snapshots.get(snap) ?? []) {
      if (!ref.startsWith('link:')) queue.push(`${name}@${ref}`);
    }
  }
  return { floor, by, packages: seen.size };
}

export const readLock = (path) => parseLock(readFileSync(path, 'utf8'));
