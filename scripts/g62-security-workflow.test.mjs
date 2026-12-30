// INV-VERIFY-001: the security workflow checker reads fixture text only.
import test from 'node:test';
import { fixture, put, source, run, proof } from './g62-fixture.mjs';
test('security workflow clean/fail/restore', (t) => {
  const root = fixture(t, ['scripts/test-security-workflow-guards.py', '.github/workflows/security-scan.yml',
    '.github/workflows/nuclei-scan.yml', '.github/workflows/security.yml', 'package.json',
    'backend/vercel.json', 'scripts/semgrep-errors-baseline.json', 'scripts/check-production-licenses.mjs']);
  const path = '.github/workflows/security.yml';
  const clean = source(root, path);
  proof(t, 'security-workflow', () => run(root, 'python3', ['-B', 'scripts/test-security-workflow-guards.py']),
    () => put(root, path, clean.replace('image: returntocorp/semgrep:1.190.0', 'image: disabled/semgrep:1.190.0')),
    () => put(root, path, clean), /Semgrep image must stay aligned with the parser-error baseline/);
});
