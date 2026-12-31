import type { PrismaService } from '../../prisma/prisma.service';
import type { PolicyFamily } from './policy-values.helper';

/**
 * The governed read for consumers of the examination, supervision and capstone
 * policies. A projection row counts only when the publication with its id is
 * the one asked for; rows recorded outside the ledger have none. Callers
 * authorize the project or learner first.
 */
type Ledger = Pick<PrismaService, 'research_policy_events'>;
export interface ProgrammeScope {
  tenantId: string;
  organizationId: string;
  programId: string;
}

const where = (scope: ProgrammeScope, family: PolicyFamily) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
  programme_id: scope.programId,
  family,
});

/** For a new evaluation: never a draft, and no fallback after a withdrawal or expiry. */
export async function publicationInForce(
  db: Ledger,
  scope: ProgrammeScope,
  family: PolicyFamily,
  now: Date,
) {
  const row = await db.research_policy_events.findFirst({
    where: {
      ...where(scope, family),
      transition: { not: 'draft' },
      valid_from: { lte: now },
    },
    orderBy: { revision: 'desc' },
  });
  return row &&
    row.transition === 'publish' &&
    (row.valid_to === null || row.valid_to > now)
    ? row
    : null;
}

/**
 * The id filter of a gate's read of a policy table: only the row of the
 * publication in force. With nothing in force it matches no row.
 */
export async function inForceRowId(
  db: Ledger,
  scope: ProgrammeScope,
  family: PolicyFamily,
  now: Date,
) {
  const row = await publicationInForce(db, scope, family, now);
  return { in: row ? [row.id] : [] };
}

/** For in-flight work: the exact publication it recorded, also after withdrawal. */
export function recordedPublication(
  db: Ledger,
  scope: ProgrammeScope,
  family: PolicyFamily,
  id: string,
) {
  return db.research_policy_events.findFirst({
    where: { ...where(scope, family), id, transition: 'publish' },
  });
}
