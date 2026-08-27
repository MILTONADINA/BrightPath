import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  exactJsonMoneyOrNull,
  exactJsonUuidOrNull,
  jsonbArrayOrEmpty,
  jsonbObjectOrEmpty,
} from './finance-jsonb-sql.helper';

function assertFinanceTenantId(tenantId: string): void {
  if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
    throw new TypeError('A finance tenant id is required');
  }
}

const hasStripeEffectState = Prisma.sql`
  p.payment_method = 'stripe'
  AND p.metadata->>'stripe_financial_version' = 'v1'
`;

const exactManualRefundAmount = exactJsonMoneyOrNull(
  Prisma.sql`p.metadata->'manual_refunded_amount'`,
  Prisma.sql`p.metadata->>'manual_refunded_amount'`,
);
const manualRefundAmount = Prisma.sql`
  CASE
    WHEN p.metadata->>'manual_refund_version' = 'v1'
    THEN COALESCE(${exactManualRefundAmount}, 0)
    ELSE 0
  END
`;

const manualEntryAmount = exactJsonMoneyOrNull(
  Prisma.sql`manual_refund_entry.value->'amount'`,
  Prisma.sql`manual_refund_entry.value->>'amount'`,
);
const manualSumAmount = exactJsonMoneyOrNull(
  Prisma.sql`manual_sum.value->'amount'`,
  Prisma.sql`manual_sum.value->>'amount'`,
);
const manualMetadataAmount = exactJsonMoneyOrNull(
  Prisma.sql`manual_metadata_entry.value->'amount'`,
  Prisma.sql`manual_metadata_entry.value->>'amount'`,
);
const grossMetadataAmount = exactJsonMoneyOrNull(
  Prisma.sql`gross_metadata_entry.value->'amount'`,
  Prisma.sql`gross_metadata_entry.value->>'amount'`,
);

const exactManualRefundState = Prisma.sql`
  jsonb_typeof(p.metadata->'manual_refund_version') = 'string'
  AND p.metadata->>'manual_refund_version' = 'v1'
  AND jsonb_typeof(p.metadata->'manual_refund_representation') = 'string'
  AND p.metadata->>'manual_refund_representation' IN (
    'direct_v1', 'metadata_v1', 'table_v1'
  )
  AND jsonb_typeof(p.metadata->'manual_refunded_amount') = 'string'
  AND p.metadata->>'manual_refunded_amount' ~
    '^(0|[1-9][0-9]*)[.][0-9]{2}$'
  AND ${exactManualRefundAmount} > 0
  AND ${exactManualRefundAmount} <= p.amount
  AND jsonb_typeof(p.metadata->'manual_refund_allocations') = 'array'
  AND jsonb_array_length(${jsonbArrayOrEmpty(
    Prisma.sql`p.metadata->'manual_refund_allocations'`,
  )}) > 0
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(${jsonbArrayOrEmpty(
      Prisma.sql`p.metadata->'manual_refund_allocations'`,
    )})
      manual_refund_entry(value)
    WHERE jsonb_typeof(manual_refund_entry.value) <> 'object'
      OR (SELECT count(*) FROM jsonb_object_keys(${jsonbObjectOrEmpty(
        Prisma.sql`manual_refund_entry.value`,
      )})) <> 2
      OR jsonb_typeof(manual_refund_entry.value->'invoice_id') <> 'string'
      OR COALESCE(manual_refund_entry.value->>'invoice_id', '') !~
        '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
      OR jsonb_typeof(manual_refund_entry.value->'amount') <> 'string'
      OR COALESCE(manual_refund_entry.value->>'amount', '') !~
        '^(0|[1-9][0-9]*)[.][0-9]{2}$'
      OR ${manualEntryAmount} IS NULL
      OR ${manualEntryAmount} <= 0
  )
  AND (
    SELECT COALESCE(sum(${manualSumAmount}), 0)
    FROM jsonb_array_elements(${jsonbArrayOrEmpty(
      Prisma.sql`p.metadata->'manual_refund_allocations'`,
    )})
      manual_sum(value)
  ) = ${exactManualRefundAmount}
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(${jsonbArrayOrEmpty(
      Prisma.sql`p.metadata->'manual_refund_allocations'`,
    )})
      manual_duplicate(value)
    GROUP BY manual_duplicate.value->>'invoice_id'
    HAVING count(*) <> 1
  )
  AND CASE p.metadata->>'manual_refund_representation'
    WHEN 'direct_v1' THEN
      p.invoice_id IS NOT NULL
      AND NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations')
      AND NOT EXISTS (
        SELECT 1 FROM payment_allocations manual_direct_table
        WHERE manual_direct_table.payment_id = p.id
      )
      AND jsonb_array_length(${jsonbArrayOrEmpty(
        Prisma.sql`p.metadata->'manual_refund_allocations'`,
      )}) = 1
      AND p.metadata->'manual_refund_allocations'->0->>'invoice_id' =
        p.invoice_id::text
    WHEN 'metadata_v1' THEN
      jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
      AND NOT EXISTS (
        SELECT 1 FROM payment_allocations manual_metadata_table
        WHERE manual_metadata_table.payment_id = p.id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(${jsonbArrayOrEmpty(
          Prisma.sql`p.metadata->'manual_refund_allocations'`,
        )})
          manual_metadata_entry(value)
        WHERE NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`p.metadata->'invoice_allocations'`,
          )})
            gross_metadata_entry(value)
          WHERE gross_metadata_entry.value->>'invoice_id' =
              manual_metadata_entry.value->>'invoice_id'
            AND ${grossMetadataAmount} IS NOT NULL
            AND ${manualMetadataAmount} IS NOT NULL
            AND ${grossMetadataAmount} >= ${manualMetadataAmount}
        )
      )
    WHEN 'table_v1' THEN
      NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations')
    ELSE FALSE
  END
`;

function exactOverpaymentDebitState(tenantId: string): Prisma.Sql {
  const allocationInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'overpayment_allocation'->'invoice_id'`,
    Prisma.sql`p.metadata->'overpayment_allocation'->>'invoice_id'`,
  );
  const allocationCreditNoteId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'overpayment_allocation'->'credit_note_id'`,
    Prisma.sql`p.metadata->'overpayment_allocation'->>'credit_note_id'`,
  );
  const allocationInvoiceAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'overpayment_allocation'->'invoice_amount'`,
    Prisma.sql`p.metadata->'overpayment_allocation'->>'invoice_amount'`,
  );
  const allocationCreditAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'overpayment_allocation'->'credit_note_amount'`,
    Prisma.sql`p.metadata->'overpayment_allocation'->>'credit_note_amount'`,
  );
  const allocationSplitInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'invoice_allocations'->0->'invoice_id'`,
    Prisma.sql`p.metadata->'invoice_allocations'->0->>'invoice_id'`,
  );
  const allocationSplitAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'invoice_allocations'->0->'amount'`,
    Prisma.sql`p.metadata->'invoice_allocations'->0->>'amount'`,
  );
  const debitSourceId = exactJsonUuidOrNull(
    Prisma.sql`overpayment_debit.value->'source_id'`,
    Prisma.sql`overpayment_debit.value->>'source_id'`,
  );
  const debitInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`overpayment_debit.value->'invoice_id'`,
    Prisma.sql`overpayment_debit.value->>'invoice_id'`,
  );
  const debitCreditNoteId = exactJsonUuidOrNull(
    Prisma.sql`overpayment_debit.value->'credit_note_id'`,
    Prisma.sql`overpayment_debit.value->>'credit_note_id'`,
  );
  const debitInvoiceAmount = exactJsonMoneyOrNull(
    Prisma.sql`overpayment_debit.value->'invoice_amount'`,
    Prisma.sql`overpayment_debit.value->>'invoice_amount'`,
  );
  const debitCreditAmount = exactJsonMoneyOrNull(
    Prisma.sql`overpayment_debit.value->'credit_note_amount'`,
    Prisma.sql`overpayment_debit.value->>'credit_note_amount'`,
  );
  const correctionSourceId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'overpayment_debits'->0->'source_id'`,
    Prisma.sql`p.metadata->'overpayment_debits'->0->>'source_id'`,
  );
  const correctionInvoiceId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'overpayment_debits'->0->'invoice_id'`,
    Prisma.sql`p.metadata->'overpayment_debits'->0->>'invoice_id'`,
  );
  const correctionCreditNoteId = exactJsonUuidOrNull(
    Prisma.sql`p.metadata->'overpayment_debits'->0->'credit_note_id'`,
    Prisma.sql`p.metadata->'overpayment_debits'->0->>'credit_note_id'`,
  );
  const correctionInvoiceAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'overpayment_debits'->0->'invoice_amount'`,
    Prisma.sql`p.metadata->'overpayment_debits'->0->>'invoice_amount'`,
  );
  const correctionCreditAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'overpayment_debits'->0->'credit_note_amount'`,
    Prisma.sql`p.metadata->'overpayment_debits'->0->>'credit_note_amount'`,
  );
  const manualInvoiceAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'manual_overpayment_refund'->'invoice_amount'`,
    Prisma.sql`p.metadata->'manual_overpayment_refund'->>'invoice_amount'`,
  );
  const manualCreditAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'manual_overpayment_refund'->'credit_note_amount'`,
    Prisma.sql`p.metadata->'manual_overpayment_refund'->>'credit_note_amount'`,
  );
  const manualTotal = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'manual_refunded_amount'`,
    Prisma.sql`p.metadata->>'manual_refunded_amount'`,
  );
  const debitArray = jsonbArrayOrEmpty(
    Prisma.sql`p.metadata->'overpayment_debits'`,
  );
  const siblingAllocationCreditNoteId = exactJsonUuidOrNull(
    Prisma.sql`overpayment_sibling.metadata->'overpayment_allocation'->'credit_note_id'`,
    Prisma.sql`overpayment_sibling.metadata->'overpayment_allocation'->>'credit_note_id'`,
  );
  const siblingDebitCreditNoteId = exactJsonUuidOrNull(
    Prisma.sql`overpayment_sibling_debit.value->'credit_note_id'`,
    Prisma.sql`overpayment_sibling_debit.value->>'credit_note_id'`,
  );
  const allocationIsExact = Prisma.sql`
    jsonb_typeof(p.metadata->'overpayment_allocation') = 'object'
    AND (SELECT count(*) FROM jsonb_object_keys(${jsonbObjectOrEmpty(
      Prisma.sql`p.metadata->'overpayment_allocation'`,
    )})) = 4
    AND ${allocationInvoiceId} IS NOT NULL
    AND ${allocationInvoiceId} = p.invoice_id
    AND (
      p.metadata->'overpayment_allocation'->'credit_note_id' = 'null'::jsonb
      OR ${allocationCreditNoteId} IS NOT NULL
    )
    AND ${allocationInvoiceAmount} > 0
    AND ${allocationCreditAmount} > 0
    AND ${allocationInvoiceAmount} + ${allocationCreditAmount} = p.amount
    AND jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
    AND jsonb_array_length(${jsonbArrayOrEmpty(
      Prisma.sql`p.metadata->'invoice_allocations'`,
    )}) = 1
    AND jsonb_typeof(p.metadata->'invoice_allocations'->0) = 'object'
    AND (SELECT count(*) FROM jsonb_object_keys(${jsonbObjectOrEmpty(
      Prisma.sql`p.metadata->'invoice_allocations'->0`,
    )})) = 2
    AND ${allocationSplitInvoiceId} = ${allocationInvoiceId}
    AND ${allocationSplitAmount} = ${allocationInvoiceAmount}
    AND EXISTS (
      SELECT 1 FROM invoices overpayment_invoice
      WHERE overpayment_invoice.id = ${allocationInvoiceId}
        AND overpayment_invoice.tenant_id = ${tenantId}::uuid
        AND overpayment_invoice.student_id = p.student_id
        AND upper(COALESCE(overpayment_invoice.currency, '')) =
          upper(COALESCE(p.currency, ''))
    )
    AND (
      ${allocationCreditNoteId} IS NULL
      OR EXISTS (
        SELECT 1 FROM credit_notes overpayment_credit_note
        WHERE overpayment_credit_note.id = ${allocationCreditNoteId}
          AND overpayment_credit_note.tenant_id = ${tenantId}::uuid
          AND overpayment_credit_note.student_id = p.student_id
          AND overpayment_credit_note.refund_id IS NULL
          AND overpayment_credit_note.amount = ${allocationCreditAmount}
          AND upper(COALESCE(overpayment_credit_note.currency, '')) =
            upper(COALESCE(p.currency, ''))
          AND overpayment_credit_note.deleted_at IS NULL
      )
    )
  `;
  const debitEntriesAreExact = Prisma.sql`
    jsonb_typeof(p.metadata->'overpayment_debit_version') = 'string'
    AND p.metadata->>'overpayment_debit_version' = 'v1'
    AND jsonb_typeof(p.metadata->'overpayment_debits') = 'array'
    AND jsonb_array_length(${debitArray}) > 0
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(${debitArray}) overpayment_debit(value)
      WHERE jsonb_typeof(overpayment_debit.value) <> 'object'
        OR (SELECT count(*) FROM jsonb_object_keys(${jsonbObjectOrEmpty(
          Prisma.sql`overpayment_debit.value`,
        )})) <> 6
        OR jsonb_typeof(overpayment_debit.value->'kind') <> 'string'
        OR overpayment_debit.value->>'kind' NOT IN ('refund', 'correction')
        OR ${debitSourceId} IS NULL
        OR ${debitInvoiceId} IS NULL
        OR (
          overpayment_debit.value->'credit_note_id' <> 'null'::jsonb
          AND ${debitCreditNoteId} IS NULL
        )
        OR ${debitInvoiceAmount} IS NULL
        OR ${debitInvoiceAmount} < 0
        OR ${debitCreditAmount} IS NULL
        OR ${debitCreditAmount} < 0
        OR ${debitInvoiceAmount} + ${debitCreditAmount} <= 0
    )
    AND jsonb_array_length(${debitArray}) = (
      SELECT count(DISTINCT (
        overpayment_debit.value->>'kind',
        overpayment_debit.value->>'source_id'
      ))
      FROM jsonb_array_elements(${debitArray}) overpayment_debit(value)
    )
  `;
  const refundInvoiceTotal = Prisma.sql`(
    SELECT COALESCE(sum(${debitInvoiceAmount}), 0)
    FROM jsonb_array_elements(${debitArray}) overpayment_debit(value)
    WHERE overpayment_debit.value->>'kind' = 'refund'
  )`;
  const refundCreditTotal = Prisma.sql`(
    SELECT COALESCE(sum(${debitCreditAmount}), 0)
    FROM jsonb_array_elements(${debitArray}) overpayment_debit(value)
    WHERE overpayment_debit.value->>'kind' = 'refund'
  )`;
  const sourceCreditNoteIsExact = (sourceDebit: Prisma.Sql): Prisma.Sql =>
    Prisma.sql`
      ${allocationCreditNoteId} IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM credit_notes overpayment_source_credit
        WHERE overpayment_source_credit.id = ${allocationCreditNoteId}
          AND overpayment_source_credit.tenant_id = ${tenantId}::uuid
          AND overpayment_source_credit.student_id = p.student_id
          AND overpayment_source_credit.refund_id IS NULL
          AND overpayment_source_credit.amount = ${allocationCreditAmount}
          AND upper(COALESCE(overpayment_source_credit.currency, '')) =
            upper(COALESCE(p.currency, ''))
          AND overpayment_source_credit.deleted_at IS NULL
          AND NOT EXISTS (
            SELECT 1
            FROM credit_note_applications overpayment_source_application
            LEFT JOIN invoices overpayment_source_invoice
              ON overpayment_source_invoice.id =
                overpayment_source_application.invoice_id
            WHERE overpayment_source_application.credit_note_id =
                overpayment_source_credit.id
              AND (
                overpayment_source_application.tenant_id IS DISTINCT FROM
                  ${tenantId}::uuid
                OR overpayment_source_application.amount_applied <= 0
                OR overpayment_source_invoice.id IS NULL
                OR overpayment_source_invoice.tenant_id IS DISTINCT FROM
                  ${tenantId}::uuid
                OR overpayment_source_invoice.student_id IS DISTINCT FROM
                  p.student_id
                OR upper(COALESCE(overpayment_source_invoice.currency, '')) <>
                  upper(COALESCE(p.currency, ''))
              )
          )
          AND ${sourceDebit} + (
            SELECT COALESCE(sum(overpayment_source_application.amount_applied), 0)
            FROM credit_note_applications overpayment_source_application
            WHERE overpayment_source_application.credit_note_id =
              overpayment_source_credit.id
          ) <= overpayment_source_credit.amount
          AND overpayment_source_credit.remaining_balance =
            overpayment_source_credit.amount - ${sourceDebit} - (
              SELECT COALESCE(
                sum(overpayment_source_application.amount_applied), 0
              )
              FROM credit_note_applications overpayment_source_application
              WHERE overpayment_source_application.credit_note_id =
                overpayment_source_credit.id
            )
          AND overpayment_source_credit.status = CASE
            WHEN overpayment_source_credit.remaining_balance = 0
              THEN 'used'
            ELSE 'active'
          END
          AND NOT EXISTS (
            SELECT 1 FROM payments overpayment_sibling
            WHERE overpayment_sibling.tenant_id = ${tenantId}::uuid
              AND overpayment_sibling.id <> p.id
              AND overpayment_sibling.deleted_at IS NULL
              AND (
                ${siblingAllocationCreditNoteId} =
                  overpayment_source_credit.id
                OR EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(${jsonbArrayOrEmpty(
                    Prisma.sql`overpayment_sibling.metadata->'overpayment_debits'`,
                  )}) overpayment_sibling_debit(value)
                  WHERE ${siblingDebitCreditNoteId} =
                    overpayment_source_credit.id
                )
              )
          )
      )
    `;
  return Prisma.sql`
    CASE
      WHEN NOT (COALESCE(p.metadata, '{}'::jsonb) ?| ARRAY[
        'overpayment_allocation', 'overpayment_debit_version',
        'overpayment_debits'
      ]) THEN TRUE
      WHEN NOT (COALESCE(p.metadata, '{}'::jsonb) ?| ARRAY[
        'overpayment_debit_version', 'overpayment_debits'
      ]) THEN
        ${allocationIsExact}
        AND ${sourceCreditNoteIsExact(Prisma.sql`0::numeric`)}
        AND p.status IN ('completed', 'paid')
        AND NOT (COALESCE(p.metadata, '{}'::jsonb) ?
          'manual_overpayment_refund')
        AND NOT (COALESCE(p.metadata, '{}'::jsonb) ?
          'manual_refunded_amount')
      WHEN ${debitEntriesAreExact} THEN CASE
        WHEN NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(${debitArray})
            overpayment_debit(value)
          WHERE overpayment_debit.value->>'kind' <> 'refund'
        ) THEN
          ${allocationIsExact}
          AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(${debitArray})
              overpayment_debit(value)
            WHERE ${debitInvoiceId} <> ${allocationInvoiceId}
              OR ${debitCreditNoteId} IS DISTINCT FROM
                ${allocationCreditNoteId}
              OR NOT EXISTS (
                SELECT 1 FROM refunds overpayment_refund
                WHERE overpayment_refund.id = ${debitSourceId}
                  AND overpayment_refund.tenant_id = ${tenantId}::uuid
                  AND overpayment_refund.payment_id = p.id
                  AND overpayment_refund.student_id = p.student_id
                  AND overpayment_refund.amount =
                    ${debitInvoiceAmount} + ${debitCreditAmount}
                  AND upper(COALESCE(overpayment_refund.currency, '')) =
                    upper(COALESCE(p.currency, ''))
                  AND overpayment_refund.status = 'processed'
                  AND overpayment_refund.deleted_at IS NULL
              )
          )
          AND ${refundInvoiceTotal} <= ${allocationInvoiceAmount}
          AND ${refundCreditTotal} <= ${allocationCreditAmount}
          AND ${sourceCreditNoteIsExact(refundCreditTotal)}
          AND jsonb_typeof(p.metadata->'manual_overpayment_refund') = 'object'
          AND (SELECT count(*) FROM jsonb_object_keys(${jsonbObjectOrEmpty(
            Prisma.sql`p.metadata->'manual_overpayment_refund'`,
          )})) = 2
          AND ${manualInvoiceAmount} = ${refundInvoiceTotal}
          AND ${manualCreditAmount} = ${refundCreditTotal}
          AND ${manualTotal} = ${refundInvoiceTotal} + ${refundCreditTotal}
          AND p.status = CASE
            WHEN ${refundInvoiceTotal} + ${refundCreditTotal} >= p.amount
              THEN 'refunded'
            ELSE 'completed'
          END
        WHEN jsonb_array_length(${debitArray}) = 1
          AND ${debitArray}->0->>'kind' = 'correction'
        THEN
          NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'overpayment_allocation')
          AND ${correctionSourceId} = p.id
          AND ${correctionInvoiceAmount} + ${correctionCreditAmount} = p.amount
          AND p.status = 'failed'
          AND jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
          AND jsonb_array_length(${jsonbArrayOrEmpty(
            Prisma.sql`p.metadata->'invoice_allocations'`,
          )}) = 0
          AND NOT (COALESCE(p.metadata, '{}'::jsonb) ?
            'manual_overpayment_refund')
          AND NOT (COALESCE(p.metadata, '{}'::jsonb) ?
            'manual_refunded_amount')
          AND EXISTS (
            SELECT 1 FROM invoices corrected_overpayment_invoice
            WHERE corrected_overpayment_invoice.id = ${correctionInvoiceId}
              AND corrected_overpayment_invoice.tenant_id = ${tenantId}::uuid
              AND corrected_overpayment_invoice.student_id = p.student_id
              AND upper(COALESCE(corrected_overpayment_invoice.currency, '')) =
                upper(COALESCE(p.currency, ''))
          )
          AND (
            ${correctionCreditNoteId} IS NULL
            OR EXISTS (
              SELECT 1 FROM credit_notes corrected_overpayment_credit
              WHERE corrected_overpayment_credit.id =
                  ${correctionCreditNoteId}
                AND corrected_overpayment_credit.tenant_id = ${tenantId}::uuid
                AND corrected_overpayment_credit.student_id = p.student_id
                AND corrected_overpayment_credit.refund_id IS NULL
                AND corrected_overpayment_credit.amount =
                  ${correctionCreditAmount}
                AND corrected_overpayment_credit.remaining_balance = 0
                AND corrected_overpayment_credit.status = 'used'
                AND corrected_overpayment_credit.deleted_at IS NULL
                AND NOT EXISTS (
                  SELECT 1
                  FROM credit_note_applications corrected_overpayment_application
                  WHERE corrected_overpayment_application.credit_note_id =
                    corrected_overpayment_credit.id
                )
            )
          )
        ELSE FALSE
      END
      ELSE FALSE
    END
  `;
}

const stripeOriginalAmount = exactJsonMoneyOrNull(
  Prisma.sql`p.metadata->'stripe_original_amount'`,
  Prisma.sql`p.metadata->>'stripe_original_amount'`,
);
const stripeRefundedAmount = exactJsonMoneyOrNull(
  Prisma.sql`p.metadata->'refunded_amount'`,
  Prisma.sql`p.metadata->>'refunded_amount'`,
);
const stripeDisputedAmount = exactJsonMoneyOrNull(
  Prisma.sql`p.metadata->'stripe_disputed_amount'`,
  Prisma.sql`p.metadata->>'stripe_disputed_amount'`,
);

const exactStripeEffectState = Prisma.sql`
  jsonb_typeof(p.metadata->'stripe_financial_version') = 'string'
  AND p.metadata->>'stripe_financial_version' = 'v1'
  AND jsonb_typeof(p.metadata->'stripe_original_amount') = 'string'
  AND jsonb_typeof(p.metadata->'refunded_amount') = 'string'
  AND jsonb_typeof(p.metadata->'stripe_disputed_amount') = 'string'
  AND jsonb_typeof(p.metadata->'stripe_financial_state') = 'string'
  AND CASE
    WHEN ${stripeOriginalAmount} IS NOT NULL
      AND ${stripeRefundedAmount} IS NOT NULL
      AND ${stripeDisputedAmount} IS NOT NULL
    THEN ${stripeOriginalAmount} = p.amount
      AND ${stripeRefundedAmount} <= p.amount
      AND ${stripeDisputedAmount} <= p.amount
      AND ${manualRefundAmount} + ${stripeRefundedAmount} +
        ${stripeDisputedAmount} <= p.amount
      AND p.metadata->>'stripe_financial_state' = CASE
        WHEN ${stripeRefundedAmount} >= p.amount
          THEN 'refunded'
        WHEN LEAST(
          p.amount,
          ${stripeRefundedAmount} + ${stripeDisputedAmount}
        ) >= p.amount
          AND ${stripeDisputedAmount} > 0
          THEN 'disputed'
        WHEN ${stripeRefundedAmount} > 0
          AND ${stripeDisputedAmount} > 0
          THEN 'partially_refunded_disputed'
        WHEN ${stripeDisputedAmount} > 0
          THEN 'partially_disputed'
        WHEN ${stripeRefundedAmount} > 0
          THEN 'partially_refunded'
        ELSE 'completed'
      END
      AND p.status = CASE
        WHEN ${manualRefundAmount} +
          ${stripeRefundedAmount} >= p.amount
          THEN 'refunded'
        WHEN LEAST(
          p.amount,
          ${manualRefundAmount} +
          ${stripeRefundedAmount} + ${stripeDisputedAmount}
        ) >= p.amount
          AND ${stripeDisputedAmount} > 0
          THEN 'disputed'
        ELSE 'completed'
      END
    ELSE FALSE
  END
`;

const stripeNetAllocationAmount = Prisma.sql`
  GREATEST(
    p.amount - LEAST(
      p.amount,
      ${manualRefundAmount} +
      ${stripeRefundedAmount} + ${stripeDisputedAmount}
    ),
    0
  )
`;

/**
 * Finance records carry their school on invoices/payments, while refunds
 * inherit it through their immutable payment relation. Every predicate takes
 * the authoritative tenant explicitly so callers cannot silently omit the
 * relation-side ownership proof.
 */
export function invoiceOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.invoicesWhereInput {
  assertFinanceTenantId(tenantId);
  const tenantRelations: Prisma.invoicesWhereInput[] = [
    { tenant_id: tenantId },
    { students: { is: studentOrganizationWhere(undefined, tenantId) } },
    { academic_years: { is: { tenant_id: tenantId } } },
    { OR: [{ term_id: null }, { terms: { is: { tenant_id: tenantId } } }] },
    {
      OR: [
        { organization_id: null },
        { organizations: { is: { tenant_id: tenantId } } },
      ],
    },
    { invoiceItems: { none: { tenant_id: { not: tenantId } } } },
    { payments: { none: { tenant_id: { not: tenantId } } } },
  ];
  if (!scope || scope.tenantWide) {
    return { AND: tenantRelations };
  }
  return {
    AND: [
      ...tenantRelations,
      {
        students: {
          is: { organization_id: { in: scope.organizationIds } },
        },
      },
    ],
  };
}

export function paymentOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.paymentsWhereInput {
  assertFinanceTenantId(tenantId);
  const tenantRelations: Prisma.paymentsWhereInput[] = [
    { tenant_id: tenantId },
    { students: { is: studentOrganizationWhere(undefined, tenantId) } },
    {
      OR: [
        { organization_id: null },
        { organizations: { is: { tenant_id: tenantId } } },
      ],
    },
    {
      OR: [
        { guardian_id: null },
        { guardians: { is: { tenant_id: tenantId } } },
      ],
    },
    {
      OR: [
        { invoice_id: null },
        { invoices: { is: invoiceOrganizationWhere(undefined, tenantId) } },
      ],
    },
  ];
  if (!scope || scope.tenantWide) return { AND: tenantRelations };
  return {
    AND: [
      ...tenantRelations,
      {
        students: {
          is: { organization_id: { in: scope.organizationIds } },
        },
      },
    ],
  };
}

export function studentOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.studentsWhereInput {
  assertFinanceTenantId(tenantId);
  return {
    AND: [
      { tenant_id: tenantId },
      { organizations: { is: { tenant_id: tenantId } } },
      {
        OR: [
          { profile_id: null },
          { profiles: { is: { tenant_id: tenantId } } },
        ],
      },
      ...(!scope || scope.tenantWide
        ? []
        : [{ organization_id: { in: scope.organizationIds } }]),
    ],
  };
}

export function paymentPlanOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.payment_plansWhereInput {
  assertFinanceTenantId(tenantId);
  return {
    tenant_id: tenantId,
    students: { is: studentOrganizationWhere(scope, tenantId) },
    OR: [
      { invoice_id: null },
      { invoices: { is: invoiceOrganizationWhere(scope, tenantId) } },
    ],
  };
}

export function refundOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.refundsWhereInput {
  assertFinanceTenantId(tenantId);
  return {
    tenant_id: tenantId,
    students: { is: studentOrganizationWhere(scope, tenantId) },
    payments: { is: paymentOrganizationWhere(scope, tenantId) },
  };
}

export function creditNoteOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.credit_notesWhereInput {
  assertFinanceTenantId(tenantId);
  return {
    tenant_id: tenantId,
    students: { is: studentOrganizationWhere(scope, tenantId) },
  };
}

export function organizationScopeSql(
  studentIdColumn: Prisma.Sql,
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`AND EXISTS (
    SELECT 1 FROM students scope_student
    WHERE scope_student.id = ${studentIdColumn}
      AND scope_student.organization_id IN (${Prisma.join(ids)})
  )`;
}

/** Scope a raw-query row whose organization id is already authoritative. */
export function organizationIdScopeSql(
  organizationColumn: Prisma.Sql,
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`AND ${organizationColumn} IN (${Prisma.join(ids)})`;
}

function paymentPlanStudentRelationSql(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM students integrity_plan_student
    WHERE integrity_plan_student.id = p.student_id
      AND integrity_plan_student.tenant_id = p.tenant_id
      AND integrity_plan_student.tenant_id = ${tenantId}::uuid
      AND EXISTS (
        SELECT 1 FROM organizations integrity_plan_student_organization
        WHERE integrity_plan_student_organization.id =
          integrity_plan_student.organization_id
          AND integrity_plan_student_organization.tenant_id = ${tenantId}::uuid
      )
      AND (
        integrity_plan_student.profile_id IS NULL
        OR EXISTS (
          SELECT 1 FROM profiles integrity_plan_student_profile
          WHERE integrity_plan_student_profile.id =
            integrity_plan_student.profile_id
            AND integrity_plan_student_profile.tenant_id = ${tenantId}::uuid
        )
      )
      ${organizationIdScopeSql(
        Prisma.sql`integrity_plan_student.organization_id`,
        scope,
      )}
  )`;
}

function paymentPlanOrganizationSqlForInvoiceMode(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  invoiceMode: 'valid' | 'mismatch',
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  const tenantStudent = paymentPlanStudentRelationSql(undefined, tenantId);
  const scopedStudent = paymentPlanStudentRelationSql(scope, tenantId);
  return Prisma.sql`AND p.tenant_id = ${tenantId}::uuid
  AND ${
    invoiceMode === 'valid'
      ? Prisma.sql`${scopedStudent}
        AND (
          p.invoice_id IS NULL
          OR EXISTS (
            SELECT 1 FROM invoices i
            WHERE i.id = p.invoice_id
              AND i.student_id = p.student_id
              ${invoiceOrganizationSql(scope, tenantId)}
          )
        )
      `
      : Prisma.sql`(
        NOT ${tenantStudent}
        OR (
          ${scopedStudent}
          AND p.invoice_id IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM invoices i
            WHERE i.id = p.invoice_id
              AND i.student_id = p.student_id
              ${invoiceOrganizationSql(scope, tenantId)}
          )
        )
      )`
  }`;
}

/** Scope a payment-plan raw query through its authoritative student school. */
export function paymentPlanOrganizationSql(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  return paymentPlanOrganizationSqlForInvoiceMode(scope, tenantId, 'valid');
}

/** Find tenant plans whose student/invoice ownership cannot be established. */
export function paymentPlanInvoiceRelationMismatchSql(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  return paymentPlanOrganizationSqlForInvoiceMode(scope, tenantId, 'mismatch');
}

/** Raw-query counterparts for the few locked/aggregate reads using SQL. */
function invoiceOrganizationSqlInternal(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  verifyPaymentCohort: boolean,
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  return Prisma.sql`
    AND i.tenant_id = ${tenantId}::uuid
    AND i.subtotal >= 0
    AND COALESCE(i.discount_amount, 0) >= 0
    AND COALESCE(i.discount_amount, 0) <= i.subtotal
    AND i.total_amount = i.subtotal - COALESCE(i.discount_amount, 0)
    AND i.total_amount >= 0
    AND (
      i.total_amount > 0
      OR (
        i.subtotal = 0
        AND COALESCE(i.discount_amount, 0) = 0
      )
    )
    AND COALESCE(i.amount_paid, 0) >= 0
    AND COALESCE(i.amount_paid, 0) <= i.total_amount
    AND i.balance IS NOT NULL
    AND i.balance = i.total_amount - COALESCE(i.amount_paid, 0)
    AND (
      (
        i.total_amount = 0
        AND COALESCE(i.amount_paid, 0) = 0
        AND i.status IN (
          'draft', 'pending', 'overdue', 'paid', 'cancelled', 'refunded'
        )
      )
      OR (
        i.total_amount > 0
        AND i.status = CASE
          WHEN COALESCE(i.amount_paid, 0) >= i.total_amount THEN 'paid'
          WHEN COALESCE(i.amount_paid, 0) > 0 THEN 'partial'
          WHEN i.status IN (
            'draft', 'pending', 'overdue', 'cancelled', 'refunded'
          ) THEN i.status
          ELSE '__invalid__'
        END
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM invoice_items integrity_money_item
      WHERE integrity_money_item.invoice_id = i.id
        AND (
          COALESCE(integrity_money_item.quantity, 1) <= 0
          OR integrity_money_item.unit_price IS NULL
          OR integrity_money_item.unit_price < 0
          OR integrity_money_item.amount IS NULL
          OR integrity_money_item.amount < 0
          OR integrity_money_item.amount <>
            COALESCE(integrity_money_item.quantity, 1) *
              integrity_money_item.unit_price
        )
    )
    AND (
      NOT EXISTS (
        SELECT 1 FROM invoice_items present_money_item
        WHERE present_money_item.invoice_id = i.id
      )
      OR i.subtotal = (
        SELECT COALESCE(sum(totaled_money_item.amount), 0)
        FROM invoice_items totaled_money_item
        WHERE totaled_money_item.invoice_id = i.id
      )
    )
    AND EXISTS (
      SELECT 1 FROM students tenant_invoice_student
      WHERE tenant_invoice_student.id = i.student_id
        AND tenant_invoice_student.tenant_id = ${tenantId}::uuid
        AND EXISTS (
          SELECT 1 FROM organizations tenant_invoice_student_organization
          WHERE tenant_invoice_student_organization.id =
            tenant_invoice_student.organization_id
            AND tenant_invoice_student_organization.tenant_id = ${tenantId}::uuid
        )
        AND (
          tenant_invoice_student.profile_id IS NULL
          OR EXISTS (
            SELECT 1 FROM profiles tenant_invoice_student_profile
            WHERE tenant_invoice_student_profile.id =
              tenant_invoice_student.profile_id
            AND tenant_invoice_student_profile.tenant_id = ${tenantId}::uuid
          )
        )
        AND (
          i.organization_id IS NULL
          OR i.organization_id = tenant_invoice_student.organization_id
        )
    )
    AND EXISTS (
      SELECT 1 FROM academic_years tenant_invoice_year
      WHERE tenant_invoice_year.id = i.academic_year_id
        AND tenant_invoice_year.tenant_id = ${tenantId}::uuid
    )
    AND (
      i.term_id IS NULL
      OR EXISTS (
        SELECT 1 FROM terms tenant_invoice_term
        WHERE tenant_invoice_term.id = i.term_id
          AND tenant_invoice_term.tenant_id = ${tenantId}::uuid
          AND tenant_invoice_term.academic_year_id = i.academic_year_id
      )
    )
    AND (
      i.organization_id IS NULL
      OR EXISTS (
        SELECT 1 FROM organizations tenant_invoice_organization
        WHERE tenant_invoice_organization.id = i.organization_id
          AND tenant_invoice_organization.tenant_id = ${tenantId}::uuid
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM invoice_items tenant_invoice_item
      WHERE tenant_invoice_item.invoice_id = i.id
        AND (
          tenant_invoice_item.tenant_id <> ${tenantId}::uuid
          OR (
            tenant_invoice_item.fee_structure_id IS NOT NULL
            AND NOT EXISTS (
              SELECT 1 FROM fee_structures tenant_item_fee
              WHERE tenant_item_fee.id = tenant_invoice_item.fee_structure_id
                AND tenant_item_fee.tenant_id = ${tenantId}::uuid
                AND tenant_item_fee.academic_year_id = i.academic_year_id
                AND (
                  tenant_item_fee.organization_id IS NULL
                  OR EXISTS (
                    SELECT 1 FROM students tenant_item_student
                    WHERE tenant_item_student.id = i.student_id
                      AND tenant_item_student.tenant_id = ${tenantId}::uuid
                      AND tenant_item_student.organization_id =
                        tenant_item_fee.organization_id
                  )
                )
                AND (
                  tenant_item_fee.organization_id IS NULL
                  OR EXISTS (
                    SELECT 1 FROM organizations tenant_item_fee_org
                    WHERE tenant_item_fee_org.id =
                      tenant_item_fee.organization_id
                      AND tenant_item_fee_org.tenant_id = ${tenantId}::uuid
                  )
                )
                AND EXISTS (
                  SELECT 1 FROM academic_years tenant_item_fee_year
                  WHERE tenant_item_fee_year.id =
                    tenant_item_fee.academic_year_id
                    AND tenant_item_fee_year.tenant_id = ${tenantId}::uuid
                )
            )
          )
        )
    )
    ${
      verifyPaymentCohort
        ? Prisma.sql`
      AND NOT EXISTS (
        SELECT 1 FROM payments tenant_invoice_payment
        WHERE (
          tenant_invoice_payment.invoice_id = i.id
          OR EXISTS (
            SELECT 1 FROM payment_allocations tenant_invoice_allocation
            WHERE tenant_invoice_allocation.payment_id = tenant_invoice_payment.id
              AND tenant_invoice_allocation.invoice_id = i.id
          )
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(
              CASE
                WHEN jsonb_typeof(
                  tenant_invoice_payment.metadata->'invoice_allocations'
                ) = 'array'
                  THEN tenant_invoice_payment.metadata->'invoice_allocations'
                ELSE '[]'::jsonb
              END
            ) tenant_invoice_metadata_allocation(value)
            WHERE jsonb_typeof(
              tenant_invoice_metadata_allocation.value
            ) = 'object'
              AND tenant_invoice_metadata_allocation.value->>'invoice_id' =
                i.id::text
          )
        )
          AND NOT EXISTS (
            SELECT 1 FROM payments p
            WHERE p.id = tenant_invoice_payment.id
              AND p.student_id = i.student_id
              ${paymentOrganizationSqlForInvoiceMode(
                undefined,
                tenantId,
                'valid',
              )}
          )
      )
    `
        : Prisma.empty
    }
    ${organizationScopeSql(Prisma.sql`i.student_id`, scope)}`;
}

export function invoiceOrganizationSql(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  return invoiceOrganizationSqlInternal(scope, tenantId, true);
}

/**
 * Prove a tenant-owned invoice row still resolves through every authoritative
 * relation. The caller supplies the base-cohort id column, so this predicate
 * can detect rows that the normal relation-scoped list WHERE would erase.
 */
export function invoiceRelationMismatchSql(
  invoiceIdColumn: Prisma.Sql,
  tenantId: string,
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  return Prisma.sql`NOT EXISTS (
    SELECT 1 FROM invoices integrity_invoice
    WHERE integrity_invoice.id = ${invoiceIdColumn}
      AND EXISTS (
        SELECT 1 FROM invoices i
        WHERE i.id = integrity_invoice.id
          ${invoiceOrganizationSql(undefined, tenantId)}
      )
  )`;
}

function paymentOrganizationSqlForInvoiceMode(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  invoiceMode: 'valid' | 'mismatch',
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  const exactOverpaymentState = exactOverpaymentDebitState(tenantId);
  const integrityAllocationAmount = exactJsonMoneyOrNull(
    Prisma.sql`integrity_allocation.value->'amount'`,
    Prisma.sql`integrity_allocation.value->>'amount'`,
  );
  const overpaymentCreditAmount = exactJsonMoneyOrNull(
    Prisma.sql`p.metadata->'overpayment_allocation'->'credit_note_amount'`,
    Prisma.sql`p.metadata->'overpayment_allocation'->>'credit_note_amount'`,
  );
  const metadataAllocationAmount = exactJsonMoneyOrNull(
    Prisma.sql`metadata_allocation.value->'amount'`,
    Prisma.sql`metadata_allocation.value->>'amount'`,
  );
  return Prisma.sql`
    AND p.tenant_id = ${tenantId}::uuid
    AND p.amount > 0
    AND COALESCE(btrim(p.currency), '') ~ '^[A-Za-z]{3}$'
    AND EXISTS (
      SELECT 1 FROM students tenant_payment_student
      WHERE tenant_payment_student.id = p.student_id
        AND tenant_payment_student.tenant_id = ${tenantId}::uuid
        AND EXISTS (
          SELECT 1 FROM organizations tenant_payment_student_organization
          WHERE tenant_payment_student_organization.id =
            tenant_payment_student.organization_id
            AND tenant_payment_student_organization.tenant_id = ${tenantId}::uuid
        )
        AND (
          tenant_payment_student.profile_id IS NULL
          OR EXISTS (
            SELECT 1 FROM profiles tenant_payment_student_profile
            WHERE tenant_payment_student_profile.id =
              tenant_payment_student.profile_id
            AND tenant_payment_student_profile.tenant_id = ${tenantId}::uuid
          )
        )
        AND (
          p.organization_id IS NULL
          OR p.organization_id = tenant_payment_student.organization_id
        )
    )
    AND (
      p.organization_id IS NULL
      OR EXISTS (
        SELECT 1 FROM organizations tenant_payment_organization
        WHERE tenant_payment_organization.id = p.organization_id
          AND tenant_payment_organization.tenant_id = ${tenantId}::uuid
      )
    )
    AND (
      p.guardian_id IS NULL
      OR EXISTS (
        SELECT 1 FROM guardians tenant_payment_guardian
        WHERE tenant_payment_guardian.id = p.guardian_id
          AND tenant_payment_guardian.tenant_id = ${tenantId}::uuid
          AND EXISTS (
            SELECT 1 FROM student_guardians tenant_payment_guardian_link
            WHERE tenant_payment_guardian_link.guardian_id = p.guardian_id
              AND tenant_payment_guardian_link.student_id = p.student_id
              AND tenant_payment_guardian_link.tenant_id = ${tenantId}::uuid
          )
        )
    )
    AND (
      NOT (
        COALESCE(p.metadata, '{}'::jsonb) ?| ARRAY[
          'manual_refund_version', 'manual_refund_representation',
          'manual_refunded_amount', 'manual_refund_allocations'
        ]
      )
      OR (${exactManualRefundState})
      OR (
        COALESCE(p.metadata, '{}'::jsonb) ? 'overpayment_debit_version'
        AND NOT (COALESCE(p.metadata, '{}'::jsonb) ?| ARRAY[
          'manual_refund_version', 'manual_refund_representation',
          'manual_refund_allocations'
        ])
        AND ${exactOverpaymentState}
      )
    )
    AND NOT (
      COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations'
      AND EXISTS (
        SELECT 1 FROM payment_allocations duplicate_payment_representation
        WHERE duplicate_payment_representation.payment_id = p.id
      )
    )
    AND (
      NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations')
      OR (
        jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
        AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`p.metadata->'invoice_allocations'`,
          )})
            integrity_allocation(value)
          WHERE jsonb_typeof(integrity_allocation.value) <> 'object'
            OR jsonb_typeof(integrity_allocation.value->'invoice_id') <> 'string'
            OR ${integrityAllocationAmount} IS NULL
            OR ${integrityAllocationAmount} <= 0
            OR NOT EXISTS (
              SELECT 1 FROM invoices i
              WHERE i.id::text = integrity_allocation.value->>'invoice_id'
                AND i.student_id = p.student_id
                AND upper(COALESCE(i.currency, '')) =
                  upper(COALESCE(p.currency, ''))
                ${invoiceOrganizationSqlInternal(undefined, tenantId, false)}
            )
        )
        AND jsonb_array_length(${jsonbArrayOrEmpty(
          Prisma.sql`p.metadata->'invoice_allocations'`,
        )}) = (
          SELECT count(DISTINCT integrity_unique.value->>'invoice_id')
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`p.metadata->'invoice_allocations'`,
          )}) integrity_unique(value)
        )
      )
    )
    AND ${exactOverpaymentState}
    AND (
      NOT (COALESCE(p.metadata, '{}'::jsonb) ? 'invoice_allocations')
      OR p.status NOT IN ('completed', 'refunded', 'disputed', 'paid')
      OR (
        jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
        AND jsonb_array_length(${jsonbArrayOrEmpty(
          Prisma.sql`p.metadata->'invoice_allocations'`,
        )}) > 0
        AND (
          SELECT COALESCE(sum(${metadataAllocationAmount}), 0)
          FROM jsonb_array_elements(${jsonbArrayOrEmpty(
            Prisma.sql`p.metadata->'invoice_allocations'`,
          )})
            metadata_allocation(value)
        ) + CASE
          WHEN COALESCE(p.metadata, '{}'::jsonb) ? 'overpayment_allocation'
          THEN ${overpaymentCreditAmount}
          ELSE 0
        END = p.amount
      )
    )
    AND NOT EXISTS (
      SELECT 1
      FROM payment_allocations integrity_table_allocation
      LEFT JOIN invoices integrity_allocated_invoice
        ON integrity_allocated_invoice.id = integrity_table_allocation.invoice_id
      WHERE integrity_table_allocation.payment_id = p.id
        AND (
          integrity_table_allocation.tenant_id IS DISTINCT FROM ${tenantId}::uuid
          OR integrity_table_allocation.amount <= 0
          OR integrity_allocated_invoice.id IS NULL
          OR p.invoice_id IS NULL
          OR integrity_table_allocation.invoice_id IS DISTINCT FROM p.invoice_id
          OR integrity_allocated_invoice.student_id IS DISTINCT FROM p.student_id
          OR upper(COALESCE(integrity_allocated_invoice.currency, '')) <>
            upper(COALESCE(p.currency, ''))
          OR NOT EXISTS (
            SELECT 1 FROM invoices i
            WHERE i.id = integrity_table_allocation.invoice_id
              ${invoiceOrganizationSqlInternal(undefined, tenantId, false)}
          )
        )
    )
    AND CASE
      WHEN ${hasStripeEffectState} THEN
        ${exactStripeEffectState}
        AND (
          (
            ${stripeNetAllocationAmount} = 0
            AND NOT EXISTS (
              SELECT 1 FROM payment_allocations terminal_stripe_allocation
              WHERE terminal_stripe_allocation.payment_id = p.id
            )
          )
          OR (
            ${stripeNetAllocationAmount} > 0
            AND (
              (
                NOT EXISTS (
                  SELECT 1 FROM payment_allocations direct_stripe_allocation
                  WHERE direct_stripe_allocation.payment_id = p.id
                )
                AND p.invoice_id IS NOT NULL
                AND NOT (
                  jsonb_array_length(${jsonbArrayOrEmpty(
                    Prisma.sql`p.metadata->'invoice_allocations'`,
                  )}) > 0
                )
              )
              OR (
                EXISTS (
                  SELECT 1 FROM payment_allocations active_stripe_allocation
                  WHERE active_stripe_allocation.payment_id = p.id
                )
                AND (
                  SELECT COALESCE(sum(net_stripe_allocation.amount), 0)
                  FROM payment_allocations net_stripe_allocation
                  WHERE net_stripe_allocation.payment_id = p.id
                ) = ${stripeNetAllocationAmount}
              )
            )
          )
        )
      ELSE
        p.status NOT IN ('completed', 'refunded', 'disputed', 'paid')
        OR NOT EXISTS (
          SELECT 1 FROM payment_allocations empty_payment_allocation
          WHERE empty_payment_allocation.payment_id = p.id
        )
        OR (
          EXISTS (
            SELECT 1 FROM payment_allocations present_payment_allocation
            WHERE present_payment_allocation.payment_id = p.id
          )
          AND (
            SELECT COALESCE(sum(summed_payment_allocation.amount), 0)
            FROM payment_allocations summed_payment_allocation
            WHERE summed_payment_allocation.payment_id = p.id
          ) = p.amount - ${manualRefundAmount}
        )
    END
    AND ${
      invoiceMode === 'valid'
        ? Prisma.sql`(
          p.invoice_id IS NULL
          OR EXISTS (
            SELECT 1 FROM invoices i
            WHERE i.id = p.invoice_id
              AND i.student_id = p.student_id
              AND upper(COALESCE(i.currency, '')) =
                upper(COALESCE(p.currency, ''))
              ${invoiceOrganizationSqlInternal(undefined, tenantId, false)}
          )
        )`
        : Prisma.sql`(
          p.invoice_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM invoices i
            WHERE i.id = p.invoice_id
              AND i.student_id <> p.student_id
              ${invoiceOrganizationSql(undefined, tenantId)}
          )
        )`
    }
    ${organizationScopeSql(Prisma.sql`p.student_id`, scope)}`;
}

export function paymentOrganizationSql(
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  return paymentOrganizationSqlForInvoiceMode(scope, tenantId, 'valid');
}

/**
 * Prove a tenant-owned payment row still resolves through its student,
 * organization, guardian, and optional same-student invoice relations.
 */
export function paymentRelationMismatchSql(
  paymentIdColumn: Prisma.Sql,
  tenantId: string,
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  return Prisma.sql`NOT EXISTS (
    SELECT 1 FROM payments integrity_payment
    WHERE integrity_payment.id = ${paymentIdColumn}
      AND EXISTS (
        SELECT 1 FROM payments p
        WHERE p.id = integrity_payment.id
          ${paymentOrganizationSql(undefined, tenantId)}
      )
  )`;
}

/** Find tenant payments whose complete relation ownership cannot be proved. */
export function paymentInvoiceRelationMismatchSql(
  _scope: ActorOrganizationScope | undefined,
  tenantId: string,
): Prisma.Sql {
  assertFinanceTenantId(tenantId);
  return Prisma.sql`
    AND p.tenant_id = ${tenantId}::uuid
    AND ${paymentRelationMismatchSql(Prisma.sql`p.id`, tenantId)}
  `;
}
