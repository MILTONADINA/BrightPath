import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { resolveImpersonationAuthority } from './impersonation-authority.helper';
import { resolveEffectiveImpersonation } from './impersonation-context.helper';
import { ImpersonationService } from './impersonation.service';

/**
 * Convergence adjudication repro (module auth). Each test encodes the invariant
 * a candidate violates and FAILS on the current code.
 *
 * Fakes evaluate the statement they stand in for: user_roles lookups are keyed on
 * the bound user_id, and the uuid cast raises the same error Postgres raises.
 */

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const TOKEN = `impersonation_${SESSION_ID}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RoleRow = { role: string; organization_id: string | null };

/** Accepts a tagged template (strings, ...values) or a Prisma.sql object. */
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
  sessionActive?: boolean;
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
        },
      ];
    }),
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(),
  };
}

describe('adjudication: impersonation of a locked target (INV-SEC-012)', () => {
  it('start refuses a target whose account is locked', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'locked',
      adminRoles: [{ role: 'admin', organization_id: null }],
      targetRoles: [{ role: 'teacher', organization_id: 'school-a' }],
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

  it('an effective request refuses a session whose target is locked', async () => {
    const prisma = lifecycleDb({
      targetStatus: 'locked',
      adminRoles: [],
      targetRoles: [],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('adjudication: impersonating actor authority is re-checked (auth-session)', () => {
  it('an effective request refuses once the admin no longer holds admin/owner', async () => {
    // Admin demoted after the session started: no admin/owner role rows remain.
    const prisma = lifecycleDb({
      targetStatus: 'active',
      adminRoles: [],
      targetRoles: [{ role: 'teacher', organization_id: 'school-a' }],
    });
    await expect(
      resolveEffectiveImpersonation(prisma as never, 'admin-1', TOKEN),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('adjudication: malformed impersonation session id (contract)', () => {
  it('end maps a non-uuid session id to a client error, not a 500', async () => {
    const prisma = {
      $queryRaw: jest.fn(async (first: unknown, ...rest: unknown[]) => {
        const { text, values } = parseQuery(first, rest);
        if (
          text.includes('FROM impersonation_logs') &&
          !UUID.test(String(values[0]))
        ) {
          // What Postgres raises for `'not-a-uuid'::uuid`.
          throw new Error(
            `invalid input syntax for type uuid: "${String(values[0])}"`,
          );
        }
        return [];
      }),
      $executeRaw: jest.fn(async () => 1),
      $transaction: jest.fn(),
    };
    const service = new ImpersonationService(prisma as never);
    const err = await service
      .endImpersonation('not-a-uuid', 'admin-1', 'tenant-1')
      .catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(InternalServerErrorException);
    expect(
      err instanceof BadRequestException || err instanceof NotFoundException,
    ).toBe(true);
  });
});
