import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  approveExeatWithCustodyCheck,
  recordCustodyReview,
  rejectExeatWithHistory,
} from './boarding-exeat-review.helper';
import { reopenLeaveForReview } from './boarding-leave-appeal.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';

/**
 * BP-BOARDING-LEAVE-APPROVE-001 (US-06.5 / FR-005). Behaviour proof with a
 * stateful in-memory fake of the exeat row and guardian links, so the decision
 * depends on the custody facts stored at filing and read at approval.
 */
describe('BPA-BOARDING US-06.5 leave approval (BP-BOARDING-LEAVE-APPROVE-001)', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const SCOPE = { tenantWide: true, organizationIds: [] };

  type Links = Array<{
    guardian_id: string;
    relationship: string;
    can_pickup: boolean;
    custody_rights: string | null;
  }>;

  function makeFake(initial: {
    status?: string;
    custody_fingerprint?: string | null;
    policy_version?: number | null;
    policy_in_force?: number | null;
    links: Links;
    history?: HistoryRow[];
  }) {
    const row: Record<string, unknown> = {
      id: 'e1',
      tenant_id: TENANT,
      student_id: STUDENT,
      status: initial.status ?? 'pending',
      custody_fingerprint: initial.custody_fingerprint ?? null,
      policy_version:
        initial.policy_version === undefined ? 1 : initial.policy_version,
      approved_by: null,
      rejection_reason: null,
      appeal_reason: null,
    };
    const links = initial.links;
    const history: HistoryRow[] =
      initial.history ??
      (row.status === 'pending'
        ? []
        : [
            {
              version: 1,
              kind: 'DECISION',
              outcome: row.status === 'approved' ? 'APPROVED' : 'REJECTED',
              decided_by: 'original-1',
              prior_decided_by: null,
              intent_id: 'seed-decision',
              leave_id: 'e1',
            },
          ]);
    const boarding_leave_decisions = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const rows = history.filter((h) =>
            where.intent_id !== undefined
              ? h.intent_id === where.intent_id
              : true,
          );
          if (rows.length === 0) return null;
          return { ...rows[rows.length - 1] };
        },
      ),
      create: jest.fn(async ({ data }: { data: HistoryRow }) => {
        if (history.some((h) => h.version === data.version)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        history.push({ ...data });
        return data;
      }),
    };
    const matchesRow = (where: Record<string, unknown> | undefined) =>
      !where ||
      Object.entries(where).every(([key, value]) => {
        if (key === 'students') return true; // student scope is always live here
        if (value && typeof value === 'object' && 'in' in value) return true;
        return row[key] === value;
      });
    const exeat_requests = {
      findFirst: jest.fn(
        async ({ where }: { where?: Record<string, unknown> }) =>
          matchesRow(where) ? { ...row } : null,
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          if (!matchesRow(where)) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    };
    const student_guardians = {
      findMany: jest.fn(async () => links.map((l) => ({ ...l }))),
    };
    const tx = {
      exeat_requests,
      student_guardians,
      students: {
        findFirst: jest.fn(async () => ({ organization_id: 'school-1' })),
      },
      boarding_leave_policy_versions: {
        findFirst: jest.fn(async () =>
          initial.policy_in_force === null
            ? null
            : { version: initial.policy_in_force ?? 1 },
        ),
      },
      boarding_leave_decisions,
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      exeat_requests,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return {
      prisma,
      row,
      links,
      exeat_requests,
      student_guardians,
      history,
    };
  }

  type HistoryRow = {
    version: number;
    kind: string;
    outcome: string;
    decided_by: string;
    prior_decided_by: string | null;
    intent_id: string;
    leave_id?: string;
  };

  const guardianA: Links = [
    {
      guardian_id: 'g1',
      relationship: 'mother',
      can_pickup: true,
      custody_rights: 'full',
    },
  ];
  const guardianB: Links = [
    {
      guardian_id: 'g2',
      relationship: 'father',
      can_pickup: true,
      custody_rights: 'none',
    },
  ];

  async function fingerprintOf(links: Links) {
    const tx = {
      student_guardians: { findMany: jest.fn(async () => links) },
    } as never;
    return computeLeaveCustodyFingerprint(tx, TENANT, STUDENT, SCOPE);
  }

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a request approved against unchanged custody is approved by a human approver', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianA });

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    );

    expect(fake.row.status).toBe('approved');
    expect(fake.row.approved_by).toBe('admin-1');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: changed custody before the decision forces a fresh review (CUSTODY_CHANGED), leaving the request pending', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianB });

    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_CHANGED',
    });
    expect(fake.row.status).toBe('pending');
    expect(fake.exeat_requests.updateMany).not.toHaveBeenCalled();
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a request never reviewed on custody (no digest) cannot be approved (CUSTODY_REVIEW_REQUIRED)', async () => {
    const fake = makeFake({ custody_fingerprint: null, links: guardianA });

    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_REVIEW_REQUIRED',
    });
    expect(fake.row.status).toBe('pending');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a fresh custody review re-anchors the request, after which approval succeeds with reasons retained', async () => {
    const fake = makeFake({ custody_fingerprint: null, links: guardianA });

    await recordCustodyReview(
      fake.prisma,
      'e1',
      TENANT,
      'Guardian dispute closed',
      SCOPE,
    );
    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    );

    expect(fake.row.status).toBe('approved');
    expect(fake.row.custody_fingerprint).toBe(await fingerprintOf(guardianA));
  });

  const APPEAL_INTENT = 'intent-appeal-leave-01';

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: an appeal of a rejection is a new linked version; the original rejection is retained', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'rejected',
      custody_fingerprint: fp,
      links: guardianA,
    });
    fake.row.rejection_reason = 'Insufficient notice';

    await reopenLeaveForReview(
      fake.prisma,
      {
        id: 'e1',
        tenantId: TENANT,
        actorId: 'reviewer-2',
        kind: 'APPEAL',
        reason: 'Notice was given by phone',
        baseVersion: 1,
        intentId: APPEAL_INTENT,
      },
      SCOPE,
    );

    expect(fake.row.status).toBe('pending');
    expect(fake.row.appeal_reason).toBe('Notice was given by phone');
    expect(fake.row.rejection_reason).toBe('Insufficient notice');
    expect(fake.history).toHaveLength(2);
    expect(fake.history[0]).toMatchObject({
      version: 1,
      kind: 'DECISION',
      outcome: 'REJECTED',
      decided_by: 'original-1',
    });
    expect(fake.history[1]).toMatchObject({
      version: 2,
      kind: 'APPEAL',
      outcome: 'PENDING_REVIEW',
      decided_by: 'reviewer-2',
      prior_decided_by: 'original-1',
      base_version: 1,
    });
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: an appeal with a base_version that is not current is refused as STALE_VERSION', async () => {
    const fake = makeFake({ status: 'rejected', links: guardianA });

    const err = await reopenLeaveForReview(
      fake.prisma,
      {
        id: 'e1',
        tenantId: TENANT,
        actorId: 'reviewer-2',
        kind: 'APPEAL',
        reason: 'Reason',
        baseVersion: 0,
        intentId: APPEAL_INTENT,
      },
      SCOPE,
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'STALE_VERSION',
    });
    expect(fake.history).toHaveLength(1);
    expect(fake.row.status).toBe('rejected');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: an appeal of a request that is not rejected is refused, and a correction needs a decided request', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'pending',
      custody_fingerprint: fp,
      links: guardianA,
    });

    const err = await reopenLeaveForReview(
      fake.prisma,
      {
        id: 'e1',
        tenantId: TENANT,
        actorId: 'reviewer-2',
        kind: 'APPEAL',
        reason: 'Reason',
        baseVersion: 1,
        intentId: APPEAL_INTENT,
      },
      SCOPE,
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'NOT_REVIEWABLE',
    });
    expect(fake.row.status).toBe('pending');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: the original decider cannot file the appeal or decide it after the appeal', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'rejected',
      custody_fingerprint: fp,
      links: guardianA,
    });

    const filed = await reopenLeaveForReview(
      fake.prisma,
      {
        id: 'e1',
        tenantId: TENANT,
        actorId: 'original-1',
        kind: 'APPEAL',
        reason: 'Reason',
        baseVersion: 1,
        intentId: APPEAL_INTENT,
      },
      SCOPE,
    ).catch((e: unknown) => e);
    expect(filed).toBeInstanceOf(ForbiddenException);
    expect(fake.row.status).toBe('rejected');

    await reopenLeaveForReview(
      fake.prisma,
      {
        id: 'e1',
        tenantId: TENANT,
        actorId: 'reviewer-2',
        kind: 'APPEAL',
        reason: 'Reason',
        baseVersion: 1,
        intentId: APPEAL_INTENT,
      },
      SCOPE,
    );

    const decided = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'original-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    ).catch((e: unknown) => e);
    expect(decided).toBeInstanceOf(ForbiddenException);
    expect((decided as ForbiddenException).getResponse()).toMatchObject({
      code: 'CONFLICTED_REVIEWER',
    });
    expect(fake.row.status).toBe('pending');

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'reviewer-3',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    );
    expect(fake.row.status).toBe('approved');
    expect(fake.history.map((h) => h.version)).toEqual([1, 2, 3]);
    expect(fake.history[0].decided_by).toBe('original-1');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: replaying the same appeal intent does not append a second version', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'approved',
      custody_fingerprint: fp,
      links: guardianA,
    });
    const input = {
      id: 'e1',
      tenantId: TENANT,
      actorId: 'reviewer-2',
      kind: 'CORRECTION' as const,
      reason: 'Recorded against the wrong leave',
      baseVersion: 1,
      intentId: APPEAL_INTENT,
    };

    await reopenLeaveForReview(fake.prisma, input, SCOPE);
    await reopenLeaveForReview(fake.prisma, input, SCOPE);

    expect(fake.history).toHaveLength(2);
    expect(fake.row.status).toBe('pending');
    expect(fake.row.approved_by).toBeNull();
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a rejection is written as a decision version naming its decider', async () => {
    const fake = makeFake({ links: guardianA });

    await rejectExeatWithHistory(
      fake.prisma,
      'e1',
      TENANT,
      'reviewer-1',
      'Insufficient notice',
      SCOPE,
      { intentId: 'intent-decide-leave-02', custodySnapshotRef: null },
    );

    expect(fake.row.status).toBe('rejected');
    expect(fake.history).toHaveLength(1);
    expect(fake.history[0]).toMatchObject({
      version: 1,
      kind: 'DECISION',
      outcome: 'REJECTED',
      decided_by: 'reviewer-1',
    });

    const replayed = await rejectExeatWithHistory(
      fake.prisma,
      'e1',
      TENANT,
      'reviewer-1',
      'Insufficient notice',
      SCOPE,
      { intentId: 'intent-decide-leave-02', custodySnapshotRef: null },
    );
    expect(replayed).toMatchObject({ id: 'e1', status: 'rejected' });
    expect(fake.history).toHaveLength(1);
  });

  it('refuses approval and custody review once the leave is no longer pending', async () => {
    const approved = makeFake({ status: 'approved', links: guardianA });
    const approveErr = await approveExeatWithCustodyCheck(
      approved.prisma,
      'e1',
      TENANT,
      'reviewer-2',
      SCOPE,
      { intentId: 'intent-not-pending', custodySnapshotRef: null },
    ).catch((e: unknown) => e);
    expect(approveErr).toBeInstanceOf(ConflictException);

    const reviewErr = await recordCustodyReview(
      approved.prisma,
      'e1',
      TENANT,
      'Reviewed again',
      SCOPE,
    ).catch((e: unknown) => e);
    expect(reviewErr).toBeInstanceOf(ConflictException);

    const pending = makeFake({ links: guardianA });
    pending.exeat_requests.updateMany.mockResolvedValueOnce({ count: 0 });
    const lost = await recordCustodyReview(
      pending.prisma,
      'e1',
      TENANT,
      'Reviewed',
      SCOPE,
    ).catch((e: unknown) => e);
    expect(lost).toBeInstanceOf(ConflictException);
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a request outside the actor scope is answered as not found without confirming it exists', async () => {
    const fake = makeFake({ custody_fingerprint: null, links: guardianA });

    await expect(
      approveExeatWithCustodyCheck(
        fake.prisma,
        'missing',
        TENANT,
        'admin-1',
        SCOPE,
        {
          intentId: 'intent-decide-leave-01',
          custodySnapshotRef: await fingerprintOf(fake.links),
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      recordCustodyReview(fake.prisma, 'missing', TENANT, 'Reason', SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: the custody digest changes when a guardian link or custody right changes, and is identical otherwise', async () => {
    const a = await fingerprintOf(guardianA);
    expect(await fingerprintOf(guardianA)).toBe(a);
    expect(await fingerprintOf(guardianB)).not.toBe(a);
    const withRights = [{ ...guardianA[0], custody_rights: 'shared' }];
    expect(await fingerprintOf(withRights)).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('FR-005 a parent message or requested departure time on the request does not grant leave; only the approver decision does', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianA });
    fake.row.parent_message = 'Please approve, I will collect him at 15:00';
    fake.row.requested_departure_at = new Date('2026-03-27T15:00:00Z');

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    );

    expect(fake.row.status).toBe('approved');
    expect(fake.row.approved_by).toBe('admin-1');
    expect(fake.row.requested_departure_at).toEqual(
      new Date('2026-03-27T15:00:00Z'),
    );
  });

  it('FR-005 a parent message alone cannot approve a request whose custody was never reviewed', async () => {
    const fake = makeFake({ custody_fingerprint: null, links: guardianA });
    fake.row.parent_message = 'Approved by me, please release him';

    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await fingerprintOf(fake.links),
      },
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_REVIEW_REQUIRED',
    });
    expect(fake.row.status).toBe('pending');
    expect(fake.row.approved_by).toBeNull();
  });

  it('FR-012 / BP-BOARDING-LEAVE-APPROVE-AC-001: a replayed approve with the same intent and payload returns the stored decision and writes no second version', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianA });
    const intent = {
      intentId: 'intent-decide-leave-11',
      custodySnapshotRef: fp,
    };

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      intent,
    );
    const versionsAfterFirst = fake.history.length;
    const replayed = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      intent,
    );

    expect(replayed).toMatchObject({
      status: 'approved',
      approved_by: 'admin-1',
    });
    expect(fake.history).toHaveLength(versionsAfterFirst);
    expect(fake.history[versionsAfterFirst - 1].intent_id).toBe(
      intent.intentId,
    );
  });

  it('FR-012 / BP-BOARDING-LEAVE-APPROVE-AC-001: an intent reused for a different decision is refused (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST) and changes nothing', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianA });
    const intentId = 'intent-decide-leave-12';

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId,
        custodySnapshotRef: fp,
      },
    );
    const err = await rejectExeatWithHistory(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      'Changed my mind',
      SCOPE,
      { intentId, custodySnapshotRef: null },
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(fake.row.status).toBe('approved');
    expect(fake.history).toHaveLength(1);
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: an approver who names a custody snapshot other than the current custody is refused (CUSTODY_CHANGED) and the request stays pending', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({ custody_fingerprint: fp, links: guardianA });

    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-13',
        custodySnapshotRef: 'b'.repeat(64),
      },
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_CHANGED',
    });
    expect(fake.row.status).toBe('pending');
    expect(fake.exeat_requests.updateMany).not.toHaveBeenCalled();
  });
});
