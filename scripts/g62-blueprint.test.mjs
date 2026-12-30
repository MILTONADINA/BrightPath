// INV-VERIFY-001: the actual root-aware Blueprint CLIs reject disk mutations.
import assert from 'node:assert/strict';
import test from 'node:test';
import { join } from 'node:path';
import { fixture, put, source, run, proof, repo } from './g62-fixture.mjs';
for (const label of ['blueprint-catalog', 'blueprint-structure']) {
  test(label + ' clean/fail/restore', (t) => {
    const root = fixture(t);
    const setup = run(repo, 'python3', ['-B', '-c', "import runpy,sys; runpy.run_path('scripts/g62-blueprint-fixture.py')['prepare'](sys.argv[1])", root]);
    assert.equal(setup.code, 0, setup.output);
    const catalog = label === 'blueprint-catalog';
    const script = catalog ? 'build_blueprint_task_catalog.py' : 'blueprint_reconciliation.py';
    const path = catalog ? 'docs/product/BLUEPRINT_RECONCILIATION_TASKS.json' : 'BLUEPRINT.md';
    const clean = source(root, path);
    proof(t, label, () => run(root, 'python3', ['-B', join(repo, 'scripts/masterpiece', script), '--root', root, catalog ? '--check' : '--structure']),
      () => put(root, path, catalog ? '{}\n' : clean + 'Unbound source bytes.\n'),
      () => put(root, path, clean), catalog ? /Blueprint reconciliation task catalogue is missing or stale/ : /FAIL:/);
  });
}
