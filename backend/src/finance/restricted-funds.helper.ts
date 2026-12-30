import type { Prisma, restricted_funds } from '@prisma/client';
import type { PolicyAuditWriter } from '../alumni/governed-policies/governed-policy-audit';
import type { AlumniOecActor } from '../alumni/alumni-onboarding-events-contribution.helper';
import type { RestrictedFundView } from './dto/restricted-fund.dto';

export const view = (row: restricted_funds): RestrictedFundView => ({
  id: row.id,
  purpose_ref: row.purpose_ref,
  currency: row.currency,
  status: row.status,
  version: row.version,
  created_by: row.created_by,
  approved_by: row.approved_by,
  approved_at: row.approved_at?.toISOString() ?? null,
  closed_at: row.closed_at?.toISOString() ?? null,
});

/** J175-c: the audit row of one fund change, in the change's transaction. */
export function recordFundChange(
  audit: PolicyAuditWriter,
  tx: Prisma.TransactionClient,
  actor: AlumniOecActor,
  action: 'CREATE' | 'UPDATE',
  row: restricted_funds,
) {
  return audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      schoolId: actor.organizationId,
      action,
      resourceType: 'finance.restricted_fund',
      resourceId: row.id,
      changes: {
        status: row.status,
        version: row.version,
        purpose_ref: row.purpose_ref,
        currency: row.currency,
      },
    },
    { tx },
  );
}
