import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';
import { financeRelationIntegrityFailure } from './finance-relation-integrity-preflight.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;
const MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

/** Prove every credit asset in the exact list cohort before generation/page reads. */
export async function assertCreditNoteCohortIntegrity(
  tx: QueryClient,
  args: {
    tenantId: string;
    studentId: string;
    expiryBoundary: Date;
    actorScope?: ActorOrganizationScope;
  },
): Promise<void> {
  const rows = await requireAppliedSchema(
    'Authoritative credit-note asset proof',
    MIGRATION,
    () =>
      tx.$queryRaw<Array<{ poisoned: boolean }>>(Prisma.sql`
        SELECT EXISTS (
          SELECT 1 FROM public.credit_notes AS note
          WHERE note.tenant_id = ${args.tenantId}::uuid
            AND note.student_id = ${args.studentId}::uuid
            AND note.status = 'active'
            AND note.remaining_balance > 0
            AND note.deleted_at IS NULL
            AND (
              note.expires_at IS NULL
              OR note.expires_at >= ${args.expiryBoundary}::date
            )
            ${organizationScopeSql(
              Prisma.sql`note.student_id`,
              args.actorScope,
            )}
            AND NOT public.finance_credit_note_is_coherent(
              note.id,
              ${args.tenantId}::uuid
            )
        ) AS poisoned
      `),
  );
  if (rows[0]?.poisoned) {
    financeRelationIntegrityFailure('Credit-note list');
  }
}
