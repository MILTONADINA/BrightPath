import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortExportPurpose } from './api-cohort-export.helper';
import {
  COHORT_EXPORT_ARTIFACT_STORE,
  COHORT_EXPORT_GRANT_TABLE,
  type CohortExportActor,
  type CohortExportArtifactStore,
  type CohortExportGrantSource,
} from './cohort-export-ports';
import {
  decideRetrieval,
  grantReuseDecision,
  PROXY_CHUNK_BYTES,
  proxyMayServeNextChunk,
} from './cohort-export-retrieval.helper';
import {
  exportNotFound,
  intentReused,
  requestDigest,
} from './cohort-export-mapping.helper';
import {
  commitDisclosureAndGrant,
  loadRetrievalContext,
  toGrantView,
} from './cohort-export-retrieval-context.helper';
import { toDeliveredRetrievalDto } from './cohort-export-delivery.helper';
import type {
  CohortExportRetrievalDto,
  CohortExportRetrievalRequestDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT US-52.3, FR-011, FR-012, FR-014, FR-015, FR-016, FR-018.
 *
 * A retrieval re-reads the current requester authority, recipient binding, purpose,
 * retention state and exact artifact, then commits the disclosure receipt and the grant
 * in ONE transaction (receipt first); if the receipt cannot be written no grant exists
 * and no byte is released. The proxy re-runs the same decision before every chunk.
 */
@Injectable()
export class CohortExportRetrievalService {
  private readonly logger = new Logger(CohortExportRetrievalService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_EXPORT_ARTIFACT_STORE)
    private readonly store: CohortExportArtifactStore,
    @Inject(COHORT_EXPORT_GRANT_TABLE)
    private readonly grants: CohortExportGrantSource,
  ) {}

  async grant(
    actor: CohortExportActor,
    exportId: string,
    dto: CohortExportRetrievalRequestDto,
  ): Promise<CohortExportRetrievalDto> {
    const now = new Date();
    const ctx = await loadRetrievalContext(
      this.prisma,
      this.grants,
      actor,
      exportId,
    );
    const decision = decideRetrieval(ctx.job, ctx.recipients, {
      caller_id: actor.actorId,
      purpose: dto.purpose,
      expected_digest: dto.expected_digest,
      caller_scope_covers_leaf: ctx.callerAuthorized,
      now,
    });
    if (!decision.ok || !ctx.row) {
      this.logger.warn(
        `export retrieval denied: ${decision.ok ? 'NOT_FOUND' : decision.denial}`,
      );
      throw exportNotFound();
    }
    const row = ctx.row;
    const digest = requestDigest({
      export_id: exportId,
      ...dto,
      intent_id: undefined,
    });
    const existing = await this.prisma.export_retrievals.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        intent_id: dto.intent_id,
      },
    });
    const reuse = grantReuseDecision(
      existing ? toGrantView(existing) : null,
      digest,
      existing?.request_digest ?? null,
      now,
    );
    if (
      reuse === 'KEY_REUSED' ||
      (existing && existing.requester_id !== actor.actorId)
    ) {
      throw intentReused();
    }
    if (reuse === 'REUSE' && existing) {
      return toDeliveredRetrievalDto({
        exportId: row.id,
        purpose: dto.purpose,
        retrievalId: existing.id,
        expiresAt: existing.expires_at,
        artifactDigest: existing.artifact_digest,
      });
    }
    const retrievalId = randomUUID();
    try {
      await commitDisclosureAndGrant(this.prisma, {
        actor,
        organizationId: row.organization_id,
        exportId: row.id,
        retrievalId,
        supersededGrantId: existing?.id ?? null,
        purpose: dto.purpose,
        intentId: dto.intent_id,
        requestDigest: digest,
        artifactDigest: decision.artifact_digest,
        expiresAt: decision.grant_expires_at,
      });
    } catch {
      this.logger.error('export disclosure receipt could not be retained');
      throw new DomainException(
        ErrorCode.EXPORT_DISCLOSURE_RECEIPT_UNAVAILABLE,
        'The download could not be recorded, so it was not started',
      );
    }
    // FR-016: only the minimum notice and the purpose-bound capability are returned.
    return toDeliveredRetrievalDto({
      exportId: row.id,
      purpose: dto.purpose,
      retrievalId,
      expiresAt: decision.grant_expires_at,
      artifactDigest: decision.artifact_digest,
    });
  }

  /** FR-012/FR-014 proxy read: full re-authorization before every chunk boundary. */
  async readChunk(
    actor: CohortExportActor,
    exportId: string,
    retrievalId: string,
    chunk: number,
  ): Promise<{ bytes: Buffer; last: boolean }> {
    const now = new Date();
    const ctx = await loadRetrievalContext(
      this.prisma,
      this.grants,
      actor,
      exportId,
    );
    if (!ctx.row) throw exportNotFound();
    const grant = await this.prisma.export_retrievals.findFirst({
      where: {
        id: retrievalId,
        tenant_id: actor.tenantId,
        organization_id: ctx.row.organization_id,
        export_id: exportId,
      },
    });
    const decision = decideRetrieval(ctx.job, ctx.recipients, {
      caller_id: actor.actorId,
      purpose: (grant?.purpose ?? '') as CohortExportPurpose,
      caller_scope_covers_leaf: ctx.callerAuthorized,
      now,
    });
    if (
      !proxyMayServeNextChunk(
        grant ? toGrantView(grant) : null,
        decision,
        actor.actorId,
        now,
      )
    ) {
      throw exportNotFound();
    }
    const artifact = ctx.artifact;
    if (!artifact) throw exportNotFound();
    const offset = chunk * PROXY_CHUNK_BYTES;
    if (offset >= artifact.size_bytes) throw exportNotFound();
    const bytes = await this.store.readChunk(
      actor.tenantId,
      artifact.object_ref,
      offset,
      PROXY_CHUNK_BYTES,
    );
    return { bytes, last: offset + bytes.length >= artifact.size_bytes };
  }
}
