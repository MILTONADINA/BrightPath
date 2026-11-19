const cf = require('../coverage/coverage-final.json');
const path = require('path');
const targets = process.argv.slice(2);
for (const t of targets) {
  const norm = t.replace(/\//g, path.sep);
  const k = Object.keys(cf).find(
    (key) =>
      key.endsWith(norm + '.ts') &&
      !key.endsWith('.spec.ts') &&
      !key.endsWith('.repo-contract.test.ts'),
  );
  if (!k) {
    console.log('NOT FOUND:', t);
    continue;
  }
  const m = cf[k];
  const lines = new Set();
  for (const [id, c] of Object.entries(m.s || {})) {
    if (c === 0) {
      const loc = m.statementMap[id];
      if (loc && loc.start) lines.add(loc.start.line);
    }
  }
  console.log(t, 'uncovered lines:', [...lines].sort((a, b) => a - b).join(', '));
}
