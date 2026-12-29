import { livePlatformRoleGrants } from '../auth/role-grants/role-grant.resolver';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPriceListAuthority,
  OperatorGrantPriceListAuthority,
} from './price-list-authority';

jest.mock('../auth/role-grants/role-grant.resolver', () => ({
  livePlatformRoleGrants: jest.fn(),
}));

const grants = jest.mocked(livePlatformRoleGrants);
const prisma = {} as PrismaService;
const refusal = async (work: Promise<void>) => {
  const error: unknown = await work.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DomainException);
  return error as DomainException;
};

describe('price list authority (FR-032)', () => {
  beforeEach(() => grants.mockReset());

  it('the default authority refuses both drafting and approving', async () => {
    const authority = new DenyAllPriceListAuthority();
    for (const capability of [
      'saas.catalog.manage',
      'saas.catalog.approve',
    ] as const) {
      const error = await refusal(authority.assert('operator-1', capability));
      expect(error.code).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
      expect(error.details).toEqual({ capability });
    }
  });

  it('the default authority refuses in every runtime, whoever asks', async () => {
    const before = process.env.NODE_ENV;
    try {
      for (const runtime of ['production', 'development', 'test', '']) {
        process.env.NODE_ENV = runtime;
        for (const actor of ['operator-1', 'platform_admin', '']) {
          for (const capability of [
            'saas.catalog.manage',
            'saas.catalog.approve',
          ] as const) {
            await refusal(
              new DenyAllPriceListAuthority().assert(actor, capability),
            );
          }
        }
      }
    } finally {
      process.env.NODE_ENV = before;
    }
    expect(grants).not.toHaveBeenCalled();
  });

  it('admits each of two operators that hold a live platform-operator grant, read per call', async () => {
    grants.mockResolvedValue([{} as never]);
    const authority = new OperatorGrantPriceListAuthority(prisma);
    await authority.assert('operator-1', 'saas.catalog.manage');
    await authority.assert('operator-2', 'saas.catalog.approve');
    expect(grants.mock.calls.map((c) => c[1].principalId)).toEqual([
      'operator-1',
      'operator-2',
    ]);
    expect(grants.mock.calls[0][0]).toBe(prisma);
    expect(grants.mock.calls[0][1].now).toBeInstanceOf(Date);
  });

  it('refuses a principal with no live platform-operator grant, whatever its labels', async () => {
    grants.mockResolvedValue([]);
    const error = await refusal(
      new OperatorGrantPriceListAuthority(prisma).assert(
        'platform_admin',
        'saas.catalog.approve',
      ),
    );
    expect(error.code).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
    expect(error.getStatus()).toBe(403);
  });
});
