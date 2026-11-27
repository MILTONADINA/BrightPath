import { Prisma } from '@prisma/client';
import {
  cancelDecision,
  canTransition,
  catalogueOperationIdFor,
  COHORT_EXPORT_PURPOSE_KEYS,
  COHORT_EXPORT_STATES,
  decideGenerationOutcome,
  type CohortGenerationOutcome,
} from './api-cohort-export.helper';
import {
  runCohortExportWorker,
  type ClaimedExportJob,
  type CohortExportWorkerDeps,
} from './cohort-export-worker.helper';
import { UnavailableCohortExportIssuer } from './cohort-export-ports';
import { decideIssue } from './cohort-export-issuance.helper';

/**
 * Feature 52 (API cohort export) rows FR-004 and FR-005 (BP-EXPORT-001),
 * proven on the export's own lifecycle helpers, its worker and its persisted
 * job schema (the Prisma model the services write).
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-12T12:00:00Z');
const UPLOAD_SEMANTICS = /quarantine|scan|upload/i;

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

function staleGenerating(): ClaimedExportJob {
  return {
    id: 'job-1',
    tenant_id: T,
    organization_id: ORG,
    requester_id: 'user-1',
    purpose: 'ADMINISTRATIVE_REPORT',
    state: 'GENERATING',
    official_document: false,
    state_changed_at: new Date(NOW.getTime() - 10 * 60_000),
  };
}

function worker(jobs: ClaimedExportJob[]) {
  const writes: Array<{ data: Record<string, unknown> }> = [];
  const tx = {
    export_jobs: {
      updateMany: jest.fn((a: { data: Record<string, unknown> }) => {
        writes.push(a);
        return Promise.resolve({ count: 1 });
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    export_jobs: {
      findMany: jest.fn().mockResolvedValue(jobs),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const runOnce = jest.fn().mockResolvedValue('READY');
  const deps: CohortExportWorkerDeps = {
    prisma: prisma as never,
    policy: {
      forPurpose: () => ({
        row_limit: 100,
        byte_limit: 10_000,
        retention_seconds: 60,
        generation_timeout_ms: 60_000,
        official_document: false,
      }),
    },
    sources: [],
    store: { put: jest.fn(), readChunk: jest.fn(), remove: jest.fn() },
    grants: {},
    issuer: new UnavailableCohortExportIssuer(),
    runner: { runOnce } as never,
    logger: { warn: jest.fn(), error: jest.fn() },
    now: () => NOW,
  };
  return { deps, writes, runOnce };
}

describe('NOT_PROVEN (see the test titles): feature 52 BP-EXPORT-001 export lifecycle rows', () => {
  it('NOT_PROVEN (the no-upload-semantics sentence rests on schema field and state names; the only production decideIssue caller never passes an upload or scan status, and the READY write path is mocked): feature 52 BP-EXPORT-001 FR-005: cancellation, timeout and a partial source never become READY, each export purpose has its own catalogue operation id, and a generated export carries no quarantine, scan or upload semantics', async () => {
    // Cancellation, timeout, process failure and a changed or partial source.
    const verdicts = [
      decideGenerationOutcome({ ...complete, cancelled: true }),
      decideGenerationOutcome({ ...complete, timedOut: true }),
      decideGenerationOutcome({ ...complete, processFailed: true }),
      decideGenerationOutcome({ ...complete, sourceChanged: true }),
      decideGenerationOutcome({ ...complete, renderedRowCount: 2 }),
      decideGenerationOutcome({
        ...complete,
        cohortRowCount: 500,
        renderedRowCount: 100,
      }),
    ];
    expect(verdicts.map((v) => v.state)).toEqual([
      'FAILED',
      'FAILED',
      'FAILED',
      'FAILED',
      'FAILED',
      'PARTIAL',
    ]);
    expect(decideGenerationOutcome(complete).state).toBe('READY');
    for (const from of ['FAILED', 'PARTIAL', 'EXPIRED', 'PURGED'] as const)
      expect(canTransition(from, 'READY')).toBe(false);
    expect(cancelDecision('READY', null)).toBe('NOT_CANCELLABLE');
    expect(cancelDecision('GENERATING', null)).toBe('CANCEL');

    // The worker turns an over-time GENERATING job into FAILED/TIMEOUT, never READY.
    const w = worker([staleGenerating()]);
    const summary = await runCohortExportWorker(w.deps);
    expect(w.runOnce).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ ready: 0, timed_out: 1 });
    expect(w.writes[0].data).toMatchObject({
      state: 'FAILED',
      failure_reason: 'TIMEOUT',
    });

    // Separate purposes, separate catalogue operations.
    expect([...COHORT_EXPORT_PURPOSE_KEYS].sort()).toEqual([
      'ADMINISTRATIVE_REPORT',
      'DATA_SUBJECT_PORTABILITY',
      'REGULATOR_HANDOVER',
      'SUPPORT_EVIDENCE',
    ]);
    const ids = COHORT_EXPORT_PURPOSE_KEYS.map(catalogueOperationIdFor);
    expect(new Set(ids).size).toBe(COHORT_EXPORT_PURPOSE_KEYS.length);

    // No upload truth: neither the job, its artifact nor any lifecycle state
    // carries a quarantine, scan or upload field.
    const fields = [
      ...Object.keys(Prisma.Export_jobsScalarFieldEnum),
      ...Object.keys(Prisma.Export_artifactsScalarFieldEnum),
      ...COHORT_EXPORT_STATES,
    ];
    expect(fields.filter((f) => UPLOAD_SEMANTICS.test(f))).toEqual([]);

    // No upload truth in the issuance decision: an upload or scan status
    // neither grants nor withholds issuance; only the server lifecycle does.
    const candidate = {
      origin: 'SERVER_RENDERER',
      render_complete: true,
      source_complete: true,
      all_results_published: true,
      state: 'READY',
      issuer_key_id: 'key-1',
    } as const;
    for (const status of [
      { scan_status: 'CLEAN' },
      { upload_status: 'UPLOADED', scan_status: 'CLEAN' },
    ]) {
      expect(decideIssue({ ...candidate, ...status })).toBe('NOT_VERIFIED');
      expect(
        decideIssue({
          ...candidate,
          ...status,
          origin: 'UPLOAD',
          state: 'VERIFIED',
        }),
      ).toBe('UPLOAD_HAS_NO_ISSUER_AUTHORITY');
    }
    expect(
      decideIssue({
        ...candidate,
        state: 'VERIFIED',
        scan_status: 'INFECTED',
        upload_status: 'QUARANTINED',
      }),
    ).toBeNull();
  });

  it('feature 52 BP-EXPORT-001 FR-004 NOT_PROVEN (export_jobs and export_artifacts bind no data classes and no encryption or key-custody reference; adding them needs a migration and an owner key-custody decision): the lifecycle has every named state and the job binds requester, purpose, scope, filters, snapshot, format, template, limits, completeness, operation, digest and expiry', () => {
    expect(COHORT_EXPORT_STATES).toEqual(
      expect.arrayContaining([
        'REQUESTED',
        'SNAPSHOT_BOUND',
        'GENERATING',
        'READY',
        'PARTIAL',
        'FAILED',
        'EXPIRED',
        'REVOKED_FOR_FUTURE_ACCESS',
        'PURGED',
      ]),
    );
    const job = Object.keys(Prisma.Export_jobsScalarFieldEnum);
    expect(job).toEqual(
      expect.arrayContaining([
        'requester_id',
        'purpose',
        'tenant_id',
        'organization_id',
        'filters',
        'cohort_digest',
        'as_of',
        'format',
        'template_id',
        'template_version',
        'row_limit',
        'byte_limit',
        'completeness',
        'catalogue_operation_id',
        'artifact_digest',
        'expires_at',
        'retain_until',
      ]),
    );
    expect(Object.keys(Prisma.Export_recipientsScalarFieldEnum)).toContain(
      'recipient_id',
    );
    // The gap: no data-class and no encryption/key-custody binding.
    const artifact = Object.keys(Prisma.Export_artifactsScalarFieldEnum);
    expect(
      [...job, ...artifact].filter((f) =>
        /data_class|encrypt|key_custody|kms/i.test(f),
      ),
    ).toEqual([]);
  });
});
