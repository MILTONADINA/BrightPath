// Local-only continuation receipts; never reads application environment or providers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node/register/transpile-only');
const { PUBLICATION_CAPABILITIES } = require(resolve(root, 'backend/src/admissions/admissions-policy-publication-input.helper.ts'));
const { assertCataloguedOperations } = require(resolve(root, 'backend/src/auth/principal-capabilities.helper.ts'));
const { DomainException } = require(resolve(root, 'backend/src/common/errors/domain.exception.ts'));
for (const operation of Object.values(PUBLICATION_CAPABILITIES)) {
  try {
    assertCataloguedOperations([operation]);
    console.log(`ISSUANCE_METADATA ${operation}: registered`);
  } catch (error) {
    assert(error instanceof DomainException);
    console.log(`ISSUANCE_METADATA ${operation}: ${error.code} ${error.message}`);
  }
}
const paths = execFileSync('git', ['diff', '--name-only', 'cf329c6c92'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const allowed = /^(backend\/src\/admissions\/|backend\/src\/common\/capabilities\/admissions\.capabilities\.ts$|backend\/prisma\/schema\.prisma$|supabase\/migrations\/20261222104000_|docs\/evidence\/module-admissions-)/;
assert([...paths, ...untracked].every((p) => allowed.test(p)), 'every tracked/untracked edit must remain in the assigned lane');
const migrations = execFileSync('git', ['diff', '--name-only', 'cf329c6c92', '--', 'supabase/migrations'], { encoding: 'utf8' });
assert.equal(migrations, '');
console.log('PASS scope: every changed path is in lane; every existing migration is unchanged');
const service = readFileSync('backend/src/admissions/admissions-capacity.service.ts', 'utf8');
const lines = service.trimEnd().split('\n').length;
assert(lines <= 200);
console.log(`PASS capacity service size: ${lines} lines (cap 200)`);
const coverageDir = process.argv[2];
if (coverageDir) {
  const load = (kind) => JSON.parse(readFileSync(resolve(coverageDir, `${kind}-coverage/coverage-final.json`), 'utf8'));
  const current = load('current');
  const base = load('base');
  const summary = (entries) => {
    const values = Object.values(entries).flatMap((file) => Object.values(file.s));
    return { total: values.length, covered: values.filter((n) => n > 0).length };
  };
  const before = summary(base);
  const after = summary(current);
  assert(after.covered / after.total >= before.covered / before.total);
  console.log(`PASS selected-spec module coverage: base=${before.covered}/${before.total}; current=${after.covered}/${after.total}; no decrease (not whole-module/canonical coverage)`);
  const file = Object.entries(current).find(([p]) => p.endsWith('/admissions-capacity.service.ts'))?.[1];
  assert(file, 'capacity service coverage required');
  const uncoveredStatements = Object.entries(file.s).filter(([, n]) => n === 0).map(([id]) => file.statementMap[id].start.line);
  const uncoveredFunctions = Object.entries(file.f).filter(([, n]) => n === 0).map(([id]) => file.fnMap[id].name);
  assert.deepEqual(uncoveredStatements, []);
  assert.deepEqual(uncoveredFunctions, []);
  console.log('PASS capacity coverage: uncovered statements=[]; uncovered functions=[] (includes all changed production lines)');
}
