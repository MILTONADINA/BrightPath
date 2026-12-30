import {
  recordEmergencyLeave,
  reconcileEmergencyLeave,
} from './work-leave-leave-emergency.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const record = (over: Record<string, unknown> = {}) => ({
  id: uuid(60),
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  start_date: new Date('2026-04-06'),
  end_date: new Date('2026-04-08'),
  reconciled_request_id: null,
  ...over,
});

describe('recordEmergencyLeave (FR-012 manual procedure)', () => {
  const body = {
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    start_date: '2026-04-06',
    end_date: '2026-04-07',
  };

  it('creates a minimum-identity record and audits it in the same transaction', async () => {
    const f = fakeDeps();
    const row = await recordEmergencyLeave(f.deps, actor, body as never);
    const data =
      f.prisma.manual_emergency_leave_records.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      recorded_by: actor.actorUserId,
      intent_id: uuid(1),
    });
    expect(data).not.toHaveProperty('reason');
    expect(row).toMatchObject({ staff_id: STAFF_ID });
    expect(auditedTypes(f.audit)).toEqual(['leave.emergency.recorded']);
    expect(
      f.prisma.manual_emergency_leave_records.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, intent_id: uuid(1) });
  });

  it('replays the prior record for the same intent without writing', async () => {
    const f = fakeDeps();
    const prior = record();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(prior);
    await expect(
      recordEmergencyLeave(f.deps, actor, body as never),
    ).resolves.toBe(prior);
    expect(
      f.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an inverted date range and audits the refusal', async () => {
    const f = fakeDeps();
    await expect(
      recordEmergencyLeave(f.deps, actor, {
        ...body,
        end_date: '2026-04-01',
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    expect(
      f.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)[0]).toContain('work_leave_refusal:');
  });

  it('denies without the capability grant', async () => {
    const f = fakeDeps({ granted: false });
    await expect(
      recordEmergencyLeave(f.deps, actor, body as never),
    ).rejects.toBeDefined();
    expect(
      f.prisma.manual_emergency_leave_records.create,
    ).not.toHaveBeenCalled();
  });
});

describe('reconcileEmergencyLeave (exactly once)', () => {
  const body = { intent_id: uuid(4), leave_request_id: uuid(9) };
  const req = {
    id: uuid(9),
    start_date: new Date('2026-04-07'),
    end_date: new Date('2026-04-10'),
  };

  it('answers 404 for a record outside the tenant', async () => {
    const f = fakeDeps();
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(
      f.prisma.manual_emergency_leave_records.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: uuid(60), tenant_id: TENANT });
  });

  it('refuses a record in a leaf school outside the actor scope', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(
      record({ organization_id: OTHER_ORG }),
    );
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).rejects.toBeDefined();
    expect(f.prisma.leave_requests.findFirst).not.toHaveBeenCalled();
  });

  it('is idempotent when already reconciled to the same request', async () => {
    const f = fakeDeps();
    const done = record({ reconciled_request_id: uuid(9) });
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(done);
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).resolves.toBe(done);
    expect(
      f.prisma.manual_emergency_leave_records.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('answers 404 when the request is not the same staff/school/tenant', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(
      record(),
    );
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.leave_requests.findFirst.mock.calls[0][0].where).toEqual({
      id: uuid(9),
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
  });

  it('refuses a request whose dates do not overlap the record', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(
      record(),
    );
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      ...req,
      start_date: new Date('2026-05-01'),
      end_date: new Date('2026-05-02'),
    });
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    expect(
      f.prisma.manual_emergency_leave_records.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('links the overlapping request under a NULL-link CAS and audits it', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(
      record(),
    );
    f.prisma.leave_requests.findFirst.mockResolvedValue(req);
    const out = await reconcileEmergencyLeave(f.deps, actor, uuid(60), body);
    expect(out).toMatchObject({ id: uuid(60), reconciled_request_id: uuid(9) });
    expect(
      f.prisma.manual_emergency_leave_records.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ reconciled_request_id: null, tenant_id: TENANT });
    expect(auditedTypes(f.audit)).toEqual(['leave.emergency.reconciled']);
  });

  it('refuses when a concurrent reconcile wins the CAS', async () => {
    const f = fakeDeps();
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(
      record(),
    );
    f.prisma.leave_requests.findFirst.mockResolvedValue(req);
    f.prisma.manual_emergency_leave_records.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
    expect(auditedTypes(f.audit)).not.toContain('leave.emergency.reconciled');
  });
});
