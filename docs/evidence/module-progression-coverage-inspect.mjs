import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = resolve(new URL('../..', import.meta.url).pathname);
const current = JSON.parse(readFileSync(resolve(root, 'docs/evidence/module-progression-current-coverage.json'), 'utf8'));
const base = JSON.parse(readFileSync(resolve(root, 'docs/evidence/module-progression-base-coverage.json'), 'utf8'));
const coverage = JSON.parse(readFileSync(current.artifact, 'utf8'));
const diff = execFileSync('git', ['diff', '--unified=0', '63fd42fbbc', '--', 'backend/src/learner-membership'], { cwd: root, encoding: 'utf8' });
const changed = new Map(); let file;
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) { file = line.slice(6); changed.set(file, new Set()); }
  const hunk = line.match(/^@@ .* \+(\d+)(?:,(\d+))? @@/);
  if (hunk && file) for (let i = 0; i < Number(hunk[2] ?? 1); i++) changed.get(file).add(Number(hunk[1]) + i);
}
const added = execFileSync('git', ['ls-files', '--others', '--exclude-standard', 'backend/src/learner-membership'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const uncovered = [];
for (const [path, data] of Object.entries(coverage)) {
  const name = relative(root, path);
  if (!changed.has(name) && !added.includes(name)) continue;
  const touched = (line) => added.includes(name) || changed.get(name)?.has(line);
  for (const [id, count] of Object.entries(data.s)) if (count === 0 && touched(data.statementMap[id].start.line)) uncovered.push(`${name}:${data.statementMap[id].start.line} statement`);
  for (const [id, count] of Object.entries(data.f)) if (count === 0 && touched(data.fnMap[id].decl.start.line)) uncovered.push(`${name}:${data.fnMap[id].decl.start.line} function`);
}
console.log(`J165 coverage comparison: base=${base.summary.statements.pct}% current=${current.summary.statements.pct}% statements`);
console.log(`J165 uncovered changed statements/functions: ${uncovered.length}`);
for (const line of uncovered) console.log(line);
for (const [path, data] of Object.entries(coverage)) {
  const missing = Object.entries(data.s).filter(([, n]) => !n).map(([id]) => data.statementMap[id].start.line);
  if (missing.length) console.log(`J165 uncovered module statements ${relative(root, path)}: ${missing.join(',')}`);
}
