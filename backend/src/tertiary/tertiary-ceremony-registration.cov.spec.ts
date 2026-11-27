import { Prisma } from '@prisma/client';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import * as scope from './tertiary-scope.helper';

jest.mock('./tertiary-scope.helper', () => ({
  resolveTertiaryCtx: jest.fn(),
  scopeWhere: jest.fn(() => ({ tenant_id: 't', organization_id: 'o' })),
  tertiaryNotFound: jest.fn(),
}));

const dto = { organization_id: 'o', award_id: 'aw', intent_id: 'i' } as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function mk() {
  const prisma = {
    tertiary_ceremony_registrations: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  (scope.resolveTertiaryCtx as jest.Mock).mockResolvedValue({
    tenantId: 't',
    organizationId: 'o',
  });
  return {
    prisma,
    svc: new TertiaryCeremonyRegistrationService(prisma as never, {} as never),
  };
}

describe('register concurrency', () => {
  it('returns the winning reservation as a replay after a unique race', async () => {
    const { prisma, svc } = mk();
    prisma.tertiary_ceremony_registrations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', state: 'RESERVED' });
    prisma.$transaction.mockRejectedValue(unique());
    expect(await svc.register({} as never, 'c1', dto)).toEqual({
      id: 'win',
      state: 'RESERVED',
      replayed: true,
    });
    expect(
      prisma.tertiary_ceremony_registrations.findFirst.mock.calls[1][0].where,
    ).toEqual({
      ceremony_id: 'c1',
      award_id: 'aw',
      state: 'RESERVED',
      tenant_id: 't',
      organization_id: 'o',
    });
  });

  it('rethrows the violation when no winner is visible, and any other error', async () => {
    const { prisma, svc } = mk();
    const err = unique();
    prisma.tertiary_ceremony_registrations.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockRejectedValue(err);
    await expect(svc.register({} as never, 'c1', dto)).rejects.toBe(err);
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(svc.register({} as never, 'c1', dto)).rejects.toBe(boom);
  });
});
