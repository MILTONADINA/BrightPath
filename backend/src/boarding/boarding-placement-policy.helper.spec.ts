import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertPlacementReview,
  configurePlacementPolicy,
  requirePlacementPolicy,
} from './boarding-placement-policy.helper';

/**
 * BP-BOARDING-PLACE-001 (FR-002). The placement policy is a versioned record
 * with no default: a placement cannot be made until a school configures it, and
 * a policy that requires review refuses a placement without a review note.
 */
describe('BPA-BOARDING FR-002 placement policy (BP-BOARDING-PLACE-001)', () => {
  const TENANT = 'tenant-1';
  const SCHOOL = 'school-a';
  const scopeA = { tenantWide: false, organizationIds: [SCHOOL] };
  const scopeB = { tenantWide: false, organizationIds: ['school-b'] };

  type Row = Record<string, unknown>;

  function makeDb(seed: { policies?: Row[]; schools?: string[] }) {
    const policies: Row[] = seed.policies ?? [];
    const schools = seed.schools ?? [SCHOOL];
    const policyTable = {
      findFirst: jest.fn(
        async ({
          where,
          orderBy,
        }: {
          where: Row;
          orderBy?: { version: 'desc' };
        }) => {
          let hits = policies.filter((p) =>
            Object.entries(where).every(([k, v]) => p[k] === v),
          );
          if (orderBy)
            hits = [...hits].sort(
              (a, b) => (b.version as number) - (a.version as number),
            );
          return hits[0] ? { ...hits[0] } : null;
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const created = { id: `p-${policies.length + 1}`, ...data };
        policies.push(created);
        return { ...created };
      }),
    };
    const tx = { boarding_placement_policy_versions: policyTable };
    const prisma = {
      ...tx,
      organizations: {
        findFirst: jest.fn(
          async ({ where }: { where: { id: string; id_in?: unknown } }) => {
            const idIn = (where as { id?: { in?: string[] } | string }).id;
            const ok =
              typeof idIn === 'string'
                ? schools.includes(idIn)
                : schools.some((s) => idIn?.in?.includes(s));
            // Return the row the database would: the matching school's id.
            const id =
              typeof idIn === 'string'
                ? idIn
                : schools.find((s) => idIn?.in?.includes(s));
            return ok ? { id } : null;
          },
        ),
      },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    return { prisma, policies, policyTable };
  }

  it('BP-BOARDING-PLACE-AC-001: a school with no configured placement policy cannot place a learner (no default)', async () => {
    const db = makeDb({});
    await expect(
      requirePlacementPolicy(db.prisma as never, TENANT, SCHOOL),
    ).rejects.toMatchObject({
      response: { code: 'PLACEMENT_POLICY_NOT_CONFIGURED' },
    });
  });

  it('BP-BOARDING-PLACE-AC-001: a policy that requires safeguarding review refuses a placement without a review note (SAFEGUARDING_REVIEW_REQUIRED)', () => {
    const policy = {
      inclusive_placement_review: false,
      safeguarding_review_required: true,
    };
    expect(() => assertPlacementReview(policy, null)).toThrow(
      BadRequestException,
    );
    expect(() => assertPlacementReview(policy, '   ')).toThrow(
      BadRequestException,
    );
    expect(() =>
      assertPlacementReview(policy, 'Reviewed by safeguarding lead'),
    ).not.toThrow();
  });

  it('BP-BOARDING-PLACE-AC-001: an inclusive-placement policy also requires a review note; a policy with neither needs none', () => {
    const inclusive = {
      inclusive_placement_review: true,
      safeguarding_review_required: false,
    };
    const none = {
      inclusive_placement_review: false,
      safeguarding_review_required: false,
    };
    expect(() => assertPlacementReview(inclusive, undefined)).toThrow(
      BadRequestException,
    );
    expect(() => assertPlacementReview(none, undefined)).not.toThrow();
  });

  it('BP-BOARDING-PLACE-AC-001: configuring a policy appends versions; the latest version is the one in force; a replay returns the stored version', async () => {
    const db = makeDb({});
    const first = await configurePlacementPolicy(
      db.prisma,
      TENANT,
      SCHOOL,
      'admin-1',
      {
        intent_id: 'a1b2c3d4-0000-4000-8000-000000000001',
        inclusive_placement_review: false,
        safeguarding_review_required: false,
      },
      scopeA,
    );
    expect(first).toMatchObject({ version: 1 });

    const second = await configurePlacementPolicy(
      db.prisma,
      TENANT,
      SCHOOL,
      'admin-1',
      {
        intent_id: 'a1b2c3d4-0000-4000-8000-000000000002',
        inclusive_placement_review: true,
        safeguarding_review_required: true,
      },
      scopeA,
    );
    expect(second).toMatchObject({ version: 2 });

    const replay = await configurePlacementPolicy(
      db.prisma,
      TENANT,
      SCHOOL,
      'admin-1',
      {
        intent_id: 'a1b2c3d4-0000-4000-8000-000000000002',
        inclusive_placement_review: true,
        safeguarding_review_required: true,
      },
      scopeA,
    );
    expect(replay).toMatchObject({ version: 2 });
    expect(db.policies).toHaveLength(2);

    const inForce = await requirePlacementPolicy(
      db.prisma as never,
      TENANT,
      SCHOOL,
    );
    expect(inForce).toMatchObject({
      version: 2,
      safeguarding_review_required: true,
    });
  });

  it('BP-BOARDING-PLACE-AC-001: the same intent with a different policy is an INTENT_CONFLICT', async () => {
    const db = makeDb({});
    const intent = 'a1b2c3d4-0000-4000-8000-000000000003';
    await configurePlacementPolicy(
      db.prisma,
      TENANT,
      SCHOOL,
      'admin-1',
      {
        intent_id: intent,
        inclusive_placement_review: false,
        safeguarding_review_required: false,
      },
      scopeA,
    );
    await expect(
      configurePlacementPolicy(
        db.prisma,
        TENANT,
        SCHOOL,
        'admin-1',
        {
          intent_id: intent,
          inclusive_placement_review: false,
          safeguarding_review_required: true,
        },
        scopeA,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('BP-BOARDING-PLACE-AC-001: a school outside the actor scope is answered as not found', async () => {
    const db = makeDb({});
    await expect(
      configurePlacementPolicy(
        db.prisma,
        TENANT,
        SCHOOL,
        'admin-1',
        {
          intent_id: 'a1b2c3d4-0000-4000-8000-000000000004',
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        },
        scopeB,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.policies).toHaveLength(0);
  });
  it('AUTHFIELD-BOARDING-001: an in-scope school never stands in for the named out-of-scope school', async () => {
    // Both schools exist in the tenant; the actor is scoped to school-a only.
    const db = makeDb({ schools: [SCHOOL, 'school-b'] });
    await expect(
      configurePlacementPolicy(
        db.prisma,
        TENANT,
        'school-b',
        'admin-1',
        {
          intent_id: 'a1b2c3d4-0000-4000-8000-000000000005',
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        },
        scopeA,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.policies).toHaveLength(0);
    expect(db.policyTable.create).not.toHaveBeenCalled();
  });
});
