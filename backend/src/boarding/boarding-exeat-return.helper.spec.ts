import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { recordExeatReturnTransition } from './boarding-exeat-return.helper';
import { listOpenReturnDiscrepancies } from './boarding-return-discrepancy.helper';

/**
 * FR-008 (BP-BOARDING-RETURN-001): an observed return records the arrival the
 * house parent supplies, not the expected return time, and restores occupancy
 * exactly once; duplicate captures are kept for reconciliation. Behaviour proof
 * against an in-memory fake of the exeat, student, discrepancy and occupancy
 * rows, driven through the same transaction the return route uses.
 */
describe('FR-008 return observation and occupancy restore (BP-BOARDING-RETURN-001)', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const ORG = 'school-a';
  const LEAVE = 'e1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const LEAVE_END = new Date('2026-03-27T18:00:00Z');
  const SIGNED_OUT = new Date('2026-03-25T08:00:00Z');
  const ARRIVED = '2026-03-27T17:40:00Z';

  type Row = Record<string, unknown>;

  function matches(row: Row, where: Row | undefined, students: Row[]): boolean {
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

  function table(rows: Row[], students: Row[], defaults: Row = {}) {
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
        // Column defaults the migration declares are applied by the database,
        // so the fake applies them too (e.g. status 'open' on a discrepancy).
        const created = { id: `row-${rows.length + 1}`, ...defaults, ...data };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  function makeDb(status: string) {
    const students: Row[] = [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
    ];
    const exeats: Row[] = [
      {
        id: LEAVE,
        tenant_id: TENANT,
        student_id: STUDENT,
        status,
        sign_out_time: status === 'departed' ? SIGNED_OUT : null,
        leave_end: LEAVE_END,
        is_late_return: false,
        return_intent_id: null,
        return_intent_digest: null,
        sign_in_time: null,
      },
    ];
    const discrepancies: Row[] = [];
    const occupancy: Row[] = [];
    const incidents = {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async () => ({})),
    };
    const clinic_visits = {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async () => ({})),
    };
    const tx = {
      exeat_requests: table(exeats, students),
      students: table(students, []),
      boarding_return_discrepancies: table(discrepancies, students, {
        status: 'open',
      }),
      boarding_occupancy_observations: table(occupancy, students),
      incidents,
      clinic_visits,
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return {
      prisma,
      exeats,
      discrepancies,
      occupancy,
      tx,
      incidents,
      clinic_visits,
    };
  }

  const arrival = {
    intent_id: '22222222-3333-4444-8555-666666666666',
    arrived_at: ARRIVED,
  };

  it('FR-008 the sign-in time is the observed arrival, not the expected return time, and the occupancy observation carries it', async () => {
    const db = makeDb('departed');

    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );

    expect(db.exeats[0].sign_in_time).toEqual(new Date(ARRIVED));
    expect(db.exeats[0].sign_in_time).not.toEqual(LEAVE_END);
    expect(db.exeats[0].is_late_return).toBe(false);
    expect(db.occupancy).toHaveLength(1);
    expect(db.occupancy[0]).toMatchObject({
      student_id: STUDENT,
      organization_id: ORG,
      physical_state: 'PRESENT',
      uncertain: false,
      observed_at: new Date(ARRIVED),
      observed_by: 'house-1',
    });
  });

  it('FR-008 a duplicate capture under the same intent restores occupancy once and writes nothing new', async () => {
    const db = makeDb('departed');
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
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

    expect(db.occupancy).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(0);
  });

  it('FR-008 a second capture under a new intent is kept as a discrepancy and does not restore occupancy again', async () => {
    const db = makeDb('departed');
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );

    const err = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      {
        intent_id: '33333333-4444-4555-8666-777777777777',
        arrived_at: '2026-03-27T17:45:00Z',
      },
      SCOPE,
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'ALREADY_RETURNED',
    });
    expect(db.occupancy).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(1);
    expect(db.discrepancies[0]).toMatchObject({ kind: 'DUPLICATE_RETURN' });
  });

  it('BP-BOARDING-RETURN-001 records the observed arrival not the expected time, restores occupancy once on a duplicate capture, keeps the unresolved discrepancy visible to welfare actors and closes no incident or health workflow', async () => {
    const db = makeDb('departed');

    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );
    // The observed arrival the house parent supplies, never leave_end.
    expect(db.exeats[0].sign_in_time).toEqual(new Date(ARRIVED));
    expect(db.exeats[0].sign_in_time).not.toEqual(LEAVE_END);
    expect(db.occupancy).toHaveLength(1);

    // A duplicate capture restores occupancy exactly once.
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    );
    expect(db.occupancy).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(0);

    // A second capture under another intent is refused, kept open, and stays
    // visible to the authorized welfare audience without restoring occupancy
    // a second time.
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
    expect(db.occupancy).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(1);
    expect(db.discrepancies[0]).toMatchObject({
      kind: 'DUPLICATE_RETURN',
      status: 'open',
    });
    const open = await listOpenReturnDiscrepancies(
      db.prisma,
      TENANT,
      100,
      SCOPE,
    );
    expect(open.map((row: { id: string }) => row.id)).toEqual([
      db.discrepancies[0].id,
    ]);

    // Nothing closes an incident or a clinical workflow.
    expect(db.incidents.updateMany).not.toHaveBeenCalled();
    expect(db.incidents.create).not.toHaveBeenCalled();
    expect(db.clinic_visits.updateMany).not.toHaveBeenCalled();
    expect(db.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('FR-008 a return without a recorded departure restores no occupancy and is kept for reconciliation', async () => {
    const db = makeDb('approved');

    const err = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(db.occupancy).toHaveLength(0);
    expect(db.discrepancies).toHaveLength(1);
    expect(db.exeats[0].status).toBe('approved');
  });

  it('answers not found when the leave is missing on the first or second read', async () => {
    const db = makeDb('departed');
    const missing = await recordExeatReturnTransition(
      db.prisma,
      'missing',
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    ).catch((e: unknown) => e);
    expect(missing).toBeInstanceOf(NotFoundException);

    db.tx.exeat_requests.findFirst
      .mockResolvedValueOnce({ student_id: STUDENT })
      .mockResolvedValueOnce(null);
    const gone = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    ).catch((e: unknown) => e);
    expect(gone).toBeInstanceOf(NotFoundException);
  });

  it('collapses a retried refusal and refuses an arrival before departure', async () => {
    const db = makeDb('returned');
    const again = {
      intent_id: '33333333-4444-4555-8666-777777777777',
      arrived_at: ARRIVED,
    };
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      again,
      SCOPE,
    ).catch(() => undefined);
    expect(db.discrepancies).toHaveLength(1);
    const retry = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      again,
      SCOPE,
    ).catch((e: unknown) => e);
    expect((retry as ConflictException).getResponse()).toMatchObject({
      code: 'ALREADY_RETURNED',
    });
    expect(db.discrepancies).toHaveLength(1);

    const early = makeDb('departed');
    const before = await recordExeatReturnTransition(
      early.prisma,
      LEAVE,
      TENANT,
      'house-1',
      {
        intent_id: '44444444-5555-4666-8777-888888888888',
        arrived_at: '2026-03-24T08:00:00Z',
      },
      SCOPE,
    ).catch((e: unknown) => e);
    expect((before as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(early.discrepancies[0]).toMatchObject({
      kind: 'RETURN_BEFORE_DEPARTURE',
    });
  });

  it('refuses when the departed row is no longer departed at write time', async () => {
    const db = makeDb('departed');
    db.tx.exeat_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    const lost = await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      'house-1',
      arrival,
      SCOPE,
    ).catch((e: unknown) => e);
    expect((lost as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
      message: 'Leave is no longer departed',
    });
    expect(db.occupancy).toHaveLength(0);
  });
});
