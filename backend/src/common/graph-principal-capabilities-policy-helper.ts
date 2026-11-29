import {
  AUTHORITY_PATHS,
  type AuthorityPath,
  PRINCIPAL_OPERATION_METADATA,
  type PrincipalOperationMetadata,
} from './capabilities/principal-capabilities.capabilities';
import {
  type GrantRecord,
  type GrantStore,
} from '../auth/principal-grant.store';
import { isReadonlyArray } from './readonly-array.helper';

/**
 * Shared authorization policy for every business path (FEATURE-30 D2).
 *
 * The decision reads only the operation metadata registry and the grants live
 * at the evaluation instant. It takes no role label, rank, token claim, cached
 * decision or carried payload as input, so none of them can supply authority
 * (FR-001, FR-002, FR-004). Every missing input denies (FR-005).
 */

export interface AuthorityContext {
  path: AuthorityPath;
  purpose?: string | null;
  mfaVerified: boolean;
  relationshipVerified?: boolean;
  /** The other principal of a separated-duty transition (e.g. the preparer). */
  counterpartPrincipalId?: string | null;
}

export interface AuthorityQuery {
  tenantId: string | null | undefined;
  organizationId: string | null;
  principalId: string | null | undefined;
  operationId: string;
  at: Date;
  context: AuthorityContext;
}

export type AuthorityDenyReason =
  | 'NO_IDENTITY'
  | 'METADATA_MISSING'
  | 'METADATA_INCOMPLETE'
  | 'PATH_NOT_DECLARED'
  | 'SCOPE_MISSING'
  | 'NO_GRANT'
  | 'GRANT_READ_INCOMPLETE'
  | 'PURPOSE_REQUIRED'
  | 'PURPOSE_FORBIDDEN'
  | 'MFA_REQUIRED'
  | 'RELATIONSHIP_REQUIRED'
  | 'DUTY_CONFLICT';

export type AuthorityDecision =
  | {
      allowed: true;
      operationId: string;
      grantId: string;
      organizationId: string | null;
      effectiveFrom: Date;
      effectiveTo: Date | null;
    }
  | { allowed: false; operationId: string; reason: AuthorityDenyReason };

const CONDITION_VALUES: Record<string, readonly string[]> = {
  scope: ['SCHOOL', 'TENANT'],
  relationship: ['NONE', 'REQUIRED'],
  purpose: ['NONE', 'REQUIRED'],
  time: ['GRANT_WINDOW'],
  mfa: ['NONE', 'REQUIRED'],
  duty: ['NONE', 'DISTINCT_PRINCIPAL'],
};

/** True only when every condition is declared with a known value (FR-005). */
export function isCompleteMetadata(
  meta: PrincipalOperationMetadata | undefined,
): meta is PrincipalOperationMetadata {
  if (!meta || typeof meta.operationId !== 'string') return false;
  for (const [key, allowed] of Object.entries(CONDITION_VALUES)) {
    const value = (meta as unknown as Record<string, unknown>)[key];
    if (typeof value !== 'string' || !allowed.includes(value)) return false;
  }
  return (
    typeof meta.delegable === 'boolean' &&
    isReadonlyArray(meta.paths) &&
    meta.paths.length > 0 &&
    meta.paths.every((p) => (AUTHORITY_PATHS as readonly string[]).includes(p))
  );
}

/** Whether one grant is live for this operation and scope at `at`. */
export function grantCoversOperation(
  grant: GrantRecord,
  meta: PrincipalOperationMetadata,
  query: Pick<
    AuthorityQuery,
    'tenantId' | 'principalId' | 'organizationId' | 'at'
  >,
): boolean {
  if (grant.status !== 'ACTIVE') return false;
  if (grant.tenant_id !== query.tenantId) return false;
  if (grant.principal_id !== query.principalId) return false;
  if (!grant.operations.includes(meta.operationId)) return false;
  if (grant.effective_from.getTime() > query.at.getTime()) return false;
  if (
    grant.effective_to &&
    grant.effective_to.getTime() <= query.at.getTime()
  ) {
    return false;
  }
  if (meta.scope === 'TENANT') {
    return grant.scope_kind === 'TENANT' && grant.organization_id === null;
  }
  return (
    grant.scope_kind === 'SCHOOL' &&
    query.organizationId !== null &&
    grant.organization_id === query.organizationId
  );
}

function contextDenial(
  meta: PrincipalOperationMetadata,
  query: AuthorityQuery,
): AuthorityDenyReason | null {
  const ctx = query.context;
  if (!meta.paths.includes(ctx.path)) return 'PATH_NOT_DECLARED';
  if (meta.purpose === 'REQUIRED' && !ctx.purpose) return 'PURPOSE_REQUIRED';
  if (meta.mfa === 'REQUIRED' && ctx.mfaVerified !== true)
    return 'MFA_REQUIRED';
  if (meta.relationship === 'REQUIRED' && ctx.relationshipVerified !== true) {
    return 'RELATIONSHIP_REQUIRED';
  }
  if (
    meta.duty === 'DISTINCT_PRINCIPAL' &&
    (!ctx.counterpartPrincipalId ||
      ctx.counterpartPrincipalId === query.principalId)
  ) {
    return 'DUTY_CONFLICT';
  }
  return null;
}

/**
 * Pure decision over an already-loaded grant set. An explicit purpose denial
 * on any covering grant wins over every allowing grant (FR-007).
 */
export function decideAuthority(
  grants: readonly GrantRecord[],
  query: AuthorityQuery,
  registry: Record<
    string,
    PrincipalOperationMetadata | undefined
  > = PRINCIPAL_OPERATION_METADATA,
): AuthorityDecision {
  const operationId = query.operationId;
  const deny = (reason: AuthorityDenyReason): AuthorityDecision => ({
    allowed: false,
    operationId,
    reason,
  });
  if (!query.tenantId || !query.principalId) return deny('NO_IDENTITY');
  const meta = registry[operationId];
  if (!meta) return deny('METADATA_MISSING');
  if (!isCompleteMetadata(meta) || meta.operationId !== operationId) {
    return deny('METADATA_INCOMPLETE');
  }
  if (meta.scope === 'SCHOOL' && !query.organizationId)
    return deny('SCOPE_MISSING');
  const contextReason = contextDenial(meta, query);
  if (contextReason) return deny(contextReason);
  const covering = grants.filter((g) => grantCoversOperation(g, meta, query));
  if (covering.length === 0) return deny('NO_GRANT');
  const purpose = query.context.purpose ?? null;
  if (purpose && covering.some((g) => g.forbidden_purposes.includes(purpose))) {
    return deny('PURPOSE_FORBIDDEN');
  }
  const allowing = covering.find(
    (g) =>
      (g.mfa_condition !== 'REQUIRED' || query.context.mfaVerified === true) &&
      (g.purposes.length === 0 ||
        (purpose !== null && g.purposes.includes(purpose))),
  );
  if (!allowing) {
    return deny(
      covering.some((g) => g.mfa_condition === 'REQUIRED') &&
        !query.context.mfaVerified
        ? 'MFA_REQUIRED'
        : 'PURPOSE_FORBIDDEN',
    );
  }
  return {
    allowed: true,
    operationId,
    grantId: allowing.id,
    organizationId: allowing.organization_id,
    effectiveFrom: allowing.effective_from,
    effectiveTo: allowing.effective_to,
  };
}

/**
 * Loads the live grants at `query.at` and decides. Store failure propagates
 * (fail closed). The read is capped: when it is incomplete (INV-TRUTH-004),
 * the grants read are true but are not the principal's full set, so an
 * unread grant could carry the forbidden purpose that overrides an allow, or
 * could be the allowing grant. Such a read never decides an allow that a
 * purpose could still veto, and a "no grant" from it is reported as
 * GRANT_READ_INCOMPLETE, not as NO_GRANT.
 */
export async function evaluatePrincipalAuthority(
  store: Pick<GrantStore, 'findLiveGrantSet'>,
  query: AuthorityQuery,
): Promise<AuthorityDecision> {
  if (!query.tenantId || !query.principalId) {
    return {
      allowed: false,
      operationId: query.operationId,
      reason: 'NO_IDENTITY',
    };
  }
  const { grants, complete } = await store.findLiveGrantSet({
    tenantId: query.tenantId,
    principalId: query.principalId,
    organizationId: query.organizationId,
    at: query.at,
  });
  const decision = decideAuthority(grants, query);
  if (complete) return decision;
  const incomplete: AuthorityDecision = {
    allowed: false,
    operationId: query.operationId,
    reason: 'GRANT_READ_INCOMPLETE',
  };
  if (decision.allowed) return query.context.purpose ? incomplete : decision;
  return decision.reason === 'NO_GRANT' ? incomplete : decision;
}

/** Work captured earlier (queued job, replayed intent, event, export, file, provider effect). */
export interface DelayedWork {
  path: Exclude<AuthorityPath, 'request'>;
  tenantId: string;
  organizationId: string | null;
  principalId: string;
  operationId: string;
  initiatedAt: Date;
  purpose?: string | null;
  mfaVerified?: boolean;
  relationshipVerified?: boolean;
  counterpartPrincipalId?: string | null;
  /** True when a provider effect was already sent before this boundary. */
  externalEffectInitiated?: boolean;
  /** Anything the work carried from enqueue time. Never read for authority (FR-004). */
  carriedAuthority?: unknown;
}

export type DelayedWorkOutcome =
  | { outcome: 'PROCEED'; decision: AuthorityDecision }
  | { outcome: 'DENY'; decision: AuthorityDecision }
  | { outcome: 'RECONCILE'; decision: AuthorityDecision };

/**
 * Re-checks delayed work against CURRENT authority at its own boundary
 * (FR-003, FR-014). Denied work creates no new effect; a provider effect that
 * already left the system enters restricted reconciliation instead.
 */
export async function recheckDelayedWork(
  store: Pick<GrantStore, 'findLiveGrantSet'>,
  work: DelayedWork,
  now: Date,
): Promise<DelayedWorkOutcome> {
  const decision = await evaluatePrincipalAuthority(store, {
    tenantId: work.tenantId,
    organizationId: work.organizationId,
    principalId: work.principalId,
    operationId: work.operationId,
    at: now,
    context: {
      path: work.path,
      purpose: work.purpose ?? null,
      mfaVerified: work.mfaVerified === true,
      relationshipVerified: work.relationshipVerified,
      counterpartPrincipalId: work.counterpartPrincipalId ?? null,
    },
  });
  if (decision.allowed) return { outcome: 'PROCEED', decision };
  if (work.path === 'provider_effect' && work.externalEffectInitiated) {
    return { outcome: 'RECONCILE', decision };
  }
  return { outcome: 'DENY', decision };
}
