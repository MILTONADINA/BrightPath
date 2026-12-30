// INV-VERIFY-001: inspect workflow text, never invoke a deployment.
import test from 'node:test';
import { fixture, put, source, run, proof } from './g62-fixture.mjs';
test('deployment smoke workflow clean/fail/restore', (t) => {
  const root = fixture(t, ['scripts/test-deploy-smoke-workflows.py',
    '.github/workflows/post-deploy-smoke.yml', '.github/workflows/deploy-production.yml',
    '.github/workflows/deploy-staging.yml', 'scripts/validate-vercel-deployment-url.py']);
  const path = '.github/workflows/post-deploy-smoke.yml';
  const clean = source(root, path);
  proof(t, 'deploy-smoke', () => run(root, 'python3', ['-B', 'scripts/test-deploy-smoke-workflows.py']),
    () => put(root, path, clean.replace('workflow_call:', 'disabled_call:')),
    () => put(root, path, clean), /post-deploy smoke is reusable via workflow_call/);
});
