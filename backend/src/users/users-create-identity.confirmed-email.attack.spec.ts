import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { resolveCreateIdentityEmail } from './users-create-identity.helper';

/*
 * INV-SEC-109 (INV-VERIFY-013 sweep of INV-AUTHZ-053): admin attach matches a
 * pending invitation on the auth account's address. That address names the
 * invitee only when the provider confirmed it; an account that signed up with
 * the invited address and never confirmed it must not satisfy the invitation.
 */

const USER = '11111111-1111-4111-8111-111111111111';
const INVITED = 'teacher@school.test';

interface AuthUser {
  id: string;
  email: string;
  email_confirmed_at: Date | null;
}

async function setup(authUser: AuthUser) {
  const findInvitation = jest.fn(() => Promise.resolve({ id: 'inv-1' }));
  const queries: string[] = [];
  const double = {
    auth_users: {
      findUnique: jest.fn((a: { where: { id: string } }) =>
        Promise.resolve(
          a.where.id === authUser.id ? { email: authUser.email } : null,
        ),
      ),
    },
    // auth.users read: honours the confirmed-at filter the query text must
    // carry, so an unconfirmed row is invisible to it.
    $queryRaw: jest.fn((sql: { sql: string; values: unknown[] }) => {
      queries.push(sql.sql);
      const visible =
        sql.values.includes(authUser.id) &&
        /email_confirmed_at\s+IS\s+NOT\s+NULL/i.test(sql.sql) &&
        authUser.email_confirmed_at !== null;
      return Promise.resolve(visible ? [{ email: authUser.email }] : []);
    }),
    user_invitations_v2: { findFirst: findInvitation },
  };
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: double }],
  }).compile();
  const prisma = module.get(PrismaService);
  return { prisma, findInvitation, queries };
}

describe('admin attach needs the provider-confirmed address (INV-SEC-109)', () => {
  it('refuses an unconfirmed auth account carrying the invited address, before matching an invitation', async () => {
    const h = await setup({
      id: USER,
      email: INVITED,
      email_confirmed_at: null,
    });
    await expect(
      resolveCreateIdentityEmail(h.prisma, 't1', USER, INVITED),
    ).rejects.toThrow(BadRequestException);
    expect(h.findInvitation).not.toHaveBeenCalled();
  });

  it('admits a confirmed auth account with a pending invitation, reading the shared confirmed-address query', async () => {
    const h = await setup({
      id: USER,
      email: INVITED,
      email_confirmed_at: new Date('2026-01-01T00:00:00Z'),
    });
    await expect(
      resolveCreateIdentityEmail(h.prisma, 't1', USER, INVITED),
    ).resolves.toBe(INVITED);
    expect(h.queries).toHaveLength(1);
    expect(h.queries[0]).toMatch(/auth\.users/);
    expect(h.findInvitation).toHaveBeenCalledTimes(1);
  });
});
