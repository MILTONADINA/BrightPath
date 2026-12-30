import type { Prisma } from '@prisma/client';

/**
 * The recipient-operation fields one outbox transition writes through. A field left
 * undefined is not written, so a transition never erases a provider reference or cost
 * recorded earlier.
 */
export interface RecipientOperationSync {
  state: string;
  now: Date;
  reason?: string | null;
  providerReference?: string | null;
  cost?: { minor: Prisma.Decimal; currency: string } | null;
  provider?: string;
  accountRef?: string | null;
  attemptIncrement?: boolean;
  leaseExpiresAt?: Date | null;
}

type OperationClient = Pick<
  Prisma.TransactionClient,
  'comm_recipient_operations'
>;

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). Writes one outbox
 * transition through to the recipient operation it belongs to, so the operation's state
 * is the outcome of the effect. A row with no operation (an SMS batch that predates the
 * dispatch) is a no-op. The write is scoped by tenant and runs in the caller's
 * transaction where the caller has one. The outbox compare-and-set stays the guard.
 */
export async function syncRecipientOperation(
  tx: OperationClient,
  row: {
    tenant_id: string;
    organization_id: string;
    recipient_operation_id?: string | null;
  },
  sync: RecipientOperationSync,
): Promise<void> {
  if (!row.recipient_operation_id) return;
  const moved = await tx.comm_recipient_operations.updateMany({
    where: {
      id: row.recipient_operation_id,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
    },
    data: {
      state: sync.state,
      suppression_reason: sync.reason ?? null,
      lease_expires_at: sync.leaseExpiresAt ?? null,
      updated_at: sync.now,
      ...(sync.providerReference !== undefined
        ? { provider_reference: sync.providerReference }
        : {}),
      ...(sync.cost !== undefined
        ? {
            cost_minor: sync.cost?.minor ?? null,
            currency: sync.cost?.currency ?? null,
          }
        : {}),
      ...(sync.provider !== undefined
        ? { provider: sync.provider, account_ref: sync.accountRef ?? null }
        : {}),
      ...(sync.attemptIncrement ? { attempt: { increment: 1 } } : {}),
    },
  });
  if (moved.count !== 1)
    throw new Error('COMM_RECIPIENT_OPERATION_SYNC_FAILED');
}
