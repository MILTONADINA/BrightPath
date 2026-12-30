// INV-VERIFY-001: exercise the exported Semgrep behavior oracle on disk-backed rules.
import test from 'node:test';
import { join } from 'node:path';
import { fixture, put, source, run, proof, repo } from './g62-fixture.mjs';
test('Semgrep behavior checker clean/fail/restore', (t) => {
  const path = '.claude/semgrep/brightpath-invariants.yml';
  const root = fixture(t, [path]);
  const clean = source(root, path);
  const code = `import importlib.util,sys
from pathlib import Path
spec=importlib.util.spec_from_file_location('guard', sys.argv[1])
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
failures=module.behavior_failures(Path(sys.argv[2]).read_text())
for failure in failures: print(failure)
print('FAIL: Semgrep behavior oracle' if failures else 'PASS: Semgrep behavior oracle')
sys.exit(1 if failures else 0)`;
  proof(t, 'semgrep-behavior', () => run(root, 'python3', ['-B', '-c', code, join(repo, 'scripts/test_brightpath_semgrep_rules.py'), join(root, path)]),
    () => put(root, path, clean.replace('id: brightpath-no-obsolete-zod-errors', 'id: brightpath-disabled-obsolete-zod-errors')),
    () => put(root, path, clean), /brightpath-no-obsolete-zod-errors missed positive canaries:/);
});
