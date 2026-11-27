import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { countAuthorityMetric } from './authority-generation.helper';

/**
 * Feature 36 FR-004 (BP-REVOCATION-001; BP-AUTHORITY-AC-001,
 * BP-BLUEPRINT-0091-R03-AC-001, -0097-R01, -0139-R01, -0266-R01).
 *
 * Revocation never relabels, cancels, repeats or hides an external effect that
 * was already initiated. Such an effect becomes visibly indeterminate and only
 * outcome proof settles it. What stays available is a closed, deny-by-default
 * catalogue of least-privilege retained paths, each separately authorized,
 * each bound to an existing effect or record, none able to start new work.
 */

export type ExternalEffectState =
  'initiated' | 'indeterminate' | 'succeeded' | 'failed';

export interface ExternalEffectRef {
  id: string;
  tenantId: string;
  organizationId: string | null;
  state: ExternalEffectState;
}

/** What revocation does to an effect: initiated becomes indeterminate; nothing else changes. */
export function effectStateOnRevocation(
  state: ExternalEffectState,
): ExternalEffectState {
  return state === 'initiated' ? 'indeterminate' : state;
}

/** User-visible label: an indeterminate effect is shown, never hidden. */
export function effectStatusLabel(state: ExternalEffectState): string {
  switch (state) {
    case 'initiated':
    case 'indeterminate':
      return 'Outcome unknown, reconciling';
    case 'succeeded':
      return 'Completed';
    case 'failed':
      return 'Did not complete';
  }
}

/**
 * The only transitions an initiated effect may take after revocation. Settling
 * needs outcome proof; a terminal effect is never relabelled (a correction is
 * a separate correction fact); nothing returns to 'initiated' (no repeat) and
 * there is no 'cancelled' state and no delete.
 */
export function assertEffectTransition(
  from: ExternalEffectState,
  to: ExternalEffectState,
  proofRef: string | null | undefined,
): void {
  const open = from === 'initiated' || from === 'indeterminate';
  const settles = to === 'succeeded' || to === 'failed';
  if (from === 'initiated' && to === 'indeterminate') return;
  if (
    open &&
    settles &&
    typeof proofRef === 'string' &&
    proofRef.trim().length > 0
  )
    return;
  throw new DomainException(
    ErrorCode.REVOCATION_EFFECT_IMMUTABLE,
    'An initiated external effect can only be settled by outcome proof',
    { from, to },
  );
}

/** Closed catalogue of retained paths and the only actions each may take. */
export const RETAINED_PATH_CATALOGUE = {
  RECONCILIATION: {
    actions: ['read_effect_status', 'record_outcome_proof'],
    targetStates: ['initiated', 'indeterminate'],
  },
  CONTAINMENT: {
    actions: ['read_effect_status', 'hold_dependent_work'],
    targetStates: ['initiated', 'indeterminate'],
  },
  DISPUTE_CORRECTION: {
    actions: ['read_effect_status', 'open_dispute', 'record_correction_fact'],
    targetStates: ['initiated', 'indeterminate', 'succeeded', 'failed'],
  },
  SAFETY: {
    actions: ['read_safety_record'],
    targetStates: ['initiated', 'indeterminate', 'succeeded', 'failed'],
  },
  LEGAL_RIGHTS: {
    actions: ['read_rights_export'],
    targetStates: ['initiated', 'indeterminate', 'succeeded', 'failed'],
  },
  RECOVERY: {
    actions: ['read_effect_status', 'restore_recovery_identity'],
    targetStates: ['initiated', 'indeterminate', 'succeeded', 'failed'],
  },
} as const satisfies Record<
  string,
  { actions: readonly string[]; targetStates: readonly ExternalEffectState[] }
>;

export type RetainedPath = keyof typeof RETAINED_PATH_CATALOGUE;

/** An approved purpose/retention policy for one retained path in one tenant. */
export interface RetainedPathPolicy {
  policy_ref: string;
  purpose: RetainedPath;
  retain_until: Date;
}

/**
 * Policy source. LB-08-RETENTION: counsel sets every period; no period is
 * defaulted in code. Until a versioned policy row exists the default answers
 * null and every retained path is refused.
 */
export const RETAINED_PATH_POLICY = Symbol('RETAINED_PATH_POLICY');
export interface RetainedPathPolicyPort {
  activePolicy(
    tenantId: string,
    path: RetainedPath,
  ): Promise<RetainedPathPolicy | null>;
}
@Injectable()
export class NoRetainedPathPolicy implements RetainedPathPolicyPort {
  activePolicy(): Promise<RetainedPathPolicy | null> {
    return Promise.resolve(null);
  }
}

/** Separate grant per retained path (OWNER-GRANT-001 undecided: deny all). */
export const RETAINED_PATH_GRANTS = Symbol('RETAINED_PATH_GRANTS');
export interface RetainedPathGrantPort {
  isGranted(
    actorUserId: string,
    tenantId: string,
    path: RetainedPath,
  ): Promise<boolean>;
}
@Injectable()
export class DenyAllRetainedPathGrants implements RetainedPathGrantPort {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

export interface RetainedPathRequest {
  path: string;
  action: string;
  actor: { userId: string; tenantId: string | null | undefined };
  target: ExternalEffectRef;
  /** Principals whose revocation put this effect into retained handling. */
  revokedPrincipalIds: readonly string[];
}

function refuse(reasonClass: string): DomainException {
  countAuthorityMetric('revocation_denied_total', `retained_${reasonClass}`);
  return new DomainException(
    ErrorCode.REVOCATION_RETAINED_PATH_REFUSED,
    'This retained action is not available',
  );
}

/**
 * Authorize one retained action. Tenant liveness is deliberately NOT checked:
 * a suspended or restricted tenant keeps its retained paths (0091-R03). Order:
 * catalogue, action, scope, target state, revoked actor, policy, grant.
 */
export async function authorizeRetainedPath(
  deps: { policy: RetainedPathPolicyPort; grants: RetainedPathGrantPort },
  request: RetainedPathRequest,
  now = new Date(),
): Promise<{ path: RetainedPath; policyRef: string }> {
  if (
    !Object.prototype.hasOwnProperty.call(RETAINED_PATH_CATALOGUE, request.path)
  ) {
    throw refuse('unknown_path');
  }
  const path = request.path as RetainedPath;
  const entry = RETAINED_PATH_CATALOGUE[path];
  if (!(entry.actions as readonly string[]).includes(request.action))
    throw refuse('action');
  const tenantId = request.actor.tenantId;
  if (!tenantId || request.target.tenantId !== tenantId) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
  if (
    !(entry.targetStates as readonly string[]).includes(request.target.state)
  ) {
    throw refuse('target_state');
  }
  if (request.revokedPrincipalIds.includes(request.actor.userId))
    throw refuse('revoked_actor');
  const policy = await deps.policy.activePolicy(tenantId, path);
  if (
    !policy ||
    policy.purpose !== path ||
    !(policy.retain_until.getTime() > now.getTime())
  ) {
    throw refuse('no_policy');
  }
  if (!(await deps.grants.isGranted(request.actor.userId, tenantId, path))) {
    throw refuse('not_granted');
  }
  return { path, policyRef: policy.policy_ref };
}
