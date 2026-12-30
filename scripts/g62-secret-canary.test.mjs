// INV-SEC-060 / INV-VERIFY-001: exercise the build scanner's exported detection boundary on real files.
import test from 'node:test';
import { join } from 'node:path';
import { fixture, put, run, proof, repo } from './g62-fixture.mjs';
test('canary scan clean/fail/restore', (t) => {
  const root = fixture(t);
  const canary = 'synthetic-'.padEnd(32, 'x');
  put(root, 'canaries.txt', canary + '\n');
  put(root, 'artifact.js', 'export const label = "public";\n');
  proof(t, 'secret-canary', () => run(root, 'node', [join(repo, 'scripts/secret-canary-scan.mjs'), '--canaries', 'canaries.txt', 'artifact.js']),
    () => put(root, 'artifact.js', `export const leak = "${canary}";\n`),
    () => put(root, 'artifact.js', 'export const label = "public";\n'), /secret-canary-scan: FAIL canary #0 found in artifact.js/);
});
