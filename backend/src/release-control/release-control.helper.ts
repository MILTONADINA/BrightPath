/**
 * Feature 39 (FR-005, FR-013, FR-015) release-control persistence helpers.
 *
 * Control-plane data: closed catalogue class, no tenant_id, server-derived
 * scope, operator-only. Every transition writes its receipt in the SAME
 * transaction (BP-AUDIT-ATOMICITY-001); the receipt is the audit record and is
 * stored minimised (AC-007: ids, outcome, typed reasons - no manifest body,
 * signatures or payload).
 */
import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { redactReceipt } from '../common/release-global-ac.helper';
import {
  ManifestContext,
  ReleaseManifest,
  canonicalManifest,
  reconcileActivation,
} from '../common/release-manifest-validation.helper';
import {
  currentArtifactIdentity,
  loadRevokedAuthorities,
  loadTrustedKeyRegistry,
  PRODUCTION_ADMISSION_ACCEPTED,
  requiredReleaseRequirementIds,
  RELEASE_SIGNER_QUORUM,
  verifyWithTrustedRegistry,
} from './release-control-runtime.helper';
import { RELEASE_CONTROL_MAX_MANIFEST_OPERATIONS } from './dto/release-control.dto';
import { isReadonlyArray } from '../common/readonly-array.helper';
import { STATE_ROW_ID } from './release-disable-state.service';
export { STATE_ROW_ID } from './release-disable-state.service';

export type ReleaseAction =
  'ADMIT' | 'ACTIVATE' | 'ROLLBACK' | 'EMERGENCY_DISABLE';
type Db = PrismaService | Prisma.TransactionClient;

export interface ReceiptRow {
  id: string;
  intent_id: string;
  action: string;
  result: string;
  reasons: string[];
  manifest_id: string | null;
  generation: number | null;
  request_digest: string;
  created_at: Date;
}

export const RECEIPT_SELECT = {
  id: true,
  intent_id: true,
  action: true,
  result: true,
  reasons: true,
  manifest_id: true,
  generation: true,
  request_digest: true,
  created_at: true,
} as const;

/** AC-007 projection of a stored receipt. */
export function projectReceipt(row: ReceiptRow): Record<string, unknown> {
  return redactReceipt({
    receipt_id: row.id,
    intent_id: row.intent_id,
    action: row.action,
    result: row.result,
    reasons: row.reasons,
    manifest_id: row.manifest_id,
    generation: row.generation,
    created_at: row.created_at.toISOString(),
  });
}

/**
 * ZERO_OR_ONE by intent_id: a replay with the same content returns the
 * recorded receipt; different content under the same intent is a conflict.
 */
export async function findReplay(
  db: Db,
  intentId: string,
  action: ReleaseAction,
  digest: string,
): Promise<ReceiptRow | null> {
  const prior = await db.release_admission_receipts.findUnique({
    where: { intent_id: intentId },
    select: RECEIPT_SELECT,
  });
  if (!prior) return null;
  if (prior.action !== action || prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  return prior;
}

export async function writeReceipt(
  db: Db,
  data: {
    intent_id: string;
    action: ReleaseAction;
    result: string;
    reasons: string[];
    manifest_id?: string | null;
    generation?: number | null;
    request_digest: string;
    actor_user_id: string;
  },
): Promise<ReceiptRow> {
  return db.release_admission_receipts.create({ data, select: RECEIPT_SELECT });
}

/** Builds the validation context from server-side facts only (FR-006). */
export async function buildManifestContext(
  db: Db,
  manifest: ReleaseManifest,
  targetTenantId: string,
  now: Date,
): Promise<ManifestContext> {
  const opIds = isReadonlyArray(manifest.activate_operation_ids)
    ? manifest.activate_operation_ids
    : [];
  if (opIds.length > RELEASE_CONTROL_MAX_MANIFEST_OPERATIONS) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Manifest lists too many operations.',
    );
  }
  const [catalogue, state, seen] = await Promise.all([
    db.release_operation_catalogue.findMany({
      where: { catalogue_operation_id: { in: [...opIds] } },
      select: { catalogue_operation_id: true },
      take: RELEASE_CONTROL_MAX_MANIFEST_OPERATIONS,
    }),
    db.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
      select: { active_generation: true },
    }),
    db.release_profile_manifests.findUnique({
      where: { manifest_id: String(manifest.manifest_id ?? '') },
      select: { manifest_id: true },
    }),
  ]);
  const artifact = currentArtifactIdentity();
  return {
    now,
    expected_artifact_digest: artifact.artifact_digest,
    expected_catalogue_digest: artifact.catalogue_digest,
    expected_environment: artifact.environment,
    expected_tenant_id: targetTenantId,
    required_requirement_ids: requiredReleaseRequirementIds(),
    catalogue_ids: new Set(catalogue.map((c) => c.catalogue_operation_id)),
    keys: loadTrustedKeyRegistry(),
    revoked_authorities:
      loadRevokedAuthorities() ??
      new Set([String(manifest.authority?.authority_id ?? '')]),
    quorum: RELEASE_SIGNER_QUORUM,
    current_generation: state?.active_generation ?? Number.MAX_SAFE_INTEGER,
    seen_manifest_ids: new Set(seen ? [seen.manifest_id] : []),
    audit_receipt_retainable: state !== null,
    production_admission_accepted: PRODUCTION_ADMISSION_ACCEPTED,
    verify: verifyWithTrustedRegistry,
  };
}

/** Persist an admitted manifest (append-only) with its receipt, atomically. */
export async function recordAdmission(
  prisma: PrismaService,
  manifest: ReleaseManifest,
  manifestDigest: string,
  receipt: Parameters<typeof writeReceipt>[1],
): Promise<ReceiptRow> {
  return prisma.$transaction(async (tx) => {
    await tx.release_profile_manifests.create({
      data: {
        manifest_id: manifest.manifest_id,
        generation: manifest.generation,
        artifact_manifest_id: manifest.artifact_digest,
        catalogue_digest: manifest.catalogue_digest,
        signer_set: manifest.signatures.map((s) => s.key_id),
        tenant_ids: [...manifest.tenant_ids],
        operation_ids: [...manifest.activate_operation_ids],
        effective_from: new Date(manifest.effective_from),
        effective_to: new Date(manifest.effective_to),
        manifest_digest: manifestDigest,
      },
    });
    return writeReceipt(tx, receipt);
  });
}

/**
 * Compare-and-swap activation (FR-005): the state row moves only from the
 * generation the caller saw; a lost response reconciles via the receipt.
 */
export async function commitActivation(
  prisma: PrismaService,
  target: { manifest_id: string; generation: number },
  expectedPrior: number,
  receipt: Parameters<typeof writeReceipt>[1],
): Promise<ReceiptRow> {
  return prisma.$transaction(async (tx) => {
    const state = await tx.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
    });
    const verdict = reconcileActivation(
      {
        generation: state?.active_generation ?? -1,
        manifest_id: state?.active_manifest_id ?? null,
        committed_intents: new Map(),
      },
      {
        intent_id: receipt.intent_id,
        request_digest: receipt.request_digest,
        manifest_id: target.manifest_id,
        target_generation: target.generation,
        expected_prior_generation: expectedPrior,
      },
    );
    if (verdict.outcome !== 'APPLY') {
      throw new DomainException(
        ErrorCode.RELEASE_STATE_CONFLICT,
        'Release state moved; reload and retry.',
        { outcome: verdict.outcome },
      );
    }
    const moved = await tx.release_control_state.updateMany({
      where: { id: STATE_ROW_ID, active_generation: expectedPrior },
      data: {
        active_generation: target.generation,
        active_manifest_id: target.manifest_id,
        emergency_disabled: false,
        disabled_reason: null,
        version: { increment: 1 },
      },
    });
    if (moved.count !== 1) {
      throw new DomainException(
        ErrorCode.RELEASE_STATE_CONFLICT,
        'Release state moved; reload and retry.',
      );
    }
    return writeReceipt(tx, {
      ...receipt,
      manifest_id: target.manifest_id,
      generation: target.generation,
    });
  });
}

export function manifestDigestOf(manifest: ReleaseManifest): string {
  return createHash('sha256').update(canonicalManifest(manifest)).digest('hex');
}
