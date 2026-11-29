import { ConflictException } from '@nestjs/common';
import type { transcript_issuances } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { IssuanceTransition } from './transcript-issuance-state.helper';

export interface IssuanceWrite {
  tenantId: string;
  userId: string;
  requestId: string;
  intentId: string;
  issuerId: string;
  schemaVersion: number;
  sourceProjectionId: string;
  sourceContentAddress: string;
  artifactBytes: Buffer;
  artifactDigest: string;
  keyVersion: number;
  signature: string;
  trail: IssuanceTransition[];
  issuedAt: Date;
  /** FR-018: the configured retention window (required; no default). */
  retentionTtlMs: number;
}

/**
 * FR-018: the issued row, the request's status and the audit row commit in one
 * transaction. A reissue takes the next issuance_no and names the prior issuance it
 * supersedes; the prior row is never modified.
 */
export function persistIssuance(
  prisma: PrismaService,
  audit: AuditService,
  w: IssuanceWrite,
) {
  return prisma.$transaction(async (tx) => {
    const latest = await tx.transcript_issuances.findFirst({
      where: { tenant_id: w.tenantId, request_id: w.requestId },
      orderBy: { issuance_no: 'desc' },
    });
    const row = await tx.transcript_issuances.create({
      data: {
        tenant_id: w.tenantId,
        request_id: w.requestId,
        issuance_no: (latest?.issuance_no ?? 0) + 1,
        intent_id: w.intentId,
        issuer_id: w.issuerId,
        schema_version: w.schemaVersion,
        source_projection_id: w.sourceProjectionId,
        source_content_address: w.sourceContentAddress,
        artifact_digest: w.artifactDigest,
        artifact_bytes: Buffer.from(w.artifactBytes),
        algorithm: 'ed25519',
        key_version: w.keyVersion,
        signature: w.signature,
        transitions: w.trail.map((step) => ({
          state: step.state,
          at: step.at,
        })),
        supersedes: latest?.id ?? null,
        issued_by: w.userId,
        issued_at: w.issuedAt,
        retrieval_expires_at: new Date(w.issuedAt.getTime() + w.retentionTtlMs),
      },
    });
    await tx.transcript_requests.updateMany({
      where: { id: w.requestId, tenant_id: w.tenantId },
      data: {
        status: 'issued',
        processed_by: w.userId,
        processed_at: w.issuedAt,
      },
    });
    await audit.logAwait(
      {
        tenantId: w.tenantId,
        userId: w.userId,
        action: 'CREATE',
        resourceType: 'TranscriptIssuance',
        resourceId: row.id,
        changes: {
          request_id: w.requestId,
          issuance_no: row.issuance_no,
          supersedes: latest?.id ?? null,
          artifact_digest: w.artifactDigest,
          key_version: w.keyVersion,
        },
      },
      { tx },
    );
    return row;
  });
}

/**
 * A replayed intent must name the same request and issuer and come from the
 * user who issued it (API_DESIGN_SPEC:38: the key is bound to actor/scope);
 * otherwise it is the reused-intent conflict, never the stored answer.
 */
export function assertSameIssuance<
  T extends { request_id: string; issuer_id: string; issued_by: string },
>(existing: T, requestId: string, issuerId: string, userId: string): T {
  if (
    existing.request_id !== requestId ||
    existing.issuer_id !== issuerId ||
    existing.issued_by !== userId
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different transcript issuance',
    );
  }
  return existing;
}

/**
 * The issue answer (TranscriptIssuanceResponseDto), never the stored row: the
 * signed bytes (`artifact_bytes`), tenant, intent and issuing user stay out of
 * the JSON body. The bytes are retrieved by the FR-019 capability download.
 * The first write, an intent replay and a lost-race replay all answer this.
 */
export function issuanceView(row: transcript_issuances) {
  return {
    id: row.id,
    request_id: row.request_id,
    issuance_no: row.issuance_no,
    issuer_id: row.issuer_id,
    schema_version: row.schema_version,
    source_projection_id: row.source_projection_id,
    source_content_address: row.source_content_address,
    artifact_digest: row.artifact_digest,
    algorithm: row.algorithm,
    key_version: row.key_version,
    signature: row.signature,
    transitions: row.transitions,
    supersedes: row.supersedes,
    issued_at: row.issued_at,
    retrieval_expires_at: row.retrieval_expires_at,
  };
}
