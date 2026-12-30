import { platformOperatorAuthorityRead } from '../auth/role-grants/role-grant.resolver';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPriceListAuthority,
  OperatorGrantPriceListAuthority,
} from './price-list-authority';

jest.mock('../auth/role-grants/role-grant.resolver', () => ({
  platformOperatorAuthorityRead: jest.fn(),
}));

const grants = jest.mocked(platformOperatorAuthorityRead);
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

  /** One live operator grant, `held` being the operations it stores. */
  const store = (held: string[]) =>
    ({
      access_grants: {
        findFirst: jest.fn(
          async ({ where }: { where: { operations: { has: string } } }) =>
            held.includes(where.operations.has) ? { id: 'grant-1' } : null,
        ),
      },
    }) as unknown as PrismaService;
  const live = () =>
    grants.mockResolvedValue({
      rows: [{ id: 'grant-1' }] as never,
      complete: true,
    });

  it('admits each of two operators whose live grant holds the capability, read per call', async () => {
    live();
    const db = store(['saas.catalog.manage', 'saas.catalog.approve']);
    const authority = new OperatorGrantPriceListAuthority(db);
    await authority.assert('operator-1', 'saas.catalog.manage');
    await authority.assert('operator-2', 'saas.catalog.approve');
    expect(grants.mock.calls.map((c) => c[1].principalId)).toEqual([
      'operator-1',
      'operator-2',
    ]);
    expect(grants.mock.calls[0][0]).toBe(db);
    expect(grants.mock.calls[0][1].now).toBeInstanceOf(Date);
  });

  it('reads the capability from the live grants only', async () => {
    live();
    const db = store(['saas.catalog.manage']);
    await new OperatorGrantPriceListAuthority(db).assert(
      'operator-1',
      'saas.catalog.manage',
    );
    expect(db.access_grants.findFirst).toHaveBeenCalledWith({
      where: {
        id: { in: ['grant-1'] },
        tenant_id: null,
        operations: { has: 'saas.catalog.manage' },
      },
      select: { id: true },
    });
  });

  it('refuses a live operator grant that does not hold the capability', async () => {
    live();
    const error = await refusal(
      new OperatorGrantPriceListAuthority(
        store(['saas.catalog.manage']),
      ).assert('operator-1', 'saas.catalog.approve'),
    );
    expect(error.code).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
    expect(error.details).toEqual({ capability: 'saas.catalog.approve' });
  });

  it('refuses a principal with no live platform-operator grant, whatever its labels', async () => {
    grants.mockResolvedValue({ rows: [], complete: true });
    const db = store(['saas.catalog.approve']);
    const error = await refusal(
      new OperatorGrantPriceListAuthority(db).assert(
        'platform_admin',
        'saas.catalog.approve',
      ),
    );
    expect(error.code).toBe(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED);
    expect(error.getStatus()).toBe(403);
    expect(db.access_grants.findFirst).not.toHaveBeenCalled();
  });
});
