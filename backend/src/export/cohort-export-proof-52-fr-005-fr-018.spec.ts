import {
  assertNoUploadSemantics,
  cancelDecision,
  catalogueOperationIdFor,
  COHORT_EXPORT_PURPOSE_KEYS,
  decideGenerationOutcome,
  readyInvariantHolds,
  type CohortGenerationOutcome,
} from './api-cohort-export.helper';
import {
  decideRetrieval,
  type RetrievalJobView,
  type RetrievalRecipientView,
} from './cohort-export-retrieval.helper';
import { decideIssue } from './cohort-export-issuance.helper';

const base: CohortGenerationOutcome = {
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

describe('BP-EXPORT-001 FR-005 NOT_PROVEN (no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts) cancellation, timeout, partial source and purposes', () => {
  it('BP-EXPORT-001 FR-005 NOT_PROVEN (covers one clause only; no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts): cancellation, timeout and a partial source never become READY', () => {
    const cancelled = decideGenerationOutcome({ ...base, cancelled: true });
    const timedOut = decideGenerationOutcome({ ...base, timedOut: true });
    const capped = decideGenerationOutcome({
      ...base,
      cohortRowCount: 500,
      renderedRowCount: 100,
    });
    const verdicts = [cancelled, timedOut, capped];
    expect(cancelled).toEqual({ state: 'FAILED', reason: 'CANCELLED' });
    expect(timedOut).toEqual({ state: 'FAILED', reason: 'TIMEOUT' });
    expect(capped.state).toBe('PARTIAL');
    expect(verdicts.map((v) => v.state)).not.toContain('READY');
    expect(
      readyInvariantHolds({
        state: 'READY',
        completeness: 'PARTIAL',
        cohort_row_count: 500,
        artifact_row_count: 100,
        artifact_digest: 'a'.repeat(64),
      }),
    ).toBe(false);
    const ok = {
      state: 'READY' as const,
      completeness: 'COMPLETE' as const,
      cohort_row_count: 3,
      artifact_row_count: 3,
      artifact_digest: 'a'.repeat(64),
    };
    expect(readyInvariantHolds({ ...ok, completeness: 'PARTIAL' })).toBe(false);
    expect(readyInvariantHolds({ ...ok, artifact_digest: null })).toBe(false);
    expect(readyInvariantHolds(ok)).toBe(true);
    expect(decideGenerationOutcome(base).state).toBe('READY');
    expect(cancelDecision('READY', null)).toBe('NOT_CANCELLABLE');
  });

  it('BP-EXPORT-001 FR-005 NOT_PROVEN (covers one clause only; no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts): each export purpose has a separate catalogue operation id', () => {
    expect(COHORT_EXPORT_PURPOSE_KEYS.sort()).toEqual([
      'ADMINISTRATIVE_REPORT',
      'DATA_SUBJECT_PORTABILITY',
      'REGULATOR_HANDOVER',
      'SUPPORT_EVIDENCE',
    ]);
    const ids = COHORT_EXPORT_PURPOSE_KEYS.map(catalogueOperationIdFor);
    expect(new Set(ids).size).toBe(4);
  });

  it('BP-EXPORT-001 FR-005 NOT_PROVEN (covers one clause only; no-upload-semantics rests on field names and the READY write path is not exercised; see feature-52-export-lifecycle-rows.spec.ts): a generated export acquires no quarantine, scan or upload semantics', () => {
    for (const f of [
      'quarantine_state',
      'scan_state',
      'scan_verdict',
      'upload_status',
    ]) {
      expect(() => assertNoUploadSemantics({ [f]: 'CLEAN' })).toThrow(f);
    }
    expect(() =>
      assertNoUploadSemantics({ state: 'READY', artifact_digest: 'x' }),
    ).not.toThrow();
  });
});

const NOW = new Date('2026-11-10T10:00:00Z');
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ME = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const DIGEST = 'f'.repeat(64);
const job: RetrievalJobView = {
  state: 'READY',
  purpose: 'ADMINISTRATIVE_REPORT',
  organization_id: A,
  artifact_digest: DIGEST,
  expires_at: new Date('2026-11-11T00:00:00Z'),
  official_document: true,
  issuer_key_id: 'k',
  origin: 'GENERATED',
};
const recipients: RetrievalRecipientView[] = [
  { recipient_id: ME, confirmed_at: new Date('2026-11-09'), revoked_at: null },
];
const req = {
  caller_id: ME,
  purpose: 'ADMINISTRATIVE_REPORT' as const,
  caller_scope_covers_leaf: true,
  now: NOW,
};

describe('BP-EXPORT-RETRIEVE-001 FR-018 issuer authority and independent recheck', () => {
  it('BP-EXPORT-RETRIEVE-001 FR-018: a USABLE upload never acquires issuer authority', () => {
    const upload = {
      origin: 'UPLOAD' as const,
      render_complete: true,
      source_complete: true,
      all_results_published: true,
      state: 'VERIFIED',
      issuer_key_id: 'k',
      upload_status: 'USABLE',
      scan_status: 'CLEAN',
    };
    expect(decideIssue(upload)).toBe('UPLOAD_HAS_NO_ISSUER_AUTHORITY');
    expect(
      decideRetrieval({ ...job, origin: 'UPLOAD' as never }, recipients, req),
    ).toEqual({ ok: false, denial: 'ISSUER_AUTHORITY_MISSING' });
  });

  it('BP-EXPORT-RETRIEVE-001 FR-018: a generated document gains no truth from upload or scan success', () => {
    const generated = {
      origin: 'SERVER_RENDERER' as const,
      render_complete: false,
      source_complete: true,
      all_results_published: true,
      state: 'VERIFIED',
      issuer_key_id: 'k',
      upload_status: 'USABLE',
      scan_status: 'CLEAN',
    };
    expect(decideIssue(generated)).toBe('RENDER_INCOMPLETE');
    expect(
      decideRetrieval({ ...job, issuer_key_id: null }, recipients, req),
    ).toEqual({ ok: false, denial: 'ISSUER_AUTHORITY_MISSING' });
  });

  it('BP-EXPORT-RETRIEVE-001 FR-018: retrieval rechecks current purpose, recipient and exact artifact', () => {
    expect(decideRetrieval(job, recipients, req).ok).toBe(true);
    expect(
      decideRetrieval(job, recipients, {
        ...req,
        purpose: 'REGULATOR_HANDOVER',
      }),
    ).toEqual({ ok: false, denial: 'WRONG_PURPOSE' });
    expect(
      decideRetrieval(
        job,
        [{ ...recipients[0], revoked_at: new Date('2026-11-10T09:00:00Z') }],
        req,
      ),
    ).toEqual({ ok: false, denial: 'RECIPIENT_REVOKED' });
    expect(
      decideRetrieval(job, recipients, {
        ...req,
        expected_digest: 'e'.repeat(64),
      }),
    ).toEqual({ ok: false, denial: 'ARTIFACT_MISMATCH' });
  });
});
