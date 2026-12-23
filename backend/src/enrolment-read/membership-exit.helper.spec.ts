import { AuditService } from '../audit/audit.service';
import { resolveEnrolmentExitCtx } from '../enrollments/enrolment-exit-scope.helper';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  writeEnrolmentExit,
  type EnrolmentExitWrite,
} from '../enrollments/enrolment-exit-write.helper';
import { DAY, prismaDouble } from './enrolment-read-fake.spec-helper';
import {
  findMembershipTarget,
  membershipExitOf,
  openMembershipIds,
  type MembershipEnd,
} from './membership-exit.helper';

const at = new Date('2026-03-02T09:00:00Z');

function endRow(over: Partial<MembershipEnd> = {}): MembershipEnd {
  return {
    id: 'end-1',
    tenant_id: 't1',
    organization_id: 'o1',
    membership_id: 'm1',
    ended_on: at,
    effective_at: at,
    reason_code: 'VOLUNTARY',
    reason_text: null,
    request_digest: 'd1',
    closed_bed_ids: ['bed-1'],
    closed_transport_ids: [],
    created_at: at,
    ...over,
  };
}

function client() {
  return {
    $executeRaw: jest.fn(),
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'm1',
        organization_id: 'o1',
        learner_id: 'l1',
      }),
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'm1', calendar_version_id: 'cal' }]),
    },
    enrolment_membership_ends: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }: { data: Partial<MembershipEnd> }) =>
        Promise.resolve(endRow(data)),
      ),
    },
    academic_calendar_versions: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'cal', academic_year_id: 'y1' }]),
    },
    cohort_section_link_versions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    class_sections: { findMany: jest.fn().mockResolvedValue([]) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'y1' }),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    bed_allocations: {
      findMany: jest.fn().mockResolvedValue([{ id: 'bed-1' }]),
      updateMany: jest.fn(),
    },
    transport_assignments: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn(),
    },
    enrolment_exits: {
      create: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ id: 'x1', created_at: at, ...data }),
      ),
    },
    membership_end_events: { createMany: jest.fn() },
  };
}

const write = (
  enrolmentId: string,
  store?: 'membership',
): EnrolmentExitWrite => ({
  ctx: {
    tenantId: 't1',
    organizationId: 'o1',
    enrolmentId,
    studentId: 'l1',
    actorId: 'a1',
    ...(store ? { store } : {}),
  },
  dto: {
    effective_at: at.toISOString(),
    reason_code: 'VOLUNTARY',
    intent_id: 'i1',
  },
  digest: 'd1',
  effectiveAt: at,
  effectiveDay: DAY('2026-03-02'),
  now: at,
});

function run(tx: object, input: EnrolmentExitWrite) {
  const db = prismaDouble(tx);
  const audit = new AuditService(db);
  jest.spyOn(audit, 'logAwait').mockResolvedValue();
  return writeEnrolmentExit(db, audit, input);
}

describe('FR-014 withdrawal of a membership', () => {
  it('AC4 appends one end fact and closes the holdings of a last membership', async () => {
    const tx = client();
    tx.transport_assignments.findMany.mockResolvedValue([{ id: 'seat-1' }]);
    const out = await run(tx, write('m1', 'membership'));
    expect(out.events.map((e) => e.membership_kind)).toEqual([
      'enrolment',
      'bed',
      'transport',
    ]);
    expect(tx.enrolment_membership_ends.create.mock.calls[0]).toEqual([
      expect.objectContaining({
        data: expect.objectContaining({
          closed_bed_ids: ['bed-1'],
          closed_transport_ids: ['seat-1'],
        }),
      }),
    ]);
    expect(tx.student_enrollments.updateMany).not.toHaveBeenCalled();
    expect(tx.bed_allocations.updateMany).toHaveBeenCalled();
  });

  it('AC4 another open membership keeps the bed', async () => {
    const tx = client();
    tx.enrolment_memberships.findMany.mockResolvedValue([
      { id: 'm1', calendar_version_id: 'cal' },
      { id: 'm2', calendar_version_id: 'cal' },
    ]);
    const out = await run(tx, write('m1', 'membership'));
    expect(out.events).toHaveLength(1);
    expect(tx.bed_allocations.updateMany).not.toHaveBeenCalled();
  });

  it('AC4 replays the same intent, refuses a changed one and a second end', async () => {
    const tx = client();
    tx.enrolment_membership_ends.findFirst.mockResolvedValueOnce(endRow());
    await expect(run(tx, write('m1', 'membership'))).resolves.toMatchObject({
      exit: { id: 'end-1', enrolment_id: 'm1' },
    });
    tx.enrolment_membership_ends.findFirst.mockResolvedValueOnce(
      endRow({ request_digest: 'other' }),
    );
    await expect(run(tx, write('m1', 'membership'))).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    tx.enrolment_membership_ends.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(endRow());
    await expect(run(tx, write('m1', 'membership'))).rejects.toMatchObject({
      code: 'ENROLMENT.EXIT.NOT_ACTIVE',
    });
    expect(tx.enrolment_membership_ends.create).not.toHaveBeenCalled();
  });

  it('AC4 a membership exit without the store is an error, not a success', async () => {
    const { enrolment_memberships: _store, ...tx } = client();
    await expect(run(tx, write('m1', 'membership'))).rejects.toThrow(
      'membership store unavailable',
    );
  });

  it('AC4 a legacy withdrawal also ends the memberships of that year', async () => {
    const tx = client();
    const out = await run(tx, write('e1'));
    expect(out.events.map((e) => e.membership_id)).toEqual([
      'e1',
      'bed-1',
      'm1',
    ]);
    expect(tx.enrolment_membership_ends.create).toHaveBeenCalledTimes(1);
    const noYear = client();
    noYear.student_enrollments.findFirst.mockResolvedValue(null);
    await run(noYear, write('e1'));
    expect(noYear.enrolment_membership_ends.create).not.toHaveBeenCalled();
  });

  it('AC3 the target lookup is scoped and the year filter uses the calendar', async () => {
    const fakes = client();
    const db = prismaDouble(fakes);
    await findMembershipTarget(
      db,
      't1',
      { tenantWide: true, organizationIds: [] },
      'm1',
    );
    expect(fakes.enrolment_memberships.findFirst.mock.calls[0]).toEqual([
      expect.objectContaining({ where: { id: 'm1', tenant_id: 't1' } }),
    ]);
    fakes.enrolment_memberships.findFirst.mockResolvedValue(null);
    await expect(
      findMembershipTarget(
        db,
        't1',
        { tenantWide: false, organizationIds: ['o1'] },
        'm1',
      ),
    ).resolves.toBeNull();
    const school = { tenantId: 't1', organizationId: 'o1' };
    fakes.academic_calendar_versions.findMany.mockResolvedValue([]);
    await expect(openMembershipIds(db, school, 'l1', 'y2')).resolves.toEqual(
      [],
    );
    fakes.enrolment_memberships.findMany.mockResolvedValue([]);
    await expect(openMembershipIds(db, school, 'l1')).resolves.toEqual([]);
    expect(
      membershipExitOf(endRow({ closed_transport_ids: ['seat-1'] })).events,
    ).toHaveLength(3);
    const ended = client();
    ended.enrolment_membership_ends.findMany.mockResolvedValue([
      { membership_id: 'm1' },
    ]);
    await expect(
      openMembershipIds(prismaDouble(ended), school, 'l1'),
    ).resolves.toEqual([]);
  });

  it('AC4 the context and the read resolve a membership id', async () => {
    const fakes = client();
    fakes.student_enrollments.findFirst.mockResolvedValue(null);
    const db = prismaDouble(fakes);
    const actor = {
      tenantId: 't1',
      actorId: 'a1',
      scope: { tenantWide: false, organizationIds: ['o1'] },
    };
    const ctx = await resolveEnrolmentExitCtx(db, actor, 'm1');
    expect(ctx).toMatchObject({ store: 'membership', studentId: 'l1' });
    const exits = new EnrolmentExitService(db as never, {} as never);
    await expect(exits.read(actor, 'm1')).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    fakes.enrolment_membership_ends.findFirst.mockResolvedValue(endRow());
    await expect(exits.read(actor, 'm1')).resolves.toMatchObject({
      enrolment_id: 'm1',
      ended_on: '2026-03-02',
    });
    expect(fakes.enrolment_membership_ends.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          membership_id: 'm1',
          tenant_id: 't1',
          organization_id: 'o1',
        },
      }),
    );
    fakes.enrolment_memberships.findFirst.mockResolvedValue(null);
    await expect(
      resolveEnrolmentExitCtx(db, actor, 'm9'),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
  });
});
