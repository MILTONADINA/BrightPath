import { createHash } from 'crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type ReceiptPayment = {
  id: string;
  tenant_id: string;
  student_id: string;
  guardian_id: string | null;
  processed_by: string | null;
  payment_method: string | null;
  amount: Prisma.Decimal | number | string | null;
  currency: string | null;
};

type ReceiptRequirement = 'amount_or_currency' | 'recipient';

export class MobileMoneyReceiptRequirementError extends Error {
  constructor(
    readonly requirement: ReceiptRequirement,
    paymentId: string,
  ) {
    super(`Payment ${paymentId} has no exact receipt ${requirement}`);
    this.name = 'MobileMoneyReceiptRequirementError';
  }
}

function receiptProvider(method: string | null): 'airtel' | 'mtn' | null {
  const normalized = (method ?? '').toLowerCase();
  if (normalized === 'airtel') return 'airtel';
  if (normalized === 'mtn') return 'mtn';
  return null;
}

export function mobileMoneyReceiptId(
  provider: 'airtel' | 'mtn',
  paymentId: string,
): string {
  const bytes = createHash('sha256')
    .update(`brightpath:momo-notification:${provider}:${paymentId}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function receiptRecipient(
  tx: Prisma.TransactionClient,
  payment: ReceiptPayment,
): Promise<string | null> {
  if (payment.processed_by) {
    const payer = await tx.profiles.findFirst({
      where: { id: payment.processed_by, tenant_id: payment.tenant_id },
      select: { id: true },
    });
    if (payer) return payer.id;
  }
  const student = await tx.students.findFirst({
    where: { id: payment.student_id, tenant_id: payment.tenant_id },
    select: { profile_id: true },
  });
  if (student?.profile_id) return student.profile_id;
  if (payment.guardian_id) {
    const guardian = await tx.guardians.findFirst({
      where: {
        id: payment.guardian_id,
        tenant_id: payment.tenant_id,
      },
      select: { user_id: true },
    });
    if (guardian?.user_id) return guardian.user_id;
  }
  const link = await tx.student_guardians.findFirst({
    where: {
      tenant_id: payment.tenant_id,
      student_id: payment.student_id,
      guardians: {
        tenant_id: payment.tenant_id,
        user_id: { not: null },
      },
    },
    select: { guardians: { select: { user_id: true } } },
    orderBy: [{ is_primary_contact: 'desc' }, { created_at: 'asc' }],
  });
  return link?.guardians.user_id ?? null;
}

async function persistMobileMoneyReceipt(
  tx: Prisma.TransactionClient,
  logger: Logger,
  payment: ReceiptPayment,
  failClosed: boolean,
): Promise<void> {
  const provider = receiptProvider(payment.payment_method);
  if (!provider) return;
  const currency = payment.currency?.trim().toUpperCase() ?? '';
  if (!/^[A-Z]{3}$/.test(currency) || payment.amount === null) {
    if (failClosed) {
      throw new MobileMoneyReceiptRequirementError(
        'amount_or_currency',
        payment.id,
      );
    }
    logger.error(`Payment ${payment.id} has no exact receipt currency/amount`);
    return;
  }
  let amount: string;
  try {
    const decimal = new Prisma.Decimal(payment.amount);
    if (!decimal.isFinite() || decimal.lessThanOrEqualTo(0)) throw new Error();
    amount = decimal.toFixed(2);
  } catch {
    if (failClosed) {
      throw new MobileMoneyReceiptRequirementError(
        'amount_or_currency',
        payment.id,
      );
    }
    logger.error(`Payment ${payment.id} has no exact receipt currency/amount`);
    return;
  }
  const recipientId = await receiptRecipient(tx, payment);
  if (!recipientId) {
    if (failClosed) {
      throw new MobileMoneyReceiptRequirementError('recipient', payment.id);
    }
    logger.error(`Payment ${payment.id} has no receipt recipient`);
    return;
  }
  const providerName =
    provider === 'airtel' ? 'Airtel Money' : 'MTN Mobile Money';
  await tx.notifications.create({
    data: {
      id: mobileMoneyReceiptId(provider, payment.id),
      tenant_id: payment.tenant_id,
      recipient_id: recipientId,
      subject: 'Payment Received',
      body: `${providerName} payment of ${currency} ${amount} received successfully.`,
      type: 'payment',
      channel: 'in_app',
      status: 'pending',
      metadata: { payment_id: payment.id, provider, currency },
    },
    select: { id: true },
  });
}

/** Best-effort repair used by cleanup after an independent provider query. */
export async function persistCleanupMobileMoneyReceipt(
  tx: Prisma.TransactionClient,
  logger: Logger,
  payment: ReceiptPayment,
): Promise<void> {
  return persistMobileMoneyReceipt(tx, logger, payment, false);
}

/** Required receipt write inside the canonical callback settlement effect. */
export async function persistCanonicalMobileMoneyReceipt(
  tx: Prisma.TransactionClient,
  logger: Logger,
  payment: ReceiptPayment,
): Promise<void> {
  return persistMobileMoneyReceipt(tx, logger, payment, true);
}
