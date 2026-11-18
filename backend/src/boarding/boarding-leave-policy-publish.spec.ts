import { ConflictException, NotFoundException } from '@nestjs/common';
import { configureLeavePolicy } from './boarding-leave-policy-publish.helper';
import { currentLeavePolicyVersion } from './boarding-leave-policy.helper';

/**
 * FR-005 / BP-BOARDING-LEAVE-APPROVE-001: leave decisions are judged under a
 * LEAVE policy version, published separately from the placement policy. A
 * placement policy version never satisfies a leave decision.
 */
describe('FR-005 leave policy versions (BP-BOARDING-LEAVE-APPROVE-001)', () => {
  const TENANT = 'tenant-1';
  const SCHOOL = 'school-a';
  const ACTOR = '40000000-0000-4000-8000-0000000000d1';
  const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

  function makeDouble(opts: {
    leaveRows?: Array<{
      organization_id: string;
      version: number;
      policy_reference: string;
      intent_id: string;
    }>;
    placementVersion?: number | null;
  }) {
    const leaveRows = [...(opts.leaveRows ?? [])];
    const boarding_leave_policy_versions = {
      findFirst: jest.fn(
        async (args: { where: Record<string, unknown>; orderBy?: unknown }) => {
          const matches = leaveRows.filter((row) =>
            Object.entries(args.where).every(
              ([key, value]) =>
                !(key in row) ||
                (row as Record<string, unknown>)[key] === value,
            ),
          );
          if (matches.length === 0) return null;
          return args.orderBy
            ? matches.reduce((a, b) => (b.version > a.version ? b : a))
            : matches[0];
        },
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = data as {
          organization_id: string;
          version: number;
          policy_reference: string;
          intent_id: string;
        };
        leaveRows.push(row);
        return row;
      }),
    };
    const boarding_placement_policy_versions = {
      findFirst: jest.fn(async () =>
        opts.placementVersion == null
          ? null
          : { version: opts.placementVersion },
      ),
    };
    const tx = {
      boarding_leave_policy_versions,
      boarding_placement_policy_versions,
      students: {
        findFirst: jest.fn(async () => ({ organization_id: SCHOOL })),
      },
    };
    const organizations = {
      findFirst: jest.fn(async (): Promise<{ id: string } | null> => ({
        id: SCHOOL,
      })),
    };
    const prisma = {
      organizations,
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return {
      prisma: prisma as never,
      organizations,
      tx,
      boarding_leave_policy_versions,
      boarding_placement_policy_versions,
      leaveRows,
    };
  }

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: the first published leave policy is version 1 and records its reference and actor', async () => {
    const fake = makeDouble({});

    const row = await configureLeavePolicy(
      fake.prisma,
      TENANT,
      SCHOOL,
      ACTOR,
      {
        intent_id: 'intent-leave-policy-01',
        policy_reference: 'leave-policy-2026-v1',
      },
      SCOPE,
    );

    expect(row).toEqual(
      expect.objectContaining({
        organization_id: SCHOOL,
        version: 1,
        policy_reference: 'leave-policy-2026-v1',
        configured_by: ACTOR,
        intent_id: 'intent-leave-policy-01',
      }),
    );
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: republishing creates the next version and never overwrites the one in force', async () => {
    const fake = makeDouble({
      leaveRows: [
        {
          organization_id: SCHOOL,
          version: 1,
          policy_reference: 'leave-v1',
          intent_id: 'intent-leave-v1',
        },
      ],
    });

    const row = await configureLeavePolicy(
      fake.prisma,
      TENANT,
      SCHOOL,
      ACTOR,
      { intent_id: 'intent-leave-v2', policy_reference: 'leave-v2' },
      SCOPE,
    );

    expect(row.version).toBe(2);
    expect(fake.leaveRows).toHaveLength(2);
    expect(fake.leaveRows[0]).toEqual(
      expect.objectContaining({ version: 1, policy_reference: 'leave-v1' }),
    );
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: replaying the same intent returns the stored version; another payload under that intent is INTENT_CONFLICT', async () => {
    const fake = makeDouble({
      leaveRows: [
        {
          organization_id: SCHOOL,
          version: 1,
          policy_reference: 'leave-v1',
          intent_id: 'intent-leave-v1',
        },
      ],
    });

    const replay = await configureLeavePolicy(
      fake.prisma,
      TENANT,
      SCHOOL,
      ACTOR,
      { intent_id: 'intent-leave-v1', policy_reference: 'leave-v1' },
      SCOPE,
    );
    expect(replay.version).toBe(1);
    expect(fake.boarding_leave_policy_versions.create).not.toHaveBeenCalled();

    const conflict = await configureLeavePolicy(
      fake.prisma,
      TENANT,
      SCHOOL,
      ACTOR,
      { intent_id: 'intent-leave-v1', policy_reference: 'leave-other' },
      SCOPE,
    ).catch((e: unknown) => e);
    expect(conflict).toBeInstanceOf(ConflictException);
    expect((conflict as ConflictException).getResponse()).toEqual(
      expect.objectContaining({ code: 'INTENT_CONFLICT' }),
    );
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a school outside the actor scope is not found and nothing is published', async () => {
    const fake = makeDouble({});
    fake.organizations.findFirst.mockResolvedValueOnce(null);

    await expect(
      configureLeavePolicy(
        fake.prisma,
        TENANT,
        'school-b',
        ACTOR,
        { intent_id: 'intent-leave-b', policy_reference: 'leave-b' },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.boarding_leave_policy_versions.create).not.toHaveBeenCalled();
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: a placement policy version does not satisfy leave; with no leave version the decision refuses POLICY_NOT_CONFIGURED', async () => {
    const fake = makeDouble({ placementVersion: 3 });

    const err = await currentLeavePolicyVersion(
      fake.tx as never,
      TENANT,
      'student-1',
      SCOPE,
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toEqual(
      expect.objectContaining({ code: 'POLICY_NOT_CONFIGURED' }),
    );
    expect(
      fake.boarding_placement_policy_versions.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-005 / BP-BOARDING-LEAVE-APPROVE-AC-001: the decision is judged under the latest published leave version', async () => {
    const fake = makeDouble({
      leaveRows: [
        {
          organization_id: SCHOOL,
          version: 1,
          policy_reference: 'leave-v1',
          intent_id: 'i1',
        },
        {
          organization_id: SCHOOL,
          version: 2,
          policy_reference: 'leave-v2',
          intent_id: 'i2',
        },
      ],
      placementVersion: 9,
    });

    await expect(
      currentLeavePolicyVersion(fake.tx as never, TENANT, 'student-1', SCOPE),
    ).resolves.toBe(2);
    // FR-011: the learner is read under the caller's tenant and leaf school.
    expect(fake.tx.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-1',
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      },
      select: { organization_id: true },
    });
  });
  it('AUTHFIELD-BOARDING-001: a leave policy is never published for a school outside the actor scope, even when an in-scope school exists', async () => {
    const fake = makeDouble({});
    // The school lookup finds a row (school-a is real and in scope); the named
    // school-b must still be refused because the scope does not cover it.
    await expect(
      configureLeavePolicy(
        fake.prisma,
        TENANT,
        'school-b',
        ACTOR,
        { intent_id: 'intent-leave-authfield', policy_reference: 'leave-x' },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.boarding_leave_policy_versions.create).not.toHaveBeenCalled();
  });
});
