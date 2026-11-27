/**
 * BPB-LMS-OFFLINE-EXPERIENCE D2 - policy-input boundary (non-activating).
 *
 * Pure verdict functions for bounded LMS offline delivery: the release
 * profile shape, preload authorization inputs (FR-001), the offline-quiz proof
 * gate and package rules (FR-002), the per-row global acceptance register
 * cells (FR-011) and the per-principal/per-device bounds (FR-012). The media,
 * transfer and print rules (FR-004, FR-005, FR-008) live in
 * graph-lms-offline-media-policy-helper.ts; the measurement, accessibility,
 * claim and boundary-case rules (FR-003, FR-006, FR-009, FR-010) in
 * graph-lms-offline-evidence-policy-helper.ts; SMS/USSD (FR-007) in
 * graph-lms-offline-channel-policy-helper.ts.
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * It enables no route and grants no authority by itself; the services in
 * backend/src/lms gather tenant- and school-scoped facts and ask for a verdict.
 *
 * Spec: features/feature-69-lms-offline-experience.md.
 */

import type { JourneyThresholds } from './graph-lms-offline-evidence-policy-helper';

// --------------------------------------------------------------- vocabulary

/** Closed operation ids this feature serves (none is admitted in release 1). */
export const LMS_OFFLINE_OPERATIONS = [
  'lms.offline.preload.authorize',
  'lms.offline.lease.renew',
  'lms.offline.lease.revoke',
  'lms.offline.quiz.package',
  'lms.media.representations.read',
  'lms.material.print',
  'lms.offline.transfer.reserve',
  'lms.channel.sms.assignment_notice',
  'lms.channel.ussd.grades',
  'release.lms.claims.read',
  // Legacy routes migrated onto the LMS offline authorization model
  // (feature 69 API Requirements). Release 1 admits none of them.
  'lms.offline.pack.list',
  'lms.offline.pack.create',
  'lms.offline.pack.download',
  'lms.pwa.install',
] as const;
export type LmsOfflineOperation = (typeof LMS_OFFLINE_OPERATIONS)[number];

/**
 * Data classes that are never cacheable (Data Ownership & Isolation). The
 * cacheable classes are not enumerated by the spec: a profile lists them.
 */
export const LMS_OFFLINE_PROTECTED_DATA_CLASSES = [
  'answer_key',
  'accommodation',
  'moderation',
  'safeguarding',
  'research',
] as const;

/** Proof receipts an offline quiz needs before it may leave the server (FR-002). */
export const OFFLINE_QUIZ_PROOF_KINDS = [
  'leakage_integrity_threat_model',
  'authoritative_timing',
  'bounded_attempt_package',
  'anti_replay',
  'crash_recovery',
  'clock_tamper',
  'reconciliation',
] as const;
export type OfflineQuizProofKind = (typeof OFFLINE_QUIZ_PROOF_KINDS)[number];

/** The network cohort named by the spec's NFR (Slow 4G or worse). */
export interface LmsOfflineCohort {
  readonly deviceModel: string;
  readonly maxDeviceRamMb: number;
  readonly networkProfile: string;
  readonly maxDownlinkKbps: number;
  readonly minRttMs: number;
}

export type LmsChannel = 'sms_assignment_notice' | 'ussd_grades';

/**
 * The LMS-offline projection of a release profile. Every value is a profile
 * value from measurement or an owner decision; none is a constant in code.
 */
export interface LmsOfflineProfile {
  readonly id: string;
  readonly enabledOperations: ReadonlySet<LmsOfflineOperation>;
  readonly cacheableDataClasses: readonly string[];
  readonly partitionByteBound: number | null;
  readonly maxLeaseSeconds: number | null;
  readonly offlineQuizProofKinds: readonly OfflineQuizProofKind[];
  readonly cohort: LmsOfflineCohort | null;
  /** Approved per-journey thresholds, frozen from measurement (OWNER-UX-001). */
  readonly journeyThresholds: Readonly<Record<string, JourneyThresholds>>;
  readonly singleRequestEnvelopeBytes: number | null;
  readonly printPolicyRef: string | null;
  readonly printPolicyCoversPrivateData: boolean;
  readonly channelProviders: Readonly<Record<LmsChannel, string | null>>;
}

/**
 * FIRST_SCHOOL_PORTAL_V1 lists none of this feature's rows (Release Status):
 * the portal is online-only (LB-18), no provider is enabled
 * (OWNER-PROVIDER-001) and no threshold is approved (OWNER-UX-001).
 */
export const FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE: LmsOfflineProfile = {
  id: 'FIRST_SCHOOL_PORTAL_V1',
  enabledOperations: new Set<LmsOfflineOperation>(),
  cacheableDataClasses: [],
  partitionByteBound: null,
  maxLeaseSeconds: null,
  offlineQuizProofKinds: [],
  cohort: null,
  journeyThresholds: {},
  singleRequestEnvelopeBytes: null,
  printPolicyRef: null,
  printPolicyCoversPrivateData: false,
  channelProviders: { sms_assignment_notice: null, ussd_grades: null },
};

// ---------------------------------------------------------------- FR-001

export type PreloadRefusal =
  | 'bound_missing'
  | 'expiry_missing'
  | 'custody_key_missing'
  | 'data_class_unclassified'
  | 'data_class_protected'
  | 'integrity_missing'
  | 'revocation_rule_missing'
  | 'recovery_rule_missing'
  | 'expiry_out_of_policy'
  | 'projection_exceeds_bound'
  | 'partition_bound_exceeded'
  | 'resource_version_stale'
  | 'scope_mismatch';

/** What the client declares; any absent value refuses the preload. */
export interface PreloadDeclaration {
  readonly byteBound?: number | null;
  readonly itemBound?: number | null;
  readonly expiresAt?: Date | null;
  readonly custodyKeyRef?: string | null;
  readonly dataClass?: string | null;
  readonly integrityHash?: string | null;
  readonly revocationRuleRef?: string | null;
  readonly recoveryRuleRef?: string | null;
}

const present = (v: string | null | undefined): boolean =>
  typeof v === 'string' && v.trim() !== '';
const positive = (v: number | null | undefined): boolean =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * The first missing declared input, checked before any domain read so a
 * refusal never depends on (or reveals) the resource.
 */
export function preloadDeclarationRefusal(
  d: PreloadDeclaration,
): PreloadRefusal | null {
  if (!positive(d.byteBound) || !positive(d.itemBound)) return 'bound_missing';
  if (!(d.expiresAt instanceof Date) || Number.isNaN(d.expiresAt.getTime()))
    return 'expiry_missing';
  if (!present(d.custodyKeyRef)) return 'custody_key_missing';
  if (!present(d.dataClass)) return 'data_class_unclassified';
  if (!present(d.integrityHash)) return 'integrity_missing';
  if (!present(d.revocationRuleRef)) return 'revocation_rule_missing';
  if (!present(d.recoveryRuleRef)) return 'recovery_rule_missing';
  return null;
}

/** Server-gathered facts about the exact projection and partition. */
export interface PreloadScopeFacts {
  readonly principalMatches: boolean;
  readonly tenantMatches: boolean;
  readonly schoolMatches: boolean;
  readonly resourceFound: boolean;
  readonly resourceVersionCurrent: boolean;
  readonly projectionBytes: number | null;
  readonly projectionItems: number;
  readonly activePartitionBytes: number;
  readonly now: Date;
}

/**
 * The verdict on a complete declaration (FR-001, FR-012). A wrong principal,
 * tenant, school or resource refuses as scope_mismatch (404 at the edge, no
 * existence leak); only the exact bounded permitted projection passes.
 */
export function preloadScopeRefusal(
  d: Required<PreloadDeclaration>,
  facts: PreloadScopeFacts,
  profile: LmsOfflineProfile,
): PreloadRefusal | null {
  if (
    !facts.principalMatches ||
    !facts.tenantMatches ||
    !facts.schoolMatches ||
    !facts.resourceFound
  ) {
    return 'scope_mismatch';
  }
  const dataClass = String(d.dataClass);
  if (
    (LMS_OFFLINE_PROTECTED_DATA_CLASSES as readonly string[]).includes(
      dataClass,
    )
  )
    return 'data_class_protected';
  if (!profile.cacheableDataClasses.includes(dataClass))
    return 'data_class_unclassified';
  if (!facts.resourceVersionCurrent) return 'resource_version_stale';
  const expiry = (d.expiresAt as Date).getTime();
  if (
    profile.maxLeaseSeconds === null ||
    expiry <= facts.now.getTime() ||
    expiry > facts.now.getTime() + profile.maxLeaseSeconds * 1000
  ) {
    return 'expiry_out_of_policy';
  }
  if (
    facts.projectionBytes === null ||
    facts.projectionBytes > Number(d.byteBound) ||
    facts.projectionItems > Number(d.itemBound)
  ) {
    return 'projection_exceeds_bound';
  }
  return partitionBytesRefusal(
    facts.activePartitionBytes,
    Number(d.byteBound),
    profile.partitionByteBound,
  );
}

// ---------------------------------------------------------------- FR-012

/**
 * Provisional LB-34 planning values (decided 2026-10-09): 10 preload or
 * package requests and 30 lease renewals per principal per hour, on top of
 * the global tiers. The same limits apply per registered device.
 */
export const LMS_OFFLINE_RATE_LIMITS = {
  preload: { limit: 10, ttlMs: 60 * 60 * 1000 },
  renew: { limit: 30, ttlMs: 60 * 60 * 1000 },
} as const;
export type LmsOfflineRateBucket = keyof typeof LMS_OFFLINE_RATE_LIMITS;

/** The sum of authorized bytes per principal and device never exceeds the bound. */
export function partitionBytesRefusal(
  activeBytes: number,
  requestedBytes: number,
  partitionBound: number | null,
): 'partition_bound_exceeded' | null {
  if (partitionBound === null) return 'partition_bound_exceeded';
  return activeBytes + requestedBytes > partitionBound
    ? 'partition_bound_exceeded'
    : null;
}

/** Lease states are decided on server instants only; a device clock never extends one. */
export type LeaseState = 'active' | 'expired' | 'revoked' | 'superseded';

export function leaseState(
  lease: {
    expiresAt: Date;
    revokedAt: Date | null;
    supersededAt: Date | null;
  },
  serverNow: Date,
): LeaseState {
  if (lease.revokedAt) return 'revoked';
  if (lease.supersededAt) return 'superseded';
  return lease.expiresAt.getTime() <= serverNow.getTime()
    ? 'expired'
    : 'active';
}

/** A renewed lease never runs past the profile's maximum from server now. */
export function renewedLeaseExpiry(
  serverNow: Date,
  profile: LmsOfflineProfile,
): Date | null {
  if (profile.maxLeaseSeconds === null) return null;
  return new Date(serverNow.getTime() + profile.maxLeaseSeconds * 1000);
}

// ---------------------------------------------------------------- FR-002

export type OfflineQuizVerdict =
  | { readonly available: true }
  | {
      readonly available: false;
      readonly missing: readonly OfflineQuizProofKind[];
      readonly recovery: 'continue_online_when_connected';
    };

/**
 * An offline quiz is available only when the profile lists every proof kind
 * AND a retained receipt exists for each. A row never enables a kind the
 * profile does not list; no rows means unavailable.
 */
export function offlineQuizVerdict(
  profile: LmsOfflineProfile,
  recordedKinds: readonly string[],
): OfflineQuizVerdict {
  const missing = OFFLINE_QUIZ_PROOF_KINDS.filter(
    (kind) =>
      !profile.offlineQuizProofKinds.includes(kind) ||
      !recordedKinds.includes(kind),
  );
  return missing.length === 0
    ? { available: true }
    : { available: false, missing, recovery: 'continue_online_when_connected' };
}

/** Field names of the answer-key partition that never leave the server. */
export const QUIZ_PROTECTED_FIELD_NAMES = [
  'answer_key',
  'correct_answer',
  'correct_answers',
  'correct_option_ids',
  'scoring_key',
  'accommodations',
] as const;

/**
 * True when a payload serializes a protected field name or the seeded canary
 * value anywhere (SC-004). The package is then contained, never served.
 */
export function containsProtectedQuizData(
  payload: unknown,
  canary?: string,
): boolean {
  const seen = new Set<unknown>();
  const walk = (node: unknown): boolean => {
    if (typeof node === 'string') return !!canary && node.includes(canary);
    if (node === null || typeof node !== 'object' || seen.has(node))
      return false;
    seen.add(node);
    if (Array.isArray(node)) return node.some(walk);
    return Object.entries(node as Record<string, unknown>).some(
      ([key, value]) =>
        (QUIZ_PROTECTED_FIELD_NAMES as readonly string[]).includes(key) ||
        walk(value),
    );
  };
  return walk(payload);
}

/**
 * Authoritative remaining time: server deadline minus server now. A
 * disconnection or a device clock never pauses or extends it.
 */
export function authoritativeRemainingMs(
  deadline: Date,
  serverNow: Date,
): number {
  return Math.max(0, deadline.getTime() - serverNow.getTime());
}

/**
 * Reconciles a saved answer by server receipt time. Work received after the
 * deadline is preserved for review, never discarded and never labelled
 * misconduct; the client timestamp is ignored.
 */
export function reconcileAnswerTiming(
  deadline: Date,
  serverReceivedAt: Date,
): 'within_deadline' | 'after_deadline_preserved' {
  return serverReceivedAt.getTime() <= deadline.getTime()
    ? 'within_deadline'
    : 'after_deadline_preserved';
}

// ---------------------------------------------------------------- FR-011

/** The ten owned rows; each carries register cells BP_GLOBAL_AC_001..013. */
export const LMS_OFFLINE_REGISTER_ROWS = [
  'BP-BLUEPRINT-0672-001',
  'BP-BLUEPRINT-0675-001',
  'BP-BLUEPRINT-0676-001',
  'BP-BLUEPRINT-0677-001',
  'BP-BLUEPRINT-0678-001',
  'BP-BLUEPRINT-0679-001',
  'BP-BLUEPRINT-0680-001',
  'BP-BLUEPRINT-0681-001',
  'BP-BLUEPRINT-0682-001',
  'BP-BLUEPRINT-0683-001',
] as const;

export type GlobalAcCell = 'APPLIES' | 'PENDING' | `N/A:${string}`;

/** The generated register state: 001..012 PENDING, 013 APPLIES. */
export function registerCells(): Readonly<Record<string, GlobalAcCell>> {
  const cells: Record<string, GlobalAcCell> = {};
  for (let n = 1; n <= 13; n += 1) {
    cells[`BP_GLOBAL_AC_${String(n).padStart(3, '0')}`] =
      n === 13 ? 'APPLIES' : 'PENDING';
  }
  return cells;
}

/**
 * Cells that block activation: PENDING, or an N/A without a decision-receipt
 * reference. N/A is never inferred from a feature being disabled.
 */
export function activationBlockers(
  cells: Readonly<Record<string, GlobalAcCell>>,
): string[] {
  return Object.entries(cells)
    .filter(
      ([, value]) =>
        value === 'PENDING' ||
        (value.startsWith('N/A:') && value.slice(4).trim() === ''),
    )
    .map(([key]) => key);
}
