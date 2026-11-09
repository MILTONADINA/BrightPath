import { BadRequestException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RefundsService } from './refunds.service';
import { RefundsWorkflowService } from './refunds-workflow.service';

// These state-machine fixtures use exact whole currency units after the
// service boundary has converted Prisma Decimal values.
type ExactFixtureMoney = number;

type RefundRow = {
  id: string;
  tenant_id: string;
  payment_id: string;
  student_id: string;
  amount: ExactFixtureMoney;
  currency: string;
  reason: string;
  refund_method: string;
  status: string;
  deleted_at: Date | null;
  updated_at: Date;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('refund process/delete serialization', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const REFUND = '22222222-2222-4222-8222-222222222222';
  const OTHER_REFUND = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const PAYMENT = '33333333-3333-4333-8333-333333333333';
  const OTHER_PAYMENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const STUDENT = '44444444-4444-4444-8444-444444444444';
  const USER = '55555555-5555-4555-8555-555555555555';

  function statefulServices(options?: {
    status?: string;
    paymentStatus?: string;
    forceOldInterleaving?: boolean;
  }) {
    const refunds: RefundRow[] = [
      {
        id: REFUND,
        tenant_id: TENANT,
        payment_id: PAYMENT,
        student_id: STUDENT,
        amount: 40,
        currency: 'KES',
        reason: 'duplicate collection',
        refund_method: 'cash',
        status: options?.status ?? 'approved',
        deleted_at: null,
        updated_at: new Date('2026-08-14T08:00:00.000Z'),
      },
      {
        id: OTHER_REFUND,
        tenant_id: OTHER_TENANT,
        payment_id: OTHER_PAYMENT,
        student_id: STUDENT,
        amount: 25,
        currency: 'GHS',
        reason: 'other tenant refund',
        refund_method: 'cash',
        status: 'approved',
        deleted_at: null,
        updated_at: new Date('2026-08-14T08:00:00.000Z'),
      },
    ];
    const payments = [
      {
        id: PAYMENT,
        tenant_id: TENANT,
        student_id: STUDENT,
        amount: 100,
        status: options?.paymentStatus ?? 'completed',
        invoice_id: null,
        payment_method: 'cash',
        metadata: null as Record<string, unknown> | null,
        deleted_at: null,
      },
      {
        id: OTHER_PAYMENT,
        tenant_id: OTHER_TENANT,
        student_id: STUDENT,
        amount: 200,
        status: 'completed',
        invoice_id: null,
        payment_method: 'cash',
        metadata: null as Record<string, unknown> | null,
        deleted_at: null,
      },
    ];
    const bothReadApproved = deferred();
    const processCommitted = deferred();
    let unguardedApprovedReads = 0;
    let refundLockHeld = false;
    let refundLockReleased = deferred();

    type TxState = { ownsRefundLock: boolean };
    const match = (row: Record<string, unknown>, where: Record<string, any>) =>
      Object.entries(where).every(([key, expected]) => {
        const actual = row[key];
        if (expected === undefined) return true;
        if (expected === null || typeof expected !== 'object') {
          return actual === expected;
        }
        if ('in' in expected) return expected.in.includes(actual);
        if ('not' in expected) return actual !== expected.not;
        return true;
      });
    const findRefund = (where: Record<string, any>) =>
      refunds.find((row) => match(row, where));
    const findPayment = (where: Record<string, any>) =>
      payments.find((row) => match(row, where));

    const refundApi = (txState?: TxState) => ({
      findFirst: jest.fn(
        async ({
          where,
          include,
        }: {
          where: Record<string, any>;
          include?: Record<string, unknown>;
        }) => {
          const row = findRefund(where);
          if (
            options?.forceOldInterleaving &&
            !txState?.ownsRefundLock &&
            row?.id === REFUND &&
            row.status === 'approved' &&
            unguardedApprovedReads < 2
          ) {
            unguardedApprovedReads += 1;
            if (unguardedApprovedReads === 2) bothReadApproved.resolve();
            await bothReadApproved.promise;
          }
          if (!row) return null;
          const payment = findPayment({
            id: row.payment_id,
            tenant_id: row.tenant_id,
          });
          return include?.payments
            ? { ...row, payments: payment ? { ...payment } : null }
            : { ...row };
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, any>;
          data: Record<string, unknown>;
        }) => {
          const row = findRefund(where);
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, any>;
          data: Record<string, unknown>;
        }) => {
          // Under the vulnerable implementation, make the stale delete land
          // after the processing transaction has durably completed.
          if (
            options?.forceOldInterleaving &&
            !txState?.ownsRefundLock &&
            data.deleted_at
          ) {
            await processCommitted.promise;
          }
          const row = findRefund(where);
          if (!row) throw new Error('refund not found');
          Object.assign(row, data);
          return { ...row };
        },
      ),
      aggregate: jest.fn(async ({ where }: { where: Record<string, any> }) => ({
        _sum: {
          amount: refunds
            .filter((row) => match(row, where))
            .reduce((sum, row) => sum + row.amount, 0),
        },
      })),
    });

    const paymentApi = {
      findFirst: jest.fn(async ({ where }: { where: Record<string, any> }) => {
        const row = findPayment(where);
        return row ? { ...row } : null;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, any>;
          data: Record<string, unknown>;
        }) => {
          const row = findPayment(where);
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
    };

    const transaction = jest.fn(
      async (callback: (tx: any) => Promise<unknown>) => {
        const txState: TxState = { ownsRefundLock: false };
        const tx = {
          refunds: refundApi(txState),
          payments: paymentApi,
          invoices: {
            findFirst: jest.fn(),
            updateMany: jest.fn(),
          },
          credit_notes: { create: jest.fn() },
          $queryRaw: jest.fn(
            async (query: TemplateStringsArray | { sql: string }) => {
              const sql =
                'sql' in query ? query.sql : Array.from(query).join(' ');
              if (sql.includes('SELECT r.id, r.payment_id FROM refunds')) {
                if (refundLockHeld) await refundLockReleased.promise;
                refundLockHeld = true;
                refundLockReleased = deferred();
                txState.ownsRefundLock = true;
                return [{ id: REFUND, payment_id: PAYMENT }];
              }
              if (sql.includes('locked_payment AS MATERIALIZED')) {
                return [{ payments: 1 }];
              }
              if (sql.includes('FROM public.payment_allocations')) return [];
              if (sql.includes('poisoned_invoice_relation')) {
                return [
                  {
                    poisoned_invoice_relation: false,
                    poisoned_payment_relation: false,
                  },
                ];
              }
              if (sql.includes('AS poisoned')) return [{ poisoned: false }];
              const payment = payments.find(
                (row) => row.id === PAYMENT && row.tenant_id === TENANT,
              );
              return payment ? [{ id: payment.id }] : [];
            },
          ),
        };
        try {
          const result = await callback(tx);
          if (refunds[0].status === 'processed') processCommitted.resolve();
          return result;
        } finally {
          if (txState.ownsRefundLock) {
            refundLockHeld = false;
            refundLockReleased.resolve();
          }
        }
      },
    );

    const prisma = {
      refunds: refundApi(),
      payments: paymentApi,
      $transaction: transaction,
    } as unknown as PrismaService;
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    } as unknown as AuditService;
    const workflow = new RefundsWorkflowService(prisma, audit);
    const service = new RefundsService(prisma, audit, {} as any, workflow);

    return {
      service,
      workflow,
      refunds,
      payments,
      visibleRefunds: () =>
        refunds.filter((row) => row.tenant_id === TENANT && !row.deleted_at),
      refundableHeadroom: () => {
        const used = refunds
          .filter(
            (row) =>
              row.tenant_id === TENANT &&
              row.payment_id === PAYMENT &&
              row.status !== 'rejected' &&
              !row.deleted_at,
          )
          .reduce((sum, row) => sum + row.amount, 0);
        return payments[0].amount - used;
      },
    };
  }

  it('does not tombstone a refund after processing has committed money state', async () => {
    const db = statefulServices({ forceOldInterleaving: true });

    const [processResult, deleteResult] = await Promise.allSettled([
      db.workflow.process(REFUND, TENANT, USER),
      db.service.softDelete(REFUND, TENANT, USER),
    ]);

    expect(processResult.status).toBe('fulfilled');
    expect(deleteResult).toMatchObject({
      status: 'rejected',
      reason: expect.any(BadRequestException),
    });
    expect(db.refunds).toHaveLength(2);
    expect(db.refunds[0]).toMatchObject({
      status: 'processed',
      deleted_at: null,
      amount: 40,
    });
    expect(db.visibleRefunds()).toHaveLength(1);
    expect(db.refundableHeadroom()).toBe(60);
    expect(db.payments[0]).toMatchObject({
      status: 'completed',
      metadata: { manual_refunded_amount: '40.00' },
    });
    expect(db.refunds[1]).toMatchObject({
      tenant_id: OTHER_TENANT,
      status: 'approved',
      deleted_at: null,
      amount: 25,
    });
  });

  it('still soft-deletes an ordinary unprocessed refund without touching another tenant', async () => {
    const db = statefulServices({ status: 'pending' });

    const deleted = await db.service.softDelete(REFUND, TENANT, USER);

    expect(deleted).toMatchObject({ id: REFUND, status: 'pending' });
    expect(deleted.deleted_at).toBeInstanceOf(Date);
    expect(db.visibleRefunds()).toHaveLength(0);
    expect(db.refunds).toHaveLength(2);
    expect(db.refunds[1]).toMatchObject({
      tenant_id: OTHER_TENANT,
      status: 'approved',
      deleted_at: null,
    });
  });

  it('allows a genuine process retry after its rejected payment state is corrected', async () => {
    const db = statefulServices({ paymentStatus: 'pending' });

    await expect(db.workflow.process(REFUND, TENANT, USER)).rejects.toThrow(
      "Cannot process a refund for payment status 'pending'",
    );
    expect(db.refunds[0]).toMatchObject({
      status: 'approved',
      deleted_at: null,
    });
    expect(db.payments[0].metadata).toBeNull();

    db.payments[0].status = 'completed';
    const retried = await db.workflow.process(REFUND, TENANT, USER);

    expect(retried).toMatchObject({ id: REFUND, status: 'processed' });
    expect(db.refunds[0]).toMatchObject({
      status: 'processed',
      deleted_at: null,
    });
    expect(db.payments[0].metadata).toEqual({
      manual_refunded_amount: '40.00',
    });
    expect(db.visibleRefunds()).toHaveLength(1);
    expect(db.refundableHeadroom()).toBe(60);
  });
});
