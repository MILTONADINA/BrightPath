/**
 * BPB-SECURITY-OPERATIONS-INCIDENTS D2 - pure policy boundary (non-activating).
 *
 * Verdict functions for feature 81: per-operation retry declarations and
 * effect reconciliation (FR-001), recovery rehearsal receipts (FR-002),
 * untrusted device-risk signals (FR-004..FR-006), scan results that cannot go
 * green on nothing (FR-007), the exact-artifact release security verdict
 * (FR-008) and the privacy/security incident lifecycle, tracked items,
 * jurisdiction-driven deadlines and least-privilege access (FR-009..FR-013).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. It enables no route and grants no authority by itself.
 *
 * Numbers that are OWNER or COUNSEL decisions never live here: RTO/RPO targets
 * (OWNER-OPS-001-TARGETS), notification deadlines, thresholds and recipients
 * (LB-08) all arrive as caller inputs; a missing input yields UNAVAILABLE or
 * UNDECIDED, never a default. The only constants are the evidence-freshness
 * rules the spec states as rules (OPS-BACKUP-002: heartbeat <= 26 h, restore
 * receipt <= 35 days, claimable RTO = measured drill value + 50 percent).
 *
 * Spec: features/feature-81-security-operations-incidents.md.
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** OPS-BACKUP-002: heartbeat older than this is red. */
export const BACKUP_HEARTBEAT_MAX_AGE_MS = 26 * HOUR_MS;
/** OPS-BACKUP-002 / SC-002: a restore receipt older than this is unavailable. */
export const RESTORE_RECEIPT_MAX_AGE_MS = 35 * DAY_MS;
/** OWNER-OPS-001-TARGETS: claimable RTO is the measured drill value + 50 %. */
export const CLAIMABLE_RTO_FACTOR = 1.5;

// ===================================================================== FR-001

export type EffectClass =
  'READ' | 'IDEMPOTENT_INTERNAL' | 'NON_IDEMPOTENT_EXTERNAL';

export interface OperationRetryDeclaration {
  operationId: string;
  effectClass: EffectClass;
  maxAttempts: number;
  /**
   * BrightPath-side timeout. null declares that no BrightPath-side timeout is
   * enforced today (the provider SDK default applies); it is a declaration,
   * never an implied default number.
   */
  timeoutMs: number | null;
  /** null declares that no circuit breaker exists for the operation. */
  circuit: { failureThreshold: number; openMs: number } | null;
  disabled: boolean;
}

export type AttemptOutcome =
  /** The request provably never left BrightPath. */
  | 'REJECTED_BEFORE_SEND'
  /** The provider answered with a retryable error and did not act. */
  | 'TRANSIENT_ERROR'
  /** No answer within the timeout: the provider MAY have acted. */
  | 'TIMEOUT'
  | 'PROVIDER_ACCEPTED';

export type RetryDecision =
  | { decision: 'RETRY'; reason: 'retryable' }
  | {
      decision: 'DO_NOT_RETRY';
      reason:
        | 'attempts_exhausted'
        | 'circuit_open'
        | 'completed'
        | 'possibly_completed_effect';
    }
  | { decision: 'MARK_INDETERMINATE'; reason: 'possibly_completed_effect' }
  | { decision: 'DISABLED'; reason: 'operation_disabled' }
  | { decision: 'UNDECLARED'; reason: 'no_declared_policy' };

export interface RetryInput {
  declaration: OperationRetryDeclaration | null | undefined;
  attempt: number;
  lastOutcome: AttemptOutcome;
  circuitOpen: boolean;
}

/**
 * FR-001: retry behaviour is declared per operation. An undeclared operation
 * is never retried; a timeout on a non-idempotent external effect becomes
 * INDETERMINATE instead of being repeated (INV-CONC-014).
 */
export function classifyRetry(op: RetryInput): RetryDecision {
  const d = op.declaration;
  if (!d) return { decision: 'UNDECLARED', reason: 'no_declared_policy' };
  if (d.disabled) return { decision: 'DISABLED', reason: 'operation_disabled' };
  if (op.lastOutcome === 'PROVIDER_ACCEPTED') {
    return { decision: 'DO_NOT_RETRY', reason: 'completed' };
  }
  if (d.effectClass === 'NON_IDEMPOTENT_EXTERNAL') {
    if (op.lastOutcome === 'TIMEOUT') {
      return {
        decision: 'MARK_INDETERMINATE',
        reason: 'possibly_completed_effect',
      };
    }
    if (op.lastOutcome !== 'REJECTED_BEFORE_SEND') {
      return { decision: 'DO_NOT_RETRY', reason: 'possibly_completed_effect' };
    }
  }
  if (op.circuitOpen)
    return { decision: 'DO_NOT_RETRY', reason: 'circuit_open' };
  if (op.attempt >= d.maxAttempts) {
    return { decision: 'DO_NOT_RETRY', reason: 'attempts_exhausted' };
  }
  return { decision: 'RETRY', reason: 'retryable' };
}

export type EffectState =
  'PENDING' | 'COMMITTED' | 'INDETERMINATE' | 'RECONCILED';

export interface ProviderEffectRecord {
  idempotencyKey: string;
  providerReference: string;
  status: 'SUCCEEDED' | 'FAILED';
}

export interface EffectTimeline {
  operationId: string;
  idempotencyKey: string;
  localState: EffectState;
  /** null = the provider could not be queried (outage). */
  providerRecords: readonly ProviderEffectRecord[] | null;
}

export interface EffectReconciliation {
  operationId: string;
  idempotencyKey: string;
  state: EffectState;
  action: 'NONE' | 'MATCHED' | 'AWAIT_PROVIDER' | 'MANUAL_REPAIR';
  providerOutcome: 'EFFECTED' | 'NOT_EFFECTED' | 'UNKNOWN';
  providerReference: string | null;
  /** Reconciliation never re-sends a provider effect. */
  reissue: false;
}

/**
 * FR-001 / US-81.1: reconcile an effect against its ORIGINAL idempotency
 * identity. Provider records under any other key are ignored; more than one
 * succeeded record for the same key is a manual-repair case.
 */
export function reconcileEffect(t: EffectTimeline): EffectReconciliation {
  const base = {
    operationId: t.operationId,
    idempotencyKey: t.idempotencyKey,
    reissue: false as const,
  };
  if (t.localState === 'RECONCILED' || t.localState === 'COMMITTED') {
    return {
      ...base,
      state: t.localState,
      action: 'NONE',
      providerOutcome: t.localState === 'COMMITTED' ? 'EFFECTED' : 'UNKNOWN',
      providerReference: null,
    };
  }
  if (t.providerRecords === null) {
    return {
      ...base,
      state: 'INDETERMINATE',
      action: 'AWAIT_PROVIDER',
      providerOutcome: 'UNKNOWN',
      providerReference: null,
    };
  }
  const own = t.providerRecords.filter(
    (r) => r.idempotencyKey === t.idempotencyKey,
  );
  const succeeded = own.filter((r) => r.status === 'SUCCEEDED');
  if (succeeded.length > 1) {
    return {
      ...base,
      state: 'INDETERMINATE',
      action: 'MANUAL_REPAIR',
      providerOutcome: 'EFFECTED',
      providerReference: null,
    };
  }
  if (succeeded.length === 1) {
    return {
      ...base,
      state: 'RECONCILED',
      action: 'MATCHED',
      providerOutcome: 'EFFECTED',
      providerReference: succeeded[0].providerReference,
    };
  }
  if (own.length > 0) {
    return {
      ...base,
      state: 'RECONCILED',
      action: 'MATCHED',
      providerOutcome: 'NOT_EFFECTED',
      providerReference: own[0].providerReference,
    };
  }
  // The provider has no record of the key. Absence is not proof of
  // non-effect within the provider's own visibility window, so a human
  // decides; nothing is re-sent automatically.
  return {
    ...base,
    state: 'INDETERMINATE',
    action: 'MANUAL_REPAIR',
    providerOutcome: 'UNKNOWN',
    providerReference: null,
  };
}

/**
 * Edge case: a restore target snapshot predates committed effects. Every
 * effect committed after the snapshot instant is listed for reconciliation;
 * restoring over it is reported, never silent.
 */
export function effectsRestoredOver<
  T extends { idempotencyKey: string; committedAt: Date },
>(snapshotAt: Date, effects: readonly T[]): T[] {
  return effects.filter((e) => e.committedAt.getTime() > snapshotAt.getTime());
}

// ===================================================================== FR-002

export const RECOVERY_CLASSES = [
  'BACKUP_RESTORE',
  'MIGRATION',
  'MIXED_VERSION',
  'FEATURE_DISABLE',
  'PROVIDER_OUTAGE',
  'REGIONAL_DEPENDENCY_FAILURE',
  'MANUAL_OPERATION',
] as const;
export type RecoveryClass = (typeof RECOVERY_CLASSES)[number];

export interface RecoveryRehearsalReceipt {
  artifactDigest: string;
  recoveryClass: RecoveryClass;
  scenario: string;
  /** Instant of the simulated failure (start of the outage clock). */
  failureAt: Date;
  /** Latest instant whose data survived the recovery. */
  lastRecoverablePointAt: Date;
  /** Instant service was verified restored. */
  serviceRestoredAt: Date;
  /** Instant the receipt was recorded. */
  recordedAt: Date;
  effectsReconciled: number;
  effectsReissued: number;
  evidenceRef: string;
  /** Whether the run used a real artifact (not a synthetic fixture). */
  realArtifact: boolean;
  signalRef: string | null;
  runbookRef: string | null;
}

/** Owner-decided targets, passed in; null means not decided (no default). */
export interface RecoveryTargets {
  rtoSeconds: number | null;
  rpoSeconds: number | null;
}

export type RecoveryRefusal =
  | 'missing_receipt'
  | 'stale_receipt'
  | 'missing_artifact_digest'
  | 'artifact_mismatch'
  | 'synthetic_artifact'
  | 'missing_evidence'
  | 'missing_signal'
  | 'missing_runbook'
  | 'inconsistent_instants'
  | 'reissued_effect'
  | 'heartbeat_red'
  | 'targets_undecided'
  | 'rto_exceeded'
  | 'rpo_exceeded';

export interface RecoveryRehearsalVerdict {
  verdict: 'MET' | 'MISSED' | 'UNAVAILABLE';
  measuredRtoSeconds: number | null;
  measuredRpoSeconds: number | null;
  /** Measured RTO + 50 %, the only RTO figure that may be claimed. */
  claimableRtoSeconds: number | null;
  /** True only when the OPS-BACKUP-002 conditions hold and the verdict is MET. */
  claimable: boolean;
  reasons: RecoveryRefusal[];
}

/** FR-002 / SC-002: judge one rehearsal receipt for the exact artifact. */
export function evaluateRecoveryRehearsal(
  receipt: RecoveryRehearsalReceipt | null | undefined,
  targets: RecoveryTargets,
  context: { artifactDigest: string; now: Date; heartbeatAt: Date | null },
): RecoveryRehearsalVerdict {
  const unavailable = (
    reasons: RecoveryRefusal[],
    rto: number | null = null,
    rpo: number | null = null,
  ): RecoveryRehearsalVerdict => ({
    verdict: 'UNAVAILABLE',
    measuredRtoSeconds: rto,
    measuredRpoSeconds: rpo,
    claimableRtoSeconds: rto === null ? null : rto * CLAIMABLE_RTO_FACTOR,
    claimable: false,
    reasons,
  });
  if (!receipt) return unavailable(['missing_receipt']);
  const reasons: RecoveryRefusal[] = [];
  if (!receipt.artifactDigest) reasons.push('missing_artifact_digest');
  else if (receipt.artifactDigest !== context.artifactDigest) {
    reasons.push('artifact_mismatch');
  }
  if (!receipt.realArtifact) reasons.push('synthetic_artifact');
  if (!receipt.evidenceRef) reasons.push('missing_evidence');
  if (!receipt.signalRef) reasons.push('missing_signal');
  if (!receipt.runbookRef) reasons.push('missing_runbook');
  if (
    context.now.getTime() - receipt.recordedAt.getTime() >
    RESTORE_RECEIPT_MAX_AGE_MS
  ) {
    reasons.push('stale_receipt');
  }
  const rtoMs =
    receipt.serviceRestoredAt.getTime() - receipt.failureAt.getTime();
  const rpoMs =
    receipt.failureAt.getTime() - receipt.lastRecoverablePointAt.getTime();
  if (rtoMs < 0 || rpoMs < 0) reasons.push('inconsistent_instants');
  if (reasons.length > 0) return unavailable(reasons);

  const rto = rtoMs / 1000;
  const rpo = rpoMs / 1000;
  if (targets.rtoSeconds === null || targets.rpoSeconds === null) {
    return unavailable(['targets_undecided'], rto, rpo);
  }
  const missed: RecoveryRefusal[] = [];
  if (receipt.effectsReissued > 0) missed.push('reissued_effect');
  if (rto * CLAIMABLE_RTO_FACTOR > targets.rtoSeconds)
    missed.push('rto_exceeded');
  if (rpo > targets.rpoSeconds) missed.push('rpo_exceeded');
  const heartbeatGreen =
    context.heartbeatAt !== null &&
    context.now.getTime() - context.heartbeatAt.getTime() <=
      BACKUP_HEARTBEAT_MAX_AGE_MS;
  const reasonsOut = heartbeatGreen
    ? missed
    : [...missed, 'heartbeat_red' as const];
  return {
    verdict: missed.length > 0 ? 'MISSED' : 'MET',
    measuredRtoSeconds: rto,
    measuredRpoSeconds: rpo,
    claimableRtoSeconds: rto * CLAIMABLE_RTO_FACTOR,
    claimable: missed.length === 0 && heartbeatGreen,
    reasons: reasonsOut,
  };
}

// ============================================================= FR-004..006

/**
 * Field names that carry device-status claims. Matching is case-insensitive
 * on the normalised key (non-alphanumerics removed), so `os.rooted`,
 * `is_rooted`, `isJailbroken` and `debugMode` are all caught.
 */
export const DEVICE_STATUS_FIELD_PATTERNS: readonly RegExp[] = [
  /rooted/,
  /root(ed)?status/,
  /jailbr(o|ea)k/,
  /emulator/,
  /simulator/,
  // Exact debug-flag names only: Sentry's debug_meta and similar diagnostic
  // keys are truthful crash data, not device status, and must survive.
  /^(is)?debug(mode|enabled|build)?$/,
  /debuggable/,
  /debugmode/,
  /developermode/,
  /devicestatus/,
  /devicerisk/,
  /tamper/,
  /buildtype/,
];

const normaliseKey = (key: string) =>
  key.toLowerCase().replace(/[^a-z0-9]/g, '');

export function isDeviceStatusField(key: string): boolean {
  const k = normaliseKey(key);
  return DEVICE_STATUS_FIELD_PATTERNS.some((p) => p.test(k));
}

export interface DeviceRiskClaims {
  rooted?: unknown;
  jailbroken?: unknown;
  emulator?: unknown;
  debug?: unknown;
  /** Where the claim came from (header, body, SDK); never authority. */
  source?: string;
}

export interface DeviceRiskPolicy {
  policyId: string;
  policyVersion: string;
  /**
   * Opaque reference to the profile-defined response (SECURITY_SPEC 2.3:
   * each profile names the consuming operation and its degraded path). The
   * response vocabulary is not yet specified (open question), so this helper
   * records the reference and never turns it into a denial (FR-004).
   */
  responseRef: string;
  falsePositivePath: string;
  /** Accessible or offline-safe recovery that stays reachable (FR-005). */
  recovery: string;
}

export interface DeviceSignalVerdict {
  /** A client claim never creates or removes authority. */
  authorityEffect: 'NONE';
  deny: false;
  recoveryAvailable: true;
  /** Persisting or emitting a claim needs an approved field inventory. */
  persist: false;
  emit: false;
  response: {
    policyId: string;
    policyVersion: string;
    responseRef: string;
    falsePositivePath: string;
    recovery: string;
  } | null;
  policyRefusal: 'policy_incomplete' | null;
}

const claimPresent = (c: DeviceRiskClaims) =>
  c.rooted === true ||
  c.jailbroken === true ||
  c.emulator === true ||
  c.debug === true;

/**
 * FR-004 / FR-005: a client-asserted root/jailbreak/emulator/debug flag (or
 * "not rooted") is an untrusted input. It never grants privilege, never by
 * itself denies, and never strips recovery. A policy response applies only
 * when its authority, false-positive path and recovery are all recorded.
 */
export function evaluateDeviceSignal(
  claims: DeviceRiskClaims | null | undefined,
  policy: DeviceRiskPolicy | null | undefined,
): DeviceSignalVerdict {
  const verdict: DeviceSignalVerdict = {
    authorityEffect: 'NONE',
    deny: false,
    recoveryAvailable: true,
    persist: false,
    emit: false,
    response: null,
    policyRefusal: null,
  };
  if (!policy || !claims || !claimPresent(claims)) return verdict;
  const complete =
    !!policy.policyId &&
    !!policy.policyVersion &&
    !!policy.falsePositivePath &&
    !!policy.recovery &&
    !!policy.responseRef;
  if (!complete) return { ...verdict, policyRefusal: 'policy_incomplete' };
  return {
    ...verdict,
    response: {
      policyId: policy.policyId,
      policyVersion: policy.policyVersion,
      responseRef: policy.responseRef,
      falsePositivePath: policy.falsePositivePath,
      recovery: policy.recovery,
    },
  };
}

/**
 * FR-006: remove every device-status field from a payload bound for a log,
 * analytics or crash sink. `approvedInventory` is the feature-83 exact field
 * inventory; it is empty until that inventory is independently approved.
 */
export function scrubDeviceStatusFields<T>(
  payload: T,
  approvedInventory: ReadonlySet<string> = new Set(),
): T {
  const walk = (v: unknown, depth: number): unknown => {
    if (depth > 16 || v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => walk(x, depth + 1));
    // Only plain records are rebuilt; Errors, Dates and class instances keep
    // their identity (their fields are not enumerable payload keys).
    const proto: unknown = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (isDeviceStatusField(k) && !approvedInventory.has(k)) continue;
      out[k] = walk(x, depth + 1);
    }
    return out;
  };
  return walk(payload, 0) as T;
}

/** Canary detector: dotted paths of device-status fields still present. */
export function findDeviceStatusFields(
  payload: unknown,
  prefix = '',
): string[] {
  if (payload === null || typeof payload !== 'object') return [];
  const found: string[] = [];
  const entries = Array.isArray(payload)
    ? payload.map((x, i) => [String(i), x] as const)
    : Object.entries(payload as Record<string, unknown>);
  for (const [k, x] of entries) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (!Array.isArray(payload) && isDeviceStatusField(k)) found.push(path);
    found.push(...findDeviceStatusFields(x, path));
  }
  return found;
}

// ===================================================================== FR-007

export interface ScanTargetAllowlist {
  id: string;
  /** Exact non-production origins (scheme://host[:port]). */
  origins: readonly string[];
}

export interface SecurityScanResult {
  scanner: string;
  target: string | null | undefined;
  /** null = the exit status was not captured. */
  exitStatus: number | null;
  /** True when the run used `|| true`, `continue-on-error` or similar. */
  exitSuppressed: boolean;
  reportExists: boolean;
  reportBytes: number;
  /** null = the report could not be parsed. */
  parsedFindingCount: number | null;
  /** Targets the parsed report says were actually scanned. */
  scannedTargets: readonly string[];
  reportDigest: string | null;
  artifactDigest: string | null;
}

export type ScanRefusal =
  | 'missing_target'
  | 'invalid_target'
  | 'target_not_allowlisted'
  | 'exit_status_missing'
  | 'exit_suppressed'
  | 'nonzero_exit'
  | 'report_missing'
  | 'report_empty'
  | 'report_unparsed'
  | 'target_not_scanned'
  | 'report_digest_missing'
  | 'artifact_digest_missing';

export interface ScanVerdict {
  scanner: string;
  verdict: 'PASSED' | 'FAILED';
  allowlistId: string | null;
  findingCount: number | null;
  reportDigest: string | null;
  artifactDigest: string | null;
  reasons: ScanRefusal[];
}

const originOf = (url: string): string | null => {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin;
  } catch {
    return null;
  }
};

/**
 * FR-007 / US-81.3: a scan binds a real allowlisted target, a captured
 * unsuppressed exit status and a non-empty parsed result; anything else is
 * FAILED even when a report file exists.
 */
export function evaluateScanResult(
  result: SecurityScanResult,
  allowlist: ScanTargetAllowlist | null | undefined,
): ScanVerdict {
  const reasons: ScanRefusal[] = [];
  const target = typeof result.target === 'string' ? result.target.trim() : '';
  const origin = target ? originOf(target) : null;
  if (!target) reasons.push('missing_target');
  else if (!origin) reasons.push('invalid_target');
  else if (!allowlist || !allowlist.origins.includes(origin)) {
    reasons.push('target_not_allowlisted');
  }
  if (result.exitStatus === null) reasons.push('exit_status_missing');
  else if (result.exitStatus !== 0) reasons.push('nonzero_exit');
  if (result.exitSuppressed) reasons.push('exit_suppressed');
  if (!result.reportExists) reasons.push('report_missing');
  else if (result.reportBytes <= 0) reasons.push('report_empty');
  if (result.parsedFindingCount === null) reasons.push('report_unparsed');
  if (
    origin &&
    result.parsedFindingCount !== null &&
    !result.scannedTargets.some((t) => originOf(t) === origin)
  ) {
    reasons.push('target_not_scanned');
  }
  if (!result.reportDigest) reasons.push('report_digest_missing');
  if (!result.artifactDigest) reasons.push('artifact_digest_missing');
  return {
    scanner: result.scanner,
    verdict: reasons.length === 0 ? 'PASSED' : 'FAILED',
    allowlistId: allowlist?.id ?? null,
    findingCount: result.parsedFindingCount,
    reportDigest: result.reportDigest,
    artifactDigest: result.artifactDigest,
    reasons,
  };
}

// ===================================================================== FR-008

export interface ThreatDecision {
  decisionId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  /** Privacy decisions block exactly like threat decisions. */
  kind: 'THREAT' | 'PRIVACY';
  resolution: 'RESOLVED' | 'EXCEPTED' | 'UNRESOLVED';
}

export interface ThreatException {
  exceptionId: string;
  decisionId: string;
  artifactDigest: string;
  profileId: string;
  ownerRef: string | null;
  /** False when the owner left the organisation (edge case). */
  ownerActive: boolean;
  expiresAt: Date | null;
  recoveryProofRef: string | null;
}

export interface ReleaseSecurityInput {
  artifactDigest: string | null | undefined;
  profileId: string | null | undefined;
  decisions: readonly ThreatDecision[];
  exceptions: readonly ThreatException[];
  controls: readonly { controlId: string; mutationProofRef: string | null }[];
  signals: readonly { signalId: string; available: boolean }[];
  recoveryPaths: readonly {
    pathId: string;
    ownerRef: string | null;
    available: boolean;
  }[];
  scans: readonly ScanVerdict[];
  /**
   * The profile's required control, signal, recovery-path and scanner ids. A
   * required id with no record blocks: absence is never read as healthy, and
   * an empty requirement set itself blocks (nothing was declared).
   */
  required: {
    controlIds: readonly string[];
    signalIds: readonly string[];
    recoveryPathIds: readonly string[];
    scanners: readonly string[];
  };
  now: Date;
}

export type ReleaseBlockCode =
  | 'requirements_missing'
  | 'control_missing'
  | 'signal_missing'
  | 'recovery_path_missing'
  | 'artifact_digest_missing'
  | 'profile_missing'
  | 'decision_unresolved'
  | 'exception_missing'
  | 'exception_unowned'
  | 'exception_recovery_proof_missing'
  | 'exception_expired'
  | 'mutation_proof_missing'
  | 'signal_unavailable'
  | 'recovery_path_unavailable'
  | 'recovery_path_unowned'
  | 'scan_missing'
  | 'scan_failed'
  | 'scan_artifact_mismatch';

export interface ReleaseSecurityVerdict {
  artifactDigest: string | null;
  profileId: string | null;
  verdict: 'BLOCKED' | 'ELIGIBLE';
  reasons: { code: ReleaseBlockCode; ref: string }[];
}

/**
 * FR-008 / US-81.4: the exact artifact + profile is BLOCKED while any
 * critical decision is unresolved or excepted without a current, owned,
 * recovery-proven exception bound to that same digest and profile, any
 * control lacks mutation proof, or any signal / recovery path is missing.
 */
export function evaluateReleaseSecurity(
  input: ReleaseSecurityInput,
): ReleaseSecurityVerdict {
  const reasons: ReleaseSecurityVerdict['reasons'] = [];
  const digest = input.artifactDigest || null;
  const profile = input.profileId || null;
  if (!digest) reasons.push({ code: 'artifact_digest_missing', ref: '-' });
  if (!profile) reasons.push({ code: 'profile_missing', ref: '-' });
  const req = input.required;
  if (
    req.controlIds.length === 0 ||
    req.signalIds.length === 0 ||
    req.recoveryPathIds.length === 0 ||
    req.scanners.length === 0
  ) {
    reasons.push({ code: 'requirements_missing', ref: '-' });
  }
  const missing = (
    ids: readonly string[],
    have: readonly string[],
    code: ReleaseBlockCode,
  ) => {
    for (const id of ids)
      if (!have.includes(id)) reasons.push({ code, ref: id });
  };
  missing(
    req.controlIds,
    input.controls.map((c) => c.controlId),
    'control_missing',
  );
  missing(
    req.signalIds,
    input.signals.map((s) => s.signalId),
    'signal_missing',
  );
  missing(
    req.recoveryPathIds,
    input.recoveryPaths.map((p) => p.pathId),
    'recovery_path_missing',
  );
  missing(
    req.scanners,
    input.scans.map((s) => s.scanner),
    'scan_missing',
  );
  for (const d of input.decisions) {
    if (d.severity !== 'CRITICAL' || d.resolution === 'RESOLVED') continue;
    if (d.resolution === 'UNRESOLVED') {
      reasons.push({ code: 'decision_unresolved', ref: d.decisionId });
      continue;
    }
    const ex = input.exceptions.find(
      (e) =>
        e.decisionId === d.decisionId &&
        e.artifactDigest === digest &&
        e.profileId === profile,
    );
    if (!ex) {
      reasons.push({ code: 'exception_missing', ref: d.decisionId });
      continue;
    }
    if (!ex.ownerRef || !ex.ownerActive) {
      reasons.push({ code: 'exception_unowned', ref: ex.exceptionId });
    }
    if (!ex.recoveryProofRef) {
      reasons.push({
        code: 'exception_recovery_proof_missing',
        ref: ex.exceptionId,
      });
    }
    if (ex.expiresAt && ex.expiresAt.getTime() <= input.now.getTime()) {
      reasons.push({ code: 'exception_expired', ref: ex.exceptionId });
    }
  }
  for (const c of input.controls) {
    if (!c.mutationProofRef) {
      reasons.push({ code: 'mutation_proof_missing', ref: c.controlId });
    }
  }
  for (const s of input.signals) {
    if (!s.available)
      reasons.push({ code: 'signal_unavailable', ref: s.signalId });
  }
  for (const p of input.recoveryPaths) {
    if (!p.available) {
      reasons.push({ code: 'recovery_path_unavailable', ref: p.pathId });
    }
    if (!p.ownerRef)
      reasons.push({ code: 'recovery_path_unowned', ref: p.pathId });
  }
  for (const s of input.scans) {
    if (s.verdict !== 'PASSED')
      reasons.push({ code: 'scan_failed', ref: s.scanner });
    else if (s.artifactDigest !== digest) {
      reasons.push({ code: 'scan_artifact_mismatch', ref: s.scanner });
    }
  }
  return {
    artifactDigest: digest,
    profileId: profile,
    verdict: reasons.length === 0 ? 'ELIGIBLE' : 'BLOCKED',
    reasons,
  };
}

// ============================================================ FR-009..FR-013

export const INCIDENT_STATES = [
  'REPORTED',
  'TRIAGE',
  'CONTAINMENT',
  'EVIDENCE',
  'ASSESSMENT',
  'NOTIFICATION_DECISION',
  'NOTIFIED',
  'RECOVERY',
  'CORRECTION',
  'CLOSED',
] as const;
export type IncidentState = (typeof INCIDENT_STATES)[number];

/**
 * FR-012: every lifecycle phase of BP-PRIVACY-INCIDENT-001 is representable
 * as one of the distinct states above.
 */
export const INCIDENT_LIFECYCLE_PHASES: Readonly<
  Record<string, IncidentState>
> = {
  detect_intake: 'REPORTED',
  triage: 'TRIAGE',
  contain: 'CONTAINMENT',
  evidence_preserve: 'EVIDENCE',
  scope_impact_assess: 'ASSESSMENT',
  authority_deadline_decide: 'NOTIFICATION_DECISION',
  notify_where_required: 'NOTIFIED',
  remediate: 'RECOVERY',
  restore: 'RECOVERY',
  observe: 'RECOVERY',
  close_learn: 'CORRECTION',
};

export const TRACKED_ITEMS = [
  'clock_origin',
  'scope',
  'evidence_integrity',
  'threshold_deadline',
  'recipients_content',
  'provider_dependency',
  'recovery',
  'exercise',
] as const;
export type TrackedItem = (typeof TRACKED_ITEMS)[number];

export type TrackedItemStatus =
  'UNRESOLVED' | 'CHANGED' | 'RESOLVED' | 'LAWFULLY_EXCEPTED';

export interface NotificationDecision {
  /** Competent authority that owns the decision (never BrightPath). */
  authorityRef: string;
  jurisdictionProfileVersion: string;
  decision: 'NOTIFY' | 'NO_NOTIFICATION_REQUIRED';
  recipients: readonly string[];
  contentRef: string | null;
  decidedAt: Date;
}

export interface IncidentFacts {
  state: IncidentState;
  version: number;
  suspectedOrConfirmed: 'SUSPECTED' | 'CONFIRMED';
  /** The reported account has been verified against evidence. */
  accountVerified: boolean;
  scopeUncertain: boolean;
  items: Readonly<Record<TrackedItem, TrackedItemStatus>>;
  /** Exception references for LAWFULLY_EXCEPTED items. */
  itemExceptions?: Readonly<Partial<Record<TrackedItem, string>>>;
  notificationDecision: NotificationDecision | null;
}

const NEXT: Readonly<Record<IncidentState, readonly IncidentState[]>> = {
  REPORTED: ['TRIAGE'],
  TRIAGE: ['CONTAINMENT'],
  CONTAINMENT: ['EVIDENCE'],
  EVIDENCE: ['ASSESSMENT'],
  ASSESSMENT: ['NOTIFICATION_DECISION'],
  NOTIFICATION_DECISION: ['NOTIFIED', 'RECOVERY', 'ASSESSMENT'],
  NOTIFIED: ['RECOVERY', 'ASSESSMENT'],
  RECOVERY: ['CORRECTION', 'ASSESSMENT'],
  CORRECTION: ['CLOSED', 'ASSESSMENT'],
  CLOSED: [],
};

export type IncidentTransitionRefusal =
  | 'TRANSITION_NOT_ALLOWED'
  | 'STATE_CONFLICT'
  | 'ACCOUNT_UNVERIFIED'
  | 'AUTHORITY_DECISION_PENDING'
  | 'INCIDENT_NOT_CLOSABLE';

export interface IncidentTransitionVerdict {
  allowed: boolean;
  refusal: IncidentTransitionRefusal | null;
  unresolvedItems: TrackedItem[];
}

const isItemDone = (s: TrackedItemStatus, exceptionRef: string | undefined) =>
  s === 'RESOLVED' || (s === 'LAWFULLY_EXCEPTED' && !!exceptionRef);

/**
 * FR-010 / SC-007: the incident closes only when every tracked item is
 * resolved or lawfully excepted (with an exception reference); the refusal
 * names exactly the items that keep it open.
 */
export function incidentClosable(incident: IncidentFacts): {
  closable: boolean;
  unresolved: TrackedItem[];
} {
  const unresolved = TRACKED_ITEMS.filter(
    (k) => !isItemDone(incident.items[k], incident.itemExceptions?.[k]),
  );
  return { closable: unresolved.length === 0, unresolved };
}

/** FR-009: the distinct next states; skipping is never offered. */
export function nextIncidentStates(incident: IncidentFacts): IncidentState[] {
  return NEXT[incident.state].filter(
    (to) => evaluateIncidentTransition(incident, to, incident.version).allowed,
  );
}

/**
 * FR-009 / FR-011: one transition. Skips (including REPORTED -> NOTIFIED)
 * refuse with TRANSITION_NOT_ALLOWED; a stale baseVersion with STATE_CONFLICT;
 * NOTIFIED needs the competent authority's NOTIFY decision; CLOSED needs
 * every tracked item resolved.
 */
export function evaluateIncidentTransition(
  incident: IncidentFacts,
  to: IncidentState,
  baseVersion: number,
): IncidentTransitionVerdict {
  const refuse = (
    refusal: IncidentTransitionRefusal,
    unresolvedItems: TrackedItem[] = [],
  ): IncidentTransitionVerdict => ({
    allowed: false,
    refusal,
    unresolvedItems,
  });
  if (baseVersion !== incident.version) return refuse('STATE_CONFLICT');
  if (!NEXT[incident.state].includes(to))
    return refuse('TRANSITION_NOT_ALLOWED');
  if (to === 'NOTIFICATION_DECISION' && !incident.accountVerified) {
    return refuse('ACCOUNT_UNVERIFIED');
  }
  const d = incident.notificationDecision;
  if (to === 'NOTIFIED') {
    if (
      !d ||
      d.decision !== 'NOTIFY' ||
      !d.authorityRef ||
      d.recipients.length === 0 ||
      !d.contentRef
    ) {
      return refuse('AUTHORITY_DECISION_PENDING');
    }
  }
  if (to === 'RECOVERY' && incident.state === 'NOTIFICATION_DECISION') {
    if (!d || !d.authorityRef || d.decision !== 'NO_NOTIFICATION_REQUIRED') {
      return refuse('AUTHORITY_DECISION_PENDING');
    }
  }
  if (to === 'CLOSED') {
    const c = incidentClosable(incident);
    if (!c.closable) return refuse('INCIDENT_NOT_CLOSABLE', c.unresolved);
  }
  return { allowed: true, refusal: null, unresolvedItems: [] };
}

/** Counsel-supplied jurisdiction and data-class profile (LB-08). */
export interface JurisdictionPolicy {
  policyId: string;
  policyVersion: string;
  jurisdiction: string;
  dataClasses: readonly string[];
  /** Duration from the clock origin; supplied by counsel, never defaulted. */
  notifyWithinMinutes: number;
  /** Window before the deadline that reads APPROACHING. */
  approachingWindowMinutes: number;
  recipients: readonly string[];
}

export interface NotificationDeadline {
  /** `UNDECIDED` or `<policyId>@<policyVersion>`; never a number of hours. */
  basis: string;
  deadlineAt: Date | null;
  routeTo: 'COMPETENT_AUTHORITY';
  recipients: readonly string[];
  reason:
    | 'policy_applied'
    | 'no_jurisdiction_policy'
    | 'harm_uncertain'
    | 'clock_origin_unresolved'
    | 'data_class_not_covered';
}

/**
 * FR-011: deadline, recipients and content come only from the active
 * jurisdiction/data-class policy. Uncertain harm or a missing policy routes
 * the decision to the competent authority with basis UNDECIDED and no
 * invented deadline or recipient. Generic severity is not an input.
 */
export function resolveNotificationDeadline(input: {
  policy: JurisdictionPolicy | null | undefined;
  dataClass: string;
  harm: 'CONFIRMED' | 'UNCERTAIN' | 'UNLIKELY';
  clockOriginAt: Date | null;
}): NotificationDeadline {
  const undecided = (
    reason: NotificationDeadline['reason'],
  ): NotificationDeadline => ({
    basis: 'UNDECIDED',
    deadlineAt: null,
    routeTo: 'COMPETENT_AUTHORITY',
    recipients: [],
    reason,
  });
  const p = input.policy;
  if (!p) return undecided('no_jurisdiction_policy');
  if (!p.dataClasses.includes(input.dataClass)) {
    return undecided('data_class_not_covered');
  }
  if (input.harm === 'UNCERTAIN') return undecided('harm_uncertain');
  if (!input.clockOriginAt) return undecided('clock_origin_unresolved');
  return {
    basis: `${p.policyId}@${p.policyVersion}`,
    deadlineAt: new Date(
      input.clockOriginAt.getTime() + p.notifyWithinMinutes * 60 * 1000,
    ),
    routeTo: 'COMPETENT_AUTHORITY',
    recipients: [...p.recipients],
    reason: 'policy_applied',
  };
}

export type DeadlineState = 'UNDECIDED' | 'OPEN' | 'APPROACHING' | 'MISSED';

export function deadlineState(
  deadline: NotificationDeadline,
  approachingWindowMinutes: number | null,
  now: Date,
): DeadlineState {
  if (!deadline.deadlineAt) return 'UNDECIDED';
  const left = deadline.deadlineAt.getTime() - now.getTime();
  if (left <= 0) return 'MISSED';
  if (
    approachingWindowMinutes !== null &&
    left <= approachingWindowMinutes * 60 * 1000
  ) {
    return 'APPROACHING';
  }
  return 'OPEN';
}

export type IncidentAccessPurpose =
  'VIEW_INCIDENT' | 'HANDLE_INCIDENT' | 'READ_SCHOOL_CONTENT';

export interface IncidentAccessGrant {
  grantId: string;
  incidentId: string;
  granteeId: string;
  grantedBy: string;
  purposes: readonly IncidentAccessPurpose[];
  /** Exact scope for READ_SCHOOL_CONTENT; never a wildcard. */
  contentScope: { tenantId: string; organizationId: string } | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
}

export interface IncidentAccessVerdict {
  allowed: boolean;
  /** Denials are non-disclosing: the caller cannot learn the incident exists. */
  denial: 'NOT_FOUND' | null;
  audit: {
    actorId: string;
    incidentId: string;
    purpose: string;
    outcome: 'ALLOWED' | 'DENIED';
    grantId: string | null;
  };
}

/** FR-013: a grant is valid only when time-bounded and not self-issued. */
export function validateIncidentGrant(
  grant: Pick<
    IncidentAccessGrant,
    'granteeId' | 'grantedBy' | 'expiresAt' | 'purposes' | 'contentScope'
  >,
  now: Date,
): {
  valid: boolean;
  reason:
    'no_expiry' | 'expired' | 'self_grant' | 'content_scope_missing' | null;
} {
  if (!grant.expiresAt) return { valid: false, reason: 'no_expiry' };
  if (grant.expiresAt.getTime() <= now.getTime())
    return { valid: false, reason: 'expired' };
  if (grant.granteeId === grant.grantedBy)
    return { valid: false, reason: 'self_grant' };
  if (grant.purposes.includes('READ_SCHOOL_CONTENT') && !grant.contentScope) {
    return { valid: false, reason: 'content_scope_missing' };
  }
  return { valid: true, reason: null };
}

/**
 * FR-013 / US-81.6: incident access is least-privilege, time-bounded and
 * audited. Platform rank is not an input: only a live grant for this exact
 * incident and purpose (and, for school content, this exact scope) allows.
 */
export function evaluateIncidentAccess(input: {
  actorId: string;
  incidentId: string;
  purpose: IncidentAccessPurpose;
  resourceScope?: { tenantId: string; organizationId: string } | null;
  grants: readonly IncidentAccessGrant[];
  now: Date;
}): IncidentAccessVerdict {
  const live = input.grants.find(
    (g) =>
      g.incidentId === input.incidentId &&
      g.granteeId === input.actorId &&
      g.revokedAt === null &&
      validateIncidentGrant(g, input.now).valid &&
      g.purposes.includes(input.purpose) &&
      (input.purpose !== 'READ_SCHOOL_CONTENT' ||
        (!!input.resourceScope &&
          !!g.contentScope &&
          g.contentScope.tenantId === input.resourceScope.tenantId &&
          g.contentScope.organizationId ===
            input.resourceScope.organizationId)),
  );
  return {
    allowed: !!live,
    denial: live ? null : 'NOT_FOUND',
    audit: {
      actorId: input.actorId,
      incidentId: input.incidentId,
      purpose: input.purpose,
      outcome: live ? 'ALLOWED' : 'DENIED',
      grantId: live?.grantId ?? null,
    },
  };
}

export interface IncidentHandlerView {
  state: IncidentState;
  suspectedOrConfirmed: IncidentFacts['suspectedOrConfirmed'];
  scopeUncertain: boolean;
  deadlineBasis: string;
  deadlineState: DeadlineState;
  unresolvedItems: TrackedItem[];
  open: boolean;
}

/**
 * US-81.6 / FR-012: the handler view carries lifecycle facts only - no school
 * content - and keeps suspected/confirmed, unknown scope, deadline state and
 * every unresolved item visible.
 */
export function projectIncidentView(
  incident: IncidentFacts,
  deadline: NotificationDeadline,
  approachingWindowMinutes: number | null,
  now: Date,
): IncidentHandlerView {
  const { unresolved } = incidentClosable(incident);
  return {
    state: incident.state,
    suspectedOrConfirmed: incident.suspectedOrConfirmed,
    scopeUncertain: incident.scopeUncertain,
    deadlineBasis: deadline.basis,
    deadlineState: deadlineState(deadline, approachingWindowMinutes, now),
    unresolvedItems: unresolved,
    open: incident.state !== 'CLOSED',
  };
}
