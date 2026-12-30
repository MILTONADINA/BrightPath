// SEC-119 diagnostic evidence only. Reads retained logs and source; no test or database execution.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const proof = process.argv[2];
assert.ok(proof, 'Supply the retained SEC-119 round-3 output directory');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const specs = readJson(join(proof, 'specs.json'));
const results = specs.map((_, i) => readJson(join(proof, `result-${String(i).padStart(2, '0')}.json`)));
assert.deepEqual(results.map((r) => r.path), specs);
assert.equal(new Set(specs).size, specs.length);
assert.ok(results.every((r) => r.runs === 1));
let passedTests = 0;
let failedTests = 0;
for (const result of results) {
  const summary = result.summary_lines.find((line) => line.startsWith('Tests:'));
  assert.ok(summary);
  assert.doesNotMatch(summary, /skipped|todo/);
  passedTests += Number(summary.match(/(\d+) passed/)?.[1] ?? 0);
  failedTests += Number(summary.match(/(\d+) failed/)?.[1] ?? 0);
}
const passedSpecs = results.filter((r) => r.exit_code === 0).length;
console.log(`SEC119_R3_TEST_TOTALS specs=${specs.length} passed_specs=${passedSpecs} failed_specs=${specs.length - passedSpecs} passed_tests=${passedTests} failed_tests=${failedTests} runs_each=1`);

const backendFiles = [
  'backend/src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts',
  'backend/src/finance-adjustments/rows/row-fixtures.ts',
  'backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts',
  'backend/src/finance-collection/ledger/manual-settlement-ledger.fr-022.spec.ts',
  'backend/src/finance/legacy-payment-route-delegation.spec.ts',
  'backend/src/tenancy-lifecycle/testing/pg-effect-fence.fixture.ts',
];
const changed = [...new Set([
  ...git('diff', '--name-only', '245c7936b4').split('\n'),
  ...git('ls-files', '--others', '--exclude-standard').split('\n'),
])].filter(Boolean);
assert.deepEqual(changed.filter((p) => !backendFiles.includes(p) && !p.startsWith('docs/evidence/sec-119-')), []);
assert.deepEqual(changed.filter((p) => p.startsWith('backend/')).sort(), [...backendFiles].sort());
console.log(`SEC119_R3_SCOPE backend_fixture_and_spec_files=${backendFiles.length} product_sources_changed=0 outside_lane=0`);

// Preserve every existing matcher, receiver and argument; extra delegation arguments are allowed.
const ts = createRequire(join(root, 'backend/package.json'))('typescript');
const compact = (text) => text.replace(/\s+/g, '');
function assertions(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const found = [];
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const expression = compact(node.expression.getText(source));
      if (expression.startsWith('expect(')) found.push({
        expression,
        args: node.arguments.map((arg) => compact(arg.getText(source))),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
let preserved = 0;
for (const path of backendFiles) {
  const before = assertions(path, execFileSync('git', ['show', `245c7936b4:${path}`], { cwd: root, encoding: 'utf8' }));
  const after = assertions(path, readFileSync(join(root, path), 'utf8'));
  for (const original of before) {
    const index = after.findIndex((candidate) => candidate.expression === original.expression && original.args.every((arg, i) => candidate.args[i] === arg));
    assert.ok(index >= 0, `Removed or weakened assertion in ${path}: ${original.expression}`);
    after.splice(index, 1);
    preserved += 1;
  }
}
console.log(`SEC119_R3_ASSERTIONS preserved=${preserved} removed=0`);
const runner = readFileSync(join(root, 'scripts/run-r124-finance-postgres-regression.sh'), 'utf8');
const wiring = readFileSync(join(root, 'scripts/r122-verification-wiring.test.mjs'), 'utf8');
const filename = 'finance-settlement-custody-holder.postgres.integration.spec.ts';
console.log(`SEC119_R3_REGISTRATION runner_registered=${runner.includes(filename)} wiring_registered=${wiring.includes(filename)} required_floor=19`);
const pg = results.find((r) => r.path.endsWith(filename));
const log = readFileSync(pg.log_path, 'utf8');
console.log(`SEC119_R3_PROOF_RESULT ${pg.summary_lines.find((line) => line.startsWith('Tests:'))}`);
const failure = log.split('\n').find((line) => line.includes('non-group organization must have exactly one school profile'));
assert.ok(failure);
console.log(`SEC119_R3_PROOF_ERROR ${failure.trim()}`);
const stack = readJson(join(proof, 'stack.json'));
console.log(`SEC119_R3_DATABASE image=postgres:17-alpine migrations=${stack.migration_count} server_version_num=${stack.version} loopback_port=${stack.port}`);
console.log('SEC119_R3_DIAGNOSTICS_PASS report_verdict=PARTIAL proof_rerun_required=true');
