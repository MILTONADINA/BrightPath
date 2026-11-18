import { Logger } from '@nestjs/common';
import {
  OFFLINE_RECOVERY_POLICY_INPUT,
  OFFLINE_RECOVERY_UNAVAILABLE,
  decideAdmission,
  filterAdmittedOperations,
  isOfflineRecoveryOperation,
  runtimeAdmittedTuples,
  type OfflineRecoveryOperation,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoveryProfileKey,
} from '../common/graph-offline-recovery-policy-helper';
import {
  deriveOfflineRecoveryProfileScope,
  offlineRecoveryUnavailable,
  type OfflineRecoveryPrisma,
} from './offline-recovery.helper';

/**
 * BPA-OFFLINE-RECOVERY D3 - profile-stamped issuance for offline packs and the
 * preload payload (features/feature-28-offline-recovery.md FR-001, FR-003,
 * Security "Controls": manifests and preload stamped with profile generation
 * and checked on download and replay).
 *
 * The route guard (OfflineRecoveryOperationGate) already refuses an
 * unadmitted operation before the handler runs. This helper is the
 * service-side half: it re-asserts admission before any domain read (no
 * reliance on the guard being present), returns the leaf schools the actor
 * is admitted in so every raw SQL statement can carry an explicit school
 * predicate, stamps what is issued with the profile in force, and filters
 * operation lists in a manifest or payload down to admitted operations.
 *
 * Everything is server-derived (FR-005): tenant, actor and the policy input
 * in force. Nothing here reads a header, locale, body or device value to
 * choose the profile.
 */

/** Profile stamp written on an issued pack / pack download / preload. */
export interface OfflineRecoveryProfileStamp {
  readonly profile_id: string;
  readonly profile_generation: number;
}

/** What a stamped row carries; NULL before stamping (legacy rows). */
export interface OfflineRecoveryStampedRow {
  readonly profile_id?: string | null;
  readonly profile_generation?: number | null;
}

/** The admitted context for one actor and one operation. */
export interface OfflineRecoveryIssuanceContext {
  readonly operation: OfflineRecoveryOperation;
  readonly stamp: OfflineRecoveryProfileStamp;
  readonly keys: readonly OfflineRecoveryProfileKey[];
  /** Leaf schools (ADR-006 organization ids) the actor is admitted in. */
  readonly organizationIds: readonly string[];
}

/** Service-side port; the services depend on this, tests may stub it. */
export interface OfflineRecoveryIssuance {
  admit(
    tenantId: string | null | undefined,
    actorUserId: string | null | undefined,
    operation: OfflineRecoveryOperation,
  ): Promise<OfflineRecoveryIssuanceContext>;
  filterOperations(
    entries: readonly unknown[],
    context: OfflineRecoveryIssuanceContext,
  ): OfflineRecoveryOperation[];
  isCurrent(
    row: OfflineRecoveryStampedRow,
    context: OfflineRecoveryIssuanceContext,
  ): boolean;
  assertCurrent(
    row: OfflineRecoveryStampedRow,
    context: OfflineRecoveryIssuanceContext,
  ): void;
}

/** DI token for the issuance policy (OfflineModule provides it). */
export const OFFLINE_RECOVERY_ISSUANCE = Symbol('OFFLINE_RECOVERY_ISSUANCE');

export class OfflineRecoveryIssuancePolicy implements OfflineRecoveryIssuance {
  private readonly logger = new Logger('OfflineRecoveryIssuance');

  constructor(
    private readonly prisma: OfflineRecoveryPrisma,
    private readonly input: OfflineRecoveryPolicyInput = OFFLINE_RECOVERY_POLICY_INPUT,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /**
   * Asserts the operation is admitted for EVERY leaf school the actor holds
   * authority in, else throws RELEASE.OPERATION.DISABLED. With no tuple for
   * the operation at all it throws before any read.
   */
  async admit(
    tenantId: string | null | undefined,
    actorUserId: string | null | undefined,
    operation: OfflineRecoveryOperation,
  ): Promise<OfflineRecoveryIssuanceContext> {
    const tuples = runtimeAdmittedTuples(this.input);
    if (!tuples.some((tuple) => tuple.operation === operation)) {
      return this.deny(operation, 'tuple_absent');
    }
    const scoped = await deriveOfflineRecoveryProfileScope(
      this.prisma,
      tenantId,
      actorUserId,
      this.input.profileId,
    );
    if (!scoped || scoped.length === 0) {
      return this.deny(operation, 'profile_unresolved');
    }
    const now = this.clock();
    for (const { key } of scoped) {
      const verdict = decideAdmission(
        tuples,
        this.input.cohorts,
        key,
        operation,
        now,
      );
      if (!verdict.admitted) return this.deny(operation, verdict.reason);
    }
    return {
      operation,
      stamp: {
        profile_id: this.input.profileId,
        profile_generation: this.input.profileGeneration,
      },
      keys: scoped.map((entry) => entry.key),
      organizationIds: [...new Set(scoped.map((e) => e.organizationId))],
    };
  }

  /**
   * FR-003: keep only the entries that are offline-recovery operations
   * admitted for every key of the context. Unknown or unadmitted entries are
   * dropped without a trace; order and first occurrence are kept.
   */
  filterOperations(
    entries: readonly unknown[],
    context: OfflineRecoveryIssuanceContext,
  ): OfflineRecoveryOperation[] {
    if (context.keys.length === 0) return [];
    const tuples = runtimeAdmittedTuples(this.input);
    const now = this.clock();
    let kept: OfflineRecoveryOperation[] = [
      ...new Set(entries.filter(isOfflineRecoveryOperation)),
    ];
    for (const key of context.keys) {
      kept = filterAdmittedOperations(
        kept,
        (operation) => operation,
        tuples,
        this.input.cohorts,
        key,
        now,
      );
    }
    return kept;
  }

  /**
   * True when a stamped row was issued under the profile and generation in
   * force and that generation is still admitted for every key. A NULL stamp
   * (legacy row) is never current.
   */
  isCurrent(
    row: OfflineRecoveryStampedRow,
    context: OfflineRecoveryIssuanceContext,
  ): boolean {
    const generation = row.profile_generation;
    if (
      row.profile_id !== context.stamp.profile_id ||
      typeof generation !== 'number' ||
      generation !== context.stamp.profile_generation
    ) {
      return false;
    }
    const tuples = runtimeAdmittedTuples(this.input);
    const now = this.clock();
    return context.keys.every(
      (key) =>
        decideAdmission(
          tuples,
          this.input.cohorts,
          key,
          context.operation,
          now,
          generation,
        ).admitted,
    );
  }

  /** Stale or unstamped row: the typed unavailable outcome, no hint. */
  assertCurrent(
    row: OfflineRecoveryStampedRow,
    context: OfflineRecoveryIssuanceContext,
  ): void {
    if (!this.isCurrent(row, context)) {
      this.deny(context.operation, 'generation_mismatch');
    }
  }

  /** Redacted denial: operation class, profile id, reason and code only. */
  private deny(operation: string, reason: string): never {
    this.logger.warn(
      `offline_recovery_issuance_denied operation_class=${operation} ` +
        `profile_id=${this.input.profileId} reason=${reason} ` +
        `code=${OFFLINE_RECOVERY_UNAVAILABLE.code}`,
    );
    throw offlineRecoveryUnavailable();
  }
}

/**
 * FR-001 / FR-003: the manifest written at issuance. Any client-supplied
 * `operations` list is projected down to admitted operations, and the
 * profile stamp is recorded inside the manifest as well as on the row.
 * A client-supplied profile_id / profile_generation is overwritten, never
 * trusted (FR-005).
 */
export function stampOfflinePackManifest(
  manifest: Record<string, unknown>,
  issuance: OfflineRecoveryIssuance,
  context: OfflineRecoveryIssuanceContext,
): Record<string, unknown> {
  const requested = Array.isArray(manifest.operations)
    ? (manifest.operations as unknown[])
    : [];
  return {
    ...manifest,
    operations: issuance.filterOperations(requested, context),
    profile_id: context.stamp.profile_id,
    profile_generation: context.stamp.profile_generation,
  };
}

/**
 * FR-003 on read: a pack view's manifest lists only admitted operations, so a
 * manifest issued under a wider earlier profile cannot advertise a withdrawn
 * operation.
 */
export function projectOfflinePackManifest(
  manifest: Record<string, unknown>,
  issuance: OfflineRecoveryIssuance,
  context: OfflineRecoveryIssuanceContext,
): Record<string, unknown> {
  if (!Array.isArray(manifest.operations)) return manifest;
  return {
    ...manifest,
    operations: issuance.filterOperations(
      manifest.operations as unknown[],
      context,
    ),
  };
}
