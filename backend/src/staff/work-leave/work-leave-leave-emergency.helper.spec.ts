import { ErrorCode } from '../../common/errors/error-codes';
import {
  recordEmergencyLeave,
  reconcileEmergencyLeave,
} from './work-leave-leave-emergency.helper';

const actor = { tenantId: 't1', actorUserId: 'u1' };
const body = {
  intent_id: 'i1',
  staff_id: 's1',
  start_date: '2026-03-02',
  end_date: '2026-03-04',
} as never;

function setup(
  scope: unknown = { tenantWide: false, organizationIds: ['org1'] },
) {
  const prisma: Record<string, any> = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 's1', organization_id: 'org1', user_id: 'x' }),
    },
    manual_emergency_leave_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn((a: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'rec1', ...a.data }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    leave_requests: { findFirst: jest.fn() },
  };
  prisma.$transaction = jest.fn((cb: (t: unknown) => unknown) => cb(prisma));
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const grants = { scopeFor: jest.fn().mockResolvedValue(scope) };
  return { prisma, audit, grants, deps: { prisma, audit, grants } as never };
}

const refusalCode = (audit: { logAwait: jest.Mock }) =>
  audit.logAwait.mock.calls.at(-1)?.[0].resourceType;

describe('recordEmergencyLeave', () => {
  it('is refused with an audited denial when no school grants the capability', async () => {
    const s = setup({ tenantWide: false, organizationIds: [] });
    await expect(
      recordEmergencyLeave(s.deps, actor, body),
    ).rejects.toMatchObject({
      code: ErrorCode.WORK_LEAVE_CAPABILITY_NOT_GRANTED,
    });
    expect(refusalCode(s.audit)).toContain('CAPABILITY.NOT_GRANTED');
    expect(s.prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('is not-found for staff outside the granted school and tenant', async () => {
    const s = setup();
    s.prisma.staff.findFirst.mockResolvedValue(null);
    await expect(
      recordEmergencyLeave(s.deps, actor, body),
    ).rejects.toMatchObject({
      code: ErrorCode.WORK_LEAVE_NOT_FOUND,
    });
    expect(s.prisma.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 's1',
      tenant_id: 't1',
      deleted_at: null,
    });
    expect(
      s.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
  });

  it('records minimum identity and dates only, with the audit row in the tx', async () => {
    const s = setup();
    const out = await recordEmergencyLeave(s.deps, actor, body);
    expect(
      s.prisma.manual_emergency_leave_records.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      staff_id: 's1',
      start_date: new Date('2026-03-02T00:00:00.000Z'),
      end_date: new Date('2026-03-04T00:00:00.000Z'),
      recorded_by: 'u1',
      intent_id: 'i1',
    });
    expect(s.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'leave.emergency.recorded',
        resourceId: 'rec1',
        schoolId: 'org1',
      }),
      { tx: s.prisma },
    );
    expect(out).toMatchObject({ id: 'rec1' });
  });

  it('replays a prior record for the same intent without a new effect', async () => {
    const s = setup();
    s.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue({
      id: 'old',
    });
    await expect(recordEmergencyLeave(s.deps, actor, body)).resolves.toEqual({
      id: 'old',
    });
    expect(
      s.prisma.manual_emergency_leave_records.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', intent_id: 'i1' });
    expect(
      s.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an end date before the start date', async () => {
    const s = setup();
    await expect(
      recordEmergencyLeave(s.deps, actor, {
        ...(body as object),
        end_date: '2026-03-01',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_DECISION_INVALID });
    expect(
      s.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
  });
});

describe('reconcileEmergencyLeave', () => {
  const rec = {
    id: 'rec1',
    organization_id: 'org1',
    staff_id: 's1',
    start_date: new Date('2026-03-02T00:00:00Z'),
    end_date: new Date('2026-03-04T00:00:00Z'),
    reconciled_request_id: null as string | null,
  };
  const link = { leave_request_id: 'lr1' } as never;
  const request = (start: string, end: string) => ({
    id: 'lr1',
    start_date: new Date(`${start}T00:00:00Z`),
    end_date: new Date(`${end}T00:00:00Z`),
  });

  function ready(over: Partial<typeof rec> = {}) {
    const s = setup();
    s.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue({
      ...rec,
      ...over,
    });
    s.prisma.leave_requests.findFirst.mockResolvedValue(
      request('2026-03-03', '2026-03-10'),
    );
    return s;
  }

  it('is not-found for an unknown record and for a school outside the grant', async () => {
    const s = setup();
    s.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(null);
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_NOT_FOUND });
    const t = ready({ organization_id: 'orgOther' });
    await expect(
      reconcileEmergencyLeave(t.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_NOT_FOUND });
  });

  it('links exactly once with a conditional update on an unlinked record', async () => {
    const s = ready();
    const out = await reconcileEmergencyLeave(s.deps, actor, 'rec1', link);
    expect(s.prisma.leave_requests.findFirst.mock.calls[0][0].where).toEqual({
      id: 'lr1',
      tenant_id: 't1',
      organization_id: 'org1',
      staff_id: 's1',
    });
    expect(
      s.prisma.manual_emergency_leave_records.updateMany.mock.calls[0][0],
    ).toEqual({
      where: {
        id: 'rec1',
        tenant_id: 't1',
        organization_id: 'org1',
        reconciled_request_id: null,
      },
      data: { reconciled_request_id: 'lr1' },
    });
    expect(out).toMatchObject({ reconciled_request_id: 'lr1' });
    expect(s.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'leave.emergency.reconciled' }),
      { tx: s.prisma },
    );
  });

  it('replays the same link and refuses a different one once reconciled', async () => {
    const s = ready({ reconciled_request_id: 'lr1' });
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).resolves.toMatchObject({ reconciled_request_id: 'lr1' });
    expect(
      s.prisma.manual_emergency_leave_records.updateMany,
    ).not.toHaveBeenCalled();
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', {
        leave_request_id: 'lr2',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_STATE_INVALID });
  });

  it('is not-found when the leave request is not the same staff and school', async () => {
    const s = ready();
    s.prisma.leave_requests.findFirst.mockResolvedValue(null);
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_NOT_FOUND });
  });

  it('refuses a leave request whose dates do not overlap the emergency record', async () => {
    const s = ready();
    s.prisma.leave_requests.findFirst.mockResolvedValue(
      request('2026-03-05', '2026-03-09'),
    );
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_DECISION_INVALID });
    s.prisma.leave_requests.findFirst.mockResolvedValue(
      request('2026-02-20', '2026-03-01'),
    );
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_DECISION_INVALID });
    expect(
      s.prisma.manual_emergency_leave_records.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('refuses when a concurrent reconcile won the conditional update', async () => {
    const s = ready();
    s.prisma.manual_emergency_leave_records.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      reconcileEmergencyLeave(s.deps, actor, 'rec1', link),
    ).rejects.toMatchObject({ code: ErrorCode.WORK_LEAVE_STATE_INVALID });
    expect(
      s.audit.logAwait.mock.calls.some(
        (c) => c[0].resourceType === 'leave.emergency.reconciled',
      ),
    ).toBe(false);
  });
});
