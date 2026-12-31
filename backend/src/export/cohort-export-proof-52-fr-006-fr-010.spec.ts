import { createHash } from 'node:crypto';
import { CohortExportGenerationService } from './cohort-export-generation.service';
import { currentlyHoldsCapability } from './cohort-export-generation.helper';
import {
  decideIssue,
  reconcileBankAcknowledgement,
  attendanceRegisterLabel,
  payrollExportAllowed,
} from './cohort-export-issuance.helper';
import { issueBindingDigest } from './cohort-export-snapshot.helper';

jest.mock('./cohort-export-generation.helper', () => ({
  ...jest.requireActual('./cohort-export-generation.helper'),
  currentlyHoldsCapability: jest.fn(),
}));

const T = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const REQ = 'BP-EXPORT-GENERATE-001';

const baseJob = {
  id: 'job-1',
  tenant_id: T,
  organization_id: S,
  requester_id: 'req-1',
  purpose: 'ADMINISTRATIVE_REPORT',
  state: 'SNAPSHOT_BOUND',
  filters: {},
  row_limit: 10,
  byte_limit: 100_000,
  cohort_row_count: 2 as number | null,
  as_of: new Date('2026-11-01T00:00:00Z'),
  official_document: false,
  data_classes: ['LEARNER_IDENTITY'],
  key_custody_ref: 'custody/test-ref-v1',
};
const policy = {
  row_limit: 10,
  byte_limit: 100_000,
  retention_seconds: 60,
  generation_timeout_ms: 1000,
  official_document: false,
};
const frozen = [
  { source_id: 'a', source_version: 'v1', member_organization_id: S },
  { source_id: 'b', source_version: 'v1', member_organization_id: S },
];
const v = (id: string, version = 'v1', org = S, tenant = T) => ({
  source_id: id,
  source_version: version,
  organization_id: org,
  tenant_id: tenant,
});

interface Over {
  job?: Record<string, unknown>;
  versions?: unknown[];
  rows?: Record<string, unknown>[];
  cancelledWhileRendering?: boolean;
}

function harness(o: Over = {}) {
  const updates: Array<{
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }> = [];
  const prisma: Record<string, unknown> = {
    export_jobs: {
      findFirst: jest.fn().mockResolvedValue({ ...baseJob, ...o.job }),
      updateMany: jest.fn(
        async (a: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          updates.push(a);
          const finishing = a.where.state === 'GENERATING';
          return { count: finishing && o.cancelledWhileRendering ? 0 : 1 };
        },
      ),
    },
    export_snapshot_members: { findMany: jest.fn().mockResolvedValue(frozen) },
    export_artifacts: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((cb: (t: unknown) => unknown) => cb(prisma));
  const readRows = jest.fn().mockResolvedValue({
    versions: o.versions ?? [v('a'), v('b')],
    rows: o.rows ?? [
      { id: 'a', note: '=1+1' },
      { id: 'b', note: 'ok' },
    ],
  });
  const source = {
    purpose: 'ADMINISTRATIVE_REPORT',
    columns: ['id', 'note'],
    format: 'csv',
    template_id: 'tpl',
    template_version: '1',
    resolveMembers: jest.fn(),
    readRows,
  };
  const put = jest.fn().mockResolvedValue({ object_ref: 'obj-1' });
  const svc = new CohortExportGenerationService(
    prisma as never,
    { forPurpose: () => policy } as never,
    [source] as never,
    { put } as never,
    {} as never,
  );
  return { svc, updates, put, readRows, prisma };
}
const finished = (u: Array<{ data: Record<string, unknown> }>) =>
  u.find(
    (x) => x.data.artifact_digest !== undefined || x.data.state === 'FAILED',
  );

describe(`${REQ} generation`, () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (currentlyHoldsCapability as jest.Mock).mockResolvedValue(true);
  });

  it(`${REQ} FR-006: a frozen complete cohort renders one neutralised, content-addressed READY artifact read only under the job leaf`, async () => {
    const { svc, updates, put, readRows } = harness();
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
    expect(readRows).toHaveBeenCalledWith(T, [S], ['a', 'b'], {});
    const bytes: Buffer = put.mock.calls[0][2];
    const text = bytes.toString('utf8');
    expect(text).not.toMatch(/"=1\+1"/);
    expect(text).toContain("'=1+1");
    const digest = createHash('sha256').update(bytes).digest('hex');
    expect(put.mock.calls[0][1]).toBe(digest);
    const done = finished(updates);
    expect(done?.data).toMatchObject({
      state: 'READY',
      completeness: 'COMPLETE',
      artifact_digest: digest,
      artifact_row_count: 2,
    });
  });

  it(`${REQ} FR-006: a cross-scope row at render fails the job SOURCE_CONFLICT and stores no bytes`, async () => {
    const { svc, updates, put } = harness({
      versions: [v('a'), v('b', 'v1', OTHER)],
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(put).not.toHaveBeenCalled();
    expect(finished(updates)?.data).toMatchObject({
      state: 'FAILED',
      failure_reason: 'SOURCE_CONFLICT',
    });
  });

  it(`${REQ} FR-006: a job cancelled while rendering never becomes READY`, async () => {
    const { svc } = harness({ cancelledWhileRendering: true });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
  });

  it(`${REQ} FR-006: a revoked requester ends FAILED REQUESTER_REVOKED before any source read`, async () => {
    (currentlyHoldsCapability as jest.Mock).mockResolvedValue(false);
    const { svc, updates, readRows } = harness();
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(readRows).not.toHaveBeenCalled();
    expect(updates[0].data.failure_reason).toBe('REQUESTER_REVOKED');
  });

  it(`${REQ} FR-007: a source row corrected after the freeze is a typed conflict, never mixed-source bytes`, async () => {
    const { svc, updates, put } = harness({
      versions: [v('a'), v('b', 'v2')],
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(put).not.toHaveBeenCalled();
    expect(finished(updates)?.data).toMatchObject({
      state: 'FAILED',
      failure_reason: 'SOURCE_CONFLICT',
    });
  });

  it(`${REQ} FR-007: a capped cohort is PARTIAL with row-count and truncation evidence, never READY`, async () => {
    const { svc, updates } = harness({ job: { row_limit: 1 } });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('PARTIAL');
    const done = finished(updates)?.data;
    expect(done).toMatchObject({
      state: 'PARTIAL',
      completeness: 'PARTIAL',
      truncation_evidence: {
        cohort_row_count: 2,
        rendered_row_count: 1,
        row_cap: 1,
      },
      artifact_row_count: 1,
    });
  });

  it(`${REQ} FR-008: an incomplete server render is refused and no artifact is stored`, async () => {
    const { svc, updates, put } = harness({ rows: [{ id: 'a', note: 'x' }] });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(put).not.toHaveBeenCalled();
    expect(finished(updates)?.data.failure_reason).toBe('RENDER_INCOMPLETE');
  });

  it(`${REQ} FR-008: the issue binding changes with source digest, template, locale or artifact so a correction is a new linked issue`, () => {
    const b = {
      source_digest: 's',
      template_id: 't',
      template_version: '1',
      locale: 'en',
      artifact_digest: 'a',
    };
    const base = issueBindingDigest(b);
    for (const change of [
      { source_digest: 's2' },
      { template_version: '2' },
      { locale: 'sw' },
      { artifact_digest: 'a2' },
    ]) {
      expect(issueBindingDigest({ ...b, ...change })).not.toBe(base);
    }
    expect(
      decideIssue({
        origin: 'CLIENT',
        render_complete: true,
        source_complete: true,
        all_results_published: true,
        state: 'VERIFIED',
        issuer_key_id: 'k',
      }),
    ).toBe('CLIENT_RENDERED');
  });

  it(`${REQ} FR-009: an official document stops at VERIFIED after generation and is not issued as final`, async () => {
    const { svc, updates } = harness({ job: { official_document: true } });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('VERIFIED');
    expect(finished(updates)?.data).toMatchObject({ state: 'VERIFIED' });
  });

  it(`${REQ} FR-009: an unpublished result or missing issuer key refuses issuance`, () => {
    const c = {
      origin: 'SERVER_RENDERER' as const,
      render_complete: true,
      source_complete: true,
      all_results_published: true,
      state: 'VERIFIED',
      issuer_key_id: 'k',
    };
    expect(decideIssue({ ...c, all_results_published: false })).toBe(
      'RESULT_UNPUBLISHED',
    );
    expect(decideIssue({ ...c, issuer_key_id: null })).toBe(
      'ISSUER_KEY_MISSING',
    );
    expect(decideIssue({ ...c, state: 'GENERATING' })).toBe('NOT_VERIFIED');
    expect(decideIssue(c)).toBeNull();
  });

  it(`${REQ} FR-010: only an approved snapshot may produce a bank file and a partial acknowledgement leaves INDETERMINATE payees unpaid`, () => {
    expect(payrollExportAllowed('APPROVED')).toBe(true);
    expect(payrollExportAllowed('SUPERSEDED')).toBe(false);
    const out = reconcileBankAcknowledgement(
      ['p1', 'p2'],
      new Map([['p1', 'ACKNOWLEDGED' as const]]),
    );
    expect(out).toEqual([
      expect.objectContaining({ outcome: 'ACKNOWLEDGED', marked_paid: false }),
      expect.objectContaining({ outcome: 'INDETERMINATE', marked_paid: false }),
    ]);
  });

  it(`${REQ} FR-010: an attendance register is labelled complete only for one non-stale, non-partial as-of cohort with bound versions`, () => {
    const ok = {
      page_is_partial: false,
      page_is_stale: false,
      cohort_as_of: new Date(),
      denominator: 10,
      recorded_rows: 10,
      source_versions_bound: true,
    };
    expect(attendanceRegisterLabel(ok)).toBe('COMPLETE_REGISTER');
    expect(
      attendanceRegisterLabel({ ...ok, source_versions_bound: false }),
    ).toBe('PARTIAL_NOT_A_REGISTER');
    expect(attendanceRegisterLabel({ ...ok, recorded_rows: 9 })).toBe(
      'PARTIAL_NOT_A_REGISTER',
    );
  });
});
