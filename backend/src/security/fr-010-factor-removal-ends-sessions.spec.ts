import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  disableFactorsAndEndAssurance,
  removeFactorByIdAndEndAssurance,
} from './factor-removal-revocation.helper';
import { Security2faService } from './security-2fa.service';
import { SecurityMfaMethodsService } from './security-mfa-methods.service';

const USER = '11111111-1111-4111-8111-111111111111';
const ADMIN = '22222222-2222-4222-8222-222222222222';
const TENANT = '44444444-4444-4444-8444-444444444444';
const OTHER_TENANT = '55555555-5555-4555-8555-555555555555';
const FACTOR = '66666666-6666-4666-8666-666666666666';

function fakePrisma(opts: { disabled?: number; bffEpoch?: number } = {}) {
  const tx = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn().mockResolvedValue({ id: USER }),
    },
    user_mfa: {
      updateMany: jest.fn().mockResolvedValue({ count: opts.disabled ?? 1 }),
      findUnique: jest.fn().mockResolvedValue({ id: FACTOR, user_id: USER }),
      delete: jest.fn().mockResolvedValue({ id: FACTOR }),
    },
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockImplementation((sql: Prisma.Sql) => {
      const text = sql.sql ?? String(sql);
      if (text.includes('to_regprocedure') || text.includes('to_regclass'))
        return Promise.resolve([{ installed: true }]);
      return Promise.resolve([{ epoch: opts.bffEpoch ?? 3 }]);
    }),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  return { prisma, tx };
}

const sqlOf = (mock: jest.Mock) =>
  mock.mock.calls.map((c) => (c[0] as Prisma.Sql).sql ?? String(c[0]));

describe('FR-010 / US-42.4 factor removal ends elevations and every session in the same transaction', () => {
  it('2FA disable ends the principal’s elevations, device sessions and BFF sessions in one transaction', async () => {
    const { prisma, tx } = fakePrisma();
    const service = new Security2faService(
      prisma as never,
      {} as never,
      {} as never,
    );
    await expect(service.disable(USER)).resolves.toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.user_mfa.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: USER } }),
    );
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, user_id: USER, revoked_at: null },
      }),
    );
    expect(tx.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: USER, is_active: true }),
      }),
    );
    expect(sqlOf(tx.$queryRaw).some((s) => s.includes('bff_revoke_all('))).toBe(
      true,
    );
  });

  it('a replayed disable that changes no factor ends nothing', async () => {
    const { prisma, tx } = fakePrisma({ disabled: 0 });
    await disableFactorsAndEndAssurance(prisma as never, USER);
    expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
    expect(tx.user_sessions.updateMany).not.toHaveBeenCalled();
  });

  it('removing a factor by id ends the OWNER’s elevations and sessions, not the admin’s', async () => {
    const { prisma, tx } = fakePrisma();
    const service = new SecurityMfaMethodsService(prisma as never);
    await expect(service.removeById(ADMIN, FACTOR)).resolves.toEqual({
      success: true,
    });
    expect(tx.user_mfa.delete).toHaveBeenCalledWith({ where: { id: FACTOR } });
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, user_id: USER, revoked_at: null },
      }),
    );
    for (const call of tx.user_sessions.updateMany.mock.calls)
      expect(call[0].where.user_id).toBe(USER);
  });

  it('a factor whose owner is in another tenant is 404 and nothing is removed or revoked', async () => {
    const { prisma, tx } = fakePrisma();
    tx.profiles.findUnique.mockResolvedValue({ tenant_id: OTHER_TENANT });
    tx.profiles.findFirst.mockResolvedValue(null);
    await expect(
      removeFactorByIdAndEndAssurance(prisma as never, ADMIN, FACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.user_mfa.delete).not.toHaveBeenCalled();
    expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it('a BFF revocation failure fails the factor removal (no partial success)', async () => {
    const { prisma } = fakePrisma({ bffEpoch: 0 });
    await expect(
      disableFactorsAndEndAssurance(prisma as never, USER),
    ).rejects.toThrow();
  });

  it('never deletes session or elevation history rows', async () => {
    const { prisma, tx } = fakePrisma();
    await disableFactorsAndEndAssurance(prisma as never, USER);
    expect(
      (tx.user_sessions as Record<string, unknown>).deleteMany,
    ).toBeUndefined();
    expect(
      (tx.session_elevations as Record<string, unknown>).deleteMany,
    ).toBeUndefined();
  });
});
