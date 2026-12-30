// INV-VERIFY-050 / INV-VERIFY-001: execute the shipped governance script with the offline harness.
import test from 'node:test';
import { join } from 'node:path';
import { fixture, put, run, proof, repo } from './g62-fixture.mjs';
test('branch recurrence clean/fail/restore', (t) => {
  const root = fixture(t, ['.github/workflows/branch-protection-check.yml']);
  put(root, 'mutation.txt', 'clean');
  const code = `import importlib.util,sys
from pathlib import Path
spec=importlib.util.spec_from_file_location('guard', sys.argv[1])
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
script=module.verifier_script(Path('.github/workflows/branch-protection-check.yml').read_text())
scenario=module.two_cycle_scenario()
if Path('mutation.txt').read_text() == 'missing-reconciliation': scenario['reconciliationPulls']=scenario['reconciliationPulls'][:1]
outcome,error=module.run_branch_protection_script(script,scenario)
if error: raise AssertionError(error)
for failure in outcome['failed']: print(failure)
print('FAIL: branch recurrence' if outcome['failed'] else 'PASS: branch recurrence')
sys.exit(1 if outcome['failed'] else 0)`;
  proof(t, 'branch-recurrence', () => run(root, 'python3', ['-B', '-c', code, join(repo, 'scripts/test-branch-graph-recurrence.py')]),
    () => put(root, 'mutation.txt', 'missing-reconciliation'), () => put(root, 'mutation.txt', 'clean'),
    /Main advance lacks exactly one reconciliation before the next main advance/);
});
