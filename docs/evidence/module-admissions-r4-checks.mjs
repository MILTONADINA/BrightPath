// Local read-only receipts; no provider access or application configuration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const base = '574a96a5ba';
const require = createRequire(resolve('backend/package.json'));
require('ts-node/register/transpile-only');
const { PUBLICATION_CAPABILITIES } = require(resolve('backend/src/admissions/admissions-policy-publication-input.helper.ts'));
const { assertCataloguedOperations } = require(resolve('backend/src/auth/principal-capabilities.helper.ts'));
const { DomainException } = require(resolve('backend/src/common/errors/domain.exception.ts'));
for (const operation of Object.values(PUBLICATION_CAPABILITIES)) {
  try { assertCataloguedOperations([operation]); console.log(`ISSUANCE_METADATA ${operation}: registered`); }
  catch (error) { assert(error instanceof DomainException); console.log(`ISSUANCE_METADATA ${operation}: ${error.code} ${error.message}`); }
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const paths = [...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')];
const allowed = /^(backend\/src\/admissions\/|backend\/src\/common\/capabilities\/admissions\.capabilities\.ts$|backend\/prisma\/schema\.prisma$|supabase\/migrations\/20261229203200_|docs\/evidence\/module-admissions-)/;
assert(paths.every((p) => allowed.test(p)));
assert.deepEqual(git('diff', '--name-only', '--diff-filter=MDR', base, '--', 'supabase/migrations'), []);
console.log('PASS scope: only authorized paths; every previously tracked migration unchanged');
for (const path of paths.filter((p) => /\.(service|controller)\.ts$/.test(p))) {
  const lines = readFileSync(path, 'utf8').trimEnd().split('\n').length;
  assert(lines <= (path.endsWith('.service.ts') ? 200 : 150));
  console.log(`PASS size ${path}: ${lines} lines`);
}
assert(!paths.includes('docs/security/inventories/crypto-inventory.json'));
console.log('PASS inventory ownership: stale inventory absent from continuation diff');
const proof = process.argv[2];
if (proof) {
  const load = (kind) => JSON.parse(readFileSync(resolve(proof, `${kind}-coverage/coverage-final.json`), 'utf8'));
  const current = load('current'); const before = load('base');
  const summary = (data) => { const values = Object.values(data).flatMap((f) => Object.values(f.s)); return { total: values.length, hit: values.filter((n) => n > 0).length }; };
  const a = summary(before); const b = summary(current);
  assert(b.hit / b.total >= a.hit / a.total);
  console.log(`PASS selected-spec diagnostic coverage: base=${a.hit}/${a.total}; current=${b.hit}/${b.total}; no decrease`);
  for (const file of ['admissions-policy-publication-input.helper.ts','admissions-policy-publication-store.helper.ts','admissions-policy-publication.service.ts','admissions-publication-provenance.helper.ts']) {
    const data = Object.entries(current).find(([p]) => p.endsWith('/' + file))?.[1];
    assert(data);
    const statements = Object.entries(data.s).filter(([, n]) => n === 0).map(([id]) => data.statementMap[id].start.line);
    const functions = Object.entries(data.f).filter(([, n]) => n === 0).map(([id]) => data.fnMap[id].name);
    console.log(`COVERAGE ${file}: uncovered statements=${JSON.stringify(statements)}; uncovered functions=${JSON.stringify(functions)}`);
    assert.deepEqual(statements, []); assert.deepEqual(functions, []);
  }
  console.log('PASS publisher coverage: no uncovered production statements or functions in changed publisher files');
}