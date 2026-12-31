import { ConflictException } from '@nestjs/common';
import { EnrolmentExitService } from './enrolment-exit.service';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { WITHDRAWAL_TX_MODELS } from './enrolment-exit-write.helper';
import { EnrolmentExitCorrectionController } from './enrolment-exit-correction.controller';
import { DomainException } from '../common/errors/domain.exception';
import {
  RETAINED_HISTORY_CLASSES,
  WITHDRAW_REASON_CODES,
} from '../common/graph-domain-persistence-policy-helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000b2';
const ENROLMENT = '00000000-0000-4000-8000-0000000000c1';
const STUDENT = '00000000-0000-4000-8000-0000000000d1';
const ACTOR = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';
const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));
beforeEach(() =>
  schoolCapabilityGrants.mockResolvedValue([
    { organizationId: SCHOOL, capability: 'BP-PROGRESSION-WITHDRAW-001' },
  ]),
);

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

function harness(
  opts: { otherActive?: number; enrolmentStatusActive?: boolean } = {},
) {
  const exits: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const tx = {
    student_enrollments: {
      count: jest.fn().mockResolvedValue(opts.otherActive ?? 0),
      updateMany: jest.fn().mockResolvedValue({
        count: opts.enrolmentStatusActive === false ? 0 : 1,
      }),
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
        const row = {
          id: 'exit-1',
          created_at: new Date('2026-11-01T06:00:00Z'),
          ...data,
        };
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
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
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
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new EnrolmentExitService(prisma as never, audit as never);
  return { service, prisma, tx, audit, exits, events };
}

describe('BP-PROGRESSION-WITHDRAW-001 enrolment withdrawal', () => {
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 no grant refuses even with a tenant-wide admin label', async () => {
    const h = harness();
    schoolCapabilityGrants.mockResolvedValue([]);
    await expect(
      h.service.withdraw(
        { ...actor, scope: { tenantWide: true, organizationIds: [] } },
        ENROLMENT,
        dto,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(h.prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(h.prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 sibling grant never inherits actor label scope', async () => {
    const h = harness();
    schoolCapabilityGrants.mockResolvedValue([
      {
        organizationId: OTHER_SCHOOL,
        capability: 'BP-PROGRESSION-WITHDRAW-001',
      },
    ]);
    await expect(
      h.service.withdraw(actor, ENROLMENT, dto),
    ).rejects.toMatchObject({ code: 'PERSISTENCE.RESOURCE.NOT_FOUND' });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 a school grant admits without labels and pins the service predicate', async () => {
    const h = harness();
    await expect(
      h.service.withdraw(
        { ...actor, scope: { tenantWide: false, organizationIds: [] } },
        ENROLMENT,
        dto,
      ),
    ).resolves.toMatchObject({ enrolment_id: ENROLMENT });
    expect(h.prisma.student_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: ENROLMENT,
          tenant_id: TENANT,
          students: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
        },
      }),
    );
    expect(h.prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('closes only the active enrolment, bed and transport; history untouched', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(
      view.closed_memberships.map((m) => m.membership_kind).sort(),
    ).toEqual(['bed', 'enrolment', 'transport']);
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

  it('AS-PR-AC11: the withdrawal vacates the bed without a boarding grant and records its actor', async () => {
    const h = harness();
    const boardingGrant = jest.fn().mockResolvedValue(null);
    Object.assign(h.tx, {
      boarding_placement_assignments: { findFirst: boardingGrant },
    });

    await h.service.withdraw(actor, ENROLMENT, dto);

    expect(h.tx.bed_allocations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'vacated' }),
      }),
    );
    expect(boardingGrant).not.toHaveBeenCalled();
    expect(h.exits).toEqual([expect.objectContaining({ actor_id: ACTOR })]);
    expect(h.events).toContainEqual(
      expect.objectContaining({
        membership_kind: 'bed',
        membership_id: 'bed-1',
        exit_id: 'exit-1',
      }),
    );
  });

  it('keeps bed and transport when another active enrolment remains', async () => {
    const h = harness({ otherActive: 1 });
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(view.closed_memberships.map((m) => m.membership_kind)).toEqual([
      'enrolment',
    ]);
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
    await expect(
      h.service.withdraw(actor, ENROLMENT, dto),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    h.prisma.student_enrollments.findFirst.mockResolvedValueOnce(null);
    await expect(
      h.service.withdraw(actor, ENROLMENT, dto),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a terminal enrolment and a future effective time', async () => {
    const h = harness({ enrolmentStatusActive: false });
    await expect(
      h.service.withdraw(actor, ENROLMENT, dto),
    ).rejects.toBeInstanceOf(ConflictException);
    const future = harness();
    await expect(
      future.service.withdraw(actor, ENROLMENT, {
        ...dto,
        effective_at: '2999-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION.FIELD_INVALID' } });
  });
});

describe('BP-PROGRESSION-WITHDRAW-001 FR-010 completion', () => {
  function recordingTx(tx: object) {
    const touched = new Set<string>();
    const proxy = new Proxy(tx, {
      get(target, prop, receiver) {
        if (typeof prop === 'string') touched.add(prop);
        return Reflect.get(target, prop, receiver);
      },
    });
    return { proxy, touched };
  }

  it('0210-R04/0557: the transaction touches only membership and exit models', async () => {
    const h = harness();
    const { proxy, touched } = recordingTx(h.tx);
    h.prisma.$transaction.mockImplementation(
      async (fn: (t: unknown) => unknown) => fn(proxy),
    );
    await h.service.withdraw(actor, ENROLMENT, dto);
    for (const model of touched) {
      expect(WITHDRAWAL_TX_MODELS as readonly string[]).toContain(model);
    }
    expect(touched.has('invoices')).toBe(false);
    expect(touched.has('grades')).toBe(false);
    expect(touched.has('audit_logs')).toBe(false);
  });

  it('0213-R01: exit stays a voluntary withdrawal and implies no other decision', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, dto);
    expect(view.exit_kind).toBe('VOLUNTARY_WITHDRAWAL');
    expect(view.implied_decisions).toEqual([]);
  });

  it('0213-R01/0557: allegation, exclusion and exit-interview inputs are refused before any read', async () => {
    for (const extra of [
      { allegation: 'theft' },
      { reason_code: 'INVOLUNTARY_EXCLUSION' },
      { exit_interview: { completed: false } },
      { score_change: 1 },
    ]) {
      const h = harness();
      const body = { ...dto, ...extra } as unknown as WithdrawEnrollmentDto;
      if ('reason_code' in extra) {
        // Rejected by the DTO enum at the pipe; the service never sees it as voluntary.
        expect(WITHDRAW_REASON_CODES as readonly string[]).not.toContain(
          extra.reason_code,
        );
        continue;
      }
      await expect(
        h.service.withdraw(actor, ENROLMENT, body),
      ).rejects.toMatchObject({
        response: { code: 'VALIDATION.FIELD_INVALID' },
      });
      expect(h.prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
    }
  });

  it('0557: a withdrawal without any exit interview is permitted', async () => {
    const h = harness();
    const view = await h.service.withdraw(actor, ENROLMENT, {
      effective_at: dto.effective_at,
      reason_code: 'VOLUNTARY',
      intent_id: INTENT,
    });
    expect(view.exit_id).toBe('exit-1');
    expect(view.retained_history).toEqual([...RETAINED_HISTORY_CLASSES]);
  });

  it('GET exit: a foreign-tenant or null-scope row answers the same opaque 404', async () => {
    const h = harness();
    await h.service.withdraw(actor, ENROLMENT, dto);
    expect((await h.service.read(actor, ENROLMENT)).enrolment_id).toBe(
      ENROLMENT,
    );
    const stored = h.exits[0];
    for (const leak of [
      { tenant_id: 'foreign-tenant' },
      { organization_id: null },
      { organization_id: OTHER_SCHOOL },
    ]) {
      h.prisma.enrolment_exits.findFirst.mockResolvedValueOnce({
        ...stored,
        ...leak,
      });
      await expect(h.service.read(actor, ENROLMENT)).rejects.toMatchObject({
        response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
      });
    }
    h.prisma.enrolment_exits.findFirst.mockResolvedValueOnce(null);
    await expect(h.service.read(actor, ENROLMENT)).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
  });

  it('corrections are disabled before any domain read', () => {
    const controller = new EnrolmentExitCorrectionController();
    expect(() =>
      controller.append(ENROLMENT, {
        intent_id: INTENT,
        reason_text: 'date wrong',
      }),
    ).toThrow(DomainException);
    try {
      controller.append(ENROLMENT, { intent_id: INTENT });
    } catch (error) {
      expect((error as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
  });
});
