import { ForbiddenException, PayloadTooLargeException } from '@nestjs/common';
import { loadPasskeyCredentialInventory } from './passkey-credential-inventory.helper';

describe('complete bounded passkey credential inventory', () => {
  const findMany = jest.fn();
  const transaction = jest.fn();
  const prisma = { $transaction: transaction } as never;
  const page = (start: number, count: number) =>
    Array.from({ length: count }, (_, offset) => ({
      id: String(start + offset).padStart(12, '0'),
      credential_id: `credential-${start + offset}`,
      transports: ['internal'],
    }));

  beforeEach(() => {
    jest.resetAllMocks();
    transaction.mockImplementation((work) =>
      work({ webauthn_credentials: { findMany } }),
    );
  });

  it('retains credentials beyond the first page with exact owner and tenant predicates', async () => {
    findMany
      .mockResolvedValueOnce(page(0, 100))
      .mockResolvedValueOnce(page(100, 2));
    const result = await loadPasskeyCredentialInventory(
      prisma,
      'actor',
      'tenant',
    );
    expect(result).toHaveLength(102);
    expect(result[100]).toEqual({
      credential_id: 'credential-100',
      transports: ['internal'],
    });
    expect(result[101]).toEqual({
      credential_id: 'credential-101',
      transports: ['internal'],
    });
    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: { user_id: 'actor', tenant_id: 'tenant' },
      select: { id: true, credential_id: true, transports: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    expect(findMany).toHaveBeenNthCalledWith(2, {
      where: {
        user_id: 'actor',
        tenant_id: 'tenant',
        id: { gt: '000000000099' },
      },
      select: { id: true, credential_id: true, transports: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
  });

  it('continues an exact full page until the empty successor, with explicit null tenant scope', async () => {
    findMany.mockResolvedValueOnce(page(0, 100)).mockResolvedValueOnce([]);
    expect(
      await loadPasskeyCredentialInventory(prisma, 'actor', null),
    ).toHaveLength(100);
    expect(findMany.mock.calls[0][0].where.tenant_id).toBeNull();
    expect(findMany.mock.calls[1][0].where.tenant_id).toBeNull();
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('returns an empty inventory only when the actual scoped read is empty', async () => {
    findMany.mockResolvedValue([]);
    await expect(
      loadPasskeyCredentialInventory(prisma, 'actor', 'tenant'),
    ).resolves.toEqual([]);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('rejects omitted scope before querying rather than treating it as a wildcard', async () => {
    await expect(
      loadPasskeyCredentialInventory(prisma, '', 'tenant'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      loadPasskeyCredentialInventory(prisma, 'actor', undefined as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('propagates a later-page failure instead of returning a partial option list', async () => {
    const failure = new Error('database unavailable');
    findMany.mockResolvedValueOnce(page(0, 100)).mockRejectedValueOnce(failure);
    await expect(
      loadPasskeyCredentialInventory(prisma, 'actor', 'tenant'),
    ).rejects.toBe(failure);
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('throws at the existing non-caller-widenable materialization ceiling', async () => {
    let next = 0;
    findMany.mockImplementation(() => {
      const result = page(next, 100);
      next += 100;
      return Promise.resolve(result);
    });
    await expect(
      loadPasskeyCredentialInventory(prisma, 'actor', 'tenant'),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(findMany).toHaveBeenCalledTimes(2001);
    expect(findMany.mock.calls[2000][0].where.id).toEqual({
      gt: '000000199999',
    });
  });
});
