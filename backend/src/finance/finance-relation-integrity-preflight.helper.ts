import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceRelationMismatchSql,
  organizationScopeSql,
  paymentRelationMismatchSql,
} from './finance-organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';

const FINANCE_RELATION_COHERENCE_MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export type FinanceRelationPreflightArgs = {
  tenantId: string;
  context: string;
  /** Restrict the base cohort to the actor's authoritative student schools. */
  actorScope?: ActorOrganizationScope;
  /** SQL appended to `integrity_base_invoice`; omit to skip invoices. */
  invoiceFilter?: Prisma.Sql;
  /** SQL appended to `integrity_base_payment`; omit to skip payments. */
  paymentFilter?: Prisma.Sql;
};

/** Detect tenant invoice rows hidden by the authoritative relation predicate. */
export function invoiceRelationPoisonExistsSql(
  tenantId: string,
  filter: Prisma.Sql = Prisma.empty,
  actorScope?: ActorOrganizationScope,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM invoices integrity_base_invoice
    WHERE integrity_base_invoice.tenant_id = ${tenantId}::uuid
      AND integrity_base_invoice.deleted_at IS NULL
      ${filter}
      ${organizationScopeSql(
        Prisma.sql`integrity_base_invoice.student_id`,
        actorScope,
      )}
      AND ${invoiceRelationMismatchSql(
        Prisma.sql`integrity_base_invoice.id`,
        tenantId,
      )}
  )`;
}

/** Detect tenant payment rows hidden by the authoritative relation predicate. */
export function paymentRelationPoisonExistsSql(
  tenantId: string,
  filter: Prisma.Sql = Prisma.empty,
  actorScope?: ActorOrganizationScope,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM payments integrity_base_payment
    WHERE integrity_base_payment.tenant_id = ${tenantId}::uuid
      AND integrity_base_payment.deleted_at IS NULL
      ${filter}
      ${organizationScopeSql(
        Prisma.sql`integrity_base_payment.student_id`,
        actorScope,
      )}
      AND ${paymentRelationMismatchSql(
        Prisma.sql`integrity_base_payment.id`,
        tenantId,
      )}
  )`;
}

export class FinanceRelationIntegrityException extends DomainException {
  constructor(context: string) {
    super(
      ErrorCode.INTERNAL_ERROR,
      `${context} relation ownership could not be established`,
    );
  }
}

export function financeRelationIntegrityFailure(context: string): never {
  throw new FinanceRelationIntegrityException(context);
}

/**
 * Run before a complete-report materialization. Base cohorts are selected by
 * immutable tenant/scalar fields, then each row must survive the full relation
 * proof; otherwise a valid-scope read would silently publish a partial report.
 */
export async function assertFinanceCohortRelationIntegrity(
  tx: QueryClient,
  args: FinanceRelationPreflightArgs,
): Promise<void> {
  const rows = await requireAppliedSchema(
    'Authoritative finance relation proof',
    FINANCE_RELATION_COHERENCE_MIGRATION,
    () =>
      tx.$queryRaw<
        Array<{
          poisoned_invoice_relation: boolean;
          poisoned_payment_relation: boolean;
        }>
      >(Prisma.sql`
        SELECT
          ${
            args.invoiceFilter
              ? Prisma.sql`(
            ${invoiceRelationPoisonExistsSql(
              args.tenantId,
              args.invoiceFilter,
              args.actorScope,
            )}
            OR EXISTS (
              SELECT 1 FROM invoices integrity_base_invoice
              WHERE integrity_base_invoice.tenant_id = ${args.tenantId}::uuid
                AND integrity_base_invoice.deleted_at IS NULL
                ${args.invoiceFilter}
                ${organizationScopeSql(
                  Prisma.sql`integrity_base_invoice.student_id`,
                  args.actorScope,
                )}
                AND NOT public.finance_invoice_constituents_match(
                  integrity_base_invoice.id,
                  ${args.tenantId}::uuid
                )
            )
          )`
              : Prisma.sql`FALSE`
          } AS poisoned_invoice_relation,
          ${
            args.paymentFilter
              ? Prisma.sql`(
            ${paymentRelationPoisonExistsSql(
              args.tenantId,
              args.paymentFilter,
              args.actorScope,
            )}
            OR EXISTS (
              SELECT 1 FROM payments integrity_base_payment
              WHERE integrity_base_payment.tenant_id = ${args.tenantId}::uuid
                AND integrity_base_payment.deleted_at IS NULL
                ${args.paymentFilter}
                ${organizationScopeSql(
                  Prisma.sql`integrity_base_payment.student_id`,
                  args.actorScope,
                )}
                AND NOT public.finance_payment_is_coherent(
                  integrity_base_payment.id,
                  ${args.tenantId}::uuid
                )
            )
          )`
              : Prisma.sql`FALSE`
          } AS poisoned_payment_relation
      `),
  );
  if (
    rows[0]?.poisoned_invoice_relation ||
    rows[0]?.poisoned_payment_relation
  ) {
    financeRelationIntegrityFailure(args.context);
  }
}

/** Run a relation preflight and its authoritative read in one stable snapshot. */
export async function readFinanceCohortSnapshot<T>(
  client: PrismaService | Prisma.TransactionClient,
  args: FinanceRelationPreflightArgs,
  read: (tx: Prisma.TransactionClient) => Promise<T>,
  timeout = 10_000,
): Promise<T> {
  const run = async (tx: Prisma.TransactionClient) => {
    await assertFinanceCohortRelationIntegrity(tx, args);
    return read(tx);
  };
  if ('$transaction' in client) {
    return client.$transaction(run, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout,
    });
  }
  return run(client);
}
