import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { countAuthorityMetric } from './authority-generation.helper';

/**
 * Feature 36 FR-005 (BP-REVOCATION-001). After revocation, cached data and
 * unsynced intent are locked, quarantined, exported or purged only as an
 * explicit, approved, in-force custody/retention policy row says. Without one
 * the answer is always lock + quarantine and never purge (LB-08-RETENTION:
 * no period or purge is defaulted in code). Export and purge are exceptional
 * paths that a revoked principal can never use.
 *
 * Backend decision only; enforcement on the device is feature 39's scope.
 */

export type CachedDataAction = 'lock' | 'quarantine' | 'export' | 'purge';
export type UnsyncedIntentAction = 'quarantine' | 'export' | 'purge';

export interface CustodyPolicyRow {
  policy_ref: string;
  version: number;
  data_class: string;
  cached_data_action: CachedDataAction;
  unsynced_intent_action: UnsyncedIntentAction;
  /** Counsel/owner approval record; null means the row is a draft. */
  approved_ref: string | null;
  valid_from: Date;
  valid_to: Date | null;
}

export interface CustodySubject {
  tenantId: string;
  /** The principal whose authority was revoked. */
  revokedPrincipalId: string;
  dataClass: string;
  hasUnsyncedIntent: boolean;
}

export interface CustodyDecision {
  cachedData: CachedDataAction;
  /** null when there is no unsynced intent to decide about. */
  unsyncedIntent: UnsyncedIntentAction | null;
  policyRef: string | null;
}

const CACHED_ACTIONS: readonly string[] = [
  'lock',
  'quarantine',
  'export',
  'purge',
];
const INTENT_ACTIONS: readonly string[] = ['quarantine', 'export', 'purge'];

function policyInForce(
  policy: CustodyPolicyRow | null | undefined,
  subject: CustodySubject,
  now: Date,
): policy is CustodyPolicyRow {
  if (!policy) return false;
  if (
    typeof policy.approved_ref !== 'string' ||
    policy.approved_ref.trim() === ''
  )
    return false;
  if (policy.data_class !== subject.dataClass) return false;
  if (!CACHED_ACTIONS.includes(policy.cached_data_action)) return false;
  if (!INTENT_ACTIONS.includes(policy.unsynced_intent_action)) return false;
  if (policy.valid_from.getTime() > now.getTime()) return false;
  if (policy.valid_to && policy.valid_to.getTime() <= now.getTime())
    return false;
  return true;
}

/** The custody outcome for one data class of one revoked principal. */
export function decideRevocationCustody(
  subject: CustodySubject,
  policy: CustodyPolicyRow | null | undefined,
  now = new Date(),
): CustodyDecision {
  if (!policyInForce(policy, subject, now)) {
    return {
      cachedData: 'lock',
      unsyncedIntent: subject.hasUnsyncedIntent ? 'quarantine' : null,
      policyRef: null,
    };
  }
  return {
    cachedData: policy.cached_data_action,
    unsyncedIntent: subject.hasUnsyncedIntent
      ? policy.unsynced_intent_action
      : null,
    policyRef: policy.policy_ref,
  };
}

/** Where approved custody policy rows come from; none exist yet (open question). */
export const CUSTODY_POLICY_SOURCE = Symbol('CUSTODY_POLICY_SOURCE');
export interface CustodyPolicySourcePort {
  policyFor(
    tenantId: string,
    dataClass: string,
  ): Promise<CustodyPolicyRow | null>;
}
@Injectable()
export class NoCustodyPolicy implements CustodyPolicySourcePort {
  policyFor(): Promise<CustodyPolicyRow | null> {
    return Promise.resolve(null);
  }
}

/** Separate grant for the exceptional export/purge paths (deny-all default). */
export const CUSTODY_EXCEPTION_GRANTS = Symbol('CUSTODY_EXCEPTION_GRANTS');
export interface CustodyExceptionGrantPort {
  isGranted(
    actorUserId: string,
    tenantId: string,
    action: 'export' | 'purge',
  ): Promise<boolean>;
}
@Injectable()
export class DenyAllCustodyExceptionGrants implements CustodyExceptionGrantPort {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

function denied(reasonClass: string): DomainException {
  countAuthorityMetric('revocation_denied_total', `custody_${reasonClass}`);
  return new DomainException(
    ErrorCode.REVOCATION_CUSTODY_PATH_DENIED,
    'This custody action is not available',
  );
}

/**
 * Authorize carrying out a custody action. Lock and quarantine are imposed by
 * the server and need no actor. Export and purge must be exactly what the
 * in-force decision says, must come from a different, separately granted
 * actor of the same tenant, and are never open to the revoked principal.
 */
export async function authorizeCustodyAction(
  grants: CustodyExceptionGrantPort,
  subject: CustodySubject,
  decision: CustodyDecision,
  requested: {
    action: CachedDataAction | UnsyncedIntentAction;
    target: 'cached_data' | 'unsynced_intent';
  },
  actor: { userId: string; tenantId: string | null | undefined } | null,
): Promise<void> {
  const decided =
    requested.target === 'cached_data'
      ? decision.cachedData
      : decision.unsyncedIntent;
  if (decided === null || decided !== requested.action)
    throw denied('not_decided');
  if (requested.action === 'lock' || requested.action === 'quarantine') return;
  if (decision.policyRef === null) throw denied('no_policy');
  if (!actor) throw denied('no_actor');
  if (actor.userId === subject.revokedPrincipalId)
    throw denied('revoked_actor');
  if (!actor.tenantId || actor.tenantId !== subject.tenantId) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
  if (
    !(await grants.isGranted(actor.userId, subject.tenantId, requested.action))
  ) {
    throw denied('not_granted');
  }
}

/** Data class marker for the decision recorded at revocation: every class. */
export const ALL_CUSTODY_DATA_CLASSES = '*';

/**
 * The custody fact recorded in the revocation's own audit row. No policy row
 * can match the all-classes marker, so this is always the default (lock +
 * quarantine, never purge); a class-specific approved policy is applied later
 * by RevocationCustodyService.decide. Unsynced intent is unknown on the server
 * at revocation time, so it is assumed present (quarantine, never dropped).
 */
export function revocationCustodyAuditFact(
  tenantId: string,
  revokedPrincipalId: string,
) {
  const decision = decideRevocationCustody(
    {
      tenantId,
      revokedPrincipalId,
      dataClass: ALL_CUSTODY_DATA_CLASSES,
      hasUnsyncedIntent: true,
    },
    null,
  );
  return {
    data_class: ALL_CUSTODY_DATA_CLASSES,
    cached_data: decision.cachedData,
    unsynced_intent: decision.unsyncedIntent,
    policy_ref: decision.policyRef,
  };
}
