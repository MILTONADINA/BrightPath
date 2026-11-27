import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MIN_PORTAL_COVERAGE_FILES,
  validatePortalCoverageSurface,
} from './check-portal-coverage-surface.mjs';

function report(count) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `/repo/apps/portal/src/generated-${index}.ts`,
      {},
    ]),
  );
}

test('accepts the complete production coverage denominator', () => {
  assert.deepEqual(validatePortalCoverageSurface(report(MIN_PORTAL_COVERAGE_FILES)), {
    count: MIN_PORTAL_COVERAGE_FILES,
    ok: true,
  });
});

test('rejects a nonempty but shrunken coverage denominator', () => {
  const result = validatePortalCoverageSurface(
    report(MIN_PORTAL_COVERAGE_FILES - 1),
  );
  assert.equal(result.ok, false);
  assert.equal(result.count, MIN_PORTAL_COVERAGE_FILES - 1);
});

test('the main-push workflow blocks on the denominator check', () => {
  const workflow = readFileSync('.github/workflows/portal-coverage.yml', 'utf8');
  assert.match(
    workflow,
    /node \.\.\/\.\.\/scripts\/check-portal-coverage-surface\.mjs coverage\/coverage-final\.json/,
  );
});
