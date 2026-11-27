/**
 * Feature 26 FR-026 (BP-OPS-READINESS-001) — restore proof.
 *
 * A restore is proved only by APPLICATION recovery on the exact backup:
 *   - the backup id actually restored equals the requested backup id;
 *   - authorized application reads AND writes ran and succeeded through the
 *     application's own authorization path (a service-role/bypass probe does
 *     not prove application recovery);
 *   - bounded counts were taken and matched their expected values;
 *   - the schema, OpenAPI, TypeScript projection and Dart projection digests
 *     observed on the restored deployment equal the expected digests;
 *   - all of it is bound to the exact artifact digest under release.
 *
 * Provider/backup job success is recorded but is never an input to a pass:
 * a successful backup job with no application evidence FAILS.
 */
import { ReleaseReceipt } from './release-readiness.policy';

const DIGEST = /^sha256:[0-9a-f]{64}$/;

export interface RestoreProbe {
  catalogueOperationId: string;
  /** True only when the probe ran as an authorized application principal. */
  authorizedPrincipal: boolean;
  /** True when the probe used a service-role / RLS-bypass credential. */
  bypassCredential: boolean;
  succeeded: boolean;
}

export interface RestoreBoundedCount {
  /** Closed, non-identifying name of the counted set (e.g. "fixture.students"). */
  countName: string;
  expected: number;
  observed: number;
  /** Upper bound of the counted set; an unbounded count does not prove recovery. */
  bound: number;
}

export interface DigestComparison {
  expected: string;
  observed: string | null;
}

export interface RestoreDrillReceipt {
  drillId: string;
  artifactDigest: string;
  requestedBackupId: string;
  /** The backup id the restored database reports; null when unknown. */
  restoredBackupId: string | null;
  /** Recorded for the operator; deliberately not an input to `passed`. */
  providerJobSucceeded: boolean;
  reads: readonly RestoreProbe[];
  writes: readonly RestoreProbe[];
  counts: readonly RestoreBoundedCount[];
  digests: {
    schema: DigestComparison;
    openapi: DigestComparison;
    typescriptProjection: DigestComparison;
    dartProjection: DigestComparison;
  };
}

export const RESTORE_DEFECTS = [
  'ARTIFACT_DIGEST_INVALID',
  'ARTIFACT_MISMATCH',
  'BACKUP_ID_UNKNOWN',
  'BACKUP_ID_MISMATCH',
  'NO_APPLICATION_READ',
  'NO_APPLICATION_WRITE',
  'UNAUTHORIZED_PROBE',
  'BYPASS_PROBE',
  'PROBE_FAILED',
  'NO_BOUNDED_COUNT',
  'COUNT_UNBOUNDED',
  'COUNT_MISMATCH',
  'SCHEMA_DIGEST_MISMATCH',
  'OPENAPI_DIGEST_MISMATCH',
  'TYPESCRIPT_PROJECTION_DIGEST_MISMATCH',
  'DART_PROJECTION_DIGEST_MISMATCH',
] as const;
export type RestoreDefect = (typeof RESTORE_DEFECTS)[number];

export interface RestoreProof {
  drillId: string;
  artifactDigest: string;
  passed: boolean;
  defects: RestoreDefect[];
}

function probeDefects(
  probes: readonly RestoreProbe[],
  none: RestoreDefect,
): RestoreDefect[] {
  const out: RestoreDefect[] = [];
  if (probes.length === 0) return [none];
  if (
    probes.some(
      (p) => !p.catalogueOperationId?.trim() || !p.authorizedPrincipal,
    )
  ) {
    out.push('UNAUTHORIZED_PROBE');
  }
  if (probes.some((p) => p.bypassCredential)) out.push('BYPASS_PROBE');
  if (probes.some((p) => !p.succeeded)) out.push('PROBE_FAILED');
  // At least one probe must be an authorized, non-bypass success.
  if (
    !probes.some(
      (p) => p.authorizedPrincipal && !p.bypassCredential && p.succeeded,
    )
  ) {
    if (!out.includes(none)) out.push(none);
  }
  return out;
}

function countDefects(counts: readonly RestoreBoundedCount[]): RestoreDefect[] {
  if (counts.length === 0) return ['NO_BOUNDED_COUNT'];
  const out = new Set<RestoreDefect>();
  for (const c of counts) {
    const ints = [c.expected, c.observed, c.bound].every(
      (n) => Number.isInteger(n) && n >= 0,
    );
    if (!ints || c.bound < 1 || c.observed > c.bound || c.expected > c.bound) {
      out.add('COUNT_UNBOUNDED');
    } else if (c.observed !== c.expected) {
      out.add('COUNT_MISMATCH');
    }
  }
  return [...out];
}

function digestMatches(d: DigestComparison): boolean {
  return DIGEST.test(d.expected) && d.observed === d.expected;
}

/**
 * Evaluate a restore drill against the exact artifact and backup under
 * release. `passed` is true only with zero defects.
 */
export function evaluateRestoreProof(
  receipt: RestoreDrillReceipt,
  expected: { artifactDigest: string; backupId: string },
): RestoreProof {
  const defects: RestoreDefect[] = [];
  if (!DIGEST.test(receipt.artifactDigest))
    defects.push('ARTIFACT_DIGEST_INVALID');
  else if (receipt.artifactDigest !== expected.artifactDigest)
    defects.push('ARTIFACT_MISMATCH');

  if (!receipt.restoredBackupId) defects.push('BACKUP_ID_UNKNOWN');
  else if (
    receipt.restoredBackupId !== receipt.requestedBackupId ||
    receipt.requestedBackupId !== expected.backupId
  ) {
    defects.push('BACKUP_ID_MISMATCH');
  }

  for (const d of [
    ...probeDefects(receipt.reads, 'NO_APPLICATION_READ'),
    ...probeDefects(receipt.writes, 'NO_APPLICATION_WRITE'),
  ]) {
    if (!defects.includes(d)) defects.push(d);
  }
  defects.push(...countDefects(receipt.counts));

  if (!digestMatches(receipt.digests.schema))
    defects.push('SCHEMA_DIGEST_MISMATCH');
  if (!digestMatches(receipt.digests.openapi))
    defects.push('OPENAPI_DIGEST_MISMATCH');
  if (!digestMatches(receipt.digests.typescriptProjection)) {
    defects.push('TYPESCRIPT_PROJECTION_DIGEST_MISMATCH');
  }
  if (!digestMatches(receipt.digests.dartProjection)) {
    defects.push('DART_PROJECTION_DIGEST_MISMATCH');
  }

  return {
    drillId: receipt.drillId,
    artifactDigest: receipt.artifactDigest,
    passed: defects.length === 0,
    defects,
  };
}

/**
 * The only way to obtain a RESTORE release receipt: from a passing restore
 * proof. A failing (or provider-job-only) drill yields an unverified receipt.
 */
export function restoreReleaseReceipt(proof: RestoreProof): ReleaseReceipt {
  return {
    kind: 'RESTORE',
    artifactDigest: proof.artifactDigest,
    verified: proof.passed,
  };
}
