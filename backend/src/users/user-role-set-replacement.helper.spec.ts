import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { replaceUserRoleSet } from './user-role-set-replacement.helper';
import { roleRemovalTxModels } from './users-assurance.spec-helper';

const inputFor = (
  prisma: PrismaService,
  desired: string[],
  profile?: { full_name: string },
  expected: string[] = ['teacher'],
) => ({
  prisma,
  tenantId: 'tenant-1',
  userId: 'target-1',
  actorUserId: 'owner-1',
  desired,
  expected,
  profile,
});

describe('replaceUserRoleSet W010 serialization', () => {
  it('serializes concurrent full replacements and refuses the one from a stale read', async () => {
    const roles = new Set(['teacher']);
    expect([...roles]).toEqual(['teacher']);
    let serialTail = Promise.resolve<unknown>(undefined);
    let nonSerialReads = 0;
    let releaseNonSerialReads: (() => void) | undefined;
    const nonSerialBarrier = new Promise<void>((resolve) => {
      releaseNonSerialReads = resolve;
    });

    const transaction = jest.fn(
      async (
        callback: (tx: any) => Promise<unknown>,
        options?: { isolationLevel?: string },
      ) => {
        const serial =
          options?.isolationLevel ===
          Prisma.TransactionIsolationLevel.Serializable;
        const run = async () =>
          callback({
            // Removal ends assurance (F42 FR-016) and bumps authority (F36).
            ...roleRemovalTxModels(),
            $executeRaw: jest.fn().mockResolvedValue(1),
            profiles: {
              findFirst: jest.fn().mockResolvedValue({ id: 'target-1' }),
              updateMany: jest.fn(),
            },
            user_roles: {
              findMany: jest.fn(async (args: any) => {
                if (args.where.user_id === 'owner-1')
                  return [{ role: 'owner' }];
                if (!serial && nonSerialReads < 2) {
                  nonSerialReads += 1;
                  if (nonSerialReads === 2) releaseNonSerialReads?.();
                  await nonSerialBarrier;
                }
                return [...roles].map((role) => ({
                  id: `role-${role}`,
                  role,
                  tenant_id: 'tenant-1',
                }));
              }),
              deleteMany: jest.fn(async (args: any) => {
                for (const role of args.where.role.in) roles.delete(role);
              }),
              createMany: jest.fn(async (args: any) => {
                for (const row of args.data) roles.add(row.role);
              }),
            },
          });
        if (!serial) return run();
        const result = serialTail.then(run, run);
        serialTail = result.then(
          () => undefined,
          () => undefined,
        );
        return result;
      },
    );
    const prisma = { $transaction: transaction } as unknown as PrismaService;

    const outcomes = await Promise.allSettled([
      replaceUserRoleSet(inputFor(prisma, ['teacher', 'admin'])),
      replaceUserRoleSet(inputFor(prisma, [])),
    ]);

    // BM-064: both were built on {teacher}; the second may not overwrite the
    // first, so no hybrid and no stale set survives.
    expect(outcomes.map((outcome) => outcome.status)).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(outcomes[1]).toMatchObject({ reason: { status: 409 } });
    expect([...roles].sort()).toEqual(['admin', 'teacher']);
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(
      transaction.mock.calls.every(
        ([, options]) =>
          options?.isolationLevel ===
          Prisma.TransactionIsolationLevel.Serializable,
      ),
    ).toBe(true);
  });

  it('rolls back the profile update when a later role write fails', async () => {
    const state = { full_name: 'before-tagged', roles: new Set(['teacher']) };
    const prisma = {
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        const staged = {
          full_name: state.full_name,
          roles: new Set(state.roles),
        };
        const tx = {
          $executeRaw: jest.fn().mockResolvedValue(1),
          profiles: {
            findFirst: jest.fn(async (args: any) =>
              args.select
                ? { id: 'target-1' }
                : { id: 'target-1', full_name: staged.full_name },
            ),
            updateMany: jest.fn(async (args: any) => {
              staged.full_name = args.data.full_name;
            }),
          },
          user_roles: {
            findMany: jest.fn(async (args: any) =>
              (args.where.user_id === 'owner-1'
                ? ['owner']
                : [...staged.roles]
              ).map((role) => ({
                id: `role-${role}`,
                role,
                tenant_id: 'tenant-1',
              })),
            ),
            deleteMany: jest.fn(),
            createMany: jest
              .fn()
              .mockRejectedValue(new Error('role-write-tagged-failure')),
          },
        };
        const result = await callback(tx);
        state.full_name = staged.full_name;
        state.roles = staged.roles;
        return result;
      }),
    } as unknown as PrismaService;

    await expect(
      replaceUserRoleSet(
        inputFor(prisma, ['teacher', 'admin'], { full_name: 'after-tagged' }),
      ),
    ).rejects.toThrow('role-write-tagged-failure');
    expect(state.full_name).toBe('before-tagged');
    expect([...state.roles]).toEqual(['teacher']);
  });

  it('preserves an authorized ordinary role replacement', async () => {
    const roles = new Set(['teacher']);
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'target-1' }) },
      user_roles: {
        findMany: jest.fn(async (args: any) =>
          (args.where.user_id === 'owner-1' ? ['owner'] : [...roles]).map(
            (role) => ({ id: `role-${role}`, role, tenant_id: 'tenant-1' }),
          ),
        ),
        deleteMany: jest.fn(),
        createMany: jest.fn(async (args: any) => {
          for (const row of args.data) roles.add(row.role);
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    } as unknown as PrismaService;

    await replaceUserRoleSet(inputFor(prisma, ['teacher', 'admin']));

    expect([...roles].sort()).toEqual(['admin', 'teacher']);
    expect(tx.user_roles.createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: 'target-1',
          tenant_id: 'tenant-1',
          // INV-TENANCY-002: written explicitly — a tenant-wide actor mints the
          // tenant-wide grant, a school-scoped one mints inside their school.
          organization_id: null,
          role: 'admin',
        },
      ],
      skipDuplicates: true,
    });
  });
});
