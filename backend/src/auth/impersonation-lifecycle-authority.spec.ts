import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { resolveImpersonationAuthority } from './impersonation-authority.helper';
import { resolveEffectiveImpersonation } from './impersonation-context.helper';

/**
 * INV-SEC-012 (locked targets) and INV-SEC-059 (the impersonating actor's
 * authority is re-verified on every effective request). Fakes evaluate the
 * statement they stand in for: user_roles lookups are keyed on the bound user_id.
 */

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const TOKEN = `impersonation_${SESSION_ID}`;

type RoleRow = {
  role: string;
  tenant_id?: string | null;
  organization_id: string | null;
};

function parseQuery(first: unknown, rest: unknown[]) {
  if (Array.isArray(first)) {
    return { text: first.join('?'), values: rest };
  }
  const sql = first as Prisma.Sql;
  return { text: sql.strings.join('?'), values: sql.values };
}

function lifecycleDb(opts: {
  targetStatus: string | null;
  adminRoles: RoleRow[];
  targetRoles: RoleRow[];
}) {
  const profile = {
    id: 'target-1',
    tenant_id: 'tenant-1',
    organization_id: 'school-a',
    school_id: 'school-a',
    status: opts.targetStatus,
  };
  const rolesByUser: Record<string, RoleRow[]> = {
    'admin-1': opts.adminRoles,
    'target-1': opts.targetRoles,
  };
  return {
    profiles: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === profile.id ? profile : null,
      ),
    },
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === 'school-a' ? { id: 'school-a' } : null,
      ),
    },
    $queryRaw: jest.fn(async (first: unknown, ...rest: unknown[]) => {
      const { text, values } = parseQuery(first, rest);
      if (text.includes('FROM user_roles')) {
        return rolesByUser[String(values[0])] ?? [];
      }
      // Session lookup: the statement's WHERE (admin, ended_at, expiry) is
      // satisfied by the fixture; the status predicate is applied in JS.
      return [
        {
          target_user_id: 'target-1',
          tenant_id: 'tenant-1',
          email: 'target@example.test',
          status: opts.targetStatus,
          target_organization_id: 'school-a',
          // Feature 82 FR-011: an active elevation always carries an expiry.
          expires_at: new Date(Date.now() + 30 * 60_000),
        },
      ];
    }),
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(),
  };
}

describe('impersonation start refuses a locked or disabled target (INV-SEC-012)', () => {
  it('start refuses a target whose account is locked', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'locked',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
      ],
      targetRoles: [
        { role: 'teacher', tenant_id: 'tenant-1', organization_id: 'school-a' },
      ],
    });
    await expect(
      resolveImpersonationAuthority(
        prisma as never,
        'admin-1',
        'target-1',
        'tenant-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each(['suspended', 'archived', 'disabled'])(
    'start refuses a target whose account is %s',
    async (status) => {
      const prisma = lifecycleDb({
        targetStatus: status,
        adminRoles: [
          { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
        ],
        targetRoles: [],
      });
      await expect(
        resolveImpersonationAuthority(
          prisma as never,
          'admin-1',
          'target-1',
          'tenant-1',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('start still admits an active target under an admin covering its school', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
      ],
      targetRoles: [],
    });
    await expect(
      resolveImpersonationAuthority(
        prisma as never,
        'admin-1',
        'target-1',
        'tenant-1',
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        tenantId: 'tenant-1',
        targetOrganization: 'school-a',
      }),
    );
  });
});

describe('effective impersonation request (INV-SEC-012, INV-SEC-059)', () => {
  it('an effective request refuses a session whose target is locked', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'locked',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
      ],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('an effective request refuses once the admin no longer holds admin/owner', async () => {
    // Admin demoted after the session started: no admin/owner role rows remain.
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [],
      targetRoles: [
        { role: 'teacher', tenant_id: 'tenant-1', organization_id: 'school-a' },
      ],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('an effective request refuses an admin whose only admin row is in another tenant', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-2', organization_id: null },
      ],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('an effective request refuses an admin scoped to a different school', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-1', organization_id: 'school-b' },
      ],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('an effective request still resolves while the admin holds a covering admin row', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [
        { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
      ],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).resolves.toEqual(
      expect.objectContaining({
        effectiveUserId: 'target-1',
        tenantId: 'tenant-1',
      }),
    );
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('an effective request still resolves for a NULL-tenant admin row the start path accepts', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [{ role: 'admin', tenant_id: null, organization_id: null }],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).resolves.toEqual(
      expect.objectContaining({ effectiveUserId: 'target-1' }),
    );
  });
});
