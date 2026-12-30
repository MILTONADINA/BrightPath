import { CohortExportGenerationService } from './cohort-export-generation.service';
import { CohortTooLargeError } from './cohort-export-ports';
import { currentlyHoldsCapability } from './cohort-export-generation.helper';

jest.mock('./cohort-export-generation.helper', () => ({
  ...jest.requireActual('./cohort-export-generation.helper'),
  currentlyHoldsCapability: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const baseJob = {
  id: 'job-1',
  tenant_id: T,
  organization_id: S,
  requester_id: 'req-1',
  purpose: 'GRADES',
  state: 'REQUESTED',
  filters: { term: 'x' },
  row_limit: 10,
  byte_limit: 100000,
  cohort_row_count: null as number | null,
  as_of: new Date('2026-01-01T00:00:00Z'),
  official_document: false,
  data_classes: ['LEARNER_IDENTITY'],
  key_custody_ref: 'custody/test-ref-v1',
};
const policy = {
  row_limit: 10,
  byte_limit: 100000,
  retention_seconds: 60,
  generation_timeout_ms: 1000,
  official_document: false,
};

function build(
  opts: {
    job?: Record<string, unknown> | null;
    policy?: unknown;
    sourceOverride?: Record<string, unknown>;
    members?: unknown[];
  } = {},
) {
  const prisma: any = {
    export_jobs: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.job === undefined ? { ...baseJob } : opts.job),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    export_snapshot_members: {
      findMany: jest.fn().mockResolvedValue(
        opts.members ?? [
          { source_id: 'a', source_version: 'v1', member_organization_id: S },
          { source_id: 'b', source_version: 'v1', member_organization_id: S },
        ],
      ),
      count: jest.fn().mockResolvedValue((opts.members ?? [0, 0]).length),
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    export_artifacts: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  const source: any = {
    purpose: 'GRADES',
    columns: ['id'],
    format: 'csv',
    template_id: 'tpl',
    template_version: '1',
    resolveMembers: jest.fn().mockResolvedValue([
      { source_id: 'a', source_version: 'v1', organization_id: S },
      { source_id: 'b', source_version: 'v1', organization_id: S },
    ]),
    readRows: jest.fn().mockResolvedValue({
      versions: [
        {
          source_id: 'a',
          source_version: 'v1',
          organization_id: S,
          tenant_id: T,
        },
        {
          source_id: 'b',
          source_version: 'v1',
          organization_id: S,
          tenant_id: T,
        },
      ],
      rows: [{ id: 'a' }, { id: 'b' }],
    }),
    ...opts.sourceOverride,
  };
  const pol = {
    forPurpose: jest
      .fn()
      .mockReturnValue(opts.policy === undefined ? policy : opts.policy),
  };
  const store = { put: jest.fn().mockResolvedValue({ object_ref: 'obj-1' }) };
  const svc = new CohortExportGenerationService(
    prisma,
    pol as never,
    [source] as never,
    store as never,
    {} as never,
  );
  return { svc, prisma, source, store, pol };
}
const failedWith = (prisma: any, reason: string) =>
  expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        id: 'job-1',
        tenant_id: T,
        organization_id: S,
      }),
      data: expect.objectContaining({
        state: 'FAILED',
        failure_reason: reason,
      }),
    }),
  );

describe('CohortExportGenerationService.runOnce', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (currentlyHoldsCapability as jest.Mock).mockResolvedValue(true);
  });

  it('looks the job up by tenant and returns FAILED when absent', async () => {
    const { svc, prisma } = build({ job: null });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(prisma.export_jobs.findFirst).toHaveBeenCalledWith({
      where: { id: 'job-1', tenant_id: T },
    });
    expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
  });

  it('fails PURPOSE_DISABLED when the policy has not enabled the purpose', async () => {
    const { svc, prisma } = build({ policy: null });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(prisma, 'PURPOSE_DISABLED');
  });

  it('fails PURPOSE_DISABLED when no source serves the purpose', async () => {
    const { svc, prisma } = build({ job: { ...baseJob, purpose: 'OTHER' } });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(prisma, 'PURPOSE_DISABLED');
  });

  it('re-authorizes the requester against the job leaf and fails REQUESTER_REVOKED', async () => {
    (currentlyHoldsCapability as jest.Mock).mockResolvedValue(false);
    const { svc, prisma, source } = build();
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(
      (currentlyHoldsCapability as jest.Mock).mock.calls[0].slice(2),
    ).toEqual([T, 'req-1', S, 'GRADES', 'REQUEST']);
    failedWith(prisma, 'REQUESTER_REVOKED');
    expect(source.resolveMembers).not.toHaveBeenCalled();
  });

  it('binds the cohort under the single job school, then generates READY', async () => {
    const { svc, prisma, source, store } = build();
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
    expect(source.resolveMembers).toHaveBeenCalledWith(
      T,
      { tenantWide: false, organizationIds: [S] },
      { term: 'x' },
    );
    expect(prisma.export_snapshot_members.createMany).toHaveBeenCalled();
    expect(prisma.export_snapshot_members.findMany).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: S, export_id: 'job-1' },
      orderBy: { ordinal: 'asc' },
      take: 10,
    });
    expect(source.readRows).toHaveBeenCalledWith(T, [S], ['a', 'b'], {
      term: 'x',
    });
    expect(store.put).toHaveBeenCalledWith(
      T,
      expect.any(String),
      expect.any(Buffer),
    );
    expect(prisma.export_artifacts.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            tenant_id: T,
            organization_id: S,
            object_ref: 'obj-1',
            row_count: 2,
          }),
        ],
      }),
    );
    expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          organization_id: S,
          id: 'job-1',
          state: 'GENERATING',
        },
        data: expect.objectContaining({
          state: 'READY',
          completeness: 'COMPLETE',
          artifact_row_count: 2,
        }),
      }),
    );
  });

  it.each([
    [new CohortTooLargeError(5, 3), 'COHORT_TOO_LARGE'],
    [new Error('boom'), 'FILTER_REFUSED'],
  ])(
    'fails the job with a typed reason when binding refuses (%#)',
    async (err, reason) => {
      const { svc, prisma } = build({
        sourceOverride: { resolveMembers: jest.fn().mockRejectedValue(err) },
      });
      await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
      failedWith(prisma, reason);
      expect(prisma.export_snapshot_members.createMany).not.toHaveBeenCalled();
    },
  );

  it('resumes a SNAPSHOT_BOUND job without re-resolving the cohort', async () => {
    const { svc, source } = build({
      job: { ...baseJob, state: 'SNAPSHOT_BOUND', cohort_row_count: 2 },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
    expect(source.resolveMembers).not.toHaveBeenCalled();
  });

  it('returns a finished job state untouched', async () => {
    const { svc, prisma, source } = build({
      job: { ...baseJob, state: 'READY' },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
    expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    expect(source.readRows).not.toHaveBeenCalled();
  });

  it('fails SOURCE_CONFLICT when a row version changed after the freeze', async () => {
    const { svc, prisma, store } = build({
      job: { ...baseJob, state: 'GENERATING', cohort_row_count: 2 },
      sourceOverride: {
        readRows: jest.fn().mockResolvedValue({
          versions: [
            {
              source_id: 'a',
              source_version: 'v2',
              organization_id: S,
              tenant_id: T,
            },
            {
              source_id: 'b',
              source_version: 'v1',
              organization_id: S,
              tenant_id: T,
            },
          ],
          rows: [{ id: 'a' }, { id: 'b' }],
        }),
      },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(prisma, 'SOURCE_CONFLICT');
    expect(store.put).not.toHaveBeenCalled();
  });

  it('ends PARTIAL with truncation evidence when the cohort exceeds the row cap', async () => {
    const { svc, prisma } = build({
      job: {
        ...baseJob,
        state: 'GENERATING',
        cohort_row_count: 5,
        row_limit: 2,
      },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('PARTIAL');
    expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'PARTIAL',
          completeness: 'PARTIAL',
          truncation_evidence: {
            cohort_row_count: 5,
            rendered_row_count: 2,
            row_cap: 2,
          },
        }),
      }),
    );
  });

  it('never marks READY when the artifact exceeds the byte limit', async () => {
    const { svc, prisma, store } = build({
      job: { ...baseJob, state: 'GENERATING', byte_limit: 3 },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(prisma, 'RENDER_INCOMPLETE');
    expect(store.put).not.toHaveBeenCalled();
  });

  it('uses the cohort size when the job has no recorded cohort count and as_of is unset', async () => {
    const { svc } = build({
      job: { ...baseJob, state: 'GENERATING', as_of: null },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
  });

  it('FR-010 (INV-TRUTH-004) an unbound cohort larger than the row cap is counted by the database and ends PARTIAL, never READY on a capped read', async () => {
    const { svc, prisma } = build({
      job: { ...baseJob, state: 'GENERATING', row_limit: 2 },
    });
    // The member read is capped at row_limit (2 rows); the cohort holds 5.
    prisma.export_snapshot_members.count.mockResolvedValue(5);
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('PARTIAL');
    expect(prisma.export_snapshot_members.count).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: S, export_id: 'job-1' },
    });
    expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'PARTIAL',
          truncation_evidence: {
            cohort_row_count: 5,
            rendered_row_count: 2,
            row_cap: 2,
          },
        }),
      }),
    );
  });

  it('FR-010 (INV-TRUTH-004) a bound cohort count is used as recorded, without a recount', async () => {
    const { svc, prisma } = build({
      job: { ...baseJob, state: 'GENERATING', cohort_row_count: 2 },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('READY');
    expect(prisma.export_snapshot_members.count).not.toHaveBeenCalled();
  });

  it('issues VERIFIED (not READY) for an official document', async () => {
    const { svc } = build({
      job: {
        ...baseJob,
        state: 'GENERATING',
        cohort_row_count: 2,
        official_document: true,
      },
    });
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('VERIFIED');
  });

  it('returns FAILED when the job was cancelled while rendering', async () => {
    const { svc, prisma } = build({
      job: { ...baseJob, state: 'GENERATING', cohort_row_count: 2 },
    });
    prisma.export_jobs.updateMany
      .mockResolvedValueOnce({ count: 1 }) // markGenerating
      .mockResolvedValueOnce({ count: 0 }); // finalize CAS lost
    await expect(svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('fails PROCESS_FAILED when rendering throws, and TIMEOUT past the deadline', async () => {
    const a = build({
      job: { ...baseJob, state: 'GENERATING' },
      sourceOverride: {
        readRows: jest.fn().mockRejectedValue(new Error('db down')),
      },
    });
    await expect(a.svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(a.prisma, 'PROCESS_FAILED');

    const b = build({
      job: { ...baseJob, state: 'GENERATING' },
      policy: { ...policy, generation_timeout_ms: 5 },
      sourceOverride: { readRows: jest.fn(() => new Promise(() => undefined)) },
    });
    await expect(b.svc.runOnce(T, 'job-1')).resolves.toBe('FAILED');
    failedWith(b.prisma, 'TIMEOUT');
  });
});
