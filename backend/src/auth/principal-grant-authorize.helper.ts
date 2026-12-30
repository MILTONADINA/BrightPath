import { type Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  GRANT_MANAGEMENT_OPERATION,
  type GrantManagementAction,
} from '../common/capabilities/principal-capabilities.capabilities';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { refuse } from './principal-capabilities.helper';
import { type GrantRecord, type GrantStore } from './principal-grant.store';
import { type TransitionInput } from './principal-grant-transition.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import type { PrincipalCapabilitiesService } from './principal-capabilities.service';

/**
 * Bodies of PrincipalGrantTransitionsService.authorizeOnGrant and its
 * transition-input builder (FEATURE-30 US-30.4, US-30.5), moved verbatim so
 * the service stays under its cap. Collaborators are passed in explicitly.
 */
export interface GrantAuthorizeDeps {
  readonly grants: Pick<PrincipalCapabilitiesService, 'delegableSet'>;
  readonly logger: Pick<Logger, 'warn'>;
}

/**
 * Loads the target and checks the actor may perform `action` on it. Outside
 * the actor's scope the grant does not exist (non-disclosing 404); inside it,
 * a grant holding anything the actor cannot delegate is refused.
 */
export async function authorizeOnGrantFor(
  deps: GrantAuthorizeDeps,
  store: GrantStore,
  actor: PrincipalActor,
  grantId: string,
  action: GrantManagementAction,
  now: Date,
): Promise<GrantRecord> {
  const grant = await store.findGrant(actor.tenantId, grantId);
  if (!grant) refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  const decision = await evaluatePrincipalAuthority(store, {
    tenantId: actor.tenantId,
    principalId: actor.principalId,
    organizationId: grant.organization_id,
    operationId: GRANT_MANAGEMENT_OPERATION[grant.scope_kind][action],
    at: now,
    context: { path: 'request', mfaVerified: actor.mfaVerified },
  });
  if (!decision.allowed) {
    deps.logger.warn(`grant ${action} denied: ${decision.reason}`);
    refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  }
  const delegable = await deps.grants.delegableSet(
    actor,
    grant.scope_kind,
    grant.organization_id,
    store,
    now,
  );
  const ownOps = new Set(delegable.operations.map((o) => o.operationId));
  if (!grant.operations.every((o) => ownOps.has(o))) {
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This grant exceeds your own authority',
    );
  }
  return grant;
}

export function transitionInput(
  actor: PrincipalActor,
  grant: GrantRecord,
  dto: { intent_id: string; expected_version: number; reason?: string },
  digest: string,
  now: Date,
): TransitionInput {
  return {
    tenantId: actor.tenantId,
    actorId: actor.principalId,
    grant,
    expectedVersion: dto.expected_version,
    intentId: dto.intent_id,
    digest,
    reason: dto.reason ?? null,
    now,
  };
}
