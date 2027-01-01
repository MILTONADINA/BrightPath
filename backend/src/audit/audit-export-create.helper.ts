/**
 * Feature 78 FR-001 / FR-002: the writing half of an export. One lock per
 * intent; under it the grant and this session's second factor are read again
 * in the writing transaction, and the intent stores person, school and content.
 */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUDIT_EXPORT_LIMITS,
  AUDIT_REDACTION_POLICY_VERSION,
  auditChainScope,
} from '../common/graph-security-audit-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import type {
  AuditCheckpointMirror,
  AuditCheckpointSigner,
} from './audit-checkpoint.port';
import {
  replayPriorAuditExport,
  writeExportCreatedReceipt,
} from './audit-export-release.helper';
import {
  auditCheckpointOrUnavailable,
  snapshotView,
  type AuditExportActor,
} from './audit-export.helper';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import { captureAuditCohort } from './security-audit.helper';

export function assertCheckpointSigner(
  signer: AuditCheckpointSigner,
): Promise<void> {
  if (signer.keyRef) return Promise.resolve();
  return Promise.reject(
    new DomainException(
      ErrorCode.AUDIT_CHECKPOINT_UNAVAILABLE,
      'Audit evidence export is temporarily unavailable',
    ),
  );
}

export interface AuditSnapshotRequest {
  actor: AuditExportActor;
  dto: SecurityAuditCreateExportDto;
  organizationId: string | null;
  windowStart: Date;
  windowEnd: Date;
  requestDigest: string;
}

export async function createAuditSnapshot(
  ports: {
    prisma: PrismaService;
    signer: AuditCheckpointSigner;
    mirror: AuditCheckpointMirror;
  },
  input: AuditSnapshotRequest,
) {
  const { prisma, signer, mirror } = ports;
  const { actor, dto, organizationId, windowStart, windowEnd } = input;
  // Seal, then checkpoint, then capture: nothing sealed escapes the cohort.
  await sealPendingAuditFacts(prisma, actor.tenantId);
  const checkpoint = await auditCheckpointOrUnavailable(() =>
    writeAuditCheckpoint(prisma, signer, mirror, actor.tenantId),
  );
  const snapshotId = randomUUID();
  const cohort = await captureAuditCohort(
    prisma,
    {
      snapshotId,
      tenantId: actor.tenantId,
      organizationId,
      purpose: dto.purpose,
      windowStart,
      windowEnd,
    },
    checkpoint,
    (digest) => signer.sign(digest),
  );
  return prisma.$transaction(async (tx) => {
    const lock = `audit.export:${actor.tenantId}:${dto.intent_id}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lock}, 0))`;
    await beforeWrite(async () =>
      actor.revalidateInWrite?.(organizationId, tx),
    );
    const replayed = await beforeWrite(() =>
      replayPriorAuditExport(
        tx as PrismaService,
        actor,
        dto,
        input.requestDigest,
      ),
    );
    if (replayed) return replayed;
    const now = new Date();
    const row = await tx.audit_export_snapshots.create({
      data: {
        id: snapshotId,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        scope_kind: organizationId ? 'SCHOOL' : 'TENANT',
        requested_by: actor.userId,
        purpose: dto.purpose,
        purpose_reference: dto.purpose_reference,
        recipient: dto.recipient,
        destination: dto.destination,
        irreversible_ack_at: now,
        window_start: windowStart,
        window_end: windowEnd,
        chain_scope: auditChainScope(actor.tenantId),
        first_sequence:
          cohort.firstSequence === null ? null : BigInt(cohort.firstSequence),
        upper_sequence: BigInt(cohort.upperSequence),
        declared_total: BigInt(cohort.declaredTotal),
        completeness: cohort.manifest.completeness,
        policy_version: AUDIT_REDACTION_POLICY_VERSION,
        manifest: cohort.manifest as unknown as Prisma.InputJsonValue,
        manifest_digest: cohort.manifest.digest,
        intent_id: dto.intent_id,
        request_digest: input.requestDigest,
        expires_at: new Date(now.getTime() + AUDIT_EXPORT_LIMITS.snapshotTtlMs),
        created_at: now,
      },
    });
    await writeExportCreatedReceipt(tx, actor, dto, organizationId, snapshotId);
    return snapshotView(row);
  });
}
