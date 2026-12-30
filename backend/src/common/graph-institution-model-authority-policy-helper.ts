/**
 * BPB-INSTITUTION-MODEL D2 - separate network, assignment, communication,
 * merchant and record-scope authority verdicts.
 *
 * Pure functions with NO I/O. They mirror the decisions the feature services
 * make after their tenant- and leaf-predicated reads
 * (institution-model-authority.capabilities.ts,
 * organization-communication-audience.helper.ts,
 * organization-merchant-binding.helper.ts, university-tertiary-scope.helper.ts)
 * so each rule is stated once as a falsifiable verdict. Every verdict is DENY
 * BY DEFAULT: holding one authority never implies another, a group root is
 * never an operational scope, and a role label, directory entry, staff
 * assignment or network label never creates merchant authority.
 *
 * Spec: features/feature-62-institution-model.md FR-009 (0501), FR-010
 * (0501-ASSIGNMENT), FR-011 (0501-COMMUNICATION-COMPOSE), FR-013/FR-014
 * (0501-MERCHANT-CONFIGURE, 0501-FRESH013), FR-015 (0502); US-62.5, US-62.6.
 */

// -------------------------------- FR-009 only authorized scopes (0501)

export interface NetworkScopeGrant {
  /** Group roots of the tenant: never an operational scope (ADR-006). */
  readonly groupRootIds: readonly string[];
  /** Leaves with an explicit grant for the requested network operation. */
  readonly authorizedLeafIds: readonly string[];
  /**
   * Optional explicit currency narrowing. Absent means the leaf grant is the
   * currency authority: only currencies recorded inside authorized leaves
   * appear, each as its own line, never summed with another currency.
   */
  readonly authorizedCurrencies?: readonly string[] | null;
}

export interface NetworkScopedRow {
  readonly organization_id: string;
  readonly currency?: string | null;
}

function leafAuthorized(
  organizationId: string,
  grant: NetworkScopeGrant,
): boolean {
  return (
    !grant.groupRootIds.includes(organizationId) &&
    grant.authorizedLeafIds.includes(organizationId)
  );
}

/**
 * Directory, merchant-account and report rows exposed to the caller. A row of
 * a leaf without an explicit grant (or of a group root) is dropped without a
 * count, so a group-root administrator with no leaf grant sees nothing.
 */
export function exposeNetworkScopes<T extends NetworkScopedRow>(
  rows: readonly T[],
  grant: NetworkScopeGrant,
): T[] {
  const currencies = grant.authorizedCurrencies;
  return rows.filter((row) => {
    if (!leafAuthorized(row.organization_id, grant)) return false;
    if (currencies && row.currency !== undefined) {
      return row.currency !== null && currencies.includes(row.currency);
    }
    return true;
  });
}

export type NetworkScopeRefusal =
  'group_root_not_operational' | 'leaf_not_authorized';

export interface NetworkScopeVerdict {
  readonly allowed: boolean;
  readonly refusal: NetworkScopeRefusal | null;
}

export function evaluateNetworkScopeRequest(
  organizationId: string,
  grant: NetworkScopeGrant,
): NetworkScopeVerdict {
  if (grant.groupRootIds.includes(organizationId)) {
    return { allowed: false, refusal: 'group_root_not_operational' };
  }
  if (!grant.authorizedLeafIds.includes(organizationId)) {
    return { allowed: false, refusal: 'leaf_not_authorized' };
  }
  return { allowed: true, refusal: null };
}

// ----------------- FR-010 only a still-current assignment (0501-ASSIGNMENT)

export interface StaffAssignmentFacts {
  readonly organizationId: string;
  readonly operationId: string;
  readonly effectiveFrom: Date;
  readonly effectiveTo: Date | null;
  readonly revokedAt: Date | null;
}

export interface StaffAssignmentRequest {
  /** Only the caller's own assignment rows; directory presence adds nothing. */
  readonly assignments: readonly StaffAssignmentFacts[];
  readonly organizationId: string;
  readonly operationId: string;
  readonly at: Date;
  readonly groupRootIds?: readonly string[];
}

export type StaffAssignmentRefusal =
  'group_root_not_operational' | 'assignment_not_current';

export interface StaffAssignmentVerdict {
  readonly allowed: boolean;
  readonly refusal: StaffAssignmentRefusal | null;
}

/** True when the assignment is unrevoked and its window contains `at`. */
export function isAssignmentCurrent(
  a: StaffAssignmentFacts,
  at: Date,
): boolean {
  if (a.revokedAt) return false;
  if (a.effectiveFrom.getTime() > at.getTime()) return false;
  return a.effectiveTo === null || a.effectiveTo.getTime() > at.getTime();
}

/**
 * Mirrors currentAssignmentWhere: exact leaf, exact operation, unrevoked and
 * effective at the instant. An assignment for another leaf or operation never
 * counts, so two assignments never reach a third leaf.
 */
export function evaluateStaffAssignment(
  request: StaffAssignmentRequest,
): StaffAssignmentVerdict {
  if (request.groupRootIds?.includes(request.organizationId)) {
    return { allowed: false, refusal: 'group_root_not_operational' };
  }
  const current = request.assignments.some(
    (a) =>
      a.organizationId === request.organizationId &&
      a.operationId === request.operationId &&
      isAssignmentCurrent(a, request.at),
  );
  return current
    ? { allowed: true, refusal: null }
    : { allowed: false, refusal: 'assignment_not_current' };
}

// ------- FR-011 server-derived audience, recheck before effect (COMPOSE)

export interface ConsentFacts {
  readonly consentId: string;
  readonly organizationId: string;
  readonly subjectId: string;
  readonly recipientId: string | null;
  readonly purposeId: string;
  readonly channel: string;
  readonly consentGranted: boolean;
  readonly purposeEnabled: boolean;
  readonly channelEnabled: boolean;
}

export interface AudienceDerivationRequest {
  /** True when the client sent any recipient list or audience selector. */
  readonly clientSuppliedRecipients: boolean;
  /** Leaves where the author currently holds compose authority. */
  readonly authorizedLeafIds: readonly string[];
  readonly purposeId: string;
  readonly channel: string;
  readonly consents: readonly ConsentFacts[];
}

export interface AudienceEntry {
  readonly consentId: string;
  readonly organizationId: string;
  readonly subjectId: string;
  readonly recipientId: string;
}

export type AudienceRefusal =
  'client_recipients_not_accepted' | 'no_authorized_leaf';

export interface AudienceVerdict {
  readonly allowed: boolean;
  readonly refusal: AudienceRefusal | null;
  readonly audience: readonly AudienceEntry[];
}

/** Only consented, enabled (subject, recipient) pairs in authorized leaves. */
export function deriveServerAudience(
  request: AudienceDerivationRequest,
): AudienceVerdict {
  if (request.clientSuppliedRecipients) {
    return {
      allowed: false,
      refusal: 'client_recipients_not_accepted',
      audience: [],
    };
  }
  if (request.authorizedLeafIds.length === 0) {
    return { allowed: false, refusal: 'no_authorized_leaf', audience: [] };
  }
  const audience = request.consents
    .filter(
      (c) =>
        request.authorizedLeafIds.includes(c.organizationId) &&
        c.purposeId === request.purposeId &&
        c.channel === request.channel &&
        c.consentGranted &&
        c.purposeEnabled &&
        c.channelEnabled &&
        c.recipientId !== null,
    )
    .map((c) => ({
      consentId: c.consentId,
      organizationId: c.organizationId,
      subjectId: c.subjectId,
      recipientId: c.recipientId as string,
    }));
  return { allowed: true, refusal: null, audience };
}

export interface DispatchAuthorityFacts {
  readonly compositionLeafId: string;
  /** Leaves where the dispatcher holds the dispatch grant right now. */
  readonly dispatcherGrantedLeafIds: readonly string[];
  readonly dispatcherAssignmentCurrent: boolean;
  /** The author's compose assignment, re-read right before provider effect. */
  readonly authorAssignmentCurrent: boolean;
  readonly contentDigestMatches: boolean;
}

export type DispatchAuthorityRefusal =
  | 'dispatcher_not_granted'
  | 'dispatcher_assignment_not_current'
  | 'content_altered'
  | 'author_not_current';

export interface DispatchAuthorityVerdict {
  readonly allowed: boolean;
  readonly refusal: DispatchAuthorityRefusal | null;
}

/** Compose and dispatch are distinct authorities; both are rechecked at dispatch. */
export function evaluateDispatchAuthority(
  facts: DispatchAuthorityFacts,
): DispatchAuthorityVerdict {
  const deny = (
    refusal: DispatchAuthorityRefusal,
  ): DispatchAuthorityVerdict => ({
    allowed: false,
    refusal,
  });
  if (!facts.dispatcherGrantedLeafIds.includes(facts.compositionLeafId)) {
    return deny('dispatcher_not_granted');
  }
  if (!facts.dispatcherAssignmentCurrent)
    return deny('dispatcher_assignment_not_current');
  if (!facts.contentDigestMatches) return deny('content_altered');
  if (!facts.authorAssignmentCurrent) return deny('author_not_current');
  return { allowed: true, refusal: null };
}

export type RecipientRecheckRefusal =
  'consent_withdrawn' | 'purpose_or_channel_disabled' | 'recipient_changed';

export interface RecipientRecheckVerdict {
  readonly allowed: boolean;
  readonly refusal: RecipientRecheckRefusal | null;
}

/** Mirrors recheckRecipient: the consent behind one snapshot row, re-read. */
export function recheckAudienceMember(
  snapshot: AudienceEntry,
  current: ConsentFacts | null,
  purposeId: string,
  channel: string,
): RecipientRecheckVerdict {
  if (
    !current ||
    current.consentId !== snapshot.consentId ||
    current.organizationId !== snapshot.organizationId ||
    current.subjectId !== snapshot.subjectId ||
    current.purposeId !== purposeId ||
    current.channel !== channel ||
    !current.consentGranted
  ) {
    return { allowed: false, refusal: 'consent_withdrawn' };
  }
  if (!current.purposeEnabled || !current.channelEnabled) {
    return { allowed: false, refusal: 'purpose_or_channel_disabled' };
  }
  if (current.recipientId !== snapshot.recipientId) {
    return { allowed: false, refusal: 'recipient_changed' };
  }
  return { allowed: true, refusal: null };
}

// --------------- FR-013 only the reviewed binding (MERCHANT-CONFIGURE)

/** Where the caller's claimed authority comes from. Only one source counts. */
export type MerchantAuthoritySource =
  | 'merchant_binding_capability'
  | 'staff_assignment'
  | 'network_label'
  | 'group_directory'
  | 'payment_initiation';

export interface MerchantBindingApprovalFacts {
  readonly authoritySource: MerchantAuthoritySource;
  /** Exact-leaf approve grant held by the approver. */
  readonly approverGranted: boolean;
  readonly approverId: string;
  readonly providerOperationAdmitted: boolean;
  readonly binding: {
    readonly state: 'proposed' | 'active' | 'superseded' | 'revoked';
    readonly revoked: boolean;
    readonly proposedBy: string;
    readonly bindingDigest: string;
    /** Stored identity still hashes to bindingDigest. */
    readonly digestIntact: boolean;
  } | null;
  readonly reviewedDigest: string;
  readonly ownerVerified: boolean;
  readonly ownerVerificationRef: string | null;
}

export type MerchantApprovalRefusal =
  | 'authority_not_merchant_capability'
  | 'approver_not_granted'
  | 'provider_operation_not_admitted'
  | 'binding_not_found'
  | 'self_approval'
  | 'binding_not_proposed'
  | 'binding_substituted'
  | 'owner_unverified';

export interface MerchantApprovalVerdict {
  readonly allowed: boolean;
  readonly refusal: MerchantApprovalRefusal | null;
}

/** Mirrors OrganizationMerchantBindingsService.approve, without assumed facts. */
export function evaluateMerchantBindingApproval(
  facts: MerchantBindingApprovalFacts,
): MerchantApprovalVerdict {
  const deny = (refusal: MerchantApprovalRefusal): MerchantApprovalVerdict => ({
    allowed: false,
    refusal,
  });
  if (facts.authoritySource !== 'merchant_binding_capability') {
    return deny('authority_not_merchant_capability');
  }
  if (!facts.approverGranted) return deny('approver_not_granted');
  if (!facts.providerOperationAdmitted)
    return deny('provider_operation_not_admitted');
  const binding = facts.binding;
  if (!binding) return deny('binding_not_found');
  if (binding.proposedBy === facts.approverId) return deny('self_approval');
  if (binding.state !== 'proposed' || binding.revoked)
    return deny('binding_not_proposed');
  if (facts.reviewedDigest !== binding.bindingDigest || !binding.digestIntact) {
    return deny('binding_substituted');
  }
  if (!facts.ownerVerified || !facts.ownerVerificationRef)
    return deny('owner_unverified');
  return { allowed: true, refusal: null };
}

export interface MerchantBindingStateFacts {
  readonly id: string;
  readonly providerOperationId: string;
  readonly state: 'proposed' | 'active' | 'superseded' | 'revoked';
  readonly revokedAt: Date | null;
  readonly effectiveFrom: Date | null;
  readonly effectiveTo: Date | null;
  readonly digestIntact: boolean;
}

/**
 * The one effective binding for a leaf and provider operation at `at`. Zero
 * or more than one candidate yields null: an ambiguous state is never
 * resolved by picking one.
 */
export function effectiveMerchantBinding(
  bindings: readonly MerchantBindingStateFacts[],
  providerOperationId: string,
  at: Date,
): MerchantBindingStateFacts | null {
  const candidates = bindings.filter(
    (b) =>
      b.providerOperationId === providerOperationId &&
      b.state === 'active' &&
      b.revokedAt === null &&
      b.digestIntact &&
      b.effectiveFrom !== null &&
      b.effectiveFrom.getTime() <= at.getTime() &&
      (b.effectiveTo === null || b.effectiveTo.getTime() > at.getTime()),
  );
  return candidates.length === 1 ? candidates[0] : null;
}

// ---------------- FR-014 initiation bound to the exact merchant (FRESH013)

export interface VerifiedMerchantIdentity {
  readonly bindingId: string;
  readonly organizationId: string;
  readonly providerOperationId: string;
  readonly environment: string;
  readonly merchantOwnerRef: string;
  readonly merchantAccountRef: string;
  readonly bindingDigest: string;
}

export interface PaymentInitiationFacts {
  /** The requested organization is a non-group leaf of the caller's tenant. */
  readonly organizationIsLeaf: boolean;
  /** The binding found by id inside the requested tenant AND leaf, or null. */
  readonly binding:
    | (VerifiedMerchantIdentity & {
        readonly state: 'proposed' | 'active' | 'superseded' | 'revoked';
        readonly revokedAt: Date | null;
        readonly effectiveFrom: Date | null;
        readonly effectiveTo: Date | null;
        readonly digestIntact: boolean;
      })
    | null;
  readonly request: {
    readonly organizationId: string;
    readonly bindingId: string;
    readonly providerOperationId: string;
    readonly environment: string;
    readonly merchantAccountRef: string;
  };
  readonly at: Date;
}

export type PaymentInitiationRefusal =
  | 'not_a_leaf'
  | 'binding_not_in_leaf'
  | 'binding_not_active'
  | 'binding_not_effective'
  | 'binding_expired'
  | 'operation_mismatch'
  | 'environment_mismatch'
  | 'account_mismatch'
  | 'digest_mismatch';

export interface PaymentInitiationVerdict {
  readonly allowed: boolean;
  readonly refusal: PaymentInitiationRefusal | null;
  /** The exact identity a new effect must store; null when denied. */
  readonly identity: VerifiedMerchantIdentity | null;
}

/** Mirrors assertPaymentInitiationBinding with the same refusal order. */
export function evaluatePaymentInitiation(
  facts: PaymentInitiationFacts,
): PaymentInitiationVerdict {
  const deny = (
    refusal: PaymentInitiationRefusal,
  ): PaymentInitiationVerdict => ({
    allowed: false,
    refusal,
    identity: null,
  });
  const { binding, request, at } = facts;
  if (!facts.organizationIsLeaf) return deny('not_a_leaf');
  if (
    !binding ||
    binding.bindingId !== request.bindingId ||
    binding.organizationId !== request.organizationId
  ) {
    return deny('binding_not_in_leaf');
  }
  if (binding.state !== 'active' || binding.revokedAt)
    return deny('binding_not_active');
  if (
    !binding.effectiveFrom ||
    binding.effectiveFrom.getTime() > at.getTime()
  ) {
    return deny('binding_not_effective');
  }
  if (binding.effectiveTo && binding.effectiveTo.getTime() <= at.getTime()) {
    return deny('binding_expired');
  }
  if (binding.providerOperationId !== request.providerOperationId) {
    return deny('operation_mismatch');
  }
  if (binding.environment !== request.environment)
    return deny('environment_mismatch');
  if (binding.merchantAccountRef !== request.merchantAccountRef)
    return deny('account_mismatch');
  if (!binding.digestIntact) return deny('digest_mismatch');
  return {
    allowed: true,
    refusal: null,
    identity: Object.freeze({
      bindingId: binding.bindingId,
      organizationId: binding.organizationId,
      providerOperationId: binding.providerOperationId,
      environment: binding.environment,
      merchantOwnerRef: binding.merchantOwnerRef,
      merchantAccountRef: binding.merchantAccountRef,
      bindingDigest: binding.bindingDigest,
    }),
  };
}

/**
 * An indeterminate effect keeps the identity it was initiated under; it is
 * never re-resolved against a later, revoked or superseding binding.
 */
export function identityForReconciliation(
  stored: VerifiedMerchantIdentity,
): Readonly<VerifiedMerchantIdentity> {
  return Object.freeze({ ...stored });
}

// ------------- FR-015 tenant + leaf + resource + operation predicates (0502)

export interface ScopedRecordRequest {
  readonly caller: {
    readonly tenantId: string;
    /** Explicit operational leaves; a tenant-wide role must be expanded first. */
    readonly leafIds: readonly string[];
  };
  readonly groupRootIds?: readonly string[];
  readonly operation: string;
  readonly grantedOperations: readonly string[];
  readonly requestedResourceId: string;
  /** The row as stored, or null when the predicated read found nothing. */
  readonly record: {
    readonly tenantId: string;
    readonly organizationId: string;
    readonly resourceId: string;
  } | null;
}

export type ScopedRecordRefusal =
  | 'no_leaf_scope'
  | 'operation_not_granted'
  | 'record_not_found'
  | 'tenant_mismatch'
  | 'leaf_not_in_scope'
  | 'resource_mismatch';

export interface ScopedRecordVerdict {
  readonly allowed: boolean;
  readonly refusal: ScopedRecordRefusal | null;
}

function operationalLeaves(request: {
  caller: { leafIds: readonly string[] };
  groupRootIds?: readonly string[];
}): string[] {
  const roots = request.groupRootIds ?? [];
  return request.caller.leafIds.filter((id) => !roots.includes(id));
}

/**
 * Every applicable scope must match: the correct tenant alone never admits a
 * record of another school or another resource. Callers map every refusal
 * other than operation_not_granted to 404 so existence does not leak.
 */
export function evaluateScopedRecordAccess(
  request: ScopedRecordRequest,
): ScopedRecordVerdict {
  const deny = (refusal: ScopedRecordRefusal): ScopedRecordVerdict => ({
    allowed: false,
    refusal,
  });
  const leaves = operationalLeaves(request);
  if (leaves.length === 0) return deny('no_leaf_scope');
  if (!request.grantedOperations.includes(request.operation)) {
    return deny('operation_not_granted');
  }
  const record = request.record;
  if (!record) return deny('record_not_found');
  if (record.tenantId !== request.caller.tenantId)
    return deny('tenant_mismatch');
  if (!leaves.includes(record.organizationId)) return deny('leaf_not_in_scope');
  if (record.resourceId !== request.requestedResourceId)
    return deny('resource_mismatch');
  return { allowed: true, refusal: null };
}

/**
 * The service-role where clause for one record: tenant, explicit leaf set and
 * resource id. Null (no query at all) when no operational leaf is in scope.
 */
export function scopedRecordWhere(
  tenantId: string,
  leafIds: readonly string[],
  resourceId: string,
  groupRootIds: readonly string[] = [],
): { id: string; tenant_id: string; organization_id: { in: string[] } } | null {
  const leaves = operationalLeaves({ caller: { leafIds }, groupRootIds });
  if (!tenantId || !resourceId || leaves.length === 0) return null;
  return {
    id: resourceId,
    tenant_id: tenantId,
    organization_id: { in: leaves },
  };
}
