import {
  cohortExportCapability,
  holdsCohortExportCapability,
  type CohortExportAction,
} from '../common/capabilities/api-cohort-export.capabilities';
import {
  COHORT_EXPORT_PURPOSE_KEYS,
  type CohortExportPurpose,
} from './api-cohort-export.helper';
import type {
  CohortExportActor,
  CohortExportGrantTable,
} from './cohort-export-ports';
import { cohortScopeWhere } from './cohort-totals.helper';

/**
 * BPB-API-COHORT-EXPORT FR-001/FR-015: the one visibility predicate for export rows.
 * Tenant, leaf, capability-by-purpose and requester-or-confirmed-recipient are all in
 * the `where`, so counts and pages never include a row the caller may not see.
 */
export function purposesWithCapability(
  actor: CohortExportActor,
  grants: CohortExportGrantTable,
  action: CohortExportAction,
): CohortExportPurpose[] {
  return COHORT_EXPORT_PURPOSE_KEYS.filter((p) =>
    holdsCohortExportCapability(
      actor.roles,
      cohortExportCapability(p, action),
      grants,
    ),
  );
}

export function cohortExportVisibleWhere(
  actor: CohortExportActor,
  grants: CohortExportGrantTable,
  extra: Record<string, unknown>,
  action: CohortExportAction = 'READ',
) {
  return {
    AND: [
      cohortScopeWhere(actor.tenantId, actor.scope),
      { purpose: { in: purposesWithCapability(actor, grants, action) } },
      extra,
      {
        OR: [
          { requester_id: actor.actorId },
          {
            export_recipients: {
              some: {
                tenant_id: actor.tenantId,
                recipient_id: actor.actorId,
                confirmed_at: { not: null },
                revoked_at: null,
              },
            },
          },
        ],
      },
    ],
  };
}
