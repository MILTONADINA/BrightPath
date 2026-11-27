/**
 * BPA-SURFACE-CONTRACTS D3 - release coexistence and recovery (US-35.6).
 *
 * FR-016 the schema defines minimum/maximum compatible server, web, native,
 *        API, SDK, database and manifest versions and the deprecation window
 *        (O-35-2: min_supported_build and latest_build per platform/channel
 *        plus policy version/digest and effective/expiry times); activation
 *        proves old/new clients against old/new server and schema states,
 *        including offline return after the window and store rollout lag.
 * FR-017 migrations run expand -> backfill -> contract; destructive cleanup
 *        before old-client retirement fails admission; a tenant-bounded
 *        backfill leaves ambiguous currency/timezone/identity rows
 *        classified-unresolved and never activates strict constraints early.
 * FR-018 recovery selects a content-addressed last-known-good compatible set
 *        or a rehearsed forward recovery; never routes an incompatible client
 *        or lowers a security/version floor; rehearsed on both sides of the
 *        point of no return (the contract step, OWNER-ARTIFACT-001-MIGRATIONS).
 *
 * Out-of-window outcome (O-35-4): CLIENT.VERSION.UNSUPPORTED, HTTP 426,
 * retryable=false, safe_details limited to the minimum supported build and the
 * allowlisted update target. Native forced-update presentation stays DISABLED
 * (log only) until the signed app-support policy ADR is accepted. Pure.
 */
import {
  type SurfaceContractFinding,
  SURFACE_CONTRACT_REFUSALS,
  finding,
  isContentDigest,
} from './graph-surface-contracts-policy-helper';

export type ClientKind = 'web' | 'native';

export interface ClientSupportPolicyEntry {
  readonly kind: ClientKind;
  readonly platform: string; // web | android | ios
  readonly channel: string; // stable | beta ...
  readonly minSupportedBuild: number;
  readonly latestBuild: number;
  /** Builds below this (but >= min) are deprecated; carries Sunset/Deprecation. */
  readonly deprecatedBelowBuild?: number;
  readonly sunsetAt?: Date;
  readonly deprecatedSince?: Date;
  readonly migrationGuideUrl?: string;
  readonly updateTarget: string; // allowlisted store/reload target
}

export interface ClientSupportPolicy {
  readonly policyVersion: string;
  readonly policyDigest: string;
  readonly effectiveFrom: Date;
  readonly expiresAt: Date;
  readonly entries: readonly ClientSupportPolicyEntry[];
}

export interface ClientIdentity {
  readonly kind: ClientKind;
  readonly platform: string;
  readonly channel: string;
  readonly build: number;
}

export type ClientCompatibilityVerdict =
  | { readonly outcome: 'supported' }
  | {
      readonly outcome: 'deprecated';
      readonly headers: Readonly<Record<string, string>>;
    }
  | {
      readonly outcome: 'unsupported';
      readonly status: 426;
      readonly code: 'CLIENT.VERSION.UNSUPPORTED';
      readonly retryable: false;
      readonly safeDetails: {
        readonly minimumSupportedBuild: number | null;
        readonly updateTarget: string | null;
      };
      /** Native forced-update screen disabled: client logs only (fail-safe, never fail-open on server). */
      readonly nativePresentation: 'log_only' | 'not_applicable';
      /** An offline queue returning after the window stays locked. */
      readonly offlineQueue: 'locked';
    };

/** Evaluates one client against the policy in force at `now`. */
export function evaluateClientCompatibility(
  client: ClientIdentity,
  policy: ClientSupportPolicy,
  now: Date,
): ClientCompatibilityVerdict {
  const policyLive =
    isContentDigest(policy.policyDigest) &&
    policy.effectiveFrom.getTime() <= now.getTime() &&
    now.getTime() < policy.expiresAt.getTime();
  const entry = policy.entries.find(
    (e) =>
      e.kind === client.kind &&
      e.platform === client.platform &&
      e.channel === client.channel,
  );
  const unsupported = (): ClientCompatibilityVerdict => ({
    outcome: 'unsupported',
    status: 426,
    code: 'CLIENT.VERSION.UNSUPPORTED',
    retryable: false,
    safeDetails: {
      minimumSupportedBuild: entry?.minSupportedBuild ?? null,
      updateTarget: entry?.updateTarget ?? null,
    },
    nativePresentation:
      client.kind === 'native' ? 'log_only' : 'not_applicable',
    offlineQueue: 'locked',
  });
  // An expired or absent policy fails closed: no client is proven compatible.
  if (!policyLive || !entry) return unsupported();
  if (
    client.build < entry.minSupportedBuild ||
    client.build > entry.latestBuild
  )
    return unsupported();
  if (
    entry.deprecatedBelowBuild !== undefined &&
    client.build < entry.deprecatedBelowBuild
  ) {
    const headers: Record<string, string> = {};
    if (entry.deprecatedSince)
      headers.Deprecation = `@${Math.floor(entry.deprecatedSince.getTime() / 1000)}`;
    if (entry.sunsetAt) headers.Sunset = entry.sunsetAt.toUTCString();
    if (entry.migrationGuideUrl)
      headers.Link = `<${entry.migrationGuideUrl}>; rel="deprecation"`;
    return { outcome: 'deprecated', headers };
  }
  return { outcome: 'supported' };
}

/** The registered descriptor for the unsupported outcome (one code, one status). */
export const CLIENT_VERSION_UNSUPPORTED =
  SURFACE_CONTRACT_REFUSALS.client_version_unsupported;

// ------------------------------------------------------- version bounds

export type VersionComponent =
  'server' | 'web' | 'native' | 'api' | 'sdk' | 'database' | 'manifest';

export const VERSION_COMPONENTS: readonly VersionComponent[] = [
  'server',
  'web',
  'native',
  'api',
  'sdk',
  'database',
  'manifest',
];

export interface VersionBound {
  readonly min: string; // dotted numeric version, inclusive
  readonly max: string; // inclusive
}

export type VersionBounds = Readonly<Record<VersionComponent, VersionBound>>;
export type VersionSet = Readonly<Record<VersionComponent, string>>;

const parseVersion = (v: string): number[] | null =>
  /^\d+(\.\d+){0,3}$/.test(v) ? v.split('.').map(Number) : null;

function compareVersions(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/**
 * FR-016: every one of the seven components must lie within its declared
 * inclusive [min, max]; a malformed bound, inverted range, missing component
 * or malformed observed version fails closed.
 */
export function evaluateVersionBounds(
  bounds: VersionBounds,
  actual: VersionSet,
): { compatible: boolean; findings: SurfaceContractFinding[] } {
  const out: SurfaceContractFinding[] = [];
  for (const c of VERSION_COMPONENTS) {
    const b = bounds[c];
    const lo = b ? parseVersion(b.min) : null;
    const hi = b ? parseVersion(b.max) : null;
    const v = parseVersion(actual[c] ?? '');
    if (!lo || !hi || compareVersions(lo, hi) > 0) {
      out.push(finding('compat_combination_unproven', `${c}:bounds-invalid`));
    } else if (!v) {
      out.push(finding('compat_combination_unproven', `${c}:version-invalid`));
    } else if (compareVersions(v, lo) < 0) {
      out.push(finding('compat_combination_unproven', `${c}:below-min`));
    } else if (compareVersions(v, hi) > 0) {
      out.push(finding('compat_combination_unproven', `${c}:above-max`));
    }
  }
  return { compatible: out.length === 0, findings: out };
}

// ------------------------------------------------------------- matrix

export type SchemaState =
  'pre_expand' | 'expanded' | 'backfilled' | 'contracted';

export interface CompatibilityCombination {
  readonly client: ClientIdentity;
  readonly serverVersion: string;
  readonly schemaState: SchemaState;
  readonly profileId: string;
  /** e.g. offline-return-after-window, store-rollout-lag */
  readonly scenario: string;
}

export interface CombinationEvidence {
  readonly combinationKey: string;
  readonly expected: 'supported' | 'refused';
  readonly observed: 'passed' | 'refused' | 'failed';
}

export const combinationKey = (c: CompatibilityCombination): string =>
  [
    c.client.kind,
    c.client.platform,
    c.client.channel,
    c.client.build,
    c.serverVersion,
    c.schemaState,
    c.profileId,
    c.scenario,
  ].join('|');

/**
 * BP-RELEASE-AC-009: every combination needs evidence; supported ones must
 * pass and unsupported ones must be refused. Missing or unexplained results
 * block activation.
 */
export function evaluateCompatibilityMatrix(
  combinations: readonly CompatibilityCombination[],
  expectedSupported: (c: CompatibilityCombination) => boolean,
  evidence: readonly CombinationEvidence[],
): { activatable: boolean; findings: SurfaceContractFinding[] } {
  const out: SurfaceContractFinding[] = [];
  for (const c of combinations) {
    const key = combinationKey(c);
    const ev = evidence.filter((e) => e.combinationKey === key);
    const expected = expectedSupported(c) ? 'supported' : 'refused';
    if (ev.length !== 1) {
      out.push(
        finding(
          'compat_combination_unproven',
          `${key}:${ev.length === 0 ? 'missing' : 'ambiguous'}`,
        ),
      );
      continue;
    }
    const e = ev[0];
    const ok =
      e.expected === expected &&
      ((expected === 'supported' && e.observed === 'passed') ||
        (expected === 'refused' && e.observed === 'refused'));
    if (!ok)
      out.push(finding('compat_combination_unproven', `${key}:${e.observed}`));
  }
  return { activatable: out.length === 0, findings: out };
}

// ------------------------------------------------------------- FR-017

export type MigrationPhase = 'expand' | 'backfill' | 'contract';
const PHASE_ORDER: Readonly<Record<MigrationPhase, number>> = {
  expand: 0,
  backfill: 1,
  contract: 2,
};

export interface MigrationStep {
  readonly file: string; // YYYYMMDDHHMMSS_description.sql
  readonly phase: MigrationPhase;
  readonly destructive: boolean; // drop/rename/strict constraint
  /** Source-scan count of remaining readers of what this step removes. */
  readonly remainingReaders: number;
  readonly rehearsalReceipt?: string; // restored-copy rehearsal (contract only)
}

export interface MigrationPlanInput {
  readonly steps: readonly MigrationStep[];
  readonly oldClientRetired: boolean;
  /** Unresolved ambiguous backfill rows across tenants. */
  readonly unresolvedBackfillRows: number;
}

/** Contract is the declared point of no return; everything before it is reversible. */
export function evaluateMigrationPlan(input: MigrationPlanInput): {
  admitted: boolean;
  pointOfNoReturn: string | null;
  findings: SurfaceContractFinding[];
} {
  const out: SurfaceContractFinding[] = [];
  const files = input.steps.map((s) => s.file);
  if (files.some((f, i) => i > 0 && f <= files[i - 1]))
    out.push(finding('migration_order_invalid', 'file-order'));
  let maxPhase = 0;
  for (const s of input.steps) {
    const p = PHASE_ORDER[s.phase];
    if (p < maxPhase)
      out.push(finding('migration_order_invalid', `${s.file}:${s.phase}`));
    maxPhase = Math.max(maxPhase, p);
    if (s.destructive && s.phase !== 'contract')
      out.push(
        finding(
          'migration_order_invalid',
          `${s.file}:destructive-in-${s.phase}`,
        ),
      );
    if (s.phase === 'contract') {
      if (!input.oldClientRetired)
        out.push(
          finding(
            'migration_contract_premature',
            `${s.file}:old-client-active`,
          ),
        );
      if (s.remainingReaders > 0)
        out.push(
          finding(
            'migration_contract_premature',
            `${s.file}:readers=${s.remainingReaders}`,
          ),
        );
      if (input.unresolvedBackfillRows > 0)
        out.push(
          finding(
            'migration_contract_premature',
            `${s.file}:unresolved-backfill`,
          ),
        );
      if (!s.rehearsalReceipt)
        out.push(finding('migration_rehearsal_missing', s.file));
    }
  }
  const ponr = input.steps.find((s) => s.phase === 'contract')?.file ?? null;
  return { admitted: out.length === 0, pointOfNoReturn: ponr, findings: out };
}

export type AmbiguityClass = 'currency' | 'timezone' | 'identity';

export interface BackfillRow {
  readonly id: string; // sortable, stable cursor key
  readonly tenantId: string;
  readonly ambiguity: AmbiguityClass | null;
}

export interface BackfillState {
  readonly tenantId: string;
  readonly cursor: string | null; // last processed id
  readonly resolved: readonly string[];
  readonly unresolved: readonly { id: string; ambiguity: AmbiguityClass }[];
  readonly complete: boolean;
}

export const startBackfill = (tenantId: string): BackfillState => ({
  tenantId,
  cursor: null,
  resolved: [],
  unresolved: [],
  complete: false,
});

/**
 * One resumable, idempotent, tenant-bounded batch. Rows of another tenant are
 * refused (never touched); rows at or before the cursor are skipped, so a
 * retried batch after an interruption changes nothing twice.
 */
export function runBackfillBatch(
  state: BackfillState,
  rows: readonly BackfillRow[],
  batchSize: number,
): { state: BackfillState; findings: SurfaceContractFinding[] } {
  const out: SurfaceContractFinding[] = [];
  const size = Math.max(1, Math.min(batchSize, 100));
  const pending = rows
    .filter((r) => {
      if (r.tenantId !== state.tenantId) {
        out.push(finding('backfill_out_of_tenant', r.id));
        return false;
      }
      return state.cursor === null || r.id > state.cursor;
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const batch = pending.slice(0, size);
  const resolved = [...state.resolved];
  const unresolved = [...state.unresolved];
  for (const r of batch) {
    if (r.ambiguity) unresolved.push({ id: r.id, ambiguity: r.ambiguity });
    else resolved.push(r.id);
  }
  return {
    state: {
      tenantId: state.tenantId,
      cursor: batch.length ? batch[batch.length - 1].id : state.cursor,
      resolved,
      unresolved,
      complete: pending.length <= size,
    },
    findings: out,
  };
}

/** Strict constraints activate only after a complete backfill with zero unresolved rows. */
export function strictConstraintsMayActivate(
  states: readonly BackfillState[],
): boolean {
  return (
    states.length > 0 &&
    states.every((s) => s.complete && s.unresolved.length === 0)
  );
}

// ------------------------------------------------------------- FR-018

export interface RecoveryCandidate {
  readonly manifestDigest: string;
  readonly admittedAt: Date;
  readonly securityFloor: number;
  readonly schemaStates: readonly SchemaState[]; // states this set runs against
  readonly supportsClient: (c: ClientIdentity) => boolean;
}

export interface RecoveryInput {
  readonly candidates: readonly RecoveryCandidate[];
  readonly currentSchemaState: SchemaState;
  readonly currentSecurityFloor: number;
  readonly activeClients: readonly ClientIdentity[];
  readonly pointOfNoReturnPassed: boolean;
  readonly rehearsals: {
    readonly beforePointOfNoReturn?: string;
    readonly afterPointOfNoReturn?: string;
  };
  readonly forwardFix?: {
    readonly manifestDigest: string;
    readonly rehearsalReceipt?: string;
  };
}

export type RecoveryDecision =
  | {
      readonly action: 'rollback';
      readonly manifestDigest: string;
      readonly findings: SurfaceContractFinding[];
    }
  | {
      readonly action: 'forward';
      readonly manifestDigest: string;
      readonly findings: SurfaceContractFinding[];
    }
  | { readonly action: 'halt'; readonly findings: SurfaceContractFinding[] };

export function selectRecovery(input: RecoveryInput): RecoveryDecision {
  const out: SurfaceContractFinding[] = [];
  if (
    !input.rehearsals.beforePointOfNoReturn ||
    !input.rehearsals.afterPointOfNoReturn
  ) {
    out.push(finding('recovery_rehearsal_missing', 'both-sides'));
  }
  const forward = (): RecoveryDecision => {
    const f = input.forwardFix;
    if (!f || !isContentDigest(f.manifestDigest) || !f.rehearsalReceipt) {
      return {
        action: 'halt',
        findings: [
          ...out,
          finding('recovery_rehearsal_missing', 'forward-fix'),
        ],
      };
    }
    return out.some((x) => x.reason === 'recovery_rehearsal_missing')
      ? { action: 'halt', findings: [...out] }
      : {
          action: 'forward',
          manifestDigest: f.manifestDigest,
          findings: [...out],
        };
  };
  if (input.pointOfNoReturnPassed) return forward();

  const eligible = [...input.candidates]
    .filter((c) => {
      if (!isContentDigest(c.manifestDigest)) return false;
      if (c.securityFloor < input.currentSecurityFloor) {
        out.push(finding('recovery_floor_lowered', c.manifestDigest));
        return false;
      }
      if (
        !c.schemaStates.includes(input.currentSchemaState) ||
        !input.activeClients.every(c.supportsClient)
      ) {
        out.push(finding('recovery_incompatible', c.manifestDigest));
        return false;
      }
      return true;
    })
    .sort((a, b) => b.admittedAt.getTime() - a.admittedAt.getTime());
  const blocking = out.filter((f) => f.reason === 'recovery_rehearsal_missing');
  if (eligible.length > 0 && blocking.length === 0) {
    return {
      action: 'rollback',
      manifestDigest: eligible[0].manifestDigest,
      findings: out,
    };
  }
  return forward();
}
