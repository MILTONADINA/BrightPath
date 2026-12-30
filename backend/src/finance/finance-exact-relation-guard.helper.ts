import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';
import { usageCounterBigInt } from './usage-counter-value.helper';

type LockClient = Pick<Prisma.TransactionClient, '$queryRaw'>;
declare const lockedInvoiceRelationsBrand: unique symbol;
export type LockedInvoiceRelations = Readonly<{
  tenantId: string;
  invoiceId: string;
  tx: LockClient;
  actorScope?: ActorOrganizationScope;
  [lockedInvoiceRelationsBrand]: true;
}>;

/**
 * Global Nest finance writer order: tenant generation lock, then payment or
 * invoice graph locks. Provider writers call this before their first row lock;
 * exact relation guards embed the same transaction lock in their lock CTE.
 *
 * It also scopes JIT off for the transaction (set_config is_local = true): the
 * exact-relation guard statements carry ~350 correlated subplans, so their cost
 * estimate exceeds jit_above_cost and PostgreSQL spent 4-5 s JIT-compiling
 * ~10,000 functions per statement that executes in milliseconds, expiring the
 * 10 s interactive finance transaction. Predicates and locks are unchanged.
 */
export async function lockFinanceTenantWriter(
  tx: LockClient,
  tenantId: string,
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    WITH acquired AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${tenantId}::text, 0)
      ),
      set_config('jit', 'off', true)
    )
    SELECT TRUE AS locked FROM acquired
  `);
}

/** Lock an exact invoice and the complete bounded relation graph its proof reads. */
async function lockInvoiceRelationRows(
  tx: LockClient,
  tenantId: string,
  invoiceId: string,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ invoices: unknown }>>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${tenantId}::text, 0)
      ) AS locked
    ),
    locked_invoice AS MATERIALIZED (
      SELECT i.id, i.student_id, i.academic_year_id, i.term_id,
             i.organization_id
      FROM invoices i
      CROSS JOIN writer_lock
      WHERE i.id = ${invoiceId}::uuid
        AND i.tenant_id = ${tenantId}::uuid
        AND i.deleted_at IS NULL
        ${organizationScopeSql(Prisma.sql`i.student_id`, actorScope)}
      FOR UPDATE OF i
    ),
    locked_student AS MATERIALIZED (
      SELECT s.id, s.organization_id, s.profile_id
      FROM students s
      JOIN locked_invoice i ON i.student_id = s.id
      FOR UPDATE OF s
    ),
    locked_student_organization AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_student s ON s.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_student_profile AS MATERIALIZED (
      SELECT p.id FROM profiles p
      JOIN locked_student s ON s.profile_id = p.id
      FOR UPDATE OF p
    ),
    locked_year AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_invoice i ON i.academic_year_id = y.id
      FOR UPDATE OF y
    ),
    locked_term AS MATERIALIZED (
      SELECT t.id FROM terms t
      JOIN locked_invoice i ON i.term_id = t.id
      FOR UPDATE OF t
    ),
    locked_invoice_organization AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_invoice i ON i.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_items AS MATERIALIZED (
      SELECT item.id, item.fee_structure_id FROM invoice_items item
      JOIN locked_invoice i ON item.invoice_id = i.id
      FOR UPDATE OF item
    ),
    locked_item_fee_structures AS MATERIALIZED (
      SELECT fee.id, fee.organization_id, fee.academic_year_id
      FROM fee_structures fee
      JOIN locked_items item ON item.fee_structure_id = fee.id
      FOR UPDATE OF fee
    ),
    locked_item_fee_organizations AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_item_fee_structures fee ON fee.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_item_fee_years AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_item_fee_structures fee ON fee.academic_year_id = y.id
      FOR UPDATE OF y
    ),
    locked_credit_applications AS MATERIALIZED (
      SELECT application.id, application.credit_note_id
      FROM credit_note_applications application
      JOIN locked_invoice i ON application.invoice_id = i.id
      FOR UPDATE OF application
    ),
    locked_credit_notes AS MATERIALIZED (
      SELECT note.id
      FROM credit_notes note
      JOIN locked_credit_applications application
        ON application.credit_note_id = note.id
      FOR UPDATE OF note
    ),
    locked_payments AS MATERIALIZED (
      SELECT payment.id, payment.student_id, payment.guardian_id,
             payment.organization_id, payment.invoice_id, payment.metadata
      FROM payments payment
      JOIN locked_invoice i ON (
        payment.invoice_id = i.id
        OR EXISTS (
          SELECT 1 FROM payment_allocations allocation
          WHERE allocation.payment_id = payment.id
            AND allocation.invoice_id = i.id
        )
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(payment.metadata->'invoice_allocations') =
                'array'
                THEN payment.metadata->'invoice_allocations'
              ELSE '[]'::jsonb
            END
          ) allocation(value)
          WHERE jsonb_typeof(allocation.value) = 'object'
            AND allocation.value->>'invoice_id' = i.id::text
        )
      )
      FOR UPDATE OF payment
    ),
    locked_payment_table_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.invoice_id, allocation.amount
      FROM payment_allocations allocation
      JOIN locked_payments payment ON allocation.payment_id = payment.id
      FOR UPDATE OF allocation
    ),
    locked_payment_students AS MATERIALIZED (
      SELECT s.id, s.organization_id, s.profile_id
      FROM students s
      JOIN locked_payments payment ON payment.student_id = s.id
      FOR UPDATE OF s
    ),
    locked_payment_student_organizations AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_payment_students s ON s.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_payment_student_profiles AS MATERIALIZED (
      SELECT profile.id FROM profiles profile
      JOIN locked_payment_students s ON s.profile_id = profile.id
      FOR UPDATE OF profile
    ),
    locked_payment_organizations AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_payments payment ON payment.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_payment_guardians AS MATERIALIZED (
      SELECT guardian.id FROM guardians guardian
      JOIN locked_payments payment ON payment.guardian_id = guardian.id
      FOR UPDATE OF guardian
    ),
    locked_payment_guardian_links AS MATERIALIZED (
      SELECT link.id FROM student_guardians link
      JOIN locked_payments payment
        ON payment.guardian_id = link.guardian_id
       AND payment.student_id = link.student_id
      FOR UPDATE OF link
    ),
    locked_payment_overpayment_credit_notes AS MATERIALIZED (
      SELECT credit_note.id
      FROM credit_notes credit_note
      JOIN locked_payments payment ON credit_note.id::text =
        payment.metadata->'overpayment_allocation'->>'credit_note_id'
      FOR UPDATE OF credit_note
    ),
    locked_payment_allocation_invoice_ids AS MATERIALIZED (
      SELECT allocation.value->>'invoice_id' AS id
      FROM locked_payments payment
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(payment.metadata->'invoice_allocations') = 'array'
            THEN payment.metadata->'invoice_allocations'
          ELSE '[]'::jsonb
        END
      ) allocation(value)
      WHERE jsonb_typeof(allocation.value) = 'object'
        AND jsonb_typeof(allocation.value->'invoice_id') = 'string'
      UNION
      SELECT allocation.invoice_id::text AS id
      FROM locked_payment_table_allocations allocation
    ),
    locked_payment_allocation_invoices AS MATERIALIZED (
      SELECT related.id, related.student_id, related.academic_year_id,
             related.term_id, related.organization_id
      FROM invoices related
      JOIN locked_payment_allocation_invoice_ids referenced
        ON referenced.id = related.id::text
      WHERE related.id <> ${invoiceId}::uuid
      FOR UPDATE OF related
    ),
    locked_allocation_invoice_students AS MATERIALIZED (
      SELECT s.id, s.organization_id, s.profile_id
      FROM students s
      JOIN locked_payment_allocation_invoices related
        ON related.student_id = s.id
      FOR UPDATE OF s
    ),
    locked_allocation_invoice_student_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_allocation_invoice_students s ON s.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_allocation_invoice_profiles AS MATERIALIZED (
      SELECT profile.id FROM profiles profile
      JOIN locked_allocation_invoice_students s ON s.profile_id = profile.id
      FOR UPDATE OF profile
    ),
    locked_allocation_invoice_years AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_payment_allocation_invoices related
        ON related.academic_year_id = y.id
      FOR UPDATE OF y
    ),
    locked_allocation_invoice_terms AS MATERIALIZED (
      SELECT t.id FROM terms t
      JOIN locked_payment_allocation_invoices related ON related.term_id = t.id
      FOR UPDATE OF t
    ),
    locked_allocation_invoice_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_payment_allocation_invoices related
        ON related.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_allocation_invoice_items AS MATERIALIZED (
      SELECT item.id, item.fee_structure_id FROM invoice_items item
      JOIN locked_payment_allocation_invoices related
        ON item.invoice_id = related.id
      FOR UPDATE OF item
    ),
    locked_allocation_invoice_fees AS MATERIALIZED (
      SELECT fee.id, fee.organization_id, fee.academic_year_id
      FROM fee_structures fee
      JOIN locked_allocation_invoice_items item
        ON item.fee_structure_id = fee.id
      FOR UPDATE OF fee
    ),
    locked_allocation_fee_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_allocation_invoice_fees fee ON fee.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_allocation_fee_years AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_allocation_invoice_fees fee ON fee.academic_year_id = y.id
      FOR UPDATE OF y
    )
    SELECT
      (SELECT count(*) FROM locked_invoice) AS invoices,
      (SELECT count(*) FROM locked_student) AS students,
      (SELECT count(*) FROM locked_student_organization) AS student_orgs,
      (SELECT count(*) FROM locked_student_profile) AS profiles,
      (SELECT count(*) FROM locked_year) AS years,
      (SELECT count(*) FROM locked_term) AS terms,
      (SELECT count(*) FROM locked_invoice_organization) AS invoice_orgs,
      (SELECT count(*) FROM locked_items) AS items,
      (SELECT count(*) FROM locked_item_fee_structures) AS item_fees,
      (SELECT count(*) FROM locked_item_fee_organizations) AS item_fee_orgs,
      (SELECT count(*) FROM locked_item_fee_years) AS item_fee_years,
      (SELECT count(*) FROM locked_credit_applications) AS credit_applications,
      (SELECT count(*) FROM locked_credit_notes) AS credit_notes,
      (SELECT count(*) FROM locked_payments) AS payments,
      (SELECT count(*) FROM locked_payment_table_allocations) AS payment_table_allocations,
      (SELECT count(*) FROM locked_payment_students) AS payment_students,
      (SELECT count(*) FROM locked_payment_student_organizations) AS payment_student_orgs,
      (SELECT count(*) FROM locked_payment_student_profiles) AS payment_profiles,
      (SELECT count(*) FROM locked_payment_organizations) AS payment_orgs,
      (SELECT count(*) FROM locked_payment_guardians) AS payment_guardians,
      (SELECT count(*) FROM locked_payment_guardian_links) AS payment_guardian_links,
      (SELECT count(*) FROM locked_payment_overpayment_credit_notes) AS payment_overpayment_credit_notes,
      (SELECT count(*) FROM locked_payment_allocation_invoices) AS allocation_invoices,
      (SELECT count(*) FROM locked_allocation_invoice_students) AS allocation_students,
      (SELECT count(*) FROM locked_allocation_invoice_student_orgs) AS allocation_student_orgs,
      (SELECT count(*) FROM locked_allocation_invoice_profiles) AS allocation_profiles,
      (SELECT count(*) FROM locked_allocation_invoice_years) AS allocation_years,
      (SELECT count(*) FROM locked_allocation_invoice_terms) AS allocation_terms,
      (SELECT count(*) FROM locked_allocation_invoice_orgs) AS allocation_orgs,
      (SELECT count(*) FROM locked_allocation_invoice_items) AS allocation_items,
      (SELECT count(*) FROM locked_allocation_invoice_fees) AS allocation_fees,
      (SELECT count(*) FROM locked_allocation_fee_orgs) AS allocation_fee_orgs,
      (SELECT count(*) FROM locked_allocation_fee_years) AS allocation_fee_years
  `);
  if (usageCounterBigInt(rows[0]?.invoices ?? 0n) !== 1n) {
    throw new NotFoundException('Invoice not found');
  }
}

/** Lock and prove one invoice inside the SAME transaction as its action. */
export async function lockAndAssertInvoiceRelations(
  tx: LockClient,
  args: {
    tenantId: string;
    invoiceId: string;
    context: string;
    actorScope?: ActorOrganizationScope;
  },
): Promise<LockedInvoiceRelations> {
  await lockInvoiceRelationRows(
    tx,
    args.tenantId,
    args.invoiceId,
    args.actorScope,
  );
  await assertFinanceCohortRelationIntegrity(tx, {
    tenantId: args.tenantId,
    context: args.context,
    actorScope: args.actorScope,
    invoiceFilter: Prisma.sql`
      AND integrity_base_invoice.id = ${args.invoiceId}::uuid
    `,
  });
  return Object.freeze({
    tenantId: args.tenantId,
    invoiceId: args.invoiceId,
    tx,
    actorScope: args.actorScope
      ? Object.freeze({
          tenantWide: args.actorScope.tenantWide,
          organizationIds: Object.freeze([
            ...args.actorScope.organizationIds,
          ]) as unknown as string[],
        })
      : undefined,
  }) as LockedInvoiceRelations;
}

/**
 * Lock one payment, its optional guardian/link, and every direct or allocation
 * invoice row read by the bounded payment proof. That proof intentionally does
 * not recurse from a referenced invoice into unrelated sibling payments.
 */
async function lockPaymentRelationRows(
  tx: LockClient,
  tenantId: string,
  paymentId: string,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ payments: unknown }>>(Prisma.sql`
    WITH writer_lock AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(
        hashtextextended('brightpath:finance:' || ${tenantId}::text, 0)
      ) AS locked
    ),
    locked_payment AS MATERIALIZED (
      SELECT p.id, p.student_id, p.guardian_id, p.invoice_id,
             p.organization_id, p.metadata
      FROM payments p
      CROSS JOIN writer_lock
      WHERE p.id = ${paymentId}::uuid
        AND p.tenant_id = ${tenantId}::uuid
        AND p.deleted_at IS NULL
        ${organizationScopeSql(Prisma.sql`p.student_id`, actorScope)}
      FOR UPDATE OF p
    ),
    locked_table_allocations AS MATERIALIZED (
      SELECT allocation.id, allocation.invoice_id, allocation.amount
      FROM payment_allocations allocation
      JOIN locked_payment payment ON allocation.payment_id = payment.id
      FOR UPDATE OF allocation
    ),
    locked_student AS MATERIALIZED (
      SELECT s.id, s.organization_id, s.profile_id
      FROM students s
      JOIN locked_payment p ON p.student_id = s.id
      FOR UPDATE OF s
    ),
    locked_student_organization AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_student s ON s.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_student_profile AS MATERIALIZED (
      SELECT profile.id FROM profiles profile
      JOIN locked_student s ON s.profile_id = profile.id
      FOR UPDATE OF profile
    ),
    locked_payment_organization AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_payment p ON p.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_guardian AS MATERIALIZED (
      SELECT guardian.id FROM guardians guardian
      JOIN locked_payment p ON p.guardian_id = guardian.id
      FOR UPDATE OF guardian
    ),
    locked_guardian_link AS MATERIALIZED (
      SELECT link.id FROM student_guardians link
      JOIN locked_payment p
        ON link.guardian_id = p.guardian_id
       AND link.student_id = p.student_id
      FOR UPDATE OF link
    ),
    locked_overpayment_credit_notes AS MATERIALIZED (
      SELECT credit_note.id
      FROM credit_notes credit_note
      JOIN locked_payment payment ON credit_note.id::text =
        payment.metadata->'overpayment_allocation'->>'credit_note_id'
      FOR UPDATE OF credit_note
    ),
    referenced_invoice_ids AS MATERIALIZED (
      SELECT p.invoice_id::text AS id FROM locked_payment p
      WHERE p.invoice_id IS NOT NULL
      UNION
      SELECT allocation.value->>'invoice_id' AS id
      FROM locked_payment p
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(p.metadata->'invoice_allocations') = 'array'
            THEN p.metadata->'invoice_allocations'
          ELSE '[]'::jsonb
        END
      ) allocation(value)
      WHERE jsonb_typeof(allocation.value) = 'object'
        AND jsonb_typeof(allocation.value->'invoice_id') = 'string'
      UNION
      SELECT allocation.invoice_id::text AS id
      FROM locked_table_allocations allocation
    ),
    locked_invoices AS MATERIALIZED (
      SELECT i.id, i.student_id, i.academic_year_id, i.term_id,
             i.organization_id
      FROM invoices i
      JOIN referenced_invoice_ids referenced ON referenced.id = i.id::text
      FOR UPDATE OF i
    ),
    locked_invoice_students AS MATERIALIZED (
      SELECT s.id, s.organization_id, s.profile_id
      FROM students s
      JOIN locked_invoices i ON i.student_id = s.id
      FOR UPDATE OF s
    ),
    locked_invoice_student_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_invoice_students s ON s.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_invoice_profiles AS MATERIALIZED (
      SELECT profile.id FROM profiles profile
      JOIN locked_invoice_students s ON s.profile_id = profile.id
      FOR UPDATE OF profile
    ),
    locked_invoice_years AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_invoices i ON i.academic_year_id = y.id
      FOR UPDATE OF y
    ),
    locked_invoice_terms AS MATERIALIZED (
      SELECT t.id FROM terms t
      JOIN locked_invoices i ON i.term_id = t.id
      FOR UPDATE OF t
    ),
    locked_invoice_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_invoices i ON i.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_invoice_items AS MATERIALIZED (
      SELECT item.id, item.fee_structure_id FROM invoice_items item
      JOIN locked_invoices i ON item.invoice_id = i.id
      FOR UPDATE OF item
    ),
    locked_invoice_fees AS MATERIALIZED (
      SELECT fee.id, fee.organization_id, fee.academic_year_id
      FROM fee_structures fee
      JOIN locked_invoice_items item ON item.fee_structure_id = fee.id
      FOR UPDATE OF fee
    ),
    locked_invoice_fee_orgs AS MATERIALIZED (
      SELECT o.id FROM organizations o
      JOIN locked_invoice_fees fee ON fee.organization_id = o.id
      FOR UPDATE OF o
    ),
    locked_invoice_fee_years AS MATERIALIZED (
      SELECT y.id FROM academic_years y
      JOIN locked_invoice_fees fee ON fee.academic_year_id = y.id
      FOR UPDATE OF y
    ),
    locked_invoice_credit_applications AS MATERIALIZED (
      SELECT application.id, application.credit_note_id
      FROM credit_note_applications application
      JOIN locked_invoices invoice ON application.invoice_id = invoice.id
      FOR UPDATE OF application
    ),
    locked_invoice_credit_notes AS MATERIALIZED (
      SELECT note.id
      FROM credit_notes note
      JOIN locked_invoice_credit_applications application
        ON application.credit_note_id = note.id
      FOR UPDATE OF note
    )
    SELECT
      (SELECT count(*) FROM locked_payment) AS payments,
      (SELECT count(*) FROM locked_table_allocations) AS table_allocations,
      (SELECT count(*) FROM locked_student) AS students,
      (SELECT count(*) FROM locked_student_organization) AS student_orgs,
      (SELECT count(*) FROM locked_student_profile) AS student_profiles,
      (SELECT count(*) FROM locked_payment_organization) AS payment_orgs,
      (SELECT count(*) FROM locked_guardian) AS guardians,
      (SELECT count(*) FROM locked_guardian_link) AS guardian_links,
      (SELECT count(*) FROM locked_overpayment_credit_notes) AS overpayment_credit_notes,
      (SELECT count(*) FROM locked_invoices) AS invoices,
      (SELECT count(*) FROM locked_invoice_students) AS invoice_students,
      (SELECT count(*) FROM locked_invoice_student_orgs) AS invoice_student_orgs,
      (SELECT count(*) FROM locked_invoice_profiles) AS invoice_profiles,
      (SELECT count(*) FROM locked_invoice_years) AS invoice_years,
      (SELECT count(*) FROM locked_invoice_terms) AS invoice_terms,
      (SELECT count(*) FROM locked_invoice_orgs) AS invoice_orgs,
      (SELECT count(*) FROM locked_invoice_items) AS invoice_items,
      (SELECT count(*) FROM locked_invoice_fees) AS invoice_fees,
      (SELECT count(*) FROM locked_invoice_fee_orgs) AS invoice_fee_orgs,
      (SELECT count(*) FROM locked_invoice_fee_years) AS invoice_fee_years,
      (SELECT count(*) FROM locked_invoice_credit_applications) AS invoice_credit_applications,
      (SELECT count(*) FROM locked_invoice_credit_notes) AS invoice_credit_notes
  `);
  if (usageCounterBigInt(rows[0]?.payments ?? 0n) !== 1n) {
    throw new NotFoundException('Payment not found');
  }
}

/** Lock and prove one payment inside the SAME transaction as its action. */
export async function lockAndAssertPaymentRelations(
  tx: LockClient,
  args: {
    tenantId: string;
    paymentId: string;
    context: string;
    actorScope?: ActorOrganizationScope;
  },
): Promise<void> {
  await lockPaymentRelationRows(
    tx,
    args.tenantId,
    args.paymentId,
    args.actorScope,
  );
  await assertFinanceCohortRelationIntegrity(tx, {
    tenantId: args.tenantId,
    context: args.context,
    actorScope: args.actorScope,
    paymentFilter: Prisma.sql`
      AND integrity_base_payment.id = ${args.paymentId}::uuid
    `,
  });
}
