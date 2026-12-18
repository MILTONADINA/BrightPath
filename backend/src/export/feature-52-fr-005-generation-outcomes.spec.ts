import {
  assertNoUploadSemantics,
  catalogueOperationIdFor,
  COHORT_EXPORT_PURPOSE_KEYS,
  decideGenerationOutcome,
  type CohortGenerationOutcome,
} from './api-cohort-export.helper';
import { generatingDisposition } from './cohort-export-worker.helper';

const NOW = new Date('2026-11-12T12:00:00Z');

const complete: CohortGenerationOutcome = {
  cancelled: false,
  timedOut: false,
  processFailed: false,
  sourceChanged: false,
  rowCap: 100,
  cohortRowCount: 3,
  renderedRowCount: 3,
  artifactDigest: 'a'.repeat(64),
  unsafeActiveContent: false,
  requiresVerification: false,
};

describe('feature 52 BP-EXPORT-001 FR-005 NOT_PROVEN (no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts) generation outcomes', () => {
  it('feature 52 BP-EXPORT-001 FR-005 NOT_PROVEN (no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts): cancellation, timeout and a partial source never become READY, a stale GENERATING job is STALE, purposes keep separate operation ids and no upload semantics', () => {
    const cancelled = decideGenerationOutcome({ ...complete, cancelled: true });
    const timedOut = decideGenerationOutcome({ ...complete, timedOut: true });
    const partial = decideGenerationOutcome({
      ...complete,
      cohortRowCount: 500,
      renderedRowCount: 100,
    });
    expect(cancelled).toEqual({ state: 'FAILED', reason: 'CANCELLED' });
    expect(timedOut).toEqual({ state: 'FAILED', reason: 'TIMEOUT' });
    expect(partial.state).toBe('PARTIAL');
    expect(decideGenerationOutcome(complete).state).toBe('READY');

    const stale = generatingDisposition(
      {
        state: 'GENERATING',
        state_changed_at: new Date(NOW.getTime() - 10 * 60_000),
      },
      60_000,
      NOW,
    );
    const live = generatingDisposition(
      {
        state: 'GENERATING',
        state_changed_at: new Date(NOW.getTime() - 1_000),
      },
      60_000,
      NOW,
    );
    expect(stale).toBe('STALE');
    expect(live).toBe('IN_FLIGHT');

    const operationIds = COHORT_EXPORT_PURPOSE_KEYS.map(
      catalogueOperationIdFor,
    );
    expect(new Set(operationIds).size).toBe(COHORT_EXPORT_PURPOSE_KEYS.length);

    expect(() =>
      assertNoUploadSemantics({ quarantine_state: 'CLEAN' }),
    ).toThrow('quarantine_state');
    expect(() =>
      assertNoUploadSemantics({ state: 'READY', artifact_digest: 'x' }),
    ).not.toThrow();
  });
});
