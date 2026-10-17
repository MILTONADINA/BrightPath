import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationIdScopeSql } from './finance-organization-scope.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

export const EMPTY_CREDIT_NOTE_GENERATION = 'd41d8cd98f00b204e9800998ecf8427e';

/** Fingerprint every value emitted by one student's available-credit page. */
export async function creditNoteListGeneration(
  tx: QueryClient,
  tenantId: string,
  studentId: string,
  expiryBoundary: Date,
  actorScope?: ActorOrganizationScope,
): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ generation: string }>>(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        c.id, c.student_id, c.refund_id, c.amount::text,
        c.remaining_balance::text, c.currency, c.reason, c.status,
        c.expires_at::text, c.created_at::text
      )::text,
      E'\n' ORDER BY c.created_at DESC, c.id DESC
    ), '')) AS generation
    FROM credit_notes c
    JOIN students credit_student
      ON credit_student.id = c.student_id
      AND credit_student.tenant_id = c.tenant_id
    WHERE c.tenant_id = ${tenantId}::uuid
      AND c.student_id = ${studentId}::uuid
      AND c.status = 'active'
      AND c.remaining_balance > 0
      AND c.deleted_at IS NULL
      AND (c.expires_at IS NULL OR c.expires_at >= ${expiryBoundary}::date)
      ${organizationIdScopeSql(
        Prisma.sql`credit_student.organization_id`,
        actorScope,
      )}
  `);
  return rows[0]?.generation ?? EMPTY_CREDIT_NOTE_GENERATION;
}
