import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  organizationScopeSql,
  paymentOrganizationSql,
} from './finance-organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';

const FINANCE_RELATION_COHERENCE_MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

type RefundRelationRow = {
  student_id: string;
  payments: { student_id: string } | null;
};

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

const statusSql = (value: string) =>
  Prisma.join(value.split(',').map((token) => Prisma.sql`${token}`));

function corruptRefundRelation(): never {
  throw new DomainException(
    ErrorCode.INTERNAL_ERROR,
    'Refund relation ownership could not be established',
  );
}

/** A refund and its immutable source payment must identify the same student. */
export function assertRefundRelationIdentity(refund: RefundRelationRow): void {
  if (!refund.payments || refund.payments.student_id !== refund.student_id) {
    corruptRefundRelation();
  }
}

/** Validate the private relation key, then remove it from the public payment DTO. */
export function stripRefundPaymentRelationIdentity<T extends RefundRelationRow>(
  refund: T,
): Omit<T, 'payments'> & {
  payments: Omit<NonNullable<T['payments']>, 'student_id'>;
} {
  assertRefundRelationIdentity(refund);
  const { student_id: _relationStudentId, ...payments } = refund.payments!;
  return { ...refund, payments } as Omit<T, 'payments'> & {
    payments: Omit<NonNullable<T['payments']>, 'student_id'>;
  };
}

/**
 * Reject the whole filtered cohort before pagination/counting if any row would
 * splice one student's refund/PII onto another student's source payment.
 */
export async function assertRefundCohortRelationIntegrity(
  tx: QueryClient,
  tenantId: string,
  status?: string,
  actorScope?: ActorOrganizationScope,
  refundId?: string,
): Promise<void> {
  const rows = await requireAppliedSchema(
    'Refund source relation proof',
    FINANCE_RELATION_COHERENCE_MIGRATION,
    () =>
      tx.$queryRaw<Array<{ poisoned: boolean }>>(Prisma.sql`
        SELECT EXISTS (
          SELECT 1
          FROM refunds r
          WHERE r.tenant_id = ${tenantId}::uuid
            AND r.deleted_at IS NULL
            ${status ? Prisma.sql`AND r.status IN (${statusSql(status)})` : Prisma.empty}
            ${refundId ? Prisma.sql`AND r.id = ${refundId}::uuid` : Prisma.empty}
            ${organizationScopeSql(Prisma.sql`r.student_id`, actorScope)}
            AND NOT EXISTS (
              SELECT 1 FROM payments p
              WHERE p.id = r.payment_id
                AND p.student_id = r.student_id
                ${paymentOrganizationSql(undefined, tenantId)}
                AND public.finance_payment_is_coherent(
                  p.id,
                  ${tenantId}::uuid
                )
            )
        ) AS poisoned
      `),
  );
  if (rows[0]?.poisoned) corruptRefundRelation();
}
