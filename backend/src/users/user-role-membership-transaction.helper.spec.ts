import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withUserRoleMembershipTransaction } from './user-role-membership-transaction.helper';

describe('withUserRoleMembershipTransaction (INV-CONC-001)', () => {
  it('never enters a membership decision before a delayed database lock succeeds', async () => {
    let rejectLock!: (error: Error) => void;
    const lock = new Promise<void>((_resolve, reject) => {
      rejectLock = reject;
    });
    const tx = { $executeRaw: jest.fn(() => lock) };
    const prisma = {
      $transaction: jest.fn(
        async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
      ),
    };
    const decision = jest.fn();
    const result = withUserRoleMembershipTransaction(
      prisma as never,
      'tenant-a',
      'user-a',
      decision,
    );
    await Promise.resolve();
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(decision).not.toHaveBeenCalled();
    const failure = new Error('database lock unavailable');
    const rejected = expect(result).rejects.toBe(failure);
    rejectLock(failure);
    await rejected;
    expect(decision).not.toHaveBeenCalled();
  });

  it('takes the tenant/user advisory lock before the membership decision', async () => {
    const order: string[] = [];
    const tx = {
      $executeRaw: jest.fn(async (_sql: Prisma.Sql) => order.push('lock')),
    };
    const transaction = jest.fn(
      async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    );
    const prisma = { $transaction: transaction } as unknown as PrismaService;

    await expect(
      withUserRoleMembershipTransaction(
        prisma,
        'tenant-a',
        'user-a',
        async () => {
          order.push('decision');
          return 'committed';
        },
      ),
    ).resolves.toBe('committed');

    expect(order).toEqual(['lock', 'decision']);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    const sql = tx.$executeRaw.mock.calls[0][0];
    expect(sql.strings.join('')).toContain('pg_advisory_xact_lock');
    expect(sql.strings.join('')).toContain('brightpath-user-role-membership');
    expect(sql.values).toContain('tenant-a:user-a');
  });

  it('serializes a grant followed by deprovision so no role resurrects', async () => {
    const lockTails = new Map<string, Promise<void>>();
    const prisma = {
      $transaction: jest.fn(
        async (
          work: (client: { $executeRaw: jest.Mock }) => Promise<unknown>,
        ) => {
          let unlock: (() => void) | undefined;
          const tx = {
            $executeRaw: jest.fn(async (sql: { values: unknown[] }) => {
              const key = String(sql.values[0]);
              const previous = lockTails.get(key) ?? Promise.resolve();
              let release!: () => void;
              const held = new Promise<void>((resolve) => (release = resolve));
              lockTails.set(
                key,
                previous.then(() => held),
              );
              await previous;
              unlock = release;
            }),
          };
          try {
            return await work(tx);
          } finally {
            unlock?.();
          }
        },
      ),
    } as unknown as PrismaService;
    const roles = new Set<string>();
    let enterGrant!: () => void;
    const grantEntered = new Promise<void>((resolve) => (enterGrant = resolve));
    let releaseGrant!: () => void;
    const grantMayFinish = new Promise<void>(
      (resolve) => (releaseGrant = resolve),
    );
    let deprovisionEntered = false;

    const grant = withUserRoleMembershipTransaction(
      prisma,
      'tenant-a',
      'user-a',
      async () => {
        roles.add('teacher');
        enterGrant();
        await grantMayFinish;
      },
    );
    await grantEntered;
    const deprovision = withUserRoleMembershipTransaction(
      prisma,
      'tenant-a',
      'user-a',
      async () => {
        deprovisionEntered = true;
        roles.clear();
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(deprovisionEntered).toBe(false);

    releaseGrant();
    await Promise.all([grant, deprovision]);

    expect(deprovisionEntered).toBe(true);
    expect([...roles]).toEqual([]);
  });

  it('maps persistent serialization contention to a retryable conflict', async () => {
    const transaction = jest.fn().mockRejectedValue({ code: 'P2034' });
    const prisma = { $transaction: transaction } as unknown as PrismaService;

    await expect(
      withUserRoleMembershipTransaction(
        prisma,
        'tenant-a',
        'user-a',
        jest.fn(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).toHaveBeenCalledTimes(3);
  });
});
