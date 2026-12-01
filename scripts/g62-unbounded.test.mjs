// INV-VERIFY-001: retain the production corpus floors in this synthetic repository.
import test from 'node:test';
import { fixture, put, run, proof } from './g62-fixture.mjs';
test('unbounded queries reject a planted call and accept its restoration', (t) => {
  const root = fixture(t, ['scripts/code-quality-subgates.py']);
  for (let i = 0; i < 400; i++) put(root, `backend/src/f${i}.ts`, 'db.rows.findMany({ take: 10 });\n');
  const path = 'backend/src/corpus.ts';
  const clean = 'db.rows.findMany({ take: 10 });\n'.repeat(200);
  put(root, path, clean);
  proof(t, 'unbounded-queries', () => run(root, 'python3', ['-B', 'scripts/code-quality-subgates.py', 'unbounded-queries'], { BRIGHTPATH_GATE_ROOT: root }),
    () => put(root, path, clean + 'db.rows.findMany({});\n'), () => put(root, path, clean), /FAIL: unbounded findMany queries/);
});
