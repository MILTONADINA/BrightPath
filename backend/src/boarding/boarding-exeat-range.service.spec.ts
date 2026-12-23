import { createHash } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { BoardingExeatService } from './boarding-exeat.service';
import { PrismaService } from '../prisma/prisma.service';
import { recordHandover } from './boarding-handover.helper';

/**
 * Locking tests for the range/bounds invariants on boarding writes. Each asserts
 * the guard fires BEFORE any DB access, so removing the guard (the pre-fix state)
 * would let an inverted/over-paid row persist.
 */
describe('BoardingExeatService range/bounds guards', () => {
  const explodingPrisma = {
    students: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before range validation');
      }),
    },
    exeat_requests: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before range validation');
      }),
      create: jest.fn(() => {
        throw new Error('create must not be reached');
      }),
    },
    hostel_allocations: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before bounds validation');
      }),
    },
    mess_bills: {
      create: jest.fn(() => {
        throw new Error('create must not be reached');
      }),
    },
  };
  const service = new BoardingExeatService(
    explodingPrisma as unknown as PrismaService,
  );

  it('rejects an exeat request whose leave_end is before leave_start', async () => {
    await expect(
      service.createExeatRequest({
        tenant_id: 't1',
        student_id: 's1',
        leave_start: new Date('2026-07-20T00:00:00Z'),
        leave_end: new Date('2026-07-18T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a mess bill whose amount_paid exceeds total_amount', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: 100,
        amount_paid: 150,
        billing_period_start: new Date('2026-07-01T00:00:00Z'),
        billing_period_end: new Date('2026-07-31T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('compares exact decimal bill amounts beyond IEEE safe precision', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: '9007199254740992.00',
        amount_paid: '9007199254740992.01',
        billing_period_start: new Date('2026-07-01T00:00:00Z'),
        billing_period_end: new Date('2026-07-31T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a mess bill whose billing_period_end is before billing_period_start', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: 100,
        amount_paid: 10,
        billing_period_start: new Date('2026-07-31T00:00:00Z'),
        billing_period_end: new Date('2026-07-01T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('R63: rejects an UPDATE that pushes amount_paid past total_amount (parity with create)', async () => {
    const prisma = {
      mess_bills: {
        // Existing bill: total 100, nothing paid. The partial PATCH sends only
        // amount_paid, so the guard must merge it over the stored total.
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'mb1', total_amount: 100, amount_paid: 0 }),
        update: jest.fn(() => {
          throw new Error('update must not be reached');
        }),
        updateMany: jest.fn(() => {
          throw new Error('updateMany must not be reached');
        }),
      },
    };
    const svc = new BoardingExeatService(prisma as unknown as PrismaService);
    await expect(
      svc.updateMessBill('mb1', { amount_paid: 150 } as never, 't1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.mess_bills.update).not.toHaveBeenCalled();
    expect(prisma.mess_bills.updateMany).not.toHaveBeenCalled();
  });
});

/**
 * BPA-BOARDING D3 (feature 06): behaviour proofs through the real
 * BoardingExeatService and handover helper against one stateful in-memory
 * world (exeat row, guardian links, policy, decisions, departures, handovers,
 * recipient authorizations, return discrepancies, occupancy observations).
 */
describe('BPA-BOARDING D3', () => {
  const TENANT = 'tenant-1';
  const ORG = 'school-a';
  const STUDENT = 'student-1';
  const LEAVE = 'e1';
  const SCOPE = { tenantWide: false, organizationIds: [ORG] };
  const APPROVED_AT = new Date('2026-03-25T07:00:00Z');
  const LEAVE_END = new Date('2026-03-27T18:00:00Z');

  type Row = Record<string, unknown>;

  function matches(row: Row, where: Row | undefined): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'students') return true; // the fixture learner is live and in scope
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      if (value === null) return row[key] === null || row[key] === undefined;
      return row[key] === value;
    });
  }

  function table(rows: Row[]) {
    return {
      rows,
      findFirst: jest.fn(
        async ({
          where,
          orderBy,
        }: { where?: Row; orderBy?: { version?: string } } = {}) => {
          const hits = rows.filter((r) => matches(r, where));
          if (orderBy?.version === 'desc') {
            hits.sort((a, b) => Number(b.version) - Number(a.version));
          }
          return hits[0] ? { ...hits[0] } : null;
        },
      ),
      findMany: jest.fn(async ({ where }: { where?: Row } = {}) =>
        rows.filter((r) => matches(r, where)).map((r) => ({ ...r })),
      ),
      count: jest.fn(
        async ({ where }: { where?: Row } = {}) =>
          rows.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: `${rows.length + 1}-row`, ...data };
        rows.push(row);
        return { ...row };
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hits = rows.filter((r) => matches(r, where));
          hits.forEach((r) => Object.assign(r, data));
          return { count: hits.length };
        },
      ),
    };
  }

  const guardianLink: Row = {
    id: 'link-1',
    tenant_id: TENANT,
    student_id: STUDENT,
    guardian_id: 'g1',
    relationship: 'mother',
    can_pickup: true,
    custody_rights: 'full',
  };

  function fingerprintOf(links: Row[]): string {
    const canonical = JSON.stringify(
      links.map((l) => [
        l.guardian_id,
        l.relationship,
        l.can_pickup,
        l.custody_rights ?? null,
      ]),
    );
    return createHash('sha256').update(canonical).digest('hex');
  }

  function world(exeat: Row, auths: Row[] = []) {
    const links = [{ ...guardianLink }];
    const tx = {
      exeat_requests: table([
        {
          id: LEAVE,
          tenant_id: TENANT,
          student_id: STUDENT,
          leave_start: new Date('2026-03-25T08:00:00Z'),
          leave_end: LEAVE_END,
          approved_by: null,
          approved_at: null,
          sign_out_time: null,
          sign_out_by: null,
          sign_in_time: null,
          sign_in_by: null,
          return_intent_id: null,
          return_intent_digest: null,
          policy_version: 1,
          ...exeat,
        },
      ]),
      student_guardians: table(links),
      students: table([
        { id: STUDENT, tenant_id: TENANT, organization_id: ORG },
      ]),
      boarding_leave_policy_versions: table([
        { tenant_id: TENANT, organization_id: ORG, version: 1 },
      ]),
      boarding_leave_decisions: table([]),
      boarding_departures: table([]),
      boarding_handovers: table([]),
      boarding_recipient_authorizations: table(auths),
      boarding_return_discrepancies: table([]),
      boarding_occupancy_observations: table([]),
      audit_logs: table([]),
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
      $executeRaw: jest.fn(async () => 1),
    };
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return {
      tx,
      prisma,
      service: new BoardingExeatService(prisma),
      leave: () => tx.exeat_requests.rows[0],
    };
  }

  const reviewed = () => ({
    status: 'pending',
    custody_fingerprint: fingerprintOf([guardianLink]),
  });
  const approved = () => ({
    status: 'approved',
    approved_by: 'approver-1',
    approved_at: APPROVED_AT,
    custody_fingerprint: fingerprintOf([guardianLink]),
  });
  const errorOf = async (p: Promise<unknown>) =>
    (await p.catch((e: unknown) => e)) as {
      getStatus(): number;
      getResponse(): unknown;
    };
  const handover = (intent: string, authId: string) => ({
    intent_id: intent,
    leave_id: LEAVE,
    recipient_authorization_id: authId,
    handed_over_at: '2026-03-25T08:10:00.000Z',
    evidence_ref: 'gate-book-p12',
  });

  it('BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return', async () => {
    const w = world(reviewed(), [
      {
        id: 'auth-revoked',
        tenant_id: TENANT,
        organization_id: ORG,
        student_id: STUDENT,
        status: 'revoked',
        recipient_user_id: 'aunt-1',
      },
    ]);

    // When leave is approved: Then it marks neither departure nor return.
    await w.service.approveExeatRequest(LEAVE, TENANT, 'approver-1', SCOPE, {
      intentId: 'intent-approve-1',
      custodySnapshotRef: fingerprintOf([guardianLink]),
    });
    expect(w.leave().status).toBe('approved');
    expect(w.leave().sign_out_time).toBeNull();
    expect(w.leave().sign_in_time).toBeNull();
    expect(w.tx.boarding_departures.rows).toHaveLength(0);
    expect(w.tx.boarding_occupancy_observations.rows).toHaveLength(0);

    // And handover rechecks the authorized recipient (a revoked one refuses).
    const refused = await errorOf(
      recordHandover(
        w.prisma,
        LEAVE,
        TENANT,
        'house-parent-1',
        handover('intent-handover-1', 'auth-revoked') as never,
        SCOPE,
      ),
    );
    expect(refused.getResponse()).toMatchObject({
      code: 'RECIPIENT_NOT_AUTHORIZED',
    });
    expect(w.tx.boarding_handovers.rows).toHaveLength(0);

    // And a duplicate return reconciles once.
    await w.service.recordDeparture(
      LEAVE,
      TENANT,
      'house-parent-1',
      {
        intent_id: 'intent-depart-1',
        departed_at: '2099-03-25T08:05:00.000Z', // after the approval just made
        recipient_name: 'A. Parent',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );
    const ret = {
      intent_id: 'intent-return-1',
      arrived_at: '2099-03-27T17:00:00.000Z',
    };
    await w.service.recordExeatReturn(
      LEAVE,
      TENANT,
      'house-parent-1',
      ret,
      SCOPE,
    );
    await w.service.recordExeatReturn(
      LEAVE,
      TENANT,
      'house-parent-1',
      ret,
      SCOPE,
    );
    expect(w.leave().status).toBe('returned');
    expect(w.tx.boarding_occupancy_observations.rows).toHaveLength(1);
    expect(w.tx.boarding_return_discrepancies.rows).toHaveLength(0);
  });

  it('BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed', async () => {
    const w = world(approved());
    // Given an approved leave: nothing records it as departed yet.
    expect(w.leave().status).toBe('approved');
    expect(w.leave().sign_out_time).toBeNull();

    // A departure time before the approval is refused and changes nothing.
    const early = await errorOf(
      w.service.recordDeparture(
        LEAVE,
        TENANT,
        'house-parent-1',
        {
          intent_id: 'intent-depart-early',
          departed_at: '2026-03-25T06:00:00.000Z',
          recipient_name: 'A. Parent',
          recipient_relationship: 'mother',
        },
        SCOPE,
      ),
    );
    expect(early.getResponse()).toMatchObject({
      code: 'TRANSITION_OUT_OF_ORDER',
    });
    expect(w.leave().status).toBe('approved');

    // The actual departure is its own transition with time/recipient evidence.
    const input = {
      intent_id: 'intent-depart-1',
      departed_at: '2026-03-25T08:05:00.000Z',
      recipient_name: 'A. Parent',
      recipient_relationship: 'mother',
    };
    const first = (await w.service.recordDeparture(
      LEAVE,
      TENANT,
      'house-parent-1',
      input,
      SCOPE,
    )) as Row;
    expect(w.leave()).toMatchObject({
      status: 'departed',
      sign_out_by: 'house-parent-1',
    });
    expect(w.leave().sign_out_time).toEqual(new Date(input.departed_at));
    expect(first).toMatchObject({
      organization_id: ORG,
      exeat_id: LEAVE,
      recorded_by: 'house-parent-1',
      recipient_name: 'A. Parent',
      recipient_relationship: 'mother',
    });

    // A duplicated response replays the stored transition; a new intent is refused.
    const replay = (await w.service.recordDeparture(
      LEAVE,
      TENANT,
      'house-parent-1',
      input,
      SCOPE,
    )) as Row;
    expect(replay.id).toBe(first.id);
    const second = await errorOf(
      w.service.recordDeparture(
        LEAVE,
        TENANT,
        'house-parent-1',
        { ...input, intent_id: 'intent-depart-2' },
        SCOPE,
      ),
    );
    expect(second.getResponse()).toMatchObject({ code: 'ALREADY_DEPARTED' });
    expect(w.tx.boarding_departures.rows).toHaveLength(1);
  });

  it('BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover', async () => {
    const w = world(
      {
        ...approved(),
        pickup_person_name: 'Uncle Sam',
        pickup_person_relationship: 'uncle',
        pickup_person_phone: '+254700000000',
      },
      [
        {
          id: 'auth-disputed',
          tenant_id: TENANT,
          organization_id: ORG,
          student_id: STUDENT,
          status: 'disputed',
          recipient_user_id: 'aunt-1',
        },
        {
          id: 'auth-active',
          tenant_id: TENANT,
          organization_id: ORG,
          student_id: STUDENT,
          status: 'active',
          recipient_user_id: 'aunt-2',
        },
      ],
    );

    // Approval + guardian label + contact number, but no recipient authorization.
    const none = await errorOf(
      recordHandover(
        w.prisma,
        LEAVE,
        TENANT,
        'house-parent-1',
        handover('intent-h-1', 'guardian-link-1') as never,
        SCOPE,
      ),
    );
    expect(none.getStatus()).toBe(422);
    expect(none.getResponse()).toMatchObject({
      code: 'RECIPIENT_NOT_AUTHORIZED',
    });

    // Disputed authority refuses (human safety procedure applies).
    const disputed = await errorOf(
      recordHandover(
        w.prisma,
        LEAVE,
        TENANT,
        'house-parent-1',
        handover('intent-h-2', 'auth-disputed') as never,
        SCOPE,
      ),
    );
    expect(disputed.getResponse()).toMatchObject({ code: 'DISPUTED' });
    expect(w.tx.boarding_handovers.rows).toHaveLength(0);

    // Only a currently active authorization records the handover, with audit evidence.
    const row = (await recordHandover(
      w.prisma,
      LEAVE,
      TENANT,
      'house-parent-1',
      handover('intent-h-3', 'auth-active') as never,
      SCOPE,
    )) as Row;
    expect(row).toMatchObject({
      recipient_authorization_id: 'auth-active',
      evidence_ref: 'gate-book-p12',
      organization_id: ORG,
    });
    expect(w.tx.boarding_handovers.rows).toHaveLength(1);
    expect(w.tx.audit_logs.rows).toEqual([
      expect.objectContaining({
        action: 'boarding.handover.record',
        resource_id: row.id,
      }),
    ]);
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave', async () => {
    // A parent-filed request with a message and requested times stays pending.
    const filed = world({ status: 'pending' });
    filed.tx.exeat_requests.rows.length = 0;
    const created = (await filed.service.createExeatRequest(
      {
        tenant_id: TENANT,
        student_id: STUDENT,
        leave_start: new Date('2026-03-25T08:00:00Z'),
        leave_end: LEAVE_END,
        reason: 'Please release her at 8am, I approve this leave',
        notes: 'Parent message: approved by me',
      } as never,
      undefined,
      undefined,
      SCOPE,
    )) as Row;
    expect(created.status).toBeUndefined(); // DB default pending, never approved
    expect(created.approved_by).toBeUndefined();
    expect(created.approved_at).toBeUndefined();

    // Without a recorded custody review the approver cannot grant it.
    const unreviewed = world({ status: 'pending', custody_fingerprint: null });
    const noReview = await errorOf(
      unreviewed.service.approveExeatRequest(
        LEAVE,
        TENANT,
        'approver-1',
        SCOPE,
        {
          intentId: 'intent-approve-0',
          custodySnapshotRef: fingerprintOf([guardianLink]),
        },
      ),
    );
    expect(noReview.getResponse()).toMatchObject({
      code: 'CUSTODY_REVIEW_REQUIRED',
    });
    expect(unreviewed.leave().status).toBe('pending');

    // Changed custody since review requires fresh review; request stays pending.
    const changed = world(reviewed());
    changed.tx.student_guardians.rows[0].custody_rights = 'none';
    const custody = await errorOf(
      changed.service.approveExeatRequest(LEAVE, TENANT, 'approver-1', SCOPE, {
        intentId: 'intent-approve-1',
        custodySnapshotRef: fingerprintOf([guardianLink]),
      }),
    );
    expect(custody.getResponse()).toMatchObject({ code: 'CUSTODY_CHANGED' });
    expect(changed.leave().status).toBe('pending');
    expect(changed.tx.boarding_leave_decisions.rows).toHaveLength(0);

    // A rejection keeps its reason and a decision version for appeal.
    const rejected = world(reviewed());
    await rejected.service.rejectExeatRequest(
      LEAVE,
      TENANT,
      'approver-1',
      'No guardian available',
      SCOPE,
      { intentId: 'intent-reject-1', custodySnapshotRef: null },
    );
    expect(rejected.leave()).toMatchObject({
      status: 'rejected',
      rejection_reason: 'No guardian available',
    });
    expect(rejected.tx.boarding_leave_decisions.rows).toEqual([
      expect.objectContaining({
        outcome: 'REJECTED',
        reason: 'No guardian available',
        decided_by: 'approver-1',
        version: 1,
      }),
    ]);
  });
});
