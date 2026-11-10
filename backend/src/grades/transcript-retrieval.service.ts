import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  requiredTranscriptTtlMs,
  TRANSCRIPT_RETRIEVAL_TTL_ENV,
} from './transcript-ttl-config.helper';
import {
  assertIssuanceInScope,
  findTenantIssuance,
} from './transcript-issuance-scope.helper';
import {
  hashCapability,
  newCapabilityToken,
  retrievalEmailNotice,
} from './transcript-capability.helper';

/**
 * FR-019 (BP-BLUEPRINT-0588-001): retrieval of an issued transcript. A capability is minted
 * for one issuance, for the user who minted it, and expires within minutes and never later
 * than the issuance's retention window. The download checks the token hash, the issuance,
 * the holder, the expiry and the request scope again, then returns the exact stored bytes
 * and audits the read. A replayed mint returns no token again.
 */
@Injectable()
export class TranscriptRetrievalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async mintCapability(
    tenantId: string,
    userId: string,
    issuanceId: string,
    intentId: string,
  ) {
    const issuance = await findTenantIssuance(
      this.prisma,
      tenantId,
      issuanceId,
    );
    await assertIssuanceInScope(
      this.prisma,
      tenantId,
      userId,
      issuance.request_id,
    );
    const now = new Date();
    if (now >= issuance.retrieval_expires_at) throw retrievalExpired();
    const replay = await this.prisma.transcript_download_capabilities.findFirst(
      {
        where: { tenant_id: tenantId, intent_id: intentId },
      },
    );
    if (replay) {
      if (replay.issuance_id !== issuanceId || replay.issued_to !== userId) {
        throw new ConflictException(
          'This intent_id was already used for a different retrieval capability',
        );
      }
      return {
        replayed: true,
        capability: null,
        expires_at: replay.expires_at,
      };
    }
    const token = newCapabilityToken();
    // FR-019: the capability lifetime is institution configuration with no default.
    const capabilityTtlMs = requiredTranscriptTtlMs(
      TRANSCRIPT_RETRIEVAL_TTL_ENV,
    );
    const expiresAt = new Date(
      Math.min(
        now.getTime() + capabilityTtlMs,
        issuance.retrieval_expires_at.getTime(),
      ),
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        const row = await tx.transcript_download_capabilities.create({
          data: {
            tenant_id: tenantId,
            issuance_id: issuanceId,
            intent_id: intentId,
            token_sha256: hashCapability(token),
            purpose: 'download',
            issued_to: userId,
            expires_at: expiresAt,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptDownloadCapability',
            resourceId: row.id,
            changes: {
              issuance_id: issuanceId,
              expires_at: expiresAt.toISOString(),
            },
          },
          { tx },
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Retrieval intent conflicts with another capability',
        );
      }
      throw error;
    }
    return {
      replayed: false,
      capability: token,
      expires_at: expiresAt,
      email_notice: retrievalEmailNotice({
        issuerId: issuance.issuer_id,
        issuanceNo: issuance.issuance_no,
        retrievalExpiresAt: issuance.retrieval_expires_at,
      }),
    };
  }

  /** Returns the exact stored bytes, or the same 404 for any token that does not match. */
  async download(
    tenantId: string,
    userId: string,
    issuanceId: string,
    token: string | undefined,
  ): Promise<Buffer> {
    if (!token) throw new NotFoundException('Transcript not available');
    const cap = await this.prisma.transcript_download_capabilities.findFirst({
      where: {
        tenant_id: tenantId,
        issuance_id: issuanceId,
        token_sha256: hashCapability(token),
      },
    });
    if (!cap || cap.issued_to !== userId) {
      throw new NotFoundException('Transcript not available');
    }
    const issuance = await findTenantIssuance(
      this.prisma,
      tenantId,
      issuanceId,
    );
    await assertIssuanceInScope(
      this.prisma,
      tenantId,
      userId,
      issuance.request_id,
    );
    const now = new Date();
    if (now > cap.expires_at || now >= issuance.retrieval_expires_at) {
      throw retrievalExpired();
    }
    await this.audit.logAwait({
      tenantId,
      userId,
      action: 'READ',
      resourceType: 'TranscriptIssuance',
      resourceId: issuanceId,
      changes: { capability_id: cap.id, purpose: 'download' },
    });
    return Buffer.from(issuance.artifact_bytes);
  }
}

function retrievalExpired() {
  return new GoneException({
    code: 'TRANSCRIPT.RETRIEVAL.EXPIRED',
    message: 'The transcript retrieval window has closed',
  });
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
