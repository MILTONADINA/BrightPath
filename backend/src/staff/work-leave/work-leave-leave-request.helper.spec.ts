import { Prisma } from '@prisma/client';
import {
  appealLeaveRequest,
  cancelLeaveRequest,
  createLeaveRequest,
  listLeaveRequests,
} from './work-leave-leave-request.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const self = { ...actor, actorUserId: SUBJECT_USER };
const policy = {
  id: uuid(50),
  leave_types: [
    {
      code: 'ANNUAL',
      category: 'ANNUAL',
      half_days_allowed: false,
      evidence_category: 'NONE',
    },
    {
      code: 'SICK',
      category: 'SICK',
      half_days_allowed: true,
      evidence_category: 'MEDICAL',
    },
  ],
};
const req = (over: Record<string, unknown> = {}) => ({
  id: uuid(9),
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  requester_user_id: SUBJECT_USER,
  policy_version_id: uuid(50),
  leave_type_code: 'ANNUAL',
  category: 'ANNUAL',
  start_date: new Date('2026-04-06'),
  end_date: new Date('2026-04-07'),
  days: new Prisma.Decimal(2),
  reason: 'r',
  state: 'REQUESTED',
  version: 1,
  created_at: new Date('2026-03-01T00:00:00Z'),
  ...over,
});
const createBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(1),
    leave_type_code: 'ANNUAL',
    start_date: '2026-04-06',
    end_date: '2026-04-08',
    ...over,
  }) as never;

function withPolicy() {
  const f = fakeDeps();
  f.prisma.leave_policy_versions.findFirst.mockResolvedValue(policy);
  return f;
}

describe('createLeaveRequest', () => {
  it('derives inclusive days server-side and writes one request', async () => {
    const f = withPolicy();
    const out = await createLeaveRequest(f.deps, self, createBody());
    const data = f.prisma.leave_requests.create.mock.calls[0][0].data;
    expect(data.days.toString()).toBe('3');
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      state: 'REQUESTED',
      reason: null,
    });
    expect(out).toMatchObject({ category: 'ANNUAL' });
    expect(f.prisma.leave_evidence.create).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)).toEqual(['leave.requested']);
  });

  it('a permitted half day with matching evidence writes 0.5 days and the evidence reference', async () => {
    const f = withPolicy();
    await createLeaveRequest(
      f.deps,
      self,
      createBody({
        leave_type_code: 'SICK',
        end_date: '2026-04-06',
        half_day: true,
        evidence: { category: 'MEDICAL', evidence_ref: 'doc-1' },
      }),
    );
    expect(
      f.prisma.leave_requests.create.mock.calls[0][0].data.days.toString(),
    ).toBe('0.5');
    expect(f.prisma.leave_evidence.create.mock.calls[0][0].data).toMatchObject({
      category: 'MEDICAL',
      evidence_ref: 'doc-1',
      organization_id: ORG,
    });
  });

  it('replays the same intent and rejects a different body under it', async () => {
    const f = withPolicy();
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      ...req(),
      request_digest: requestDigest(createBody()),
    });
    await expect(
      createLeaveRequest(f.deps, self, createBody()),
    ).resolves.toMatchObject({ id: uuid(9) });
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      ...req(),
      request_digest: 'x',
    });
    await expect(
      createLeaveRequest(f.deps, self, createBody()),
    ).rejects.toMatchObject({ status: 409 });
    expect(f.prisma.leave_requests.create).not.toHaveBeenCalled();
  });

  it.each([
    [
      'inverted range',
      createBody({ end_date: '2026-04-01' }),
      'WORK_LEAVE.DECISION.INVALID',
    ],
    [
      'half day over several days',
      createBody({ half_day: true }),
      'WORK_LEAVE.DECISION.INVALID',
    ],
    [
      'unknown leave type',
      createBody({ leave_type_code: 'NOPE' }),
      'WORK_LEAVE.POLICY.NOT_CONFIGURED',
    ],
    [
      'half day not allowed for type',
      createBody({ end_date: '2026-04-06', half_day: true }),
      'WORK_LEAVE.DECISION.INVALID',
    ],
    [
      'evidence of the wrong category',
      createBody({
        leave_type_code: 'SICK',
        evidence: { category: 'OTHER', evidence_ref: 'e' },
      }),
      'WORK_LEAVE.DECISION.INVALID',
    ],
  ])('refuses %s without writing', async (_n, body, code) => {
    const f = withPolicy();
    await expect(createLeaveRequest(f.deps, self, body)).rejects.toMatchObject({
      code,
    });
    expect(f.prisma.leave_requests.create).not.toHaveBeenCalled();
  });

  it('refuses when no policy is effective', async () => {
    const f = fakeDeps();
    await expect(
      createLeaveRequest(f.deps, self, createBody()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
  });
});

describe('listLeaveRequests', () => {
  it('self scope is predicated on the caller staff row and pages with a cursor', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findMany.mockResolvedValue([
      req({ id: 'a' }),
      req({ id: 'b' }),
    ]);
    const page = await listLeaveRequests(f.deps, self, {
      scope: 'self',
      limit: 1,
    } as never);
    expect(f.prisma.leave_requests.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: TENANT, organization_id: ORG, staff_id: STAFF_ID },
      take: 2,
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toHaveProperty('reason');
    expect(page.next_cursor).toBe(
      Buffer.from('2026-03-01T00:00:00.000Z|a').toString('base64url'),
    );
    await listLeaveRequests(f.deps, self, {
      scope: 'self',
      cursor: page.next_cursor,
    } as never);
    expect(f.prisma.leave_requests.findMany.mock.calls[1][0].where.OR).toEqual([
      { created_at: { lt: new Date('2026-03-01T00:00:00Z') } },
      { created_at: new Date('2026-03-01T00:00:00Z'), id: { lt: 'a' } },
    ]);
  });

  it('rejects a malformed cursor', async () => {
    const f = fakeDeps();
    await expect(
      listLeaveRequests(f.deps, self, {
        scope: 'self',
        cursor: Buffer.from('nope').toString('base64url'),
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });

  it('managed scope requires the read grant and constrains schools', async () => {
    const f = fakeDeps();
    const page = await listLeaveRequests(f.deps, actor, {
      scope: 'managed',
    } as never);
    expect(page).toEqual({ items: [], next_cursor: null });
    expect(
      f.prisma.leave_requests.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, AND: [expect.anything()] });
    const denied = fakeDeps({ granted: false });
    await expect(
      listLeaveRequests(denied.deps, actor, { scope: 'managed' } as never),
    ).rejects.toBeDefined();
  });

  it('a tenant-wide grant adds no school constraint', async () => {
    const f = fakeDeps();
    f.grants.scopeFor.mockResolvedValue({
      tenantWide: true,
      organizationIds: [],
    });
    await listLeaveRequests(f.deps, actor, { scope: 'managed' } as never);
    expect(f.prisma.leave_requests.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
    });
  });
});

describe('cancelLeaveRequest', () => {
  const body = { intent_id: uuid(3), expected_version: 1 };

  it('answers 404 outside the tenant', async () => {
    const f = fakeDeps();
    await expect(
      cancelLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('a non-owner needs the decide grant in the request school', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ organization_id: OTHER_ORG }),
    );
    await expect(
      cancelLeaveRequest(f.deps, actor, uuid(9), body),
    ).rejects.toBeDefined();
    expect(f.prisma.leave_requests.updateMany).not.toHaveBeenCalled();
  });

  it('replays an already-cancelled request', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'CANCELLED', version: 2 }),
    );
    await expect(
      cancelLeaveRequest(f.deps, self, uuid(9), body),
    ).resolves.toMatchObject({ state: 'CANCELLED' });
    expect(f.prisma.leave_requests.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a terminal state', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'REJECTED' }),
    );
    await expect(
      cancelLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
  });

  it('a lost CAS is stale; an undebited request cancels without a refund', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(req());
    f.prisma.leave_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      cancelLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    await expect(
      cancelLeaveRequest(f.deps, self, uuid(9), body),
    ).resolves.toMatchObject({ state: 'CANCELLED' });
    expect(f.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)).toEqual(['leave.cancelled']);
  });
});

describe('appealLeaveRequest', () => {
  const body = {
    intent_id: uuid(5),
    expected_version: 2,
    reason: 'please',
  } as never;

  it('answers 404 for a request that is not the caller own', async () => {
    const f = fakeDeps();
    await expect(
      appealLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.leave_requests.findFirst.mock.calls[0][0].where).toEqual({
      id: uuid(9),
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
  });

  it('replays an already-appealed request and refuses a non-appealable state', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'APPEALED', version: 3 }),
    );
    await expect(
      appealLeaveRequest(f.deps, self, uuid(9), body),
    ).resolves.toMatchObject({ state: 'APPEALED' });
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'APPROVED', version: 2 }),
    );
    await expect(
      appealLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
    expect(f.prisma.leave_requests.updateMany).not.toHaveBeenCalled();
  });

  it('appeals a rejection under a version CAS and audits it; a lost CAS is stale', async () => {
    const f = fakeDeps();
    f.prisma.leave_requests.findFirst.mockResolvedValue(
      req({ state: 'REJECTED', version: 2 }),
    );
    await expect(
      appealLeaveRequest(f.deps, self, uuid(9), body),
    ).resolves.toMatchObject({ state: 'APPEALED' });
    expect(f.prisma.leave_requests.updateMany.mock.calls[0][0]).toMatchObject({
      where: { version: 2, tenant_id: TENANT },
      data: { state: 'APPEALED', version: 3 },
    });
    expect(auditedTypes(f.audit)).toEqual(['leave.appealed']);
    f.prisma.leave_requests.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      appealLeaveRequest(f.deps, self, uuid(9), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
  });
});
