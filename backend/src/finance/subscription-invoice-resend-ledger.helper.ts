import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

const RESEND_LEDGER_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_PATH = '/finance/platform/subscription-invoices/:id/resend';

type ResendResult = { sent: boolean; message?: string };
type LedgerRow = {
  status_code: number | null;
  response: Prisma.JsonValue | null;
};

/**
 * INV-CONC-002: the resend marker is durable BEFORE the email is handed to the
 * transport, so a retry with the same operation key cannot send again. A
 * completed result (status 200) is replayed. A marker whose send threw is left
 * unresolved (102) and refused under the same key, because the outcome is
 * unknown. A new resend uses a new operation key.
 */
export async function sendSubscriptionInvoiceResendOnce(
  prisma: PrismaService,
  tenantId: string,
  operationKey: string,
  send: () => Promise<ResendResult>,
): Promise<ResendResult> {
  const key = `subscription-invoice-resend:${tenantId}:${operationKey}`;
  const prior = await prisma.idempotency_keys.findUnique({
    where: { key, tenant_id: tenantId },
  });
  if (prior) return replayCompletedResend(prior);
  try {
    await prisma.idempotency_keys.create({
      data: {
        key,
        method: 'POST',
        path: RESEND_PATH,
        response: Prisma.JsonNull,
        status_code: 102,
        tenant_id: tenantId,
        expires_at: new Date(Date.now() + RESEND_LEDGER_TTL_MS),
      },
    });
  } catch (error) {
    // A concurrent duplicate lost the unique-key race: replay the winner.
    if ((error as { code?: string })?.code === 'P2002') {
      const winner = await prisma.idempotency_keys.findUnique({
        where: { key, tenant_id: tenantId },
      });
      if (winner) return replayCompletedResend(winner);
    }
    throw error;
  }
  const result = await send();
  await prisma.idempotency_keys.update({
    where: { key, tenant_id: tenantId },
    data: {
      response: result,
      status_code: 200,
    },
  });
  return result;
}

function replayCompletedResend(row: LedgerRow): ResendResult {
  if (
    row.status_code === 200 &&
    row.response &&
    typeof row.response === 'object'
  ) {
    return row.response as ResendResult;
  }
  throw new ConflictException(
    'A subscription invoice resend with this key is unresolved; use a new operation key',
  );
}
