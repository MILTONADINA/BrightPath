import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { replaceUserRoleSet } from './user-role-set-replacement.helper';

/**
 * Regression (candidate c1r1, INV-TENANCY-002): PUT /user-roles/:id/account
 * applies the actor's school scope to role deltas only. The target profile
 * lookup and the profile write filter by tenant_id alone, so a school-A admin
 * can rewrite the contact data of a school-B user when no role delta is sent.
 *
 * The fake transaction honours the real `where` keys of every call it serves.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

type Row = Record<string, unknown>;

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

describe('replaceUserRoleSet profile write scope (c1r1, INV-TENANCY-002)', () => {
  it('does not let a school-A admin edit a school-B profile with no role delta', async () => {
    const profiles: Row[] = [
      {
        id: 'target-1',
        tenant_id: 'tenant-1',
        organization_id: SCHOOL_B,
        email: 'old@school-b.test',
      },
    ];
    const userRoles: Row[] = [
      {
        user_id: 'actor-1',
        tenant_id: 'tenant-1',
        role: 'admin',
        organization_id: SCHOOL_A,
      },
      {
        user_id: 'target-1',
        tenant_id: 'tenant-1',
        role: 'teacher',
        organization_id: SCHOOL_B,
      },
    ];
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      profiles: {
        findFirst: jest.fn(
          async (args: { where: Row }) =>
            profiles.find((row) => matches(row, args.where)) ?? null,
        ),
        updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
          let count = 0;
          for (const row of profiles) {
            if (matches(row, args.where)) {
              Object.assign(row, args.data);
              count += 1;
            }
          }
          return { count };
        }),
      },
      user_roles: {
        findMany: jest.fn(async (args: { where: Row }) =>
          userRoles.filter((row) => matches(row, args.where)),
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma = {
      $transaction: (cb: (client: unknown) => unknown) => cb(tx),
    } as unknown as PrismaService;

    // desired=[] against a school-B teacher from a school-A admin: no role
    // delta exists, so only the profile write can change anything.
    const outcome = replaceUserRoleSet({
      prisma,
      tenantId: 'tenant-1',
      userId: 'target-1',
      actorUserId: 'actor-1',
      desired: [],
      expected: [],
      organizationId: SCHOOL_A,
      // full_name, not email: an email change is refused earlier by the
      // read-only sign-in email rule (INV-TENANCY-026), which would mask a
      // missing school predicate. Only the profile scope can refuse this.
      profile: { full_name: 'Rewritten By School A' },
    });

    await expect(outcome).rejects.toThrow(NotFoundException);
    expect(profiles[0].full_name).toBeUndefined();
    expect(tx.profiles.updateMany).not.toHaveBeenCalled();
  });
});
