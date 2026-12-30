import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from './dto/mobile-money-settlement.dto';
import { feeCaptureExceedsSharedHeadroom } from './mobile-money-fee-headroom.helper';
import { persistCanonicalMobileMoneyReceipt } from './mobile-money-receipt.helper';
import { isProviderPayableInvoiceStatus } from './provider-invoice-payability';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';
import { reverseCapturedFeeAllocations } from './captured-cash-quarantine.helper';
import { activatePaidPlanCheckoutInTransaction } from './paid-plan-checkout-activation.helper';
import {
  exactJsonMoneyOrNull,
  jsonbArrayOrEmpty,
} from './finance-jsonb-sql.helper';

type Tx = Prisma.TransactionClient;
export type MobileMoneySettlementState =
  'settled' | 'quarantined' | 'unchanged';

type FeePaymentRow = {
  id: string;
  invoice_id: string | null;
  status: string;
  tenant_id: string;
  student_id: string;
  guardian_id: string | null;
  processed_by: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  amount: Prisma.Decimal | number | string | null;
  currency: string | null;
  captured_cash_quarantine: boolean;
  invalid_amount: boolean;
  invalid_currency: boolean;
  review_reason: string | null;
  stripe_livemode: boolean | null;
};

type InvoiceDecisionRow = {
  id: string;
  status: string;
  no_balance: boolean;
  exceeds_balance: boolean;
  total_amount: string;
  amount_paid: string;
  organization_id: string | null;
  currency_mismatch: boolean;
  preexisting_payment_effect: boolean;
};

type SubscriptionPaymentRow = {
  id: string;
  invoice_id: string | null;
  status: string | null;
  amount: Prisma.Decimal | number | string | null;
  currency: string | null;
  payment_method: string | null;
  payment_reference: string | null;
};

type SubscriptionInvoiceRow = {
  id: string;
  status: string;
  total_amount: string;
  currency: string | null;
  line_items: unknown;
};

const receiptLogger = new Logger('MobileMoneySettlement');
const feeRefundedAmount = exactJsonMoneyOrNull(
  Prisma.sql`payment.metadata->'refunded_amount'`,
  Prisma.sql`payment.metadata->>'refunded_amount'`,
);
const feeDisputedAmount = exactJsonMoneyOrNull(
  Prisma.sql`payment.metadata->'stripe_disputed_amount'`,
  Prisma.sql`payment.metadata->>'stripe_disputed_amount'`,
);
const feeManualRefundedAmount = exactJsonMoneyOrNull(
  Prisma.sql`payment.metadata->'manual_refunded_amount'`,
  Prisma.sql`payment.metadata->>'manual_refunded_amount'`,
);
const feeManualReversal = Prisma.sql`
  CASE
    WHEN NOT (
      COALESCE(payment.metadata, '{}'::jsonb) ?| ARRAY[
        'manual_refund_version', 'manual_refund_representation',
        'manual_refunded_amount', 'manual_refund_allocations'
      ]
    ) THEN 0::numeric
    WHEN payment.metadata->>'manual_refund_version' = 'v1'
      AND ${feeManualRefundedAmount} IS NOT NULL
    THEN ${feeManualRefundedAmount}
    ELSE NULL::numeric
  END
`;
const feeNetAllocationAmount = Prisma.sql`
  CASE
    WHEN payment.payment_method = 'stripe'
      AND payment.metadata->>'stripe_financial_version' = 'v1'
    THEN CASE
      WHEN ${feeRefundedAmount} IS NOT NULL
        AND ${feeDisputedAmount} IS NOT NULL
        AND ${feeManualReversal} IS NOT NULL
        AND ${feeManualReversal} + ${feeRefundedAmount} +
          ${feeDisputedAmount} <= payment.amount
      THEN GREATEST(
        payment.amount - ${feeManualReversal} -
          ${feeRefundedAmount} - ${feeDisputedAmount},
        0
      )
      ELSE NULL::numeric
    END
    ELSE payment.amount
  END
`;

function requireWrite(rows: Array<{ id: string }>, message: string): void {
  if (rows.length !== 1) throw new ConflictException(message);
}

function exactProviderAmount(dto: MobileMoneySettlementDto): Prisma.Decimal {
  return new Prisma.Decimal(dto.provider_amount).toDecimalPlaces(2);
}

function providerMismatchReason(
  payment: { amount: unknown; currency: string | null },
  dto: MobileMoneySettlementDto,
): string | null {
  let amountMatches = false;
  try {
    amountMatches = new Prisma.Decimal(
      payment.amount as Prisma.Decimal.Value,
    ).equals(exactProviderAmount(dto));
  } catch {
    amountMatches = false;
  }
  if (!amountMatches) return 'provider_payment_amount_mismatch';
  return payment.currency === dto.provider_currency
    ? null
    : 'provider_payment_currency_mismatch';
}

function canonicalPaymentMethods(
  provider: MobileMoneySettlementProvider,
): ReadonlySet<string> {
  if (provider === MobileMoneySettlementProvider.MPESA) {
    return new Set(['mpesa']);
  }
  if (provider === MobileMoneySettlementProvider.AIRTEL) {
    return new Set(['airtel', 'airtel_money']);
  }
  if (provider === MobileMoneySettlementProvider.MTN) {
    return new Set(['mtn', 'mtn_mobile_money']);
  }
  return new Set(['stripe']);
}

function assertProviderOwnsPayment(
  payment: {
    payment_method: string | null;
    payment_reference: string | null;
    stripe_livemode?: boolean | null;
  },
  dto: MobileMoneySettlementDto,
): void {
  if (payment.payment_reference !== dto.provider_reference) {
    throw new ConflictException(
      'Provider settlement reference does not match the locked payment',
    );
  }
  if (
    !canonicalPaymentMethods(dto.provider).has(payment.payment_method ?? '')
  ) {
    throw new ConflictException(
      'Provider settlement does not own the locked payment method',
    );
  }
  if (
    dto.provider === MobileMoneySettlementProvider.STRIPE &&
    (dto.kind !== MobileMoneySettlementKind.FEE ||
      dto.provider_source !== 'tenant' ||
      typeof dto.provider_livemode !== 'boolean' ||
      payment.stripe_livemode === null ||
      payment.stripe_livemode !== dto.provider_livemode)
  ) {
    throw new ConflictException(
      'Stripe fee settlement provenance does not match the locked payment',
    );
  }
}

async function quarantineFeePayment(
  tx: Tx,
  dto: MobileMoneySettlementDto,
  payment: FeePaymentRow,
  reason: string,
  expectedStatus = 'pending',
): Promise<MobileMoneySettlementState> {
  await reverseCapturedFeeAllocations(tx, {
    tenantId: dto.tenant_id,
    paymentId: dto.payment_id,
    processedAt: dto.processed_at,
  });
  const metadata = JSON.stringify(dto.metadata ?? {});
  const preserveOriginals =
    expectedStatus === 'completed' && payment.captured_cash_quarantine;
  const quarantined = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.payments AS payment
    SET status = 'completed', invoice_id = NULL,
        amount = ${dto.provider_amount}::numeric,
        currency = ${dto.provider_currency},
        metadata = COALESCE(payment.metadata, '{}'::jsonb) ||
          ${metadata}::jsonb || jsonb_build_object(
            'needs_review', true,
            'provider_confirmed', true,
            'quarantine_kind', 'captured_cash',
            'quarantined_at', CASE WHEN ${preserveOriginals}
              THEN payment.metadata->>'quarantined_at'
              ELSE ${dto.processed_at} END,
            'review_reason', ${reason},
            'original_invoice_id', CASE WHEN ${preserveOriginals}
              THEN payment.metadata->'original_invoice_id'
              ELSE to_jsonb(${payment.invoice_id}::uuid) END,
            'original_payment_amount', CASE WHEN ${preserveOriginals}
              THEN payment.metadata->>'original_payment_amount'
              ELSE ${String(payment.amount ?? '')} END,
            'original_payment_currency', CASE WHEN ${preserveOriginals}
              THEN payment.metadata->>'original_payment_currency'
              ELSE ${payment.currency} END
          ),
        updated_at = ${dto.processed_at}::timestamptz
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id IS NOT DISTINCT FROM ${payment.invoice_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = ${expectedStatus}
      AND payment.deleted_at IS NULL
    RETURNING payment.id
  `);
  requireWrite(quarantined, 'Relation-poisoned fee payment claim was lost');
  return 'quarantined';
}

async function completedFeeReplayIsConsistent(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ consistent: boolean }>>(Prisma.sql`
    SELECT (
      payment.amount > 0
      AND COALESCE(payment.currency, '') ~ '^[A-Z]{3}$'
      AND payment.invoice_id IS NOT NULL
      AND (
        (
          ${feeNetAllocationAmount} = 0
          AND NOT EXISTS (
            SELECT 1 FROM public.payment_allocations allocation
            WHERE allocation.payment_id = payment.id
          )
        )
        OR (
          ${feeNetAllocationAmount} > 0
          AND (
            (
              NOT EXISTS (
                SELECT 1 FROM public.payment_allocations allocation
                WHERE allocation.payment_id = payment.id
              )
              AND (
                NOT (
                  COALESCE(payment.metadata, '{}'::jsonb) ?
                    'invoice_allocations'
                )
                OR (
                  jsonb_typeof(payment.metadata->'invoice_allocations') =
                    'array'
                  AND jsonb_array_length(${jsonbArrayOrEmpty(
                    Prisma.sql`payment.metadata->'invoice_allocations'`,
                  )}) = 0
                )
              )
            )
            OR (
              EXISTS (
                SELECT 1 FROM public.payment_allocations allocation
                WHERE allocation.payment_id = payment.id
              )
              AND (
                SELECT COALESCE(sum(allocation.amount), 0)
                FROM public.payment_allocations allocation
                WHERE allocation.payment_id = payment.id
              ) = ${feeNetAllocationAmount}
              AND NOT EXISTS (
                SELECT 1
                FROM public.payment_allocations allocation
                JOIN public.invoices invoice
                  ON invoice.id = allocation.invoice_id
                WHERE allocation.payment_id = payment.id
                GROUP BY invoice.id, invoice.amount_paid
                HAVING COALESCE(invoice.amount_paid, 0) < sum(allocation.amount)
              )
            )
          )
        )
      )
    ) AS consistent
    FROM public.payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = 'completed'
      AND payment.deleted_at IS NULL
  `);
  return rows[0]?.consistent === true;
}

/** Applied-schema-only fee settlement; every ledger write shares one tx. */
export async function settleFeePaymentInTransaction(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<MobileMoneySettlementState> {
  const payments = await tx.$queryRaw<FeePaymentRow[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT payment.id, payment.invoice_id, payment.status, payment.tenant_id,
      payment.student_id, payment.guardian_id, payment.processed_by,
      payment.payment_method, payment.payment_reference,
      payment.amount, payment.currency,
      COALESCE(payment.metadata->>'needs_review', 'false') = 'true'
        AND payment.metadata->>'quarantine_kind' = 'captured_cash'
        AS captured_cash_quarantine,
      payment.amount <= 0 AS invalid_amount,
      COALESCE(payment.currency, '') !~ '^[A-Z]{3}$' AS invalid_currency,
      payment.metadata->>'review_reason' AS review_reason,
      CASE WHEN jsonb_typeof(payment.metadata->'stripe_livemode') = 'boolean'
        THEN (payment.metadata->>'stripe_livemode')::boolean
        ELSE NULL END AS stripe_livemode
    FROM public.payments AS payment
    CROSS JOIN writer_lock
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.deleted_at IS NULL
    FOR UPDATE
  `);
  const payment = payments[0];
  if (!payment) return 'unchanged';
  assertProviderOwnsPayment(payment, dto);
  if (payment.status !== 'pending') {
    if (payment.status !== 'completed') return 'unchanged';
    if (payment.invalid_amount || payment.invalid_currency) {
      return quarantineFeePayment(
        tx,
        dto,
        payment,
        payment.invalid_amount
          ? 'invalid_provider_payment_amount'
          : 'invalid_provider_payment_currency',
        'completed',
      );
    }
    const providerMismatch = providerMismatchReason(payment, dto);
    if (providerMismatch) {
      try {
        await lockAndAssertPaymentRelations(tx, {
          tenantId: dto.tenant_id,
          paymentId: dto.payment_id,
          context: 'Provider fee settlement replay',
        });
      } catch (error) {
        if (!(error instanceof FinanceRelationIntegrityException)) throw error;
        return quarantineFeePayment(
          tx,
          dto,
          payment,
          'relation_integrity_failure',
          'completed',
        );
      }
      return quarantineFeePayment(
        tx,
        dto,
        payment,
        providerMismatch,
        'completed',
      );
    }
    if (payment.captured_cash_quarantine) {
      return quarantineFeePayment(
        tx,
        dto,
        payment,
        payment.review_reason ?? 'captured_cash_requires_review',
        'completed',
      );
    }
    try {
      await lockAndAssertPaymentRelations(tx, {
        tenantId: dto.tenant_id,
        paymentId: dto.payment_id,
        context: 'Provider fee settlement replay',
      });
    } catch (error) {
      if (!(error instanceof FinanceRelationIntegrityException)) throw error;
      return quarantineFeePayment(
        tx,
        dto,
        payment,
        'relation_integrity_failure',
        'completed',
      );
    }
    if (!(await completedFeeReplayIsConsistent(tx, dto))) {
      return quarantineFeePayment(
        tx,
        dto,
        payment,
        'settlement_constituents_inconsistent',
        'completed',
      );
    }
    return 'settled';
  }

  if (payment.invalid_amount || payment.invalid_currency) {
    return quarantineFeePayment(
      tx,
      dto,
      payment,
      payment.invalid_amount
        ? 'invalid_provider_payment_amount'
        : 'invalid_provider_payment_currency',
    );
  }

  const providerMismatch = providerMismatchReason(payment, dto);
  if (providerMismatch) {
    return quarantineFeePayment(tx, dto, payment, providerMismatch);
  }

  try {
    await lockAndAssertPaymentRelations(tx, {
      tenantId: dto.tenant_id,
      paymentId: dto.payment_id,
      context: 'Provider fee settlement payment',
    });
  } catch (error) {
    if (!(error instanceof FinanceRelationIntegrityException)) throw error;
    return quarantineFeePayment(tx, dto, payment, 'relation_integrity_failure');
  }

  const metadata = JSON.stringify(dto.metadata ?? {});
  if (!payment.invoice_id) {
    return quarantineFeePayment(
      tx,
      dto,
      payment,
      'provider_payment_missing_invoice',
    );
  }

  const invoices = await tx.$queryRaw<InvoiceDecisionRow[]>(Prisma.sql`
    SELECT invoice.id, invoice.status,
      invoice.total_amount - COALESCE(invoice.amount_paid, 0) <= 0 AS no_balance,
      payment.amount >
        invoice.total_amount - COALESCE(invoice.amount_paid, 0) AS exceeds_balance,
      invoice.total_amount::text AS total_amount,
      COALESCE(invoice.amount_paid, 0)::text AS amount_paid,
      COALESCE(
        invoice.organization_id,
        (SELECT student.organization_id FROM public.students AS student
          WHERE student.id = invoice.student_id
            AND student.tenant_id = invoice.tenant_id)
      ) AS organization_id,
      COALESCE(invoice.currency, '') !~ '^[A-Z]{3}$'
        OR payment.currency <> invoice.currency AS currency_mismatch,
      EXISTS (
        SELECT 1 FROM public.payment_allocations AS existing_allocation
        WHERE existing_allocation.payment_id = payment.id
      ) OR (
        COALESCE(payment.metadata, '{}'::jsonb) ? 'invoice_allocations'
        AND (
          jsonb_typeof(payment.metadata->'invoice_allocations') <> 'array'
          OR jsonb_array_length(${jsonbArrayOrEmpty(
            Prisma.sql`payment.metadata->'invoice_allocations'`,
          )}) <> 0
        )
      ) AS preexisting_payment_effect
    FROM public.invoices AS invoice
    JOIN public.payments AS payment
      ON payment.id = ${dto.payment_id}::uuid
     AND payment.tenant_id = ${dto.tenant_id}::uuid
     AND payment.invoice_id = invoice.id
     AND payment.payment_reference = ${dto.provider_reference}
    WHERE invoice.id = ${payment.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE OF invoice
  `);
  const invoice = invoices[0];
  if (!invoice) throw new ConflictException('Linked fee invoice was missing');
  if (invoice.preexisting_payment_effect) {
    throw new ConflictException(
      'Pending fee payment already has a credit constituent',
    );
  }

  const payable = isProviderPayableInvoiceStatus(invoice.status);
  // INV-MONEY-043: the SQL balance above is aid-blind; the capture must also
  // fit the shared headroom or it is quarantined, not refused at COMMIT.
  const exceedsSharedHeadroom =
    payable &&
    !invoice.no_balance &&
    !invoice.exceeds_balance &&
    (await feeCaptureExceedsSharedHeadroom(tx, {
      tenantId: dto.tenant_id,
      invoiceId: invoice.id,
      organizationId: invoice.organization_id,
      totalAmount: invoice.total_amount,
      amountPaid: invoice.amount_paid,
      captureAmount: payment.amount,
    }));
  if (
    !payable ||
    invoice.no_balance ||
    invoice.exceeds_balance ||
    exceedsSharedHeadroom ||
    invoice.currency_mismatch
  ) {
    const reason = invoice.currency_mismatch
      ? 'provider_payment_currency_mismatch'
      : !payable || invoice.no_balance
        ? 'late_payment_for_terminal_invoice'
        : 'late_payment_exceeds_invoice_balance';
    return quarantineFeePayment(tx, dto, payment, reason);
  }

  const credited = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH source AS (
      SELECT payment.amount
      FROM public.payments AS payment
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id = ${payment.invoice_id}::uuid
        AND payment.payment_reference = ${dto.provider_reference}
        AND payment.status = 'pending'
    )
    UPDATE public.invoices AS invoice
    SET amount_paid = COALESCE(invoice.amount_paid, 0) + source.amount,
        status = CASE
          WHEN COALESCE(invoice.amount_paid, 0) + source.amount >=
            invoice.total_amount THEN 'paid'
          ELSE 'partial'
        END,
        balance = invoice.total_amount -
          (COALESCE(invoice.amount_paid, 0) + source.amount),
        updated_at = ${dto.processed_at}::timestamptz
    FROM source
    WHERE invoice.id = ${payment.invoice_id}::uuid
      AND invoice.tenant_id = ${dto.tenant_id}::uuid
    RETURNING invoice.id
  `);
  requireWrite(credited, 'Linked fee invoice was not creditable');

  const allocations = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    INSERT INTO public.payment_allocations (
      tenant_id, payment_id, invoice_id, amount
    )
    SELECT payment.tenant_id, payment.id, payment.invoice_id, payment.amount
    FROM public.payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${payment.invoice_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = 'pending'
    RETURNING id
  `);
  requireWrite(allocations, 'Fee payment allocation was not recorded');

  // Airtel/MTN emit the receipt as part of the same irreversible effect. If
  // persistence fails, the enclosing Prisma transaction rolls back invoice,
  // allocation, and payment writes so stale-payment reconciliation can retry.
  await persistCanonicalMobileMoneyReceipt(tx, receiptLogger, payment);

  const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.payments AS payment
    SET status = 'completed',
        metadata = (
          COALESCE(payment.metadata, '{}'::jsonb) - ARRAY[
            'needs_review', 'review_reason', 'reviewed_at', 'cleanup_retries',
            'quarantine_kind', 'quarantined_at'
          ]::text[]
        ) || ${metadata}::jsonb || jsonb_build_object(
          'provider_confirmed', true
        ),
        updated_at = ${dto.processed_at}::timestamptz
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id = ${payment.invoice_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = 'pending'
    RETURNING payment.id
  `);
  requireWrite(completed, 'Fee payment claim was lost');
  await lockAndAssertPaymentRelations(tx, {
    tenantId: dto.tenant_id,
    paymentId: dto.payment_id,
    context: 'Provider fee settlement final state',
  });
  if (!(await completedFeeReplayIsConsistent(tx, dto))) {
    throw new ConflictException('Fee payment settlement was not exact');
  }
  return 'settled';
}

async function quarantineSubscriptionPayment(
  tx: Tx,
  dto: MobileMoneySettlementDto,
  payment: SubscriptionPaymentRow,
  expectedStatus: string,
  deriveInvoice = true,
): Promise<MobileMoneySettlementState> {
  const quarantined = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    UPDATE public.subscription_payments AS payment
    SET status = 'refund_required',
        amount = ${dto.provider_amount}::numeric,
        currency = ${dto.provider_currency},
        processed_at = CASE WHEN ${expectedStatus} = 'refund_required'
          THEN payment.processed_at ELSE ${dto.processed_at}::timestamptz END
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.invoice_id IS NOT DISTINCT FROM ${payment.invoice_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = ${expectedStatus}
    RETURNING payment.id
  `);
  requireWrite(quarantined, 'Subscription quarantine claim was lost');

  if (payment.invoice_id && deriveInvoice) {
    await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH coverage AS (
        SELECT COALESCE(sum(completed.amount), 0) AS amount
        FROM public.subscription_payments AS completed
        WHERE completed.invoice_id = ${payment.invoice_id}::uuid
          AND completed.tenant_id = ${dto.tenant_id}::uuid
          AND completed.status = 'completed'
      )
      UPDATE public.subscription_invoices AS invoice
      SET status = CASE
            WHEN coverage.amount <= 0 THEN 'pending'
            WHEN coverage.amount >= invoice.total_amount THEN 'paid'
            ELSE 'partial'
          END,
          paid_at = CASE WHEN coverage.amount >= invoice.total_amount
            THEN invoice.paid_at ELSE NULL END,
          updated_at = ${dto.processed_at}::timestamptz
      FROM coverage
      WHERE invoice.id = ${payment.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      RETURNING invoice.id
    `);
  }
  return 'quarantined';
}

async function subscriptionCurrencyCohortIsExact(
  tx: Tx,
  dto: MobileMoneySettlementDto,
  invoiceId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ exact: boolean }>>(Prisma.sql`
    SELECT NOT EXISTS (
      SELECT 1
      FROM public.subscription_payments AS completed
      WHERE completed.invoice_id = ${invoiceId}::uuid
        AND completed.tenant_id = ${dto.tenant_id}::uuid
        AND completed.status = 'completed'
        AND (
          completed.amount <= 0
          OR completed.currency IS DISTINCT FROM ${dto.provider_currency}
        )
    ) AS exact
  `);
  return rows[0]?.exact === true;
}

async function completedSubscriptionReplayIsConsistent(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ consistent: boolean }>>(Prisma.sql`
    SELECT (
      payment.amount = ${dto.provider_amount}::numeric
      AND payment.currency = ${dto.provider_currency}
      AND (
        payment.invoice_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.subscription_invoices AS invoice
          CROSS JOIN LATERAL (
            SELECT COALESCE(sum(completed.amount), 0) AS amount
            FROM public.subscription_payments AS completed
            WHERE completed.invoice_id = invoice.id
              AND completed.tenant_id = ${dto.tenant_id}::uuid
              AND completed.status = 'completed'
              AND completed.currency = ${dto.provider_currency}
          ) AS coverage
          WHERE invoice.id = payment.invoice_id
            AND invoice.tenant_id = ${dto.tenant_id}::uuid
            AND invoice.currency = ${dto.provider_currency}
            AND NOT EXISTS (
              SELECT 1
              FROM public.subscription_payments AS poisoned
              WHERE poisoned.invoice_id = invoice.id
                AND poisoned.tenant_id = ${dto.tenant_id}::uuid
                AND poisoned.status = 'completed'
                AND (
                  poisoned.amount <= 0
                  OR poisoned.currency IS DISTINCT FROM ${dto.provider_currency}
                )
            )
            AND coverage.amount <= invoice.total_amount
            AND invoice.status = CASE
              WHEN coverage.amount >= invoice.total_amount THEN 'paid'
              WHEN coverage.amount > 0 THEN 'partial'
              ELSE 'pending'
            END
        )
      )
    ) AS consistent
    FROM public.subscription_payments AS payment
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
      AND payment.payment_reference = ${dto.provider_reference}
      AND payment.status = 'completed'
  `);
  return rows[0]?.consistent === true;
}

/** Applied-schema-only subscription settlement; no desired-only columns. */
export async function settleSubscriptionPaymentInTransaction(
  tx: Tx,
  dto: MobileMoneySettlementDto,
): Promise<MobileMoneySettlementState> {
  const payments = await tx.$queryRaw<SubscriptionPaymentRow[]>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${dto.tenant_id}::text, 0)
      ) AS locked
    )
    SELECT payment.id, payment.invoice_id, payment.status, payment.amount,
      payment.currency, payment.payment_method, payment.payment_reference
    FROM public.subscription_payments AS payment
    CROSS JOIN writer_lock
    WHERE payment.id = ${dto.payment_id}::uuid
      AND payment.tenant_id = ${dto.tenant_id}::uuid
    FOR UPDATE
  `);
  const payment = payments[0];
  if (!payment) return 'unchanged';
  assertProviderOwnsPayment(payment, dto);
  if (payment.status === 'refund_required') {
    if (providerMismatchReason(payment, dto)) {
      throw new ConflictException(
        'Subscription quarantine contradicts provider amount or currency',
      );
    }
    const exactCohort =
      !payment.invoice_id ||
      (await subscriptionCurrencyCohortIsExact(tx, dto, payment.invoice_id));
    return quarantineSubscriptionPayment(
      tx,
      dto,
      payment,
      'refund_required',
      exactCohort,
    );
  }
  if (payment.status === 'completed') {
    if (providerMismatchReason(payment, dto)) {
      return quarantineSubscriptionPayment(tx, dto, payment, 'completed');
    }
    if (!(await completedSubscriptionReplayIsConsistent(tx, dto))) {
      return quarantineSubscriptionPayment(tx, dto, payment, 'completed');
    }
    return 'settled';
  }
  if (payment.status !== 'pending') return 'unchanged';
  if (providerMismatchReason(payment, dto)) {
    return quarantineSubscriptionPayment(tx, dto, payment, 'pending');
  }

  if (!payment.invoice_id) {
    return quarantineSubscriptionPayment(tx, dto, payment, 'pending');
  }

  if (payment.invoice_id) {
    const invoices = await tx.$queryRaw<SubscriptionInvoiceRow[]>(
      Prisma.sql`
        SELECT invoice.id, COALESCE(invoice.status, '') AS status,
          invoice.total_amount::numeric(10, 2)::text AS total_amount,
          invoice.currency, invoice.line_items
        FROM public.subscription_invoices AS invoice
        JOIN public.subscription_payments AS payment
          ON payment.id = ${dto.payment_id}::uuid
         AND payment.tenant_id = ${dto.tenant_id}::uuid
         AND payment.invoice_id = invoice.id
         AND payment.payment_reference = ${dto.provider_reference}
         AND payment.status = 'pending'
        WHERE invoice.id = ${payment.invoice_id}::uuid
          AND invoice.tenant_id = ${dto.tenant_id}::uuid
        FOR UPDATE OF invoice
      `,
    );
    const invoice = invoices[0];
    if (!invoice) {
      return quarantineSubscriptionPayment(tx, dto, payment, 'pending');
    }
    const invoiceCurrency = invoice.currency ?? '';
    if (
      !/^[A-Z]{3}$/.test(invoiceCurrency) ||
      payment.currency !== invoiceCurrency
    ) {
      return quarantineSubscriptionPayment(tx, dto, payment, 'pending');
    }
    if (
      !(await subscriptionCurrencyCohortIsExact(tx, dto, payment.invoice_id))
    ) {
      return quarantineSubscriptionPayment(tx, dto, payment, 'pending', false);
    }
    const coverageRows = await tx.$queryRaw<Array<{ amount: string }>>(
      Prisma.sql`
        SELECT COALESCE(sum(completed.amount), 0)::numeric(10, 2)::text AS amount
        FROM public.subscription_payments AS completed
        WHERE completed.invoice_id = ${payment.invoice_id}::uuid
          AND completed.tenant_id = ${dto.tenant_id}::uuid
          AND completed.status = 'completed'
          AND completed.currency = ${invoiceCurrency}
      `,
    );
    const coverage = new Prisma.Decimal(coverageRows[0]?.amount ?? 0);
    const incoming = new Prisma.Decimal(payment.amount ?? 0);
    const total = new Prisma.Decimal(invoice.total_amount);
    if (
      !isProviderPayableInvoiceStatus(invoice.status) ||
      !incoming.greaterThan(0) ||
      coverage.greaterThanOrEqualTo(total) ||
      incoming.greaterThan(total.minus(coverage))
    ) {
      const refund = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        UPDATE public.subscription_payments AS payment
        SET status = 'refund_required',
            processed_at = ${dto.processed_at}::timestamptz
        WHERE payment.id = ${dto.payment_id}::uuid
          AND payment.tenant_id = ${dto.tenant_id}::uuid
          AND payment.invoice_id = ${payment.invoice_id}::uuid
          AND payment.payment_reference = ${dto.provider_reference}
          AND payment.status = 'pending'
        RETURNING payment.id
      `);
      requireWrite(refund, 'Subscription refund marker was not recorded');
      return 'quarantined';
    }

    const nextStatus = coverage.plus(incoming).greaterThanOrEqualTo(total)
      ? 'paid'
      : 'partial';
    // The invoice's paid-coverage guard derives 'paid' from COMPLETED payments,
    // so the payment claim must complete before the invoice is advanced.
    const completed = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE public.subscription_payments AS payment
      SET status = 'completed', processed_at = ${dto.processed_at}::timestamptz
      WHERE payment.id = ${dto.payment_id}::uuid
        AND payment.tenant_id = ${dto.tenant_id}::uuid
        AND payment.invoice_id IS NOT DISTINCT FROM ${payment.invoice_id}::uuid
        AND payment.payment_reference = ${dto.provider_reference}
        AND payment.status = 'pending'
      RETURNING payment.id
    `);
    requireWrite(completed, 'Subscription payment claim was lost');
    const paid = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH source AS (
        SELECT payment.id
        FROM public.subscription_payments AS payment
        WHERE payment.id = ${dto.payment_id}::uuid
          AND payment.tenant_id = ${dto.tenant_id}::uuid
          AND payment.invoice_id = ${payment.invoice_id}::uuid
          AND payment.payment_reference = ${dto.provider_reference}
          AND payment.status = 'completed'
      )
      UPDATE public.subscription_invoices AS invoice
      SET status = ${nextStatus},
          paid_at = CASE WHEN ${nextStatus} = 'paid'
            THEN ${dto.processed_at}::timestamptz ELSE NULL END,
          updated_at = ${dto.processed_at}::timestamptz
      FROM source
      WHERE invoice.id = ${payment.invoice_id}::uuid
        AND invoice.tenant_id = ${dto.tenant_id}::uuid
      RETURNING invoice.id
    `);
    requireWrite(paid, 'Linked subscription invoice was not paid');
    if (nextStatus === 'paid') {
      await activatePaidPlanCheckoutInTransaction(
        tx,
        dto.tenant_id,
        invoice.total_amount,
        invoice.line_items,
      );
    }
  }

  return 'settled';
}
