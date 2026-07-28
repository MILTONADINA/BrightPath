import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  decideOfflineCoverage,
  NO_SERVICE_WORKER_MESSAGE,
} from './offline-service-worker-policy.ts';

describe('offline service-worker E2E policy', () => {
  it('runs offline assertions when a registration exists', () => {
    assert.equal(decideOfflineCoverage(true, false), 'verify');
  });

  it('reports the default no-worker environment as skipped, not verified', () => {
    assert.equal(decideOfflineCoverage(false, false), 'skip');
  });

  it('fails when a caller requires offline coverage but no worker exists', () => {
    assert.throws(
      () => decideOfflineCoverage(false, true),
      (error: unknown) =>
        error instanceof Error &&
        error.message === NO_SERVICE_WORKER_MESSAGE &&
        error.message.startsWith('NOT VERIFIED:'),
    );
  });
});
