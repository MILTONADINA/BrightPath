import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { runLibraryIntent } from './library-core.helper';
import { double } from '../../test/support/test-double';

// PENDING-MIGRATION-COVERAGE: library_intents @ 20261018030000_bpa_library.sql

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const INTENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RESULT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('library intent ledger is keyed by school (INV-TENANCY-002)', () => {
  it('looks the intent up, writes it and settles it under tenant, school and intent id', async () => {
    const create = jest.fn().mockResolvedValue({});
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const tx = { library_intents: { create, updateMany } };
    const prisma = double<PrismaService>({
      library_intents: { findFirst },
      $transaction: jest.fn(async (callback: (tx: object) => unknown) =>
        callback(tx),
      ),
    });

    await runLibraryIntent(
      prisma,
      {
        actor: { tenantId: TENANT, userId: ACTOR },
        organizationId: SCHOOL_A,
        intentId: INTENT,
        operation: 'TEST',
        input: {},
      },
      async () => ({ kind: 'OK', value: 'done', resultRef: RESULT }),
      async () => 'loaded',
    );

    const key = {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      intent_id: INTENT,
    };
    expect(findFirst).toHaveBeenCalledWith({ where: key });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining(key),
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: key }),
    );
  });
});

describe('library intent key gate (INV-CONTRACT-008)', () => {
  const run = (probeRows: Array<{ ok: number }>) => {
    const unique = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const prisma = double<PrismaService>({
      library_intents: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue(probeRows),
      $transaction: jest.fn().mockRejectedValue(unique),
    });
    return {
      prisma,
      result: runLibraryIntent(
        prisma,
        {
          actor: { tenantId: TENANT, userId: ACTOR },
          organizationId: SCHOOL_A,
          intentId: INTENT,
          operation: 'TEST',
          input: {},
        },
        async () => ({ kind: 'OK', value: 'done', resultRef: RESULT }),
        async () => 'loaded',
      ),
    };
  };

  it('answers 503 naming the intent-scope migration when the key is tenant-only', async () => {
    const { result } = run([]);
    await expect(result).rejects.toMatchObject({
      migration: '20261019130000_library_intent_school_scope.sql',
    });
  });

  it('keeps the original unique violation when the key is school scoped', async () => {
    const { prisma, result } = run([{ ok: 1 }]);
    await expect(result).rejects.toMatchObject({ code: 'P2002' });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
