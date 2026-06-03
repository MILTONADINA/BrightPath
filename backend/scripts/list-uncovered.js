const cs = require('../coverage/coverage-summary.json');
const path = require('path');
const fs = require('fs');

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, list);
    else if (
      entry.isFile() &&
      /\.ts$/.test(entry.name) &&
      !/\.spec\.ts$/.test(entry.name) &&
      !/\.d\.ts$/.test(entry.name) &&
      !/\.test\.ts$/.test(entry.name)
    ) {
      list.push(p);
    }
  }
  return list;
}

const allSrc = walk('src');
const covered = new Set(
  Object.keys(cs)
    .filter((k) => k !== 'total')
    .map((p) => path.resolve(p)),
);
const uncovered = allSrc.filter((f) => !covered.has(path.resolve(f)));

console.log('TOTAL src files:', allSrc.length);
console.log('COVERED:', covered.size);
console.log('UNCOVERED:', uncovered.length);
console.log();
const byDir = {};
for (const f of uncovered) {
  const rel = path.relative('src', f).split(path.sep).join('/');
  const parts = rel.split('/');
  const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '.';
  byDir[dir] = byDir[dir] || [];
  byDir[dir].push(rel);
}
const dirs = Object.keys(byDir).sort();
for (const d of dirs) {
  console.log('[' + byDir[d].length + '] ' + d);
  byDir[d].sort().forEach((f) => console.log('     ' + f));
}
