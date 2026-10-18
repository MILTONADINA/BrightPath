import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceRelationMismatchSql,
  organizationScopeSql,
  paymentRelationMismatchSql,
} from './finance-organization-scope.helper';
import { financeRelationIntegrityFailure } from './finance-relation-integrity-preflight.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';

const FINANCE_RELATION_COHERENCE_MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** Prove only the requested top-N invoice cohort, before relation joins erase it. */
export async function assertRecentInvoiceRelationIntegrity(
  tx: QueryClient,
  tenantId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const rows = await requireAppliedSchema(
    'Recent invoice relation proof',
    FINANCE_RELATION_COHERENCE_MIGRATION,
    () =>
      tx.$queryRaw<Array<{ poisoned: boolean }>>(Prisma.sql`
        SELECT EXISTS (
          SELECT 1
          FROM (
            SELECT recent_base.id
            FROM invoices recent_base
            WHERE recent_base.tenant_id = ${tenantId}::uuid
              AND recent_base.deleted_at IS NULL
              ${organizationScopeSql(
                Prisma.sql`recent_base.student_id`,
                actorScope,
              )}
            ORDER BY recent_base.created_at DESC, recent_base.id DESC
            LIMIT ${limit}
          ) requested_invoice
          WHERE ${invoiceRelationMismatchSql(
            Prisma.sql`requested_invoice.id`,
            tenantId,
          )}
            OR NOT public.finance_invoice_constituents_match(
              requested_invoice.id,
              ${tenantId}::uuid
            )
        ) AS poisoned
      `),
  );
  if (rows[0]?.poisoned) financeRelationIntegrityFailure('Recent invoices');
}

/** Prove only the requested top-N payment cohort, before relation joins erase it. */
export async function assertRecentPaymentRelationIntegrity(
  tx: QueryClient,
  tenantId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const rows = await requireAppliedSchema(
    'Recent payment relation proof',
    FINANCE_RELATION_COHERENCE_MIGRATION,
    () =>
      tx.$queryRaw<Array<{ poisoned: boolean }>>(Prisma.sql`
        SELECT EXISTS (
          SELECT 1
          FROM (
            SELECT recent_base.id
            FROM payments recent_base
            WHERE recent_base.tenant_id = ${tenantId}::uuid
              AND recent_base.deleted_at IS NULL
              ${organizationScopeSql(
                Prisma.sql`recent_base.student_id`,
                actorScope,
              )}
            ORDER BY recent_base.created_at DESC, recent_base.id DESC
            LIMIT ${limit}
          ) requested_payment
          WHERE ${paymentRelationMismatchSql(
            Prisma.sql`requested_payment.id`,
            tenantId,
          )}
            OR NOT public.finance_payment_is_coherent(
              requested_payment.id,
              ${tenantId}::uuid
            )
        ) AS poisoned
      `),
  );
  if (rows[0]?.poisoned) financeRelationIntegrityFailure('Recent payments');
}
