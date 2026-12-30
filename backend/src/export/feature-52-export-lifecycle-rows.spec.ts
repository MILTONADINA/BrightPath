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
import {
  UnavailableCohortExportIssuer,
  type CohortExportPurposePolicy,
} from './cohort-export-ports';
import { CohortExportService } from './cohort-export.service';
import { CohortExportGenerationService } from './cohort-export-generation.service';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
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

const USER = '33333333-3333-4333-8333-333333333333';
const bound = {
  row_limit: 10,
  byte_limit: 10_000,
  retention_seconds: 60,
  generation_timeout_ms: 60_000,
  official_document: false,
  data_classes: ['LEARNER_IDENTITY', 'ENROLMENT_STATUS'],
  key_custody_ref: 'custody/test-ref-v1',
};
const actor = {
  tenantId: T,
  actorId: USER,
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: [ORG] },
};
const request = {
  purpose: 'ADMINISTRATIVE_REPORT' as const,
  organization_id: ORG,
  intent_id: '44444444-4444-4444-8444-444444444444',
  format: 'csv' as const,
  locale: 'en',
  filters: { current_status: 'active' },
  recipient_ids: [USER],
};

/** The request and generation services over one in-memory job row. */
function lifecycle(purposePolicy: Partial<CohortExportPurposePolicy>) {
  let job: Record<string, unknown> | undefined;
  const members: unknown[] = [];
  const recipients: unknown[] = [];
  const audits: string[] = [];
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    export_jobs: {
      findFirst: jest.fn(() => Promise.resolve(job ? { ...job } : null)),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        job = {
          id: 'job-1',
          cohort_row_count: null,
          as_of: null,
          state_changed_at: NOW,
          ...data,
        };
        return Promise.resolve({ ...job });
      }),
      updateMany: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        Object.assign(job as object, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    export_recipients: {
      createMany: jest.fn(({ data }: { data: unknown[] }) => {
        recipients.push(...data);
        return Promise.resolve({ count: data.length });
      }),
    },
    export_snapshot_members: {
      createMany: jest.fn(({ data }: { data: unknown[] }) => {
        members.push(...data);
        return Promise.resolve({ count: data.length });
      }),
      findMany: jest.fn(() => Promise.resolve(members)),
      count: jest.fn(() => Promise.resolve(members.length)),
    },
    export_artifacts: { createMany: jest.fn().mockResolvedValue({}) },
    audit_logs: {
      create: jest.fn(({ data }: { data: { action: string } }) => {
        audits.push(data.action);
        return Promise.resolve({});
      }),
    },
    $transaction: jest.fn((cb: (t: unknown) => unknown): unknown => cb(prisma)),
  };
  const source = {
    purpose: 'ADMINISTRATIVE_REPORT' as const,
    columns: ['id'],
    format: 'csv' as const,
    template_id: 'tpl',
    template_version: '1',
    resolveMembers: () =>
      Promise.resolve([
        { source_id: 'a', source_version: 'v1', organization_id: ORG },
      ]),
    readRows: () =>
      Promise.resolve({
        versions: [
          {
            source_id: 'a',
            source_version: 'v1',
            organization_id: ORG,
            tenant_id: T,
          },
        ],
        rows: [{ id: 'a' }],
      }),
  };
  const policy = {
    forPurpose: () => purposePolicy as CohortExportPurposePolicy,
  };
  const grants = {
    [cohortExportCapability('ADMINISTRATIVE_REPORT', 'REQUEST')]: ['admin'],
  };
  const put = jest.fn().mockResolvedValue({ object_ref: 'obj-1' });
  return {
    job: () => job,
    recipients,
    audits,
    put,
    requests: new CohortExportService(prisma as never, policy, grants),
    generation: new CohortExportGenerationService(
      prisma as never,
      policy,
      [source],
      { put, readChunk: jest.fn(), remove: jest.fn() },
      grants,
    ),
  };
}

describe('feature 52 BP-EXPORT-001 export lifecycle rows', () => {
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

  it('NOT_PROVEN (no real route or grant-only holder; no encryption or key custody beyond a recorded name): feature 52 BP-EXPORT-001 FR-004: the lifecycle has every named state, and the request and generation writers bind requester, purpose, scope, filters, snapshot, data classes, template, format, limits, completeness, operation, digest, recipients, key custody, expiry and audit receipts on the job that becomes READY', async () => {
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
    const h = lifecycle(bound);
    await h.requests.request(actor, request);
    const ended = await h.generation.runOnce(T, 'job-1');
    expect([ended, h.job()?.failure_reason]).toEqual(['READY', undefined]);

    expect(h.job()).toMatchObject({
      state: 'READY',
      tenant_id: T,
      organization_id: ORG,
      requester_id: USER,
      purpose: 'ADMINISTRATIVE_REPORT',
      catalogue_operation_id: 'export.administrative_report.request',
      filters: { current_status: 'active' },
      cohort_row_count: 1,
      cohort_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      as_of: expect.any(Date),
      data_classes: ['LEARNER_IDENTITY', 'ENROLMENT_STATUS'],
      template_id: 'tpl',
      template_version: '1',
      format: 'csv',
      row_limit: 10,
      byte_limit: 10_000,
      completeness: 'COMPLETE',
      artifact_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      key_custody_ref: 'custody/test-ref-v1',
      expires_at: expect.any(Date),
      retain_until: expect.any(Date),
    });
    expect(h.recipients).toEqual([
      expect.objectContaining({ export_id: 'job-1', recipient_id: USER }),
    ]);
    expect(h.audits).toEqual([
      'export.requested',
      'export.snapshot_bound',
      'export.generated',
    ]);
    expect(Object.keys(Prisma.Export_jobsScalarFieldEnum)).toEqual(
      expect.arrayContaining(['data_classes', 'key_custody_ref']),
    );
  });

  it('NOT_PROVEN (no real route or grant-only holder; no encryption or key custody beyond a recorded name): feature 52 BP-EXPORT-001 FR-004: a purpose with no data classes or no key custody reference is refused at request and writes no job', async () => {
    for (const unbound of [
      { ...bound, data_classes: [] },
      { ...bound, data_classes: ['LEARNER_IDENTITY', ' '] },
      { ...bound, key_custody_ref: '  ' },
      { ...bound, data_classes: undefined },
      { ...bound, key_custody_ref: undefined },
    ]) {
      const h = lifecycle(unbound);
      await expect(h.requests.request(actor, request)).rejects.toMatchObject({
        code: 'EXPORT.PURPOSE.DISABLED',
      });
      expect(h.job()).toBeUndefined();
    }
  });

  it('NOT_PROVEN (no real route or grant-only holder; no encryption or key custody beyond a recorded name): feature 52 BP-EXPORT-001 FR-004: a job that bound no data classes or no key custody reference never becomes READY and stores no bytes', async () => {
    for (const missing of [{ data_classes: [] }, { key_custody_ref: null }]) {
      const h = lifecycle(bound);
      await h.requests.request(actor, request);
      Object.assign(h.job() as object, missing);
      expect(await h.generation.runOnce(T, 'job-1')).toBe('FAILED');
      expect(h.job()).toMatchObject({
        state: 'FAILED',
        failure_reason: 'PURPOSE_DISABLED',
      });
      expect(h.put).not.toHaveBeenCalled();
    }
  });
});
