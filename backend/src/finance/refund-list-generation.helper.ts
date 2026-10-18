import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationSql } from './finance-organization-scope.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

const statusSql = (value: string) =>
  Prisma.join(value.split(',').map((token) => Prisma.sql`${token}`));

/** Fingerprint the complete filtered refund review cohort inside PostgreSQL. */
export async function refundListGeneration(
  tx: QueryClient,
  tenantId: string,
  status?: string,
  actorScope?: ActorOrganizationScope,
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ generation: string }>>(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        r.id, r.payment_id, r.student_id, r.amount::text, r.currency,
        r.reason, r.refund_method, r.status, r.requested_by, r.approved_by,
        r.processed_date::text, r.created_at::text, r.updated_at::text,
        p.receipt_number, p.amount::text, p.payment_method,
        p.payment_date::text, p.status,
        s.first_name, s.last_name, s.admission_number
      )::text,
      E'\n' ORDER BY r.created_at DESC, r.id DESC
    ), '')) AS generation
    FROM refunds r
    JOIN payments p
      ON p.id = r.payment_id
      AND p.tenant_id = r.tenant_id
      AND p.student_id = r.student_id
    LEFT JOIN students s
      ON s.id = r.student_id
      AND s.tenant_id = r.tenant_id
    WHERE r.tenant_id = ${tenantId}::uuid
      AND r.deleted_at IS NULL
      ${paymentOrganizationSql(actorScope, tenantId)}
      ${status ? Prisma.sql`AND r.status IN (${statusSql(status)})` : Prisma.empty}
  `);
  return rows[0]?.generation ?? 'd41d8cd98f00b204e9800998ecf8427e';
}
