// INV-VERIFY-001: workflow guards run against isolated repository files only.
import test from 'node:test';
import { fixture, put, source, run, proof } from './g62-fixture.mjs';
test('schema-validation clean/fail/restore', (t) => {
  const root = fixture(t, ['scripts/test-schema-validation-guards.py', '.github/workflows/schema-validation.yml', 'scripts/validate-schema.ts']);
  const path = '.github/workflows/schema-validation.yml';
  const clean = source(root, path);
  proof(t, 'schema-validation', () => run(root, 'python3', ['-B', 'scripts/test-schema-validation-guards.py']),
    () => put(root, path, clean.replace('pnpm exec supabase db start', 'disabled database startup')),
    () => put(root, path, clean), /schema workflow does not build a database from local migrations/);
});
