import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { recordDeparture } from './boarding-exeat-departure.helper';
import { recordExeatReturnTransition } from './boarding-exeat-return.helper';
import { approveExeatWithCustodyCheck } from './boarding-exeat-review.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';

/**
 * BP-BOARDING-DEPART-001 (US-06.6 / FR-006). Behaviour proof against a small
 * in-memory fake of the exeat, student, guardian-link and departure rows, so
 * approval, departure, replay, custody recheck and return interact as they do
 * in the transaction.
 */
describe('BPA-BOARDING US-06.6 departure (BP-BOARDING-DEPART-001)', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const ORG = 'school-a';
  const LEAVE = 'e1';
  const actor = 'house-parent-1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const OTHER_SCOPE = { tenantWide: false, organizationIds: ['school-b'] };
  const APPROVED_AT = new Date('2026-03-25T07:00:00Z');
  const DEPARTED = '2026-03-25T08:05:00.000Z';

  type Row = Record<string, unknown>;

  function matches(
    row: Row,
    where: Record<string, unknown> | undefined,
    students: Row[],
  ): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'students') {
        const student = students.find((s) => s.id === row.student_id);
        return !!student && matches(student, value as Row, []);
      }
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });
  }

  function table(rows: Row[], students: Row[]) {
    return {
      rows,
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = rows.find((r) => matches(r, where, students));
        return hit ? { ...hit } : null;
      }),
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where, students)).map((r) => ({ ...r })),
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where, students));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = { id: `row-${rows.length + 1}`, ...data };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  function makeDb(opts: {
    status?: string;
    custody: string | null;
    links?: Row[];
    studentOrg?: string;
  }) {
    const students: Row[] = [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: opts.studentOrg ?? ORG,
        deleted_at: null,
      },
    ];
    const exeats: Row[] = [
      {
        id: LEAVE,
        tenant_id: TENANT,
        student_id: STUDENT,
        status: opts.status ?? 'pending',
        custody_fingerprint: opts.custody,
        policy_version: 1,
        approved_at: null,
        approved_by: null,
        leave_end: new Date('2026-03-27T18:00:00Z'),
        return_intent_id: null,
        return_intent_digest: null,
        sign_out_time: null,
        sign_out_by: null,
        sign_in_time: null,
      },
    ];
    const departures: Row[] = [];
    const discrepancies: Row[] = [];
    const occupancy: Row[] = [];
    const guardianLinks = opts.links ?? [];
    const exeat_requests = table(exeats, students);
    const boarding_departures = table(departures, students);
    const boarding_return_discrepancies = table(discrepancies, students);
    const boarding_occupancy_observations = table(occupancy, students);
    const studentTable = table(students, []);
    const student_guardians = {
      findMany: jest.fn(async () => guardianLinks.map((l) => ({ ...l }))),
    };
    const tx = {
      exeat_requests,
      boarding_departures,
      boarding_return_discrepancies,
      boarding_occupancy_observations,
      students: studentTable,
      student_guardians,
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => ({})),
      },
      boarding_leave_policy_versions: {
        findFirst: jest.fn(async () => ({ version: 1 })),
      },
      boarding_placement_policy_versions: {
        findFirst: jest.fn(async () => ({ version: 1 })),
      },
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return {
      prisma,
      exeats,
      departures,
      discrepancies,
      occupancy,
      exeat_requests,
      boarding_departures,
    };
  }

  const guardian: Row[] = [
    {
      guardian_id: 'g1',
      relationship: 'mother',
      can_pickup: true,
      custody_rights: 'full',
    },
  ];

  async function digestOf(links: Row[]) {
    const tx = { student_guardians: { findMany: async () => links } } as never;
    return computeLeaveCustodyFingerprint(tx, TENANT, STUDENT, SCOPE);
  }

  const input = (over: Partial<Record<string, string>> = {}) => ({
    intent_id: '6f1f8c9e-1d2a-4b3c-8d4e-5f6a7b8c9d0e',
    departed_at: DEPARTED,
    recipient_name: 'Mary Adina',
    recipient_relationship: 'mother',
    ...over,
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: approved leave does not mean the learner departed; only a recorded departure does', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ custody, links: guardian });
    await approveExeatWithCustodyCheck(
      db.prisma,
      LEAVE,
      TENANT,
      'admin-1',
      SCOPE,
      { intentId: 'intent-decide-leave-01', custodySnapshotRef: custody },
    );
    expect(db.exeats[0].status).toBe('approved');
    expect(db.exeats[0].sign_out_time).toBeNull();
    expect(db.departures).toHaveLength(0);

    const departedAt = new Date(Date.now() + 60_000).toISOString();
    await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ departed_at: departedAt }),
      SCOPE,
    );
    expect(db.exeats[0].status).toBe('departed');
    expect(db.exeats[0].sign_out_time).toEqual(new Date(departedAt));
    expect(db.departures).toHaveLength(1);
    expect(db.departures[0]).toMatchObject({
      exeat_id: LEAVE,
      organization_id: ORG,
      recorded_by: actor,
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
    });
  });

  it('BP-BOARDING-DEPART-001 makes a departure its own authorized transition: approval leaves the learner on site, the recorded time and recipient evidence are kept, a replay collapses to one transition and another school is refused', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ custody, links: guardian });

    await approveExeatWithCustodyCheck(
      db.prisma,
      LEAVE,
      TENANT,
      'admin-1',
      SCOPE,
      { intentId: 'intent-decide-leave-02', custodySnapshotRef: custody },
    );

    // Approval is neither a departure nor an arrival, and it records no
    // physical occupancy: only a recorded transition moves the learner.
    expect(db.exeats[0]).toMatchObject({
      status: 'approved',
      sign_out_time: null,
      sign_in_time: null,
    });
    expect(db.departures).toHaveLength(0);
    expect(db.occupancy).toHaveLength(0);

    // The transition carries current scope: a sibling school's actor cannot
    // record it and nothing is written.
    await expect(
      recordDeparture(db.prisma, LEAVE, TENANT, actor, input(), OTHER_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.departures).toHaveLength(0);

    const departedAt = new Date(Date.now() + 60_000).toISOString();
    const recorded = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ departed_at: departedAt }),
      SCOPE,
    );
    expect(recorded).toMatchObject({
      exeat_id: LEAVE,
      organization_id: ORG,
      departed_at: new Date(departedAt),
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
      recorded_by: actor,
    });
    expect(db.exeats[0]).toMatchObject({
      status: 'departed',
      sign_out_time: new Date(departedAt),
    });

    // A duplicated response reconciles to the one true transition.
    const replay = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ departed_at: departedAt }),
      SCOPE,
    );
    expect(replay).toMatchObject({
      id: recorded.id,
      intent_id: recorded.intent_id,
    });
    expect(db.departures).toHaveLength(1);
    expect(db.occupancy).toHaveLength(0);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: a duplicate response with the same intent returns the same transition and writes nothing new', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;

    const first = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    );
    const replay = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    );

    expect(replay).toMatchObject({ id: first.id, intent_id: first.intent_id });
    expect(db.departures).toHaveLength(1);
  });

  it('FR-006 BP-BOARDING-DEPART-001: a departure is recorded only as its own transition with time and recipient evidence; a pending leave and a changed departure time on the same intent are refused', async () => {
    const custody = await digestOf(guardian);
    const pending = makeDb({ status: 'pending', custody, links: guardian });
    const refused = await recordDeparture(
      pending.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((refused as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(pending.departures).toHaveLength(0);
    expect(pending.exeats[0].sign_out_time).toBeNull();

    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;
    const recorded = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    );
    expect(recorded).toMatchObject({
      departed_at: new Date(DEPARTED),
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
      recorded_by: actor,
    });

    const conflicting = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ departed_at: '2026-03-25T09:30:00.000Z' }),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((conflicting as ConflictException).getResponse()).toMatchObject({
      code: 'INTENT_CONFLICT',
    });
    expect(db.departures).toHaveLength(1);
    expect(db.exeats[0].sign_out_time).toEqual(new Date(DEPARTED));
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: the same intent with a different recipient is an INTENT_CONFLICT', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;
    await recordDeparture(db.prisma, LEAVE, TENANT, actor, input(), SCOPE);

    const err = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ recipient_name: 'Someone Else' }),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'INTENT_CONFLICT',
    });
    expect(db.departures).toHaveLength(1);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: a new intent for a leave already departed is ALREADY_DEPARTED', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;
    await recordDeparture(db.prisma, LEAVE, TENANT, actor, input(), SCOPE);

    const err = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ intent_id: '11111111-2222-4333-8444-555555555555' }),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'ALREADY_DEPARTED',
    });
    expect(db.departures).toHaveLength(1);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: a departure on a leave that is still pending is refused as TRANSITION_OUT_OF_ORDER', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'pending', custody, links: guardian });

    const err = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(db.exeats[0].status).toBe('pending');
    expect(db.departures).toHaveLength(0);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: a departure time before the approval is refused as TRANSITION_OUT_OF_ORDER', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = new Date('2026-03-25T09:00:00Z');

    const err = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(db.departures).toHaveLength(0);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: custody changed between approval and departure refuses the departure (CUSTODY_CHANGED)', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: [] });
    db.exeats[0].approved_at = APPROVED_AT;

    const err = await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_CHANGED',
    });
    expect(db.exeats[0].status).toBe('approved');
    expect(db.departures).toHaveLength(0);
  });

  it('FR-006 / BP-BOARDING-DEPART-AC-001: a learner outside the actor school scope is answered as not found', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;

    await expect(
      recordDeparture(db.prisma, LEAVE, TENANT, actor, input(), OTHER_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.departures).toHaveLength(0);
  });

  it('BP-BOARDING-RETURN-AC-001: a return is accepted only after a recorded departure, records the observed arrival, and a second capture is refused and kept', async () => {
    const custody = await digestOf(guardian);
    const db = makeDb({ status: 'approved', custody, links: guardian });
    db.exeats[0].approved_at = APPROVED_AT;
    const arrival = {
      intent_id: '22222222-3333-4444-8555-666666666666',
      arrived_at: '2026-03-27T17:40:00Z',
    };

    await expect(
      recordExeatReturnTransition(
        db.prisma,
        LEAVE,
        TENANT,
        'house-1',
        arrival,
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'TRANSITION_OUT_OF_ORDER' } });
    expect(db.discrepancies).toHaveLength(1);
    expect(db.discrepancies[0]).toMatchObject({
      kind: 'RETURN_WITHOUT_DEPARTURE',
    });

    await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      actor,
      input({ departed_at: '2026-03-27T08:00:00Z' }),
      SCOPE,
    );
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );
    expect(db.exeats[0].status).toBe('returned');
    expect(db.exeats[0].sign_in_time).toEqual(new Date('2026-03-27T17:40:00Z'));
    expect(db.exeats[0].is_late_return).toBe(false);

    const replay = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );
    expect(replay).toMatchObject({ id: LEAVE, status: 'returned' });
    expect(db.discrepancies).toHaveLength(1);

    await expect(
      recordExeatReturnTransition(
        db.prisma,
        LEAVE,
        TENANT,
        'house-1',
        {
          intent_id: '33333333-4444-4555-8666-777777777777',
          arrived_at: '2026-03-27T17:45:00Z',
        },
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'ALREADY_RETURNED' } });
    expect(db.discrepancies).toHaveLength(2);
    expect(db.discrepancies[1]).toMatchObject({ kind: 'DUPLICATE_RETURN' });
    expect(db.exeats[0].sign_in_time).toEqual(new Date('2026-03-27T17:40:00Z'));
  });

  it('refuses when the learner row, the approved row, or the returned row disappears mid-write', async () => {
    const custody = await digestOf(guardian);
    const missingStudent = makeDb({
      status: 'approved',
      custody,
      links: guardian,
    });
    missingStudent.exeats[0].approved_at = APPROVED_AT;
    (
      missingStudent.prisma as unknown as { students: { findFirst: jest.Mock } }
    ).students.findFirst.mockResolvedValue(null);
    await expect(
      recordDeparture(
        missingStudent.prisma,
        LEAVE,
        TENANT,
        actor,
        input(),
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    const lost = makeDb({ status: 'approved', custody, links: guardian });
    lost.exeats[0].approved_at = APPROVED_AT;
    lost.exeat_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    const raced = await recordDeparture(
      lost.prisma,
      LEAVE,
      TENANT,
      actor,
      input(),
      SCOPE,
    ).catch((e: unknown) => e);
    expect((raced as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
      message: 'Leave is no longer approved',
    });

    const returned = makeDb({ status: 'returned', custody, links: guardian });
    const original = returned.exeat_requests.findFirst.getMockImplementation();
    let reads = 0;
    returned.exeat_requests.findFirst.mockImplementation(
      async (args: never) => {
        reads += 1;
        if (reads === 2) return null;
        return original?.(args);
      },
    );
    await expect(
      recordDeparture(returned.prisma, LEAVE, TENANT, actor, input(), SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
