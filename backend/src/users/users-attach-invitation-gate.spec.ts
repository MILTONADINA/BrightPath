import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';
import { UsersService } from './users.service';

/*
 * INV-TENANCY-027: an admin attaches an existing auth account to a tenant only
 * with a pending, unexpired invitation to that tenant for the account's email.
 * users-19: the create DTO binds an existing auth UUID; without this gate any
 * unprofiled auth account could be attached to the caller's tenant.
 */

type Row = Record<string, unknown>;

const NOW = Date.now();
const FUTURE = new Date(NOW + 86_400_000);
const PAST = new Date(NOW - 86_400_000);

const AUTH: Row = { id: 'u-new', email: 'Teacher@School.test' };

interface InvitationWhere {
  tenant_id: string;
  email: { equals: string; mode: string };
  status: string;
  accepted_at: null;
  expires_at: { gt: Date };
}

/**
 * Evaluates the invitation predicates it is given. It refuses an email filter
 * without case-insensitive mode, so weakening the query fails the test.
 */
function invitationFinder(rows: Row[]) {
  return jest.fn(async ({ where }: { where: InvitationWhere }) => {
    if (where.email.mode !== 'insensitive') {
      throw new Error('invitation email match must be case-insensitive');
    }
    const found = rows.find(
      (row) =>
        row.tenant_id === where.tenant_id &&
        String(row.email).toLowerCase() === where.email.equals.toLowerCase() &&
        row.status === where.status &&
        row.accepted_at === where.accepted_at &&
        (row.expires_at as Date).getTime() > where.expires_at.gt.getTime(),
    );
    return found ? { id: found.id } : null;
  });
}

function clientWith(invitations: Row[]) {
  return {
    auth_users: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === AUTH.id ? { email: AUTH.email } : null,
      ),
    },
    // INV-SEC-109: the provider confirmed the account's address.
    $queryRaw: jest.fn(async () => [{ email: AUTH.email }]),
    user_invitations_v2: { findFirst: invitationFinder(invitations) },
    profiles: {
      create: jest.fn(async ({ data }: { data: Row }) => data),
    },
  };
}

function serviceFor(client: ReturnType<typeof clientWith>): UsersService {
  return new UsersService(
    client as unknown as PrismaService,
    new UsersProfileService(client as unknown as PrismaService),
    {} as never,
  );
}

const pendingInvite = (overrides: Row = {}): Row => ({
  id: 'inv-1',
  tenant_id: 't1',
  email: 'teacher@school.test',
  status: 'pending',
  accepted_at: null,
  expires_at: FUTURE,
  ...overrides,
});

describe('admin create requires a pending invitation for the account (INV-TENANCY-027)', () => {
  it('admits an unprofiled auth account with a pending, unexpired tenant invitation and stores the identity email', async () => {
    const client = clientWith([pendingInvite()]);

    await serviceFor(client).create('t1', {
      id: AUTH.id,
      email: 'teacher@school.test',
    } as never);

    expect(client.profiles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: AUTH.id,
          email: AUTH.email,
          tenant_id: 't1',
        }),
      }),
    );
  });

  it('refuses an auth account with no invitation to the tenant and writes nothing', async () => {
    const client = clientWith([]);

    await expect(
      serviceFor(client).create('t1', {
        id: AUTH.id,
        email: 'teacher@school.test',
      } as never),
    ).rejects.toThrow(BadRequestException);
    expect(client.profiles.create).not.toHaveBeenCalled();
  });

  it.each([
    ['an expired invitation', pendingInvite({ expires_at: PAST })],
    ['an accepted invitation', pendingInvite({ accepted_at: PAST })],
    ['a non-pending invitation', pendingInvite({ status: 'cancelled' })],
    ['an invitation to another tenant', pendingInvite({ tenant_id: 't2' })],
    [
      'an invitation for another email',
      pendingInvite({ email: 'someone-else@school.test' }),
    ],
  ])('refuses %s', async (_label, invitation) => {
    const client = clientWith([invitation]);

    await expect(
      serviceFor(client).create('t1', {
        id: AUTH.id,
        email: 'teacher@school.test',
      } as never),
    ).rejects.toThrow(BadRequestException);
    expect(client.profiles.create).not.toHaveBeenCalled();
  });
});
