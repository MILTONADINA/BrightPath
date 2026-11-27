import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { approveExeatWithCustodyCheck } from './boarding-exeat-review.helper';
import { recordDeparture } from './boarding-exeat-departure.helper';
import { recordExeatReturnTransition } from './boarding-exeat-return.helper';
import { recordHandover } from './boarding-handover.helper';
import {
  DORMITORY_DASHBOARD_NOTICE,
  getDormitoryDashboard,
} from './boarding-dormitory-dashboard.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';

/**
 * BP-BOARDING-CUSTODY-001 (US-06.1 / FR-001): placement, leave and return stay
 * separate transitions. Approval marks neither departure nor return, handover
 * rechecks the recipient's authority now, a duplicate return reconciles once,
 * and the dormitory dashboard exposes no welfare or clinical detail. Driven
 * through the real leave-decision, departure, handover, return and dashboard
 * helpers over one shared in-memory transaction, so the facts interact the way
 * they do in the database.
 */
describe('BPA-BOARDING US-06.1 custody separation (BP-BOARDING-CUSTODY-001)', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const STUDENT = 'student-1';
  const OTHER_STUDENT = 'student-2';
  const LEAVE = 'e1';
  const DORM = '40000000-0000-4000-8000-000000000001';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const APPROVER = 'approver-1';
  const HOUSE = 'house-parent-1';
  const GATE = 'gate-1';
  const AUTH_OK = 'auth-1';
  const AUTH_OTHER_LEARNER = 'auth-2';
  const AUTH_DISPUTED = 'auth-3';
  const INTENT_APPROVE = '11111111-1111-4111-8111-111111111111';
  const INTENT_DEPART = '22222222-2222-4222-8222-222222222222';
  const INTENT_HANDOVER = '33333333-3333-4333-8333-333333333333';
  const INTENT_RETURN = '44444444-4444-4444-8444-444444444444';
  /** Transitions must follow the approval the helper stamps with now(). */
  function timesAfter(approvedAt: Date) {
    const at = (minutes: number) =>
      new Date(approvedAt.getTime() + minutes * 60_000).toISOString();
    return { departed: at(5), handedOver: at(10), arrived: at(15) };
  }

  type Row = Record<string, unknown>;

  function matches(row: Row, where: Row | undefined, students: Row[]): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'students') {
        const student = students.find((s) => s.id === row.student_id);
        return !!student && matches(student, value as Row, []);
      }
      if (Array.isArray(value)) return false;
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      if (value && typeof value === 'object') return true;
      return row[key] === value;
    });
  }

  function table(rows: Row[], students: Row[], defaults: Row = {}) {
    return {
      findFirst: jest.fn(async ({ where }: { where?: Row } = {}) => {
        const hit = rows.find((r) => matches(r, where, students));
        return hit ? { ...hit } : null;
      }),
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where, students)).map((r) => ({ ...r })),
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where, students)).length,
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where, students));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = { id: `row-${rows.length + 1}`, ...defaults, ...data };
        rows.push(created);
        return { ...created };
      }),
    };
  }

  function makeDb(custody: string) {
    const students: Row[] = [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      },
      {
        id: OTHER_STUDENT,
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
        status: 'pending',
        approved_at: null,
        approved_by: null,
        sign_out_time: null,
        sign_out_by: null,
        sign_in_time: null,
        leave_end: new Date('2026-03-27T18:00:00Z'),
        custody_fingerprint: custody,
        policy_version: 1,
        return_intent_id: null,
        return_intent_digest: null,
      },
    ];
    const departures: Row[] = [];
    const handovers: Row[] = [];
    const discrepancies: Row[] = [];
    const occupancy: Row[] = [];
    const authorizations: Row[] = [
      {
        id: AUTH_OK,
        tenant_id: TENANT,
        organization_id: ORG,
        student_id: STUDENT,
        status: 'active',
        recipient_user_id: 'recipient-1',
      },
      {
        id: AUTH_OTHER_LEARNER,
        tenant_id: TENANT,
        organization_id: ORG,
        student_id: OTHER_STUDENT,
        status: 'active',
        recipient_user_id: 'recipient-2',
      },
      {
        id: AUTH_DISPUTED,
        tenant_id: TENANT,
        organization_id: ORG,
        student_id: STUDENT,
        status: 'disputed',
        recipient_user_id: 'recipient-3',
      },
    ];
    const auditLogs: Row[] = [];
    const tx = {
      exeat_requests: table(exeats, students),
      boarding_departures: table(departures, students),
      boarding_handovers: table(handovers, students),
      boarding_return_discrepancies: table(discrepancies, students, {
        status: 'open',
      }),
      boarding_occupancy_observations: table(occupancy, students),
      boarding_recipient_authorizations: table(authorizations, students),
      students: table(students, []),
      student_guardians: {
        findMany: jest.fn(async () => [
          {
            id: 'link-1',
            guardian_id: 'g1',
            relationship: 'mother',
            can_pickup: true,
            custody_rights: 'full',
          },
        ]),
      },
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }: { data: Row }) => ({ ...data })),
      },
      boarding_leave_policy_versions: {
        findFirst: jest.fn(async () => ({ version: 1 })),
      },
      boarding_placement_policy_versions: {
        findFirst: jest.fn(async () => ({ version: 1 })),
      },
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          auditLogs.push(data);
          return { ...data };
        }),
      },
      dormitories: {
        findFirst: jest.fn(async ({ where }: { where?: Row } = {}) =>
          matches(
            {
              id: DORM,
              tenant_id: TENANT,
              organization_id: ORG,
              name: 'Hall A',
              capacity: 40,
            },
            where,
            [],
          )
            ? { id: DORM, name: 'Hall A', capacity: 40 }
            : null,
        ),
      },
      dormitory_rooms: { count: jest.fn(async () => 1) },
      bed_allocations: { count: jest.fn(async () => 1) },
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
      handovers,
      discrepancies,
      occupancy,
      auditLogs,
    };
  }

  async function digestOf() {
    const tx = {
      student_guardians: {
        findMany: async () => [
          {
            id: 'link-1',
            guardian_id: 'g1',
            relationship: 'mother',
            can_pickup: true,
            custody_rights: 'full',
          },
        ],
      },
    } as never;
    return computeLeaveCustodyFingerprint(tx, TENANT, STUDENT, SCOPE);
  }

  it('BP-BOARDING-CUSTODY-001 keeps approval, handover and return separate: approval marks no departure or return, handover rechecks a currently authorized recipient, a duplicate return reconciles once and the dashboard exposes no welfare or clinical detail', async () => {
    const custody = await digestOf();
    const db = makeDb(custody);

    await approveExeatWithCustodyCheck(
      db.prisma,
      LEAVE,
      TENANT,
      APPROVER,
      SCOPE,
      { intentId: INTENT_APPROVE, custodySnapshotRef: custody },
    );
    // Approving leave marks neither a departure nor a return.
    expect(db.exeats[0]).toMatchObject({
      status: 'approved',
      approved_by: APPROVER,
      sign_out_time: null,
      sign_out_by: null,
      sign_in_time: null,
    });
    expect(db.departures).toHaveLength(0);
    expect(db.handovers).toHaveLength(0);
    expect(db.occupancy).toHaveLength(0);

    const approvedAt = db.exeats[0].approved_at as Date;
    const times = timesAfter(approvedAt);
    await recordDeparture(
      db.prisma,
      LEAVE,
      TENANT,
      HOUSE,
      {
        intent_id: INTENT_DEPART,
        departed_at: times.departed,
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );
    expect(db.departures).toHaveLength(1);
    expect(db.exeats[0].status).toBe('departed');

    // Handover rechecks the recipient now: another learner's authorization and
    // a disputed authorization are both refused, and nothing is written.
    await expect(
      recordHandover(
        db.prisma,
        LEAVE,
        TENANT,
        GATE,
        {
          intent_id: INTENT_HANDOVER,
          leave_id: LEAVE,
          recipient_authorization_id: AUTH_OTHER_LEARNER,
          handed_over_at: times.handedOver,
          evidence_ref: 'gate-log-1',
        },
        SCOPE,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RECIPIENT_NOT_AUTHORIZED' },
    });
    await expect(
      recordHandover(
        db.prisma,
        LEAVE,
        TENANT,
        GATE,
        {
          intent_id: INTENT_HANDOVER,
          leave_id: LEAVE,
          recipient_authorization_id: AUTH_DISPUTED,
          handed_over_at: times.handedOver,
          evidence_ref: 'gate-log-1',
        },
        SCOPE,
      ),
    ).rejects.toMatchObject({ response: { code: 'DISPUTED' } });
    expect(db.handovers).toHaveLength(0);

    // The recipient's current authorization is what admits the handover.
    const handover = await recordHandover(
      db.prisma,
      LEAVE,
      TENANT,
      GATE,
      {
        intent_id: INTENT_HANDOVER,
        leave_id: LEAVE,
        recipient_authorization_id: AUTH_OK,
        handed_over_at: times.handedOver,
        evidence_ref: 'gate-log-1',
      },
      SCOPE,
    );
    expect(handover).toMatchObject({
      exeat_id: LEAVE,
      recipient_authorization_id: AUTH_OK,
      evidence_ref: 'gate-log-1',
      recorded_by: GATE,
    });
    expect(db.handovers).toHaveLength(1);
    expect(db.auditLogs).toHaveLength(1);

    // A duplicate return reconciles to one transition and one occupancy fact.
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      HOUSE,
      { intent_id: INTENT_RETURN, arrived_at: times.arrived },
      SCOPE,
    );
    await recordExeatReturnTransition(
      db.prisma,
      LEAVE,
      TENANT,
      HOUSE,
      { intent_id: INTENT_RETURN, arrived_at: times.arrived },
      SCOPE,
    );
    expect(db.exeats[0]).toMatchObject({
      status: 'returned',
      sign_in_time: new Date(times.arrived),
    });
    expect(db.occupancy).toHaveLength(1);
    expect(db.discrepancies).toHaveLength(0);
    // The handover fact is unchanged by the return: the transitions are
    // distinct facts, not one row rewritten.
    expect(db.handovers).toHaveLength(1);

    // The dormitory dashboard carries counts and statuses only.
    const dashboard = await getDormitoryDashboard(
      db.prisma,
      TENANT,
      DORM,
      SCOPE,
    );
    expect(dashboard.notice).toBe(DORMITORY_DASHBOARD_NOTICE);
    expect(Object.keys(dashboard).sort()).toEqual(
      [
        'counts',
        'dormitory_id',
        'name',
        'notice',
        'physical_state_counts',
      ].sort(),
    );
    expect(dashboard.counts).toMatchObject({
      capacity: 40,
      placements: 1,
      pending_leave_requests: 0,
      leave_not_returned: 0,
    });
    expect(dashboard.physical_state_counts).toEqual({ NOT_RECORDED: 1 });
    expect(JSON.stringify(dashboard)).not.toMatch(
      /welfare|health|clinical|counsel|diagnos|medicat|guardian|contact|phone/i,
    );
  });

  it('BP-BOARDING-CUSTODY-001 answers a learner outside the actor school the same as one that does not exist', async () => {
    const custody = await digestOf();
    const db = makeDb(custody);
    await approveExeatWithCustodyCheck(
      db.prisma,
      LEAVE,
      TENANT,
      APPROVER,
      SCOPE,
      { intentId: INTENT_APPROVE, custodySnapshotRef: custody },
    );

    const times = timesAfter(db.exeats[0].approved_at as Date);
    await expect(
      recordDeparture(
        db.prisma,
        LEAVE,
        TENANT,
        HOUSE,
        {
          intent_id: INTENT_DEPART,
          departed_at: times.departed,
          recipient_name: 'Mary Adina',
          recipient_relationship: 'mother',
        },
        { tenantWide: false, organizationIds: ['school-b'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.departures).toHaveLength(0);
  });
});
