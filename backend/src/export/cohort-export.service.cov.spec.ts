import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  COHORT_EXPORT_PURPOSE_KEYS,
  catalogueOperationIdFor,
} from './api-cohort-export.helper';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
import { CohortExportService } from './cohort-export.service';

const T = 'tenant-1';
const A = 'actor-1';
const ORG = 'org-1';
const PURPOSE = COHORT_EXPORT_PURPOSE_KEYS[0];
const GRANTS = {
  [cohortExportCapability(PURPOSE, 'REQUEST')]: ['admin'],
  [cohortExportCapability(PURPOSE, 'READ')]: ['admin'],
};
const actor = (o: object = {}): any => ({
  tenantId: T,
  actorId: A,
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: [ORG] },
  ...o,
});
const at = new Date('2026-03-01T00:00:00Z');
const jobRow = (o: object = {}): any => ({
  id: 'job-1',
  purpose: PURPOSE,
  catalogue_operation_id: catalogueOperationIdFor(PURPOSE),
  state: 'REQUESTED',
  failure_reason: null,
  completeness: null,
  cohort_row_count: null,
  truncation_evidence: null,
  as_of: null,
  expires_at: null,
  state_changed_at: at,
  official_document: false,
  ...o,
});
const dto = (o: object = {}): any => ({
  purpose: PURPOSE,
  organization_id: ORG,
  intent_id: 'i-1',
  format: 'csv',
  locale: 'en',
  filters: { a: 1 },
  recipient_ids: [A, 'other'],
  ...o,
});
const policy = {
  row_limit: 10,
  byte_limit: 100,
  official_document: false,
  data_classes: ['LEARNER_IDENTITY'],
  key_custody_ref: 'custody/test-ref-v1',
};

function build(forPurpose: any = () => policy) {
  const prisma: any = {
    export_jobs: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    export_recipients: { createMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return {
    prisma,
    svc: new CohortExportService(prisma, { forPurpose } as never, GRANTS),
  };
}

describe('CohortExportService.request', () => {
  it('refuses an actor without the request capability before any read', async () => {
    const { svc, prisma } = build();
    await expect(
      svc.request(actor({ roles: ['teacher'] }), dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.export_jobs.findFirst).not.toHaveBeenCalled();
  });

  it('hides a school outside the actor scope as not found', async () => {
    const { svc, prisma } = build();
    await expect(
      svc.request(actor(), dto({ organization_id: 'foreign' })),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_NOT_FOUND });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a purpose with no enabled policy', async () => {
    const { svc } = build(() => null);
    await expect(svc.request(actor(), dto())).rejects.toMatchObject({
      code: ErrorCode.EXPORT_PURPOSE_DISABLED,
    });
  });

  it('creates the job, recipients and audit row atomically, confirming only the requester', async () => {
    const { svc, prisma } = build();
    prisma.export_jobs.create.mockResolvedValue(jobRow());
    const out = await svc.request(actor(), dto());
    expect(out).toMatchObject({
      id: 'job-1',
      state: 'REQUESTED',
      purpose: PURPOSE,
    });
    expect(prisma.export_jobs.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      intent_id: 'i-1',
    });
    expect(prisma.export_jobs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      requester_id: A,
      state: 'REQUESTED',
      row_limit: 10,
      byte_limit: 100,
      official_document: false,
      catalogue_operation_id: catalogueOperationIdFor(PURPOSE),
    });
    const recips = prisma.export_recipients.createMany.mock.calls[0][0].data;
    expect(recips).toHaveLength(2);
    expect(recips[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      export_id: 'job-1',
      recipient_id: A,
    });
    expect(recips[0].confirmed_at).toBeInstanceOf(Date);
    expect(recips[1].confirmed_at).toBeNull();
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('replays the same intent without creating a second job', async () => {
    const { svc, prisma } = build();
    const first = build();
    first.prisma.export_jobs.create.mockResolvedValue(jobRow());
    await first.svc.request(actor(), dto());
    const stored = {
      ...jobRow(),
      request_digest: undefined as any,
      requester_id: A,
      organization_id: ORG,
    };
    // digest is derived from the dto, so capture what the first request stored
    stored.request_digest =
      first.prisma.export_jobs.create.mock.calls[0][0].data.request_digest;
    prisma.export_jobs.findFirst.mockResolvedValue(stored);
    const out = await svc.request(actor(), dto());
    expect(out.id).toBe('job-1');
    expect(prisma.export_jobs.create).not.toHaveBeenCalled();
  });

  it.each([
    ['another request body', { filters: { a: 2 } }, {}],
    ['another requester', {}, { requester_id: 'someone' }],
    ['another school', {}, { organization_id: 'org-2' }],
  ])('refuses an intent reused with %s', async (_n, dtoPatch, rowPatch) => {
    const { svc, prisma } = build();
    const first = build();
    first.prisma.export_jobs.create.mockResolvedValue(jobRow());
    await first.svc.request(actor(), dto());
    const digest =
      first.prisma.export_jobs.create.mock.calls[0][0].data.request_digest;
    prisma.export_jobs.findFirst.mockResolvedValue({
      ...jobRow(),
      request_digest: digest,
      requester_id: A,
      organization_id: ORG,
      ...rowPatch,
    });
    await expect(svc.request(actor(), dto(dtoPatch))).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(prisma.export_jobs.create).not.toHaveBeenCalled();
  });
});

describe('CohortExportService.get/list', () => {
  it('get scopes by tenant, leaf, capable purposes and requester-or-recipient', async () => {
    const { svc, prisma } = build();
    prisma.export_jobs.findFirst.mockResolvedValue(jobRow());
    expect((await svc.get(actor(), 'job-1')).id).toBe('job-1');
    const where = prisma.export_jobs.findFirst.mock.calls[0][0].where;
    const text = JSON.stringify(where);
    expect(text).toContain(T);
    expect(text).toContain('job-1');
    expect(text).toContain(A);
    expect(where.AND[1]).toEqual({ purpose: { in: [PURPOSE] } });
  });

  it('get hides a missing or invisible job', async () => {
    const { svc } = build();
    await expect(svc.get(actor(), 'nope')).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
  });

  it('list pages with an extra row to compute the cursor and never reports a cohort total', async () => {
    const { svc, prisma } = build();
    prisma.export_jobs.findMany.mockResolvedValue([
      jobRow({ id: 'c' }),
      jobRow({ id: 'b' }),
      jobRow({ id: 'a' }),
    ]);
    const out = await svc.list(actor(), 2, 'z');
    expect(out).toMatchObject({
      page_count: 2,
      completeness: 'LIVE',
      cohort_total: null,
      next_cursor: 'b',
    });
    expect(out.items.map((i) => i.id)).toEqual(['c', 'b']);
    const call = prisma.export_jobs.findMany.mock.calls[0][0];
    expect(call.take).toBe(3);
    expect(call.orderBy).toEqual({ id: 'desc' });
    expect(JSON.stringify(call.where)).toContain('"lt":"z"');
    expect(out.scope_digest).toMatch(/\S/);
  });

  it('list ends without a cursor on the last page and uses the default size', async () => {
    const { svc, prisma } = build();
    prisma.export_jobs.findMany.mockResolvedValue([jobRow()]);
    const out = await svc.list(actor());
    expect(out.next_cursor).toBeNull();
    expect(prisma.export_jobs.findMany.mock.calls[0][0].take).toBeGreaterThan(
      2,
    );
  });
});
