import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { buildInventories, withoutLines } from '../../scripts/lib/security-inventory-scan.mjs';

const [mode, ...paths] = process.argv.slice(2);
if (mode === 'coverage') {
  assert.equal(paths.length, 2);
  const [base, current] = paths.map((path) => JSON.parse(readFileSync(path, 'utf8')));
  function totals(cov, field) {
    const counters = Object.values(cov).flatMap((file) => Object.values(file[field]));
    return { hit: counters.filter((n) => n > 0).length, total: counters.length };
  }
  const before = totals(base, 's'); const after = totals(current, 's');
  assert.ok(after.hit / after.total >= before.hit / before.total);
  console.log(`TRIAL_COVERAGE base_statements=${(before.hit/before.total*100).toFixed(2)}% current_statements=${(after.hit/after.total*100).toFixed(2)}%`);
  const changed = Object.entries(current).filter(([path]) => basename(path).startsWith('trial-lifecycle') || basename(path) === 'tenancy-lifecycle-intent.helper.ts');
  assert.equal(changed.length, 8);
  let statements = 0; let functions = 0;
  for (const [path, file] of changed) {
    const missingStatements = Object.entries(file.s).filter(([, n]) => n === 0).map(([id]) => file.statementMap[id].start.line);
    const missingFunctions = Object.entries(file.f).filter(([, n]) => n === 0).map(([id]) => file.fnMap[id].loc.start.line);
    assert.deepEqual(missingStatements, [], path);
    assert.deepEqual(missingFunctions, [], path);
    statements += Object.keys(file.s).length; functions += Object.keys(file.f).length;
  }
  console.log(`TRIAL_CHANGED_COVERAGE PASS files=${changed.length} statements=${statements}/${statements} functions=${functions}/${functions} uncovered_changed_lines=none`);
} else if (mode === 'tests') {
  assert.equal(paths.length, 1);
  const result = JSON.parse(readFileSync(paths[0], 'utf8'));
  const added = result.testResults.filter((suite) => basename(suite.name).startsWith('trial-lifecycle'));
  assert.equal(added.length, 3);
  const tests = added.flatMap((suite) => suite.assertionResults);
  assert.ok(tests.length > 0);
  assert.ok(tests.every((entry) => entry.status === 'passed'));
  console.log(`TRIAL_RESTORED_PASS new_suites=${added.length} new_tests=${tests.length} failures=0`);
  const inherited = result.testResults.filter((suite) => suite.status === 'failed');
  assert.equal(inherited.length, 1);
  assert.equal(basename(inherited[0].name), 'v1-effect-fence.G2-6.spec.ts');
  assert.ok(inherited[0].message.includes('Expected length: 1'));
  assert.ok(inherited[0].message.includes('Received length: 0'));
  console.log('TRIAL_MODULE_INHERITED v1-effect-fence.G2-6.spec.ts:511 Expected length: 1; Received length: 0');
} else if (mode === 'inventory') {
  assert.equal(paths.length, 1);
  const committed = withoutLines(JSON.parse(readFileSync(paths[0], 'utf8')));
  const current = withoutLines(buildInventories().crypto);
  const known = new Set(committed.files.map((entry) => JSON.stringify(entry)));
  const added = current.files.filter((entry) => !known.has(JSON.stringify(entry)));
  console.log('TRIAL_CRYPTO_INVENTORY_DELTA ' + JSON.stringify({ added, findings: current.findings.filter((finding) => !committed.findings.some((old) => JSON.stringify(old) === JSON.stringify(finding))) }));
} else {
  throw new Error('Expected coverage <base.json> <current.json>, tests <jest.json> or inventory <crypto-inventory.json>');
}
