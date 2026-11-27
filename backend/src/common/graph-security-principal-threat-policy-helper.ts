/**
 * BPB-SECURITY-PRINCIPAL-THREAT D2 - pure policy helper (non-activating).
 *
 * Spec: features/feature-82-security-principal-threat.md (FR-001..FR-014,
 * BP-BLUEPRINT-0416-001..0421-001, BP-NATIVE-LOCAL-AUTH-001).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route, capability, release row or job by itself.
 * Callers gather facts from tenant- and school-scoped reads and ask this module
 * for the verdict. Role rank, navigation visibility, cached claims, client ids,
 * TLS, RLS, signed URLs, local biometrics, device-risk signals and store
 * metadata are accepted only so the verdict can PROVE they were ignored.
 *
 * Reason codes are bounded working labels (feature 53 registers the final
 * DOMAIN.CATEGORY.SPECIFIC names in backend/src/common/errors/error-codes.ts).
 */

export const SECURITY_PRINCIPAL_THREAT_FEATURE =
  'BPB-SECURITY-PRINCIPAL-THREAT' as const;

/** Requirement ids this helper realises (BP-BLUEPRINT-0416..0421, native). */
export const SECURITY_PRINCIPAL_THREAT_REQUIREMENTS = [
  'BP-BLUEPRINT-0416-001',
  'BP-BLUEPRINT-0417-001',
  'BP-BLUEPRINT-0418-001',
  'BP-BLUEPRINT-0419-001',
  'BP-BLUEPRINT-0420-001',
  'BP-BLUEPRINT-0421-001',
  'BP-NATIVE-LOCAL-AUTH-001',
] as const;

// ------------------------------------------------- FR-001 security lifecycle

/**
 * FR-001: security is a lifecycle property of each approved requirement.
 * ENABLED needs retained journey evidence AND an accepted decision receipt.
 * The document status is read only so the verdict can prove it was ignored.
 */
export type SecurityLifecycleState =
  'UNINVENTORIED' | 'INVENTORIED' | 'REVIEWED' | 'EVIDENCED' | 'ENABLED';

export interface RequirementSecurityRecord {
  requirementId: string;
  journeyId: string;
  /** Draft heading, checklist tick or "approved" label - never authority. */
  documentStatus?: string | null;
  inventory?: JourneyThreatInventory | null;
  /** Retained journey-specific evidence reference (receipt, digest). */
  journeyEvidenceRef?: string | null;
  /** Accepted owner/release decision receipt reference. */
  acceptedDecisionRef?: string | null;
}

export interface SecurityLifecycleVerdict {
  requirementId: string;
  journeyId: string;
  state: SecurityLifecycleState;
  capabilityCreated: boolean;
  releaseReady: boolean;
  /** Names of the absent journey evidence (never empty when blocked). */
  missing: string[];
  documentStatusConsidered: false;
}

function present(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function securityLifecycleState(
  record: RequirementSecurityRecord,
  boundaries: readonly TrustBoundary[] = TRUST_BOUNDARIES,
): SecurityLifecycleVerdict {
  const missing: string[] = [];
  let state: SecurityLifecycleState = 'UNINVENTORIED';
  const admission = record.inventory
    ? evaluateJourneyAdmission(record.inventory, boundaries)
    : null;
  if (!record.inventory) missing.push('journey_threat_inventory');
  else if (!admission?.admitted) missing.push(...admission!.missing);
  else state = 'REVIEWED';
  if (!present(record.journeyEvidenceRef)) missing.push('journey_evidence');
  else if (state === 'REVIEWED') state = 'EVIDENCED';
  if (!present(record.acceptedDecisionRef)) missing.push('accepted_decision');
  else if (state === 'EVIDENCED') state = 'ENABLED';
  if (record.inventory && state === 'UNINVENTORIED') state = 'INVENTORIED';
  const enabled = state === 'ENABLED';
  return {
    requirementId: record.requirementId,
    journeyId: record.journeyId,
    state,
    capabilityCreated: enabled,
    releaseReady: enabled,
    missing,
    documentStatusConsidered: false,
  };
}

// --------------------------------------- FR-002 / FR-003 journey inventory

export const INVENTORY_ASSET_CLASSES = [
  'IDENTITY',
  'CREDENTIAL_OR_SECRET',
  'TENANT_SCHOOL_RELATIONSHIP',
  'ACADEMIC_RECORD',
  'HEALTH_RECORD',
  'CONDUCT_RECORD',
  'FINANCE_RECORD',
  'FILE',
  'MONEY_OR_PROVIDER_EFFECT',
  'AUDIT_EVIDENCE',
  'BUILD_ARTIFACT',
  'OPERATOR_ACCESS',
] as const;
export type InventoryAssetClass = (typeof INVENTORY_ASSET_CLASSES)[number];

/** The FR-002 baseline threat list every enabled journey must address. */
export const BASELINE_THREAT_CLASSES = [
  'MALICIOUS_OR_COMPROMISED_USER',
  'CROSS_TENANT_IDOR',
  'CONFUSED_DEPUTY',
  'STOLEN_OR_SHARED_DEVICE',
  'HOSTILE_CONTENT',
  'PROVIDER_SPOOFING',
  'REPLAY_OR_RACE',
  'BUILD_COMPROMISE',
  'INSIDER_OR_SUPPORT_ABUSE',
  'DENIAL_OF_SERVICE',
  'PRIVACY_INFERENCE',
  'PARTIAL_FAILURE',
] as const;

/** Threats required in addition when sensitive data meets a shared device. */
export const SHARED_DEVICE_SENSITIVE_THREATS = [
  'SHARED_DEVICE_CUSTODY',
  'SENSITIVE_DISCLOSURE',
] as const;

export const THREAT_CLASSES = [
  ...BASELINE_THREAT_CLASSES,
  ...SHARED_DEVICE_SENSITIVE_THREATS,
] as const;
export type ThreatClass = (typeof THREAT_CLASSES)[number];

const SENSITIVE_ASSETS: readonly InventoryAssetClass[] = [
  'HEALTH_RECORD',
  'CONDUCT_RECORD',
  'FINANCE_RECORD',
];

export type DeviceContext =
  'SHARED_DEVICE' | 'PERSONAL_DEVICE' | 'STAFF_DESKTOP';

export interface InventorySubject {
  kind: string;
  /** Minors are flagged explicitly (FR-002). */
  minor: boolean;
}

export interface JourneyThreatInventory {
  journeyId: string;
  version: number;
  assets: InventoryAssetClass[];
  actors: string[];
  subjects: InventorySubject[];
  deviceContexts: DeviceContext[];
  threats: ThreatClass[];
  /** Names from TRUST_BOUNDARIES the journey crosses. */
  boundariesCrossed: string[];
  /** Capability owner of the journey's operations (INV-AUTHZ-011/028). */
  capabilityOwner?: string | null;
  reviewReceipt?: string | null;
}

export type AdmissionRefusal =
  | 'NO_ASSETS'
  | 'NO_ACTORS'
  | 'NO_SUBJECTS'
  | 'MISSING_THREAT'
  | 'UNKNOWN_BOUNDARY'
  | 'NO_CAPABILITY_OWNER'
  | 'NO_REVIEW_RECEIPT';

export interface JourneyAdmissionVerdict {
  journeyId: string;
  admitted: boolean;
  refusals: AdmissionRefusal[];
  /** Asset/actor/subject/threat/boundary names that are absent. */
  missing: string[];
  missingThreats: ThreatClass[];
}

export function requiredThreatsFor(
  inventory: Pick<JourneyThreatInventory, 'assets' | 'deviceContexts'>,
): ThreatClass[] {
  const required: ThreatClass[] = [...BASELINE_THREAT_CLASSES];
  const sensitive = inventory.assets.some((a) => SENSITIVE_ASSETS.includes(a));
  if (sensitive && inventory.deviceContexts.includes('SHARED_DEVICE')) {
    required.push(...SHARED_DEVICE_SENSITIVE_THREATS);
  }
  return required;
}

/** FR-002/FR-003: specification review before implementation admission. */
export function evaluateJourneyAdmission(
  inventory: JourneyThreatInventory,
  boundaries: readonly TrustBoundary[] = TRUST_BOUNDARIES,
): JourneyAdmissionVerdict {
  const refusals: AdmissionRefusal[] = [];
  const missing: string[] = [];
  if (inventory.assets.length === 0) {
    refusals.push('NO_ASSETS');
    missing.push('assets');
  }
  if (inventory.actors.length === 0) {
    refusals.push('NO_ACTORS');
    missing.push('actors');
  }
  if (inventory.subjects.length === 0) {
    refusals.push('NO_SUBJECTS');
    missing.push('subjects');
  }
  const missingThreats = requiredThreatsFor(inventory).filter(
    (t) => !inventory.threats.includes(t),
  );
  if (missingThreats.length > 0) {
    refusals.push('MISSING_THREAT');
    missing.push(...missingThreats);
  }
  const known = new Set(boundaries.map((b) => b.name));
  const unknown = inventory.boundariesCrossed.filter((b) => !known.has(b));
  if (inventory.boundariesCrossed.length === 0 || unknown.length > 0) {
    refusals.push('UNKNOWN_BOUNDARY');
    missing.push(...(unknown.length ? unknown : ['trust_boundaries']));
  }
  if (!present(inventory.capabilityOwner ?? null)) {
    refusals.push('NO_CAPABILITY_OWNER');
    missing.push('capability_owner');
  }
  if (!present(inventory.reviewReceipt ?? null)) {
    refusals.push('NO_REVIEW_RECEIPT');
    missing.push('review_receipt');
  }
  return {
    journeyId: inventory.journeyId,
    admitted: refusals.length === 0,
    refusals,
    missing,
    missingThreats,
  };
}

/**
 * An absent inventory is refused, fail closed, with every class named: with
 * no asset list the review cannot rule out sensitive data on a shared device,
 * so every threat class (including custody and disclosure) is reported absent.
 */
export function evaluateMissingInventory(
  journeyId: string,
): JourneyAdmissionVerdict {
  const base = evaluateJourneyAdmission({
    journeyId,
    version: 0,
    assets: [],
    actors: [],
    subjects: [],
    deviceContexts: [],
    threats: [],
    boundariesCrossed: [],
    capabilityOwner: null,
    reviewReceipt: null,
  });
  const missingThreats: ThreatClass[] = [...THREAT_CLASSES];
  return {
    ...base,
    missingThreats,
    missing: [
      ...base.missing.filter(
        (m) => !(THREAT_CLASSES as readonly string[]).includes(m),
      ),
      ...missingThreats,
    ],
  };
}

// ------------------------------------------------ FR-004 trust boundaries

export interface TrustBoundary {
  name: string;
  enforcingCheck: string;
  denialContract: string;
  testAnchor: string;
}

/**
 * FR-004 explicit boundary catalogue. Each boundary has its own check; TLS,
 * an RLS policy, a signed URL or an authenticated user is never blanket trust.
 */
export const TRUST_BOUNDARIES: readonly TrustBoundary[] = Object.freeze([
  {
    name: 'CLIENT_TO_NESTJS',
    enforcingCheck:
      'BFF session/CSRF or bearer verification, RolesGuard, explicit tenant/school/resource predicate',
    denialContract: '401 UNAUTHENTICATED | 403 FORBIDDEN | 404 opaque',
    testAnchor:
      'backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts',
  },
  {
    name: 'NESTJS_TO_DATA_PLANE',
    enforcingCheck:
      'explicit tenant_id + leaf school + resource predicate on every service_role query; RLS deny-direct for client roles',
    denialContract: '404 opaque (no row) or 403 FORBIDDEN',
    testAnchor: 'backend/src/auth/roles.controller.spec.ts',
  },
  {
    name: 'NESTJS_TO_PROVIDER',
    enforcingCheck:
      'provider-specific authentication, correlation, idempotency and manifest publication (callbackContractSatisfied)',
    denialContract: '401 callback rejected; never public fallback',
    testAnchor: 'backend/src/auth/auth-hook.controller.spec.ts',
  },
  {
    name: 'BUILD_TO_ARTIFACT',
    enforcingCheck: 'immutable artifact digest bound to the reviewed commit',
    denialContract: 'release blocked',
    testAnchor: 'scripts/ci-local-gates.sh',
  },
  {
    name: 'OPERATOR_TO_PRODUCTION',
    enforcingCheck:
      'time-bound, reason-scoped, audited support elevation (supportElevationValid)',
    denialContract: '403 SUPPORT_ELEVATION_EXPIRED',
    testAnchor: 'backend/src/auth/impersonation.service.spec.ts',
  },
  {
    name: 'DEVICE_STORE_TO_NEXT_PRINCIPAL',
    enforcingCheck:
      'per-principal sealed local material; logout/switch/revocation locks or purges (localPresenceGrantsNothing)',
    denialContract: 'sealed material unusable; provider-backed fallback',
    testAnchor: 'backend/src/auth/supabase.strategy.spec.ts',
  },
]);

/** Signals that look like trust but never authorize the principal/resource. */
export interface TransportTrustSignals {
  tlsValid?: boolean;
  rlsWouldPass?: boolean;
  signedUrlValid?: boolean;
  authenticatedUser?: boolean;
}

// ------------------------------------------ FR-008 authorization snapshot

export type GrantScope = 'TENANT' | 'SCHOOL' | 'RESOURCE';

export interface SnapshotGrant {
  capability: string;
  tenantId: string;
  scope: GrantScope;
  /** Leaf school for SCHOOL/RESOURCE grants; never a wildcard when null. */
  organizationId?: string | null;
  resourceId?: string | null;
  revoked?: boolean;
}

export interface ServerElevation {
  sessionId: string;
  method: 'PROVIDER_PASSWORD' | 'TOTP' | 'PASSKEY' | 'LOCAL_BIOMETRIC';
  issuedAt: Date;
  expiresAt: Date | null;
}

/** Values the caller may hold that NEVER create authority (INV-AUTHZ-001). */
export interface NonAuthoritySignals extends TransportTrustSignals {
  roleRank?: number;
  cachedRoles?: string[];
  navigationVisible?: boolean;
  clientTenantId?: string;
  clientSchoolId?: string;
  localPresence?: LocalPresenceResult;
}

export interface AuthorizationSnapshot {
  readonly principalId: string;
  readonly sessionId: string | null;
  readonly tenantId: string | null;
  readonly grants: readonly SnapshotGrant[];
  readonly entitlements: readonly string[];
  readonly publishedOperations: readonly string[];
  readonly elevation: ServerElevation | null;
  readonly takenAt: Date;
}

export interface OperationRequest {
  operationId: string;
  capability: string;
  /**
   * The tenant the caller CLAIMS for this operation. Pass the snapshot's own
   * tenant here (never an empty placeholder) so a tenantless request fails
   * closed with NO_TENANT; null means the operation is tenant-agnostic.
   */
  tenantId: string | null;
  organizationId: string;
  resourceId?: string | null;
  entitlement?: string | null;
  requiresElevation?: boolean;
}

export type AuthorityDenial =
  | 'OPERATION_NOT_PUBLISHED'
  | 'NO_TENANT'
  | 'TENANT_MISMATCH'
  | 'NO_LIVE_GRANT'
  | 'NOT_ENTITLED'
  | 'REAUTH_REQUIRED';

export interface AuthorityVerdict {
  allowed: boolean;
  denial?: AuthorityDenial;
  /** Proof that non-authority signals were not consulted. */
  ignoredSignals: (keyof NonAuthoritySignals)[];
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

/** Build the single immutable per-request snapshot (INV-AUTHZ-022). */
export function createAuthorizationSnapshot(input: {
  principalId: string;
  sessionId?: string | null;
  tenantId: string | null;
  grants: SnapshotGrant[];
  entitlements?: string[];
  publishedOperations?: string[];
  elevation?: ServerElevation | null;
  takenAt: Date;
}): AuthorizationSnapshot {
  return deepFreeze({
    principalId: input.principalId,
    sessionId: input.sessionId ?? null,
    tenantId: input.tenantId,
    grants: input.grants.filter((g) => !g.revoked).map((g) => ({ ...g })),
    entitlements: [...(input.entitlements ?? [])],
    publishedOperations: [...(input.publishedOperations ?? [])],
    elevation: input.elevation
      ? {
          ...input.elevation,
          issuedAt: new Date(input.elevation.issuedAt.getTime()),
          expiresAt: input.elevation.expiresAt
            ? new Date(input.elevation.expiresAt.getTime())
            : null,
        }
      : null,
    takenAt: new Date(input.takenAt.getTime()),
  });
}

function grantCovers(grant: SnapshotGrant, op: OperationRequest): boolean {
  if (grant.revoked) return false;
  if (grant.capability !== op.capability || grant.tenantId !== op.tenantId) {
    return false;
  }
  if (grant.scope === 'TENANT') return true;
  if (!present(grant.organizationId ?? null)) return false;
  if (grant.organizationId !== op.organizationId) return false;
  if (grant.scope === 'SCHOOL') return true;
  return present(op.resourceId ?? null) && grant.resourceId === op.resourceId;
}

const NON_AUTHORITY_KEYS: (keyof NonAuthoritySignals)[] = [
  'roleRank',
  'cachedRoles',
  'navigationVisible',
  'clientTenantId',
  'clientSchoolId',
  'localPresence',
  'tlsValid',
  'rlsWouldPass',
  'signedUrlValid',
  'authenticatedUser',
];

/** FR-008: authorize one operation from the snapshot only. */
export function authorityFromSnapshot(
  snapshot: AuthorizationSnapshot,
  operation: OperationRequest,
  now: Date,
  signals: NonAuthoritySignals = {},
): AuthorityVerdict {
  const ignoredSignals = NON_AUTHORITY_KEYS.filter(
    (k) => signals[k] !== undefined,
  );
  const deny = (denial: AuthorityDenial): AuthorityVerdict => ({
    allowed: false,
    denial,
    ignoredSignals,
  });
  if (!snapshot.publishedOperations.includes(operation.operationId)) {
    return deny('OPERATION_NOT_PUBLISHED');
  }
  if (!present(snapshot.tenantId)) return deny('NO_TENANT');
  if (snapshot.tenantId !== operation.tenantId) return deny('TENANT_MISMATCH');
  if (!snapshot.grants.some((g) => grantCovers(g, operation))) {
    return deny('NO_LIVE_GRANT');
  }
  if (
    present(operation.entitlement ?? null) &&
    !snapshot.entitlements.includes(operation.entitlement as string)
  ) {
    return deny('NOT_ENTITLED');
  }
  if (operation.requiresElevation) {
    const elevation = elevationValid(
      snapshot.elevation,
      now,
      snapshot.sessionId,
    );
    if (!elevation.valid) return deny('REAUTH_REQUIRED');
  }
  return { allowed: true, ignoredSignals };
}

// ------------------------------------------- FR-006 / FR-007 elevation

export type StepUpCode = 'REAUTH_REQUIRED' | 'MFA_REQUIRED';

export interface ElevationVerdict {
  valid: boolean;
  code?: StepUpCode;
  reason?:
    | 'NO_ELEVATION'
    | 'NO_SESSION'
    | 'SESSION_MISMATCH'
    | 'LOCAL_PRESENCE_IS_NOT_ELEVATION'
    | 'EXPIRED';
}

/**
 * FR-007: elevation is bound to the exact session and server time. A local
 * biometric is never elevation (FR-006: no accepted server-bound contract).
 */
export function elevationValid(
  elevation: ServerElevation | null | undefined,
  now: Date,
  sessionId: string | null | undefined,
): ElevationVerdict {
  const fail = (reason: ElevationVerdict['reason']): ElevationVerdict => ({
    valid: false,
    code: 'REAUTH_REQUIRED',
    reason,
  });
  if (!elevation) return fail('NO_ELEVATION');
  if (!present(sessionId ?? null)) return fail('NO_SESSION');
  if (elevation.sessionId !== sessionId) return fail('SESSION_MISMATCH');
  if (elevation.method === 'LOCAL_BIOMETRIC') {
    return fail('LOCAL_PRESENCE_IS_NOT_ELEVATION');
  }
  if (!elevation.expiresAt || elevation.expiresAt.getTime() <= now.getTime()) {
    return fail('EXPIRED');
  }
  return { valid: true };
}

/**
 * FR-006: the identity checks that must each be tested independently. The
 * matrix is the coverage contract; a missing item is a coverage gap, never a
 * pass.
 */
export const IDENTITY_CHECK_MATRIX = [
  'ISSUER',
  'AUDIENCE',
  'EXPIRY',
  'STATE_NONCE_PKCE',
  'REDIRECT_AND_LINKING',
  'ROTATION_AND_REPLAY',
  'IDENTITY_OPAQUE_RECOVERY',
  'SESSION_FIXATION',
  'CONCURRENT_REFRESH',
  'COMPROMISE',
  'CROSS_DEVICE_REVOCATION',
  'LOCAL_BIOMETRIC_IS_NOT_MFA',
] as const;
export type IdentityCheck = (typeof IDENTITY_CHECK_MATRIX)[number];

export function identityMatrixGaps(
  covered: Partial<Record<IdentityCheck, string>>,
): IdentityCheck[] {
  return IDENTITY_CHECK_MATRIX.filter((c) => !present(covered[c] ?? null));
}

// ------------------------------------------- FR-012 local presence

export type LocalPresenceResult =
  | 'SUCCESS'
  | 'CANCELLED'
  | 'FAILED'
  | 'LOCKED_OUT'
  | 'UNAVAILABLE'
  | 'UNENROLLED'
  | 'FACTOR_CHANGED';

export interface LocalPresenceConsequence {
  serverAuthority: false;
  serverMfa: false;
  serverElevation: false;
  providerAuthentication: false;
  liveAuthorization: false;
  telemetryPermission: false;
  /** Only SUCCESS may unlock already-sealed, still-valid local material. */
  unlockSealedLocalMaterial: boolean;
  /** FACTOR_CHANGED makes the sealed material unusable. */
  sealedMaterialUsable: boolean;
  fallback: 'NONE' | 'PROVIDER_BACKED_REAUTH';
}

/** FR-012: biometric/device auth proves local presence only. */
export function localPresenceGrantsNothing(
  result: LocalPresenceResult | null | undefined,
): LocalPresenceConsequence {
  const success = result === 'SUCCESS';
  return {
    serverAuthority: false,
    serverMfa: false,
    serverElevation: false,
    providerAuthentication: false,
    liveAuthorization: false,
    telemetryPermission: false,
    unlockSealedLocalMaterial: success,
    sealedMaterialUsable: result !== 'FACTOR_CHANGED',
    fallback: success ? 'NONE' : 'PROVIDER_BACKED_REAUTH',
  };
}

// ------------------------------------------- FR-013 / FR-014 native signals

export interface NativeSignals {
  rooted?: boolean;
  jailbroken?: boolean;
  emulator?: boolean;
  certificateChainValid?: boolean;
  wrongSigningOrChannel?: boolean;
  storeMetadataPresent?: boolean;
  updateRolledBack?: boolean;
  firstInstallOffline?: boolean;
  localUnsyncedData?: boolean;
}

export interface NativeSignalConsequence {
  serverAuthority: false;
  telemetryPermission: false;
  availability: false;
  automaticDenial: false;
  analyticsEvent: false;
  /** Fallible inputs passed to feature 81's approved risk rule, if any. */
  riskInputs: (keyof NativeSignals)[];
  /** Unsynced local data stays sealed and is never replayed as authority. */
  replayLocalDataAsAuthority: false;
  transportUsable: boolean;
}

/** FR-013/FR-014: no device or distribution signal manufactures authority. */
export function nativeSignalAuthority(
  signals: NativeSignals,
): NativeSignalConsequence {
  const riskInputs = (['rooted', 'jailbroken', 'emulator'] as const).filter(
    (k) => signals[k] === true,
  );
  return {
    serverAuthority: false,
    telemetryPermission: false,
    availability: false,
    automaticDenial: false,
    analyticsEvent: false,
    riskInputs,
    replayLocalDataAsAuthority: false,
    transportUsable: signals.certificateChainValid === true,
  };
}

/** FR-013: the named fallback/recovery assurance contract shape. */
export interface FallbackRecoveryContract {
  path: string;
  assurance: string;
  onlineBoundary: 'ONLINE_ONLY' | 'OFFLINE_READ_CACHED_ONLY';
  rateLimit: string;
  safeguarding: string;
  accessibility: string;
}

export function fallbackContractGaps(
  contract: Partial<FallbackRecoveryContract>,
): (keyof FallbackRecoveryContract)[] {
  const keys: (keyof FallbackRecoveryContract)[] = [
    'path',
    'assurance',
    'onlineBoundary',
    'rateLimit',
    'safeguarding',
    'accessibility',
  ];
  return keys.filter((k) => !present(contract[k] ?? null));
}

/** FR-014: the target-artifact matrix every native release must cover. */
export const NATIVE_TARGET_ARTIFACT_MATRIX = [
  'HOSTNAME_AND_CHAIN_VALID',
  'HOSTNAME_OR_CHAIN_INVALID',
  'TRUST_MATERIAL_EXPIRED_ROTATED_OR_COMPROMISED',
  'FIRST_INSTALL_OFFLINE',
  'STORE_OUTAGE',
  'BIOMETRIC_SUCCESS',
  'BIOMETRIC_UNAVAILABLE',
  'BIOMETRIC_UNENROLLED',
  'BIOMETRIC_LOCKED_OUT',
  'BIOMETRIC_CANCELLED',
  'BIOMETRIC_FAILED',
  'BIOMETRIC_FACTOR_CHANGED',
  'ROOT_FALSE_POSITIVE',
  'ROOT_FALSE_NEGATIVE',
  'WRONG_SIGNING_CHANNEL_OR_STORE_LINK',
  'UPDATE_ROLLBACK',
  'OLD_CLIENT_RETURN',
  'LOCAL_UNSYNCED_DATA',
  'EMERGENCY_RECOVERY',
] as const;

// ------------------------------------------- FR-011 support elevation

/** O-05-2: at most 60 minutes per elevation. */
export const SUPPORT_ELEVATION_MAX_MINUTES = 60;

export interface SupportElevation {
  operatorId: string;
  reason?: string | null;
  startedAt: Date;
  expiresAt: Date | null;
  endedAt?: Date | null;
}

export type SupportElevationDenial =
  | 'SUPPORT_ELEVATION_EXPIRY_MISSING'
  | 'SUPPORT_ELEVATION_EXPIRY_TOO_LONG'
  | 'SUPPORT_ELEVATION_REASON_MISSING'
  | 'SUPPORT_ELEVATION_ENDED'
  | 'SUPPORT_ELEVATION_EXPIRED';

export interface SupportElevationVerdict {
  valid: boolean;
  denial?: SupportElevationDenial;
  platformWildcard: false;
}

/** FR-011: mandatory expiry, reason, server time, never a wildcard. */
export function supportElevationValid(
  elevation: SupportElevation,
  now: Date,
  maxMinutes: number = SUPPORT_ELEVATION_MAX_MINUTES,
): SupportElevationVerdict {
  const deny = (denial: SupportElevationDenial): SupportElevationVerdict => ({
    valid: false,
    denial,
    platformWildcard: false,
  });
  if (!elevation.expiresAt) return deny('SUPPORT_ELEVATION_EXPIRY_MISSING');
  const cap = Math.min(maxMinutes, SUPPORT_ELEVATION_MAX_MINUTES) * 60_000;
  if (elevation.expiresAt.getTime() - elevation.startedAt.getTime() > cap) {
    return deny('SUPPORT_ELEVATION_EXPIRY_TOO_LONG');
  }
  if (elevation.expiresAt.getTime() <= elevation.startedAt.getTime()) {
    return deny('SUPPORT_ELEVATION_EXPIRY_MISSING');
  }
  if (!present(elevation.reason ?? null)) {
    return deny('SUPPORT_ELEVATION_REASON_MISSING');
  }
  if (elevation.endedAt) return deny('SUPPORT_ELEVATION_ENDED');
  if (elevation.expiresAt.getTime() <= now.getTime()) {
    return deny('SUPPORT_ELEVATION_EXPIRED');
  }
  return { valid: true, platformWildcard: false };
}

// ------------------------------------------- FR-010 provider callbacks

export interface ProviderCallbackContract {
  provider: string;
  operationId: string;
  /** Operation ids published in the active release manifest. */
  publishedOperations: readonly string[];
  maxClockSkewMs: number;
}

export interface ProviderCallbackRequest {
  operationId: string;
  /** Raw provider authentication (secret/signature) verified upstream. */
  rawAuthenticationVerified: boolean;
  inputValid: boolean;
  correlationKey?: string | null;
  /** Tenant derived from the exact correlation, never from the body. */
  correlatedTenantId?: string | null;
  idempotencyKey?: string | null;
  sentAt?: Date | null;
}

export type CallbackRejection =
  | 'CALLBACK_NOT_PUBLISHED'
  | 'CALLBACK_UNAUTHENTICATED'
  | 'CALLBACK_INPUT_INVALID'
  | 'CALLBACK_CORRELATION_MISSING'
  | 'CALLBACK_IDEMPOTENCY_MISSING'
  | 'CALLBACK_STALE';

export interface CallbackVerdict {
  satisfied: boolean;
  rejection?: CallbackRejection;
  publicFallback: false;
}

/** FR-010: every clause of the callback contract is its own check. */
export function callbackContractSatisfied(
  request: ProviderCallbackRequest,
  contract: ProviderCallbackContract,
  now: Date,
): CallbackVerdict {
  const reject = (rejection: CallbackRejection): CallbackVerdict => ({
    satisfied: false,
    rejection,
    publicFallback: false,
  });
  if (
    request.operationId !== contract.operationId ||
    !contract.publishedOperations.includes(request.operationId)
  ) {
    return reject('CALLBACK_NOT_PUBLISHED');
  }
  if (request.rawAuthenticationVerified !== true) {
    return reject('CALLBACK_UNAUTHENTICATED');
  }
  if (request.inputValid !== true) return reject('CALLBACK_INPUT_INVALID');
  if (
    !present(request.correlationKey ?? null) ||
    !present(request.correlatedTenantId ?? null)
  ) {
    return reject('CALLBACK_CORRELATION_MISSING');
  }
  if (!present(request.idempotencyKey ?? null)) {
    return reject('CALLBACK_IDEMPOTENCY_MISSING');
  }
  if (
    !request.sentAt ||
    Math.abs(now.getTime() - request.sentAt.getTime()) > contract.maxClockSkewMs
  ) {
    return reject('CALLBACK_STALE');
  }
  return { satisfied: true, publicFallback: false };
}
