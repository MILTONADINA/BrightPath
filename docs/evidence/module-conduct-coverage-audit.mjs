// Changed-line coverage receipt: compare the source-bound aggregate with the base.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
const [baseFile, headFile] = process.argv.slice(2);
if (!baseFile || !headFile) throw new Error('usage: module-conduct-coverage-audit.mjs <base-summary.json> <head-coverage-final.json>');
const base = JSON.parse(readFileSync(baseFile, 'utf8'));
const head = JSON.parse(readFileSync(headFile, 'utf8'));
const diff = spawnSync('git', ['diff', 'cb1c8bd8eb', '--unified=0', '--no-ext-diff', '--', 'backend/src/disciplinary'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
if (diff.status !== 0) throw new Error(diff.stderr);
const changed = new Map();
let path, line;
for (const text of diff.stdout.split('\n')) {
  if (text.startsWith('+++ b/')) {
    path = text.slice(6);
    if (/\.(spec|spec-helper)\.ts$|\.repo-contract\.test\.ts$|\.d\.ts$/.test(path)) path = null;
    if (path) changed.set(path, new Set());
  } else if (text.startsWith('@@')) line = Number(text.match(/\+(\d+)/)[1]);
  else if (text.startsWith('+') && path) changed.get(path).add(line++);
  else if (text.startsWith(' ')) line++;
}
const uncovered = [], files = [];
let statements = 0, coveredStatements = 0;
for (const cov of Object.values(head)) {
  statements += Object.keys(cov.s).length;
  coveredStatements += Object.values(cov.s).filter((n) => n > 0).length;
  const name = relative(process.cwd(), cov.path);
  const lines = changed.get(name);
  if (!lines) continue;
  files.push(name);
  for (const [id, span] of Object.entries(cov.statementMap)) if (cov.s[id] === 0 && [...lines].some((n) => n >= span.start.line && n <= span.end.line))
    uncovered.push(`${name}:${span.start.line}: statement ${id}`);
  for (const [id, fn] of Object.entries(cov.fnMap)) if (cov.f[id] === 0 && [...lines].some((n) => n >= fn.loc.start.line && n <= fn.loc.end.line))
    uncovered.push(`${name}:${fn.loc.start.line}: function ${fn.name}`);
}
for (const name of changed.keys()) if (!files.includes(name)) uncovered.push(`${name}: missing coverage`);
const current = Math.floor(coveredStatements / statements * 10000) / 100;
const receipt = { base_statements: base.summary.statements.pct, current_statements: current, changed_source_files: files.sort(), uncovered_changed_lines: uncovered };
writeFileSync(resolve('docs/evidence/module-conduct-coverage-results.json'), JSON.stringify(receipt, null, 2) + '\n');
console.log(`CONDUCT COVERAGE DELTA base=${receipt.base_statements}% current=${current}% changed_files=${files.length} uncovered_changed_lines=${uncovered.length}`);
for (const issue of uncovered) console.error(issue);
if (current < receipt.base_statements || uncovered.length) process.exitCode = 1;
