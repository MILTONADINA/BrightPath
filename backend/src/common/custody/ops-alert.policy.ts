/**
 * Feature 26 FR-026 / US-26.8 (BP-OPS-READINESS-001) — operational alerts,
 * target-path header verification and exact-artifact readiness composition.
 *
 * 1. Alerts. Queue delay, provider outage and restore corruption (plus the
 *    US-26.8 indeterminate-payment and callback-authentication alerts) are
 *    built only from a closed per-kind allowlist of bounded, non-identifying
 *    fields. Anything else (emails, phones, IPs, tokens, tenant/school/
 *    principal ids, payloads) is dropped, never copied. Thresholds and owners
 *    come from the release profile; there are no default numbers.
 * 2. Headers. no-store, CSP, CORS and HSTS assumptions must be verified on
 *    the target path classes THROUGH VERCEL for the exact artifact. Hosting
 *    is deferred (owner, 2026-11-07), so no such receipt exists: the current
 *    receipt is recorded as absent and release-ready is denied.
 * 3. Readiness. A RESTORE receipt is derived only from a passing restore
 *    proof (a caller-supplied RESTORE receipt is ignored), and readiness
 *    additionally requires header proof and an owner for every alert kind.
 */
import {
  ReadinessDefinition,
  ReadinessLabel,
  ReleaseReceipt,
  readinessLabel,
  tlsOwnershipProved,
} from './release-readiness.policy';
import { isSpecificEvidence } from './compliance-claim.policy';
import {
  RESTORE_DEFECTS,
  RestoreDrillReceipt,
  RestoreProof,
  evaluateRestoreProof,
  restoreReleaseReceipt,
} from './restore-proof.policy';

// ---------------------------------------------------------------------------
// 1. Alerts
// ---------------------------------------------------------------------------

export const OPS_ALERT_KINDS = [
  'QUEUE_DELAY',
  'PROVIDER_OUTAGE',
  'RESTORE_CORRUPTION',
  'INDETERMINATE_PAYMENT',
  'CALLBACK_AUTH_FAILURE',
] as const;
export type OpsAlertKind = (typeof OPS_ALERT_KINDS)[number];

export const PROVIDER_CLASSES = [
  'PAYMENT',
  'SMS',
  'EMAIL',
  'PUSH',
  'STORAGE',
  'AUTH',
  'WHATSAPP',
] as const;
export const PROVIDER_ERROR_CLASSES = [
  'TIMEOUT',
  'HTTP_5XX',
  'AUTH_REJECTED',
  'UNREACHABLE',
  'RATE_LIMITED',
] as const;
export const CALLBACK_AUTH_REASONS = [
  'SIGNATURE_INVALID',
  'TIMESTAMP_STALE',
  'UNKNOWN_KEY',
  'REPLAYED',
] as const;
export const ALERT_ENVIRONMENTS = ['SANDBOX', 'PRODUCTION'] as const;

type FieldSpec =
  | { type: 'enum'; values: readonly string[] }
  | { type: 'int'; min: number; max: number }
  /** Closed-charset operational name (queue name); cannot hold PII or tokens. */
  | { type: 'name' };

const SECONDS_MAX = 7 * 24 * 3600;
const NAME = /^[a-z][a-z0-9_.-]{0,63}$/;

export const OPS_ALERT_FIELD_ALLOWLIST: Readonly<
  Record<OpsAlertKind, Readonly<Record<string, FieldSpec>>>
> = Object.freeze({
  QUEUE_DELAY: {
    queueName: { type: 'name' },
    delaySeconds: { type: 'int', min: 0, max: SECONDS_MAX },
    thresholdSeconds: { type: 'int', min: 1, max: SECONDS_MAX },
  },
  PROVIDER_OUTAGE: {
    providerClass: { type: 'enum', values: PROVIDER_CLASSES },
    errorClass: { type: 'enum', values: PROVIDER_ERROR_CLASSES },
    consecutiveFailures: { type: 'int', min: 0, max: 1_000_000 },
    thresholdFailures: { type: 'int', min: 1, max: 1_000_000 },
  },
  RESTORE_CORRUPTION: {
    defectClass: { type: 'enum', values: RESTORE_DEFECTS },
    defectCount: { type: 'int', min: 1, max: RESTORE_DEFECTS.length },
  },
  INDETERMINATE_PAYMENT: {
    providerClass: { type: 'enum', values: ['PAYMENT'] },
    environment: { type: 'enum', values: ALERT_ENVIRONMENTS },
    ageSeconds: { type: 'int', min: 0, max: SECONDS_MAX },
    thresholdSeconds: { type: 'int', min: 1, max: SECONDS_MAX },
  },
  CALLBACK_AUTH_FAILURE: {
    providerClass: { type: 'enum', values: PROVIDER_CLASSES },
    environment: { type: 'enum', values: ALERT_ENVIRONMENTS },
    reasonClass: { type: 'enum', values: CALLBACK_AUTH_REASONS },
  },
});

const SEVERITY: Readonly<Record<OpsAlertKind, 'PAGE' | 'TICKET'>> =
  Object.freeze({
    QUEUE_DELAY: 'PAGE',
    PROVIDER_OUTAGE: 'PAGE',
    RESTORE_CORRUPTION: 'PAGE',
    INDETERMINATE_PAYMENT: 'PAGE',
    CALLBACK_AUTH_FAILURE: 'PAGE',
  });

/** Owner per alert kind, set by the release profile (OWNER-OPS-001). */
export type AlertRouting = Partial<Record<OpsAlertKind, string>>;

export interface OpsAlert {
  kind: OpsAlertKind;
  severity: 'PAGE' | 'TICKET';
  /** Null when the profile routes no owner; readiness then fails. */
  owner: string | null;
  fields: Readonly<Record<string, string | number>>;
  /** How many supplied fields were dropped (not allowlisted or invalid). */
  droppedFieldCount: number;
}

function fieldValid(spec: FieldSpec, v: unknown): v is string | number {
  if (spec.type === 'enum')
    return typeof v === 'string' && spec.values.includes(v);
  if (spec.type === 'int')
    return (
      Number.isInteger(v) &&
      (v as number) >= spec.min &&
      (v as number) <= spec.max
    );
  return typeof v === 'string' && NAME.test(v);
}

/** Keep only allowlisted, valid, bounded fields; drop and count the rest. */
export function redactAlertFields(
  kind: OpsAlertKind,
  raw: Readonly<Record<string, unknown>>,
): { fields: Record<string, string | number>; droppedFieldCount: number } {
  const allow = OPS_ALERT_FIELD_ALLOWLIST[kind];
  const fields: Record<string, string | number> = {};
  let dropped = 0;
  for (const [k, v] of Object.entries(raw)) {
    const spec = Object.prototype.hasOwnProperty.call(allow, k)
      ? allow[k]
      : undefined;
    if (spec && fieldValid(spec, v)) fields[k] = v;
    else dropped += 1;
  }
  return { fields, droppedFieldCount: dropped };
}

export function buildOpsAlert(
  kind: OpsAlertKind,
  raw: Readonly<Record<string, unknown>>,
  routing: AlertRouting,
): OpsAlert {
  const { fields, droppedFieldCount } = redactAlertFields(kind, raw);
  const owner = routing[kind];
  return {
    kind,
    severity: SEVERITY[kind],
    owner: typeof owner === 'string' && owner.trim() !== '' ? owner : null,
    fields: Object.freeze(fields),
    droppedFieldCount,
  };
}

function requireThreshold(n: number): void {
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(
      'Alert threshold must be a positive integer from the release profile',
    );
  }
}

export function queueDelayAlert(
  queueName: string,
  oldestReadyAgeSeconds: number,
  thresholdSeconds: number,
  routing: AlertRouting,
): OpsAlert | null {
  requireThreshold(thresholdSeconds);
  if (!(oldestReadyAgeSeconds >= thresholdSeconds)) return null;
  return buildOpsAlert(
    'QUEUE_DELAY',
    {
      queueName,
      delaySeconds: Math.min(Math.trunc(oldestReadyAgeSeconds), SECONDS_MAX),
      thresholdSeconds,
    },
    routing,
  );
}

export function providerOutageAlert(
  providerClass: (typeof PROVIDER_CLASSES)[number],
  errorClass: (typeof PROVIDER_ERROR_CLASSES)[number],
  consecutiveFailures: number,
  thresholdFailures: number,
  routing: AlertRouting,
): OpsAlert | null {
  requireThreshold(thresholdFailures);
  if (!(consecutiveFailures >= thresholdFailures)) return null;
  return buildOpsAlert(
    'PROVIDER_OUTAGE',
    { providerClass, errorClass, consecutiveFailures, thresholdFailures },
    routing,
  );
}

/** A failing restore proof always raises a restore-corruption alert. */
export function restoreCorruptionAlert(
  proof: RestoreProof,
  routing: AlertRouting,
): OpsAlert | null {
  if (proof.passed) return null;
  return buildOpsAlert(
    'RESTORE_CORRUPTION',
    { defectClass: proof.defects[0], defectCount: proof.defects.length },
    routing,
  );
}

export function indeterminatePaymentAlert(
  environment: (typeof ALERT_ENVIRONMENTS)[number],
  ageSeconds: number,
  thresholdSeconds: number,
  routing: AlertRouting,
): OpsAlert | null {
  requireThreshold(thresholdSeconds);
  if (!(ageSeconds >= thresholdSeconds)) return null;
  return buildOpsAlert(
    'INDETERMINATE_PAYMENT',
    {
      providerClass: 'PAYMENT',
      environment,
      ageSeconds: Math.min(Math.trunc(ageSeconds), SECONDS_MAX),
      thresholdSeconds,
    },
    routing,
  );
}

export function callbackAuthFailureAlert(
  providerClass: (typeof PROVIDER_CLASSES)[number],
  reasonClass: (typeof CALLBACK_AUTH_REASONS)[number],
  environment: (typeof ALERT_ENVIRONMENTS)[number],
  routing: AlertRouting,
): OpsAlert {
  return buildOpsAlert(
    'CALLBACK_AUTH_FAILURE',
    { providerClass, reasonClass, environment },
    routing,
  );
}

/** Alert kinds the profile has not given an owner. */
export function unroutedAlertKinds(routing: AlertRouting): OpsAlertKind[] {
  return OPS_ALERT_KINDS.filter((k) => {
    const owner = routing[k];
    return !(typeof owner === 'string' && owner.trim() !== '');
  });
}

// ---------------------------------------------------------------------------
// 2. Target-path header verification (through Vercel)
// ---------------------------------------------------------------------------

export const TARGET_PATH_CLASSES = [
  'AUTHENTICATED_JSON',
  'ERROR',
  'REDIRECT',
  'STATIC',
  'DOWNLOAD',
] as const;
export type TargetPathClass = (typeof TARGET_PATH_CLASSES)[number];

/** Path classes whose responses must never be stored by any cache. */
const NO_STORE_CLASSES: readonly TargetPathClass[] = [
  'AUTHENTICATED_JSON',
  'ERROR',
  'REDIRECT',
  'DOWNLOAD',
];

export interface HeaderObservation {
  pathClass: TargetPathClass;
  /** Header names lower-cased, as observed at the edge. */
  headers: Readonly<Record<string, string>>;
}

export interface HeaderVerificationReceipt {
  artifactDigest: string;
  /** Only VERCEL_EDGE proves the production target paths. */
  observedVia: 'VERCEL_EDGE' | 'LOCAL' | 'DIRECT_ORIGIN';
  observations: readonly HeaderObservation[];
}

export interface HeaderExpectations {
  /** Exact allowed CORS origin, or null when responses must carry none. */
  allowedCorsOrigin: string | null;
  /** True only with evidence that every subdomain serves HTTPS. */
  hstsIncludeSubdomainsEvidenced: boolean;
}

/**
 * Hosting is deferred (owner 2026-11-07): nothing has been observed through
 * Vercel for any artifact, so the receipt is recorded as absent. This value
 * changes only by a reviewed code change carrying a real edge observation.
 */
export const CURRENT_HEADER_VERIFICATION_RECEIPT: HeaderVerificationReceipt | null =
  null;

export function evaluateHeaderVerification(
  receipt: HeaderVerificationReceipt | null,
  artifactDigest: string,
  expect: HeaderExpectations,
): { proved: boolean; defects: string[] } {
  if (receipt === null) return { proved: false, defects: ['RECEIPT_ABSENT'] };
  const defects: string[] = [];
  if (receipt.observedVia !== 'VERCEL_EDGE')
    defects.push('NOT_OBSERVED_THROUGH_VERCEL');
  if (receipt.artifactDigest !== artifactDigest)
    defects.push('ARTIFACT_MISMATCH');
  for (const cls of TARGET_PATH_CLASSES) {
    const obs = receipt.observations.filter((o) => o.pathClass === cls);
    if (obs.length === 0) {
      defects.push(`PATH_CLASS_UNOBSERVED:${cls}`);
      continue;
    }
    for (const o of obs) {
      const h = (n: string) => o.headers[n]?.trim() ?? '';
      if (
        NO_STORE_CLASSES.includes(cls) &&
        !/(^|[\s,])no-store([\s,]|$)/i.test(h('cache-control'))
      ) {
        defects.push(`NO_STORE_MISSING:${cls}`);
      }
      if (h('content-security-policy') === '')
        defects.push(`CSP_MISSING:${cls}`);
      const acao = h('access-control-allow-origin');
      if (
        acao === '*' ||
        (expect.allowedCorsOrigin === null
          ? acao !== ''
          : acao !== expect.allowedCorsOrigin)
      ) {
        defects.push(`CORS_MISMATCH:${cls}`);
      }
      const hsts = h('strict-transport-security');
      const maxAge = /max-age=(\d+)/i.exec(hsts);
      if (!maxAge || Number(maxAge[1]) < 1) defects.push(`HSTS_MISSING:${cls}`);
      const sub = /includesubdomains/i.test(hsts);
      if (sub && !expect.hstsIncludeSubdomainsEvidenced)
        defects.push(`HSTS_SUBDOMAIN_UNSUPPORTED:${cls}`);
      if (!sub && expect.hstsIncludeSubdomainsEvidenced)
        defects.push(`HSTS_SUBDOMAIN_MISSING:${cls}`);
    }
  }
  const unique = [...new Set(defects)];
  return { proved: unique.length === 0, defects: unique };
}

// ---------------------------------------------------------------------------
// 3. Exact-artifact operational readiness
// ---------------------------------------------------------------------------

export interface OperationalReadinessInput {
  definition: ReadinessDefinition;
  receipts: readonly ReleaseReceipt[];
  restore: { drill: RestoreDrillReceipt | null; backupId: string | null };
  headers: {
    receipt: HeaderVerificationReceipt | null;
    expectations: HeaderExpectations;
  };
  alertRouting: AlertRouting;
}

export function operationalReadinessLabel(input: OperationalReadinessInput): {
  label: ReadinessLabel;
  missing: string[];
} {
  const digest = input.definition.artifactDigest;
  // A RESTORE receipt is never accepted from the caller; it is derived.
  const receipts = input.receipts.filter((r) => r.kind !== 'RESTORE');
  const restoreMissing: string[] = [];
  if (input.restore.drill === null || !input.restore.backupId) {
    restoreMissing.push('restore:DRILL_ABSENT');
  } else {
    const proof = evaluateRestoreProof(input.restore.drill, {
      artifactDigest: digest,
      backupId: input.restore.backupId,
    });
    receipts.push(restoreReleaseReceipt(proof));
    restoreMissing.push(...proof.defects.map((d) => `restore:${d}`));
  }
  const base = readinessLabel(input.definition, receipts);
  const headers = evaluateHeaderVerification(
    input.headers.receipt,
    digest,
    input.headers.expectations,
  );
  const missing = [
    ...base.missing,
    ...restoreMissing,
    ...headers.defects.map((d) => `headers:${d}`),
    ...unroutedAlertKinds(input.alertRouting).map((k) => `alert-owner:${k}`),
  ];
  return {
    label: missing.length === 0 ? 'RELEASE_READY' : 'NOT_RELEASE_READY',
    missing,
  };
}

// ---------------------------------------------------------------------------
// US-26.8 companions: user-success claims, artifact proposals, topology
// ---------------------------------------------------------------------------

export type ClaimEnvironment = 'LOCAL' | 'STAGING' | 'PRODUCTION';

export interface UserSuccessEvidence {
  artifactDigest: string;
  environment: ClaimEnvironment;
  /** Recorded but never sufficient: component tests cannot claim user success. */
  componentTestsGreen: boolean;
  deployedJourneySynthetics: readonly {
    journeyId: string;
    artifactDigest: string;
    passed: boolean;
  }[];
  approvedOutcomeSignals: readonly string[];
  rollbackRehearsalReceiptId: string | null;
  observationWindowCompletedHours: number;
}

export function evaluateUserSuccessClaim(
  e: UserSuccessEvidence,
  definition: ReadinessDefinition,
): {
  accepted: boolean;
  supportedEnvironment: ClaimEnvironment | null;
  defects: string[];
} {
  const defects: string[] = [];
  if (e.artifactDigest !== definition.artifactDigest)
    defects.push('ARTIFACT_MISMATCH');
  for (const j of definition.journeys) {
    const ok = e.deployedJourneySynthetics.some(
      (s) =>
        s.journeyId === j.id &&
        s.passed &&
        s.artifactDigest === definition.artifactDigest,
    );
    if (!ok) defects.push(`SYNTHETIC_MISSING:${j.id}`);
  }
  if (definition.journeys.length === 0) defects.push('NO_JOURNEYS');
  if (e.approvedOutcomeSignals.filter((s) => s.trim() !== '').length === 0) {
    defects.push('OUTCOME_SIGNALS_MISSING');
  }
  if (!e.rollbackRehearsalReceiptId?.trim())
    defects.push('ROLLBACK_REHEARSAL_MISSING');
  if (
    !(definition.observationWindowHours > 0) ||
    e.observationWindowCompletedHours < definition.observationWindowHours
  ) {
    defects.push('OBSERVATION_WINDOW_INCOMPLETE');
  }
  const accepted = defects.length === 0;
  // The claim supports only the environment it was observed in.
  return {
    accepted,
    supportedEnvironment: accepted ? e.environment : null,
    defects,
  };
}

export interface ArtifactDeploymentProposal {
  project: string | null;
  team: string | null;
  plan: string | null;
  origin: string | null;
  region: string | null;
  cronLimit: number | null;
  tls: {
    hostnameConfigured: boolean;
    certificateChainVerified: boolean;
    ownershipChallengePassed: boolean;
  };
}

export function deploymentProposalDefects(
  p: ArtifactDeploymentProposal,
): string[] {
  const defects: string[] = [];
  for (const k of ['project', 'team', 'plan', 'origin', 'region'] as const) {
    const v = p[k];
    if (typeof v !== 'string' || !isSpecificEvidence(v)) defects.push(k);
  }
  if (!Number.isInteger(p.cronLimit) || (p.cronLimit as number) < 0)
    defects.push('cronLimit');
  if (!tlsOwnershipProved(p.tls)) defects.push('TLS_OWNERSHIP_NOT_PROVED');
  return defects;
}

export interface TopologyProposal {
  kind: 'MULTI_REGION' | 'DEDICATED_TENANT';
  consistencyEvidenceId: string | null;
  dataFlowEvidenceId: string | null;
  failoverEvidenceId: string | null;
  restoreEvidenceId: string | null;
  /** True when the FR-019 matrix resolves an effective entry for it. */
  legalMatrixEntryResolved: boolean;
}

/** A topology proposal enables nothing and claims no residency without evidence. */
export function topologyEnablement(p: TopologyProposal): {
  enabled: boolean;
  residencyClaimAllowed: boolean;
  defects: string[];
} {
  const defects: string[] = [];
  const ev: [string, string | null][] = [
    ['consistency', p.consistencyEvidenceId],
    ['dataFlow', p.dataFlowEvidenceId],
    ['failover', p.failoverEvidenceId],
    ['restore', p.restoreEvidenceId],
  ];
  for (const [name, id] of ev)
    if (!id || !isSpecificEvidence(id)) defects.push(`${name}EvidenceMissing`);
  if (!p.legalMatrixEntryResolved) defects.push('legalMatrixEntryMissing');
  // Deny by default: both operational and legal evidence are required.
  const ok = defects.length === 0;
  return { enabled: ok, residencyClaimAllowed: ok, defects };
}
