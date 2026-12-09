import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { syncRecipientOperation } from './comm-recipient-operation-sync.helper';
import {
  deferOutboxRow,
  finishOutboxRow,
  markDispatching,
  reclaimExpiredLeases,
} from './comm-outbox-transition.helper';
import { applyVerifiedProviderStatus } from '../provider-callback/comm-provider-status-apply.helper';
import { ACTOR, SCHOOL, TENANT, LINK_A } from './comm-outbox-fake.spec-helper';

const NOW = new Date('2026-12-06T12:00:00Z');
const ROW = {
  id: 'outbox',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  recipient_operation_id: 'operation',
  recipient_relationship_id: LINK_A,
  purpose: 'guardian_messaging',
  body: 'Meeting tomorrow',
  generation: 4,
  enqueued_by: ACTOR,
  effect_id: 'effect',
};

async function fixture() {
  const tx = {
    comm_outbox: {
      updateMany: jest.fn(async () => ({ count: 1 })),
      findMany: jest.fn(async () => [
        {
          ...ROW,
          channel: 'sms',
          state: 'indeterminate',
          delivery_state: null,
          provider_reference: 'reference',
          reserved_segments: 1,
          cost_minor: null,
        },
      ]),
    },
    comm_recipient_operations: {
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    comm_provider_status_events: { create: jest.fn(async () => ({})) },
    communication_provider_acceptances: {
      createMany: jest.fn(async () => ({ count: 1 })),
    },
    audit_logs: {
      create: jest.fn(async () => ({})),
      createMany: jest.fn(async () => ({ count: 1 })),
    },
    $queryRaw: jest.fn(async () => [ROW]),
  };
  const transaction = jest.fn(
    async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  );
  const moduleRef = await Test.createTestingModule({
    providers: [
      {
        provide: PrismaService,
        useValue: { ...tx, $transaction: transaction },
      },
    ],
  }).compile();
  return { prisma: moduleRef.get(PrismaService), tx, transaction };
}

/** Feature 09 FR-023: outbox CAS and recipient projection commit together. */
describe('FR-023 recipient operation synchronization', () => {
  it('marks the effect and the scoped recipient operation inside the same transaction', async () => {
    const { prisma, tx, transaction } = await fixture();
    await expect(
      markDispatching(prisma, ROW, NOW, {
        provider: 'sandbox',
        accountRef: 'account',
      }),
    ).resolves.toBe(5);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(tx.comm_outbox.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: ROW.id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          state: 'leased',
          generation: 4,
        },
      }),
    );
    expect(tx.comm_recipient_operations.updateMany).toHaveBeenCalledWith({
      where: { id: 'operation', tenant_id: TENANT, organization_id: SCHOOL },
      data: expect.objectContaining({
        state: 'dispatching',
        provider: 'sandbox',
        account_ref: 'account',
        attempt: { increment: 1 },
      }),
    });
  });

  it('does not write the operation when the outbox CAS loses', async () => {
    const { prisma, tx } = await fixture();
    tx.comm_outbox.updateMany.mockResolvedValue({ count: 0 });
    await expect(markDispatching(prisma, ROW, NOW)).resolves.toBeNull();
    await expect(
      finishOutboxRow(
        prisma,
        ROW,
        { state: 'dispatching', generation: 4 },
        { state: 'accepted', releases: false },
        NOW,
      ),
    ).resolves.toBe(false);
    expect(tx.comm_recipient_operations.updateMany).not.toHaveBeenCalled();
  });

  it('rejects the transaction when the scoped operation cannot be synchronized', async () => {
    const { prisma, tx } = await fixture();
    tx.comm_recipient_operations.updateMany.mockResolvedValue({ count: 0 });
    await expect(markDispatching(prisma, ROW, NOW)).rejects.toThrow(
      'COMM_RECIPIENT_OPERATION_SYNC_FAILED',
    );
  });

  it('keeps legacy batches without an operation a no-op', async () => {
    const { prisma, tx } = await fixture();
    await syncRecipientOperation(
      prisma,
      { ...ROW, recipient_operation_id: null },
      { state: 'queued', now: NOW },
    );
    expect(tx.comm_recipient_operations.updateMany).not.toHaveBeenCalled();
  });

  it('writes terminal and quiet-hours outcomes through without inventing cost or provider evidence', async () => {
    const { prisma, tx } = await fixture();
    await finishOutboxRow(
      prisma,
      ROW,
      { state: 'dispatching', generation: 4 },
      { state: 'suppressed', reason: 'REVOKED', releases: true },
      NOW,
    );
    expect(tx.comm_recipient_operations.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: {
          state: 'suppressed',
          suppression_reason: 'REVOKED',
          lease_expires_at: null,
          updated_at: NOW,
        },
      }),
    );
    await deferOutboxRow(prisma, ROW, 4, NOW, 'QUIET_HOURS', NOW);
    expect(tx.comm_recipient_operations.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: {
          state: 'queued',
          suppression_reason: null,
          lease_expires_at: null,
          updated_at: NOW,
        },
      }),
    );
  });

  it('writes an expired post-effect lease as indeterminate, never as a retry', async () => {
    const { prisma, tx } = await fixture();
    await expect(reclaimExpiredLeases(prisma, 10, NOW)).resolves.toEqual({
      requeued: 1,
      indeterminate: 1,
    });
    expect(tx.comm_recipient_operations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'indeterminate',
          suppression_reason: 'LEASE_EXPIRED_AFTER_EFFECT_MARKER',
        }),
      }),
    );
  });

  it('reconciles the recipient operation with the authenticated provider outcome in the same transaction', async () => {
    const { prisma, tx } = await fixture();
    await expect(
      applyVerifiedProviderStatus(
        prisma,
        {
          provider: 'sandbox',
          accountRef: 'account',
          providerReference: 'reference',
          clientReference: null,
          eventRef: 'event',
          status: 'accepted',
          occurredAt: NOW,
          cost: null,
        },
        true,
        NOW,
      ),
    ).resolves.toBe('applied');
    expect(tx.comm_recipient_operations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'operation', tenant_id: TENANT, organization_id: SCHOOL },
        data: expect.objectContaining({
          state: 'accepted',
          provider_reference: 'reference',
        }),
      }),
    );
  });
});
