import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { loadAutoMatchPaymentIds } from './reconciliation-auto-match-cohort.helper';

describe('automatic reconciliation cohort integrity', () => {
  const tenantId = '00000000-0000-4000-8000-000000000001';
  const actorScope = {
    tenantWide: false as const,
    organizationIds: ['00000000-0000-4000-8000-000000000201'],
  };

  function harness(poisonedPaymentRelation = false) {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: poisonedPaymentRelation,
        },
      ]),
      payments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'payment-a' }]),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback) => callback(tx)),
    };
    return {
      prisma: prisma as unknown as PrismaService,
      tx,
      prismaMock: prisma,
    };
  }

  it('preflights and materializes the exact complete cohort in one repeatable-read snapshot', async () => {
    const { prisma, tx, prismaMock } = harness();

    await expect(
      loadAutoMatchPaymentIds(prisma, tenantId, actorScope),
    ).resolves.toEqual([{ id: 'payment-a' }]);

    expect(prismaMock.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      }),
    );
    const poisonQuery = tx.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const poisonText = poisonQuery.strings.join(' ').replace(/\s+/g, ' ');
    expect(poisonText).toContain("integrity_base_payment.status = 'completed'");
    expect(poisonText).toContain('integrity_base_payment.invoice_id IS NULL');
    expect(poisonText).toContain(
      "integrity_base_payment.metadata -> 'needs_review'",
    );
    expect(poisonText).toContain('scope_student.organization_id IN');
    expect(poisonQuery.values).toContain(actorScope.organizationIds[0]);
    expect(tx.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          status: 'completed',
          invoice_id: null,
          deleted_at: null,
          NOT: { metadata: { path: ['needs_review'], equals: true } },
        }),
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 500,
      }),
    );
  });

  it('rejects relation poison before any eligible ID can be processed', async () => {
    const { prisma, tx } = harness(true);

    await expect(loadAutoMatchPaymentIds(prisma, tenantId)).rejects.toThrow(
      'Automatic reconciliation cohort relation ownership could not be established',
    );
    expect(tx.payments.findMany).not.toHaveBeenCalled();
  });
});
