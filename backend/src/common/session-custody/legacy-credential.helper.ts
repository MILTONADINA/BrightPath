/**
 * BPA-SESSION-CUSTODY - legacy credential retirement (FR-007, FR-008, US-34.3).
 * Pure, non-activating.
 *
 * FR-007: the redacted inventory carries, per legacy column, ONLY presence,
 * ACL/policy facts and the non-null count, plus a threat assessment of which
 * principals can reach it. No value, hash, prefix or sample.
 * FR-008: quarantine (revoke client-role privileges, no generated-client
 * projection) first; DROP only after a verified backup, a green rehearsal with
 * restore + re-applied quarantine + contract refresh, and one release with zero
 * readers.
 *
 * Spec: features/feature-34-session-custody.md (FR-007, FR-008, Data Model).
 */
import {
  assertReceiptHasNoSecret,
  receiptDigest,
} from './evidence-receipt-filter.helper';

export const LEGACY_CREDENTIAL_COLUMNS = [
  { schema: 'public', table: 'users', column: 'password_hash' },
  { schema: 'public', table: 'users', column: 'two_factor_secret' },
] as const;
export type LegacyCredentialColumn =
  (typeof LEGACY_CREDENTIAL_COLUMNS)[number]['column'];

/** Roles a client (browser/native) request can act as through PostgREST. */
export const CLIENT_ROLES = ['anon', 'authenticated', 'PUBLIC'] as const;
/** Roles that bypass RLS; reachability is by design but must be listed. */
export const RLS_BYPASS_ROLES = ['service_role', 'postgres'] as const;

export interface ColumnPrivilegeFact {
  readonly grantee: string;
  readonly privilege: string;
}

export interface LegacyColumnFact {
  readonly column: LegacyCredentialColumn;
  readonly present: boolean;
  readonly nonNullCount: number | null;
  readonly privileges: readonly ColumnPrivilegeFact[];
}

export interface LegacyInventoryReceipt {
  readonly kind: 'LEGACY_CREDENTIAL_INVENTORY';
  readonly run_id: string;
  readonly recorded_at: string;
  readonly table_rls_enabled: boolean;
  readonly columns: readonly {
    readonly column: LegacyCredentialColumn;
    readonly present: boolean;
    readonly non_null_count: number | null;
    readonly client_role_privileges: readonly string[];
    readonly other_privileges: readonly string[];
  }[];
  readonly threat: {
    readonly client_reachable_columns: readonly LegacyCredentialColumn[];
    readonly rls_bypass_roles: readonly string[];
    readonly assessment: 'CLIENT_REACHABLE' | 'SERVER_ONLY' | 'ABSENT';
  };
}

const CLIENT = new Set<string>(CLIENT_ROLES);
const fmt = (p: ColumnPrivilegeFact) => `${p.grantee}:${p.privilege}`;

/**
 * Builds the redacted receipt and runs the secret filter over it before it is
 * returned; any secret-shaped field or canary throws (refuse, not redact).
 */
export function buildLegacyInventoryReceipt(input: {
  readonly runId: string;
  readonly now: Date;
  readonly tableRlsEnabled: boolean;
  readonly facts: readonly LegacyColumnFact[];
  readonly canaries?: readonly string[];
}): { receipt: LegacyInventoryReceipt; digest: string } {
  const columns = input.facts.map((f) => ({
    column: f.column,
    present: f.present,
    non_null_count: f.present ? f.nonNullCount : null,
    client_role_privileges: f.privileges
      .filter((p) => CLIENT.has(p.grantee))
      .map(fmt)
      .sort(),
    other_privileges: f.privileges
      .filter((p) => !CLIENT.has(p.grantee))
      .map(fmt)
      .sort(),
  }));
  const reachable = columns
    .filter((c) => c.present && c.client_role_privileges.length > 0)
    .map((c) => c.column);
  const anyPresent = columns.some((c) => c.present);
  const receipt: LegacyInventoryReceipt = {
    kind: 'LEGACY_CREDENTIAL_INVENTORY',
    run_id: input.runId,
    recorded_at: input.now.toISOString(),
    table_rls_enabled: input.tableRlsEnabled,
    columns,
    threat: {
      client_reachable_columns: reachable,
      rls_bypass_roles: [...RLS_BYPASS_ROLES],
      assessment: !anyPresent
        ? 'ABSENT'
        : reachable.length > 0
          ? 'CLIENT_REACHABLE'
          : 'SERVER_ONLY',
    },
  };
  assertReceiptHasNoSecret(receipt, input.canaries ?? []);
  return { receipt, digest: receiptDigest(receipt) };
}

/** `legacy_credential_columns_present` gauge values (0/1 per column). */
export function legacyColumnGauge(
  facts: readonly LegacyColumnFact[],
): Record<LegacyCredentialColumn, 0 | 1> {
  const out = { password_hash: 0, two_factor_secret: 0 } as Record<
    LegacyCredentialColumn,
    0 | 1
  >;
  for (const f of facts) out[f.column] = f.present ? 1 : 0;
  return out;
}

// ------------------------------------------------------------ FR-008 rehearsal

/** Ordered rehearsal steps on a RESTORED COPY, never on the live project. */
export const REHEARSAL_STEPS = [
  'inventory',
  'backup_verified',
  'quarantine_applied',
  'restore',
  'quarantine_reapplied',
  'contracts_regenerated',
] as const;
export type RehearsalStep = (typeof REHEARSAL_STEPS)[number];

export interface RehearsalStepRecord {
  readonly step: string;
  readonly completed_at: string;
  readonly artifact_digest: string;
}

export interface RehearsalVerdict {
  readonly ok: boolean;
  readonly missing: readonly RehearsalStep[];
  readonly outOfOrder: readonly string[];
  readonly unknown: readonly string[];
}

export function evaluateRetirementRehearsal(
  steps: readonly RehearsalStepRecord[],
  canaries: readonly string[] = [],
): RehearsalVerdict {
  assertReceiptHasNoSecret(steps, canaries);
  const known = new Set<string>(REHEARSAL_STEPS);
  const unknown = steps.map((s) => s.step).filter((s) => !known.has(s));
  const seen = steps.map((s) => s.step).filter((s) => known.has(s));
  const missing = REHEARSAL_STEPS.filter((s) => !seen.includes(s));
  const outOfOrder: string[] = [];
  let last = -1;
  for (const s of seen) {
    const idx = REHEARSAL_STEPS.indexOf(s as RehearsalStep);
    if (idx <= last) outOfOrder.push(s);
    last = Math.max(last, idx);
  }
  return {
    ok: missing.length === 0 && outOfOrder.length === 0 && unknown.length === 0,
    missing,
    outOfOrder,
    unknown,
  };
}

export interface ColumnDropReadiness {
  readonly ok: boolean;
  readonly blockers: readonly string[];
}

/** Migration order step 5: drop only after quarantine + one zero-reader release. */
export function evaluateColumnDropReadiness(input: {
  readonly rehearsal: RehearsalVerdict;
  readonly verifiedBackupId: string | null;
  readonly quarantineApplied: boolean;
  readonly releasesWithZeroReaders: number;
  readonly sourceReaderCount: number;
}): ColumnDropReadiness {
  const blockers: string[] = [];
  if (!input.rehearsal.ok) blockers.push('rehearsal_not_green');
  if (!input.verifiedBackupId) blockers.push('no_verified_backup');
  if (!input.quarantineApplied) blockers.push('quarantine_not_applied');
  if (input.releasesWithZeroReaders < 1)
    blockers.push('no_zero_reader_release');
  if (input.sourceReaderCount > 0) blockers.push('source_readers_present');
  return { ok: blockers.length === 0, blockers };
}
