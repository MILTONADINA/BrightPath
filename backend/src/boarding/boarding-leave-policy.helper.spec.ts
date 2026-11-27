import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  approveExeatWithCustodyCheck,
  recordCustodyReview,
} from './boarding-exeat-review.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';

/**
 * FR-005 policy snapshot (BP-BOARDING-LEAVE-APPROVE-001). The decision is judged
 * under the school policy version recorded at review; a changed or unconfigured
 * policy refuses approval with a typed code, and a fresh review re-anchors it.
 */
describe('FR-005 policy snapshot (BP-BOARDING-LEAVE-APPROVE-001)', () => {
  const TENANT = 'tenant-1';
  const STUDENT = 'student-1';
  const SCOPE = { tenantWide: true, organizationIds: [] };
  const LINKS = [
    {
      guardian_id: 'g1',
      relationship: 'mother',
      can_pickup: true,
      custody_rights: 'full',
    },
  ];

  function makeFake(
    policy: { inForce: number | null },
    initial: {
      custody_fingerprint?: string | null;
      policy_version?: number | null;
    },
  ) {
    const row: Record<string, unknown> = {
      id: 'e1',
      tenant_id: TENANT,
      student_id: STUDENT,
      status: 'pending',
      custody_fingerprint: initial.custody_fingerprint ?? null,
      policy_version: initial.policy_version ?? null,
      approved_by: null,
    };
    const exeat_requests = {
      findFirst: jest.fn(async () => ({ ...row })),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const matches = Object.entries(where).every(
            ([key, value]) => !(key in row) || row[key] === value,
          );
          if (!matches) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    };
    const tx = {
      exeat_requests,
      student_guardians: { findMany: jest.fn(async () => LINKS) },
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => ({})),
      },
      students: {
        findFirst: jest.fn(async () => ({ organization_id: 'school-1' })),
      },
      boarding_leave_policy_versions: {
        findFirst: jest.fn(async () =>
          policy.inForce === null ? null : { version: policy.inForce },
        ),
      },
      $queryRaw: jest.fn(async () => [{ id: STUDENT }]),
    };
    const prisma = {
      exeat_requests,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return { prisma, row, exeat_requests };
  }

  async function custodyFingerprint() {
    const tx = {
      student_guardians: { findMany: jest.fn(async () => LINKS) },
    } as never;
    return computeLeaveCustodyFingerprint(tx, TENANT, STUDENT, SCOPE);
  }

  function refusalCode(err: unknown) {
    expect(err).toBeInstanceOf(ConflictException);
    return (err as ConflictException).getResponse();
  }

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: review records the policy version in force and approval succeeds while it is unchanged', async () => {
    const policy = { inForce: 1 as number | null };
    const fake = makeFake(policy, {});

    await recordCustodyReview(fake.prisma, 'e1', TENANT, 'Reviewed', SCOPE);
    expect(fake.row.policy_version).toBe(1);

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await custodyFingerprint(),
      },
    );
    expect(fake.row.status).toBe('approved');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a policy changed after review refuses approval with POLICY_CHANGED and leaves the request pending', async () => {
    const policy = { inForce: 1 as number | null };
    const fake = makeFake(policy, {});
    await recordCustodyReview(fake.prisma, 'e1', TENANT, 'Reviewed', SCOPE);

    policy.inForce = 2;
    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await custodyFingerprint(),
      },
    ).catch((e: unknown) => e);

    expect(refusalCode(err)).toMatchObject({ code: 'POLICY_CHANGED' });
    expect(fake.row.status).toBe('pending');
    expect(fake.exeat_requests.updateMany).toHaveBeenCalledTimes(1);
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a request whose policy was never reviewed cannot be approved (POLICY_REVIEW_REQUIRED)', async () => {
    const fake = makeFake(
      { inForce: 1 },
      { custody_fingerprint: await custodyFingerprint(), policy_version: null },
    );

    const err = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await custodyFingerprint(),
      },
    ).catch((e: unknown) => e);

    expect(refusalCode(err)).toMatchObject({ code: 'POLICY_REVIEW_REQUIRED' });
    expect(fake.row.status).toBe('pending');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a school with no configured policy refuses both review and approval (POLICY_NOT_CONFIGURED); no default is assumed', async () => {
    const fake = makeFake(
      { inForce: null },
      { custody_fingerprint: await custodyFingerprint(), policy_version: 1 },
    );

    const reviewErr = await recordCustodyReview(
      fake.prisma,
      'e1',
      TENANT,
      'Reviewed',
      SCOPE,
    ).catch((e: unknown) => e);
    expect(refusalCode(reviewErr)).toMatchObject({
      code: 'POLICY_NOT_CONFIGURED',
    });

    const approveErr = await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await custodyFingerprint(),
      },
    ).catch((e: unknown) => e);
    expect(refusalCode(approveErr)).toMatchObject({
      code: 'POLICY_NOT_CONFIGURED',
    });
    expect(fake.row.status).toBe('pending');
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a fresh review after a policy change re-anchors the request to the new version, after which approval succeeds', async () => {
    const policy = { inForce: 1 as number | null };
    const fake = makeFake(policy, {});
    await recordCustodyReview(fake.prisma, 'e1', TENANT, 'Reviewed', SCOPE);
    policy.inForce = 2;

    await recordCustodyReview(
      fake.prisma,
      'e1',
      TENANT,
      'Policy re-reviewed',
      SCOPE,
    );
    expect(fake.row.policy_version).toBe(2);

    await approveExeatWithCustodyCheck(
      fake.prisma,
      'e1',
      TENANT,
      'admin-1',
      SCOPE,
      {
        intentId: 'intent-decide-leave-01',
        custodySnapshotRef: await custodyFingerprint(),
      },
    );
    expect(fake.row.status).toBe('approved');
  });
});
