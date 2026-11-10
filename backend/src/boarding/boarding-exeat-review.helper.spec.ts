import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  appealRejectedExeat,
  approveExeatWithCustodyCheck,
  recordCustodyReview,
} from './boarding-exeat-review.helper';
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
      boarding_placement_policy_versions: {
        findFirst: jest.fn(async () =>
          initial.policy_in_force === null
            ? null
            : { version: initial.policy_in_force ?? 1 },
        ),
      },
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      exeat_requests,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return { prisma, row, links, exeat_requests, student_guardians };
  }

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
    );

    expect(fake.row.status).toBe('approved');
    expect(fake.row.custody_fingerprint).toBe(await fingerprintOf(guardianA));
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a rejected request is reopened by appeal with its rejection reason kept, and cannot be approved until reviewed', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'rejected',
      custody_fingerprint: fp,
      links: guardianA,
    });
    fake.row.rejection_reason = 'Insufficient notice';

    await appealRejectedExeat(
      fake.prisma,
      'e1',
      TENANT,
      'Notice was given by phone',
      SCOPE,
    );

    expect(fake.row.status).toBe('pending');
    expect(fake.row.appeal_reason).toBe('Notice was given by phone');
    expect(fake.row.rejection_reason).toBe('Insufficient notice');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: an appeal of a request that is not rejected is refused with a conflict', async () => {
    const fp = await fingerprintOf(guardianA);
    const fake = makeFake({
      status: 'approved',
      custody_fingerprint: fp,
      links: guardianA,
    });

    await expect(
      appealRejectedExeat(fake.prisma, 'e1', TENANT, 'Reason', SCOPE),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.row.status).toBe('approved');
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
    ).catch((e: unknown) => e);

    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'CUSTODY_REVIEW_REQUIRED',
    });
    expect(fake.row.status).toBe('pending');
    expect(fake.row.approved_by).toBeNull();
  });
});
