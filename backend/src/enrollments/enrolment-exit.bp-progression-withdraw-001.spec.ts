import { ConflictException } from '@nestjs/common';
import { EnrolmentExitService } from './enrolment-exit.service';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000b2';
const ENROLMENT = '00000000-0000-4000-8000-0000000000c1';
const STUDENT = '00000000-0000-4000-8000-0000000000d1';
const ACTOR = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';

const actor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

const dto: WithdrawEnrollmentDto = {
  effective_at: '2026-11-01T08:00:00+03:00',
  reason_code: 'VOLUNTARY',
  intent_id: INTENT,
};

function harness(opts: { otherActive?: number; enrolmentStatusActive?: boolean } = {}) {
  const exits: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const tx = {
    student_enrollments: {
      count: jest.fn().mockResolvedValue(opts.otherActive ?? 0),
      updateMany: jest
        .fn()
        .mockResolvedValue({ count: opts.enrolmentStatusActive === false ? 0 : 1 }),
      findFirst: jest.fn().mockResolvedValue({ id: ENROLMENT }),
    },
    bed_allocations: {
      findMany: jest.fn().mockResolvedValue([{ id: 'bed-1' }]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    transport_assignments: {
      findMany: jest.fn().mockResolvedValue([{ id: 'seat-1' }]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    enrolment_exits: {
      create: jest.fn(async ({ data }) => {
        const row = { id: 'exit-1', created_at: new Date('2026-11-01T06:00:00Z'), ...data };
        exits.push(row);
        return row;
      }),
    },
    membership_end_events: {
      createMany: jest.fn(async ({ data }) => {
        events.push(...data);
        return { count: data.length };
      }),
    },
    invoices: { update: jest.fn(), updateMany: jest.fn(), delete: jest.fn() },
    grades: { update: jest.fn(), updateMany: jest.fn(), delete: jest.fn() },
    audit_logs: { update: jest.fn(), delete: jest.fn() },
  };
  const prisma = {
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({
        id: ENROLMENT,
        student_id: STUDENT,
        students: { organization_id: SCHOOL },
      }),
    },
    enrolment_exits: {
      findFirst: jest.fn(async ({ where }) => {
        const hit = exits.find((e) =>
          Object.entries(where).every(([k, v]) => e[k] === v),
        );
        return hit ?? null;
      }),
    },
    membership_end_events: {
      findMany: jest.fn(async () =>
        events.map((e) => ({
          membership_kind: e.membership_kind,
          membership_id: e.membership_id,
          ended_at: e.ended_at,
        })),
      ),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }) },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new EnrolmentExitService(prisma as never, audit as never);
  return { service, prisma, tx, audit, exits, events };
}

describe('BP-PROGRESSION-WITHDRAW-001 enrolment withdrawal', () => {
  it('closes only the active enrolment, bed and transport; history untouched', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(view.closed_memberships.map((m) => m.membership_kind).sort()).toEqual([
      'bed',
      'enrolment',
      'transport',
    ]);
    expect(view.retained_history).toEqual(
      expect.arrayContaining(['financial', 'academic', 'audit', 'obligations']),
    );
    expect(h.tx.invoices.update).not.toHaveBeenCalled();
    expect(h.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(h.tx.grades.updateMany).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.delete).not.toHaveBeenCalled();
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: ENROLMENT }),
      { tx: h.tx },
    );
  });

  it('keeps bed and transport when another active enrolment remains', async () => {
    const h = harness({ otherActive: 1 });
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(view.closed_memberships.map((m) => m.membership_kind)).toEqual(['enrolment']);
    expect(h.tx.bed_allocations.updateMany).not.toHaveBeenCalled();
  });

  it('accepts a voluntary withdrawal without any reason text', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(view.reason_text).toBeNull();
    expect(view.reason_code).toBe('VOLUNTARY');
  });

  it('replays the same intent with the same body and refuses a changed request', async () => {
    const h = harness();
    const first = await h.service.withdraw(actor, ENROLMENT, dto);
    const again = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(again).toEqual(first);
    expect(h.tx.enrolment_exits.create).toHaveBeenCalledTimes(1);
    await expect(
      h.service.withdraw(actor, ENROLMENT, { ...dto, reason_text: 'moved' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('denies a sibling-school or foreign enrolment before disclosure', async () => {
    const h = harness();
    h.prisma.student_enrollments.findFirst.mockResolvedValueOnce({
      id: ENROLMENT,
      student_id: STUDENT,
      students: { organization_id: OTHER_SCHOOL },
    });
    await expect(h.service.withdraw(actor, ENROLMENT, dto)).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    h.prisma.student_enrollments.findFirst.mockResolvedValueOnce(null);
    await expect(h.service.withdraw(actor, ENROLMENT, dto)).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a terminal enrolment and a future effective time', async () => {
    const h = harness({ enrolmentStatusActive: false });
    await expect(h.service.withdraw(actor, ENROLMENT, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    const future = harness();
    await expect(
      future.service.withdraw(actor, ENROLMENT, {
        ...dto,
        effective_at: '2999-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION.FIELD_INVALID' } });
  });
});
