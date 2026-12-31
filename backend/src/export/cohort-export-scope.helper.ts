import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCohortExportCapability,
  cohortExportCapability,
  holdsCohortExportCapability,
  type CohortExportAction,
} from '../common/capabilities/api-cohort-export.capabilities';
import {
  COHORT_EXPORT_PURPOSE_KEYS,
  type CohortExportPurpose,
} from './api-cohort-export.helper';
import {
  isStoredExportGrants,
  type CohortExportActor,
  type CohortExportGrantSource,
  type CohortExportGrantTable,
  type CohortExportStoredGrants,
} from './cohort-export-ports';
import { cohortScopeWhere } from './cohort-totals.helper';

/**
 * BPB-API-COHORT-EXPORT FR-001/FR-015: the one visibility predicate for export rows.
 * Tenant, leaf, capability-by-purpose and requester-or-confirmed-recipient are all in
 * the `where`, so counts and pages never include a row the caller may not see. With
 * stored grants a purpose is paired with the schools that grant it: a grant at one
 * school never reaches a sibling.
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

/** FR-005: refused unless the actor holds this purpose and action at this school. */
export async function assertExportCapabilityAt(
  actor: CohortExportActor,
  grants: CohortExportGrantSource,
  organizationId: string,
  purpose: CohortExportPurpose,
  action: CohortExportAction,
): Promise<void> {
  const capability = cohortExportCapability(purpose, action);
  if (!isStoredExportGrants(grants)) {
    assertCohortExportCapability(actor.roles, capability, grants);
    return;
  }
  const held = await grants.holds({
    tenantId: actor.tenantId,
    organizationId,
    userId: actor.actorId,
    capability,
    secondFactorVerified: actor.secondFactorVerified === true,
  });
  // A table that grants nothing gives the one existing refusal.
  if (!held) assertCohortExportCapability([], capability, {});
}

async function storedPurposePredicate(
  actor: CohortExportActor,
  grants: CohortExportStoredGrants,
  action: CohortExportAction,
): Promise<Record<string, unknown>> {
  const pairs: Record<string, unknown>[] = [];
  let stepUp: DomainException | undefined;
  for (const purpose of COHORT_EXPORT_PURPOSE_KEYS) {
    try {
      const schools = await grants.schoolsHolding({
        tenantId: actor.tenantId,
        userId: actor.actorId,
        capability: cohortExportCapability(purpose, action),
        secondFactorVerified: actor.secondFactorVerified === true,
      });
      if (schools.length > 0) {
        pairs.push({ purpose, organization_id: { in: schools } });
      }
    } catch (error) {
      if (
        !(error instanceof DomainException) ||
        error.code !== ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        throw error;
      stepUp = error;
    }
  }
  if (pairs.length === 0 && stepUp) throw stepUp;
  return pairs.length > 0 ? { OR: pairs } : { purpose: { in: [] } };
}

function visibleWhere(
  actor: CohortExportActor,
  byPurpose: Record<string, unknown>,
  extra: Record<string, unknown>,
) {
  return {
    AND: [
      cohortScopeWhere(actor.tenantId, actor.scope),
      byPurpose,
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

/**
 * A role table answers at once; stored grants answer through a promise. Every
 * service awaits it.
 */
export function cohortExportVisibleWhere(
  actor: CohortExportActor,
  grants: CohortExportGrantTable,
  extra: Record<string, unknown>,
  action?: CohortExportAction,
): ReturnType<typeof visibleWhere>;
export function cohortExportVisibleWhere(
  actor: CohortExportActor,
  grants: CohortExportGrantSource,
  extra: Record<string, unknown>,
  action?: CohortExportAction,
): ReturnType<typeof visibleWhere> | Promise<ReturnType<typeof visibleWhere>>;
export function cohortExportVisibleWhere(
  actor: CohortExportActor,
  grants: CohortExportGrantSource,
  extra: Record<string, unknown>,
  action: CohortExportAction = 'READ',
): ReturnType<typeof visibleWhere> | Promise<ReturnType<typeof visibleWhere>> {
  if (!isStoredExportGrants(grants)) {
    return visibleWhere(
      actor,
      { purpose: { in: purposesWithCapability(actor, grants, action) } },
      extra,
    );
  }
  return storedPurposePredicate(actor, grants, action).then((byPurpose) =>
    visibleWhere(actor, byPurpose, extra),
  );
}
