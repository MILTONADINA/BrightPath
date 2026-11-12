/**
 * BPB-API-REPLAY FR-006 / FR-007 — effect-time authority recheck.
 *
 * Authority is re-read at the external-effect boundary, not reused from request
 * time: the actor must still hold a role row in the effect's tenant that covers
 * the effect's school, and the exact operation must still be admitted by the
 * release profile. Both facts feed the pure externalEffectBoundary verdict.
 */
import {
  resolveActorOrganizationScope,
  scopeCoversOrganization,
  type UserRoleScopeReader,
} from '../organization-scope.helper';
import {
  externalEffectBoundary,
  type ExternalEffectVerdict,
} from '../graph-api-replay-policy-helper';
import type { ApiReplayProfilePort } from './api-replay-effect.ports';

export interface EffectAuthorityInput {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
  readonly catalogueOperationId: string;
  readonly mode: 'INITIATE' | 'RECONCILE';
  readonly headroomReserved: boolean;
  readonly auditFactDurable: boolean;
  readonly intentReserved: boolean;
  readonly reconcileAuthorized: boolean;
}

export async function actorStillAuthorized(
  prisma: UserRoleScopeReader,
  tenantId: string,
  organizationId: string,
  actorId: string,
): Promise<boolean> {
  const scope = await resolveActorOrganizationScope(prisma, tenantId, actorId);
  return scopeCoversOrganization(scope, organizationId);
}

export async function recheckEffectAuthority(
  prisma: UserRoleScopeReader,
  profile: ApiReplayProfilePort,
  input: EffectAuthorityInput,
): Promise<ExternalEffectVerdict> {
  const [actorActive, profileEnabled] =
    input.mode === 'INITIATE'
      ? await Promise.all([
          actorStillAuthorized(
            prisma,
            input.tenantId,
            input.organizationId,
            input.actorId,
          ),
          profile.isOperationEnabled(input.catalogueOperationId),
        ])
      : [false, false];
  return externalEffectBoundary({
    mode: input.mode,
    headroomReserved: input.headroomReserved,
    auditFactDurable: input.auditFactDurable,
    actorActive,
    profileEnabled,
    reconcileAuthorized: input.reconcileAuthorized,
    intentReserved: input.intentReserved,
  });
}
